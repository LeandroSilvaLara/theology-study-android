package br.com.planoteologico2027.core.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.TextDecrease
import androidx.compose.material.icons.outlined.TextIncrease
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PlainTooltip
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Snackbar
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TooltipBox
import androidx.compose.material3.TooltipDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberTooltipState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import br.com.planoteologico2027.core.designsystem.PlanoBorders
import br.com.planoteologico2027.core.designsystem.PlanoSizing
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.TheologicalBook
import java.time.LocalDate
import java.time.YearMonth

/**
 * Design System 3.0 — Biblioteca Oficial Completa de 38 Componentes Reutilizáveis Theology*.
 */

enum class TheologyButtonStyle { PRIMARY, SECONDARY, TONAL, OUTLINED, DESTRUCTIVE }

enum class TheologyButtonVariant {
    PRIMARY, SECONDARY, TONAL, OUTLINE, DESTRUCTIVE;

    fun toStyle(): TheologyButtonStyle = when (this) {
        PRIMARY -> TheologyButtonStyle.PRIMARY
        SECONDARY -> TheologyButtonStyle.SECONDARY
        TONAL -> TheologyButtonStyle.TONAL
        OUTLINE -> TheologyButtonStyle.OUTLINED
        DESTRUCTIVE -> TheologyButtonStyle.DESTRUCTIVE
    }
}

enum class TheologyBadgeTone { NEUTRAL, PRIMARY, GOLD, SUCCESS, WARNING, ERROR }

data class TheologyNavItem(
    val id: String,
    val label: String,
    val icon: ImageVector,
    val selected: Boolean,
    val onClick: () -> Unit
)

data class TheologySidebarSection(
    val title: String,
    val items: List<TheologyNavItem>
)

data class TheologyTabItem(
    val id: String,
    val label: String,
    val badge: String? = null
)

data class TheologyTimelineEntry(
    val id: String,
    val dateLabel: String,
    val title: String,
    val subtitle: String? = null,
    val completed: Boolean = false,
    val onClick: (() -> Unit)? = null
)

data class TheologyChartDatum(
    val label: String,
    val value: Float,
    val maxValue: Float
)

data class TheologyCalendarMarker(
    val hasPrimaryEvent: Boolean = false,
    val hasSecondaryEvent: Boolean = false,
    val hasAlertEvent: Boolean = false,
    val isCompleted: Boolean = false
)

// 1. TheologyButton
@Composable
fun TheologyButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    style: TheologyButtonStyle = TheologyButtonStyle.PRIMARY,
    variant: TheologyButtonVariant? = null,
    icon: ImageVector? = null,
    enabled: Boolean = true
) {
    val effectiveStyle = variant?.toStyle() ?: style
    val haptics = LocalHapticFeedback.current
    val hapticsAllowed = PlanoTheme.hapticsEnabled
    val wrappedClick = {
        if (hapticsAllowed) {
            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        }
        onClick()
    }
    val btnModifier = modifier.heightIn(min = PlanoSpacing.minTouchTarget)
    val content: @Composable RowScope.() -> Unit = {
        if (icon != null) {
            Icon(imageVector = icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(PlanoSpacing.xs))
        }
        Text(text = text, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }

    when (effectiveStyle) {
        TheologyButtonStyle.PRIMARY -> Button(onClick = wrappedClick, modifier = btnModifier, enabled = enabled, content = content)
        TheologyButtonStyle.SECONDARY -> Button(
            onClick = wrappedClick,
            modifier = btnModifier,
            enabled = enabled,
            colors = ButtonDefaults.buttonColors(
                containerColor = MaterialTheme.colorScheme.secondary,
                contentColor = MaterialTheme.colorScheme.onSecondary
            ),
            content = content
        )
        TheologyButtonStyle.TONAL -> FilledTonalButton(onClick = wrappedClick, modifier = btnModifier, enabled = enabled, content = content)
        TheologyButtonStyle.OUTLINED -> OutlinedButton(onClick = wrappedClick, modifier = btnModifier, enabled = enabled, content = content)
        TheologyButtonStyle.DESTRUCTIVE -> Button(
            onClick = wrappedClick,
            modifier = btnModifier,
            enabled = enabled,
            colors = ButtonDefaults.buttonColors(
                containerColor = MaterialTheme.colorScheme.error,
                contentColor = MaterialTheme.colorScheme.onError
            ),
            content = content
        )
    }
}

// 2. TheologyIconButton
@Composable
fun TheologyIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tint: Color = MaterialTheme.colorScheme.onSurface
) {
    IconButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.size(PlanoSpacing.minTouchTarget)
    ) {
        Icon(imageVector = icon, contentDescription = contentDescription, tint = tint)
    }
}

