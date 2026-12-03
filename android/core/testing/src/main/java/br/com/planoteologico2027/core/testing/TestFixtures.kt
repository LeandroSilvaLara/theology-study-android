package br.com.planoteologico2027.core.testing

import br.com.planoteologico2027.core.common.BackupPreflightValidator
import br.com.planoteologico2027.core.common.GradeValidator
import br.com.planoteologico2027.core.common.ParsedCurriculum
import br.com.planoteologico2027.core.common.ProgressCalculator
import br.com.planoteologico2027.core.database.repository.BackupRestoreSummary
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.model.AcademicModelSection
import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.BackupAssignmentProgressDto
import br.com.planoteologico2027.core.model.BackupDevotionalProgressDto
import br.com.planoteologico2027.core.model.BackupLessonProgressDto
import br.com.planoteologico2027.core.model.BackupPersonalNoteDto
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
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.test.TestDispatcher
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.rules.TestWatcher
import org.junit.runner.Description
import java.util.UUID

@OptIn(ExperimentalCoroutinesApi::class)
class MainDispatcherRule(
    val testDispatcher: TestDispatcher = UnconfinedTestDispatcher()
) : TestWatcher() {
    override fun starting(description: Description) {
        Dispatchers.setMain(testDispatcher)
    }

    override fun finished(description: Description) {
        Dispatchers.resetMain()
    }
}

