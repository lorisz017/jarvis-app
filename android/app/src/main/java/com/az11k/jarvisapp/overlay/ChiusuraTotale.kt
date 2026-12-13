package com.az11k.jarvisapp.overlay

import android.content.Context
import android.content.Intent
import android.os.Process

/**
 * Chiudere dalle recenti vuol dire chiudere tutto.
 *
 * I servizi in primo piano — la bolla, lo schermo condiviso — tengono vivo il
 * processo apposta, e quindi anche la conversazione, il microfono e la
 * connessione con Gemini che stanno in JavaScript. Fermare i servizi non
 * basterebbe: JavaScript continuerebbe ad ascoltare finché Android non se ne
 * accorge. Si fermano i servizi, così le loro notifiche spariscono subito, e
 * poi si chiude il processo: microfono, altoparlante e connessione finiscono
 * nello stesso istante. Alla prossima apertura si riparte da capo, con il
 * riepilogo.
 */
object ChiusuraTotale {
    fun esegui(contesto: Context) {
        try {
            contesto.stopService(Intent(contesto, JarvisScreenService::class.java))
        } catch (e: Exception) {
            // Già fermo.
        }
        try {
            contesto.stopService(Intent(contesto, JarvisOverlayService::class.java))
        } catch (e: Exception) {
            // Già fermo.
        }
        Process.killProcess(Process.myPid())
    }
}
