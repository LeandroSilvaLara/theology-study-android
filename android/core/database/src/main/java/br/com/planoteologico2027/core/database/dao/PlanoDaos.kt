package br.com.planoteologico2027.core.database.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import br.com.planoteologico2027.core.database.entity.AcademicModelSectionEntity
import br.com.planoteologico2027.core.database.entity.AssignmentEntity
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.BookAcquisitionEntity
import br.com.planoteologico2027.core.database.entity.BookIndexUnitEntity
import br.com.planoteologico2027.core.database.entity.CurriculumMetadataEntity
import br.com.planoteologico2027.core.database.entity.DevotionalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalProgressEntity
import br.com.planoteologico2027.core.database.entity.LessonEntity
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.MethodSourceEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.entity.ReadmeEntity
import br.com.planoteologico2027.core.database.entity.SyncQueueEntity
import br.com.planoteologico2027.core.database.entity.TheologicalBookEntity
import br.com.planoteologico2027.core.database.entity.WeeklyGridEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface CurriculumDao {

    @Query("SELECT * FROM curriculum_metadata WHERE id = 1")
    suspend fun getMetadata(): CurriculumMetadataEntity?

    @Query("SELECT * FROM curriculum_metadata WHERE id = 1")
    fun observeMetadata(): Flow<CurriculumMetadataEntity?>

    @Query("SELECT * FROM curriculum_lessons ORDER BY sequenceNumber ASC")
    fun observeLessons(): Flow<List<LessonEntity>>

    @Query("SELECT * FROM curriculum_lessons WHERE id = :lessonId")
    fun observeLessonById(lessonId: String): Flow<LessonEntity?>

    @Query("SELECT * FROM curriculum_devotionals ORDER BY dayOfYear ASC")
    fun observeDevotionals(): Flow<List<DevotionalEntity>>

    @Query("SELECT * FROM curriculum_devotionals WHERE id = :devotionalId")
    fun observeDevotionalById(devotionalId: String): Flow<DevotionalEntity?>

    @Query("SELECT * FROM curriculum_books ORDER BY discipline ASC, readingOrder ASC")
    fun observeBooks(): Flow<List<TheologicalBookEntity>>

    @Query("SELECT * FROM curriculum_book_indexes ORDER BY discipline ASC, id ASC")
    fun observeBookIndexes(): Flow<List<BookIndexUnitEntity>>

    @Query("SELECT * FROM curriculum_acquisitions ORDER BY id ASC")
    fun observeAcquisitions(): Flow<List<BookAcquisitionEntity>>

    @Query("SELECT * FROM curriculum_assignments ORDER BY sequenceNumber ASC")
    fun observeAssignments(): Flow<List<AssignmentEntity>>

    @Query("SELECT * FROM curriculum_weekly_grid ORDER BY id ASC")
    fun observeWeeklyGrid(): Flow<List<WeeklyGridEntity>>

    @Query("SELECT * FROM curriculum_method_sources ORDER BY id ASC")
    fun observeMethodSources(): Flow<List<MethodSourceEntity>>

    @Query("SELECT * FROM curriculum_models ORDER BY id ASC")
    fun observeModelSections(): Flow<List<AcademicModelSectionEntity>>

    @Query("SELECT * FROM curriculum_readme ORDER BY id ASC")
    fun observeReadmeEntries(): Flow<List<ReadmeEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMetadata(metadata: CurriculumMetadataEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLessons(items: List<LessonEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDevotionals(items: List<DevotionalEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBooks(items: List<TheologicalBookEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBookIndexes(items: List<BookIndexUnitEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAcquisitions(items: List<BookAcquisitionEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAssignments(items: List<AssignmentEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertWeeklyGrid(items: List<WeeklyGridEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMethodSources(items: List<MethodSourceEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertModelSections(items: List<AcademicModelSectionEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertReadme(items: List<ReadmeEntity>)

    @Query("DELETE FROM curriculum_lessons")
    suspend fun clearLessons()

    @Query("DELETE FROM curriculum_devotionals")
    suspend fun clearDevotionals()

    @Query("DELETE FROM curriculum_books")
    suspend fun clearBooks()

    @Query("DELETE FROM curriculum_book_indexes")
    suspend fun clearBookIndexes()

    @Query("DELETE FROM curriculum_acquisitions")
    suspend fun clearAcquisitions()

    @Query("DELETE FROM curriculum_assignments")
    suspend fun clearAssignments()

    @Query("DELETE FROM curriculum_weekly_grid")
    suspend fun clearWeeklyGrid()

    @Query("DELETE FROM curriculum_method_sources")
    suspend fun clearMethodSources()

    @Query("DELETE FROM curriculum_models")
    suspend fun clearModelSections()

    @Query("DELETE FROM curriculum_readme")
    suspend fun clearReadme()

    /**
     * Atualiza exclusivamente as tabelas curriculares somente leitura.
     * As tabelas `lesson_progress`, `devotional_progress`, `assignment_progress`
     * e `personal_notes` permanecem intactas após qualquer atualização curricular.
     */
    @Transaction
    suspend fun replaceCurriculumOnly(
        metadata: CurriculumMetadataEntity,
        lessons: List<LessonEntity>,
        devotionals: List<DevotionalEntity>,
        books: List<TheologicalBookEntity>,
        bookIndexes: List<BookIndexUnitEntity>,
        acquisitions: List<BookAcquisitionEntity>,
        assignments: List<AssignmentEntity>,
        weeklyGrid: List<WeeklyGridEntity>,
        methodSources: List<MethodSourceEntity>,
        modelSections: List<AcademicModelSectionEntity>,
        readme: List<ReadmeEntity>
    ) {
        clearLessons()
        clearDevotionals()
        clearBooks()
        clearBookIndexes()
        clearAcquisitions()
        clearAssignments()
        clearWeeklyGrid()
        clearMethodSources()
        clearModelSections()
        clearReadme()

        upsertLessons(lessons)
        upsertDevotionals(devotionals)
        upsertBooks(books)
        upsertBookIndexes(bookIndexes)
        upsertAcquisitions(acquisitions)
        upsertAssignments(assignments)
        upsertWeeklyGrid(weeklyGrid)
        upsertMethodSources(methodSources)
        upsertModelSections(modelSections)
        upsertReadme(readme)
        upsertMetadata(metadata)
    }
}

@Dao
interface UserProgressDao {

    @Query("SELECT * FROM lesson_progress")
    fun observeLessonProgress(): Flow<List<LessonProgressEntity>>

    @Query("SELECT * FROM lesson_progress WHERE lessonId = :lessonId")
    fun observeLessonProgressById(lessonId: String): Flow<LessonProgressEntity?>

    @Query("SELECT * FROM lesson_progress")
    suspend fun getAllLessonProgress(): List<LessonProgressEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLessonProgress(progress: LessonProgressEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLessonProgressBatch(items: List<LessonProgressEntity>)

    @Query("SELECT * FROM devotional_progress")
    fun observeDevotionalProgress(): Flow<List<DevotionalProgressEntity>>

    @Query("SELECT * FROM devotional_progress WHERE devotionalId = :devotionalId")
    fun observeDevotionalProgressById(devotionalId: String): Flow<DevotionalProgressEntity?>

    @Query("SELECT * FROM devotional_progress")
    suspend fun getAllDevotionalProgress(): List<DevotionalProgressEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDevotionalProgress(progress: DevotionalProgressEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDevotionalProgressBatch(items: List<DevotionalProgressEntity>)

    @Query("SELECT * FROM assignment_progress")
    fun observeAssignmentProgress(): Flow<List<AssignmentProgressEntity>>

    @Query("SELECT * FROM assignment_progress")
    suspend fun getAllAssignmentProgress(): List<AssignmentProgressEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAssignmentProgress(progress: AssignmentProgressEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAssignmentProgressBatch(items: List<AssignmentProgressEntity>)

    @Query("SELECT * FROM personal_notes WHERE isDeleted = 0 ORDER BY isFavorite DESC, updatedAtEpochMillis DESC")
    fun observeNotes(): Flow<List<PersonalNoteEntity>>

    @Query("SELECT * FROM personal_notes WHERE isDeleted = 0 ORDER BY updatedAtEpochMillis DESC")
    suspend fun getAllNotes(): List<PersonalNoteEntity>

    @Query("SELECT * FROM personal_notes WHERE id = :noteId LIMIT 1")
    suspend fun getNoteById(noteId: String): PersonalNoteEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertNote(note: PersonalNoteEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertNotesBatch(items: List<PersonalNoteEntity>)

    @Query("UPDATE personal_notes SET isDeleted = 1, updatedAtEpochMillis = :deletedAt WHERE id = :noteId")
    suspend fun softDeleteNote(noteId: String, deletedAt: Long)

    @Query("DELETE FROM personal_notes WHERE id = :noteId")
    suspend fun deleteNote(noteId: String)

    @Query("SELECT * FROM sync_queue WHERE syncedAtEpochMillis IS NULL OR updatedAtEpochMillis > syncedAtEpochMillis")
    fun observePendingSyncItems(): Flow<List<SyncQueueEntity>>

    @Query(
        """
        SELECT * FROM sync_queue
        WHERE (syncedAtEpochMillis IS NULL OR updatedAtEpochMillis > syncedAtEpochMillis)
          AND nextRetryAtEpochMillis <= :nowEpochMillis
        ORDER BY updatedAtEpochMillis ASC
        """
    )
    suspend fun getEligibleSyncItems(nowEpochMillis: Long): List<SyncQueueEntity>

    @Query("SELECT * FROM sync_queue WHERE entityKey = :entityKey LIMIT 1")
    suspend fun getSyncQueueItem(entityKey: String): SyncQueueEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSyncQueueItem(item: SyncQueueEntity)

    @Query("UPDATE sync_queue SET syncedAtEpochMillis = :syncedAt, retryCount = 0, nextRetryAtEpochMillis = 0 WHERE entityKey = :entityKey")
    suspend fun markSynced(entityKey: String, syncedAt: Long)

    @Query(
        """
        UPDATE sync_queue
        SET syncedAtEpochMillis = :syncedAt, retryCount = 0, nextRetryAtEpochMillis = 0
        WHERE entityKey = :entityKey
          AND recordVersion = :expectedVersion
          AND updatedAtEpochMillis = :expectedUpdatedAt
        """
    )
    suspend fun markSyncedIfUnchanged(
        entityKey: String,
        expectedVersion: Int,
        expectedUpdatedAt: Long,
        syncedAt: Long
    )

    @Query(
        """
        SELECT COUNT(*) FROM sync_queue
        WHERE syncedAtEpochMillis IS NULL OR updatedAtEpochMillis > syncedAtEpochMillis
        """
    )
    suspend fun countPendingSyncItems(): Int

    @Query("UPDATE sync_queue SET retryCount = :retryCount, nextRetryAtEpochMillis = :nextRetryAt WHERE entityKey = :entityKey")
    suspend fun markSyncRetry(entityKey: String, retryCount: Int, nextRetryAt: Long)

    @Query("DELETE FROM sync_queue")
    suspend fun clearSyncQueue()

    @Transaction
    suspend fun restoreBackup(
        lessons: List<LessonProgressEntity>,
        devotionals: List<DevotionalProgressEntity>,
        assignments: List<AssignmentProgressEntity>,
        notes: List<PersonalNoteEntity>
    ) {
        upsertLessonProgressBatch(lessons)
        upsertDevotionalProgressBatch(devotionals)
        upsertAssignmentProgressBatch(assignments)
        upsertNotesBatch(notes)
    }
}
