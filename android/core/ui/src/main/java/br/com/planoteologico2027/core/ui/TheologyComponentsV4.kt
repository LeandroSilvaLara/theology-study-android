package br.com.planoteologico2027.core.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.EmojiEvents
import androidx.compose.material.icons.outlined.TrendingDown
import androidx.compose.material.icons.outlined.TrendingFlat
import androidx.compose.material.icons.outlined.TrendingUp
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme

/**
 * Design System 4.0 — Componentes Premium de Aprendizagem, Bento Grid e Analytics.
 */

enum class TrendDirection { UP, DOWN, FLAT }

// 1. TheologyTrendIndicator
@Composable
fun TheologyTrendIndicator(
    label: String,
    direction: TrendDirection = TrendDirection.FLAT,
    modifier: Modifier = Modifier
) {
    val (bg, fg, icon) = when (direction) {
        TrendDirection.UP -> Triple(PlanoTheme.extendedColors.successContainer, PlanoTheme.extendedColors.success, Icons.Outlined.TrendingUp)
        TrendDirection.DOWN -> Triple(PlanoTheme.extendedColors.errorContainer, PlanoTheme.extendedColors.error, Icons.Outlined.TrendingDown)
        TrendDirection.FLAT -> Triple(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurfaceVariant, Icons.Outlined.TrendingFlat)
    }
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(bg)
            .padding(horizontal = 8.dp, vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(imageVector = icon, contentDescription = null, tint = fg, modifier = Modifier.size(13.dp))
        Text(text = label, style = MaterialTheme.typography.labelSmall, color = fg, maxLines = 1)
    }
}

// 2. TheologyMetricCard
@Composable
fun TheologyMetricCard(
    label: String,
    value: String,
    subtitle: String,
    icon: ImageVector,
    accentColor: Color = PlanoTheme.extendedColors.chartBlue,
    accentSoftColor: Color = PlanoTheme.extendedColors.infoContainer,
    sparklineValues: List<Float> = emptyList(),
    trendLabel: String? = null,
    trendDirection: TrendDirection = TrendDirection.FLAT,
    onClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp))
            .let { if (onClick != null) it.clickable(onClick = onClick) else it },
        color = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(PlanoSpacing.md), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(accentSoftColor),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(imageVector = icon, contentDescription = null, tint = accentColor, modifier = Modifier.size(18.dp))
                }
                if (trendLabel != null) {
                    TheologyTrendIndicator(label = trendLabel, direction = trendDirection)
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = value,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (sparklineValues.size >= 2) {
                TheologySparkline(values = sparklineValues, color = accentColor, height = 22.dp)
            }
        }
    }
}

// 3. TheologyDashboardHeader (Compact executive header — zero giant dark banner)
@Composable
fun TheologyDashboardHeader(
    greeting: String,
    dateLabel: String,
    subtitle: String? = null,
    statusBadge: String? = null,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(PlanoSpacing.md),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = dateLabel.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = PlanoTheme.extendedColors.goldAccent
                )
                Text(
                    text = greeting,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                if (!subtitle.isNullOrBlank()) {
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            if (!statusBadge.isNullOrBlank()) {
                Spacer(modifier = Modifier.width(8.dp))
                EditorialStatusBadge(
                    label = statusBadge,
                    containerColor = PlanoTheme.extendedColors.goldContainer,
                    contentColor = PlanoTheme.extendedColors.onGoldContainer
                )
            }
        }
    }
}

// 4. TheologyWeeklyGoal
@Composable
fun TheologyWeeklyGoal(
    completedMinutes: Int,
    goalMinutes: Int,
    onStartSession: () -> Unit,
    modifier: Modifier = Modifier
) {
    val safeGoal = goalMinutes.coerceAtLeast(1)
    val fraction = (completedMinutes.toFloat() / safeGoal).coerceIn(0f, 1f)
    val pct = (fraction * 100f).toInt()
    TheologyCard(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "META SEMANAL",
                    style = MaterialTheme.typography.labelSmall,
                    color = PlanoTheme.extendedColors.goldAccent
                )
                Text(
                    text = "$completedMinutes / $goalMinutes min ($pct%)",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
            }
            TheologyOutlinedButton(text = "Focar", onClick = onStartSession)
        }
        Spacer(modifier = Modifier.height(10.dp))
        LinearProgressIndicator(
            progress = { fraction },
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(RoundedCornerShape(6.dp)),
            color = PlanoTheme.extendedColors.chartTeal,
            trackColor = MaterialTheme.colorScheme.surfaceVariant
        )
    }
}

