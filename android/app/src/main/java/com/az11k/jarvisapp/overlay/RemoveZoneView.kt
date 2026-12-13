package com.az11k.jarvisapp.overlay

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.view.View

/**
 * La linguetta "RIMUOVI" che compare in basso mentre si trascina la bolla.
 *
 * Una lastrina di vetro: trasparente, con il riflesso chiaro sulla metà alta
 * e il bordo che prende luce in alto e si spegne in basso — lo stesso vetro
 * della bolla. Quando la bolla le arriva sopra si tinge di rosso, così si
 * capisce che lasciando la presa lì la bolla se ne va: è il modo in cui
 * funzionano tutte le app con la bolla, e quindi quello che uno si aspetta.
 *
 * Come per la bolla, il vetro è disegnato e non calcolato su quello che c'è
 * sotto: sopra le altre app non si può leggere cosa disegnano.
 */
class RemoveZoneView(context: Context) : View(context) {

    companion object {
        private val CYAN = Color.parseColor("#00d9ff")
        private val RED = Color.parseColor("#ff2d55")
    }

    private var attiva = false

    private val pieno = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val bordo = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val testo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        isFakeBoldText = true
        letterSpacing = 0.12f
    }

    private val riquadro = RectF()
    private val meta = RectF()

    fun setAttiva(nuova: Boolean) {
        if (nuova == attiva) return
        attiva = nuova
        invalidate()
    }

    private fun conAlfa(colore: Int, alfa: Int): Int =
        Color.argb(alfa, Color.red(colore), Color.green(colore), Color.blue(colore))

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        val larghezza = width.toFloat()
        val altezza = height.toFloat()
        if (larghezza <= 0f || altezza <= 0f) return

        val colore = if (attiva) RED else CYAN
        val margine = altezza * 0.12f
        riquadro.set(margine, margine, larghezza - margine, altezza - margine)
        val raggio = riquadro.height() / 2f

        // Il corpo: vetro scuro e trasparente, che si tinge del colore. Acceso
        // è più denso, perché il rosso si deve notare.
        pieno.shader = LinearGradient(
            0f, riquadro.top, 0f, riquadro.bottom,
            intArrayOf(
                conAlfa(colore, if (attiva) 110 else 45),
                Color.argb(if (attiva) 200 else 150, 8, 16, 26),
            ),
            null,
            Shader.TileMode.CLAMP
        )
        canvas.drawRoundRect(riquadro, raggio, raggio, pieno)

        // Il riflesso sulla metà alta.
        meta.set(
            riquadro.left + raggio * 0.4f, riquadro.top + altezza * 0.03f,
            riquadro.right - raggio * 0.4f, riquadro.centerY()
        )
        pieno.shader = LinearGradient(
            0f, meta.top, 0f, meta.bottom,
            Color.argb(90, 255, 255, 255), Color.TRANSPARENT,
            Shader.TileMode.CLAMP
        )
        canvas.drawRoundRect(meta, meta.height() / 2f, meta.height() / 2f, pieno)
        pieno.shader = null

        // Il bordo: luce in alto, colore in basso.
        bordo.shader = LinearGradient(
            0f, riquadro.top, 0f, riquadro.bottom,
            Color.argb(210, 255, 255, 255), conAlfa(colore, if (attiva) 255 else 130),
            Shader.TileMode.CLAMP
        )
        bordo.strokeWidth = altezza * 0.035f
        canvas.drawRoundRect(riquadro, raggio, raggio, bordo)
        bordo.shader = null

        testo.color = if (attiva) Color.WHITE else colore
        testo.textSize = altezza * 0.28f
        // Il testo si centra sulla linea di base, non sul bordo superiore:
        // senza questa correzione resterebbe visibilmente troppo in basso.
        val centroTesto = riquadro.centerY() - (testo.descent() + testo.ascent()) / 2f
        canvas.drawText(Lingua.scegli("✕  RIMUOVI", "✕  REMOVE"), riquadro.centerX(), centroTesto, testo)
    }
}
