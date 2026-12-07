package br.com.planoteologico2027.core.model

import kotlinx.serialization.Serializable

const val OFFICIAL_PLAN_2027_ID = "plan-official-2027"

enum class AcademicPlanType(val code: String) {
    OFFICIAL("official"),
    CUSTOM("custom"),
    DUPLICATED("duplicated");

    companion object {
        fun fromCode(code: String): AcademicPlanType =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: CUSTOM
    }
}

enum class AcademicPlanStatus(val code: String, val label: String) {
    ACTIVE("active", "Ativo"),
    PLANNED("planned", "Planejado"),
    COMPLETED("completed", "Concluído"),
    ARCHIVED("archived", "Arquivado");

    companion object {
        fun fromCode(code: String): AcademicPlanStatus =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: PLANNED
    }
}

@Serializable
data class AcademicPlan(
    val id: String,
    val title: String,
    val year: Int,
    val startDateIso: String,
    val endDateIso: String,
    val description: String = "",
    val type: String = AcademicPlanType.CUSTOM.code,
    val status: String = AcademicPlanStatus.ACTIVE.code,
    val isActive: Boolean = false,
    val includeDevotional: Boolean = true,
    val sourcePlanId: String? = null,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long = 0L,
    val updatedAtEpochMillis: Long = 0L,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Serializable
data class DynamicSubject(
    val id: String,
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
    val createdAtEpochMillis: Long = 0L,
    val updatedAtEpochMillis: Long = 0L,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

enum class CustomBookStatus(val code: String, val label: String) {
    NOT_STARTED("not_started", "Não iniciado"),
    READING("reading", "Em andamento"),
    COMPLETED("completed", "Concluído"),
    PAUSED("paused", "Pausado"),
    WISHLIST("wishlist", "Lista de desejos"),
    ARCHIVED("archived", "Arquivado");

    companion object {
        fun fromCode(code: String): CustomBookStatus =
            entries.firstOrNull {
                it.code.equals(code, ignoreCase = true) || it.label.equals(code, ignoreCase = true)
            } ?: NOT_STARTED
    }
}

@Serializable
data class CustomBook(
    val id: String,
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
    val status: String = CustomBookStatus.NOT_STARTED.code,
    val isFavorite: Boolean = false,
    val isArchived: Boolean = false,
    val officialBookId: String? = null,
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long = 0L,
    val updatedAtEpochMillis: Long = 0L,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
) {
    /**
     * Percentual honesto de leitura: retorna null quando não há total válido de páginas ou capítulos.
     */
    val readingProgressPercent: Int?
        get() = when {
            status == CustomBookStatus.WISHLIST.code -> 0
            totalPages != null && totalPages > 0 && pagesRead != null ->
                ((pagesRead.coerceIn(0, totalPages).toDouble() / totalPages.toDouble()) * 100.0).toInt()
            totalChapters != null && totalChapters > 0 && chaptersRead != null ->
                ((chaptersRead.coerceIn(0, totalChapters).toDouble() / totalChapters.toDouble()) * 100.0).toInt()
            else -> null
        }
}

@Serializable
data class SubjectBookLink(
    val id: String,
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
    val createdAtEpochMillis: Long = 0L,
    val updatedAtEpochMillis: Long = 0L,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Serializable
data class CustomLesson(
    val id: String,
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
    val createdAtEpochMillis: Long = 0L,
    val updatedAtEpochMillis: Long = 0L,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

@Serializable
data class CustomAssignment(
    val id: String,
    val academicPlanId: String,
    val subjectId: String,
    val subjectName: String,
    val dateIso: String,
    val title: String,
    val criteria: String = "",
    val status: String = AssignmentStatus.PENDENTE.code,
    val grade: Double? = null,
    val observations: String = "",
    val ownerUserId: String? = null,
    val createdAtEpochMillis: Long = 0L,
    val updatedAtEpochMillis: Long = 0L,
    val version: Int = 1,
    val deletedAtEpochMillis: Long? = null
)

data class GoogleIdentitySummary(
    val userId: String,
    val email: String,
    val fullName: String,
    val avatarUrl: String? = null,
    val provider: String = "google"
)
