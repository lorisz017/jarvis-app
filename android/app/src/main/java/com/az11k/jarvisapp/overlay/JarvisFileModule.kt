package com.az11k.jarvisapp.overlay

import android.app.Activity
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.ByteArrayOutputStream
import kotlin.concurrent.thread

/**
 * "Salva con nome" e "Apri file" di Android, per esportare e importare i dati.
 *
 * Il posto lo sceglie lui nella finestra di sistema: Download, Drive, una
 * chiavetta. L'app riceve l'accesso a quel solo file e a nient'altro, e per
 * questo non serve nessun permesso di archiviazione.
 */
class JarvisFileModule(private val contesto: ReactApplicationContext) :
    ReactContextBaseJavaModule(contesto), ActivityEventListener {

    companion object {
        private const val SALVA = 7421
        private const val APRI = 7422

        /** Un file esportato pesa pochi kilobyte: oltre, non è uno dei nostri. */
        private const val MASSIMO = 5 * 1024 * 1024
    }

    // Una finestra per volta. Se ne parte un'altra, quella di prima si
    // considera annullata: la sua risposta non arriverebbe più.
    private var inAttesa: Promise? = null
    private var daSalvare = ""

    init {
        contesto.addActivityEventListener(this)
    }

    override fun getName(): String = "JarvisFile"

    /** Vero se ha salvato, falso se ha annullato. */
    @ReactMethod
    fun salva(nome: String, testo: String, promise: Promise) {
        daSalvare = testo
        val finestra = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, nome)
        apriFinestra(finestra, SALVA, promise)
    }

    /** Il testo del file scelto, o null se ha annullato. */
    @ReactMethod
    fun apri(promise: Promise) {
        // Qualunque tipo: passato da Drive o da una chat, un .json arriva
        // spesso marcato come file generico, e filtrando non si vedrebbe.
        val finestra = Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*")
        apriFinestra(finestra, APRI, promise)
    }

    private fun apriFinestra(finestra: Intent, richiesta: Int, promise: Promise) {
        val attivita = contesto.currentActivity
        if (attivita == null) {
            promise.reject("SENZA_ATTIVITA", Lingua.scegli("l'app deve essere aperta", "the app must be open"))
            return
        }
        inAttesa?.resolve(if (richiesta == SALVA) false else null)
        inAttesa = promise
        try {
            attivita.startActivityForResult(finestra, richiesta)
        } catch (e: Exception) {
            inAttesa = null
            promise.reject("FINESTRA", e.message ?: e.javaClass.simpleName)
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != SALVA && requestCode != APRI) return
        val promessa = inAttesa ?: return
        inAttesa = null
        val testo = daSalvare
        daSalvare = ""

        val file = data?.data
        if (resultCode != Activity.RESULT_OK || file == null) {
            promessa.resolve(if (requestCode == SALVA) false else null)
            return
        }

        // Il file può stare su Drive, cioè dall'altra parte della rete: non
        // si tocca dal thread dell'interfaccia.
        thread {
            try {
                if (requestCode == SALVA) {
                    scrivi(file, testo)
                    promessa.resolve(true)
                } else {
                    promessa.resolve(leggi(file))
                }
            } catch (e: Exception) {
                promessa.reject("FILE", e.message ?: e.javaClass.simpleName)
            }
        }
    }

    private fun scrivi(file: Uri, testo: String) {
        // "wt": se sceglie un file che esiste già lo si svuota prima, o la
        // coda di quello vecchio resterebbe in fondo a quello nuovo.
        val uscita = contesto.contentResolver.openOutputStream(file, "wt")
            ?: throw IllegalStateException(Lingua.scegli("il file non si apre", "the file does not open"))
        uscita.use { it.write(testo.toByteArray(Charsets.UTF_8)) }
    }

    private fun leggi(file: Uri): String {
        val entrata = contesto.contentResolver.openInputStream(file)
            ?: throw IllegalStateException(Lingua.scegli("il file non si apre", "the file does not open"))
        return entrata.use {
            val tutto = ByteArrayOutputStream()
            val pezzo = ByteArray(16 * 1024)
            while (true) {
                val quanti = it.read(pezzo)
                if (quanti < 0) break
                tutto.write(pezzo, 0, quanti)
                if (tutto.size() > MASSIMO) {
                    throw IllegalStateException(
                        Lingua.scegli("è troppo grande per essere un file di J.A.R.V.I.S.", "it is too big to be a J.A.R.V.I.S. file")
                    )
                }
            }
            String(tutto.toByteArray(), Charsets.UTF_8)
        }
    }

    override fun onNewIntent(intent: Intent) {
    }
}
