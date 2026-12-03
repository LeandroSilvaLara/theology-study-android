package br.com.planoteologico2027.feature.calendar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.usecase.GenerateRecoveryScheduleUseCase
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.PersonalRescheduleItem
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.model.WeeklyGridEntry
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyButtonVariant
import br.com.planoteologico2027.core.ui.TheologyCalendar
import br.com.planoteologico2027.core.ui.TheologyCalendarMarker
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyStatCard
import br.com.planoteologico2027.core.ui.TheologyTopAppBar
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.YearMonth
import javax.inject.Inject

data class CalendarScreenData(
    val currentMonth: YearMonth,
    val selectedDate: LocalDate,
    val dayMarkers: Map<LocalDate, TheologyCalendarMarker>,
    val selectedLessons: List<LessonWithProgress>,
    val selectedDevotional: DevotionalWithProgress?,
    val selectedAssignments: List<AssignmentWithProgress>,
    val weeklyGrid: List<WeeklyGridEntry>,
    val overdueLessons: List<LessonWithProgress>,
    val personalReschedules: List<PersonalRescheduleItem>,
    val lessonsById: Map<String, LessonWithProgress>,
    val dailyGoalMinutes: Int,
    val weeklyGoalEncounters: Int
)

@HiltViewModel
class CalendarViewModel @Inject constructor(
    private val repository: PlanoRepository,
    preferencesDataStore: UserPreferencesDataStore,
    private val generateRecoverySchedule: GenerateRecoveryScheduleUseCase
) : ViewModel() {

    private val initialDate = LocalDate.now().let { today ->
        if (today.year == 2027) today else LocalDate.of(2027, 1, 1)
    }
    private val _selectedDate = MutableStateFlow(initialDate)
    private val _currentMonth = MutableStateFlow(YearMonth.of(2027, initialDate.monthValue))
    private val _feedback = MutableStateFlow<String?>(null)
    val feedback: StateFlow<String?> = _feedback.asStateFlow()

    val uiState: StateFlow<UiState<CalendarScreenData>> = combine(
        repository.observeLessonsWithProgress(),
        repository.observeDevotionalsWithProgress(),
        repository.observeAssignmentsWithProgress(),
        repository.observeWeeklyGrid(),
        combine(
            repository.observeReschedules(),
            preferencesDataStore.preferences,
            combine(_currentMonth, _selectedDate) { m, d -> m to d }
        ) { reschedules, prefs, monthDay -> Triple(reschedules, prefs, monthDay) }
    ) { lessons, devotionals, assignments, grid, (reschedules, prefs, monthDay) ->
        val (month, selectedDate) = monthDay
        val lessonsById = lessons.associateBy { it.lesson.id }
        val rescheduleByLesson = reschedules.associateBy { it.lessonId }
        val lessonsByOfficialDate = lessons.groupBy { it.lesson.date }
        val rescheduledByTargetDate = reschedules.groupBy { it.personalTargetDate }
        val devotionalsByDate = devotionals.associateBy { it.devotional.date }
        val assignmentsByDate = assignments.groupBy { it.assignment.date }

        val markers = buildMap {
            var day = month.atDay(1)
            val end = month.atEndOfMonth()
            while (!day.isAfter(end)) {
                val dayLessons = lessonsByOfficialDate[day].orEmpty()
                val dayDev = devotionalsByDate[day]
                val dayAssigns = assignmentsByDate[day].orEmpty()
                val hasLesson = dayLessons.any { it.lesson.type == LessonType.AULA } ||
                    rescheduledByTargetDate[day].orEmpty().isNotEmpty()
                val hasReview = dayLessons.any { it.lesson.type == LessonType.REVISAO }
                val hasAssign = dayAssigns.isNotEmpty()
                val allDone = dayLessons.all { it.progress.status == LessonStatus.CONCLUIDA } &&
                    (dayDev == null || dayDev.progress.completed) &&
                    dayAssigns.all { it.progress.status == AssignmentStatus.ENTREGUE } &&
                    (hasLesson || hasReview || dayDev != null || hasAssign)
                put(day, TheologyCalendarMarker(hasLesson, hasReview, hasAssign, allDone))
                day = day.plusDays(1)
            }
        }

        val today = LocalDate.now()
        val overdue = lessons.filter {
            it.progress.status != LessonStatus.CONCLUIDA && it.lesson.date.isBefore(today)
        }

        val selectedLessons = (lessonsByOfficialDate[selectedDate].orEmpty() +
            rescheduledByTargetDate[selectedDate].orEmpty().mapNotNull { lessonsById[it.lessonId] })
            .distinctBy { it.lesson.id }

        UiState.Success(
            CalendarScreenData(
                currentMonth = month,
                selectedDate = selectedDate,
                dayMarkers = markers,
                selectedLessons = selectedLessons,
                selectedDevotional = devotionalsByDate[selectedDate],
                selectedAssignments = assignmentsByDate[selectedDate].orEmpty(),
                weeklyGrid = grid,
                overdueLessons = overdue,
                personalReschedules = reschedules.filter { rescheduleByLesson.containsKey(it.lessonId) },
                lessonsById = lessonsById,
                dailyGoalMinutes = prefs.onboardingProfile.dailyStudyGoalMinutes,
                weeklyGoalEncounters = prefs.onboardingProfile.weeklyGoalEncounters
            )
        )
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar calendário.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun selectDate(date: LocalDate) {
        _selectedDate.value = date
        _currentMonth.value = YearMonth.from(date)
    }

    fun stepMonth(delta: Int) {
        val next = _currentMonth.value.plusMonths(delta.toLong())
        if (next.year == 2027) {
            _currentMonth.value = next
            _selectedDate.value = next.atDay(1)
        }
    }

    fun generateRecoveryPlan(maxPerDay: Int = 1) {
        viewModelScope.launch {
            val generated = generateRecoverySchedule(LocalDate.now(), maxPerDay)
            _feedback.value = if (generated.isEmpty()) {
                "Nenhum encontro atrasado encontrado até hoje."
            } else {
                "Agenda pessoal de recuperação criada para ${generated.size} encontro(s). As datas oficiais de 2027 permanecem intactas."
            }
        }
    }

    fun rescheduleLessonPersonal(lesson: LessonWithProgress, targetDate: LocalDate) {
        viewModelScope.launch {
            repository.saveReschedule(
                PersonalRescheduleItem(
                    id = "reschedule-${lesson.lesson.id}",
                    lessonId = lesson.lesson.id,
                    officialDate = lesson.lesson.date,
                    personalTargetDate = targetDate,
                    reason = "Reagendamento pessoal",
                    isRecoveryPlan = false,
                    updatedAtEpochMillis = System.currentTimeMillis()
                )
            )
            _feedback.value = "Reagendamento pessoal salvo para ${ExcelDateConverter.formatBrDate(targetDate)}."
        }
    }

    fun clearReschedule(lessonId: String) {
        viewModelScope.launch {
            repository.removeRescheduleForLesson(lessonId)
            _feedback.value = "Reagendamento pessoal removido; exibindo apenas data oficial."
        }
    }

    fun consumeFeedback() {
        _feedback.value = null
    }
}

@Composable
fun CalendarRoute(
    onBack: () -> Unit,
    onOpenLesson: (String) -> Unit,
    onOpenDevotional: (String) -> Unit,
    onOpenAssignments: () -> Unit,
    viewModel: CalendarViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedback.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(feedback) {
        val msg = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.consumeFeedback()
    }

    CalendarScreen(
        state = state,
        snackbarHostState = snackbarHostState,
        onBack = onBack,
        onOpenLesson = onOpenLesson,
        onOpenDevotional = onOpenDevotional,
        onOpenAssignments = onOpenAssignments,
        onSelectDate = viewModel::selectDate,
        onStepMonth = viewModel::stepMonth,
        onGenerateRecoveryPlan = viewModel::generateRecoveryPlan,
        onClearReschedule = viewModel::clearReschedule,
        onRescheduleLessonPersonal = viewModel::rescheduleLessonPersonal
    )
}

@Composable
fun CalendarScreen(
    state: UiState<CalendarScreenData>,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    onBack: () -> Unit,
    onOpenLesson: (String) -> Unit,
    onOpenDevotional: (String) -> Unit,
    onOpenAssignments: () -> Unit,
    onSelectDate: (LocalDate) -> Unit,
    onStepMonth: (Long) -> Unit,
    onGenerateRecoveryPlan: (Int) -> Unit,
    onClearReschedule: (String) -> Unit,
    onRescheduleLessonPersonal: (LessonWithProgress, LocalDate) -> Unit
) {
    var activeTab by remember { mutableIntStateOf(0) }

    Scaffold(
        topBar = {
            TheologyTopAppBar(
                title = "Calendário & Planejador",
                subtitle = "Datas oficiais 2027 + agenda pessoal adaptativa",
                onBack = onBack
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Calendário vazio", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                val data = current.data
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                ) {
                    TabRow(selectedTabIndex = activeTab) {
                        Tab(selected = activeTab == 0, onClick = { activeTab = 0 }, text = { Text("Calendário 2027") })
                        Tab(selected = activeTab == 1, onClick = { activeTab = 1 }, text = { Text("Adaptativo (${data.overdueLessons.size})") })
                    }

                    if (activeTab == 0) {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(PlanoSpacing.md),
                            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                        ) {
                            item {
                                TheologyCalendar(
                                    month = data.currentMonth,
                                    selectedDate = data.selectedDate,
                                    markers = data.dayMarkers,
                                    onSelectDate = onSelectDate,
                                    onStepMonth = onStepMonth,
                                    monthTitle = "${ExcelDateConverter.monthNamePtBr(data.currentMonth.monthValue)} de 2027"
                                )
                            }

                            item {
                                SectionHeader(
                                    eyebrow = "Carga do dia · Meta ${data.dailyGoalMinutes} min",
                                    title = ExcelDateConverter.formatFullDate(data.selectedDate)
                                )
                            }

                            items(data.selectedLessons, key = { "cal-lesson-${it.lesson.id}" }) { item ->
                                EditorialCard(onClick = { onOpenLesson(item.lesson.id) }) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        EditorialStatusBadge(
                                            label = if (item.lesson.type == LessonType.REVISAO) "Revisão" else "Aula · ${item.lesson.schedule}",
                                            containerColor = if (item.lesson.type == LessonType.REVISAO) PlanoTheme.extendedColors.goldContainer else MaterialTheme.colorScheme.primaryContainer,
                                            contentColor = if (item.lesson.type == LessonType.REVISAO) PlanoTheme.extendedColors.onGoldContainer else MaterialTheme.colorScheme.onPrimaryContainer
                                        )
                                        Text(
                                            text = item.progress.status.label,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = if (item.progress.status == LessonStatus.CONCLUIDA) PlanoTheme.extendedColors.success else MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(item.lesson.discipline, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                                    Text(item.lesson.topic, style = MaterialTheme.typography.titleMedium)
                                }
                            }

                            data.selectedDevotional?.let { dev ->
                                item(key = "cal-dev-${dev.devotional.id}") {
                                    EditorialCard(onClick = { onOpenDevotional(dev.devotional.id) }) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            EditorialStatusBadge(
                                                label = "Devocional",
                                                containerColor = PlanoTheme.extendedColors.successContainer,
                                                contentColor = PlanoTheme.extendedColors.success
                                            )
                                            Text(if (dev.progress.completed) "Concluído" else "Pendente", style = MaterialTheme.typography.labelMedium)
                                        }
                                        Spacer(modifier = Modifier.height(6.dp))
                                        Text(dev.devotional.annualBibleReading, style = MaterialTheme.typography.titleMedium)
                                        Text(dev.devotional.devotionalReading, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                            }

                            items(data.selectedAssignments, key = { "cal-assign-${it.assignment.id}" }) { assignment ->
                                EditorialCard(onClick = onOpenAssignments) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        EditorialStatusBadge(
                                            label = "Entrega / Avaliação",
                                            containerColor = MaterialTheme.colorScheme.errorContainer,
                                            contentColor = MaterialTheme.colorScheme.onErrorContainer
                                        )
                                        Text(assignment.progress.status.label, style = MaterialTheme.typography.labelMedium)
                                    }
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(assignment.assignment.discipline, style = MaterialTheme.typography.labelMedium)
                                    Text(assignment.assignment.description, style = MaterialTheme.typography.titleMedium)
                                }
                            }

                            item {
                                SectionHeader(eyebrow = "Referência oficial", title = "Grade semanal")
                                Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                EditorialCard {
                                    data.weeklyGrid.forEachIndexed { idx, row ->
                                        if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                                        Text("${row.dayOfWeek} (${row.schedule}) — ${row.discipline}", style = MaterialTheme.typography.titleSmall)
                                        Text("${row.period} · ${row.annualLessonsCount} aulas · ${row.annualHours}h", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                            }
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(PlanoSpacing.md),
                            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                        ) {
                            item {
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                                    TheologyStatCard(
                                        label = "Em atraso",
                                        value = data.overdueLessons.size.toString(),
                                        supportingText = "encontros pendentes",
                                        accentColor = MaterialTheme.colorScheme.error,
                                        modifier = Modifier.weight(1f)
                                    )
                                    TheologyStatCard(
                                        label = "Reagendados",
                                        value = data.personalReschedules.size.toString(),
                                        supportingText = "meta ${data.weeklyGoalEncounters}/sem",
                                        accentColor = PlanoTheme.extendedColors.goldAccent,
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                            item {
                                TheologyCard {
                                    Text("Reorganização pessoal segura", style = MaterialTheme.typography.titleMedium)
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = "O Planejador Adaptativo redistribui encontros atrasados nos seus dias de estudo sem jamais modificar as datas oficiais de 2027.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                                    Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                        TheologyButton(
                                            text = "Recuperação (1/dia)",
                                            onClick = { onGenerateRecoveryPlan(1) },
                                            modifier = Modifier.weight(1f)
                                        )
                                        TheologyButton(
                                            text = "Intensivo (2/dia)",
                                            onClick = { onGenerateRecoveryPlan(2) },
                                            variant = TheologyButtonVariant.OUTLINE,
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                }
                            }

                            if (data.personalReschedules.isNotEmpty()) {
                                item {
                                    SectionHeader(eyebrow = "Sua agenda pessoal", title = "Encontros reagendados")
                                }
                                items(data.personalReschedules, key = { it.id }) { res ->
                                    val lesson = data.lessonsById[res.lessonId]
                                    TheologyCard(onClick = { onOpenLesson(res.lessonId) }) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            EditorialStatusBadge(
                                                label = "Alvo: ${ExcelDateConverter.formatBrDate(res.personalTargetDate)}",
                                                containerColor = PlanoTheme.extendedColors.goldContainer,
                                                contentColor = PlanoTheme.extendedColors.onGoldContainer
                                            )
                                            TextButton(onClick = { onClearReschedule(res.lessonId) }) {
                                                Text("Remover")
                                            }
                                        }
                                        Text(
                                            text = lesson?.lesson?.topic ?: res.lessonId,
                                            style = MaterialTheme.typography.titleSmall
                                        )
                                        Text(
                                            text = "Data oficial preservada: ${ExcelDateConverter.formatBrDate(res.officialDate)} · ${res.reason}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                }
                            }

                            if (data.overdueLessons.isNotEmpty()) {
                                item {
                                    SectionHeader(eyebrow = "Detecção automática", title = "Encontros atrasados (${data.overdueLessons.size})")
                                }
                                items(data.overdueLessons.take(25), key = { "overdue-${it.lesson.id}" }) { item ->
                                    TheologyCard(onClick = { onOpenLesson(item.lesson.id) }) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = "Oficial: ${ExcelDateConverter.formatBrDate(item.lesson.date)}",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.error
                                            )
                                            TextButton(onClick = {
                                                onRescheduleLessonPersonal(item, LocalDate.now().plusDays(1))
                                            }) {
                                                Text("Mover p/ amanhã")
                                            }
                                        }
                                        Text(item.lesson.discipline, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                                        Text(item.lesson.topic, style = MaterialTheme.typography.titleSmall)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