// 3. TheologyOutlinedButton
@Composable
fun TheologyOutlinedButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true
) = TheologyButton(
    text = text,
    onClick = onClick,
    modifier = modifier,
    style = TheologyButtonStyle.OUTLINED,
    icon = icon,
    enabled = enabled
)

// 4. TheologyTextField
@Composable
fun TheologyTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    errorMessage: String? = null,
    singleLine: Boolean = true,
    minLines: Int = 1
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        placeholder = placeholder?.let { { Text(it) } },
        isError = errorMessage != null,
        supportingText = errorMessage?.let { err -> { Text(err) } },
        singleLine = singleLine,
        minLines = minLines,
        shape = MaterialTheme.shapes.small,
        modifier = modifier.fillMaxWidth()
    )
}

// 5. TheologySearchBar
@Composable
fun TheologySearchBar(
    query: String,
    onQueryChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier
) {
    OutlinedTextField(
        value = query,
        onValueChange = onQueryChange,
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = PlanoSpacing.minTouchTarget),
        placeholder = { Text(placeholder) },
        leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = "Pesquisar") },
        trailingIcon = {
            if (query.isNotEmpty()) {
                IconButton(onClick = { onQueryChange("") }) {
                    Icon(Icons.Outlined.Clear, contentDescription = "Limpar pesquisa")
                }
            }
        },
        singleLine = true,
        shape = MaterialTheme.shapes.medium
    )
}

// 6. TheologyCard
@Composable
fun TheologyCard(
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color = MaterialTheme.colorScheme.outlineVariant,
    highlighted: Boolean = false,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val resolvedBorder = if (highlighted) PlanoTheme.extendedColors.goldAccent.copy(alpha = 0.55f) else borderColor
    val resolvedContainer = if (highlighted) MaterialTheme.colorScheme.surface else containerColor
    EditorialCard(
        modifier = modifier,
        containerColor = resolvedContainer,
        borderColor = resolvedBorder,
        onClick = onClick,
        content = content
    )
}

// 7. TheologyLessonCard (Model overload + Lightweight UI overload)
@Composable
fun TheologyLessonCard(
    item: LessonWithProgress,
    formattedDate: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lesson = item.lesson
    TheologyLessonCard(
        discipline = lesson.discipline,
        dateLabel = "$formattedDate · ${lesson.schedule}",
        topic = lesson.topic,
        scripture = lesson.baseScripture,
        statusLabel = item.progress.status.label,
        completed = item.progress.status == LessonStatus.CONCLUIDA,
        isReview = lesson.type == LessonType.REVISAO,
        onClick = onClick,
        modifier = modifier,
        lessonBadge = if (lesson.type == LessonType.REVISAO) "Revisão" else "Aula ${lesson.lessonNumber ?: lesson.sequenceNumber}",
        isPartial = item.progress.status == LessonStatus.PARCIAL
    )
}

