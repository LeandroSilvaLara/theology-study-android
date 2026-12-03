package br.com.planoteologico2027.feature.devotional

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.AutoStories
import androidx.compose.material.icons.outlined.BookmarkAdd
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.CloseFullscreen
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material.icons.outlined.Star
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.designsystem.EditorialSerif
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTeologicoTheme
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.HighlightColor
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LabeledProgressBar
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyFilterChip
import br.com.planoteologico2027.core.ui.TheologySearchBar

@Composable
fun DevotionalRoute(
    initialDevotionalId: String? = null,
    viewModel: DevotionalViewModel = hiltViewModel()
) {
    LaunchedEffect(initialDevotionalId) {
        if (initialDevotionalId != null) viewModel.selectById(initialDevotionalId)
    }
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val statusMsg by viewModel.autoSaveStatus.collectAsStateWithLifecycle()

    DevotionalScreen(
        state = state,
        autoSaveStatus = statusMsg,
        onStepDay = viewModel::stepDay,
        onToggleImmersiveMode = viewModel::toggleImmersiveMode,
        onUpdateReadingTheme = viewModel::updateReadingTheme,
        onUpdateFontScale = viewModel::updateFontScale,
        onUpdateLineHeight = viewModel::updateLineHeight,
        onToggleCompleted = viewModel::toggleCompleted,
        onDeleteHighlight = viewModel::deleteHighlight,
        onScheduleAutoSaveRecords = viewModel::scheduleAutoSaveRecords,
        onUpdateDiaryQuery = viewModel::updateDiaryQuery,
        onToggleDiaryFavoritesOnly = viewModel::toggleDiaryFavoritesOnly,
        onToggleDiaryFavorite = viewModel::toggleDiaryFavorite,
        onDeleteDiaryEntry = viewModel::deleteDiaryEntry,
        onAddHighlight = viewModel::addHighlight,
        onSaveDiaryEntry = viewModel::saveDiaryEntry
    )
}

