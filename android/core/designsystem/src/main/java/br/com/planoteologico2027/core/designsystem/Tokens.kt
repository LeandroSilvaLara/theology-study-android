package br.com.planoteologico2027.core.designsystem

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Design System 3.0 — Arquitetura Completa de 16 Categorias de Design Tokens.
 *
 * Escala de espaçamento oficial: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 dp.
 */
object PlanoSpacing {
    val none: Dp = 0.dp
    val space4: Dp = 4.dp
    val space8: Dp = 8.dp
    val space12: Dp = 12.dp
    val space16: Dp = 16.dp
    val space20: Dp = 20.dp
    val space24: Dp = 24.dp
    val space32: Dp = 32.dp
    val space40: Dp = 40.dp
    val space48: Dp = 48.dp
    val space64: Dp = 64.dp

    // Semantic aliases preserved for full module compatibility
    val xxs: Dp = space4
    val xs: Dp = space8
    val sm: Dp = space12
    val md: Dp = space16
    val lg: Dp = space20
    val xl: Dp = space24
    val xxl: Dp = space32
    val xxxl: Dp = space48

    val minTouchTarget: Dp = 48.dp
    val maxReadingWidth: Dp = 680.dp
}

object PlanoSizing {
    val touchTargetMin: Dp = 48.dp
    val buttonHeightSm: Dp = 36.dp
    val buttonHeightMd: Dp = 44.dp
    val buttonHeightLg: Dp = 48.dp
    val topBarHeight: Dp = 64.dp
    val navRailWidth: Dp = 80.dp
    val sidebarWidth: Dp = 264.dp
    val maxReadingWidth: Dp = 680.dp
    val avatarSm: Dp = 32.dp
    val avatarMd: Dp = 40.dp
    val avatarLg: Dp = 56.dp
}

object PlanoBorders {
    val hairline: Dp = 1.dp
    val focus: Dp = 2.dp
    val accentRail: Dp = 3.dp
}

object PlanoElevations {
    val flat: Dp = 0.dp
    val subtle: Dp = 1.dp
    val raised: Dp = 3.dp
    val modal: Dp = 6.dp
}

object PlanoMotion {
    const val durationFastMs: Int = 140
    const val durationStandardMs: Int = 220
    const val durationEmphasizedMs: Int = 360
    val standardEasing: Easing = CubicBezierEasing(0.2f, 0.0f, 0.0f, 1.0f)
    val emphasizedEasing: Easing = CubicBezierEasing(0.05f, 0.7f, 0.1f, 1.0f)
}

object PlanoStateAlphas {
    const val disabledContainer: Float = 0.12f
    const val disabledContent: Float = 0.38f
    const val pressedOverlay: Float = 0.10f
    const val hoverOverlay: Float = 0.06f
    const val scrimOverlay: Float = 0.45f
}

object PlanoIconSizes {
    val sm: Dp = 16.dp
    val md: Dp = 20.dp
    val lg: Dp = 24.dp
    val xl: Dp = 32.dp
}

object PlanoBreakpoints {
    val compactMax: Dp = 600.dp
    val mediumMax: Dp = 840.dp
    val expandedMin: Dp = 840.dp
}

object PlanoAccessibility {
    val minTouchTarget: Dp = 48.dp
    const val minContrastNormal: Float = 4.5f
    const val minContrastLarge: Float = 3.0f
    val focusStrokeWidth: Dp = 2.dp
}

object PlanoComponentTokens {
    val cardPadding: Dp = PlanoSpacing.space16
    val cardCornerRadius: Dp = 14.dp
    val chipCornerRadius: Dp = 8.dp
    val badgeCornerRadius: Dp = 6.dp
    val inputCornerRadius: Dp = 10.dp
    val progressTrackHeight: Dp = 6.dp
}

val PlanoShapes = Shapes(
    extraSmall = RoundedCornerShape(6.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)
