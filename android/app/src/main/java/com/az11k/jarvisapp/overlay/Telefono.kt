package com.az11k.jarvisapp.overlay

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * I comandi del telefono: torcia, volume, non disturbare, luminosità.
 *
 * Torcia e volume non chiedono niente. "Non disturbare" e la luminosità sì:
 * Android li concede solo con un permesso speciale, che non si dà da una
 * finestrella ma da una sua schermata. Quando manca, qui non si fallisce in
 * silenzio: si apre quella schermata e lo si dice, così il modello può
 * spiegare all'utente cosa toccare.
 *
 * Ogni funzione restituisce una parola che JavaScript traduce in una frase:
 * "ok", "permesso" (schermata aperta), oppure il motivo dell'errore.
 */
object Telefono {

    fun torcia(contesto: Context, accesa: Boolean): String {
        val camere = contesto.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        val conFlash = camere.cameraIdList.firstOrNull { id ->
            camere.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
        } ?: return "senza flash"
        return try {
            camere.setTorchMode(conFlash, accesa)
            "ok"
        } catch (e: Exception) {
            // Succede se la fotocamera è in uso, per esempio dalla vista.
            "fotocamera occupata"
        }
    }

    /**
     * `tipo`: musica, suoneria, sveglia, chiamata. `azione`: su, giu, muto,
     * imposta (con `percento`). Restituisce "ok:NN" con il livello finale.
     */
    fun volume(contesto: Context, tipo: String, azione: String, percento: Int): String {
        val audio = contesto.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val flusso = when (tipo) {
            "suoneria" -> AudioManager.STREAM_RING
            "sveglia" -> AudioManager.STREAM_ALARM
            "chiamata" -> AudioManager.STREAM_VOICE_CALL
            else -> AudioManager.STREAM_MUSIC
        }
        val massimo = audio.getStreamMaxVolume(flusso)
        val attuale = audio.getStreamVolume(flusso)
        val passo = maxOf(1, massimo / 10)
        val nuovo = when (azione) {
            "su" -> attuale + passo
            "giu" -> attuale - passo
            "muto" -> 0
            else -> Math.round(massimo * percento.coerceIn(0, 100) / 100f)
        }.coerceIn(0, massimo)
        return try {
            audio.setStreamVolume(flusso, nuovo, AudioManager.FLAG_SHOW_UI)
            "ok:${Math.round(nuovo * 100f / massimo)}"
        } catch (e: SecurityException) {
            // La suoneria a zero, su alcuni telefoni, vuole il permesso di
            // "non disturbare".
            chiediNonDisturbare(contesto)
            "permesso"
        }
    }

    /** `modo`: "acceso" (solo priorità), "silenzio" (niente), "spento". */
    fun nonDisturbare(contesto: Context, modo: String): String {
        val gestore = contesto.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!gestore.isNotificationPolicyAccessGranted) {
            chiediNonDisturbare(contesto)
            return "permesso"
        }
        gestore.setInterruptionFilter(
            when (modo) {
                "silenzio" -> NotificationManager.INTERRUPTION_FILTER_NONE
                "spento" -> NotificationManager.INTERRUPTION_FILTER_ALL
                else -> NotificationManager.INTERRUPTION_FILTER_PRIORITY
            }
        )
        return "ok"
    }

    /** `percento` da 0 a 100, oppure -1 per la luminosità automatica. */
    fun luminosita(contesto: Context, percento: Int): String {
        if (!Settings.System.canWrite(contesto)) {
            apri(contesto, Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:${contesto.packageName}")))
            return "permesso"
        }
        val risolutore = contesto.contentResolver
        if (percento < 0) {
            Settings.System.putInt(risolutore, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC)
            return "ok"
        }
        Settings.System.putInt(risolutore, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL)
        Settings.System.putInt(risolutore, Settings.System.SCREEN_BRIGHTNESS, Math.round(255 * percento.coerceIn(1, 100) / 100f))
        return "ok"
    }

    private fun chiediNonDisturbare(contesto: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            apri(contesto, Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
        }
    }

    private fun apri(contesto: Context, intento: Intent) {
        try {
            contesto.startActivity(intento.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            // Senza quella schermata il permesso si dà a mano dalle impostazioni.
        }
    }
}
