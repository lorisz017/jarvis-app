package com.az11k.jarvisapp.overlay

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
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
 * Due strade, a seconda di com'è l'app in quel momento:
 *
 * - **Già viva con la bolla**: il servizio c'è e JavaScript ascolta. Gli si
 *   dice "assistente", lui apre la conversazione come farebbe un tocco sulla
 *   bolla, e risponde che ha capito. Questa finestra si chiude e si resta
 *   dove si era, senza che l'app si veda mai.
 * - **Spenta, o senza bolla**: JavaScript non c'è, o non risponde entro un
 *   attimo. Allora si apre l'app con la richiesta dentro: lei accende la
 *   bolla e la conversazione — cose che Android concede solo a un'app in
 *   primo piano — e appena è in ascolto si rimette dietro da sola. Si vede
 *   per un istante, ed è il prezzo di partire da spenta.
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

        // Quanto aspettare la risposta di JavaScript prima di aprire l'app.
        // Abbastanza per un'app viva, poco abbastanza da non sembrare che il
        // tasto non abbia fatto niente.
        private const val ATTESA = 1500L
        private const val OGNI = 100L
    }

    private val principale = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val ascoltatore = JarvisOverlayService.listener
        if (!JarvisOverlayService.isRunning() || ascoltatore == null) {
            apriApp()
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
                    apriApp()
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

    private fun apriApp() {
        richiestaPendente = true
        try {
            val intent = Intent(this, MainActivity::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            intent.putExtra(EXTRA_ASSISTENTE, true)
            startActivity(intent)
        } catch (e: Exception) {
            richiestaPendente = false
        }
        finish()
    }
}
