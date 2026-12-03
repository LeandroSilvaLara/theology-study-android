package br.com.planoteologico2027.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.AcademicDateResolver
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.common.SpacedRepetitionEngine
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.usecase.ObserveLearningAnalyticsUseCase
import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.AcademicYearPhase
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.model.WeeklyGridEntry
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import java.time.LocalDate
import java.time.LocalTime
import javax.inject.Inject

data class HomeDashboardData(
    val displayName: String,
    val greeting: String,
    val formattedToday: String,
    val academicPhase: AcademicYearPhase,
    val phaseNotice: String?,
    val report: AcademicProgressReport,
    val resumeLesson: LessonWithProgress?,
    val nextLesson: LessonWithProgress?,
    val todayDevotional: DevotionalWithProgress?,
    val upcomingAssignments: List<AssignmentWithProgress>,
    val overdueLessonsCount: Int,
    val overdueAssignmentsCount: Int,
    val totalStudyHours: Double,
    val studyStreakDays: Int,
    val dueFlashcardsCount: Int,
    val weeklyGrid: List<WeeklyGridEntry>
) {
    val lessonCompletionPercent: Int
        get() = if (report.totalEncounters == 0) 0 else (report.completedEncounters * 100) / report.totalEncounters

    val devotionalCompletionPercent: Int
        get() = if (report.totalDevotionals == 0) 0 else (report.completedDevotionals * 100) / report.totalDevotionals

    val overallAnnualPercent: Int
        get() = (report.overallAnnualFraction * 100f).toInt()
}

@HiltViewModel
class HomeViewModel internal constructor(
    repository: PlanoRepository,
    preferencesFlow: Flow<br.com.planoteologico2027.core.model.UserPreferences> = flowOf(br.com.planoteologico2027.core.model.UserPreferences()),
    observeAnalytics: ObserveLearningAnalyticsUseCase = ObserveLearningAnalyticsUseCase(repository)
) : ViewModel() {

    @Inject
    constructor(
        repository: PlanoRepository,
        preferencesDataStore: UserPreferencesDataStore,
        observeAnalytics: ObserveLearningAnalyticsUseCase
    ) : this(
        repository = repository,
        preferencesFlow = preferencesDataStore.preferences,
        observeAnalytics = observeAnalytics
    )

    val uiState: StateFlow<UiState<HomeDashboardData>> = combine(
        repository.observeLessonsWithProgress(),
        repository.observeDevotionalsWithProgress(),
        repository.observeAssignmentsWithProgress(),
        repository.observeWeeklyGrid(),
        combine(
            repository.observeProgressReport(),
            observeAnalytics(),
            repository.observeFlashcards(),
            preferencesFlow
        ) { report, analytics, flashcards, prefs -> listOf(report, analytics, flashcards, prefs) }
    ) { lessons, devotionals, assignments, weeklyGrid, extras ->
        if (lessons.isEmpty() && devotionals.isEmpty()) {
            UiState.Empty("Importe o currículo oficial de 2027 para visualizar o painel acadêmico.")
        } else {
            val today = LocalDate.now()
            val phase = ExcelDateConverter.academicPhase(today)
            val phaseNotice = when (phase) {
                AcademicYearPhase.BEFORE_2027 ->
                    "Início oficial em 01/01/2027 · Pré-visualização e preparação disponíveis."
                AcademicYearPhase.IN_2027 -> null
                AcademicYearPhase.AFTER_2027 ->
                    "Ciclo 2027 encerrado · Histórico completo disponível para revisão."
            }
            val report = extras[0] as AcademicProgressReport
            val analytics = extras[1] as br.com.planoteologico2027.core.model.LearningAnalyticsSummary
            @Suppress("UNCHECKED_CAST")
            val flashcards = extras[2] as List<br.com.planoteologico2027.core.model.Flashcard>
            val prefs = extras[3] as br.com.planoteologico2027.core.model.UserPreferences

            val nextLesson = AcademicDateResolver.nextScheduledLesson(lessons, today)
            val resumeLesson = prefs.readingPreferences.lastVisitedLessonId
                ?.let { id -> lessons.firstOrNull { it.lesson.id == id } }
                ?: nextLesson

            UiState.Success(
                HomeDashboardData(
                    displayName = prefs.onboardingProfile.displayName,
                    greeting = ExcelDateConverter.contextualGreeting(LocalTime.now()),
                    formattedToday = ExcelDateConverter.formatFullDate(today),
                    academicPhase = phase,
                    phaseNotice = phaseNotice,
                    report = report,
                    resumeLesson = resumeLesson,
                    nextLesson = nextLesson,
                    todayDevotional = AcademicDateResolver.contextualDevotional(devotionals, today),
                    upcomingAssignments = AcademicDateResolver.upcomingAssignments(assignments, today, limit = 3),
                    overdueLessonsCount = AcademicDateResolver.overdueLessons(lessons, today).size,
                    overdueAssignmentsCount = AcademicDateResolver.overdueAssignments(assignments, today).size,
                    totalStudyHours = analytics.totalStudyHours,
                    studyStreakDays = analytics.studyStreakDays,
                    dueFlashcardsCount = SpacedRepetitionEngine.dueCards(flashcards, today).size,
                    weeklyGrid = weeklyGrid
                )
            )
        }
    }.catch { error ->
        emit(UiState.Error(error.message ?: "Erro ao montar o painel inicial.", error))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )
}