class FakePlanoRepository(initial: ParsedCurriculum? = null) : PlanoRepository {
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }
    private val curriculum = MutableStateFlow(initial)
    private val lessonProgressMap = MutableStateFlow<Map<String, LessonProgress>>(emptyMap())
    private val devotionalProgressMap = MutableStateFlow<Map<String, DevotionalProgress>>(emptyMap())
    private val assignmentProgressMap = MutableStateFlow<Map<String, AssignmentProgress>>(emptyMap())
    private val notesList = MutableStateFlow<List<PersonalNote>>(emptyList())
    private val studySessions = MutableStateFlow<List<StudySessionRecord>>(emptyList())
    private val reschedules = MutableStateFlow<List<PersonalRescheduleItem>>(emptyList())
    private val flashcards = MutableStateFlow<List<Flashcard>>(emptyList())
    private val quizQuestions = MutableStateFlow<List<QuizQuestion>>(emptyList())
    private val quizAttempts = MutableStateFlow<List<QuizAttempt>>(emptyList())
    private val highlights = MutableStateFlow<List<ReadingHighlight>>(emptyList())
    private val devotionalJournal = MutableStateFlow<List<DevotionalJournalEntry>>(emptyList())

    override suspend fun ensureCurriculumImported(): Result<CurriculumMetadata> =
        curriculum.value?.let { Result.success(it.metadata) }
            ?: Result.failure(IllegalStateException("Currículo não carregado no FakePlanoRepository."))

    override suspend fun reimportCurriculumFromJson(rawJson: String): Result<CurriculumMetadata> {
        return runCatching {
            val parsed = br.com.planoteologico2027.core.common.CurriculumJsonParser().parse(rawJson)
            curriculum.value = parsed
            parsed.metadata
        }
    }

    override fun observeMetadata(): Flow<CurriculumMetadata?> = curriculum.map { it?.metadata }

    override fun observeLessonsWithProgress(): Flow<List<LessonWithProgress>> =
        combine(curriculum, lessonProgressMap) { data, map ->
            data?.lessons.orEmpty().map { lesson ->
                LessonWithProgress(
                    lesson = lesson,
                    progress = map[lesson.id] ?: LessonProgress(lessonId = lesson.id)
                )
            }
        }

    override fun observeLessonDetail(lessonId: String): Flow<LessonWithProgress?> =
        observeLessonsWithProgress().map { list -> list.firstOrNull { it.lesson.id == lessonId } }

    override fun observeDevotionalsWithProgress(): Flow<List<DevotionalWithProgress>> =
        combine(curriculum, devotionalProgressMap) { data, map ->
            data?.devotionals.orEmpty().map { dev ->
                DevotionalWithProgress(
                    devotional = dev,
                    progress = map[dev.id] ?: DevotionalProgress(devotionalId = dev.id)
                )
            }
        }

    override fun observeDevotionalDetail(devotionalId: String): Flow<DevotionalWithProgress?> =
        observeDevotionalsWithProgress().map { list -> list.firstOrNull { it.devotional.id == devotionalId } }

    override fun observeBooks(): Flow<List<TheologicalBook>> = curriculum.map { it?.books.orEmpty() }
    override fun observeBookIndexes(): Flow<List<BookIndexUnit>> = curriculum.map { it?.bookIndexes.orEmpty() }
    override fun observeAcquisitions(): Flow<List<BookAcquisition>> = curriculum.map { it?.acquisitions.orEmpty() }

    override fun observeAssignmentsWithProgress(): Flow<List<AssignmentWithProgress>> =
        combine(curriculum, assignmentProgressMap) { data, map ->
            data?.assignments.orEmpty().map { assignment ->
                AssignmentWithProgress(
                    assignment = assignment,
                    progress = map[assignment.id] ?: AssignmentProgress(assignmentId = assignment.id)
                )
            }
        }

    override fun observeWeeklyGrid(): Flow<List<WeeklyGridEntry>> = curriculum.map { it?.weeklyGrid.orEmpty() }
    override fun observeMethodSources(): Flow<List<MethodSourceEntry>> = curriculum.map { it?.methodSources.orEmpty() }
    override fun observeAcademicModels(): Flow<List<AcademicModelSection>> = curriculum.map { it?.modelSections.orEmpty() }
    override fun observeReadmeEntries(): Flow<List<ReadmeEntry>> = curriculum.map { it?.readmeEntries.orEmpty() }
    override fun observePersonalNotes(): Flow<List<PersonalNote>> = notesList

    override fun observeProgressReport(): Flow<AcademicProgressReport> =
        combine(
            observeLessonsWithProgress(),
            observeDevotionalsWithProgress(),
            observeAssignmentsWithProgress()
        ) { lessons, devotionals, assignments ->
            ProgressCalculator.calculateReport(lessons, devotionals, assignments)
        }

    override fun observePendingSyncCount(): Flow<Int> = MutableStateFlow(0)
    override fun observeStudySessions(): Flow<List<StudySessionRecord>> = studySessions
    override fun observeReschedules(): Flow<List<PersonalRescheduleItem>> = reschedules
    override fun observeFlashcards(): Flow<List<Flashcard>> = flashcards
    override fun observeQuizQuestions(): Flow<List<QuizQuestion>> = quizQuestions
    override fun observeQuizAttempts(): Flow<List<QuizAttempt>> = quizAttempts
    override fun observeReadingHighlights(entityType: NoteEntityType, entityId: String): Flow<List<ReadingHighlight>> =
        highlights.map { list -> list.filter { it.entityType == entityType && it.entityId == entityId } }
    override fun observeBookmarks(): Flow<List<ReadingHighlight>> =
        highlights.map { list -> list.filter { it.isBookmark } }
    override fun observeDevotionalJournal(): Flow<List<DevotionalJournalEntry>> = devotionalJournal

    override suspend fun saveLessonProgress(progress: LessonProgress) {
        lessonProgressMap.value = lessonProgressMap.value + (progress.lessonId to progress)
    }

    override suspend fun saveDevotionalProgress(progress: DevotionalProgress) {
        devotionalProgressMap.value = devotionalProgressMap.value + (progress.devotionalId to progress)
    }

    override suspend fun saveAssignmentProgress(progress: AssignmentProgress) {
        require(GradeValidator.isValid(progress.grade))
        assignmentProgressMap.value = assignmentProgressMap.value + (progress.assignmentId to progress)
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
    ): PersonalNote {
        val now = System.currentTimeMillis()
        val note = PersonalNote(
            id = id ?: "note-${UUID.randomUUID()}",
            title = title,
            content = content,
            entityType = entityType,
            entityId = entityId,
            entityLabel = entityLabel,
            createdAtEpochMillis = now,
            updatedAtEpochMillis = now,
            discipline = discipline,
            tags = tags,
            scriptureReference = scriptureReference,
            bookReference = bookReference,
            isFavorite = isFavorite
        )
        notesList.value = notesList.value.filterNot { it.id == note.id } + note
        return note
    }

    override suspend fun deletePersonalNote(noteId: String) {
        notesList.value = notesList.value.filterNot { it.id == noteId }
    }

    override suspend fun recordStudySession(session: StudySessionRecord) {
        studySessions.value = listOf(session) + studySessions.value.filterNot { it.id == session.id }
    }

    override suspend fun saveReschedule(item: PersonalRescheduleItem) {
        reschedules.value = reschedules.value.filterNot { it.lessonId == item.lessonId } + item
    }

    override suspend fun saveReschedulesBatch(items: List<PersonalRescheduleItem>) {
        val ids = items.map { it.lessonId }.toSet()
        reschedules.value = reschedules.value.filterNot { it.lessonId in ids } + items
    }

    override suspend fun removeRescheduleForLesson(lessonId: String) {
        reschedules.value = reschedules.value.filterNot { it.lessonId == lessonId }
    }

    override suspend fun saveFlashcard(card: Flashcard) {
        flashcards.value = flashcards.value.filterNot { it.id == card.id } + card
    }

    override suspend fun deleteFlashcard(cardId: String) {
        flashcards.value = flashcards.value.filterNot { it.id == cardId }
    }

    override suspend fun saveQuizQuestion(question: QuizQuestion) {
        quizQuestions.value = quizQuestions.value.filterNot { it.id == question.id } + question
    }

    override suspend fun deleteQuizQuestion(questionId: String) {
        quizQuestions.value = quizQuestions.value.filterNot { it.id == questionId }
    }

    override suspend fun recordQuizAttempt(attempt: QuizAttempt) {
        quizAttempts.value = listOf(attempt) + quizAttempts.value
    }

    override suspend fun saveReadingHighlight(highlight: ReadingHighlight) {
        highlights.value = highlights.value.filterNot { it.id == highlight.id } + highlight
    }

    override suspend fun deleteReadingHighlight(highlightId: String) {
        highlights.value = highlights.value.filterNot { it.id == highlightId }
    }

    override suspend fun saveDevotionalJournalEntry(entry: DevotionalJournalEntry) {
        devotionalJournal.value = devotionalJournal.value.filterNot { it.id == entry.id } + entry
    }

    override suspend fun deleteDevotionalJournalEntry(entryId: String) {
        devotionalJournal.value = devotionalJournal.value.filterNot { it.id == entryId }
    }

    override suspend fun exportBackupJson(appVersion: String): String {
        val envelope = UserBackupEnvelope(
            schemaVersion = 2,
            appVersion = appVersion,
            exportedAtEpochMillis = System.currentTimeMillis(),
            sourceWorkbookVersion = curriculum.value?.metadata?.sourceWorkbookVersion ?: "2027",
            lessons = lessonProgressMap.value.values.map {
                BackupLessonProgressDto(it.lessonId, it.status.code, it.readingStatus.code, it.personalNotes, it.studySecondsLogged, it.updatedAtEpochMillis)
            },
            devotionals = devotionalProgressMap.value.values.map {
                BackupDevotionalProgressDto(it.devotionalId, it.completed, it.personalRecord, it.answeredPrayer, it.updatedAtEpochMillis)
            },
            assignments = assignmentProgressMap.value.values.map {
                BackupAssignmentProgressDto(it.assignmentId, it.status.code, it.grade, it.observations, it.updatedAtEpochMillis)
            },
            notes = notesList.value.map {
                BackupPersonalNoteDto(it.id, it.title, it.content, it.entityType.code, it.entityId, it.entityLabel, it.createdAtEpochMillis, it.updatedAtEpochMillis, it.discipline, it.tags, it.scriptureReference, it.bookReference, it.isFavorite)
            }
        )
        return json.encodeToString(envelope)
    }

    override suspend fun restoreBackupJson(rawJson: String): Result<BackupRestoreSummary> = runCatching {
        val env = json.decodeFromString<UserBackupEnvelope>(rawJson)
        val errors = BackupPreflightValidator.validate(env)
        require(errors.isEmpty()) { errors.first() }
        lessonProgressMap.value = env.lessons.associate {
            it.lessonId to LessonProgress(it.lessonId, LessonStatus.fromCode(it.status), ReadingStatus.fromCode(it.readingStatus), it.personalNotes, it.studySecondsLogged, it.updatedAtEpochMillis)
        }
        devotionalProgressMap.value = env.devotionals.associate {
            it.devotionalId to DevotionalProgress(it.devotionalId, it.completed, it.personalRecord, it.answeredPrayer, it.updatedAtEpochMillis)
        }
        assignmentProgressMap.value = env.assignments.associate {
            it.assignmentId to AssignmentProgress(it.assignmentId, AssignmentStatus.fromCode(it.status), it.grade, it.observations, it.updatedAtEpochMillis)
        }
        notesList.value = env.notes.map {
            PersonalNote(it.id, it.title, it.content, NoteEntityType.fromCode(it.entityType), it.entityId, it.entityLabel, it.createdAtEpochMillis, it.updatedAtEpochMillis, it.discipline, it.tags, it.scriptureReference, it.bookReference, it.isFavorite)
        }
        BackupRestoreSummary(env.lessons.size, env.devotionals.size, env.assignments.size, env.notes.size)
    }
}
