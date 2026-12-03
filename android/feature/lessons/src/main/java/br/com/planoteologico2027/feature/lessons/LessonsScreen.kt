package br.com.planoteologico2027.feature.lessons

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.RestartAlt
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LoadingSkeletonList

@Composable
fun LessonsListRoute(
    onOpenLessonDetail: (String) -> Unit,
    isExpandedScreen: Boolean = false,
    viewModel: LessonsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var previewLesson by remember { mutableStateOf<LessonWithProgress?>(null) }

    if (isExpandedScreen && state is UiState.Success) {
        val allVisible = (state as UiState.Success<LessonsListData>).data.groupedByMonth.flatMap { it.items }
        val activePreview = previewLesson ?: allVisible.firstOrNull()
        br.com.planoteologico2027.core.ui.AdaptiveMasterDetailPane(
            isExpandedScreen = true,
            masterContent = {
                LessonsListScreen(
                    state = state,
                    onQueryChange = viewModel::updateQuery,
                    onSelectDiscipline = viewModel::selectDiscipline,
                    onSelectTrimester = viewModel::selectTrimester,
                    onSelectMonth = viewModel::selectMonth,
                    onSelectStatus = viewModel::selectStatus,
                    onSelectType = viewModel::selectType,
                    onClearFilters = viewModel::clearFilters,
                    onOpenLessonDetail = { id ->
                        previewLesson = allVisible.firstOrNull { it.lesson.id == id }
                    }
                )
            },
            detailContent = {
                if (activePreview == null) {
                    EmptyStateView(
                        title = "Selecione uma aula",
                        message = "Escolha um encontro à esquerda para visualizar o roteiro completo.",
                        modifier = Modifier.padding(PlanoSpacing.md)
                    )
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(PlanoSpacing.md),
                        verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                    ) {
                        item {
                            EditorialCard {
                                Text(
                                    text = "${activePreview.lesson.discipline} · ${ExcelDateConverter.formatBrDate(activePreview.lesson.date)}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = PlanoTheme.extendedColors.goldAccent
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(activePreview.lesson.topic, style = MaterialTheme.typography.headlineSmall)
                                Spacer(modifier = Modifier.height(6.dp))
                                Text("Texto-base: ${activePreview.lesson.baseScripture}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(activePreview.lesson.guidingQuestion, style = MaterialTheme.typography.bodyMedium)
                                Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                                Button(
                                    onClick = { onOpenLessonDetail(activePreview.lesson.id) },
                                    modifier = Modifier.fillMaxWidth().heightIn(min = PlanoSpacing.minTouchTarget)
                                ) {
                                    Text("Abrir aula completa e registrar progresso")
                                }
                            }
                        }
                    }
                }
            }
        )
    } else {
        LessonsListScreen(
            state = state,
            onQueryChange = viewModel::updateQuery,
            onSelectDiscipline = viewModel::selectDiscipline,
            onSelectTrimester = viewModel::selectTrimester,
            onSelectMonth = viewModel::selectMonth,
            onSelectStatus = viewModel::selectStatus,
            onSelectType = viewModel::selectType,
            onClearFilters = viewModel::clearFilters,
            onOpenLessonDetail = onOpenLessonDetail
        )
    }
}

@Composable
fun LessonsListScreen(
    state: UiState<LessonsListData>,
    onQueryChange: (String) -> Unit,
    onSelectDiscipline: (String?) -> Unit,
    onSelectTrimester: (String?) -> Unit,
    onSelectMonth: (Int?) -> Unit,
    onSelectStatus: (LessonStatus?) -> Unit,
    onSelectType: (LessonType?) -> Unit,
    onClearFilters: () -> Unit,
    onOpenLessonDetail: (String) -> Unit
) {
    when (state) {
        UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(PlanoSpacing.md))
        is UiState.Empty -> EmptyStateView(
            title = "Sem aulas disponíveis",
            message = state.message,
            modifier = Modifier.padding(PlanoSpacing.md)
        )
        is UiState.Error -> ErrorStateView(
            message = state.message,
            modifier = Modifier.padding(PlanoSpacing.md)
        )
        is UiState.Success -> {
            val data = state.data
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(PlanoSpacing.md),
                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
            ) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        Text(
                            text = "ESTUDOS 2027",
                            style = MaterialTheme.typography.labelSmall,
                            color = PlanoTheme.extendedColors.goldAccent
                        )
                        Text(
                            text = "${data.filteredCount} de ${data.totalCount} encontros · ${data.completedCount} concluídos",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        OutlinedTextField(
                            value = data.criteria.query,
                            onValueChange = onQueryChange,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = { Text("Buscar por tópico, matéria, Bíblia ou leitura") },
                            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = "Buscar") },
                            trailingIcon = {
                                if (data.criteria.query.isNotEmpty()) {
                                    IconButton(onClick = { onQueryChange("") }) {
                                        Icon(Icons.Outlined.Clear, contentDescription = "Limpar busca")
                                    }
                                }
                            },
                            singleLine = true
                        )
                    }
                }

                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        item {
                            FilterChip(
                                selected = data.criteria.type == null,
                                onClick = { onSelectType(null) },
                                label = { Text("Todos os tipos") }
                            )
                        }
                        item {
                            FilterChip(
                                selected = data.criteria.type == LessonType.AULA,
                                onClick = { onSelectType(if (data.criteria.type == LessonType.AULA) null else LessonType.AULA) },
                                label = { Text("Aulas (241)") }
                            )
                        }
                        item {
                            FilterChip(
                                selected = data.criteria.type == LessonType.REVISAO,
                                onClick = { onSelectType(if (data.criteria.type == LessonType.REVISAO) null else LessonType.REVISAO) },
                                label = { Text("Revisões (20)") }
                            )
                        }
                        items(LessonStatus.entries) { status ->
                            FilterChip(
                                selected = data.criteria.status == status,
                                onClick = { onSelectStatus(if (data.criteria.status == status) null else status) },
                                label = { Text(status.label) }
                            )
                        }
                    }
                }

                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        item {
                            FilterChip(
                                selected = data.criteria.discipline == null,
                                onClick = { onSelectDiscipline(null) },
                                label = { Text("Todas as matérias") }
                            )
                        }
                        items(data.availableDisciplines) { disc ->
                            FilterChip(
                                selected = data.criteria.discipline == disc,
                                onClick = { onSelectDiscipline(if (data.criteria.discipline == disc) null else disc) },
                                label = { Text(disc) }
                            )
                        }
                    }
                }

                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        item {
                            FilterChip(
                                selected = data.criteria.trimester == null,
                                onClick = { onSelectTrimester(null) },
                                label = { Text("Todos trimestres") }
                            )
                        }
                        items(data.availableTrimesters) { trim ->
                            FilterChip(
                                selected = data.criteria.trimester == trim,
                                onClick = { onSelectTrimester(if (data.criteria.trimester == trim) null else trim) },
                                label = { Text(trim) }
                            )
                        }
                    }
                }

                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        item {
                            FilterChip(
                                selected = data.criteria.month == null,
                                onClick = { onSelectMonth(null) },
                                label = { Text("Todos os meses") }
                            )
                        }
                        items((1..12).toList()) { month ->
                            FilterChip(
                                selected = data.criteria.month == month,
                                onClick = { onSelectMonth(if (data.criteria.month == month) null else month) },
                                label = { Text(ExcelDateConverter.monthShortPtBr(month)) }
                            )
                        }
                    }
                }

                if (data.groupedByMonth.isEmpty()) {
                    item {
                        EmptyStateView(
                            title = "Nenhum encontro corresponde aos filtros",
                            message = "Ajuste os critérios de busca ou limpe os filtros para visualizar os 261 encontros.",
                            actionLabel = "Limpar filtros",
                            onAction = onClearFilters
                        )
                    }
                } else {
                    data.groupedByMonth.forEach { group ->
                        item(key = "header-${group.monthNumber}") {
                            Text(
                                text = group.monthLabel,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(top = PlanoSpacing.sm, bottom = PlanoSpacing.xxs)
                            )
                        }
                        items(group.items, key = { it.lesson.id }) { item ->
                            LessonSummaryCard(
                                item = item,
                                onClick = { onOpenLessonDetail(item.lesson.id) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LessonSummaryCard(
    item: LessonWithProgress,
    onClick: () -> Unit
) {
    val lesson = item.lesson
    val isReview = lesson.type == LessonType.REVISAO
    val statusColors = when (item.progress.status) {
        LessonStatus.CONCLUIDA -> PlanoTheme.extendedColors.successContainer to PlanoTheme.extendedColors.success
        LessonStatus.PARCIAL -> PlanoTheme.extendedColors.warningContainer to PlanoTheme.extendedColors.warning
        LessonStatus.NAO_REALIZADA -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
    }

    EditorialCard(onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "${ExcelDateConverter.formatBrDate(lesson.date)} · ${lesson.weekdayLabel} · ${lesson.schedule}",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            EditorialStatusBadge(
                label = item.progress.status.label,
                containerColor = statusColors.first,
                contentColor = statusColors.second
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
            EditorialStatusBadge(
                label = lesson.discipline,
                containerColor = MaterialTheme.colorScheme.primaryContainer,
                contentColor = MaterialTheme.colorScheme.onPrimaryContainer
            )
            EditorialStatusBadge(
                label = if (isReview) "Revisão" else "Aula ${lesson.lessonNumber ?: lesson.sequenceNumber}",
                containerColor = if (isReview) PlanoTheme.extendedColors.goldContainer else MaterialTheme.colorScheme.surfaceVariant,
                contentColor = if (isReview) PlanoTheme.extendedColors.onGoldContainer else MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(
            text = lesson.topic,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        if (lesson.baseScripture.isNotBlank()) {
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = lesson.baseScripture,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.primary
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Leitura: ${item.progress.readingStatus.label}",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun LessonDetailRoute(
    onBack: () -> Unit,
    onOpenLinkedNotes: (lessonId: String, label: String) -> Unit,
    viewModel: LessonDetailViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val timerState by viewModel.timerState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedbackMessage.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(feedback) {
        val message = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(message)
        viewModel.consumeFeedback()
    }

    LessonDetailScreen(
        state = state,
        timerState = timerState,
        snackbarHostState = snackbarHostState,
        onBack = onBack,
        onOpenLinkedNotes = onOpenLinkedNotes,
        onUpdateStatus = viewModel::updateStatus,
        onUpdateReadingStatus = viewModel::updateReadingStatus,
        onToggleTimer = viewModel::toggleTimer,
        onCommitTimerSession = viewModel::commitTimerSession,
        onResetTimer = viewModel::resetTimer,
        onSavePersonalNotes = viewModel::savePersonalNotes
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LessonDetailScreen(
    state: UiState<LessonWithProgress>,
    timerState: StudyTimerState,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    onBack: () -> Unit,
    onOpenLinkedNotes: (lessonId: String, label: String) -> Unit,
    onUpdateStatus: (LessonProgress, LessonStatus) -> Unit,
    onUpdateReadingStatus: (LessonProgress, ReadingStatus) -> Unit,
    onToggleTimer: () -> Unit,
    onCommitTimerSession: (LessonProgress) -> Unit,
    onResetTimer: () -> Unit,
    onSavePersonalNotes: (LessonProgress, String) -> Unit
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Detalhes do encontro") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Voltar")
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView(
                title = "Encontro indisponível",
                message = current.message,
                modifier = Modifier.padding(padding).padding(PlanoSpacing.md)
            )
            is UiState.Error -> ErrorStateView(
                message = current.message,
                modifier = Modifier.padding(padding).padding(PlanoSpacing.md)
            )
            is UiState.Success -> {
                val item = current.data
                val lesson = item.lesson
                val progress = item.progress
                var notesDraft by remember(lesson.id, progress.personalNotes) {
                    mutableStateOf(progress.personalNotes)
                }

                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                ) {
                    item {
                        EditorialCard {
                            Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                EditorialStatusBadge(
                                    label = lesson.discipline,
                                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                                )
                                EditorialStatusBadge(
                                    label = if (lesson.type == LessonType.REVISAO) "Revisão" else "Aula nº ${lesson.lessonNumber ?: lesson.sequenceNumber}",
                                    containerColor = PlanoTheme.extendedColors.goldContainer,
                                    contentColor = PlanoTheme.extendedColors.onGoldContainer
                                )
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Text(
                                text = lesson.topic,
                                style = MaterialTheme.typography.headlineSmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            Text(
                                text = "${ExcelDateConverter.formatBrDate(lesson.date)} (${lesson.weekdayLabel}) · ${lesson.schedule} · ${lesson.trimester}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    item {
                        EditorialCard {
                            Text("Status da aula", style = MaterialTheme.typography.titleSmall)
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                LessonStatus.entries.forEachIndexed { idx, status ->
                                    SegmentedButton(
                                        selected = progress.status == status,
                                        onClick = { onUpdateStatus(progress, status) },
                                        shape = SegmentedButtonDefaults.itemShape(idx, LessonStatus.entries.size)
                                    ) {
                                        Text(status.label, maxLines = 1)
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            Text("Status da leitura", style = MaterialTheme.typography.titleSmall)
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                ReadingStatus.entries.forEachIndexed { idx, rStatus ->
                                    SegmentedButton(
                                        selected = progress.readingStatus == rStatus,
                                        onClick = { onUpdateReadingStatus(progress, rStatus) },
                                        shape = SegmentedButtonDefaults.itemShape(idx, ReadingStatus.entries.size)
                                    ) {
                                        Text(rStatus.label, maxLines = 1)
                                    }
                                }
                            }
                        }
                    }

                    item {
                        EditorialCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Outlined.Timer, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Column {
                                        Text("Cronômetro opcional de estudo", style = MaterialTheme.typography.titleSmall)
                                        Text(
                                            text = "Acumulado: ${formatSeconds(progress.studySecondsLogged)} (não altera status acadêmico)",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                }
                                Text(
                                    text = formatSeconds(timerState.sessionSeconds),
                                    style = MaterialTheme.typography.titleLarge,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                Button(
                                    onClick = onToggleTimer,
                                    modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
                                ) {
                                    Icon(
                                        if (timerState.running) Icons.Outlined.Pause else Icons.Outlined.PlayArrow,
                                        contentDescription = null
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(if (timerState.running) "Pausar" else "Iniciar")
                                }
                                OutlinedButton(
                                    onClick = { onCommitTimerSession(progress) },
                                    enabled = timerState.sessionSeconds > 0L,
                                    modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
                                ) {
                                    Icon(Icons.Outlined.Save, contentDescription = null)
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Registrar")
                                }
                                IconButton(onClick = onResetTimer) {
                                    Icon(Icons.Outlined.RestartAlt, contentDescription = "Zerar cronômetro")
                                }
                            }
                        }
                    }

                    item {
                        EditorialCard {
                            DetailField("Texto bíblico-base", lesson.baseScripture)
                            DetailField("Pergunta-guia", lesson.guidingQuestion)
                            DetailField("Leitura preparatória", lesson.preparatoryReading)
                            DetailField("Leitura prescrita (índice / seção)", lesson.prescribedReading)
                            DetailField("Roteiro de 90 minutos", lesson.script90Min)
                            DetailField("Atividade", lesson.activity)
                            DetailField("Exercício de treinamento", lesson.trainingExercise)
                            DetailField("Evidência de aprendizagem", lesson.learningEvidence)
                            DetailField("Fonte do índice e observações de edição", lesson.indexSourceAndNotes, showDivider = false)
                        }
                    }

                    item {
                        EditorialCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Anotações pessoais da aula", style = MaterialTheme.typography.titleMedium)
                                OutlinedButton(
                                    onClick = { onOpenLinkedNotes(lesson.id, "${lesson.discipline} · ${lesson.topic}") }
                                ) {
                                    Icon(Icons.Outlined.EditNote, contentDescription = null)
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Caderno")
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            OutlinedTextField(
                                value = notesDraft,
                                onValueChange = { notesDraft = it },
                                modifier = Modifier.fillMaxWidth(),
                                minLines = 4,
                                placeholder = { Text("Registre reflexões, exegese, dúvidas ou sínteses desta aula...") }
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Button(
                                onClick = { onSavePersonalNotes(progress, notesDraft) },
                                modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
                            ) {
                                Text("Salvar anotações")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DetailField(
    label: String,
    value: String,
    showDivider: Boolean = true
) {
    if (value.isBlank()) return
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = PlanoTheme.extendedColors.goldAccent
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        if (showDivider) {
            HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.sm))
        }
    }
}

private fun formatSeconds(totalSeconds: Long): String {
    val hours = totalSeconds / 3600
    val minutes = (totalSeconds % 3600) / 60
    val seconds = totalSeconds % 60
    return if (hours > 0) {
        "%02d:%02d:%02d".format(hours, minutes, seconds)
    } else {
        "%02d:%02d".format(minutes, seconds)
    }
}
