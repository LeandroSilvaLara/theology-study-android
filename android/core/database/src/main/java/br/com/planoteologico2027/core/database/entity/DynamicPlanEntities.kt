package br.com.planoteologico2027.core.database.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "academic_plans",
    indices = [
        Index(value = ["year"]),
        Index(value = ["isActive"]),
        Index(value = ["status"]),
        Index(value = ["ownerUserId"])
    ]
)
data class AcademicPlanEntity(
    @PrimaryKey val id: String,
    val title: String,
    val year: Int,
    val startDateIso: String,
    val endDateIso: String,
    val description: String = "",
    val type: String = "custom",
    val status: String = "active",
    val isActive: Boolean = false,
    val includeDevotional: Boolean = true,
    val sourcePlanId: String? = null,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Entity(
    tableName = "subjects",
    foreignKeys = [
        ForeignKey(
            entity = AcademicPlanEntity::class,
            parentColumns = ["id"],
            childColumns = ["academicPlanId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["academicPlanId"]),
        Index(value = ["academicPlanId", "sortOrder"]),
        Index(value = ["isArchived"]),
        Index(value = ["ownerUserId"])
    ]
)
data class SubjectEntity(
    @PrimaryKey val id: String,
    val academicPlanId: String,
    val name: String,
    val code: String = "",
    val description: String = "",
    val colorHex: String = "#1D4ED8",
    val iconKey: String = "book",
    val weeklyGoalHours: Double = 2.0,
    val sortOrder: Int = 0,
    val isOfficial: Boolean = false,
    val isArchived: Boolean = false,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Entity(
    tableName = "custom_books",
    indices = [
        Index(value = ["title"]),
        Index(value = ["author"]),
        Index(value = ["status"]),
        Index(value = ["officialBookId"]),
        Index(value = ["ownerUserId"])
    ]
)
data class CustomBookEntity(
    @PrimaryKey val id: String,
    val title: String,
    val author: String,
    val publisher: String = "",
    val edition: String = "",
    val publicationYear: Int? = null,
    val isbn: String = "",
    val totalPages: Int? = null,
    val pagesRead: Int? = null,
    val totalChapters: Int? = null,
    val chaptersRead: Int? = null,
    val language: String = "Português",
    val category: String = "Teologia",
    val description: String = "",
    val coverUrl: String = "",
    val referenceUrl: String = "",
    val personalNotes: String = "",
    val bookFormat: String = "Físico",
    val status: String = "not_started",
    val isFavorite: Boolean = false,
    val isArchived: Boolean = false,
    val officialBookId: String? = null,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Entity(
    tableName = "subject_books",
    foreignKeys = [
        ForeignKey(
            entity = AcademicPlanEntity::class,
            parentColumns = ["id"],
            childColumns = ["academicPlanId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = SubjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["subjectId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["academicPlanId"]),
        Index(value = ["subjectId"]),
        Index(value = ["bookId"]),
        Index(value = ["subjectId", "bookId"], unique = true),
        Index(value = ["ownerUserId"])
    ]
)
data class SubjectBookCrossRefEntity(
    @PrimaryKey val id: String,
    val academicPlanId: String,
    val subjectId: String,
    val bookId: String,
    val isOfficialBook: Boolean = false,
    val readingOrder: Int = 1,
    val priority: String = "alta",
    val readingType: String = "obrigatoria",
    val prescribedChapters: String = "",
    val prescribedPages: String = "",
    val dueDateIso: String = "",
    val academicNotes: String = "",
    val readingGoal: String = "",
    val prescribedProgressPercent: Int = 0,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Entity(
    tableName = "custom_lessons",
    foreignKeys = [
        ForeignKey(
            entity = AcademicPlanEntity::class,
            parentColumns = ["id"],
            childColumns = ["academicPlanId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = SubjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["subjectId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["academicPlanId"]),
        Index(value = ["subjectId"]),
        Index(value = ["dateIso"]),
        Index(value = ["ownerUserId"])
    ]
)
data class CustomLessonEntity(
    @PrimaryKey val id: String,
    val academicPlanId: String,
    val subjectId: String,
    val subjectName: String,
    val dateIso: String,
    val title: String,
    val type: String = "Aula",
    val readingReference: String = "",
    val durationMinutes: Int = 90,
    val notes: String = "",
    val isCompleted: Boolean = false,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Entity(
    tableName = "custom_assignments",
    foreignKeys = [
        ForeignKey(
            entity = AcademicPlanEntity::class,
            parentColumns = ["id"],
            childColumns = ["academicPlanId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = SubjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["subjectId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["academicPlanId"]),
        Index(value = ["subjectId"]),
        Index(value = ["dateIso"]),
        Index(value = ["ownerUserId"])
    ]
)
data class CustomAssignmentEntity(
    @PrimaryKey val id: String,
    val academicPlanId: String,
    val subjectId: String,
    val subjectName: String,
    val dateIso: String,
    val title: String,
    val criteria: String = "",
    val status: String = "PENDENTE",
    val grade: Double? = null,
    val observations: String = "",
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long,
    val updatedAtEpochMillis: Long,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)
