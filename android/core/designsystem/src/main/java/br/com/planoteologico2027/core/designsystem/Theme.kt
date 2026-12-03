package br.com.planoteologico2027.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ThemeMode

@Immutable
data class PlanoExtendedColors(
    val success: Color,
    val successContainer: Color,
    val warning: Color,
    val warningContainer: Color,
    val error: Color,
    val errorContainer: Color,
    val info: Color,
    val infoContainer: Color,
    val navyAccent: Color,
    val navyContainer: Color,
    val oceanAccent: Color,
    val oceanContainer: Color,
    val goldAccent: Color,
    val goldContainer: Color,
    val onGoldContainer: Color,
    val highlightGold: Color = PlanoColors.HighlightGold,
    val highlightSky: Color = PlanoColors.HighlightSky,
    val highlightRose: Color = PlanoColors.HighlightRose,
    val highlightSage: Color = PlanoColors.HighlightSage,
    val chartBlue: Color = PlanoColors.AcademicBlue,
    val chartTeal: Color = PlanoColors.ChartTeal,
    val chartPurple: Color = PlanoColors.ChartPurple,
    val chartGold: Color = PlanoColors.ChartGold,
    val chartAmber: Color = PlanoColors.ChartAmber,
    val chartCoral: Color = PlanoColors.ChartCoral
)

private val LightExtendedColors = PlanoExtendedColors(
    success = PlanoColors.ChartTeal,
    successContainer = PlanoColors.ChartTealSoft,
    warning = PlanoColors.ChartAmber,
    warningContainer = PlanoColors.ChartAmberSoft,
    error = PlanoColors.ChartCoral,
    errorContainer = PlanoColors.ChartCoralSoft,
    info = PlanoColors.AcademicBlue,
    infoContainer = PlanoColors.AcademicBlueSoft,
    navyAccent = PlanoColors.SlateNavy40,
    navyContainer = PlanoColors.NavyContainerLight,
    oceanAccent = PlanoColors.AcademicBlue,
    oceanContainer = PlanoColors.AcademicBlueSoft,
    goldAccent = PlanoColors.ChartGold,
    goldContainer = PlanoColors.ChartGoldSoft,
    onGoldContainer = PlanoColors.OnGoldContainerLight
)

private val DarkExtendedColors = PlanoExtendedColors(
    success = PlanoColors.SuccessDark,
    successContainer = PlanoColors.SuccessContainerDark,
    warning = PlanoColors.WarningDark,
    warningContainer = PlanoColors.WarningContainerDark,
    error = PlanoColors.ErrorDark,
    errorContainer = PlanoColors.ErrorContainerDark,
    info = PlanoColors.AcademicBlue,
    infoContainer = PlanoColors.PrimaryContainerDark,
    navyAccent = PlanoColors.PrimaryDark,
    navyContainer = PlanoColors.PrimaryContainerDark,
    oceanAccent = PlanoColors.AcademicBlue,
    oceanContainer = PlanoColors.SecondaryContainerDark,
    goldAccent = PlanoColors.PremiumGold,
    goldContainer = PlanoColors.GoldContainerDark,
    onGoldContainer = PlanoColors.OnGoldContainerDark
)

val LocalPlanoExtendedColors = staticCompositionLocalOf { LightExtendedColors }
val LocalHapticsEnabled = staticCompositionLocalOf { true }

private val LightColorScheme = lightColorScheme(
    primary = PlanoColors.SlateNavy40,
    onPrimary = PlanoColors.PureWhite,
    primaryContainer = PlanoColors.NavyContainerLight,
    onPrimaryContainer = PlanoColors.OnNavyContainerLight,
    secondary = PlanoColors.AcademicBlue,
    onSecondary = PlanoColors.PureWhite,
    secondaryContainer = PlanoColors.AcademicBlueSoft,
    onSecondaryContainer = PlanoColors.OnOceanContainerLight,
    tertiary = PlanoColors.PremiumGold,
    onTertiary = PlanoColors.SlateNavy40,
    tertiaryContainer = PlanoColors.ChartGoldSoft,
    onTertiaryContainer = PlanoColors.OnGoldContainerLight,
    background = PlanoColors.SoftCanvas,
    onBackground = PlanoColors.TextPrimary,
    surface = PlanoColors.PureWhite,
    onSurface = PlanoColors.TextPrimary,
    surfaceVariant = PlanoColors.SurfaceMutedLight,
    onSurfaceVariant = PlanoColors.TextSecondary,
    outline = PlanoColors.OutlineLight,
    outlineVariant = PlanoColors.OutlineVariantLight,
    error = PlanoColors.ChartCoral,
    onError = PlanoColors.PureWhite,
    errorContainer = PlanoColors.ChartCoralSoft,
    onErrorContainer = Color(0xFF4A1515)
)

