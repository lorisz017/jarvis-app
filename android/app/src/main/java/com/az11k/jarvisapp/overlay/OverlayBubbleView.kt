package com.az11k.jarvisapp.overlay

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.view.View
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * La bolla che resta sopra le altre applicazioni.
 *
 * È il reattore di J.A.R.V.I.S. dentro un disco di vetro: un nucleo che si
 * accende, un anello a tacche che gira al contrario, tre archi che girano —
 * più in fretta quando pensa — e sopra il vetro, con il suo riflesso. Il
 * colore dice cosa sta facendo, come prima: ciano a riposo, verde mentre
 * ascolta, ambra mentre pensa.
 *
 * Il vetro è **disegnato**, non calcolato su quello che c'è sotto: la bolla
 * sta sopra le altre app, e un'app non può leggere quello che disegnano le
 * altre senza catturare lo schermo. Quello che fa sembrare vetro un disco è
 * la luce — il riflesso in alto, il bordo che si accende verso la luce, il
 * centro che lascia intravedere sotto — e quella si può disegnare.
 *
 * Disegnata a mano invece che con un'immagine perché deve muoversi e
 * cambiare colore, e restare netta a qualunque densità di schermo.
 */
class OverlayBubbleView(context: Context) : View(context) {

    companion object {
        const val STATE_IDLE = "idle"
        const val STATE_LISTENING = "listening"
        const val STATE_THINKING = "thinking"
        const val STATE_SPEAKING = "speaking"

        // Gli stessi colori della palette HUD in mainStyles.jsx
        private val CYAN = Color.parseColor("#00d9ff")
        private val GREEN = Color.parseColor("#00ff9d")
        private val AMBER = Color.parseColor("#ffb300")

        private const val TACCHE = 24
    }

    private var state = STATE_IDLE
    private val avvio = System.currentTimeMillis()

    private val pieno = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val tratto = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val arco = RectF()

    // Le sfumature dipendono solo da misura e colore: si rifanno quando
    // cambiano quelli, non a ogni fotogramma.
    private var chiaveSfumature = ""
    private var alone: Shader? = null
    private var vetro: Shader? = null
    private var riflesso: Shader? = null
    private var bordoLuce: Shader? = null

    fun setBubbleState(nuovo: String) {
        if (nuovo == state) return
        state = nuovo
        invalidate()
    }

    private fun coloreStato(): Int = when (state) {
        STATE_LISTENING -> GREEN
        STATE_THINKING -> AMBER
        else -> CYAN
    }

    private fun conAlfa(colore: Int, alfa: Int): Int =
        Color.argb(alfa, Color.red(colore), Color.green(colore), Color.blue(colore))

    private fun preparaSfumature(cx: Float, cy: Float, raggio: Float, esterno: Float, colore: Int) {
        val chiave = "$width:$height:$colore"
        if (chiave == chiaveSfumature) return
        chiaveSfumature = chiave

        // L'alone: luce del colore dello stato che sfuma nel nulla attorno.
        alone = RadialGradient(
            cx, cy, esterno,
            intArrayOf(conAlfa(colore, 90), conAlfa(colore, 40), Color.TRANSPARENT),
            floatArrayOf(raggio / esterno, (raggio + (esterno - raggio) * 0.45f) / esterno, 1f),
            Shader.TileMode.CLAMP
        )

        // Il corpo di vetro: scuro e trasparente al centro, più denso e
        // colorato verso il bordo, come lo spessore di una lente.
        vetro = RadialGradient(
            cx, cy - raggio * 0.15f, raggio * 1.05f,
            intArrayOf(
                Color.argb(120, 6, 14, 22),
                Color.argb(165, 8, 18, 28),
                conAlfa(colore, 70),
            ),
            floatArrayOf(0f, 0.72f, 1f),
            Shader.TileMode.CLAMP
        )

        // Il riflesso: una mezzaluna chiara in alto, che sbiadisce scendendo.
        riflesso = LinearGradient(
            0f, cy - raggio, 0f, cy - raggio * 0.05f,
            Color.argb(105, 255, 255, 255), Color.TRANSPARENT,
            Shader.TileMode.CLAMP
        )

        // Il bordo prende luce in alto e si spegne in basso.
        bordoLuce = LinearGradient(
            0f, cy - raggio, 0f, cy + raggio,
            Color.argb(200, 255, 255, 255), conAlfa(colore, 60),
            Shader.TileMode.CLAMP
        )
    }

