package br.com.planoteologico2027.feature.lessons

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Save
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.usecase.RecordStudySessionUseCase
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.StudySessionRecord
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyButtonVariant
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyEmptyState
import br.com.planoteologico2027.core.ui.TheologyFilterChip
import br.com.planoteologico2027.core.ui.TheologyProgressIndicator
import br.com.planoteologico2027.core.ui.TheologyTopAppBar
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import javax.inject.Inject

data class PomodoroTimerState(
    val running: Boolean = false,
    val isBreakPhase: Boolean = false,
    val workMinutes: Int = 25,
    val breakMinutes: Int = 5,
    val remainingSeconds: Long = 25 * 60L,
    val totalFocusSecondsLogged: Long = 0L,
    val completedPomodoros: Int = 0,
    val selectedDiscipline: String = "Estudo Teológico",
    val selectedLessonId: String? = null,
    val selectedLessonTitle: String? = null
)

data class StudyModeScreenState(
    val timer: PomodoroTimerState,
    val disciplines: List<String>,
    val lessons: List<LessonWithProgress>,
    val history: List<StudySessionRecord>
)

@HiltViewModel
class StudyModeViewModel @Inject constructor(
    private val savedStateHandle: SavedStateHandle,
    repository: PlanoRepository,
    private val recordStudySessionUseCase: RecordStudySessionUseCase
) : ViewModel() {

    private val _timer = MutableStateFlow(
        PomodoroTimerState(
            workMinutes = savedStateHandle["work_min"] ?: 25,
            breakMinutes = savedStateHandle["break_min"] ?: 5,
            remainingSeconds = savedStateHandle["remaining_sec"] ?: (25 * 60L),
            totalFocusSecondsLogged = savedStateHandle["focus_sec"] ?: 0L,
            completedPomodoros = savedStateHandle["completed_pomodoros"] ?: 0,
            isBreakPhase = savedStateHandle["is_break"] ?: false,
            selectedDiscipline = savedStateHandle["discipline"] ?: "Estudo Teológico",
            selectedLessonId = savedStateHandle["lesson_id"],
            selectedLessonTitle = savedStateHandle["lesson_title"]
        )
    )
    private val _feedback = MutableStateFlow<String?>(null)
    val feedback: StateFlow<String?> = _feedback.asStateFlow()

    private var tickerJob: Job? = null

    val uiState: StateFlow<StudyModeScreenState> = combine(
        _timer,
        repository.observeLessonsWithProgress(),
        repository.observeStudySessions()
    ) { timer, lessons, history ->
        StudyModeScreenState(
            timer = timer,
            disciplines = lessons.map { it.lesson.discipline }.distinct(),
            lessons = lessons.take(40),
            history = history
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = StudyModeScreenState(_timer.value, emptyList(), emptyList(), emptyList())
    )

    private fun updateTimer(transform: (PomodoroTimerState) -> PomodoroTimerState) {
        val next = transform(_timer.value)
        _timer.value = next
        savedStateHandle["work_min"] = next.workMinutes
        savedStateHandle["break_min"] = next.breakMinutes
        savedStateHandle["remaining_sec"] = next.remainingSeconds
        savedStateHandle["focus_sec"] = next.totalFocusSecondsLogged
        savedStateHandle["completed_pomodoros"] = next.completedPomodoros
        savedStateHandle["is_break"] = next.isBreakPhase
        savedStateHandle["discipline"] = next.selectedDiscipline
        savedStateHandle["lesson_id"] = next.selectedLessonId
        savedStateHandle["lesson_title"] = next.selectedLessonTitle
    }

    fun selectDiscipline(discipline: String) {
        updateTimer { it.copy(selectedDiscipline = discipline, selectedLessonId = null, selectedLessonTitle = null) }
    }

    fun selectLesson(lesson: LessonWithProgress?) {
        updateTimer {
            it.copy(
                selectedDiscipline = lesson?.lesson?.discipline ?: it.selectedDiscipline,
                selectedLessonId = lesson?.lesson?.id,
                selectedLessonTitle = lesson?.lesson?.topic
            )
        }
    }

    fun updateWorkMinutes(minutes: Int) {
        val clean = minutes.coerceIn(15, 90)
        if (!_timer.value.running && !_timer.value.isBreakPhase) {
            updateTimer { it.copy(workMinutes = clean, remainingSeconds = clean * 60L) }
        } else {
            updateTimer { it.copy(workMinutes = clean) }
        }
    }

    fun updateBreakMinutes(minutes: Int) {
        val clean = minutes.coerceIn(5, 30)
        if (!_timer.value.running && _timer.value.isBreakPhase) {
            updateTimer { it.copy(breakMinutes = clean, remainingSeconds = clean * 60L) }
        } else {
            updateTimer { it.copy(breakMinutes = clean) }
        }
    }

    fun toggleRunning() {
        if (_timer.value.running) {
            tickerJob?.cancel()
            updateTimer { it.copy(running = false) }
        } else {
            updateTimer { it.copy(running = true) }
            tickerJob?.cancel()
            tickerJob = viewModelScope.launch {
                while (true) {
                    delay(1_000L)
                    val cur = _timer.value
                    if (cur.remainingSeconds > 1L) {
                        updateTimer {
                            it.copy(
                                remainingSeconds = it.remainingSeconds - 1L,
                                totalFocusSecondsLogged = if (it.isBreakPhase) it.totalFocusSecondsLogged else it.totalFocusSecondsLogged + 1L
                            )
                        }
                    } else {
                        if (!cur.isBreakPhase) {
                            updateTimer {
                                it.copy(
                                    isBreakPhase = true,
                                    completedPomodoros = it.completedPomodoros + 1,
                                    totalFocusSecondsLogged = it.totalFocusSecondsLogged + 1L,
                                    remainingSeconds = it.breakMinutes * 60L,
                                    running = false
                                )
                            }
                            _feedback.value = "Bloco Pomodoro concluído! Faça uma pausa de ${cur.breakMinutes} min."
                        } else {
                            updateTimer {
                                it.copy(
                                    isBreakPhase = false,
                                    remainingSeconds = it.workMinutes * 60L,
                                    running = false
                                )
                            }
                            _feedback.value = "Pausa finalizada. Pronto para o próximo bloco de estudo."
                        }
                        break
                    }
                }
            }
        }
    }

    fun resetTimer() {
        tickerJob?.cancel()
        updateTimer {
            it.copy(
                running = false,
                isBreakPhase = false,
                remainingSeconds = it.workMinutes * 60L
            )
        }
    }

    fun saveSession() {
        val cur = _timer.value
        if (cur.totalFocusSecondsLogged <= 0L) {
            _feedback.value = "Inicie o cronômetro antes de registrar a sessão."
            return
        }
        tickerJob?.cancel()
        viewModelScope.launch {
            recordStudySessionUseCase(
                discipline = cur.selectedDiscipline,
                lessonId = cur.selectedLessonId,
                lessonTitle = cur.selectedLessonTitle,
                durationSeconds = cur.totalFocusSecondsLogged,
                workMinutes = cur.workMinutes,
                breakMinutes = cur.breakMinutes,
                completedPomodoros = cur.completedPomodoros
            )
            updateTimer {
                it.copy(
                    running = false,
                    isBreakPhase = false,
                    remainingSeconds = it.workMinutes * 60L,
                    totalFocusSecondsLogged = 0L,
                    completedPomodoros = 0
                )
            }
            _feedback.value = "Sessão de estudo registrada automaticamente no histórico e na disciplina."
        }
    }

    fun consumeFeedback() {
        _feedback.value = null
    }

    override fun onCleared() {
        tickerJob?.cancel()
        super.onCleared()
    }
}

@Composable
fun StudyModeRoute(
    onBack: () -> Unit,
    viewModel: StudyModeViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedback.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(feedback) {
        val msg = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.consumeFeedback()
    }

    StudyModeScreen(
        state = state,
        snackbarHostState = snackbarHostState,
        onBack = onBack,
        onToggleRunning = viewModel::toggleRunning,
        onResetTimer = viewModel::resetTimer,
        onSaveSession = viewModel::saveSession,
        onUpdateWorkMinutes = viewModel::updateWorkMinutes,
        onUpdateBreakMinutes = viewModel::updateBreakMinutes,
        onSelectDiscipline = viewModel::selectDiscipline
    )
}

@Composable
fun StudyModeScreen(
    state: StudyModeScreenState,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    onBack: () -> Unit,
    onToggleRunning: () -> Unit,
    onResetTimer: () -> Unit,
    onSaveSession: () -> Unit,
    onUpdateWorkMinutes: (Int) -> Unit,
    onUpdateBreakMinutes: (Int) -> Unit,
    onSelectDiscipline: (String) -> Unit
) {
    val timer = state.timer
    val mins = timer.remainingSeconds / 60L
    val secs = timer.remainingSeconds % 60L
    val phaseTotal = (if (timer.isBreakPhase) timer.breakMinutes else timer.workMinutes) * 60L
    val phaseProgress = 1f - (timer.remainingSeconds.toFloat() / phaseTotal.coerceAtLeast(1L).toFloat())

    Scaffold(
        topBar = {
            TheologyTopAppBar(
                title = "Modo Estudo (Pomodoro)",
                subtitle = "Sobrevive a rotações e registra tempo real",
                onBack = onBack
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(PlanoSpacing.md),
            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
        ) {
            item {
                TheologyCard(highlighted = timer.running) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = if (timer.isBreakPhase) "PAUSA REGENERATIVA" else "FOCO TEOLÓGICO · ${timer.selectedDiscipline.uppercase()}",
                            style = MaterialTheme.typography.labelSmall,
                            color = PlanoTheme.extendedColors.goldAccent
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                        Text(
                            text = "%02d:%02d".format(mins, secs),
                            style = MaterialTheme.typography.displayMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                        TheologyProgressIndicator(
                            progress = phaseProgress.coerceIn(0f, 1f),
                            label = if (timer.isBreakPhase) "Intervalo" else "Bloco atual",
                            valueText = "Pomodoros: ${timer.completedPomodoros} · Acumulado: ${timer.totalFocusSecondsLogged / 60} min"
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.md))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)
                        ) {
                            TheologyButton(
                                text = if (timer.running) "Pausar" else "Iniciar",
                                onClick = onToggleRunning,
                                icon = if (timer.running) Icons.Outlined.Pause else Icons.Outlined.PlayArrow,
                                modifier = Modifier.weight(1f)
                            )
                            TheologyButton(
                                text = "Reiniciar",
                                onClick = onResetTimer,
                                variant = TheologyButtonVariant.OUTLINE,
                                icon = Icons.Outlined.Refresh,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        TheologyButton(
                            text = "Registrar sessão (${timer.totalFocusSecondsLogged / 60} min)",
                            onClick = onSaveSession,
                            variant = TheologyButtonVariant.TONAL,
                            icon = Icons.Outlined.Save,
                            enabled = timer.totalFocusSecondsLogged > 0L,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            item {
                TheologyCard {
                    SectionHeader(eyebrow = "Configuração", title = "Intervalos e disciplina")
                    Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                    Text("Bloco de foco: ${timer.workMinutes} min", style = MaterialTheme.typography.labelLarge)
                    Slider(
                        value = timer.workMinutes.toFloat(),
                        onValueChange = { onUpdateWorkMinutes(it.toInt()) },
                        valueRange = 15f..90f
                    )
                    Text("Pausa: ${timer.breakMinutes} min", style = MaterialTheme.typography.labelLarge)
                    Slider(
                        value = timer.breakMinutes.toFloat(),
                        onValueChange = { onUpdateBreakMinutes(it.toInt()) },
                        valueRange = 5f..30f
                    )
                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                    Text("Associar à disciplina", style = MaterialTheme.typography.labelLarge)
                    Spacer(modifier = Modifier.height(6.dp))
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(state.disciplines) { disc ->
                            TheologyFilterChip(
                                label = disc,
                                selected = timer.selectedDiscipline == disc,
                                onClick = { onSelectDiscipline(disc) }
                            )
                        }
                    }
                }
            }

            item {
                SectionHeader(eyebrow = "Histórico persistido", title = "Sessões concluídas (${state.history.size})")
            }

            if (state.history.isEmpty()) {
                item {
                    TheologyEmptyState(
                        title = "Nenhuma sessão registrada",
                        message = "Conclua ou salve uma sessão Pomodoro para alimentar suas estatísticas reais de estudo."
                    )
                }
            } else {
                items(state.history, key = { it.id }) { session ->
                    val sessionDate = Instant.ofEpochMilli(session.startedAtEpochMillis)
                        .atZone(ZoneId.systemDefault())
                        .toLocalDate()
                    TheologyCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(session.discipline, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                            Text(ExcelDateConverter.formatBrDate(sessionDate), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(session.lessonTitle ?: "Sessão de estudo focado", style = MaterialTheme.typography.titleSmall)
                        Text(
                            text = "${(session.durationSeconds / 60L).coerceAtLeast(1)} min · ${session.completedPomodoros} pomodoro(s) (${session.pomodoroWorkMinutes}/${session.pomodoroBreakMinutes})",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
