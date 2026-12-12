package com.az11k.jarvisapp.overlay

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.SystemClock
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * Il ponte fra la condivisione dello schermo e JavaScript.
 *
 * Il permesso si chiede con la finestra di sistema di Android — la stessa
 * delle app di registrazione — e va chiesto da un'attività, perché la
 * risposta torna indietro come risultato di quella finestra. Per questo il
 * modulo ascolta i risultati dell'attività, e solo quando la risposta è sì
 * accende il servizio che guarda davvero.
 */
class JarvisScreenModule(private val contesto: ReactApplicationContext) :
    ReactContextBaseJavaModule(contesto), ActivityEventListener, JarvisScreenService.Ascoltatore {

    companion object {
        private const val RICHIESTA = 7420
    }

    // La promessa della richiesta aperta. Una sola per volta: un secondo tocco
    // mentre la finestra è aperta non ne apre un'altra.
    private var inAttesa: Promise? = null
    private var richiestaDel = 0L

    init {
        contesto.addActivityEventListener(this)
    }

    override fun getName(): String = "JarvisScreen"

    @ReactMethod
    fun start(promise: Promise) {
        if (JarvisScreenService.isRunning()) {
            JarvisScreenService.ascoltatore = this
            promise.resolve(true)
            return
        }

        // Se la risposta della finestra non è mai tornata — l'attività è
        // stata ricreata mentre era aperta — la richiesta vecchia non deve
        // bloccare per sempre le prossime: dopo un minuto la si lascia andare.
        val vecchia = inAttesa
        if (vecchia != null) {
            if (SystemClock.uptimeMillis() - richiestaDel < 60_000L) {
                promise.resolve(false)
                return
            }
            inAttesa = null
            vecchia.resolve(false)
        }

        val attivita = contesto.currentActivity
        if (attivita == null) {
            // Senza un'attività davanti la finestra del permesso non si può
            // mostrare: succede se la richiesta arriva da fuori dall'app.
            promise.reject(
                "SENZA_ATTIVITA",
                Lingua.scegli("Per condividere lo schermo l'app deve essere aperta", "The app must be open to share the screen")
            )
            return
        }

        val gestore = contesto.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        inAttesa = promise
        richiestaDel = SystemClock.uptimeMillis()
        try {
            attivita.startActivityForResult(gestore.createScreenCaptureIntent(), RICHIESTA)
        } catch (e: Exception) {
            inAttesa = null
            promise.reject(
                "FINESTRA",
                Lingua.scegli("Android non ha aperto la richiesta di condivisione: ", "Android did not open the sharing request: ") +
                    (e.message ?: "")
            )
        }
    }

    @ReactMethod
    fun stop() {
        try {
            contesto.stopService(Intent(contesto, JarvisScreenService::class.java))
        } catch (e: Exception) {
            // Servizio già fermo.
        }
    }

    @ReactMethod
    fun isRunning(promise: Promise) {
        promise.resolve(JarvisScreenService.isRunning())
    }

    // Richiesti da NativeEventEmitter: senza, React Native avvisa a ogni ascolto.
    @ReactMethod
    fun addListener(eventName: String) {
    }

    @ReactMethod
    fun removeListeners(count: Double) {
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != RICHIESTA) return
        val promessa = inAttesa ?: return
        inAttesa = null

        // Ha toccato "Annulla", o ha chiuso la finestra: non è un errore.
        if (resultCode != Activity.RESULT_OK || data == null) {
            promessa.resolve(false)
            return
        }

        JarvisScreenService.ascoltatore = this

        val intent = Intent(contesto, JarvisScreenService::class.java)
        intent.putExtra(JarvisScreenService.EXTRA_CODICE, resultCode)
        intent.putExtra(JarvisScreenService.EXTRA_DATI, data)

        // Si accende adesso, mentre l'app è ancora davanti: è il momento in
        // cui Android concede un servizio in primo piano di questo tipo.
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                contesto.startForegroundService(intent)
            } else {
                contesto.startService(intent)
            }
            promessa.resolve(true)
        } catch (e: Exception) {
            promessa.reject(
                "SERVIZIO",
                Lingua.scegli("Android non ha avviato la condivisione: ", "Android did not start the sharing: ") + (e.message ?: "")
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
    }

    override fun onFotogramma(base64: String) {
        emetti("jarvisScreenFrame", base64)
    }

    override fun onFermato(motivo: String?) {
        emetti("jarvisScreenStopped", motivo)
    }

    private fun emetti(evento: String, dato: String?) {
        if (!contesto.hasActiveReactInstance()) return
        try {
            contesto
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(evento, dato)
        } catch (e: Exception) {
            // JavaScript non è in ascolto (app appena chiusa): nulla da fare.
        }
    }
}