    // Il livello della voce ammorbidito fra un disegno e l'altro.
    private var voce = 0f

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        val lato = min(width, height).toFloat()
        if (lato <= 0f) return
        val cx = width / 2f
        val cy = height / 2f
        // Il disco lascia attorno lo spazio per l'alone.
        val esterno = lato / 2f
        val raggio = esterno * 0.78f

        val colore = coloreStato()
        val t = (System.currentTimeMillis() - avvio) / 1000f
        preparaSfumature(cx, cy, raggio, esterno, colore)

        // La voce che sta uscendo, ammorbidita: sale subito con le sillabe e
        // scende piano, come un ago che segue il suono.
        val voceAdesso = JarvisAudioModule.livelloAdesso()
        voce = if (voceAdesso > voce) voce * 0.4f + voceAdesso * 0.6f else voce * 0.82f + voceAdesso * 0.18f

        // 1. L'alone, che pulsa appena mentre ascolta, e con le parole mentre parla.
        val vivo = state == STATE_LISTENING || state == STATE_SPEAKING
        pieno.shader = alone
        pieno.alpha = if (voce > 0.02f) (170 + 85 * voce).toInt().coerceIn(0, 255)
            else if (vivo) (190 + 65 * sin(t * 4.0).toFloat()).toInt().coerceIn(0, 255) else 170
        canvas.drawCircle(cx, cy, esterno, pieno)
        pieno.alpha = 255

        // 2. Il corpo di vetro.
        pieno.shader = vetro
        canvas.drawCircle(cx, cy, raggio, pieno)
        pieno.shader = null

        // 3. Tre archi che girano: il reattore lavora. Più veloci se pensa.
        val velocita = if (state == STATE_THINKING) 260f else 60f
        val rArchi = raggio * 0.78f
        arco.set(cx - rArchi, cy - rArchi, cx + rArchi, cy + rArchi)
        tratto.shader = null
        tratto.color = colore
        tratto.alpha = 235
        tratto.strokeWidth = lato * 0.045f
        val partenza = (t * velocita) % 360f
        for (i in 0 until 3) {
            canvas.drawArc(arco, partenza + i * 120f, 70f, false, tratto)
        }

        // 4. L'anello a tacche, che gira piano al contrario.
        val rTacche = raggio * 0.58f
        val lunghezza = raggio * 0.07f
        tratto.strokeWidth = lato * 0.018f
        tratto.alpha = 150
        val rotazione = Math.toRadians((-t * 25f).toDouble())
        for (i in 0 until TACCHE) {
            val angolo = rotazione + i * 2 * Math.PI / TACCHE
            val c = cos(angolo).toFloat()
            val s = sin(angolo).toFloat()
            canvas.drawLine(
                cx + c * (rTacche - lunghezza), cy + s * (rTacche - lunghezza),
                cx + c * rTacche, cy + s * rTacche,
                tratto
            )
        }

        // 5. Il nucleo: un punto di luce, più grande quando ascolta o parla.
        val pulsazione = when {
            voce > 0.02f -> 0.28f + 0.16f * voce
            vivo -> 0.30f + 0.06f * sin(t * 6.0).toFloat()
            else -> 0.27f
        }
        val rNucleo = raggio * pulsazione
        pieno.shader = RadialGradient(
            cx, cy, rNucleo,
            intArrayOf(Color.WHITE, colore, conAlfa(colore, 0)),
            floatArrayOf(0f, 0.45f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawCircle(cx, cy, rNucleo, pieno)
        pieno.shader = null

        // 6. Sopra tutto il vetro: il riflesso in alto e il bordo che prende luce.
        pieno.shader = riflesso
        arco.set(cx - raggio * 0.86f, cy - raggio * 0.95f, cx + raggio * 0.86f, cy + raggio * 0.25f)
        canvas.drawOval(arco, pieno)
        pieno.shader = null

        tratto.shader = bordoLuce
        tratto.alpha = 255
        tratto.strokeWidth = lato * 0.022f
        canvas.drawCircle(cx, cy, raggio, tratto)
        tratto.shader = null

        // Si richiama da sola: finché la bolla è sullo schermo l'animazione va
        postInvalidateOnAnimation()
    }
}
