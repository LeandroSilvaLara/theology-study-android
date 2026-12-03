package br.com.planoteologico2027.core.database.entity

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

// ==================== CURRICULUM TABLES (READ-ONLY) ====================

@Entity(tableName = "curriculum_metadata")
data class CurriculumMetadataEntity(
    @PrimaryKey val id: Int = 1,
    val sourceFile: String,
    val sourceWorkbookVersion: String,
    val dataPolicy: String,
    val curriculumSchemaVersion: Int,
    val importedAtEpochMillis: Long
)

@Entity(
    tableName = "curriculum_lessons",
    indices = [
        Index(value = ["dateIso"]),
        Index(value = ["discipline"]),
        Index(value = ["trimester"])
    ]
)
data class LessonEntity(
    @PrimaryKey val id: String,
    val sequenceNumber: Int,
    val dateIso: String,
    val weekdayLabel: String,
    val trimester: String,
    val schedule: String,
    val discipline: String,
    val type: String,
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
    val defaultStatus: String,
    val defaultReadingStatus: String,
    val defaultNotes: String?
)

@Entity(
    tableName = "curriculum_devotionals",
    indices = [Index(value = ["dateIso"])]
)
data class DevotionalEntity(
    @PrimaryKey val id: String,
    val dayOfYear: Int,
    val dateIso: String,
    val weekdayLabel: String,
    val monthlyThemeBlock: String,
    val annualBibleReading: String,
    val devotionalReading: String,
    val meditationAndPrayerGuide: String
)

@Entity(
    tableName = "curriculum_books",
    indices = [Index(value = ["discipline"])]
)
data class TheologicalBookEntity(
    @PrimaryKey val id: String,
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

@Entity(
    tableName = "curriculum_book_indexes",
    indices = [Index(value = ["discipline"]), Index(value = ["bookAndAuthor"])]
)
data class BookIndexUnitEntity(
    @PrimaryKey val id: String,
    val discipline: String,
    val bookAndAuthor: String,
    val unit: String,
    val contentTitle: String,
    val initialPage: String?,
    val rawStatus: String,
    val verificationCategory: String,
    val editionObservation: String,
    val publicSource: String?
)

@Entity(tableName = "curriculum_acquisitions")
data class BookAcquisitionEntity(
    @PrimaryKey val id: String,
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

@Entity(
    tableName = "curriculum_assignments",
    indices = [Index(value = ["dateIso"]), Index(value = ["discipline"])]
)
data class AssignmentEntity(
    @PrimaryKey val id: String,
    val sequenceNumber: Int,
    val dateIso: String,
    val discipline: String,
    val description: String,
    val criteria: String,
    val associatedModel: String
)

@Entity(tableName = "curriculum_weekly_grid")
data class WeeklyGridEntity(
    @PrimaryKey val id: String,
    val dayOfWeek: String,
    val schedule: String,
    val discipline: String,
    val period: String,
    val annualLessonsCount: Int,
    val annualHours: Double
)

@Entity(tableName = "curriculum_method_sources")
data class MethodSourceEntity(
    @PrimaryKey val id: String,
    val block: String,
    val principleOrSequence: String,
    val applicationInPlan: String,
    val sourceUrl: String
)

@Entity(tableName = "curriculum_models")
data class AcademicModelSectionEntity(
    @PrimaryKey val id: String,
    val title: String,
    val itemsJson: String
)

@Entity(tableName = "curriculum_readme")
data class ReadmeEntity(
    @PrimaryKey val id: String,
    val topic: String,
    val content: String
)

// ==================== PERSONAL EDITABLE TABLES ====================
// Separadas fisicamente das tabelas curriculares para que atualizações
// do currículo jamais apaguem progresso, notas ou anotações do estudante.

@Entity(tableName = "lesson_progress")
data class LessonProgressEntity(
    @PrimaryKey val lessonId: String,
    val statusCode: String,
    val readingStatusCode: String,
    val personalNotes: String,
    val studySecondsLogged: Long,
    val updatedAtEpochMillis: Long
)

@Entity(tableName = "devotional_progress")
data class DevotionalProgressEntity(
    @PrimaryKey val devotionalId: String,
    val completed: Boolean,
    val personalRecord: String,
    val answeredPrayer: String,
    val updatedAtEpochMillis: Long
)

@Entity(tableName = "assignment_progress")
data class AssignmentProgressEntity(
    @PrimaryKey val assignmentId: String,
    val statusCode: String,
    val grade: Double?,
    val observations: String,
    val updatedAtEpochMillis: Long
)

@Entity(
    tableName = "personal_notes",
    indices = [Index(value = ["entityType", "entityId"])]
)
data class PersonalNoteEntity(
    @PrimaryKey val id: String,
    val title: String,
    val content: String,
    val entityType: String,
    val entityId: String?,
    val entityLabel: String?,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val discipline: String = "",
    val tagsJson: String = "[]",
    val scriptureReference: String = "",
    val bookReference: String = "",
    val isFavorite: Boolean = false,
    val isDeleted: Boolean = false
)

/**
 * Fila Outbox de registros pendentes de sincronização compatível com o contrato
 * `public.user_progress (user_id, entity_type, entity_id, payload, version, deleted_at, updated_at)`.
 */
@Entity(tableName = "sync_queue")
data class SyncQueueEntity(
    @PrimaryKey val entityKey: String,
    val entityType: String,
    val entityId: String,
    val payloadJson: String,
    val updatedAtEpochMillis: Long,
    val syncedAtEpochMillis: Long?,
    val recordVersion: Int = 1,
    val isDeleted: Boolean = false,
    val retryCount: Int = 0,
    val nextRetryAtEpochMillis: Long = 0L,
    val isPrivateContent: Boolean = false
)
