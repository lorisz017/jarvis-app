package com.az11k.jarvisapp.overlay

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.WindowManager
import com.az11k.jarvisapp.MainActivity
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.modules.core.DeviceEventManagerModule

/** Il ponte fra la bolla nativa e il resto dell'app, che è scritto in JavaScript. */
class JarvisOverlayModule(private val contesto: ReactApplicationContext) :
    ReactContextBaseJavaModule(contesto), OverlayListener {

    // Chi ascolta la bolla e l'assistente c'è da quando c'è JavaScript, non
    // solo da quando la bolla è stata accesa una volta: l'assistente deve
    // poter trovare l'app viva anche a bolla spenta.
    init {
        JarvisOverlayService.listener = this
    }

    override fun getName(): String = "JarvisOverlay"

    // Il compito che tiene vivi i timer (vedi setTimerSvegli). Il nome deve
    // essere lo stesso registrato in index.js.
    @Volatile private var compitoSveglio: Int? = null
    @Volatile private var erroreSveglio = ""

    companion object {
        const val COMPITO_SVEGLIO = "JarvisTimerSvegli"
    }

    /** Quante volte l'app è stata aperta davvero (vedi AssistenteActivity). */
    @ReactMethod
    fun aperture(promise: Promise) {
        promise.resolve(AssistenteActivity.aperture.toDouble())
    }

    @ReactMethod
    fun hasPermission(promise: Promise) {
        promise.resolve(Settings.canDrawOverlays(contesto))
    }

    /**
     * Il permesso di disegnare sopra le altre app non si può concedere da una
     * finestra di sistema come gli altri: Android apre una sua schermata, e
     * l'utente deve attivarlo lì a mano.
     */
    @ReactMethod
    fun requestPermission() {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:" + contesto.packageName)
        )
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            contesto.startActivity(intent)
        } catch (e: Exception) {
            // Su qualche dispositivo la schermata non esiste: senza permesso
            // la bolla semplicemente non parte, e l'app funziona come prima.
        }
    }

    @ReactMethod
    fun show(promise: Promise) {
        if (!Settings.canDrawOverlays(contesto)) {
            promise.resolve(false)
            return
        }

        JarvisOverlayService.listener = this

        val intent = Intent(contesto, JarvisOverlayService::class.java)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                contesto.startForegroundService(intent)
            } else {
                contesto.startService(intent)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun hide() {
        // Partita dall'assistente, l'app nasce con la bolla magari spenta
        // nelle impostazioni, e JavaScript all'avvio la spegnerebbe —
        // fermando proprio il servizio che tiene il microfono. Finché la
        // richiesta dell'assistente non è stata raccolta, non si spegne.
        if (AssistenteActivity.richiestaPendente) return
        JarvisOverlayService.bollaVoluta = false
        try {
            contesto.stopService(Intent(contesto, JarvisOverlayService::class.java))
        } catch (e: Exception) {
            // Servizio già fermo.
        }
    }

    @ReactMethod
    fun isVisible(promise: Promise) {
        promise.resolve(JarvisOverlayService.isRunning())
    }

    @ReactMethod
    fun setVisible(visible: Boolean) {
        // Il valore di JavaScript non decide più: l'app davanti o dietro la
        // sa il codice nativo (vedi JarvisOverlayService.aggiornaVisibilita).
        JarvisOverlayService.aggiornaVisibilita()
    }

    /** Se il cerchio è voluto: l'interruttore della bolla nelle impostazioni. */
    @ReactMethod
    fun setBollaVoluta(voluta: Boolean) {
        JarvisOverlayService.bollaVoluta = voluta
        JarvisOverlayService.aggiornaVisibilita()
    }

    /**
     * Riporta davanti l'app.
     *
     * Serve fra un'azione sul telefono e la successiva: impostare una sveglia
     * apre l'orologio, e da lì in poi l'app è dietro. Android impedisce a
     * un'app in secondo piano di aprire altre schermate, quindi la seconda
     * azione della catena veniva scartata senza dire niente. Il permesso di
     * sovrapposizione, quello della bolla, è anche l'eccezione che permette
     * questo rientro.
     */
    @ReactMethod
    fun bringAppToFront() {
        try {
            val intent = Intent(contesto, MainActivity::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            contesto.startActivity(intent)
        } catch (e: Exception) {
            // Senza il permesso di sovrapposizione Android può rifiutare:
            // la catena si interrompe, ma non succede niente di peggio.
        }
    }

    /**
     * Lo schermo acceso mentre la conversazione ascolta. Dentro l'app lo
     * chiede la finestra dell'attività; fuori lo chiede la bolla. Spento,
     * riparte il normale spegnimento del telefono.
     */
    @ReactMethod
    fun setKeepScreenOn(acceso: Boolean) {
        JarvisOverlayService.applyKeepScreenOn(acceso)
        val attivita = contesto.currentActivity ?: return
        attivita.runOnUiThread {
            if (acceso) {
                attivita.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                attivita.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }
    }

    /** La lingua delle scritte native, scelta nelle impostazioni dell'app. */
    @ReactMethod
    fun setLanguage(lingua: String) {
        Lingua.inglese = lingua == "en"
    }

    @ReactMethod
    fun setState(state: String) {
        JarvisOverlayService.applyState(state)
    }

    // Richiesti da NativeEventEmitter: senza, React Native avvisa a ogni ascolto.
    @ReactMethod
    fun addListener(eventName: String) {
    }

    @ReactMethod
    fun removeListeners(count: Double) {
    }

    override fun onBubbleTap() {
        emetti("jarvisOverlayTap")
    }

    override fun onBubbleOpenApp() {
        emetti("jarvisOverlayOpenApp")
    }

    override fun onBubbleRemoved() {
        emetti("jarvisOverlayRemoved")
    }

    override fun onAssist() {
        emetti("jarvisAssist")
    }

    /** JavaScript ha ricevuto la chiamata dell'assistente e se ne occupa. */
    @ReactMethod
    fun assistAccolto() {
        AssistenteActivity.accolto = true
    }

    /**
     * L'app è stata aperta dall'assistente perché non era viva: lo dice una
     * volta sola, poi la richiesta si considera raccolta.
     */
    @ReactMethod
    fun prendiRichiestaAssistente(promise: Promise) {
        val pendente = AssistenteActivity.richiestaPendente
        AssistenteActivity.richiestaPendente = false
        promise.resolve(pendente)
    }

    /** Rimette l'app dietro, lasciando la bolla e la conversazione accese. */
    @ReactMethod
    fun mandaDietro() {
        val attivita = contesto.currentActivity ?: return
        attivita.runOnUiThread {
            try {
                attivita.moveTaskToBack(true)
            } catch (e: Exception) {
                // Se non si può, l'app resta davanti: si vede, ma funziona.
            }
        }
    }

    /**
     * Tiene vivi i timer di JavaScript mentre l'app è dietro.
     *
     * React Native ferma **ogni** `setTimeout` appena l'attività va in pausa
     * (`JavaTimerManager.onHostPause`), e li fa ripartire solo al rientro —
     * a meno che non ci sia un compito "headless" in corso. La conversazione
     * di per sé non se ne accorge, perché vive di eventi nativi; ma `fetch`
     * consegna ogni risposta passando da un `setTimeout(…, 0)`, quindi dalla
     * bolla una ricerca o il meteo restano appesi finché non si rientra
     * nell'app, e intanto il modello aspetta l'esito e non risponde più.
     * Un compito che non finisce mai, aperto finché la conversazione è
     * aperta, è il modo previsto da React Native per dire "sono al lavoro".
     */
    @ReactMethod
    fun setTimerSvegli(acceso: Boolean) {
        UiThreadUtil.runOnUiThread {
            try {
                val compiti = HeadlessJsTaskContext.getInstance(contesto)
                val vecchio = compitoSveglio
                if (acceso) {
                    if (vecchio == null || !compiti.isTaskRunning(vecchio)) {
                        compitoSveglio = compiti.startTask(
                            HeadlessJsTaskConfig(COMPITO_SVEGLIO, Arguments.createMap(), 0, true)
                        )
                    }
                } else {
                    if (vecchio != null && compiti.isTaskRunning(vecchio)) compiti.finishTask(vecchio)
                    compitoSveglio = null
                }
                erroreSveglio = ""
            } catch (e: Exception) {
                erroreSveglio = e.message ?: e.javaClass.simpleName
            }
        }
    }

    /**
     * Un'attesa che non passa dai timer di JavaScript. Con l'app dietro
     * React Native li ferma, e il congedo dalla bolla — che aspetta la fine
     * del saluto prima di chiudere — restava fermo lì finché non si rientrava
     * nell'app, e solo allora si chiudeva. La promessa la risolve Android.
     */
    @ReactMethod
    fun aspetta(millisecondi: Double, promise: Promise) {
        android.os.Handler(android.os.Looper.getMainLooper())
            .postDelayed({ promise.resolve(null) }, millisecondi.toLong().coerceAtLeast(0))
    }

    /**
     * "Chiudi la bolla" da fuori: come chiudere l'app dalle recenti. Si
     * fermano bolla e schermo condiviso, con le loro notifiche, e poi il
     * processo. Le notifiche programmate restano: le tiene Android, non l'app,
     * e alla loro ora la risvegliano da sole.
     */
    @ReactMethod
    fun chiudiTutto() {
        JarvisOverlayService.bollaVoluta = false
        ChiusuraTotale.esegui(contesto)
    }

    /** I comandi del telefono (vedi Telefono.kt). */
    @ReactMethod
    fun telefono(comando: String, a: String, b: String, numero: Double, promise: Promise) {
        try {
            promise.resolve(
                when (comando) {
                    "torcia" -> Telefono.torcia(contesto, a == "accesa")
                    "volume" -> Telefono.volume(contesto, a, b, numero.toInt())
                    "nondisturbare" -> Telefono.nonDisturbare(contesto, a)
                    "luminosita" -> Telefono.luminosita(contesto, numero.toInt())
                    else -> "comando sconosciuto"
                }
            )
        } catch (e: Exception) {
            promise.resolve(e.message ?: e.javaClass.simpleName)
        }
    }

    /** Musica su Spotify (vedi Musica.kt): dice quale strada ha funzionato. */
    @ReactMethod
    fun riproduciMusica(cosa: String, tipo: String, artista: String, soloCerca: Boolean, promise: Promise) {
        try {
            promise.resolve(Musica.riproduci(contesto, cosa, tipo, artista, soloCerca))
        } catch (e: Exception) {
            promise.reject("musica", e.message ?: e.javaClass.simpleName)
        }
    }

    /** Pausa, riprendi, avanti, indietro: i tasti multimediali delle cuffie. */
    @ReactMethod
    fun tastoMusica(azione: String, promise: Promise) {
        try {
            promise.resolve(Musica.tasto(contesto, azione))
        } catch (e: Exception) {
            promise.reject("musica", e.message ?: e.javaClass.simpleName)
        }
    }

    /** Per la riga di diagnosi: "attivi", "spenti", o l'errore. */
    @ReactMethod
    fun statoTimerSvegli(promise: Promise) {
        val id = compitoSveglio
        val vivi = id != null && try {
            HeadlessJsTaskContext.getInstance(contesto).isTaskRunning(id)
        } catch (e: Exception) {
            false
        }
        promise.resolve(
            when {
                erroreSveglio.isNotEmpty() -> "errore: $erroreSveglio"
                vivi -> "attivi"
                else -> "spenti"
            }
        )
    }

    private fun emetti(evento: String) {
        if (!contesto.hasActiveReactInstance()) return
        try {
            contesto
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(evento, null)
        } catch (e: Exception) {
            // JavaScript non è in ascolto (app appena chiusa): nulla da fare.
        }
    }
}
