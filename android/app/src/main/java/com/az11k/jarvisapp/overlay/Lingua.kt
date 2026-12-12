package com.az11k.jarvisapp.overlay

/**
 * La lingua delle scritte native — notifiche, la linguetta della bolla.
 *
 * La sceglie l'utente nelle impostazioni dell'app, non il telefono: chi ha
 * il telefono in italiano e l'app in inglese deve leggere l'inglese anche
 * qui. Gliela comunica JavaScript a ogni cambio, tramite il modulo della
 * bolla.
 */
object Lingua {
    @Volatile
    var inglese = false

    fun scegli(italiano: String, english: String): String = if (inglese) english else italiano
}
