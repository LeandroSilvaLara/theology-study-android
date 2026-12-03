package br.com.planoteologico2027.core.database.repository

import android.content.Context
import androidx.room.withTransaction
import br.com.planoteologico2027.core.common.BackupPreflightValidator
import br.com.planoteologico2027.core.common.CurriculumJsonParser
import br.com.planoteologico2027.core.common.GradeValidator
import br.com.planoteologico2027.core.common.ProgressCalculator
import br.com.planoteologico2027.core.database.PlanoDatabase
import br.com.planoteologico2027.core.database.dao.CurriculumDao
import br.com.planoteologico2027.core.database.dao.EdTechDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalProgressEntity
import br.com.planoteologico2027.core.database.entity.FlashcardEntity
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity
import br.com.planoteologico2027.core.database.entity.StudySessionEntity
import br.com.planoteologico2027.core.database.entity.SyncQueueEntity
import br.com.planoteologico2027.core.database.mapper.toDomain
import br.com.planoteologico2027.core.database.mapper.toEntity
import br.com.planoteologico2027.core.model.AcademicModelSection
import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.BackupAssignmentProgressDto
import br.com.planoteologico2027.core.model.BackupDevotionalJournalDto
import br.com.planoteologico2027.core.model.BackupDevotionalProgressDto
import br.com.planoteologico2027.core.model.BackupFlashcardDto
import br.com.planoteologico2027.core.model.BackupLessonProgressDto
import br.com.planoteologico2027.core.model.BackupPersonalNoteDto
import br.com.planoteologico2027.core.model.BackupRescheduleDto
import br.com.planoteologico2027.core.model.BackupStudySessionDto
import br.com.planoteologico2027.core.model.BookAcquisition
import br.com.planoteologico2027.core.model.BookIndexUnit
import br.com.planoteologico2027.core.model.CurriculumMetadata
import br.com.planoteologico2027.core.model.DevotionalJournalEntry
import br.com.planoteologico2027.core.model.DevotionalProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.Flashcard
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.MethodSourceEntry
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.PersonalRescheduleItem
import br.com.planoteologico2027.core.model.QuizAttempt
import br.com.planoteologico2027.core.model.QuizQuestion
import br.com.planoteologico2027.core.model.ReadingHighlight
import br.com.planoteologico2027.core.model.ReadmeEntry
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.StudySessionRecord
import br.com.planoteologico2027.core.model.TheologicalBook
import br.com.planoteologico2027.core.model.UserBackupEnvelope
import br.com.planoteologico2027.core.model.WeeklyGridEntry
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

data class BackupRestoreSummary(
    val lessonsRestored: Int,
    val devotionalsRestored: Int,
    val assignmentsRestored: Int,
    val notesRestored: Int,
    val studySessionsRestored: Int = 0,
    val flashcardsRestored: Int = 0,
    val reschedulesRestored: Int = 0,
    val devotionalJournalRestored: Int = 0
)

interface PlanoRepository {
    suspend fun ensureCurriculumImported(): Result<CurriculumMetadata>
    suspend fun reimportCurriculumFromJson(rawJson: String): Result<CurriculumMetadata>

    fun observeMetadata(): Flow<CurriculumMetadata?>
    fun observeLessonsWithProgress(): Flow<List<LessonWithProgress>>
    fun observeLessonDetail(lessonId: String): Flow<LessonWithProgress?>
    fun observeDevotionalsWithProgress(): Flow<List<DevotionalWithProgress>>
    fun observeDevotionalDetail(devotionalId: String): Flow<DevotionalWithProgress?>
    fun observeBooks(): Flow<List<TheologicalBook>>
    fun observeBookIndexes(): Flow<List<BookIndexUnit>>
    fun observeAcquisitions(): Flow<List<BookAcquisition>>
    fun observeAssignmentsWithProgress(): Flow<List<AssignmentWithProgress>>
    fun observeWeeklyGrid(): Flow<List<WeeklyGridEntry>>
    fun observeMethodSources(): Flow<List<MethodSourceEntry>>
    fun observeAcademicModels(): Flow<List<AcademicModelSection>>
    fun observeReadmeEntries(): Flow<List<ReadmeEntry>>
    fun observePersonalNotes(): Flow<List<PersonalNote>>
    fun observeProgressReport(): Flow<AcademicProgressReport>
    fun observePendingSyncCount(): Flow<Int>

    // EdTech observables
    fun observeStudySessions(): Flow<List<StudySessionRecord>>
    fun observeReschedules(): Flow<List<PersonalRescheduleItem>>
    fun observeFlashcards(): Flow<List<Flashcard>>
    fun observeQuizQuestions(): Flow<List<QuizQuestion>>
    fun observeQuizAttempts(): Flow<List<QuizAttempt>>
    fun observeReadingHighlights(entityType: NoteEntityType, entityId: String): Flow<List<ReadingHighlight>>
    fun observeBookmarks(): Flow<List<ReadingHighlight>>
    fun observeDevotionalJournal(): Flow<List<DevotionalJournalEntry>>

