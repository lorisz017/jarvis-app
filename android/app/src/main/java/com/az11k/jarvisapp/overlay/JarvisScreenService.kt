package com.az11k.jarvisapp.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.util.Base64
import android.util.DisplayMetrics
import android.view.Display
import androidx.core.app.NotificationCompat
import com.az11k.jarvisapp.MainActivity
import com.az11k.jarvisapp.R
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer

/**
 * Guarda lo schermo del telefono e ne passa un fotogramma al secondo.
 *
 * È la stessa cosa che fanno le app di registrazione: Android chiede il
 * permesso con la sua finestra ("Condividi lo schermo intero"), e da lì in
 * poi lo schermo viene copiato su un display invisibile da cui si leggono le
 * immagini. Il permesso lo chiede il modulo, dall'attività; qui arriva già
 * concesso, dentro l'intent.
 *
 * È un servizio a parte e non un tipo in più sul servizio della bolla, che
 * funziona ed è confermato: la condivisione si accende e si spegne spesso, e
 * cambiare tipo a un servizio già partito, da dietro le altre app, è proprio
 * il genere di richiesta che Android rifiuta. Così, se qualcosa qui va
 * storto, la bolla e la conversazione non ne sanno niente.
 */
class JarvisScreenService : Service() {

    /** Chi riceve i fotogrammi: lo imposta il modulo. */
    interface Ascoltatore {
        fun onFotogramma(base64: String)
        fun onFermato(motivo: String?)
    }

    companion object {
        const val EXTRA_CODICE = "codice"
        const val EXTRA_DATI = "dati"
        private const val AZIONE_FERMA = "com.az11k.jarvisapp.SMETTI_DI_GUARDARE"
        private const val CHANNEL_ID = "jarvis_schermo"
        private const val NOTIFICATION_ID = 7312

        // Come per la fotocamera: un fotogramma al secondo è quello che
        // consiglia il modello, di più è banda buttata.
        private const val OGNI = 1000L

        // Il lato corto del fotogramma. Uno schermo intero è più di quanto
        // serva al modello, ma sotto questa misura le scritte piccole — una
        // notifica, il nome di un pezzo sulla scacchiera — non si leggono più.
        private const val LATO_CORTO = 720

        private const val QUALITA = 60

        @Volatile
        var ascoltatore: Ascoltatore? = null

        @Volatile
        private var instance: JarvisScreenService? = null

        fun isRunning(): Boolean = instance != null
    }

    private var proiezione: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var lettore: ImageReader? = null
    private var filo: HandlerThread? = null
    private var gestore: Handler? = null
    private var densita = 0
    private var motivoFine: String? = null

    @Volatile
    private var chiuso = false

