package br.com.planoteologico2027.core.designsystem

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * Design System 3.0 — Hierarquia Tipográfica Completa de 15 Níveis.
 *
 * - EditorialSerif: títulos de leitura, cabeçalhos e referências clássicas.
 * - CleanSans: navegação, formulários, métricas e corpo operacional.
 * - MonoTabular: datas tabulares, cronômetro Pomodoro e contagens precisas.
 */
val EditorialSerif = FontFamily.Serif
val CleanSans = FontFamily.SansSerif
val MonoTabular = FontFamily.Monospace

fun planoTypography(
    fontScale: Float = 1.0f,
    lineHeightMultiplier: Float = 1.0f
): Typography {
    val scale = fontScale.coerceIn(0.85f, 1.35f)
    val lh = lineHeightMultiplier.coerceIn(0.95f, 1.45f)
    return Typography(
        displayLarge = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = (40 * scale).sp,
            lineHeight = (48 * scale * lh).sp,
            letterSpacing = (-0.5).sp
        ),
        displayMedium = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = (32 * scale).sp,
            lineHeight = (40 * scale * lh).sp,
            letterSpacing = (-0.35).sp
        ),
        displaySmall = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.Normal,
            fontSize = (28 * scale).sp,
            lineHeight = (36 * scale * lh).sp,
            letterSpacing = (-0.25).sp
        ),
        headlineLarge = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = (26 * scale).sp,
            lineHeight = (34 * scale * lh).sp,
            letterSpacing = (-0.2).sp
        ),
        headlineMedium = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = (23 * scale).sp,
            lineHeight = (31 * scale * lh).sp,
            letterSpacing = (-0.15).sp
        ),
        headlineSmall = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.Medium,
            fontSize = (20 * scale).sp,
            lineHeight = (28 * scale * lh).sp
        ),
        titleLarge = TextStyle(
            fontFamily = EditorialSerif,
            fontWeight = FontWeight.Medium,
            fontSize = (18 * scale).sp,
            lineHeight = (25 * scale * lh).sp
        ),
        titleMedium = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = (16 * scale).sp,
            lineHeight = (22 * scale * lh).sp
        ),
        titleSmall = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = (14 * scale).sp,
            lineHeight = (20 * scale * lh).sp,
            letterSpacing = 0.1.sp
        ),
        bodyLarge = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.Normal,
            fontSize = (16 * scale).sp,
            lineHeight = (26 * scale * lh).sp
        ),
        bodyMedium = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.Normal,
            fontSize = (14 * scale).sp,
            lineHeight = (22 * scale * lh).sp
        ),
        bodySmall = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.Normal,
            fontSize = (12 * scale).sp,
            lineHeight = (18 * scale * lh).sp
        ),
        labelLarge = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = (14 * scale).sp,
            lineHeight = (20 * scale).sp,
            letterSpacing = 0.1.sp
        ),
        labelMedium = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = (12 * scale).sp,
            lineHeight = (16 * scale).sp,
            letterSpacing = 0.45.sp
        ),
        labelSmall = TextStyle(
            fontFamily = CleanSans,
            fontWeight = FontWeight.Bold,
            fontSize = (11 * scale).sp,
            lineHeight = (15 * scale).sp,
            letterSpacing = 0.75.sp
        )
    )
}