// 5. TheologySubjectCard
@Composable
fun TheologySubjectCard(
    discipline: String,
    completedCount: Int,
    totalCount: Int,
    booksCount: Int,
    accentColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val fraction = if (totalCount > 0) completedCount.toFloat() / totalCount else 0f
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick),
        color = MaterialTheme.colorScheme.surface
    ) {
        Column(modifier = Modifier.padding(PlanoSpacing.md), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(modifier = Modifier.size(10.dp).clip(CircleShape).background(accentColor))
                    Text(
                        text = discipline,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Text(
                    text = "${(fraction * 100f).toInt()}%",
                    style = MaterialTheme.typography.labelLarge,
                    color = accentColor
                )
            }
            LinearProgressIndicator(
                progress = { fraction.coerceIn(0f, 1f) },
                modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)),
                color = accentColor,
                trackColor = MaterialTheme.colorScheme.surfaceVariant
            )
            Text(
                text = "$completedCount/$totalCount encontros · $booksCount obra(s) oficiais",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

// 6. TheologyBookProgressCard (Editorial typographic book cover + persisted progress)
@Composable
fun TheologyBookProgressCard(
    title: String,
    author: String,
    discipline: String,
    progressPercent: Int,
    spineColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick),
        color = MaterialTheme.colorScheme.surface
    ) {
        Row(
            modifier = Modifier.padding(PlanoSpacing.sm),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .width(56.dp)
                    .height(78.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(spineColor)
                    .padding(6.dp),
                contentAlignment = Alignment.BottomStart
            ) {
                Text(
                    text = discipline.take(4).uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.9f),
                    maxLines = 1
                )
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(text = title, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(text = author, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                LinearProgressIndicator(
                    progress = { (progressPercent.coerceIn(0, 100)) / 100f },
                    modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(4.dp)),
                    color = spineColor,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant
                )
                Text(
                    text = if (progressPercent == 0) "Não iniciado" else "$progressPercent% concluído",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

// 7. TheologyActivityTimeline
@Composable
fun TheologyActivityTimeline(
    entries: List<TheologyTimelineEntry>,
    modifier: Modifier = Modifier
) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        entries.forEach { entry ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .let { if (entry.onClick != null) it.clickable { entry.onClick.invoke() } else it }
                    .padding(vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .padding(top = 5.dp)
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(if (entry.completed) PlanoTheme.extendedColors.chartTeal else PlanoTheme.extendedColors.chartBlue)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(text = entry.dateLabel, style = MaterialTheme.typography.labelSmall, color = PlanoTheme.extendedColors.goldAccent)
                    Text(text = entry.title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    if (!entry.subtitle.isNullOrBlank()) {
                        Text(text = entry.subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

// 8. TheologyAchievementCard
@Composable
fun TheologyAchievementCard(
    title: String,
    description: String,
    progressLabel: String,
    progressFraction: Float,
    unlocked: Boolean,
    modifier: Modifier = Modifier
) {
    val accent = if (unlocked) PlanoTheme.extendedColors.chartGold else MaterialTheme.colorScheme.onSurfaceVariant
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .border(
                1.dp,
                if (unlocked) PlanoTheme.extendedColors.chartGold.copy(alpha = 0.5f) else MaterialTheme.colorScheme.outlineVariant,
                RoundedCornerShape(16.dp)
            ),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface
    ) {
        Row(
            modifier = Modifier.padding(PlanoSpacing.md),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (unlocked) PlanoTheme.extendedColors.goldContainer else MaterialTheme.colorScheme.surfaceVariant),
                contentAlignment = Alignment.Center
            ) {
                Icon(imageVector = Icons.Outlined.EmojiEvents, contentDescription = null, tint = accent, modifier = Modifier.size(22.dp))
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(text = title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                Text(text = description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                LinearProgressIndicator(
                    progress = { progressFraction.coerceIn(0f, 1f) },
                    modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(4.dp)),
                    color = if (unlocked) PlanoTheme.extendedColors.chartGold else PlanoTheme.extendedColors.chartBlue,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant
                )
                Text(text = progressLabel, style = MaterialTheme.typography.labelSmall, color = accent)
            }
        }
    }
}

// 9. TheologyBentoGrid
@Composable
fun TheologyBentoGrid(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md),
        content = content
    )
}
