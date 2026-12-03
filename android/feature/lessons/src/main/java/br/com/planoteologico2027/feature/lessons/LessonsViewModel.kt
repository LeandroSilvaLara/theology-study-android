package br.com.planoteologico2027.feature.lessons

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.common.LessonFilterCriteria
import br.com.planoteologico2027.core.common.LessonFilterEngine
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.UiState
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class LessonsMonthGroup(
    val monthNumber: Int,
    val monthLabel: String,
    val items: List<LessonWithProgress>
)

data class LessonsListData(
    val criteria: LessonFilterCriteria,
    val availableDisciplines: List<String>,
    val availableTrimesters: List<String>,
    val totalCount: Int,
    val filteredCount: Int,
    val completedCount: Int,
    val groupedByMonth: List<LessonsMonthGroup>
)

@HiltViewModel
class LessonsViewModel @Inject constructor(
    private val repository: PlanoRepository
) : ViewModel() {

    private val _criteria = MutableStateFlow(LessonFilterCriteria())
    val criteria: StateFlow<LessonFilterCriteria> = _criteria.asStateFlow()

    val uiState: StateFlow<UiState<LessonsListData>> = combine(
        repository.observeLessonsWithProgress(),
        _criteria
    ) { allLessons, filter ->
        if (allLessons.isEmpty()) {
            UiState.Empty("Nenhum encontro curricular carregado.")
        } else {
            val filtered = LessonFilterEngine.filter(allLessons, filter)
            val grouped = filtered
                .groupBy { it.lesson.date.monthValue }
                .entries
                .sortedBy { it.key }
                .map { (month, items) ->
                    LessonsMonthGroup(
                        monthNumber = month,
                        monthLabel = "${ExcelDateConverter.monthNamePtBr(month)} de 2027",
                        items = items
                    )
                }
            UiState.Success(
                LessonsListData(
                    criteria = filter,
                    availableDisciplines = allLessons.map { it.lesson.discipline }.distinct(),
                    availableTrimesters = allLessons.map { it.lesson.trimester }.distinct(),
                    totalCount = allLessons.size,
                    filteredCount = filtered.size,
                    completedCount = allLessons.count { it.progress.status == LessonStatus.CONCLUIDA },
                    groupedByMonth = grouped
                )
            )
        }
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar as aulas.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun updateQuery(query: String) = _criteria.update { it.copy(query = query) }
    fun selectDiscipline(discipline: String?) = _criteria.update { it.copy(discipline = discipline) }
    fun selectTrimester(trimester: String?) = _criteria.update { it.copy(trimester = trimester) }
    fun selectMonth(month: Int?) = _criteria.update { it.copy(month = month) }
    fun selectStatus(status: LessonStatus?) = _criteria.update { it.copy(status = status) }
    fun selectType(type: LessonType?) = _criteria.update { it.copy(type = type) }
    fun clearFilters() {
        _criteria.value = LessonFilterCriteria()
    }
}

data class StudyTimerState(
    val running: Boolean = false,
    val sessionSeconds: Long = 0L
)

@HiltViewModel
class LessonDetailViewModel @Inject constructor(
    private val savedStateHandle: SavedStateHandle,
    private val repository: PlanoRepository,
    private val preferencesDataStore: br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
) : ViewModel() {

    private val lessonId: String = checkNotNull(savedStateHandle["lessonId"])

    private val _timerState = MutableStateFlow(
        StudyTimerState(
            running = false,
            sessionSeconds = savedStateHandle["lesson_timer_seconds"] ?: 0L
        )
    )
    val timerState: StateFlow<StudyTimerState> = _timerState.asStateFlow()

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    private var timerJob: Job? = null

    init {
        viewModelScope.launch {
            preferencesDataStore.setLastVisitedLesson(lessonId)
        }
    }

    val uiState: StateFlow<UiState<LessonWithProgress>> = repository
        .observeLessonDetail(lessonId)
        .combine(_timerState) { item, _ ->
            if (item == null) UiState.Empty("Encontro não encontrado.") else UiState.Success(item)
        }
        .catch { err -> emit(UiState.Error(err.message ?: "Erro ao carregar detalhe da aula.", err)) }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = UiState.Loading
        )

    fun updateStatus(current: LessonProgress, status: LessonStatus) {
        viewModelScope.launch {
            repository.saveLessonProgress(current.copy(status = status))
            _feedbackMessage.value = "Status atualizado para ${status.label}."
        }
    }

    fun updateReadingStatus(current: LessonProgress, readingStatus: ReadingStatus) {
        viewModelScope.launch {
            repository.saveLessonProgress(current.copy(readingStatus = readingStatus))
            _feedbackMessage.value = "Leitura atualizada para ${readingStatus.label}."
        }
    }

    fun savePersonalNotes(current: LessonProgress, notes: String) {
        viewModelScope.launch {
            repository.saveLessonProgress(current.copy(personalNotes = notes))
            _feedbackMessage.value = "Anotações da aula salvas localmente."
        }
    }

    fun toggleTimer() {
        if (_timerState.value.running) {
            timerJob?.cancel()
            _timerState.update { it.copy(running = false) }
        } else {
            _timerState.update { it.copy(running = true) }
            timerJob?.cancel()
            timerJob = viewModelScope.launch {
                while (true) {
                    delay(1_000L)
                    _timerState.update {
                        val nextSec = it.sessionSeconds + 1L
                        savedStateHandle["lesson_timer_seconds"] = nextSec
                        it.copy(sessionSeconds = nextSec)
                    }
                }
            }
        }
    }

    fun commitTimerSession(current: LessonProgress) {
        val elapsed = _timerState.value.sessionSeconds
        if (elapsed <= 0L) return
        timerJob?.cancel()
        savedStateHandle["lesson_timer_seconds"] = 0L
        _timerState.value = StudyTimerState(running = false, sessionSeconds = 0L)
        viewModelScope.launch {
            // Cronômetro opcional: registra tempo sem alterar o status acadêmico da aula.
            repository.saveLessonProgress(
                current.copy(studySecondsLogged = current.studySecondsLogged + elapsed)
            )
            _feedbackMessage.value = "Tempo de estudo registrado sem alterar o status acadêmico."
        }
    }

    fun resetTimer() {
        timerJob?.cancel()
        savedStateHandle["lesson_timer_seconds"] = 0L
        _timerState.value = StudyTimerState(running = false, sessionSeconds = 0L)
    }

    fun consumeFeedback() {
        _feedbackMessage.value = null
    }

    override fun onCleared() {
        timerJob?.cancel()
        super.onCleared()
    }
}
