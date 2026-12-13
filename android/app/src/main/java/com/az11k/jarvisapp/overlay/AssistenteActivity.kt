package com.az11k.jarvisapp.overlay

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import com.az11k.jarvisapp.MainActivity

/**
 * Quello che Android apre quando si chiama l'assistente: la pressione lunga
 * sul tasto di accensione, o il gesto dell'assistente digitale.
 *
 * Basta che l'app abbia un'attività che risponde a `ACTION_ASSIST` perché
 * compaia fra gli "Assistenti digitali" nelle app predefinite; scelta lì,
 * è lei che parte. È **trasparente e senza niente dentro**: lui non deve
 * vedere l'app, deve sentire J.A.R.V.I.S. e trovare la bolla.
 *
 * Prima di tutto accende il servizio della bolla, finché questa finestra è
 * davanti: è l'unico momento in cui Android concede il microfono a un
 * servizio in primo piano. Poi, a seconda di com'è l'app:
 *
 * - **JavaScript vivo**: gli si dice "assistente", lui apre la conversazione
 *   e accende la bolla, e risponde che ha capito. Questa finestra si chiude
 *   e si resta dove si era, senza che l'app si veda mai.
 * - **App spenta**, o JavaScript che non risponde entro un attimo: si apre
 *   `MainActivity` con la richiesta dentro, e lei si rimette **subito
 *   dietro** — il servizio c'è già, il microfono è già concesso, e il resto
 *   può caricarsi senza farsi vedere. Solo senza il permesso della bolla
 *   l'app si apre davanti, perché lì deve spiegare cosa manca.
 */
class AssistenteActivity : Activity() {

    companion object {
        /** L'ha aperta l'assistente e JavaScript non l'ha ancora raccolta. */
        @Volatile
        var richiestaPendente = false

        /** JavaScript ha ricevuto l'avviso e se ne occupa. */
        @Volatile
        var accolto = false

        const val EXTRA_ASSISTENTE = "assistente"

        /**
         * Aperta dall'assistente per far partire l'app **senza mostrarla**:
         * `MainActivity` nasce e si rimette subito dietro.
         */
        const val EXTRA_DIETRO = "dietro"

        /**
         * Quante volte l'app è stata aperta davvero — `MainActivity` creata
         * da capo — escluse le nascite invisibili per l'assistente. Chiudere
         * dalle recenti con la bolla accesa non ferma il processo, e
         * JavaScript non se ne accorge: questo numero sì, e a ogni apertura
         * nuova riparte il riepilogo.
         */
        @Volatile
        var aperture = 0

        // Quanto aspettare la risposta di JavaScript prima di aprire l'app.
        // Abbastanza per un'app viva, poco abbastanza da non sembrare che il
        // tasto non abbia fatto niente.
        private const val ATTESA = 1500L
        private const val OGNI = 100L
    }

    private val principale = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Il servizio della bolla si accende **adesso**, da qui: questa
        // finestra è davanti, e Android concede il microfono a un servizio
        // in primo piano solo se parte mentre l'app lo è. Fatto qui, tutto il
        // resto può succedere dietro, senza mostrare l'app.
        val puoBolla = Settings.canDrawOverlays(this)
        // Chiamato dall'assistente si risponde dalla bolla: il cerchio è
        // voluto anche se nelle impostazioni era spento.
        if (puoBolla) JarvisOverlayService.bollaVoluta = true
        // Android crea il servizio un istante dopo averlo chiesto: chiedergli
        // subito se è acceso direbbe di no. Conta l'esito della richiesta.
        var bollaPronta = JarvisOverlayService.isRunning()
        if (puoBolla && !bollaPronta) {
            try {
                val servizio = Intent(this, JarvisOverlayService::class.java)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(servizio)
                } else {
                    startService(servizio)
                }
                bollaPronta = true
            } catch (e: Exception) {
                // Se non parte, si ripiega sull'app visibile, che lo accende.
            }
        }

        val ascoltatore = JarvisOverlayService.listener
        val dietro = puoBolla && bollaPronta
        if (ascoltatore == null) {
            apriApp(dietro)
            return
        }

        accolto = false
        ascoltatore.onAssist()
        val scadenza = SystemClock.uptimeMillis() + ATTESA
        principale.post(object : Runnable {
            override fun run() {
                if (accolto) {
                    finish()
                    return
                }
                if (SystemClock.uptimeMillis() >= scadenza) {
                    apriApp(dietro)
                    return
                }
                principale.postDelayed(this, OGNI)
            }
        })
    }

    override fun onDestroy() {
        principale.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    /**
     * dietro: l'app nasce e si rimette subito dietro, perché il servizio
     * della bolla è già acceso e il microfono è già concesso. Senza il
     * permesso della bolla invece si apre davanti, com'era: lì l'app spiega
     * cosa manca.
     */
    private fun apriApp(dietro: Boolean) {
        richiestaPendente = true
        try {
            val intent = Intent(this, MainActivity::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            if (dietro) intent.addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION)
            intent.putExtra(EXTRA_ASSISTENTE, true)
            intent.putExtra(EXTRA_DIETRO, dietro)
            startActivity(intent)
        } catch (e: Exception) {
            richiestaPendente = false
        }
        finish()
    }
}
