package br.com.planoteologico2027.export

import android.content.ContentResolver
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri

/**
 * Gerador nativo de relatório PDF A4 (595x842 pt) usando android.graphics.pdf.PdfDocument.
 * Escreve diretamente para uma Uri selecionada via Storage Access Framework (SAF).
 */
object PdfReportExporter {

    private const val PAGE_WIDTH = 595
    private const val PAGE_HEIGHT = 842
    private const val MARGIN_X = 42f
    private const val MARGIN_TOP = 54f
    private const val MARGIN_BOTTOM = 54f

    fun writeToUri(
        contentResolver: ContentResolver,
        uri: Uri,
        lines: List<String>
    ): Result<Unit> = runCatching {
        val document = PdfDocument()
        try {
            val titlePaint = Paint().apply {
                color = Color.rgb(18, 56, 45) // ForestPrimary #12382D
                textSize = 17f
                typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
                isAntiAlias = true
            }
            val headingPaint = Paint().apply {
                color = Color.rgb(23, 47, 71) // NavyInk #172F47
                textSize = 12.5f
                typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
                isAntiAlias = true
            }
            val bodyPaint = Paint().apply {
                color = Color.rgb(32, 37, 34)
                textSize = 10.5f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                isAntiAlias = true
            }
            val footerPaint = Paint().apply {
                color = Color.rgb(110, 118, 114)
                textSize = 9f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                isAntiAlias = true
            }
            val rulePaint = Paint().apply {
                color = Color.rgb(196, 164, 108) // GoldSecondary #C4A46C
                strokeWidth = 1.2f
            }

            var pageNumber = 1
            var page = document.startPage(
                PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pageNumber).create()
            )
            var canvas = page.canvas
            var y = MARGIN_TOP

            fun finishCurrentPage() {
                canvas.drawText(
                    "Plano Teológico 2027 · Relatório pessoal de desempenho · Página $pageNumber",
                    MARGIN_X,
                    PAGE_HEIGHT - 24f,
                    footerPaint
                )
                document.finishPage(page)
            }

            fun ensureSpace(neededHeight: Float) {
                if (y + neededHeight > PAGE_HEIGHT - MARGIN_BOTTOM) {
                    finishCurrentPage()
                    pageNumber += 1
                    page = document.startPage(
                        PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pageNumber).create()
                    )
                    canvas = page.canvas
                    y = MARGIN_TOP
                }
            }

            val maxLineWidth = PAGE_WIDTH - (MARGIN_X * 2)
            lines.forEachIndexed { idx, rawLine ->
                val line = rawLine.trimEnd()
                if (line.isBlank()) {
                    y += 10f
                    return@forEachIndexed
                }

                val paint = when {
                    idx == 0 -> titlePaint
                    line.startsWith("==") || line.endsWith(":") -> headingPaint
                    else -> bodyPaint
                }
                val lineHeight = when (paint) {
                    titlePaint -> 24f
                    headingPaint -> 19f
                    else -> 15.5f
                }

                val wrapped = wrapText(line.removePrefix("==").trim(), paint, maxLineWidth)
                wrapped.forEach { segment ->
                    ensureSpace(lineHeight)
                    canvas.drawText(segment, MARGIN_X, y, paint)
                    y += lineHeight
                }
                if (idx == 0) {
                    canvas.drawLine(MARGIN_X, y - 4f, PAGE_WIDTH - MARGIN_X, y - 4f, rulePaint)
                    y += 10f
                }
            }

            finishCurrentPage()

            contentResolver.openOutputStream(uri)?.use { out ->
                document.writeTo(out)
            } ?: error("Não foi possível abrir o destino PDF selecionado.")
        } finally {
            document.close()
        }
    }

    private fun wrapText(text: String, paint: Paint, maxWidth: Float): List<String> {
        if (paint.measureText(text) <= maxWidth) return listOf(text)
        val words = text.split(" ")
        val lines = mutableListOf<String>()
        var current = StringBuilder()
        words.forEach { word ->
            val candidate = if (current.isEmpty()) word else "$current $word"
            if (paint.measureText(candidate) <= maxWidth) {
                current = StringBuilder(candidate)
            } else {
                if (current.isNotEmpty()) lines.add(current.toString())
                current = StringBuilder(word)
            }
        }
        if (current.isNotEmpty()) lines.add(current.toString())
        return lines
    }
}