    suspend fun saveLessonProgress(progress: LessonProgress)
    suspend fun saveDevotionalProgress(progress: DevotionalProgress)
    suspend fun saveAssignmentProgress(progress: AssignmentProgress)
    suspend fun savePersonalNote(
        id: String?,
        title: String,
        content: String,
        entityType: NoteEntityType,
        entityId: String?,
        entityLabel: String?,
        discipline: String = "",
        tags: List<String> = emptyList(),
        scriptureReference: String = "",
        bookReference: String = "",
        isFavorite: Boolean = false
    ): PersonalNote
    suspend fun deletePersonalNote(noteId: String)

    // EdTech mutations
    suspend fun recordStudySession(session: StudySessionRecord)
    suspend fun saveReschedule(item: PersonalRescheduleItem)
    suspend fun saveReschedulesBatch(items: List<PersonalRescheduleItem>)
    suspend fun removeRescheduleForLesson(lessonId: String)
    suspend fun saveFlashcard(card: Flashcard)
    suspend fun deleteFlashcard(cardId: String)
    suspend fun saveQuizQuestion(question: QuizQuestion)
    suspend fun deleteQuizQuestion(questionId: String)
    suspend fun recordQuizAttempt(attempt: QuizAttempt)
    suspend fun saveReadingHighlight(highlight: ReadingHighlight)
    suspend fun deleteReadingHighlight(highlightId: String)
    suspend fun saveDevotionalJournalEntry(entry: DevotionalJournalEntry)
    suspend fun deleteDevotionalJournalEntry(entryId: String)

    suspend fun exportBackupJson(appVersion: String): String
    suspend fun restoreBackupJson(rawJson: String): Result<BackupRestoreSummary>
}