    private val battito = object : Runnable {
        override fun run() {
            if (chiuso) return
            scatta()
            gestore?.postDelayed(this, OGNI)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    /** Tolta dalle recenti: si ferma tutto, anche senza la bolla accesa. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        if (rootIntent?.component?.className == MainActivity::class.java.name) {
            ChiusuraTotale.esegui(this)
        }
        super.onTaskRemoved(rootIntent)
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Il tasto nella notifica: si smette di guardare da qualunque app.
        if (intent?.action == AZIONE_FERMA) {
            motivoFine = null
            stopSelf()
            return START_NOT_STICKY
        }

        // Già acceso: un secondo avvio non apre una seconda copia dello
        // schermo. Il permesso nuovo non serve e si butta.
        if (proiezione != null) return START_NOT_STICKY

        val codice = intent?.getIntExtra(EXTRA_CODICE, 0) ?: 0
        val dati: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent?.getParcelableExtra(EXTRA_DATI, Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent?.getParcelableExtra(EXTRA_DATI)
        }

        // L'ordine conta, ed è Android 14 a imporlo: prima il servizio deve
        // essere in primo piano col tipo "proiezione", poi si può chiedere la
        // proiezione. Al contrario Android lancia un'eccezione.
        if (dati == null || !vaiInPrimoPiano()) {
            motivoFine = Lingua.scegli(
                "Android non ha lasciato partire la condivisione dello schermo",
                "Android did not let the screen sharing start"
            )
            stopSelf()
            return START_NOT_STICKY
        }

        try {
            avvia(codice, dati)
        } catch (e: Exception) {
            motivoFine = Lingua.scegli("Condivisione dello schermo non riuscita: ", "Screen sharing failed: ") +
                (e.message ?: e.javaClass.simpleName)
            stopSelf()
        }

        return START_NOT_STICKY
    }

    override fun onDestroy() {
        chiuso = true
        instance = null
        // Come per la bolla: la notifica si toglie a mano, se no su alcuni
        // telefoni resta dopo che si è smesso di guardare.
        try {
            (getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager).cancel(NOTIFICATION_ID)
        } catch (e: Exception) {
            // Già tolta.
        }

        val g = gestore
        val f = filo
        if (g != null && f != null) {
            // Le immagini si leggono sul filo di sotto: chiudere il lettore da
            // qui mentre lui ne sta leggendo una è il modo di far cadere
            // l'app. Si mette la pulizia in coda sullo stesso filo, che la
            // esegue dopo lo scatto in corso, e poi lo si lascia finire.
            g.removeCallbacks(battito)
            g.post { pulisci() }
            f.quitSafely()
        } else {
            pulisci()
        }

        gestore = null
        filo = null
        ascoltatore?.onFermato(motivoFine)
        super.onDestroy()
    }

    private fun pulisci() {
        try {
            display?.release()
        } catch (e: Exception) {
            // Già rilasciato.
        }
        display = null

        try {
            lettore?.close()
        } catch (e: Exception) {
            // Già chiuso.
        }
        lettore = null

        val p = proiezione
        proiezione = null
        try {
            p?.stop()
        } catch (e: Exception) {
            // Già ferma: l'ha fermata Android o la barra di stato.
        }
    }

    /** Restituisce false se Android non ha accettato il servizio. */
    private fun vaiInPrimoPiano(): Boolean {
        val gestoreNotifiche = getSystemService(NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val canale = NotificationChannel(
                CHANNEL_ID,
                Lingua.scegli("J.A.R.V.I.S. guarda lo schermo", "J.A.R.V.I.S. watches the screen"),
                NotificationManager.IMPORTANCE_LOW
            )
            canale.setShowBadge(false)
            gestoreNotifiche.createNotificationChannel(canale)
        }

        val apri = Intent(this, MainActivity::class.java)
        apri.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val tocco = PendingIntent.getActivity(
            this, 1, apri,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val ferma = Intent(this, JarvisScreenService::class.java).setAction(AZIONE_FERMA)
        val toccoFerma = PendingIntent.getService(
            this, 2, ferma,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notifica: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(Lingua.scegli("J.A.R.V.I.S. sta guardando lo schermo", "J.A.R.V.I.S. is watching the screen"))
            .setContentText(Lingua.scegli("Vede quello che c'è sul telefono mentre gli parla", "It sees what is on the phone while you talk to it"))
            .setSmallIcon(R.drawable.ic_jarvis_notification)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setContentIntent(tocco)
            .addAction(0, Lingua.scegli("Smetti di guardare", "Stop watching"), toccoFerma)
            .build()

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notifica,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                )
            } else {
                startForeground(NOTIFICATION_ID, notifica)
            }
            true
        } catch (e: Exception) {
            false
        }
    }

    private fun avvia(codice: Int, dati: Intent) {
        val gestoreProiezioni = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val p = gestoreProiezioni.getMediaProjection(codice, dati)
            ?: throw IllegalStateException("Android non ha concesso lo schermo")

        val nuovoFilo = HandlerThread("jarvis-schermo")
        nuovoFilo.start()
        val g = Handler(nuovoFilo.looper)
        filo = nuovoFilo
        gestore = g
        proiezione = p

        // Da Android 14 la richiamata va registrata **prima** di creare il
        // display, altrimenti createVirtualDisplay lancia un'eccezione. Serve
        // comunque: la condivisione si può fermare da fuori — dalla barra di
        // stato, o bloccando il telefono — e l'app deve saperlo.
        p.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                if (chiuso) return
                motivoFine = null
                stopSelf()
            }

            // Il telefono è stato girato, o si condivide una sola app che ha
            // cambiato misura: il display invisibile segue, altrimenti
            // l'immagine resterebbe schiacciata dentro la misura di prima.
            override fun onCapturedContentResize(width: Int, height: Int) {
                if (chiuso) return
                g.post { ridimensiona(width, height) }
            }
        }, g)

        val metriche = misureVere()
        densita = metriche.densityDpi
        val (larghezza, altezza) = scala(metriche.widthPixels, metriche.heightPixels)

        val nuovoLettore = ImageReader.newInstance(larghezza, altezza, PixelFormat.RGBA_8888, 2)
        lettore = nuovoLettore
        display = p.createVirtualDisplay(
            "jarvis-schermo",
            larghezza,
            altezza,
            densita,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            nuovoLettore.surface,
            null,
            g
        )

        g.postDelayed(battito, OGNI)
    }

    private fun ridimensiona(larghezzaVera: Int, altezzaVera: Int) {
        if (chiuso || larghezzaVera <= 0 || altezzaVera <= 0) return
        val d = display ?: return
        val (larghezza, altezza) = scala(larghezzaVera, altezzaVera)

        val vecchio = lettore
        val nuovo = ImageReader.newInstance(larghezza, altezza, PixelFormat.RGBA_8888, 2)
        try {
            d.resize(larghezza, altezza, densita)
            d.surface = nuovo.surface
            lettore = nuovo
            vecchio?.close()
        } catch (e: Exception) {
            // Se non riesce si tiene la misura di prima: l'immagine sarà
            // schiacciata, ma continua ad arrivare.
            nuovo.close()
        }
    }

    /** La misura intera dello schermo, barre di sistema comprese. */
    private fun misureVere(): DisplayMetrics {
        val metriche = DisplayMetrics()
        val gestoreDisplay = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
        val schermo = gestoreDisplay.getDisplay(Display.DEFAULT_DISPLAY)
        if (schermo != null) {
            @Suppress("DEPRECATION")
            schermo.getRealMetrics(metriche)
        } else {
            metriche.setTo(resources.displayMetrics)
        }
        return metriche
    }

    /** Rimpicciolisce fino al lato corto voluto, mai ingrandisce. */
    private fun scala(larghezza: Int, altezza: Int): Pair<Int, Int> {
        val corto = minOf(larghezza, altezza).coerceAtLeast(1)
        val fattore = if (corto > LATO_CORTO) LATO_CORTO.toFloat() / corto else 1f
        // Pari, perché qualche codificatore video rifiuta le misure dispari.
        val l = ((larghezza * fattore).toInt() / 2 * 2).coerceAtLeast(2)
        val a = ((altezza * fattore).toInt() / 2 * 2).coerceAtLeast(2)
        return Pair(l, a)
    }

    private fun scatta() {
        val l = lettore ?: return

        // Il display invisibile produce un'immagine nuova solo quando sullo
        // schermo cambia qualcosa. Se non c'è niente di nuovo non si manda
        // niente: lui ha già l'ultima, e rimandargliela uguale ogni secondo
        // riempirebbe la conversazione di fotogrammi tutti identici.
        val immagine = try {
            l.acquireLatestImage()
        } catch (e: Exception) {
            null
        } ?: return

        var grezza: Bitmap? = null
        var ritagliata: Bitmap? = null
        try {
            val piano = immagine.planes[0]
            val passoPixel = piano.pixelStride
            val passoRiga = piano.rowStride
            val larghezza = immagine.width
            val altezza = immagine.height

            // Ogni riga può avere in fondo dei byte in più, per allineamento:
            // si legge l'immagine larga quanto la riga e poi si taglia.
            val larghezzaRiga = passoRiga / passoPixel
            val necessari = passoRiga * altezza
            val sorgente: ByteBuffer = piano.buffer
            sorgente.rewind()
            // Su qualche telefono l'ultima riga non ha l'imbottitura, e il
            // buffer è più corto di quanto la bitmap si aspetta: si copia in
            // uno lungo il giusto invece di lasciar cadere l'eccezione.
            val buffer = if (sorgente.remaining() >= necessari) {
                sorgente
            } else {
                val completo = ByteBuffer.allocate(necessari)
                completo.put(sorgente)
                completo.rewind()
                completo
            }

            val b = Bitmap.createBitmap(larghezzaRiga, altezza, Bitmap.Config.ARGB_8888)
            grezza = b
            b.copyPixelsFromBuffer(buffer)
            val finale = if (larghezzaRiga != larghezza) {
                Bitmap.createBitmap(b, 0, 0, larghezza, altezza).also { ritagliata = it }
            } else {
                b
            }

            val uscita = ByteArrayOutputStream()
            finale.compress(Bitmap.CompressFormat.JPEG, QUALITA, uscita)
            val base64 = Base64.encodeToString(uscita.toByteArray(), Base64.NO_WRAP)
            if (!chiuso) ascoltatore?.onFotogramma(base64)
        } catch (e: Exception) {
            // Un fotogramma perso non è un guasto: fra un secondo c'è il
            // prossimo.
        } finally {
            ritagliata?.recycle()
            grezza?.recycle()
            immagine.close()
        }
    }
}
