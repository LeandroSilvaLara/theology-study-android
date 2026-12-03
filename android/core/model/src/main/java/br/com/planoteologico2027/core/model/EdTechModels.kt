package br.com.planoteologico2027.core.model

import kotlinx.serialization.Serializable
import java.time.LocalDate

enum class ReadingTheme(val label: String) {
    LIGHT("Claro"),
    DARK("Escuro"),
    SEPIA("Sépia")
}

enum class HighlightColor(val label: String) {
    GOLD("Dourado"),
    SKY("Azul"),
    ROSE("Rosa"),
    SAGE("Verde")
}

enum class FlashcardDifficulty(val label: String, val qualityScore: Int) {
    AGAIN("Rever agora", 1),
    HARD("Difícil", 3),
    GOOD("Bom", 4),
    EASY("Fácil", 5)
}

enum class QuizQuestionType(val label: String) {
    MULTIPLE_CHOICE("Múltipla escolha"),
    TRUE_FALSE("Verdadeiro ou falso"),
    ESSAY("Discursiva")
}

enum class QuizOrigin(val label: String) {
    OFFICIAL("Avaliação oficial"),
    PERSONAL("Exercício pessoal")
}

data class StudentOnboardingProfile(
    val displayName: String = "",
    val learningGoal: String = "Formação teológica sólida em 2027",
    val preferredStudyTime: String = "19:30–21:00",
    val dailyStudyGoalMinutes: Int = 90,
    val weeklyStudyDays: Set<Int> = setOf(1, 2, 3, 4, 5), // 1=Seg .. 7=Dom
    val weeklyGoalEncounters: Int = 5,
    val onboardingCompleted: Boolean = false
)

data class StudySessionRecord(
    val id: String,
    val discipline: String,
    val lessonId: String?,
    val lessonTitle: String?,
    val startedAtEpochMillis: Long,
    val durationSeconds: Long,
    val pomodoroWorkMinutes: Int,
    val pomodoroBreakMinutes: Int,
    val completedPomodoros: Int
)

data class PersonalRescheduleItem(
    val id: String,
    val lessonId: String,
    val officialDate: LocalDate,
    val personalTargetDate: LocalDate,
    val reason: String,
    val isRecoveryPlan: Boolean,
    val updatedAtEpochMillis: Long
)

data class Flashcard(
    val id: String,
    val discipline: String,
    val front: String,
    val back: String,
    val sourceNoteId: String?,
    val easeFactor: Double = 2.5,
    val intervalDays: Int = 0,
    val repetitions: Int = 0,
    val nextReviewDate: LocalDate,
    val lastDifficulty: FlashcardDifficulty? = null,
    val totalReviews: Int = 0,
    val correctReviews: Int = 0,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long
) {
    val retentionRate: Float
        get() = if (totalReviews == 0) 0f else correctReviews.toFloat() / totalReviews.toFloat()
}

data class QuizQuestion(
    val id: String,
    val discipline: String,
    val origin: QuizOrigin,
    val type: QuizQuestionType,
    val prompt: String,
    val options: List<String> = emptyList(),
    val correctOptionIndex: Int? = null,
    val correctBoolean: Boolean? = null,
    val referenceAnswer: String = "",
    val createdAtEpochMillis: Long
)

data class QuizAttempt(
    val id: String,
    val discipline: String,
    val origin: QuizOrigin,
    val totalQuestions: Int,
    val correctCount: Int,
    val scorePercent: Float,
    val attemptedAtEpochMillis: Long,
    val reviewSummary: String
)

data class ReadingHighlight(
    val id: String,
    val entityType: NoteEntityType,
    val entityId: String,
    val excerpt: String,
    val color: HighlightColor,
    val isBookmark: Boolean,
    val note: String,
    val createdAtEpochMillis: Long
)

data class DevotionalJournalEntry(
    val id: String,
    val devotionalId: String,
    val date: LocalDate,
    val reflection: String,
    val prayerRequest: String,
    val answeredPrayer: String,
    val isFavorite: Boolean,
    val updatedAtEpochMillis: Long
)

data class LearningMilestone(
    val id: String,
    val title: String,
    val description: String,
    val achieved: Boolean,
    val progressFraction: Float,
    val detailLabel: String
)

data class LearningAnalyticsSummary(
    val totalStudyHours: Double,
    val dailyAverageMinutes: Double,
    val weeklyAverageHours: Double,
    val studyStreakDays: Int,
    val longestStreakDays: Int,
    val weeklyActivityHoursByDay: List<Pair<String, Double>>, // Seg..Dom
    val completionRatePercent: Int,
    val weeklyGoalCompletionPercent: Int,
    val quizAveragePercent: Float?,
    val flashcardRetentionPercent: Int,
    val topicsNeedingReview: List<String>,
    val estimatedCompletionDate: LocalDate?,
    val estimationDisclaimer: String,
    val milestones: List<LearningMilestone>,
    val personalCertificateEligible: Boolean
)

data class ReadingPreferences(
    val readingTheme: ReadingTheme = ReadingTheme.LIGHT,
    val fontScale: Float = 1.0f,
    val lineHeightMultiplier: Float = 1.15f,
    val hapticsEnabled: Boolean = true,
    val lastVisitedLessonId: String? = null,
    val lastVisitedDevotionalId: String? = null
)

data class SyncPrivacyPreferences(
    val allowPrivateNotesSync: Boolean = false,
    val allowDevotionalJournalSync: Boolean = false
)

@Serializable
data class BackupStudySessionDto(
    val id: String,
    val discipline: String,
    val lessonId: String? = null,
    val lessonTitle: String? = null,
    val startedAtEpochMillis: Long,
    val durationSeconds: Long,
    val pomodoroWorkMinutes: Int = 25,
    val pomodoroBreakMinutes: Int = 5,
    val completedPomodoros: Int = 0
)

@Serializable
data class BackupFlashcardDto(
    val id: String,
    val discipline: String,
    val front: String,
    val back: String,
    val sourceNoteId: String? = null,
    val easeFactor: Double = 2.5,
    val intervalDays: Int = 0,
    val repetitions: Int = 0,
    val nextReviewDateIso: String,
    val totalReviews: Int = 0,
    val correctReviews: Int = 0,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long
)

@Serializable
data class BackupRescheduleDto(
    val id: String,
    val lessonId: String,
    val officialDateIso: String,
    val personalTargetDateIso: String,
    val reason: String,
    val isRecoveryPlan: Boolean,
    val updatedAtEpochMillis: Long
)

@Serializable
data class BackupDevotionalJournalDto(
    val id: String,
    val devotionalId: String,
    val dateIso: String,
    val reflection: String,
    val prayerRequest: String,
    val answeredPrayer: String,
    val isFavorite: Boolean,
    val updatedAtEpochMillis: Long
)