@Composable
fun DevotionalScreen(
    state: UiState<DevotionalScreenData>,
    autoSaveStatus: String? = null,
    onStepDay: (Int) -> Unit,
    onToggleImmersiveMode: () -> Unit,
    onUpdateReadingTheme: (ReadingTheme) -> Unit,
    onUpdateFontScale: (Float) -> Unit,
    onUpdateLineHeight: (Float) -> Unit,
    onToggleCompleted: (br.com.planoteologico2027.core.model.DevotionalProgress) -> Unit,
    onDeleteHighlight: (String) -> Unit,
    onScheduleAutoSaveRecords: (br.com.planoteologico2027.core.model.DevotionalProgress, String, String) -> Unit,
    onUpdateDiaryQuery: (String) -> Unit,
    onToggleDiaryFavoritesOnly: () -> Unit,
    onToggleDiaryFavorite: (br.com.planoteologico2027.core.model.DevotionalJournalEntry) -> Unit,
    onDeleteDiaryEntry: (String) -> Unit,
    onAddHighlight: (String, String, HighlightColor, Boolean, String) -> Unit,
    onSaveDiaryEntry: (String?, String?, java.time.LocalDate, String, String, String, Boolean) -> Unit
) {
    when (val current = state) {
        UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(PlanoSpacing.md))
        is UiState.Empty -> EmptyStateView("Devocionais indisponíveis", current.message, Modifier.padding(PlanoSpacing.md))
        is UiState.Error -> ErrorStateView(current.message, Modifier.padding(PlanoSpacing.md))
        is UiState.Success -> {
            val data = current.data
            var activeTab by remember { mutableIntStateOf(0) }
            var showHighlightDialog by remember { mutableStateOf(false) }
            var showDiaryDialog by remember { mutableStateOf(false) }

            val rPrefs = data.readingPreferences
            PlanoTeologicoTheme(
                themeMode = when (rPrefs.readingTheme) {
                    ReadingTheme.DARK -> ThemeMode.DARK
                    ReadingTheme.LIGHT, ReadingTheme.SEPIA -> ThemeMode.LIGHT
                },
                readingThemeOverride = rPrefs.readingTheme,
                readingFontScale = rPrefs.fontScale,
                lineHeightMultiplier = rPrefs.lineHeightMultiplier,
                hapticsEnabled = rPrefs.hapticsEnabled
            ) {
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        if (!data.immersiveMode) {
                            TabRow(selectedTabIndex = activeTab) {
                                Tab(selected = activeTab == 0, onClick = { activeTab = 0 }, text = { Text("Leitura 2027") })
                                Tab(selected = activeTab == 1, onClick = { activeTab = 1 }, text = { Text("Diário Privado (${data.journalEntries.size})") })
                            }
                        }

                        if (activeTab == 0) {
                            val item = data.selected
                            val dev = item.devotional
                            val progress = item.progress
                            var personalRecord by remember(dev.id) { mutableStateOf(progress.personalRecord) }
                            var answeredPrayer by remember(dev.id) { mutableStateOf(progress.answeredPrayer) }

                            LazyColumn(
                                modifier = Modifier.fillMaxSize(),
                                contentPadding = PaddingValues(PlanoSpacing.md),
                                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                            ) {
                                if (!data.immersiveMode) {
                                    item {
                                        EditorialCard {
                                            LabeledProgressBar(
                                                title = "Progresso devocional anual",
                                                trailingText = "${data.completedCount}/${data.totalCount} (${(data.annualFraction * 100).toInt()}%)",
                                                progress = data.annualFraction,
                                                accentColor = PlanoTheme.extendedColors.success
                                            )
                                        }
                                    }
                                }

                                item {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        IconButton(onClick = { onStepDay(-1) }, enabled = data.selectedIndex > 0) {
                                            Icon(Icons.AutoMirrored.Outlined.KeyboardArrowLeft, contentDescription = "Dia anterior")
                                        }
                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                            Text("DIA ${dev.dayOfYear} DE ${data.totalCount}", style = MaterialTheme.typography.labelSmall, color = PlanoTheme.extendedColors.goldAccent)
                                            Text("${ExcelDateConverter.formatBrDate(dev.date)} · ${dev.weekdayLabel}", style = MaterialTheme.typography.titleMedium)
                                        }
                                        IconButton(onClick = { onStepDay(1) }, enabled = data.selectedIndex < data.allDevotionals.lastIndex) {
                                            Icon(Icons.AutoMirrored.Outlined.KeyboardArrowRight, contentDescription = "Próximo dia")
                                        }
                                    }
                                }

                                item {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        EditorialStatusBadge(
                                            label = if (progress.completed) "Leitura concluída" else "Pendente",
                                            containerColor = if (progress.completed) PlanoTheme.extendedColors.successContainer else MaterialTheme.colorScheme.surfaceVariant,
                                            contentColor = if (progress.completed) PlanoTheme.extendedColors.success else MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            IconButton(onClick = { showHighlightDialog = true }) {
                                                Icon(Icons.Outlined.BookmarkAdd, contentDescription = "Destacar ou marcar")
                                            }
                                            OutlinedButton(
                                                onClick = onToggleImmersiveMode,
                                                modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
                                            ) {
                                                Icon(if (data.immersiveMode) Icons.Outlined.CloseFullscreen else Icons.Outlined.AutoStories, contentDescription = null)
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Text(if (data.immersiveMode) "Sair" else "Leitura")
                                            }
                                        }
                                    }
                                }

                                if (data.immersiveMode) {
                                    item {
                                        EditorialCard {
                                            Text("Tema de leitura (Claro / Escuro / Sépia)", style = MaterialTheme.typography.labelMedium)
                                            Spacer(modifier = Modifier.height(6.dp))
                                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                                ReadingTheme.entries.forEachIndexed { idx, theme ->
                                                    SegmentedButton(
                                                        selected = rPrefs.readingTheme == theme,
                                                        onClick = { onUpdateReadingTheme(theme) },
                                                        shape = SegmentedButtonDefaults.itemShape(idx, ReadingTheme.entries.size)
                                                    ) {
                                                        Text(theme.label, maxLines = 1)
                                                    }
                                                }
                                            }
                                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                                            Text("Fonte (${(rPrefs.fontScale * 100).toInt()}%)", style = MaterialTheme.typography.labelMedium)
                                            Slider(value = rPrefs.fontScale, onValueChange = onUpdateFontScale, valueRange = 0.9f..1.35f)
                                            Text("Entrelinha (${"%.2fx".format(rPrefs.lineHeightMultiplier)})", style = MaterialTheme.typography.labelMedium)
                                            Slider(value = rPrefs.lineHeightMultiplier, onValueChange = onUpdateLineHeight, valueRange = 1.0f..1.45f)
                                        }
                                    }
                                }

                                item {
                                    val readingSize = (17f * rPrefs.fontScale).sp
                                    val readingLineHeight = (26f * rPrefs.fontScale * rPrefs.lineHeightMultiplier).sp

                                    EditorialCard {
                                        Text(dev.monthlyThemeBlock.uppercase(), style = MaterialTheme.typography.labelSmall, color = PlanoTheme.extendedColors.goldAccent)
                                        Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                                        Text("Leitura bíblica anual", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Text(
                                            text = dev.annualBibleReading,
                                            fontFamily = EditorialSerif,
                                            fontSize = (24f * rPrefs.fontScale).sp,
                                            lineHeight = (31f * rPrefs.fontScale * rPrefs.lineHeightMultiplier).sp,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                        HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.md))
                                        Text("Leitura devocional", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = dev.devotionalReading,
                                            fontSize = readingSize,
                                            lineHeight = readingLineHeight,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.md))
                                        Text("Orientação para meditação e oração", style = MaterialTheme.typography.labelMedium, color = PlanoTheme.extendedColors.goldAccent)
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = dev.meditationAndPrayerGuide,
                                            fontFamily = EditorialSerif,
                                            fontSize = readingSize,
                                            lineHeight = readingLineHeight,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        Spacer(modifier = Modifier.height(PlanoSpacing.lg))
                                        Button(
                                            onClick = { onToggleCompleted(progress) },
                                            modifier = Modifier.fillMaxWidth().heightIn(min = PlanoSpacing.minTouchTarget),
                                            colors = if (progress.completed) {
                                                ButtonDefaults.buttonColors(containerColor = PlanoTheme.extendedColors.success, contentColor = MaterialTheme.colorScheme.onPrimary)
                                            } else ButtonDefaults.buttonColors()
                                        ) {
                                            Icon(if (progress.completed) Icons.Outlined.CheckCircle else Icons.Outlined.RadioButtonUnchecked, contentDescription = null)
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Text(if (progress.completed) "Leitura concluída" else "Marcar devocional como lido")
                                        }
                                    }
                                }

                                if (data.highlights.isNotEmpty()) {
                                    item {
                                        EditorialCard {
                                            SectionHeader(eyebrow = "Leitura ativa", title = "Destaques e marcadores (${data.highlights.size})")
                                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                            data.highlights.forEach { hl ->
                                                val tint = when (hl.color) {
                                                    HighlightColor.GOLD -> PlanoTheme.extendedColors.highlightGold
                                                    HighlightColor.SKY -> PlanoTheme.extendedColors.highlightSky
                                                    HighlightColor.ROSE -> PlanoTheme.extendedColors.highlightRose
                                                    HighlightColor.SAGE -> PlanoTheme.extendedColors.highlightSage
                                                }
                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .padding(vertical = 4.dp)
                                                        .clip(RoundedCornerShape(10.dp))
                                                        .background(tint)
                                                        .padding(10.dp),
                                                    horizontalArrangement = Arrangement.SpaceBetween,
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Column(modifier = Modifier.weight(1f)) {
                                                        Text(
                                                            text = if (hl.isBookmark) "★ Marcador: ${hl.excerpt}" else hl.excerpt,
                                                            style = MaterialTheme.typography.bodyMedium,
                                                            color = MaterialTheme.colorScheme.onSurface
                                                        )
                                                        if (hl.note.isNotBlank()) {
                                                            Text(hl.note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                        }
                                                    }
                                                    IconButton(onClick = { onDeleteHighlight(hl.id) }) {
                                                        Icon(Icons.Outlined.DeleteOutline, contentDescription = "Remover destaque")
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                item {
                                    EditorialCard {
                                        Text("Registro pessoal (privado neste aparelho)", style = MaterialTheme.typography.titleMedium)
                                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                        OutlinedTextField(
                                            value = personalRecord,
                                            onValueChange = {
                                                personalRecord = it
                                                onScheduleAutoSaveRecords(progress, it, answeredPrayer)
                                            },
                                            modifier = Modifier.fillMaxWidth(),
                                            minLines = 3,
                                            placeholder = { Text("Reflexões sobre a leitura bíblica e devocional de hoje...") }
                                        )
                                        Spacer(modifier = Modifier.height(PlanoSpacing.md))
                                        Text("Oração respondida", style = MaterialTheme.typography.titleMedium)
                                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                        OutlinedTextField(
                                            value = answeredPrayer,
                                            onValueChange = {
                                                answeredPrayer = it
                                                onScheduleAutoSaveRecords(progress, personalRecord, it)
                                            },
                                            modifier = Modifier.fillMaxWidth(),
                                            minLines = 2,
                                            placeholder = { Text("Pedidos de oração e ações de graças registradas...") }
                                        )
                                        autoSaveStatus?.let { status ->
                                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                            Text(text = status, style = MaterialTheme.typography.bodySmall, color = PlanoTheme.extendedColors.success)
                                        }
                                    }
                                }
                            }
                        } else {
                            // Diário Devocional Privado
                            LazyColumn(
                                modifier = Modifier.fillMaxSize(),
                                contentPadding = PaddingValues(PlanoSpacing.md),
                                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                            ) {
                                item {
                                    TheologySearchBar(
                                        query = data.diaryQuery,
                                        onQueryChange = onUpdateDiaryQuery,
                                        placeholder = "Pesquisar reflexões e orações..."
                                    )
                                }
                                item {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        TheologyFilterChip(
                                            label = "Favoritos ★",
                                            selected = data.diaryFavoritesOnly,
                                            onClick = onToggleDiaryFavoritesOnly
                                        )
                                        TheologyButton(
                                            text = "Nova entrada",
                                            onClick = { showDiaryDialog = true }
                                        )
                                    }
                                }
                                if (data.journalEntries.isEmpty()) {
                                    item {
                                        EmptyStateView(
                                            title = "Diário devocional privado",
                                            message = "Registre reflexões pessoais, pedidos de oração e orações respondidas. Nunca é sincronizado ou exibido em widgets sem sua permissão explícita.",
                                            actionLabel = "Escrever reflexão",
                                            onAction = { showDiaryDialog = true }
                                        )
                                    }
                                } else {
                                    items(data.journalEntries, key = { it.id }) { entry ->
                                        EditorialCard {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = ExcelDateConverter.formatFullDate(entry.date),
                                                    style = MaterialTheme.typography.labelMedium,
                                                    color = PlanoTheme.extendedColors.goldAccent
                                                )
                                                Row {
                                                    IconButton(onClick = { onToggleDiaryFavorite(entry) }) {
                                                        Icon(
                                                            if (entry.isFavorite) Icons.Outlined.Star else Icons.Outlined.StarOutline,
                                                            contentDescription = "Favoritar",
                                                            tint = if (entry.isFavorite) PlanoTheme.extendedColors.goldAccent else MaterialTheme.colorScheme.onSurfaceVariant
                                                        )
                                                    }
                                                    IconButton(onClick = { onDeleteDiaryEntry(entry.id) }) {
                                                        Icon(Icons.Outlined.DeleteOutline, contentDescription = "Excluir entrada")
                                                    }
                                                }
                                            }
                                            if (entry.reflection.isNotBlank()) {
                                                Text(entry.reflection, style = MaterialTheme.typography.bodyMedium)
                                            }
                                            if (entry.prayerRequest.isNotBlank()) {
                                                Spacer(modifier = Modifier.height(6.dp))
                                                Text("Pedido de oração: ${entry.prayerRequest}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            }
                                            if (entry.answeredPrayer.isNotBlank()) {
                                                Spacer(modifier = Modifier.height(4.dp))
                                                Text("Oração respondida: ${entry.answeredPrayer}", style = MaterialTheme.typography.bodySmall, color = PlanoTheme.extendedColors.success)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (showHighlightDialog) {
                var excerpt by remember { mutableStateOf(data.selected.devotional.annualBibleReading) }
                var note by remember { mutableStateOf("") }
                var color by remember { mutableStateOf(HighlightColor.GOLD) }
                var isBookmark by remember { mutableStateOf(false) }

                AlertDialog(
                    onDismissRequest = { showHighlightDialog = false },
                    title = { Text("Destaque ou marcador") },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = excerpt, onValueChange = { excerpt = it }, label = { Text("Trecho destacado") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("Nota pessoal (opcional)") }, modifier = Modifier.fillMaxWidth())
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                HighlightColor.entries.forEach { c ->
                                    TheologyFilterChip(label = c.label, selected = color == c, onClick = { color = c })
                                }
                            }
                            TheologyFilterChip(label = "Salvar como marcador ★", selected = isBookmark, onClick = { isBookmark = !isBookmark })
                        }
                    },
                    confirmButton = {
                        Button(onClick = {
                            onAddHighlight(data.selected.devotional.id, excerpt, color, isBookmark, note)
                            showHighlightDialog = false
                        }) { Text("Salvar") }
                    },
                    dismissButton = { TextButton(onClick = { showHighlightDialog = false }) { Text("Cancelar") } }
                )
            }

            if (showDiaryDialog) {
                var reflection by remember { mutableStateOf("") }
                var prayer by remember { mutableStateOf("") }
                var answered by remember { mutableStateOf("") }
                AlertDialog(
                    onDismissRequest = { showDiaryDialog = false },
                    title = { Text("Nova entrada no Diário Privado") },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = reflection, onValueChange = { reflection = it }, label = { Text("Reflexão do dia") }, minLines = 3, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = prayer, onValueChange = { prayer = it }, label = { Text("Pedidos de oração") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = answered, onValueChange = { answered = it }, label = { Text("Orações respondidas") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = {
                                onSaveDiaryEntry(null, data.selected.devotional.id, data.selected.devotional.date, reflection, prayer, answered, false)
                                showDiaryDialog = false
                            },
                            enabled = reflection.isNotBlank() || prayer.isNotBlank() || answered.isNotBlank()
                        ) { Text("Salvar") }
                    },
                    dismissButton = { TextButton(onClick = { showDiaryDialog = false }) { Text("Cancelar") } }
                )
            }
        }
    }
}
