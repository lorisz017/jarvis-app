package com.az11k.jarvisapp.overlay

import android.app.SearchManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.SystemClock
import android.provider.MediaStore
import android.view.KeyEvent

/**
 * La musica, senza chiavi e senza account sviluppatore.
 *
 * Far partire un brano non passa dalle API web di Spotify — che vogliono una
 * registrazione, un accesso dell'utente e, per comandare la riproduzione, un
 * abbonamento Premium — ma dalla strada che Android prevede per gli
 * assistenti vocali: `MEDIA_PLAY_FROM_SEARCH`, la stessa richiesta che manda
 * l'assistente di sistema quando gli si dice "metti … su Spotify". Spotify la
 * riceve, cerca e fa partire il primo risultato.
 *
 * Pausa, avanti e indietro sono i tasti multimediali, gli stessi delle cuffie:
 * vanno a chi sta suonando, qualunque app sia, e non chiedono permessi.
 */
object Musica {
    private const val SPOTIFY = "com.spotify.music"

    /**
     * Fa partire `cosa` su Spotify, o lo cerca soltanto. Restituisce quale
     * strada ha funzionato: "riproduzione", "ricerca" (Spotify aperto sui
     * risultati), "web" (Spotify non c'è), così chi chiama può dirlo.
     */
    fun riproduci(contesto: Context, cosa: String, tipo: String, artista: String, soloCerca: Boolean): String {
        // Spotify cerca soprattutto per testo: l'artista nel testo della
        // ricerca distingue due canzoni con lo stesso titolo.
        val testo = if (artista.isNotBlank() && !cosa.contains(artista, ignoreCase = true)) "$cosa $artista" else cosa

        if (!soloCerca) {
            val intento = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).apply {
                setPackage(SPOTIFY)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                putExtra(SearchManager.QUERY, testo)
                when (tipo) {
                    "artist" -> {
                        putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/artist")
                        putExtra(MediaStore.EXTRA_MEDIA_ARTIST, cosa)
                    }
                    "song" -> {
                        putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/audio")
                        putExtra(MediaStore.EXTRA_MEDIA_TITLE, cosa)
                        if (artista.isNotBlank()) putExtra(MediaStore.EXTRA_MEDIA_ARTIST, artista)
                    }
                    "album" -> {
                        putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/album")
                        putExtra(MediaStore.EXTRA_MEDIA_ALBUM, cosa)
                        if (artista.isNotBlank()) putExtra(MediaStore.EXTRA_MEDIA_ARTIST, artista)
                    }
                    "playlist" -> {
                        putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/playlist")
                        putExtra("android.intent.extra.playlist", cosa)
                    }
                }
            }
            if (avvia(contesto, intento)) return "riproduzione"
        }

        val ricerca = Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:" + Uri.encode(testo))).apply {
            setPackage(SPOTIFY)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (avvia(contesto, ricerca)) return "ricerca"

        val web = Intent(Intent.ACTION_VIEW, Uri.parse("https://open.spotify.com/search/" + Uri.encode(testo))).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return if (avvia(contesto, web)) "web" else "niente"
    }

    // Senza Spotify installato la richiesta non trova nessuno: si passa alla
    // strada dopo invece di fallire.
    private fun avvia(contesto: Context, intento: Intent): Boolean =
        try {
            contesto.startActivity(intento)
            true
        } catch (e: ActivityNotFoundException) {
            false
        } catch (e: SecurityException) {
            false
        }

    /** "pause", "play", "next", "previous": il tasto multimediale corrispondente. */
    fun tasto(contesto: Context, azione: String): Boolean {
        val codice = when (azione) {
            "pause" -> KeyEvent.KEYCODE_MEDIA_PAUSE
            "play" -> KeyEvent.KEYCODE_MEDIA_PLAY
            "next" -> KeyEvent.KEYCODE_MEDIA_NEXT
            "previous" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
            else -> return false
        }
        val audio = contesto.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val ora = SystemClock.uptimeMillis()
        audio.dispatchMediaKeyEvent(KeyEvent(ora, ora, KeyEvent.ACTION_DOWN, codice, 0))
        audio.dispatchMediaKeyEvent(KeyEvent(ora, ora, KeyEvent.ACTION_UP, codice, 0))
        return true
    }
}
