package br.com.planoteologico2027.core.designsystem

import androidx.compose.ui.graphics.Color

/**
 * Design System 3.0 — Paleta Editorial Teológica Premium.
 *
 * Direção visual oficial sincronizada entre Web e Android Nativo:
 * - Midnight Navy: #0F2034
 * - Deep Ocean:    #234B63
 * - Premium Gold:  #C5A572
 * - Ivory:         #F8F6F0
 * - Pure White:    #FFFFFF
 * - Dark Bg:       #101820
 * - Dark Surface:  #192630
 * - Text Primary:  #172635
 * - Text Secondary:#64748B
 * - Success:       #25805C
 * - Warning:       #B98532
 * - Error:         #BC4545
 */
object PlanoColors {
    // Design System 3.0 Core Brand Tokens
    val MidnightNavy = Color(0xFF0F2034)
    val MidnightNavyHover = Color(0xFF172F4B)
    val DeepOcean = Color(0xFF234B63)
    val DeepOceanLight = Color(0xFF2F6280)
    val PremiumGold = Color(0xFFC5A572)
    val PremiumGoldDark = Color(0xFF9A7A45)
    val Ivory = Color(0xFFF8F6F0)
    val PureWhite = Color(0xFFFFFFFF)

    // Light Surfaces & Borders
    val SurfaceMutedLight = Color(0xFFF1EEE6)
    val SurfaceElevatedLight = Color(0xFFFCFBF8)
    val OutlineLight = Color(0xFFD5DCE3)
    val OutlineVariantLight = Color(0xFFE6E2D8)
    val TextPrimary = Color(0xFF172635)
    val TextSecondary = Color(0xFF64748B)
    val TextMutedLight = Color(0xFF7B8A9C)

    // Brand Containers (Light)
    val NavyContainerLight = Color(0xFFE6EDF4)
    val OnNavyContainerLight = Color(0xFF0F2034)
    val OceanContainerLight = Color(0xFFE2EEF4)
    val OnOceanContainerLight = Color(0xFF153447)
    val GoldContainerLight = Color(0xFFF5EFE2)
    val OnGoldContainerLight = Color(0xFF473618)

    // Dark Surfaces & Brand Tokens (OLED-friendly Deep Slate Navy)
    val DarkBackground = Color(0xFF101820)
    val DarkSurface = Color(0xFF192630)
    val DarkSurfaceVariant = Color(0xFF223340)
    val DarkOutline = Color(0xFF334859)
    val DarkOutlineVariant = Color(0xFF263847)
    val TextPrimaryDark = Color(0xFFF1F5F9)
    val TextSecondaryDark = Color(0xFF94A3B8)
    val PrimaryDark = Color(0xFF8AB6D6)
    val OnPrimaryDark = Color(0xFF0B1929)
    val PrimaryContainerDark = Color(0xFF1C354C)
    val OnPrimaryContainerDark = Color(0xFFDCEAF6)
    val SecondaryDark = Color(0xFF9EC5DC)
    val OnSecondaryDark = Color(0xFF0F2432)
    val SecondaryContainerDark = Color(0xFF203D4F)
    val OnSecondaryContainerDark = Color(0xFFD9ECF6)
    val GoldContainerDark = Color(0xFF3F331E)
    val OnGoldContainerDark = Color(0xFFF3E2C0)

    // Sepia Reading Theme Surfaces (Kindle / Apple Books comfort)
    val SepiaBackground = Color(0xFFF4ECD8)
    val SepiaSurface = Color(0xFFFAF4E6)
    val SepiaSurfaceVariant = Color(0xFFECE2CA)
    val SepiaOutline = Color(0xFFD2C3A3)
    val SepiaOutlineVariant = Color(0xFFE3D7BD)
    val SepiaTextPrimary = Color(0xFF3B2F23)
    val SepiaTextSecondary = Color(0xFF6D5B47)

    // Editorial Text Highlight Tints (Reading Mode)
    val HighlightGold = Color(0x55E7C975)
    val HighlightSky = Color(0x4D7DB2D9)
    val HighlightRose = Color(0x4DD98E9A)
    val HighlightSage = Color(0x4D78B899)

    // Semantic Academic Status Tokens
    val Success = Color(0xFF25805C)
    val SuccessContainerLight = Color(0xFFE5F4EE)
    val SuccessDark = Color(0xFF6CD3A8)
    val SuccessContainerDark = Color(0xFF173D2E)

    val Warning = Color(0xFFB98532)
    val WarningContainerLight = Color(0xFFFAF1DF)
    val WarningDark = Color(0xFFE4BC73)
    val WarningContainerDark = Color(0xFF423117)

    val Error = Color(0xFFBC4545)
    val ErrorContainerLight = Color(0xFFFCE9E9)
    val ErrorDark = Color(0xFFF09292)
    val ErrorContainerDark = Color(0xFF4A1F22)

    val Info = DeepOcean
    val InfoContainerLight = OceanContainerLight
    val InfoDark = PrimaryDark
    val InfoContainerDark = PrimaryContainerDark

    // Design System 4.0 — Premium Learning & Data Visualization Palette
    val SlateNavy40 = Color(0xFF142438)
    val AcademicBlue = Color(0xFF5275C8)
    val AcademicBlueSoft = Color(0xFFEDF2FC)
    val SoftCanvas = Color(0xFFF3F5F9)
    val DarkCanvas40 = Color(0xFF0D1521)
    val DarkCard40 = Color(0xFF172230)
    val ChartTeal = Color(0xFF238C77)
    val ChartTealSoft = Color(0xFFE7F5F2)
    val ChartPurple = Color(0xFF9272CB)
    val ChartPurpleSoft = Color(0xFFF3EEFA)
    val ChartGold = Color(0xFFC5913D)
    val ChartGoldSoft = Color(0xFFFCF6EA)
    val ChartAmber = Color(0xFFDC8C38)
    val ChartAmberSoft = Color(0xFFFDF3E7)
    val ChartCoral = Color(0xFFC94D55)
    val ChartCoralSoft = Color(0xFFFCECED)

    // Backward-compatible aliases (DS 2.0 -> DS 3.0 -> DS 4.0)
    val ForestPrimary = MidnightNavy
    val ForestPrimaryLight = DeepOcean
    val ForestPrimaryContainerLight = NavyContainerLight
    val OnForestPrimaryContainerLight = OnNavyContainerLight
    val NavyInk = MidnightNavy
    val NavyAccentDark = PrimaryDark
    val NavyContainerDark = PrimaryContainerDark
    val GoldSecondary = PremiumGold
    val GoldSecondaryDark = PremiumGoldDark
    val ParchmentBackgroundLight = SoftCanvas
    val SurfaceLight = PureWhite
    val SurfaceVariantLight = SurfaceMutedLight
    val TextPrimaryLight = TextPrimary
    val TextSecondaryLight = TextSecondary
    val DeepForestBackgroundDark = DarkCanvas40
    val SurfaceDark = DarkCard40
    val SurfaceVariantDark = DarkSurfaceVariant
    val OutlineDark = DarkOutline
    val OutlineVariantDark = DarkOutlineVariant
    val SuccessLight = Success
    val WarningLight = Warning
    val ErrorLight = Error
    val InfoLight = Info
}
