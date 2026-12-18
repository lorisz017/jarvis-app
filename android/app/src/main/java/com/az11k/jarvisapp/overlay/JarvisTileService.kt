package com.az11k.jarvisapp.overlay

import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * Il riquadro "J.A.R.V.I.S." nelle impostazioni rapide, accanto a Wi-Fi e
 * torcia. Un tocco fa esattamente quello che fa la pressione lunga sul tasto
 * di accensione: apre la bolla in ascolto, con l'app viva o chiusa.
 *
 * Non c'è una strada nuova: si apre la stessa `AssistenteActivity`, che è
 * già confermata in tutti e due i casi. Così il riquadro funziona anche
 * senza scegliere J.A.R.V.I.S. come assistente digitale del telefono.
 */
class JarvisTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        qsTile?.let {
            it.state = Tile.STATE_INACTIVE
            it.updateTile()
        }
    }

    override fun onClick() {
        super.onClick()
        val apri = Intent(this, AssistenteActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        // Da Android 14 un riquadro apre un'attività solo passando da un
        // PendingIntent; prima, con l'Intent diretto.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val attesa = PendingIntent.getActivity(
                this, 0, apri,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            startActivityAndCollapse(attesa)
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(apri)
        }
    }
}
