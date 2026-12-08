package br.com.planoteologico2027.core.model

import kotlinx.serialization.Serializable
import java.time.LocalDate

enum class LessonType(val label: String) {
    AULA("Aula"),
    REVISAO("Revisão");

    companion object {
        fun fromRaw(raw: String?): LessonType = when (raw?.trim()?.lowercase()) {
            "revisão", "revisao" -> REVISAO
            else -> AULA
        }
    }
}

enum class LessonStatus(val code: String, val label: String) {
    NAO_REALIZADA("Não", "Não realizada"),
    PARCIAL("Parcial", "Parcial"),
    CONCLUIDA("Sim", "Concluída");

    companion object {
        fun fromCode(code: String?): LessonStatus = when (code?.trim()?.lowercase()) {
            "sim", "concluída", "concluida" -> CONCLUIDA
            "parcial" -> PARCIAL
            else -> NAO_REALIZADA
        }
    }
}

enum class ReadingStatus(val code: String, val label: String) {
    NAO_INICIADO("Não iniciado", "Não iniciado"),
    EM_ANDAMENTO("Em andamento", "Em andamento"),
    CONCLUIDO("Concluído", "Concluído");

    companion object {
        fun fromCode(code: String?): ReadingStatus = when (code?.trim()?.lowercase()) {
            "concluído", "concluido" -> CONCLUIDO
            "em andamento" -> EM_ANDAMENTO
            else -> NAO_INICIADO
        }
    }
}

enum class AssignmentStatus(val code: String, val label: String) {
    PENDENTE("Não", "Pendente"),
    PARCIAL("Parcial", "Parcial"),
    ENTREGUE("Sim", "Entregue");

    companion object {
        fun fromCode(code: String?): AssignmentStatus = when (code?.trim()?.lowercase()) {
            "sim", "entregue" -> ENTREGUE
            "parcial" -> PARCIAL
            else -> PENDENTE
        }
    }
}

enum class IndexVerificationCategory(val label: String) {
    CONFIRMADO("Índice confirmado"),
    MAPA_TEMATICO("Mapa temático"),
    SEM_SUMARIO_PUBLICO("Sem sumário público confirmado");

    companion object {
        fun classify(rawStatus: String): IndexVerificationCategory {
            val normalized = rawStatus.lowercase()
            return when {
                "não confirmado" in normalized || "nao confirmado" in normalized -> SEM_SUMARIO_PUBLICO
                "temático" in normalized || "tematico" in normalized -> MAPA_TEMATICO
                else -> CONFIRMADO
            }
        }
    }
}

enum class NoteEntityType(val code: String, val label: String) {
    LESSON("lesson", "Aula"),
    DEVOTIONAL("devotional", "Devocional"),
    ASSIGNMENT("assignment", "Avaliação"),
    GENERAL("general", "Geral");

    companion object {
        fun fromCode(code: String?): NoteEntityType = entries.firstOrNull { it.code == code } ?: GENERAL
    }
}

enum class ThemeMode(val label: String) {
    SYSTEM("Seguir sistema"),
    LIGHT("Claro"),
    DARK("Escuro")
}

enum class AcademicYearPhase {
    BEFORE_2027,
    IN_2027,
    AFTER_2027
}

data class CurriculumMetadata(
    val sourceFile: String,
    val sourceWorkbookVersion: String,
    val dataPolicy: String,
    val curriculumSchemaVersion: Int,
    val importedAtEpochMillis: Long
)

data class Lesson(
    val id: String,
    val sequenceNumber: Int,
    val date: LocalDate,
    val weekdayLabel: String,
    val trimester: String,
    val schedule: String,
    val discipline: String,
    val type: LessonType,
    val lessonNumber: Int?,
    val topic: String,
    val baseScripture: String,
    val guidingQuestion: String,
    val preparatoryReading: String,
    val activity: String,
    val script90Min: String,
    val learningEvidence: String,
    val prescribedReading: String,
    val trainingExercise: String,
    val indexSourceAndNotes: String,
    val defaultStatus: LessonStatus,
    val defaultReadingStatus: ReadingStatus,
    val defaultNotes: String?
)

