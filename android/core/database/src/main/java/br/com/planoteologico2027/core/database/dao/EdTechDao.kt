package br.com.planoteologico2027.core.database.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity
import br.com.planoteologico2027.core.database.entity.FlashcardEntity
import br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity
import br.com.planoteologico2027.core.database.entity.QuizAttemptEntity
import br.com.planoteologico2027.core.database.entity.QuizQuestionEntity
import br.com.planoteologico2027.core.database.entity.ReadingHighlightEntity
import br.com.planoteologico2027.core.database.entity.StudySessionEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface EdTechDao {
    @Query("SELECT * FROM study_sessions ORDER BY startedAtEpochMillis DESC")
    fun observeStudySessions(): Flow<List<StudySessionEntity>>

    @Query("SELECT * FROM study_sessions ORDER BY startedAtEpochMillis DESC")
    suspend fun getAllStudySessions(): List<StudySessionEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertStudySession(session: StudySessionEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertStudySessionsBatch(sessions: List<StudySessionEntity>)

    @Query("SELECT * FROM personal_reschedules ORDER BY personalTargetDateIso ASC")
    fun observeReschedules(): Flow<List<PersonalRescheduleEntity>>

    @Query("SELECT * FROM personal_reschedules ORDER BY personalTargetDateIso ASC")
    suspend fun getAllReschedules(): List<PersonalRescheduleEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertReschedule(item: PersonalRescheduleEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertReschedulesBatch(items: List<PersonalRescheduleEntity>)

    @Query("DELETE FROM personal_reschedules WHERE lessonId = :lessonId")
    suspend fun deleteRescheduleByLessonId(lessonId: String)

    @Query("SELECT * FROM flashcards ORDER BY nextReviewDateIso ASC, updatedAtEpochMillis DESC")
    fun observeFlashcards(): Flow<List<FlashcardEntity>>

    @Query("SELECT * FROM flashcards")
    suspend fun getAllFlashcards(): List<FlashcardEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFlashcard(card: FlashcardEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFlashcardsBatch(cards: List<FlashcardEntity>)

    @Query("DELETE FROM flashcards WHERE id = :cardId")
    suspend fun deleteFlashcard(cardId: String)

    @Query("SELECT * FROM quiz_questions ORDER BY createdAtEpochMillis DESC")
    fun observeQuizQuestions(): Flow<List<QuizQuestionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertQuizQuestion(question: QuizQuestionEntity)

    @Query("DELETE FROM quiz_questions WHERE id = :questionId")
    suspend fun deleteQuizQuestion(questionId: String)

    @Query("SELECT * FROM quiz_attempts ORDER BY attemptedAtEpochMillis DESC")
    fun observeQuizAttempts(): Flow<List<QuizAttemptEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertQuizAttempt(attempt: QuizAttemptEntity)

    @Query("SELECT * FROM reading_highlights WHERE entityType = :entityType AND entityId = :entityId ORDER BY createdAtEpochMillis DESC")
    fun observeHighlightsForEntity(entityType: String, entityId: String): Flow<List<ReadingHighlightEntity>>

    @Query("SELECT * FROM reading_highlights WHERE isBookmark = 1 ORDER BY createdAtEpochMillis DESC")
    fun observeBookmarks(): Flow<List<ReadingHighlightEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertHighlight(item: ReadingHighlightEntity)

    @Query("DELETE FROM reading_highlights WHERE id = :highlightId")
    suspend fun deleteHighlight(highlightId: String)

    @Query("SELECT * FROM devotional_journal ORDER BY dateIso DESC, updatedAtEpochMillis DESC")
    fun observeDevotionalJournal(): Flow<List<DevotionalJournalEntity>>

    @Query("SELECT * FROM devotional_journal ORDER BY dateIso DESC")
    suspend fun getAllDevotionalJournal(): List<DevotionalJournalEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDevotionalJournalEntry(entry: DevotionalJournalEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDevotionalJournalBatch(entries: List<DevotionalJournalEntity>)

    @Query("DELETE FROM devotional_journal WHERE id = :entryId")
    suspend fun deleteDevotionalJournalEntry(entryId: String)
}
