package br.com.planoteologico2027.core.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import kotlin.math.max

/**
 * Design System 4.0 — Biblioteca Nativa de Visualização de Dados (100% Jetpack Compose Canvas, zero WebView).
 */

data class RingSeries(
    val id: String,
    val label: String,
    val fraction: Float,
    val valueText: String,
    val color: Color
)

data class ChartLegendItem(
    val label: String,
    val color: Color,
    val value: String? = null
)

data class ChartBarPoint(
    val label: String,
    val primaryValue: Float,
    val secondaryValue: Float = 0f
)

data class ChartLinePoint(
    val label: String,
    val planned: Float,
    val actual: Float
)

data class HeatmapDayCell(
    val dateIso: String,
    val intensityLevel: Int,
    val summary: String
)

// 1. TheologySparkline
@Composable
fun TheologySparkline(
    values: List<Float>,
    color: Color,
    modifier: Modifier = Modifier,
    height: Dp = 28.dp
) {
    if (values.size < 2) return
    val maxVal = max(1f, values.maxOrNull() ?: 1f)
    val minVal = values.minOrNull() ?: 0f
    val span = max(0.001f, maxVal - minVal)

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .semantics { contentDescription = "Tendência recente com ${values.size} pontos" }
    ) {
        val stepX = size.width / (values.size - 1).coerceAtLeast(1)
        val linePath = Path()
        val areaPath = Path()

        values.forEachIndexed { idx, v ->
            val x = idx * stepX
            val norm = (v - minVal) / span
            val y = size.height - (norm * (size.height - 6f)) - 3f
            if (idx == 0) {
                linePath.moveTo(x, y)
                areaPath.moveTo(x, size.height)
                areaPath.lineTo(x, y)
            } else {
                linePath.lineTo(x, y)
                areaPath.lineTo(x, y)
            }
        }
        areaPath.lineTo(size.width, size.height)
        areaPath.close()

        drawPath(
            path = areaPath,
            brush = Brush.verticalGradient(
                colors = listOf(color.copy(alpha = 0.22f), color.copy(alpha = 0.0f))
            )
        )
        drawPath(
            path = linePath,
            color = color,
            style = Stroke(width = 4f, cap = StrokeCap.Round)
        )
    }
}