data class LessonProgress(
    val lessonId: String,
    val status: LessonStatus = LessonStatus.NAO_REALIZADA,
    val readingStatus: ReadingStatus = ReadingStatus.NAO_INICIADO,
    val personalNotes: String = "",
    val studySecondsLogged: Long = 0L,
    val updatedAtEpochMillis: Long = 0L
)

data class LessonWithProgress(
    val lesson: Lesson,
    val progress: LessonProgress
)

data class Devotional(
    val id: String,
    val dayOfYear: Int,
    val date: LocalDate,
    val weekdayLabel: String,
    val monthlyThemeBlock: String,
    val annualBibleReading: String,
    val devotionalReading: String,
    val meditationAndPrayerGuide: String
)

data class DevotionalProgress(
    val devotionalId: String,
    val completed: Boolean = false,
    val personalRecord: String = "",
    val answeredPrayer: String = "",
    val updatedAtEpochMillis: Long = 0L
)

data class DevotionalWithProgress(
    val devotional: Devotional,
    val progress: DevotionalProgress
)

data class TheologicalBook(
    val id: String,
    val discipline: String,
    val readingOrder: Int,
    val title: String,
    val authors: String,
    val ownershipLocation: String,
    val planUsage: String,
    val studyLevel: String,
    val curriculumRole: String,
    val publisher: String,
    val confirmationSource: String
)

data class BookIndexUnit(
    val id: String,
    val discipline: String,
    val bookAndAuthor: String,
    val unit: String,
    val contentTitle: String,
    val initialPage: String?,
    val rawStatus: String,
    val verificationCategory: IndexVerificationCategory,
    val editionObservation: String,
    val publicSource: String?
)

data class BookAcquisition(
    val id: String,
    val priority: String,
    val title: String,
    val authors: String,
    val publisher: String,
    val minObservedPriceBrl: Double?,
    val maxCatalogPriceBrl: Double?,
    val observedRangeText: String,
    val whenToUse: String,
    val academicPurpose: String,
    val consultedRetailers: String,
    val historicalVerificationNote: String
)

data class Assignment(
    val id: String,
    val sequenceNumber: Int,
    val date: LocalDate,
    val discipline: String,
    val description: String,
    val criteria: String,
    val associatedModel: String
)

data class AssignmentProgress(
    val assignmentId: String,
    val status: AssignmentStatus = AssignmentStatus.PENDENTE,
    val grade: Double? = null,
    val observations: String = "",
    val updatedAtEpochMillis: Long = 0L
)

data class AssignmentWithProgress(
    val assignment: Assignment,
    val progress: AssignmentProgress
)

data class WeeklyGridEntry(
    val id: String,
    val dayOfWeek: String,
    val schedule: String,
    val discipline: String,
    val period: String,
    val annualLessonsCount: Int,
    val annualHours: Double
)

data class MethodSourceEntry(
    val id: String,
    val block: String,
    val principleOrSequence: String,
    val applicationInPlan: String,
    val sourceUrl: String
)

data class AcademicModelItem(
    val label: String,
    val description: String?,
    val weight: String? = null
)

data class AcademicModelSection(
    val id: String,
    val title: String,
    val items: List<AcademicModelItem>
)

data class ReadmeEntry(
    val id: String,
    val topic: String,
    val content: String
)

data class PersonalNote(
    val id: String,
    val title: String,
    val content: String,
    val entityType: NoteEntityType,
    val entityId: String?,
    val entityLabel: String?,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val discipline: String = "",
    val tags: List<String> = emptyList(),
    val scriptureReference: String = "",
    val bookReference: String = "",
    val isFavorite: Boolean = false,
    val isDeleted: Boolean = false
)

data class DisciplineProgressSummary(
    val discipline: String,
    val totalEncounters: Int,
    val completedEncounters: Int,
    val partialEncounters: Int,
    val completedReadings: Int
) {
    val completionFraction: Float
        get() = if (totalEncounters == 0) 0f else completedEncounters.toFloat() / totalEncounters.toFloat()

    val completionPercent: Int
        get() = (completionFraction * 100f).toInt()
}

data class MonthlyProgressSummary(
    val month: Int,
    val monthShortLabel: String,
    val totalEncounters: Int,
    val completedEncounters: Int,
    val totalDevotionals: Int,
    val completedDevotionals: Int
) {
    val encounterCompletionFraction: Float
        get() = if (totalEncounters == 0) 0f else completedEncounters.toFloat() / totalEncounters.toFloat()
}

