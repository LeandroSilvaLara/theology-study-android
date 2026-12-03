package br.com.planoteologico2027.core.database.entity

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "study_sessions",
    indices = [Index(value = ["discipline"]), Index(value = ["startedAtEpochMillis"])]
)
data class StudySessionEntity(
    @PrimaryKey val id: String,
    val discipline: String,
    val lessonId: String?,
    val lessonTitle: String?,
    val startedAtEpochMillis: Long,
    val durationSeconds: Long,
    val pomodoroWorkMinutes: Int,
    val pomodoroBreakMinutes: Int,
    val completedPomodoros: Int
)

@Entity(
    tableName = "personal_reschedules",
    indices = [Index(value = ["lessonId"], unique = true), Index(value = ["personalTargetDateIso"])]
)
data class PersonalRescheduleEntity(
    @PrimaryKey val id: String,
    val lessonId: String,
    val officialDateIso: String,
    val personalTargetDateIso: String,
    val reason: String,
    val isRecoveryPlan: Boolean,
    val updatedAtEpochMillis: Long
)

@Entity(
    tableName = "flashcards",
    indices = [Index(value = ["discipline"]), Index(value = ["nextReviewDateIso"])]
)
data class FlashcardEntity(
    @PrimaryKey val id: String,
    val discipline: String,
    val front: String,
    val back: String,
    val sourceNoteId: String?,
    val easeFactor: Double,
    val intervalDays: Int,
    val repetitions: Int,
    val nextReviewDateIso: String,
    val lastDifficulty: String?,
    val totalReviews: Int,
    val correctReviews: Int,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long
)

@Entity(
    tableName = "quiz_questions",
    indices = [Index(value = ["discipline"]), Index(value = ["origin"])]
)
data class QuizQuestionEntity(
    @PrimaryKey val id: String,
    val discipline: String,
    val origin: String,
    val type: String,
    val prompt: String,
    val optionsJson: String,
    val correctOptionIndex: Int?,
    val correctBoolean: Boolean?,
    val referenceAnswer: String,
    val createdAtEpochMillis: Long
)

@Entity(
    tableName = "quiz_attempts",
    indices = [Index(value = ["discipline"]), Index(value = ["attemptedAtEpochMillis"])]
)
data class QuizAttemptEntity(
    @PrimaryKey val id: String,
    val discipline: String,
    val origin: String,
    val totalQuestions: Int,
    val correctCount: Int,
    val scorePercent: Float,
    val attemptedAtEpochMillis: Long,
    val reviewSummary: String
)

@Entity(
    tableName = "reading_highlights",
    indices = [Index(value = ["entityType", "entityId"])]
)
data class ReadingHighlightEntity(
    @PrimaryKey val id: String,
    val entityType: String,
    val entityId: String,
    val excerpt: String,
    val color: String,
    val isBookmark: Boolean,
    val note: String,
    val createdAtEpochMillis: Long
)

@Entity(
    tableName = "devotional_journal",
    indices = [Index(value = ["devotionalId"]), Index(value = ["dateIso"])]
)
data class DevotionalJournalEntity(
    @PrimaryKey val id: String,
    val devotionalId: String,
    val dateIso: String,
    val reflection: String,
    val prayerRequest: String,
    val answeredPrayer: String,
    val isFavorite: Boolean,
    val updatedAtEpochMillis: Long
)