@Singleton
class OfflineFirstPlanoRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    private val database: PlanoDatabase,
    private val curriculumDao: CurriculumDao,
    private val userProgressDao: UserProgressDao,
    private val edTechDao: EdTechDao,
    private val parser: CurriculumJsonParser
) : PlanoRepository {

    private val importMutex = Mutex()
    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    companion object {
        const val OFFICIAL_ASSET_FILE = "planData.json"
    }

    private inline fun <T> runSuspendCatching(block: () -> T): Result<T> = try {
        Result.success(block())
    } catch (ce: kotlinx.coroutines.CancellationException) {
        throw ce
    } catch (t: Throwable) {
        Result.failure(t)
    }

    override suspend fun ensureCurriculumImported(): Result<CurriculumMetadata> =
        withContext(Dispatchers.IO) {
            importMutex.withLock {
                runSuspendCatching {
                    val existing = curriculumDao.getMetadata()
                    val assetStream = runCatching { context.assets.open(OFFICIAL_ASSET_FILE) }.getOrNull()
                        ?: throw IllegalStateException(
                            "Arquivo oficial '$OFFICIAL_ASSET_FILE' não encontrado em assets/. " +
                                "Inclua a fonte curricular oficial antes de iniciar a importação."
                        )
                    val rawJson = assetStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    val parsed = parser.parse(rawJson)

                    val needsImport = existing == null ||
                        existing.curriculumSchemaVersion < parsed.metadata.curriculumSchemaVersion ||
                        existing.sourceWorkbookVersion != parsed.metadata.sourceWorkbookVersion

                    if (needsImport) {
                        curriculumDao.replaceCurriculumOnly(
                            metadata = parsed.metadata.toEntity(),
                            lessons = parsed.lessons.map { it.toEntity() },
                            devotionals = parsed.devotionals.map { it.toEntity() },
                            books = parsed.books.map { it.toEntity() },
                            bookIndexes = parsed.bookIndexes.map { it.toEntity() },
                            acquisitions = parsed.acquisitions.map { it.toEntity() },
                            assignments = parsed.assignments.map { it.toEntity() },
                            weeklyGrid = parsed.weeklyGrid.map { it.toEntity() },
                            methodSources = parsed.methodSources.map { it.toEntity() },
                            modelSections = parsed.modelSections.map { it.toEntity() },
                            readme = parsed.readmeEntries.map { it.toEntity() }
                        )
                        parsed.metadata
                    } else {
                        existing.toDomain()
                    }
                }
            }
        }

    override suspend fun reimportCurriculumFromJson(rawJson: String): Result<CurriculumMetadata> =
        withContext(Dispatchers.IO) {
            importMutex.withLock {
                runSuspendCatching {
                    val parsed = parser.parse(rawJson)
                    curriculumDao.replaceCurriculumOnly(
                        metadata = parsed.metadata.toEntity(),
                        lessons = parsed.lessons.map { it.toEntity() },
                        devotionals = parsed.devotionals.map { it.toEntity() },
                        books = parsed.books.map { it.toEntity() },
                        bookIndexes = parsed.bookIndexes.map { it.toEntity() },
                        acquisitions = parsed.acquisitions.map { it.toEntity() },
                        assignments = parsed.assignments.map { it.toEntity() },
                        weeklyGrid = parsed.weeklyGrid.map { it.toEntity() },
                        methodSources = parsed.methodSources.map { it.toEntity() },
                        modelSections = parsed.modelSections.map { it.toEntity() },
                        readme = parsed.readmeEntries.map { it.toEntity() }
                    )
                    parsed.metadata
                }
            }
        }

    override fun observeMetadata(): Flow<CurriculumMetadata?> =
        curriculumDao.observeMetadata().map { it?.toDomain() }

    override fun observeLessonsWithProgress(): Flow<List<LessonWithProgress>> =
        combine(
            curriculumDao.observeLessons(),
            userProgressDao.observeLessonProgress()
        ) { lessons, progressList ->
            val progressMap = progressList.associateBy { it.lessonId }
            lessons.map { entity ->
                val domain = entity.toDomain()
                val progress = progressMap[domain.id]?.toDomain() ?: LessonProgress(
                    lessonId = domain.id,
                    status = domain.defaultStatus,
                    readingStatus = domain.defaultReadingStatus,
                    personalNotes = ""
                )
                LessonWithProgress(lesson = domain, progress = progress)
            }
        }

    override fun observeLessonDetail(lessonId: String): Flow<LessonWithProgress?> =
        combine(
            curriculumDao.observeLessonById(lessonId),
            userProgressDao.observeLessonProgressById(lessonId)
        ) { lessonEntity, progressEntity ->
            val domain = lessonEntity?.toDomain() ?: return@combine null
            val progress = progressEntity?.toDomain() ?: LessonProgress(
                lessonId = domain.id,
                status = domain.defaultStatus,
                readingStatus = domain.defaultReadingStatus,
                personalNotes = ""
            )
            LessonWithProgress(lesson = domain, progress = progress)
        }

    override fun observeDevotionalsWithProgress(): Flow<List<DevotionalWithProgress>> =
        combine(
            curriculumDao.observeDevotionals(),
            userProgressDao.observeDevotionalProgress()
        ) { devotionals, progressList ->
            val progressMap = progressList.associateBy { it.devotionalId }
            devotionals.map { entity ->
                val domain = entity.toDomain()
                val progress = progressMap[domain.id]?.toDomain() ?: DevotionalProgress(devotionalId = domain.id)
                DevotionalWithProgress(devotional = domain, progress = progress)
            }
        }

    override fun observeDevotionalDetail(devotionalId: String): Flow<DevotionalWithProgress?> =
        combine(
            curriculumDao.observeDevotionalById(devotionalId),
            userProgressDao.observeDevotionalProgressById(devotionalId)
        ) { devEntity, progressEntity ->
            val domain = devEntity?.toDomain() ?: return@combine null
            val progress = progressEntity?.toDomain() ?: DevotionalProgress(devotionalId = domain.id)
            DevotionalWithProgress(devotional = domain, progress = progress)
        }

    override fun observeBooks(): Flow<List<TheologicalBook>> =
        curriculumDao.observeBooks().map { list -> list.map { it.toDomain() } }

    override fun observeBookIndexes(): Flow<List<BookIndexUnit>> =
        curriculumDao.observeBookIndexes().map { list -> list.map { it.toDomain() } }

    override fun observeAcquisitions(): Flow<List<BookAcquisition>> =
        curriculumDao.observeAcquisitions().map { list -> list.map { it.toDomain() } }

    override fun observeAssignmentsWithProgress(): Flow<List<AssignmentWithProgress>> =
        combine(
            curriculumDao.observeAssignments(),
            userProgressDao.observeAssignmentProgress()
        ) { assignments, progressList ->
            val progressMap = progressList.associateBy { it.assignmentId }
            assignments.map { entity ->
                val domain = entity.toDomain()
                val progress = progressMap[domain.id]?.toDomain() ?: AssignmentProgress(assignmentId = domain.id)
                AssignmentWithProgress(assignment = domain, progress = progress)
            }
        }

    override fun observeWeeklyGrid(): Flow<List<WeeklyGridEntry>> =
        curriculumDao.observeWeeklyGrid().map { list -> list.map { it.toDomain() } }

    override fun observeMethodSources(): Flow<List<MethodSourceEntry>> =
        curriculumDao.observeMethodSources().map { list -> list.map { it.toDomain() } }

    override fun observeAcademicModels(): Flow<List<AcademicModelSection>> =
        curriculumDao.observeModelSections().map { list -> list.map { it.toDomain() } }

    override fun observeReadmeEntries(): Flow<List<ReadmeEntry>> =
        curriculumDao.observeReadmeEntries().map { list -> list.map { it.toDomain() } }

    override fun observePersonalNotes(): Flow<List<PersonalNote>> =
        userProgressDao.observeNotes().map { list -> list.map { it.toDomain() } }

    override fun observeProgressReport(): Flow<AcademicProgressReport> =
        combine(
            observeLessonsWithProgress(),
            observeDevotionalsWithProgress(),
            observeAssignmentsWithProgress()
        ) { lessons, devotionals, assignments ->
            ProgressCalculator.calculateReport(lessons, devotionals, assignments)
        }

    override fun observePendingSyncCount(): Flow<Int> =
        userProgressDao.observePendingSyncItems().map { it.size }

    override fun observeStudySessions(): Flow<List<StudySessionRecord>> =
        edTechDao.observeStudySessions().map { list -> list.map { it.toDomain() } }

    override fun observeReschedules(): Flow<List<PersonalRescheduleItem>> =
        edTechDao.observeReschedules().map { list -> list.map { it.toDomain() } }

    override fun observeFlashcards(): Flow<List<Flashcard>> =
        edTechDao.observeFlashcards().map { list -> list.map { it.toDomain() } }

    override fun observeQuizQuestions(): Flow<List<QuizQuestion>> =
        edTechDao.observeQuizQuestions().map { list -> list.map { it.toDomain() } }

    override fun observeQuizAttempts(): Flow<List<QuizAttempt>> =
        edTechDao.observeQuizAttempts().map { list -> list.map { it.toDomain() } }

    override fun observeReadingHighlights(entityType: NoteEntityType, entityId: String): Flow<List<ReadingHighlight>> =
        edTechDao.observeHighlightsForEntity(entityType.code, entityId).map { list -> list.map { it.toDomain() } }

    override fun observeBookmarks(): Flow<List<ReadingHighlight>> =
        edTechDao.observeBookmarks().map { list -> list.map { it.toDomain() } }

    override fun observeDevotionalJournal(): Flow<List<DevotionalJournalEntry>> =
        edTechDao.observeDevotionalJournal().map { list -> list.map { it.toDomain() } }

    private suspend fun enqueueOutbox(
        entityType: String,
        entityId: String,
        payloadJson: String,
        updatedAt: Long,
        isDeleted: Boolean = false,
        isPrivateContent: Boolean = false
    ) {
        val key = "$entityType:$entityId"
        val prev = userProgressDao.getSyncQueueItem(key)
        val nextVersion = (prev?.recordVersion ?: 0) + 1
        userProgressDao.upsertSyncQueueItem(
            SyncQueueEntity(
                entityKey = key,
                entityType = entityType,
                entityId = entityId,
                payloadJson = payloadJson,
                updatedAtEpochMillis = updatedAt,
                syncedAtEpochMillis = null,
                recordVersion = nextVersion,
                isDeleted = isDeleted,
                retryCount = 0,
                nextRetryAtEpochMillis = 0L,
                isPrivateContent = isPrivateContent
            )
        )
    }

    override suspend fun saveLessonProgress(progress: LessonProgress) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val stamped = progress.copy(updatedAtEpochMillis = now)
        userProgressDao.upsertLessonProgress(stamped.toEntity())
        val dto = BackupLessonProgressDto(
            lessonId = stamped.lessonId,
            status = stamped.status.code,
            readingStatus = stamped.readingStatus.code,
            personalNotes = stamped.personalNotes,
            studySecondsLogged = stamped.studySecondsLogged,
            updatedAtEpochMillis = now
        )
        enqueueOutbox("lesson", stamped.lessonId, json.encodeToString(dto), now, isPrivateContent = false)
    }

    override suspend fun saveDevotionalProgress(progress: DevotionalProgress) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val stamped = progress.copy(updatedAtEpochMillis = now)
        userProgressDao.upsertDevotionalProgress(stamped.toEntity())
        val dto = BackupDevotionalProgressDto(
            devotionalId = stamped.devotionalId,
            completed = stamped.completed,
            personalRecord = stamped.personalRecord,
            answeredPrayer = stamped.answeredPrayer,
            updatedAtEpochMillis = now
        )
        val containsPrivateText = stamped.personalRecord.isNotBlank() || stamped.answeredPrayer.isNotBlank()
        enqueueOutbox("devotional", stamped.devotionalId, json.encodeToString(dto), now, isPrivateContent = containsPrivateText)
    }

    override suspend fun saveAssignmentProgress(progress: AssignmentProgress) = withContext(Dispatchers.IO) {
        require(GradeValidator.isValid(progress.grade)) {
            "Nota inválida: informe um valor entre 0,0 e 10,0."
        }
        val now = System.currentTimeMillis()
        val stamped = progress.copy(updatedAtEpochMillis = now)
        userProgressDao.upsertAssignmentProgress(stamped.toEntity())
        val dto = BackupAssignmentProgressDto(
            assignmentId = stamped.assignmentId,
            status = stamped.status.code,
            grade = stamped.grade,
            observations = stamped.observations,
            updatedAtEpochMillis = now
        )
        enqueueOutbox("assignment", stamped.assignmentId, json.encodeToString(dto), now, isPrivateContent = false)
    }

    override suspend fun savePersonalNote(
        id: String?,
        title: String,
        content: String,
        entityType: NoteEntityType,
        entityId: String?,
        entityLabel: String?,
        discipline: String,
        tags: List<String>,
        scriptureReference: String,
        bookReference: String,
        isFavorite: Boolean
    ): PersonalNote = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val existing = id?.let { userProgressDao.getNoteById(it) }
        val cleanTags = tags.map { it.trim().removePrefix("#") }.filter { it.isNotBlank() }.distinct()
        val note = PersonalNote(
            id = existing?.id ?: id ?: "note-${UUID.randomUUID()}",
            title = title.trim(),
            content = content.trim(),
            entityType = entityType,
            entityId = entityId,
            entityLabel = entityLabel,
            createdAtEpochMillis = existing?.createdAtEpochMillis ?: now,
            updatedAtEpochMillis = now,
            discipline = discipline.trim(),
            tags = cleanTags,
            scriptureReference = scriptureReference.trim(),
            bookReference = bookReference.trim(),
            isFavorite = isFavorite,
            isDeleted = false
        )
        userProgressDao.upsertNote(note.toEntity())
        val dto = BackupPersonalNoteDto(
            id = note.id,
            title = note.title,
            content = note.content,
            entityType = note.entityType.code,
            entityId = note.entityId,
            entityLabel = note.entityLabel,
            createdAtEpochMillis = note.createdAtEpochMillis,
            updatedAtEpochMillis = note.updatedAtEpochMillis,
            discipline = note.discipline,
            tags = note.tags,
            scriptureReference = note.scriptureReference,
            bookReference = note.bookReference,
            isFavorite = note.isFavorite
        )
        enqueueOutbox("note", note.id, json.encodeToString(dto), now, isPrivateContent = true)
        note
    }

    override suspend fun deletePersonalNote(noteId: String) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        userProgressDao.softDeleteNote(noteId, now)
        enqueueOutbox("note", noteId, "{}", now, isDeleted = true, isPrivateContent = true)
    }

    override suspend fun recordStudySession(session: StudySessionRecord) = withContext(Dispatchers.IO) {
        edTechDao.upsertStudySession(session.toEntity())
        val dto = BackupStudySessionDto(
            id = session.id,
            discipline = session.discipline,
            lessonId = session.lessonId,
            lessonTitle = session.lessonTitle,
            startedAtEpochMillis = session.startedAtEpochMillis,
            durationSeconds = session.durationSeconds,
            pomodoroWorkMinutes = session.pomodoroWorkMinutes,
            pomodoroBreakMinutes = session.pomodoroBreakMinutes,
            completedPomodoros = session.completedPomodoros
        )
        enqueueOutbox("study_session", session.id, json.encodeToString(dto), System.currentTimeMillis(), isPrivateContent = false)
    }

    override suspend fun saveReschedule(item: PersonalRescheduleItem) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val stamped = item.copy(updatedAtEpochMillis = now)
        edTechDao.upsertReschedule(stamped.toEntity())
        val dto = BackupRescheduleDto(
            id = stamped.id,
            lessonId = stamped.lessonId,
            officialDateIso = stamped.officialDate.toString(),
            personalTargetDateIso = stamped.personalTargetDate.toString(),
            reason = stamped.reason,
            isRecoveryPlan = stamped.isRecoveryPlan,
            updatedAtEpochMillis = now
        )
        enqueueOutbox("reschedule", stamped.lessonId, json.encodeToString(dto), now, isPrivateContent = false)
    }

    override suspend fun saveReschedulesBatch(items: List<PersonalRescheduleItem>) = withContext(Dispatchers.IO) {
        database.withTransaction {
            edTechDao.upsertReschedulesBatch(items.map { it.toEntity() })
            items.forEach { item ->
                val dto = BackupRescheduleDto(
                    id = item.id,
                    lessonId = item.lessonId,
                    officialDateIso = item.officialDate.toString(),
                    personalTargetDateIso = item.personalTargetDate.toString(),
                    reason = item.reason,
                    isRecoveryPlan = item.isRecoveryPlan,
                    updatedAtEpochMillis = item.updatedAtEpochMillis
                )
                enqueueOutbox("reschedule", item.lessonId, json.encodeToString(dto), item.updatedAtEpochMillis, isPrivateContent = false)
            }
        }
    }

    override suspend fun removeRescheduleForLesson(lessonId: String) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        edTechDao.deleteRescheduleByLessonId(lessonId)
        enqueueOutbox("reschedule", lessonId, "{}", now, isDeleted = true, isPrivateContent = false)
    }

    override suspend fun saveFlashcard(card: Flashcard) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val stamped = card.copy(updatedAtEpochMillis = now)
        edTechDao.upsertFlashcard(stamped.toEntity())
        val dto = BackupFlashcardDto(
            id = stamped.id,
            discipline = stamped.discipline,
            front = stamped.front,
            back = stamped.back,
            sourceNoteId = stamped.sourceNoteId,
            easeFactor = stamped.easeFactor,
            intervalDays = stamped.intervalDays,
            repetitions = stamped.repetitions,
            nextReviewDateIso = stamped.nextReviewDate.toString(),
            totalReviews = stamped.totalReviews,
            correctReviews = stamped.correctReviews,
            createdAtEpochMillis = stamped.createdAtEpochMillis,
            updatedAtEpochMillis = now
        )
        enqueueOutbox("flashcard", stamped.id, json.encodeToString(dto), now, isPrivateContent = false)
    }

    override suspend fun deleteFlashcard(cardId: String) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        edTechDao.deleteFlashcard(cardId)
        enqueueOutbox("flashcard", cardId, "{}", now, isDeleted = true, isPrivateContent = false)
    }

    override suspend fun saveQuizQuestion(question: QuizQuestion) = withContext(Dispatchers.IO) {
        edTechDao.upsertQuizQuestion(question.toEntity())
    }

    override suspend fun deleteQuizQuestion(questionId: String) = withContext(Dispatchers.IO) {
        edTechDao.deleteQuizQuestion(questionId)
    }

    override suspend fun recordQuizAttempt(attempt: QuizAttempt) = withContext(Dispatchers.IO) {
        edTechDao.upsertQuizAttempt(attempt.toEntity())
    }

    override suspend fun saveReadingHighlight(highlight: ReadingHighlight) = withContext(Dispatchers.IO) {
        edTechDao.upsertHighlight(highlight.toEntity())
    }

    override suspend fun deleteReadingHighlight(highlightId: String) = withContext(Dispatchers.IO) {
        edTechDao.deleteHighlight(highlightId)
    }

    override suspend fun saveDevotionalJournalEntry(entry: DevotionalJournalEntry) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val stamped = entry.copy(updatedAtEpochMillis = now)
        edTechDao.upsertDevotionalJournalEntry(stamped.toEntity())
        val dto = BackupDevotionalJournalDto(
            id = stamped.id,
            devotionalId = stamped.devotionalId,
            dateIso = stamped.date.toString(),
            reflection = stamped.reflection,
            prayerRequest = stamped.prayerRequest,
            answeredPrayer = stamped.answeredPrayer,
            isFavorite = stamped.isFavorite,
            updatedAtEpochMillis = now
        )
        // Diário devocional é sempre privado e exige consentimento explícito para sincronização
        enqueueOutbox("devotional_journal", stamped.id, json.encodeToString(dto), now, isPrivateContent = true)
    }

    override suspend fun deleteDevotionalJournalEntry(entryId: String) = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        edTechDao.deleteDevotionalJournalEntry(entryId)
        enqueueOutbox("devotional_journal", entryId, "{}", now, isDeleted = true, isPrivateContent = true)
    }

    override suspend fun exportBackupJson(appVersion: String): String = withContext(Dispatchers.IO) {
        val metadata = curriculumDao.getMetadata()
        val envelope = UserBackupEnvelope(
            schemaVersion = 2,
            appVersion = appVersion,
            exportedAtEpochMillis = System.currentTimeMillis(),
            sourceWorkbookVersion = metadata?.sourceWorkbookVersion ?: "2027",
            lessons = userProgressDao.getAllLessonProgress().map {
                BackupLessonProgressDto(
                    lessonId = it.lessonId,
                    status = it.statusCode,
                    readingStatus = it.readingStatusCode,
                    personalNotes = it.personalNotes,
                    studySecondsLogged = it.studySecondsLogged,
                    updatedAtEpochMillis = it.updatedAtEpochMillis
                )
            },
            devotionals = userProgressDao.getAllDevotionalProgress().map {
                BackupDevotionalProgressDto(
                    devotionalId = it.devotionalId,
                    completed = it.completed,
                    personalRecord = it.personalRecord,
                    answeredPrayer = it.answeredPrayer,
                    updatedAtEpochMillis = it.updatedAtEpochMillis
                )
            },
            assignments = userProgressDao.getAllAssignmentProgress().map {
                BackupAssignmentProgressDto(
                    assignmentId = it.assignmentId,
                    status = it.statusCode,
                    grade = it.grade,
                    observations = it.observations,
                    updatedAtEpochMillis = it.updatedAtEpochMillis
                )
            },
            notes = userProgressDao.getAllNotes().map { entity ->
                val domain = entity.toDomain()
                BackupPersonalNoteDto(
                    id = domain.id,
                    title = domain.title,
                    content = domain.content,
                    entityType = domain.entityType.code,
                    entityId = domain.entityId,
                    entityLabel = domain.entityLabel,
                    createdAtEpochMillis = domain.createdAtEpochMillis,
                    updatedAtEpochMillis = domain.updatedAtEpochMillis,
                    discipline = domain.discipline,
                    tags = domain.tags,
                    scriptureReference = domain.scriptureReference,
                    bookReference = domain.bookReference,
                    isFavorite = domain.isFavorite
                )
            },
            studySessions = edTechDao.getAllStudySessions().map {
                BackupStudySessionDto(
                    id = it.id,
                    discipline = it.discipline,
                    lessonId = it.lessonId,
                    lessonTitle = it.lessonTitle,
                    startedAtEpochMillis = it.startedAtEpochMillis,
                    durationSeconds = it.durationSeconds,
                    pomodoroWorkMinutes = it.pomodoroWorkMinutes,
                    pomodoroBreakMinutes = it.pomodoroBreakMinutes,
                    completedPomodoros = it.completedPomodoros
                )
            },
            flashcards = edTechDao.getAllFlashcards().map {
                BackupFlashcardDto(
                    id = it.id,
                    discipline = it.discipline,
                    front = it.front,
                    back = it.back,
                    sourceNoteId = it.sourceNoteId,
                    easeFactor = it.easeFactor,
                    intervalDays = it.intervalDays,
                    repetitions = it.repetitions,
                    nextReviewDateIso = it.nextReviewDateIso,
                    totalReviews = it.totalReviews,
                    correctReviews = it.correctReviews,
                    createdAtEpochMillis = it.createdAtEpochMillis,
                    updatedAtEpochMillis = it.updatedAtEpochMillis
                )
            },
            reschedules = edTechDao.getAllReschedules().map {
                BackupRescheduleDto(
                    id = it.id,
                    lessonId = it.lessonId,
                    officialDateIso = it.officialDateIso,
                    personalTargetDateIso = it.personalTargetDateIso,
                    reason = it.reason,
                    isRecoveryPlan = it.isRecoveryPlan,
                    updatedAtEpochMillis = it.updatedAtEpochMillis
                )
            },
            devotionalJournal = edTechDao.getAllDevotionalJournal().map {
                BackupDevotionalJournalDto(
                    id = it.id,
                    devotionalId = it.devotionalId,
                    dateIso = it.dateIso,
                    reflection = it.reflection,
                    prayerRequest = it.prayerRequest,
                    answeredPrayer = it.answeredPrayer,
                    isFavorite = it.isFavorite,
                    updatedAtEpochMillis = it.updatedAtEpochMillis
                )
            }
        )
        json.encodeToString(envelope)
    }

    override suspend fun restoreBackupJson(rawJson: String): Result<BackupRestoreSummary> =
        withContext(Dispatchers.IO) {
            runSuspendCatching {
                val envelope = json.decodeFromString<UserBackupEnvelope>(rawJson)
                // Validação pré-voo completa ANTES de abrir qualquer transação no banco
                val validationErrors = BackupPreflightValidator.validate(envelope)
                require(validationErrors.isEmpty()) {
                    "Backup rejeitado antes da restauração (dados preservados): ${validationErrors.first()}"
                }

                val lessonEntities = envelope.lessons.map {
                    LessonProgressEntity(
                        lessonId = it.lessonId,
                        statusCode = LessonStatus.fromCode(it.status).code,
                        readingStatusCode = ReadingStatus.fromCode(it.readingStatus).code,
                        personalNotes = it.personalNotes,
                        studySecondsLogged = it.studySecondsLogged.coerceAtLeast(0L),
                        updatedAtEpochMillis = it.updatedAtEpochMillis
                    )
                }
                val devotionalEntities = envelope.devotionals.map {
                    DevotionalProgressEntity(
                        devotionalId = it.devotionalId,
                        completed = it.completed,
                        personalRecord = it.personalRecord,
                        answeredPrayer = it.answeredPrayer,
                        updatedAtEpochMillis = it.updatedAtEpochMillis
                    )
                }
                val assignmentEntities = envelope.assignments.map {
                    AssignmentProgressEntity(
                        assignmentId = it.assignmentId,
                        statusCode = AssignmentStatus.fromCode(it.status).code,
                        grade = it.grade,
                        observations = it.observations,
                        updatedAtEpochMillis = it.updatedAtEpochMillis
                    )
                }
                val noteEntities = envelope.notes.map {
                    PersonalNoteEntity(
                        id = it.id,
                        title = it.title,
                        content = it.content,
                        entityType = NoteEntityType.fromCode(it.entityType).code,
                        entityId = it.entityId,
                        entityLabel = it.entityLabel,
                        createdAtEpochMillis = it.createdAtEpochMillis,
                        updatedAtEpochMillis = it.updatedAtEpochMillis,
                        discipline = it.discipline,
                        tagsJson = json.encodeToString(it.tags),
                        scriptureReference = it.scriptureReference,
                        bookReference = it.bookReference,
                        isFavorite = it.isFavorite,
                        isDeleted = false
                    )
                }
                val sessionEntities = envelope.studySessions.map {
                    StudySessionEntity(
                        id = it.id,
                        discipline = it.discipline,
                        lessonId = it.lessonId,
                        lessonTitle = it.lessonTitle,
                        startedAtEpochMillis = it.startedAtEpochMillis,
                        durationSeconds = it.durationSeconds.coerceAtLeast(0L),
                        pomodoroWorkMinutes = it.pomodoroWorkMinutes.coerceIn(5, 120),
                        pomodoroBreakMinutes = it.pomodoroBreakMinutes.coerceIn(1, 60),
                        completedPomodoros = it.completedPomodoros.coerceAtLeast(0)
                    )
                }
                val flashcardEntities = envelope.flashcards.map {
                    FlashcardEntity(
                        id = it.id,
                        discipline = it.discipline,
                        front = it.front,
                        back = it.back,
                        sourceNoteId = it.sourceNoteId,
                        easeFactor = it.easeFactor.coerceAtLeast(1.3),
                        intervalDays = it.intervalDays.coerceAtLeast(0),
                        repetitions = it.repetitions.coerceAtLeast(0),
                        nextReviewDateIso = it.nextReviewDateIso,
                        lastDifficulty = null,
                        totalReviews = it.totalReviews.coerceAtLeast(0),
                        correctReviews = it.correctReviews.coerceAtLeast(0),
                        createdAtEpochMillis = it.createdAtEpochMillis,
                        updatedAtEpochMillis = it.updatedAtEpochMillis
                    )
                }
                val rescheduleEntities = envelope.reschedules.map {
                    PersonalRescheduleEntity(
                        id = it.id,
                        lessonId = it.lessonId,
                        officialDateIso = it.officialDateIso,
                        personalTargetDateIso = it.personalTargetDateIso,
                        reason = it.reason,
                        isRecoveryPlan = it.isRecoveryPlan,
                        updatedAtEpochMillis = it.updatedAtEpochMillis
                    )
                }
                val journalEntities = envelope.devotionalJournal.map {
                    DevotionalJournalEntity(
                        id = it.id,
                        devotionalId = it.devotionalId,
                        dateIso = it.dateIso,
                        reflection = it.reflection,
                        prayerRequest = it.prayerRequest,
                        answeredPrayer = it.answeredPrayer,
                        isFavorite = it.isFavorite,
                        updatedAtEpochMillis = it.updatedAtEpochMillis
                    )
                }

                // Restauração 100% atômica: qualquer erro desfaz integralmente a transação
                database.withTransaction {
                    userProgressDao.restoreBackup(
                        lessons = lessonEntities,
                        devotionals = devotionalEntities,
                        assignments = assignmentEntities,
                        notes = noteEntities
                    )
                    if (sessionEntities.isNotEmpty()) edTechDao.upsertStudySessionsBatch(sessionEntities)
                    if (flashcardEntities.isNotEmpty()) edTechDao.upsertFlashcardsBatch(flashcardEntities)
                    if (rescheduleEntities.isNotEmpty()) edTechDao.upsertReschedulesBatch(rescheduleEntities)
                    if (journalEntities.isNotEmpty()) edTechDao.upsertDevotionalJournalBatch(journalEntities)
                }

                BackupRestoreSummary(
                    lessonsRestored = lessonEntities.size,
                    devotionalsRestored = devotionalEntities.size,
                    assignmentsRestored = assignmentEntities.size,
                    notesRestored = noteEntities.size,
                    studySessionsRestored = sessionEntities.size,
                    flashcardsRestored = flashcardEntities.size,
                    reschedulesRestored = rescheduleEntities.size,
                    devotionalJournalRestored = journalEntities.size
                )
            }
        }
}