data class AcademicProgressReport(
    val totalEncounters: Int,
    val completedEncounters: Int,
    val partialEncounters: Int,
    val totalRegularLessons: Int,
    val completedRegularLessons: Int,
    val totalReviews: Int,
    val completedReviews: Int,
    val completedReadings: Int,
    val totalDevotionals: Int,
    val completedDevotionals: Int,
    val totalAssignments: Int,
    val deliveredAssignments: Int,
    val pendingAssignments: Int,
    val averageGrade: Double?,
    val gradedAssignmentsCount: Int,
    val overallAnnualFraction: Float,
    val disciplineSummaries: List<DisciplineProgressSummary>,
    val monthlySummaries: List<MonthlyProgressSummary>
)

data class UserPreferences(
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val readingFontScale: Float = 1.0f,
    val readingPreferences: ReadingPreferences = ReadingPreferences(),
    val onboardingProfile: StudentOnboardingProfile = StudentOnboardingProfile(),
    val syncPrivacy: SyncPrivacyPreferences = SyncPrivacyPreferences(),
    val devotionalReminderEnabled: Boolean = false,
    val devotionalReminderHour: Int = 7,
    val devotionalReminderMinute: Int = 0,
    val studyReminderEnabled: Boolean = false,
    val studyReminderHour: Int = 19,
    val studyReminderMinute: Int = 15,
    val assignmentReminderEnabled: Boolean = false,
    val overdueReminderEnabled: Boolean = false,
    val supabaseUrl: String = "",
    val supabaseAnonKey: String = ""
)

@Serializable
data class BackupLessonProgressDto(
    val lessonId: String,
    val status: String,
    val readingStatus: String,
    val personalNotes: String,
    val studySecondsLogged: Long = 0L,
    val updatedAtEpochMillis: Long
)

@Serializable
data class BackupDevotionalProgressDto(
    val devotionalId: String,
    val completed: Boolean,
    val personalRecord: String,
    val answeredPrayer: String,
    val updatedAtEpochMillis: Long
)

@Serializable
data class BackupAssignmentProgressDto(
    val assignmentId: String,
    val status: String,
    val grade: Double? = null,
    val observations: String,
    val updatedAtEpochMillis: Long
)

@Serializable
data class BackupPersonalNoteDto(
    val id: String,
    val title: String,
    val content: String,
    val entityType: String,
    val entityId: String? = null,
    val entityLabel: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val discipline: String = "",
    val tags: List<String> = emptyList(),
    val scriptureReference: String = "",
    val bookReference: String = "",
    val isFavorite: Boolean = false
)

@Serializable
data class UserBackupEnvelope(
    val schemaVersion: Int = 2,
    val appVersion: String,
    val exportedAtEpochMillis: Long,
    val sourceWorkbookVersion: String,
    val lessons: List<BackupLessonProgressDto>,
    val devotionals: List<BackupDevotionalProgressDto>,
    val assignments: List<BackupAssignmentProgressDto>,
    val notes: List<BackupPersonalNoteDto>,
    val studySessions: List<BackupStudySessionDto> = emptyList(),
    val flashcards: List<BackupFlashcardDto> = emptyList(),
    val reschedules: List<BackupRescheduleDto> = emptyList(),
    val devotionalJournal: List<BackupDevotionalJournalDto> = emptyList()
)

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Empty(val message: String) : UiState<Nothing>
    data class Error(val message: String, val cause: Throwable? = null) : UiState<Nothing>
}

sealed interface CloudSyncState {
    data object NotConfigured : CloudSyncState
    data object LocalOnly : CloudSyncState
    data class Ready(val userEmail: String, val pendingCount: Int) : CloudSyncState
    data object Syncing : CloudSyncState
    data class Partial(
        val userEmail: String,
        val pulled: Int,
        val pushed: Int,
        val pendingCount: Int,
        val failedCount: Int,
        val message: String
    ) : CloudSyncState
    data class Synced(val userEmail: String, val pulled: Int, val pushed: Int, val syncedAtEpochMillis: Long) : CloudSyncState
    data class Error(val message: String) : CloudSyncState
}