private val DarkColorScheme = darkColorScheme(
    primary = PlanoColors.PrimaryDark,
    onPrimary = PlanoColors.OnPrimaryDark,
    primaryContainer = PlanoColors.PrimaryContainerDark,
    onPrimaryContainer = PlanoColors.OnPrimaryContainerDark,
    secondary = PlanoColors.AcademicBlue,
    onSecondary = PlanoColors.PureWhite,
    secondaryContainer = PlanoColors.SecondaryContainerDark,
    onSecondaryContainer = PlanoColors.OnSecondaryContainerDark,
    tertiary = PlanoColors.PremiumGold,
    onTertiary = PlanoColors.SlateNavy40,
    tertiaryContainer = PlanoColors.GoldContainerDark,
    onTertiaryContainer = PlanoColors.OnGoldContainerDark,
    background = PlanoColors.DarkCanvas40,
    onBackground = PlanoColors.TextPrimaryDark,
    surface = PlanoColors.DarkCard40,
    onSurface = PlanoColors.TextPrimaryDark,
    surfaceVariant = PlanoColors.DarkSurfaceVariant,
    onSurfaceVariant = PlanoColors.TextSecondaryDark,
    outline = PlanoColors.DarkOutline,
    outlineVariant = PlanoColors.DarkOutlineVariant,
    error = PlanoColors.ErrorDark,
    onError = Color(0xFF4A1214),
    errorContainer = PlanoColors.ErrorContainerDark,
    onErrorContainer = Color(0xFFFFDAD6)
)

private val SepiaColorScheme = lightColorScheme(
    primary = PlanoColors.MidnightNavy,
    onPrimary = PlanoColors.PureWhite,
    primaryContainer = Color(0xFFE4DCC8),
    onPrimaryContainer = PlanoColors.SepiaTextPrimary,
    secondary = PlanoColors.DeepOcean,
    onSecondary = PlanoColors.PureWhite,
    secondaryContainer = Color(0xFFE9DFC7),
    onSecondaryContainer = PlanoColors.SepiaTextPrimary,
    tertiary = PlanoColors.PremiumGoldDark,
    onTertiary = PlanoColors.PureWhite,
    tertiaryContainer = Color(0xFFECE0C3),
    onTertiaryContainer = PlanoColors.SepiaTextPrimary,
    background = PlanoColors.SepiaBackground,
    onBackground = PlanoColors.SepiaTextPrimary,
    surface = PlanoColors.SepiaSurface,
    onSurface = PlanoColors.SepiaTextPrimary,
    surfaceVariant = PlanoColors.SepiaSurfaceVariant,
    onSurfaceVariant = PlanoColors.SepiaTextSecondary,
    outline = PlanoColors.SepiaOutline,
    outlineVariant = PlanoColors.SepiaOutlineVariant,
    error = PlanoColors.Error,
    onError = PlanoColors.PureWhite,
    errorContainer = PlanoColors.ErrorContainerLight,
    onErrorContainer = Color(0xFF4A1515)
)

@Composable
fun PlanoTeologicoTheme(
    themeMode: ThemeMode = ThemeMode.SYSTEM,
    readingFontScale: Float = 1.0f,
    lineHeightMultiplier: Float = 1.0f,
    hapticsEnabled: Boolean = true,
    readingThemeOverride: ReadingTheme? = null,
    content: @Composable () -> Unit
) {
    val isDark = when {
        readingThemeOverride == ReadingTheme.DARK -> true
        readingThemeOverride != null -> false
        themeMode == ThemeMode.DARK -> true
        themeMode == ThemeMode.LIGHT -> false
        else -> isSystemInDarkTheme()
    }
    val colorScheme = when {
        readingThemeOverride == ReadingTheme.SEPIA -> SepiaColorScheme
        isDark -> DarkColorScheme
        else -> LightColorScheme
    }
    val extendedColors = if (isDark) DarkExtendedColors else LightExtendedColors

    CompositionLocalProvider(
        LocalPlanoExtendedColors provides extendedColors,
        LocalHapticsEnabled provides hapticsEnabled
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = planoTypography(readingFontScale, lineHeightMultiplier),
            shapes = PlanoShapes,
            content = content
        )
    }
}

object PlanoTheme {
    val extendedColors: PlanoExtendedColors
        @Composable get() = LocalPlanoExtendedColors.current

    val hapticsEnabled: Boolean
        @Composable get() = LocalHapticsEnabled.current
}