@Composable
fun TheologyLessonCard(
    discipline: String,
    dateLabel: String,
    topic: String,
    scripture: String,
    statusLabel: String,
    completed: Boolean,
    isReview: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    lessonBadge: String = if (isReview) "Revisão" else "Aula",
    isPartial: Boolean = false
) {
    val statusTone = when {
        completed -> TheologyBadgeTone.SUCCESS
        isPartial -> TheologyBadgeTone.WARNING
        else -> TheologyBadgeTone.NEUTRAL
    }

    TheologyCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = dateLabel,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            TheologyBadge(label = statusLabel, tone = statusTone)
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
            TheologyBadge(label = discipline, tone = TheologyBadgeTone.PRIMARY)
            TheologyBadge(
                label = lessonBadge,
                tone = if (isReview) TheologyBadgeTone.GOLD else TheologyBadgeTone.NEUTRAL
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = topic, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
        if (scripture.isNotBlank()) {
            Spacer(modifier = Modifier.height(PlanoSpacing.xxs))
            Text(text = scripture, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
        }
    }
}

// 8. TheologyDevotionalCard (Model overload + Lightweight UI overload)
@Composable
fun TheologyDevotionalCard(
    item: DevotionalWithProgress,
    formattedDate: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val dev = item.devotional
    TheologyDevotionalCard(
        dayLabel = "Dia ${dev.dayOfYear} · $formattedDate",
        themeBlock = dev.monthlyThemeBlock,
        bibleReading = dev.annualBibleReading,
        devotionalReading = dev.devotionalReading,
        completed = item.progress.completed,
        onClick = onClick,
        modifier = modifier
    )
}

@Composable
fun TheologyDevotionalCard(
    dayLabel: String,
    themeBlock: String,
    bibleReading: String,
    devotionalReading: String,
    completed: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    TheologyCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = themeBlock,
                style = MaterialTheme.typography.labelMedium,
                color = PlanoTheme.extendedColors.goldAccent,
                modifier = Modifier.weight(1f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.width(PlanoSpacing.xs))
            TheologyBadge(
                label = if (completed) "Lido" else dayLabel,
                tone = if (completed) TheologyBadgeTone.SUCCESS else TheologyBadgeTone.NEUTRAL
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = bibleReading, style = MaterialTheme.typography.titleLarge)
        Spacer(modifier = Modifier.height(PlanoSpacing.xxs))
        Text(
            text = devotionalReading,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

// 9. TheologyBookCard
@Composable
fun TheologyBookCard(
    book: TheologicalBook,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null
) {
    TheologyCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            TheologyBadge(label = book.discipline, tone = TheologyBadgeTone.PRIMARY)
            Text(
                text = "Ordem #${book.readingOrder}",
                style = MaterialTheme.typography.labelMedium,
                color = PlanoTheme.extendedColors.goldAccent
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = book.title, style = MaterialTheme.typography.titleLarge)
        Text(text = "${book.authors} · ${book.publisher}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (book.planUsage.isNotBlank()) {
            Spacer(modifier = Modifier.height(6.dp))
            Text(text = book.planUsage, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
        }
    }
}

// 10. TheologyAssignmentCard
@Composable
fun TheologyAssignmentCard(
    title: String,
    discipline: String,
    dateLabel: String,
    statusLabel: String,
    modifier: Modifier = Modifier,
    completed: Boolean = false,
    overdue: Boolean = false,
    supportingText: String? = null,
    onClick: (() -> Unit)? = null
) {
    val tone = when {
        completed -> TheologyBadgeTone.SUCCESS
        overdue -> TheologyBadgeTone.ERROR
        else -> TheologyBadgeTone.GOLD
    }
    TheologyCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(text = "$dateLabel · $discipline", style = MaterialTheme.typography.labelMedium, color = PlanoTheme.extendedColors.goldAccent)
            TheologyBadge(label = statusLabel, tone = tone)
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
        if (!supportingText.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(PlanoSpacing.xxs))
            Text(text = supportingText, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// 11. TheologyStatCard
@Composable
fun TheologyStatCard(
    label: String,
    value: String,
    subtitle: String = "",
    modifier: Modifier = Modifier,
    supportingText: String? = null,
    icon: ImageVector? = null,
    accentColor: Color = MaterialTheme.colorScheme.primary
) {
    val caption = supportingText ?: subtitle
    TheologyCard(modifier = modifier) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
            if (icon != null) {
                Icon(imageVector = icon, contentDescription = null, tint = accentColor, modifier = Modifier.size(18.dp))
            }
            Text(
                text = label.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(text = value, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onSurface)
        if (caption.isNotBlank()) {
            Spacer(modifier = Modifier.height(2.dp))
            Text(text = caption, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

// 12. TheologyProgressCard
@Composable
fun TheologyProgressCard(
    title: String,
    valueLabel: String,
    progress: Float,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    accentColor: Color = MaterialTheme.colorScheme.primary
) {
    TheologyCard(modifier = modifier.fillMaxWidth()) {
        TheologyProgressIndicator(
            progress = progress,
            label = title,
            valueLabel = valueLabel,
            circular = false,
            accentColor = accentColor
        )
        if (!subtitle.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
            Text(text = subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// 13. TheologyTopAppBar
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TheologyTopAppBar(
    title: String,
    subtitle: String? = null,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {}
) {
    TopAppBar(
        title = {
            Column {
                Text(text = title, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (!subtitle.isNullOrBlank()) {
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        },
        navigationIcon = {
            if (onBack != null) {
                TheologyIconButton(
                    icon = Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = "Voltar",
                    onClick = onBack
                )
            }
        },
        actions = actions,
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.background,
            titleContentColor = MaterialTheme.colorScheme.onBackground
        )
    )
}

// 14. TheologyNavigationBar
@Composable
fun TheologyNavigationBar(
    items: List<TheologyNavItem>,
    modifier: Modifier = Modifier
) {
    NavigationBar(
        modifier = modifier,
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp
    ) {
        items.forEach { item ->
            NavigationBarItem(
                selected = item.selected,
                onClick = item.onClick,
                icon = { Icon(item.icon, contentDescription = item.label) },
                label = { Text(item.label, maxLines = 1, overflow = TextOverflow.Ellipsis) }
            )
        }
    }
}

// 15. TheologyNavigationRail
@Composable
fun TheologyNavigationRail(
    items: List<TheologyNavItem>,
    modifier: Modifier = Modifier
) {
    NavigationRail(
        modifier = modifier,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        items.forEach { item ->
            NavigationRailItem(
                selected = item.selected,
                onClick = item.onClick,
                icon = { Icon(item.icon, contentDescription = item.label) },
                label = { Text(item.label, maxLines = 1, overflow = TextOverflow.Ellipsis) }
            )
        }
    }
}

// 16. TheologySidebar (Tablet / Expanded desktop-grade sidebar)
@Composable
fun TheologySidebar(
    sections: List<TheologySidebarSection>,
    modifier: Modifier = Modifier,
    header: (@Composable ColumnScope.() -> Unit)? = null
) {
    Surface(
        modifier = modifier
            .width(PlanoSizing.sidebarWidth)
            .fillMaxHeight(),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(PlanoBorders.hairline, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(PlanoSpacing.md),
            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
        ) {
            header?.invoke(this)
            sections.forEach { section ->
                Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.xxs)) {
                    Text(
                        text = section.title.uppercase(),
                        style = MaterialTheme.typography.labelSmall,
                        color = PlanoTheme.extendedColors.goldAccent,
                        modifier = Modifier.padding(horizontal = PlanoSpacing.xs, vertical = PlanoSpacing.xxs)
                    )
                    section.items.forEach { item ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = PlanoSpacing.minTouchTarget)
                                .clip(MaterialTheme.shapes.small)
                                .background(
                                    if (item.selected) MaterialTheme.colorScheme.primaryContainer else Color.Transparent
                                )
                                .clickable(role = Role.Tab, onClick = item.onClick)
                                .padding(horizontal = PlanoSpacing.sm, vertical = PlanoSpacing.xs),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                        ) {
                            Icon(
                                imageVector = item.icon,
                                contentDescription = null,
                                tint = if (item.selected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                text = item.label,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (item.selected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }
}

// 17. TheologyBottomSheet
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TheologyBottomSheet(
    title: String,
    onDismiss: () -> Unit,
    content: @Composable ColumnScope.() -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = PlanoSpacing.md)
                .padding(bottom = PlanoSpacing.xl)
        ) {
            Text(text = title, style = MaterialTheme.typography.titleLarge)
            Spacer(modifier = Modifier.height(PlanoSpacing.md))
            content()
        }
    }
}

// 18. TheologyDialog
@Composable
fun TheologyDialog(
    title: String,
    message: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    destructive: Boolean = false
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, style = MaterialTheme.typography.titleLarge) },
        text = { Text(message, style = MaterialTheme.typography.bodyMedium) },
        confirmButton = {
            TheologyButton(
                text = confirmLabel,
                onClick = onConfirm,
                style = if (destructive) TheologyButtonStyle.DESTRUCTIVE else TheologyButtonStyle.PRIMARY
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}

// 19. TheologySnackbar
@Composable
fun TheologySnackbar(
    message: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) {
    Snackbar(
        modifier = modifier,
        containerColor = MaterialTheme.colorScheme.primary,
        contentColor = MaterialTheme.colorScheme.onPrimary,
        action = if (actionLabel != null && onAction != null) {
            {
                TextButton(onClick = onAction) {
                    Text(actionLabel, color = PlanoTheme.extendedColors.goldAccent)
                }
            }
        } else null
    ) {
        Text(text = message, style = MaterialTheme.typography.bodyMedium)
    }
}

// 20. TheologyTooltip
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TheologyTooltip(
    text: String,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    TooltipBox(
        positionProvider = TooltipDefaults.rememberPlainTooltipPositionProvider(),
        tooltip = { PlainTooltip { Text(text) } },
        state = rememberTooltipState(),
        modifier = modifier,
        content = content
    )
}

// 21. TheologyBadge
@Composable
fun TheologyBadge(
    label: String,
    modifier: Modifier = Modifier,
    tone: TheologyBadgeTone = TheologyBadgeTone.NEUTRAL
) {
    val (container, content) = when (tone) {
        TheologyBadgeTone.PRIMARY -> MaterialTheme.colorScheme.primaryContainer to MaterialTheme.colorScheme.onPrimaryContainer
        TheologyBadgeTone.GOLD -> PlanoTheme.extendedColors.goldContainer to PlanoTheme.extendedColors.onGoldContainer
        TheologyBadgeTone.SUCCESS -> PlanoTheme.extendedColors.successContainer to PlanoTheme.extendedColors.success
        TheologyBadgeTone.WARNING -> PlanoTheme.extendedColors.warningContainer to PlanoTheme.extendedColors.warning
        TheologyBadgeTone.ERROR -> PlanoTheme.extendedColors.errorContainer to PlanoTheme.extendedColors.error
        TheologyBadgeTone.NEUTRAL -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
    }
    EditorialStatusBadge(label = label, containerColor = container, contentColor = content, modifier = modifier)
}

// 22. TheologyChip
@Composable
fun TheologyChip(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null
) {
    AssistChip(
        onClick = onClick,
        label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
        leadingIcon = icon?.let { { Icon(it, contentDescription = null, modifier = Modifier.size(16.dp)) } },
        modifier = modifier.heightIn(min = PlanoSpacing.minTouchTarget)
    )
}

// 23. TheologyFilterChip
@Composable
fun TheologyFilterChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = { Text(label, maxLines = 1) },
        modifier = modifier.heightIn(min = PlanoSpacing.minTouchTarget)
    )
}

// 24. TheologyTabs
@Composable
fun TheologyTabs(
    tabs: List<TheologyTabItem>,
    selectedId: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val selectedIndex = tabs.indexOfFirst { it.id == selectedId }.coerceAtLeast(0)
    ScrollableTabRow(
        selectedTabIndex = selectedIndex,
        modifier = modifier.fillMaxWidth(),
        edgePadding = PlanoSpacing.md,
        containerColor = MaterialTheme.colorScheme.background
    ) {
        tabs.forEach { tab ->
            Tab(
                selected = tab.id == selectedId,
                onClick = { onSelect(tab.id) },
                text = {
                    val caption = if (tab.badge != null) "${tab.label} (${tab.badge})" else tab.label
                    Text(caption, maxLines = 1)
                }
            )
        }
    }
}

// 25. TheologyCalendar
@Composable
fun TheologyCalendar(
    month: YearMonth,
    selectedDate: LocalDate,
    markers: Map<LocalDate, TheologyCalendarMarker>,
    onSelectDate: (LocalDate) -> Unit,
    modifier: Modifier = Modifier
) {
    val weekdays = listOf("Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb")
    val firstDay = month.atDay(1)
    val leadingBlanks = firstDay.dayOfWeek.value % 7
    val totalCells = leadingBlanks + month.lengthOfMonth()
    val rows = (totalCells + 6) / 7

    Column(modifier = modifier.fillMaxWidth()) {
        Row(modifier = Modifier.fillMaxWidth()) {
            weekdays.forEach { wd ->
                Text(
                    text = wd,
                    modifier = Modifier.weight(1f),
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        Spacer(modifier = Modifier.height(6.dp))
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            repeat(rows) { r ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    repeat(7) { c ->
                        val dayNum = r * 7 + c - leadingBlanks + 1
                        if (dayNum in 1..month.lengthOfMonth()) {
                            val date = month.atDay(dayNum)
                            val marker = markers[date]
                            val selected = date == selectedDate
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .aspectRatio(0.95f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(
                                        when {
                                            selected -> MaterialTheme.colorScheme.primary
                                            marker?.isCompleted == true -> PlanoTheme.extendedColors.successContainer
                                            else -> Color.Transparent
                                        }
                                    )
                                    .border(
                                        width = if (selected) 0.dp else PlanoBorders.hairline,
                                        color = MaterialTheme.colorScheme.outlineVariant,
                                        shape = RoundedCornerShape(8.dp)
                                    )
                                    .clickable(role = Role.Button) { onSelectDate(date) }
                                    .semantics { contentDescription = "Dia $dayNum" },
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Text(
                                    text = dayNum.toString(),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                    if (marker?.hasPrimaryEvent == true) {
                                        Box(Modifier.size(4.dp).clip(CircleShape).background(if (selected) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.primary))
                                    }
                                    if (marker?.hasSecondaryEvent == true) {
                                        Box(Modifier.size(4.dp).clip(CircleShape).background(PlanoTheme.extendedColors.goldAccent))
                                    }
                                    if (marker?.hasAlertEvent == true) {
                                        Box(Modifier.size(4.dp).clip(CircleShape).background(MaterialTheme.colorScheme.error))
                                    }
                                }
                            }
                        } else {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }
    }
}

// 26. TheologyTimeline
@Composable
fun TheologyTimeline(
    entries: List<TheologyTimelineEntry>,
    modifier: Modifier = Modifier
) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
        entries.forEach { entry ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .let { base -> if (entry.onClick != null) base.clickable(onClick = entry.onClick) else base },
                horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm),
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .padding(top = 6.dp)
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(
                            if (entry.completed) PlanoTheme.extendedColors.success else PlanoTheme.extendedColors.goldAccent
                        )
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

// 27. TheologyProgressIndicator
@Composable
fun TheologyProgressIndicator(
    progress: Float,
    label: String,
    valueLabel: String,
    modifier: Modifier = Modifier,
    circular: Boolean = true,
    accentColor: Color = MaterialTheme.colorScheme.primary
) {
    if (circular) {
        TheologyCircularProgress(
            progress = progress,
            label = label,
            valueLabel = valueLabel,
            modifier = modifier,
            accentColor = accentColor
        )
    } else {
        LabeledProgressBar(
            title = label,
            trailingText = valueLabel,
            progress = progress,
            modifier = modifier,
            accentColor = accentColor
        )
    }
}

// 28. TheologyCircularProgress
@Composable
fun TheologyCircularProgress(
    progress: Float,
    label: String,
    valueLabel: String,
    modifier: Modifier = Modifier,
    size: Dp = 84.dp,
    accentColor: Color = MaterialTheme.colorScheme.primary
) = ProgressRing(
    progress = progress,
    label = label,
    valueLabel = valueLabel,
    modifier = modifier,
    size = size,
    accentColor = accentColor
)

// 29. TheologyChart (Lightweight Editorial Bar Chart)
@Composable
fun TheologyChart(
    data: List<TheologyChartDatum>,
    modifier: Modifier = Modifier,
    barColor: Color = MaterialTheme.colorScheme.primary,
    trackColor: Color = MaterialTheme.colorScheme.surfaceVariant
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(140.dp),
        horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xxs),
        verticalAlignment = Alignment.Bottom
    ) {
        data.forEach { datum ->
            val ratio = if (datum.maxValue <= 0f) 0f else (datum.value / datum.maxValue).coerceIn(0f, 1f)
            Column(
                modifier = Modifier.weight(1f),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(0.65f)
                        .clip(RoundedCornerShape(4.dp))
                        .background(trackColor),
                    contentAlignment = Alignment.BottomCenter
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val barH = size.height * ratio
                        drawRect(
                            color = barColor,
                            topLeft = androidx.compose.ui.geometry.Offset(0f, size.height - barH),
                            size = androidx.compose.ui.geometry.Size(size.width, barH)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(PlanoSpacing.xxs))
                Text(
                    text = datum.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1
                )
            }
        }
    }
}

// 30. TheologySkeleton
@Composable
fun TheologySkeleton(
    itemCount: Int = 4,
    modifier: Modifier = Modifier
) = LoadingSkeletonList(itemCount = itemCount, modifier = modifier)

// 31. TheologyEmptyState
@Composable
fun TheologyEmptyState(
    title: String,
    message: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) = EmptyStateView(title, message, modifier, actionLabel, onAction)

// 32. TheologyErrorState
@Composable
fun TheologyErrorState(
    message: String,
    modifier: Modifier = Modifier,
    onRetry: (() -> Unit)? = null
) = ErrorStateView(message, modifier, onRetry)

// 33. TheologyLoadingState
@Composable
fun TheologyLoadingState(
    message: String = "Carregando plano teológico...",
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(PlanoSpacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
    ) {
        CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
        Text(text = message, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

// 34. TheologySectionHeader
@Composable
fun TheologySectionHeader(
    eyebrow: String,
    title: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onActionClick: (() -> Unit)? = null
) = SectionHeader(
    eyebrow = eyebrow,
    title = title,
    modifier = modifier,
    actionLabel = actionLabel,
    onActionClick = onActionClick
)

// 35. TheologyDivider
@Composable
fun TheologyDivider(modifier: Modifier = Modifier) {
    HorizontalDivider(
        modifier = modifier,
        thickness = PlanoBorders.hairline,
        color = MaterialTheme.colorScheme.outlineVariant
    )
}

// 36. TheologyAvatar
@Composable
fun TheologyAvatar(
    initials: String,
    modifier: Modifier = Modifier,
    size: Dp = PlanoSizing.avatarMd
) {
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(MaterialTheme.colorScheme.primaryContainer)
            .border(PlanoBorders.hairline, MaterialTheme.colorScheme.outlineVariant, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials.take(2).uppercase(),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onPrimaryContainer
        )
    }
}

// 37. TheologyReadingToolbar
@Composable
fun TheologyReadingToolbar(
    readingTheme: ReadingTheme,
    onSelectTheme: (ReadingTheme) -> Unit,
    onDecreaseFont: () -> Unit,
    onIncreaseFont: () -> Unit,
    onBookmark: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(PlanoBorders.hairline, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = PlanoSpacing.xs, vertical = PlanoSpacing.xxs),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xxs)) {
                ReadingTheme.entries.forEach { theme ->
                    TheologyFilterChip(
                        label = when (theme) {
                            ReadingTheme.LIGHT -> "Claro"
                            ReadingTheme.SEPIA -> "Sépia"
                            ReadingTheme.DARK -> "Escuro"
                        },
                        selected = readingTheme == theme,
                        onClick = { onSelectTheme(theme) }
                    )
                }
            }
            Row {
                TheologyIconButton(Icons.Outlined.TextDecrease, "Diminuir fonte", onDecreaseFont)
                TheologyIconButton(Icons.Outlined.TextIncrease, "Aumentar fonte", onIncreaseFont)
                TheologyIconButton(Icons.Outlined.BookmarkBorder, "Salvar marcador", onBookmark)
            }
        }
    }
}

// 38. TheologyThemeSelector
@Composable
fun TheologyThemeSelector(
    selected: ThemeMode,
    onSelect: (ThemeMode) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)
    ) {
        ThemeMode.entries.forEach { mode ->
            TheologyFilterChip(
                label = when (mode) {
                    ThemeMode.LIGHT -> "Claro"
                    ThemeMode.DARK -> "Escuro"
                    ThemeMode.SYSTEM -> "Sistema"
                },
                selected = selected == mode,
                onClick = { onSelect(mode) },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

/**
 * Adaptive Master-Detail Layout para tablets e telas largas (Expanded width).
 */
@Composable
fun AdaptiveMasterDetailPane(
    isExpandedScreen: Boolean,
    masterPane: @Composable () -> Unit,
    detailPane: @Composable () -> Unit,
    modifier: Modifier = Modifier
) {
    if (isExpandedScreen) {
        Row(
            modifier = modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
        ) {
            Box(modifier = Modifier.weight(0.45f)) { masterPane() }
            Box(modifier = Modifier.weight(0.55f)) { detailPane() }
        }
    } else {
        Box(modifier = modifier.fillMaxSize()) { masterPane() }
    }
}
