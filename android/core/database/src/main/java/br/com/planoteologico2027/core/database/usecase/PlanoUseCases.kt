package br.com.planoteologico2027.core.database.usecase

import br.com.planoteologico2027.core.common.AdaptivePlannerEngine
import br.com.planoteologico2027.core.common.LearningAnalyticsEngine
import br.com.planoteologico2027.core.common.SpacedRepetitionEngine
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.Flashcard
import br.com.planoteologico2027.core.model.FlashcardDifficulty
import br.com.planoteologico2027.core.model.LearningAnalyticsSummary
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.PersonalRescheduleItem
import br.com.planoteologico2027.core.model.StudySessionRecord
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flowOf
import java.time.LocalDate
import java.util.UUID
import javax.inject.Inject

/**
 * UseCases focados para manter ViewModels enxutos e isolar regras de negócio de domínio.
 */
class ObserveLearningAnalyticsUseCase(
    private val repository: PlanoRepository,
    private val preferencesFlow: Flow<br.com.planoteologico2027.core.model.UserPreferences> = flowOf(br.com.planoteologico2027.core.model.UserPreferences())
) {
    @Inject
    constructor(
        repository: PlanoRepository,
        preferencesDataStore: UserPreferencesDataStore
    ) : this(
        repository = repository,
        preferencesFlow = preferencesDataStore.preferences
    )

    operator fun invoke(today: LocalDate = LocalDate.now()): Flow<LearningAnalyticsSummary> =
        combine(
            repository.observeProgressReport(),
            repository.observeLessonsWithProgress(),
            repository.observeStudySessions(),
            repository.observeFlashcards(),
            repository.observeQuizAttempts(),
            preferencesFlow
        ) { args ->
            @Suppress("UNCHECKED_CAST")
            val report = args[0] as br.com.planoteologico2027.core.model.AcademicProgressReport
            @Suppress("UNCHECKED_CAST")
            val lessons = args[1] as List<br.com.planoteologico2027.core.model.LessonWithProgress>
            @Suppress("UNCHECKED_CAST")
            val sessions = args[2] as List<StudySessionRecord>
            @Suppress("UNCHECKED_CAST")
            val flashcards = args[3] as List<Flashcard>
            @Suppress("UNCHECKED_CAST")
            val attempts = args[4] as List<br.com.planoteologico2027.core.model.QuizAttempt>
            val prefs = args[5] as br.com.planoteologico2027.core.model.UserPreferences

            LearningAnalyticsEngine.calculate(
                report = report,
                lessons = lessons,
                sessions = sessions,
                flashcards = flashcards,
                quizAttempts = attempts,
                weeklyGoalEncounters = prefs.onboardingProfile.weeklyGoalEncounters,
                today = today
            )
        }
}

class ReviewFlashcardUseCase @Inject constructor(
    private val repository: PlanoRepository
) {
    suspend operator fun invoke(
        card: Flashcard,
        difficulty: FlashcardDifficulty,
        reviewDate: LocalDate = LocalDate.now()
    ): Flashcard {
        val updated = SpacedRepetitionEngine.review(card, difficulty, reviewDate)
        repository.saveFlashcard(updated)
        return updated
    }
}

class CreateFlashcardFromNoteUseCase @Inject constructor(
    private val repository: PlanoRepository
) {
    suspend operator fun invoke(
        note: PersonalNote,
        today: LocalDate = LocalDate.now()
    ): Flashcard {
        val now = System.currentTimeMillis()
        val card = Flashcard(
            id = "fc-${UUID.randomUUID()}",
            discipline = note.discipline.ifBlank { note.entityLabel ?: "Estudo Geral" },
            front = note.title.ifBlank { "Conceito de estudo" },
            back = note.content.take(800),
            sourceNoteId = note.id,
            nextReviewDate = today,
            createdAtEpochMillis = now,
            updatedAtEpochMillis = now
        )
        repository.saveFlashcard(card)
        return card
    }
}

class GenerateRecoveryScheduleUseCase @Inject constructor(
    private val repository: PlanoRepository,
    private val preferencesDataStore: UserPreferencesDataStore
) {
    suspend operator fun invoke(
        referenceDate: LocalDate = LocalDate.now(),
        maxEncountersPerDay: Int = 1
    ): List<PersonalRescheduleItem> {
        val lessons = repository.observeLessonsWithProgress().first()
        val prefs = preferencesDataStore.preferences.first()
        val overdue = lessons.filter {
            it.progress.status != LessonStatus.CONCLUIDA && it.lesson.date.isBefore(referenceDate)
        }
        val plan = AdaptivePlannerEngine.generateRecoveryPlan(
            overdueLessons = overdue,
            startDate = referenceDate,
            allowedDaysOfWeek = prefs.onboardingProfile.weeklyStudyDays,
            maxEncountersPerDay = maxEncountersPerDay
        )
        if (plan.isNotEmpty()) {
            repository.saveReschedulesBatch(plan)
        }
        return plan
    }
}

class RecordStudySessionUseCase @Inject constructor(
    private val repository: PlanoRepository
) {
    suspend operator fun invoke(
        discipline: String,
        lessonId: String?,
        lessonTitle: String?,
        durationSeconds: Long,
        workMinutes: Int,
        breakMinutes: Int,
        completedPomodoros: Int
    ): StudySessionRecord {
        val cleanDuration = durationSeconds.coerceAtLeast(1L)
        val record = StudySessionRecord(
            id = "sess-${UUID.randomUUID()}",
            discipline = discipline.ifBlank { "Estudo Teológico" },
            lessonId = lessonId,
            lessonTitle = lessonTitle,
            startedAtEpochMillis = System.currentTimeMillis() - (cleanDuration * 1000L),
            durationSeconds = cleanDuration,
            pomodoroWorkMinutes = workMinutes,
            pomodoroBreakMinutes = breakMinutes,
            completedPomodoros = completedPomodoros
        )
        repository.recordStudySession(record)
        if (lessonId != null) {
            val detail = repository.observeLessonDetail(lessonId).first()
            if (detail != null) {
                repository.saveLessonProgress(
                    detail.progress.copy(
                        studySecondsLogged = detail.progress.studySecondsLogged + cleanDuration
                    )
                )
            }
        }
        return record
    }
}

class SaveAssignmentProgressUseCase @Inject constructor(
    private val repository: PlanoRepository
) {
    suspend operator fun invoke(progress: AssignmentProgress): Result<Unit> = runCatching {
        repository.saveAssignmentProgress(progress)
    }
}