// 2. TheologyRadialProgress
@Composable
fun TheologyRadialProgress(
    fraction: Float,
    valueLabel: String,
    label: String,
    accentColor: Color = PlanoTheme.extendedColors.chartBlue,
    sizeDp: Dp = 96.dp,
    strokeWidth: Dp = 9.dp,
    modifier: Modifier = Modifier
) {
    val clamped = fraction.coerceIn(0f, 1f)
    val animated by animateFloatAsState(
        targetValue = clamped,
        animationSpec = tween(durationMillis = 650),
        label = "radialProgress"
    )
    val trackColor = MaterialTheme.colorScheme.outlineVariant

    Column(
        modifier = modifier.semantics { contentDescription = "$label: $valueLabel" },
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.size(sizeDp)) {
            Canvas(modifier = Modifier.size(sizeDp)) {
                val strokePx = strokeWidth.toPx()
                val arcSize = Size(size.width - strokePx, size.height - strokePx)
                val topLeft = Offset(strokePx / 2f, strokePx / 2f)
                drawArc(
                    color = trackColor,
                    startAngle = -90f,
                    sweepAngle = 360f,
                    useCenter = false,
                    topLeft = topLeft,
                    size = arcSize,
                    style = Stroke(width = strokePx, cap = StrokeCap.Round)
                )
                if (animated > 0f) {
                    drawArc(
                        color = accentColor,
                        startAngle = -90f,
                        sweepAngle = 360f * animated,
                        useCenter = false,
                        topLeft = topLeft,
                        size = arcSize,
                        style = Stroke(width = strokePx, cap = StrokeCap.Round)
                    )
                }
            }
            Text(
                text = valueLabel,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

// 3. TheologyMultiRingChart (Apple Fitness / Garmin inspired concentric rings)
@Composable
fun TheologyMultiRingChart(
    rings: List<RingSeries>,
    centerValue: String,
    centerLabel: String,
    modifier: Modifier = Modifier,
    diameter: Dp = 152.dp
) {
    val trackColor = MaterialTheme.colorScheme.outlineVariant
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
    ) {
        Box(
            modifier = Modifier
                .size(diameter)
                .semantics { contentDescription = "$centerLabel: $centerValue" },
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.size(diameter)) {
                val ringStroke = 11.dp.toPx()
                val ringGap = 5.dp.toPx()
                rings.take(4).forEachIndexed { idx, ring ->
                    val inset = (ringStroke / 2f) + idx * (ringStroke + ringGap)
                    val arcDim = (size.minDimension - inset * 2f).coerceAtLeast(12f)
                    val topLeft = Offset(inset, inset)
                    val arcSize = Size(arcDim, arcDim)
                    drawArc(
                        color = trackColor,
                        startAngle = -90f,
                        sweepAngle = 360f,
                        useCenter = false,
                        topLeft = topLeft,
                        size = arcSize,
                        style = Stroke(width = ringStroke, cap = StrokeCap.Round)
                    )
                    val sweep = (ring.fraction.coerceIn(0f, 1f)) * 360f
                    if (sweep > 0f) {
                        drawArc(
                            color = ring.color,
                            startAngle = -90f,
                            sweepAngle = sweep,
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = ringStroke, cap = StrokeCap.Round)
                        )
                    }
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = centerValue,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = centerLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            rings.forEach { ring ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(ring.color)
                        )
                        Text(
                            text = ring.label,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Text(
                        text = ring.valueText,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
        }
    }
}

// 4. TheologyChartTooltip
@Composable
fun TheologyChartTooltip(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 2.dp,
        shadowElevation = 3.dp
    ) {
        Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
            Text(text = title, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurface)
            Text(text = subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// 5. TheologyChartLegend
@Composable
fun TheologyChartLegend(
    items: List<ChartLegendItem>,
    modifier: Modifier = Modifier
) {
    LazyRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        items(items) { item ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(item.color)
                )
                Text(
                    text = if (item.value != null) "${item.label}: ${item.value}" else item.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

// 6. TheologyPeriodSelector
@Composable
fun TheologyPeriodSelector(
    options: List<Pair<String, String>>,
    selectedId: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .padding(3.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        options.forEach { (id, label) ->
            val selected = id == selectedId
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(if (selected) MaterialTheme.colorScheme.surface else Color.Transparent)
                    .clickable { onSelect(id) }
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelMedium,
                    color = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

// 7. TheologyEmptyChart
@Composable
fun TheologyEmptyChart(
    title: String,
    description: String,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp))
            .padding(PlanoSpacing.md),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(text = title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
            Spacer(modifier = Modifier.height(4.dp))
            Text(text = description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// 8. TheologyBarChart (Pure Compose Canvas grouped bar chart)
@Composable
fun TheologyBarChart(
    points: List<ChartBarPoint>,
    primaryColor: Color = PlanoTheme.extendedColors.chartBlue,
    secondaryColor: Color = PlanoTheme.extendedColors.chartTeal,
    height: Dp = 160.dp,
    modifier: Modifier = Modifier
) {
    if (points.isEmpty()) {
        TheologyEmptyChart(
            title = "Sem atividade no período",
            description = "Conclua aulas ou devocionais para visualizar a distribuição.",
            modifier = modifier
        )
        return
    }
    val maxVal = max(1f, points.maxOf { max(it.primaryValue, it.secondaryValue) })
    val gridColor = MaterialTheme.colorScheme.outlineVariant

    Column(modifier = modifier.fillMaxWidth()) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(height)
        ) {
            val slotW = size.width / points.size.coerceAtLeast(1)
            val barW = (slotW * 0.28f).coerceIn(6f, 24f)
            val chartH = size.height - 8f

            for (i in 0..3) {
                val y = chartH * (i / 3f)
                drawLine(color = gridColor, start = Offset(0f, y), end = Offset(size.width, y), strokeWidth = 1f)
            }

            points.forEachIndexed { idx, p ->
                val centerX = slotW * idx + slotW / 2f
                val h1 = (p.primaryValue / maxVal) * chartH
                if (h1 > 0f) {
                    drawRoundRect(
                        color = primaryColor,
                        topLeft = Offset(centerX - barW - 2f, chartH - h1),
                        size = Size(barW, h1),
                        cornerRadius = CornerRadius(6f, 6f)
                    )
                }
                val h2 = (p.secondaryValue / maxVal) * chartH
                if (h2 > 0f) {
                    drawRoundRect(
                        color = secondaryColor,
                        topLeft = Offset(centerX + 2f, chartH - h2),
                        size = Size(barW, h2),
                        cornerRadius = CornerRadius(6f, 6f)
                    )
                }
            }
        }
        Spacer(modifier = Modifier.height(6.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceAround) {
            points.forEach { p ->
                Text(
                    text = p.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1
                )
            }
        }
    }
}

// 9. TheologyAreaChart (Planned vs Actual cumulative area/line)
@Composable
fun TheologyAreaChart(
    points: List<ChartLinePoint>,
    plannedColor: Color = MaterialTheme.colorScheme.outline,
    actualColor: Color = PlanoTheme.extendedColors.chartBlue,
    height: Dp = 160.dp,
    modifier: Modifier = Modifier
) {
    if (points.size < 2) {
        TheologyEmptyChart(
            title = "Evolução em construção",
            description = "A curva planejado x realizado aparecerá conforme o cronograma de 2027.",
            modifier = modifier
        )
        return
    }
    val maxVal = max(1f, points.maxOf { max(it.planned, it.actual) })
    val gridColor = MaterialTheme.colorScheme.outlineVariant

    Column(modifier = modifier.fillMaxWidth()) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(height)
        ) {
            val stepX = size.width / (points.size - 1)
            val chartH = size.height - 8f

            for (i in 0..3) {
                val y = chartH * (i / 3f)
                drawLine(color = gridColor, start = Offset(0f, y), end = Offset(size.width, y), strokeWidth = 1f)
            }

            val plannedPath = Path()
            val actualPath = Path()
            val actualFill = Path()

            points.forEachIndexed { idx, p ->
                val x = idx * stepX
                val yPlan = chartH - (p.planned / maxVal) * chartH
                val yAct = chartH - (p.actual / maxVal) * chartH
                if (idx == 0) {
                    plannedPath.moveTo(x, yPlan)
                    actualPath.moveTo(x, yAct)
                    actualFill.moveTo(x, chartH)
                    actualFill.lineTo(x, yAct)
                } else {
                    plannedPath.lineTo(x, yPlan)
                    actualPath.lineTo(x, yAct)
                    actualFill.lineTo(x, yAct)
                }
            }
            actualFill.lineTo(size.width, chartH)
            actualFill.close()

            drawPath(
                path = actualFill,
                brush = Brush.verticalGradient(listOf(actualColor.copy(alpha = 0.25f), actualColor.copy(alpha = 0f)))
            )
            drawPath(path = plannedPath, color = plannedColor, style = Stroke(width = 3f, cap = StrokeCap.Round))
            drawPath(path = actualPath, color = actualColor, style = Stroke(width = 4.5f, cap = StrokeCap.Round))
        }
        Spacer(modifier = Modifier.height(6.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            val step = max(1, points.size / 6)
            points.filterIndexed { idx, _ -> idx % step == 0 || idx == points.lastIndex }.forEach { p ->
                Text(text = p.label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

// 10. TheologyLineChart (Grade / accuracy evolution)
@Composable
fun TheologyLineChart(
    points: List<Pair<String, Float>>,
    lineColor: Color = PlanoTheme.extendedColors.chartGold,
    maxScale: Float = 10f,
    height: Dp = 150.dp,
    modifier: Modifier = Modifier
) {
    if (points.isEmpty()) {
        TheologyEmptyChart(
            title = "Nenhuma avaliação com nota ainda",
            description = "Registre notas reais em Avaliações para visualizar sua evolução acadêmica.",
            modifier = modifier
        )
        return
    }
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
    ) {
        val chartH = size.height - 12f
        val stepX = if (points.size > 1) size.width / (points.size - 1) else size.width / 2f

        for (i in 0..3) {
            val y = chartH * (i / 3f)
            drawLine(color = gridColor, start = Offset(0f, y), end = Offset(size.width, y), strokeWidth = 1f)
        }

        val path = Path()
        points.forEachIndexed { idx, (_, value) ->
            val x = if (points.size > 1) idx * stepX else size.width / 2f
            val y = chartH - (value.coerceIn(0f, maxScale) / maxScale) * chartH
            if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
            drawCircle(color = lineColor, radius = 6f, center = Offset(x, y))
        }
        if (points.size > 1) {
            drawPath(path = path, color = lineColor, style = Stroke(width = 4f, cap = StrokeCap.Round))
        }
    }
}

// 11. TheologyHeatmap (Annual consistency grid)
@Composable
fun TheologyHeatmap(
    cells: List<HeatmapDayCell>,
    onSelectCell: (HeatmapDayCell) -> Unit = {},
    modifier: Modifier = Modifier
) {
    val l0 = MaterialTheme.colorScheme.surfaceVariant
    val l1 = PlanoTheme.extendedColors.chartTeal.copy(alpha = 0.25f)
    val l2 = PlanoTheme.extendedColors.chartTeal.copy(alpha = 0.50f)
    val l3 = PlanoTheme.extendedColors.chartTeal.copy(alpha = 0.78f)
    val l4 = PlanoTheme.extendedColors.chartTeal

    val weeks = cells.chunked(7)
    LazyRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        items(weeks) { week ->
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                week.forEach { cell ->
                    val bg = when (cell.intensityLevel.coerceIn(0, 4)) {
                        1 -> l1
                        2 -> l2
                        3 -> l3
                        4 -> l4
                        else -> l0
                    }
                    Box(
                        modifier = Modifier
                            .size(11.dp)
                            .clip(RoundedCornerShape(3.dp))
                            .background(bg)
                            .clickable { onSelectCell(cell) }
                            .semantics { contentDescription = "${cell.dateIso}: ${cell.summary}" }
                    )
                }
            }
        }
    }
}
