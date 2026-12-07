package br.com.planoteologico2027.core.database.repository

import br.com.planoteologico2027.core.database.dao.DynamicPlanDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.entity.AcademicPlanEntity
import br.com.planoteologico2027.core.database.entity.CustomAssignmentEntity
import br.com.planoteologico2027.core.database.entity.CustomBookEntity
import br.com.planoteologico2027.core.database.entity.CustomLessonEntity
import br.com.planoteologico2027.core.database.entity.SubjectBookCrossRefEntity
import br.com.planoteologico2027.core.database.entity.SubjectEntity
import br.com.planoteologico2027.core.database.entity.SyncQueueEntity
import br.com.planoteologico2027.core.model.AcademicPlan
import br.com.planoteologico2027.core.model.CustomAssignment
import br.com.planoteologico2027.core.model.CustomBook
import br.com.planoteologico2027.core.model.CustomLesson
import br.com.planoteologico2027.core.model.DynamicSubject
import br.com.planoteologico2027.core.model.OFFICIAL_PLAN_2027_ID
import br.com.planoteologico2027.core.model.SubjectBookLink
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Repositório offline-first para Planos Acadêmicos Multi-Ano (RF03),
 * Disciplinas Personalizáveis (RF04), Biblioteca Dinâmica (RF05),
 * Associação M:N Disciplina-Livro (RF06) e Aulas/Avaliações Personalizadas (RF07).
 */
@Singleton
class DynamicPlanRepository @Inject constructor(
    private val dynamicPlanDao: DynamicPlanDao,
    private val userProgressDao: UserProgressDao
) {
    private val json = Json { encodeDefaults = true; ignoreUnknownKeys = true }

    fun observePlans(): Flow<List<AcademicPlan>> =
        dynamicPlanDao.observeAcademicPlans().map { list -> list.map { it.toDomain() } }

    fun observeActivePlan(): Flow<AcademicPlan?> =
        dynamicPlanDao.observeActivePlan().map { it?.toDomain() }

    fun observeSubjectsForPlan(planId: String): Flow<List<DynamicSubject>> =
        dynamicPlanDao.observeSubjectsForPlan(planId).map { list -> list.map { it.toDomain() } }

    fun observeCustomBooks(): Flow<List<CustomBook>> =
        dynamicPlanDao.observeCustomBooks().map { list -> list.map { it.toDomain() } }

    fun observeSubjectBookLinks(planId: String): Flow<List<SubjectBookLink>> =
        dynamicPlanDao.observeSubjectBooksForPlan(planId).map { list -> list.map { it.toDomain() } }

    fun observeCustomLessons(planId: String): Flow<List<CustomLesson>> =
        dynamicPlanDao.observeCustomLessonsForPlan(planId).map { list -> list.map { it.toDomain() } }

    fun observeCustomAssignments(planId: String): Flow<List<CustomAssignment>> =
        dynamicPlanDao.observeCustomAssignmentsForPlan(planId).map { list -> list.map { it.toDomain() } }

    suspend fun ensureOfficialPlanSeeded() {
        val existing = dynamicPlanDao.getPlanById(OFFICIAL_PLAN_2027_ID)
        if (existing != null) return
        val now = System.currentTimeMillis()
        dynamicPlanDao.upsertPlan(
            AcademicPlanEntity(
                id = OFFICIAL_PLAN_2027_ID,
                title = "Plano Teológico 2027",
                year = 2027,
                startDateIso = "2027-01-01",
                endDateIso = "2027-12-31",
                description = "Currículo oficial completo com 261 encontros, 365 devocionais, 109 obras e 38 avaliações.",
                type = "official",
                status = "active",
                isActive = true,
                includeDevotional = true,
                createdAtEpochMillis = now,
                updatedAtEpochMillis = now
            )
        )
    }

    suspend fun savePlan(plan: AcademicPlan, activate: Boolean = false): AcademicPlan {
        val now = System.currentTimeMillis()
        val finalPlan = plan.copy(
            id = plan.id.ifBlank { UUID.randomUUID().toString() },
            createdAtEpochMillis = if (plan.createdAtEpochMillis > 0L) plan.createdAtEpochMillis else now,
            updatedAtEpochMillis = now,
            version = plan.version + 1
        )
        dynamicPlanDao.upsertPlan(finalPlan.toEntity())
        if (activate) {
            dynamicPlanDao.setActivePlan(finalPlan.id, now)
        }
        enqueueOutbox("academic_plan", finalPlan.id, json.encodeToString(finalPlan), finalPlan.version, false, now)
        return finalPlan
    }

    suspend fun setActivePlan(planId: String) {
        val now = System.currentTimeMillis()
        dynamicPlanDao.setActivePlan(planId, now)
    }

    suspend fun deleteCustomPlan(planId: String) {
        require(planId != OFFICIAL_PLAN_2027_ID) {
            "O Plano Teológico 2027 oficial não pode ser excluído permanentemente."
        }
        val now = System.currentTimeMillis()
        dynamicPlanDao.softDeletePlan(planId, now)
        enqueueOutbox("academic_plan", planId, "{}", 1, true, now)
    }

    suspend fun duplicatePlan(
        sourcePlanId: String,
        newTitle: String,
        targetYear: Int,
        copySubjects: Boolean,
        copyBookLinks: Boolean,
        copyLessons: Boolean,
        copyAssignments: Boolean
    ): AcademicPlan {
        val source = dynamicPlanDao.getPlanById(sourcePlanId)
            ?: error("Plano de origem não encontrado.")
        val now = System.currentTimeMillis()
        val newPlanId = UUID.randomUUID().toString()
        val yearDelta = targetYear - source.year

        val newPlan = AcademicPlanEntity(
            id = newPlanId,
            title = newTitle.trim().ifBlank { "Plano Teológico $targetYear" },
            year = targetYear,
            startDateIso = "$targetYear-01-01",
            endDateIso = "$targetYear-12-31",
            description = source.description,
            type = "duplicated",
            status = "active",
            isActive = false,
            includeDevotional = source.includeDevotional,
            sourcePlanId = source.id,
            ownerUserId = source.ownerUserId,
            createdAtEpochMillis = now,
            updatedAtEpochMillis = now,
            version = 1
        )

        val subjectIdMap = mutableMapOf<String, String>()
        val clonedSubjects = if (copySubjects) {
            dynamicPlanDao.observeSubjectsForPlan(sourcePlanId).first().map { subject ->
                val clonedId = UUID.randomUUID().toString()
                subjectIdMap[subject.id] = clonedId
                subject.copy(
                    id = clonedId,
                    academicPlanId = newPlanId,
                    createdAtEpochMillis = now,
                    updatedAtEpochMillis = now,
                    version = 1
                )
            }
        } else {
            emptyList()
        }

        val clonedLinks = if (copySubjects && copyBookLinks) {
            dynamicPlanDao.observeSubjectBooksForPlan(sourcePlanId).first().mapNotNull { link ->
                val newSubId = subjectIdMap[link.subjectId] ?: return@mapNotNull null
                link.copy(
                    id = UUID.randomUUID().toString(),
                    academicPlanId = newPlanId,
                    subjectId = newSubId,
                    prescribedProgressPercent = 0,
                    dueDateIso = shiftYearIso(link.dueDateIso, yearDelta),
                    createdAtEpochMillis = now,
                    updatedAtEpochMillis = now,
                    version = 1
                )
            }
        } else {
            emptyList()
        }

        // Progresso, conclusões e notas jamais são copiados ao duplicar um plano.
        val clonedLessons = if (copySubjects && copyLessons) {
            dynamicPlanDao.observeCustomLessonsForPlan(sourcePlanId).first().mapNotNull { lesson ->
                val newSubId = subjectIdMap[lesson.subjectId] ?: return@mapNotNull null
                lesson.copy(
                    id = UUID.randomUUID().toString(),
                    academicPlanId = newPlanId,
                    subjectId = newSubId,
                    dateIso = shiftYearIso(lesson.dateIso, yearDelta),
                    isCompleted = false,
                    createdAtEpochMillis = now,
                    updatedAtEpochMillis = now,
                    version = 1
                )
            }
        } else {
            emptyList()
        }

        val clonedAssignments = if (copySubjects && copyAssignments) {
            dynamicPlanDao.observeCustomAssignmentsForPlan(sourcePlanId).first().mapNotNull { item ->
                val newSubId = subjectIdMap[item.subjectId] ?: return@mapNotNull null
                item.copy(
                    id = UUID.randomUUID().toString(),
                    academicPlanId = newPlanId,
                    subjectId = newSubId,
                    dateIso = shiftYearIso(item.dateIso, yearDelta),
                    status = "PENDENTE",
                    grade = null,
                    observations = "",
                    createdAtEpochMillis = now,
                    updatedAtEpochMillis = now,
                    version = 1
                )
            }
        } else {
            emptyList()
        }

        dynamicPlanDao.duplicatePlanStructure(
            newPlan = newPlan,
            clonedSubjects = clonedSubjects,
            clonedLinks = clonedLinks,
            clonedLessons = clonedLessons,
            clonedAssignments = clonedAssignments
        )
        enqueueOutbox("academic_plan", newPlan.id, json.encodeToString(newPlan.toDomain()), 1, false, now)
        clonedSubjects.forEach { subj ->
            enqueueOutbox("subject", subj.id, json.encodeToString(subj.toDomain()), 1, false, now)
        }
        clonedLinks.forEach { link ->
            enqueueOutbox("subject_book", link.id, json.encodeToString(link.toDomain()), 1, false, now)
        }
        clonedLessons.forEach { lesson ->
            enqueueOutbox("custom_lesson", lesson.id, json.encodeToString(lesson.toDomain()), 1, false, now)
        }
        clonedAssignments.forEach { item ->
            enqueueOutbox("custom_assignment", item.id, json.encodeToString(item.toDomain()), 1, false, now)
        }
        return newPlan.toDomain()
    }

    suspend fun saveSubject(subject: DynamicSubject): DynamicSubject {
        require(subject.name.isNotBlank()) { "Informe o nome da disciplina." }
        val now = System.currentTimeMillis()
        val finalSubject = subject.copy(
            id = subject.id.ifBlank { UUID.randomUUID().toString() },
            name = subject.name.trim(),
            createdAtEpochMillis = if (subject.createdAtEpochMillis > 0L) subject.createdAtEpochMillis else now,
            updatedAtEpochMillis = now,
            version = subject.version + 1
        )
        dynamicPlanDao.upsertSubject(finalSubject.toEntity())
        enqueueOutbox("subject", finalSubject.id, json.encodeToString(finalSubject), finalSubject.version, false, now)
        return finalSubject
    }

    suspend fun deleteSubject(subjectId: String) {
        val now = System.currentTimeMillis()
        dynamicPlanDao.softDeleteSubject(subjectId, now)
        enqueueOutbox("subject", subjectId, "{}", 1, true, now)
    }

    suspend fun saveCustomBook(book: CustomBook): CustomBook {
        require(book.title.isNotBlank() && book.author.isNotBlank()) {
            "Título e autor são obrigatórios para cadastrar um livro."
        }
        if (book.totalPages != null && book.pagesRead != null) {
            require(book.pagesRead in 0..book.totalPages) {
                "Páginas lidas não podem exceder o total de páginas."
            }
        }
        val now = System.currentTimeMillis()
        val finalBook = book.copy(
            id = book.id.ifBlank { UUID.randomUUID().toString() },
            title = book.title.trim(),
            author = book.author.trim(),
            createdAtEpochMillis = if (book.createdAtEpochMillis > 0L) book.createdAtEpochMillis else now,
            updatedAtEpochMillis = now,
            version = book.version + 1
        )
        dynamicPlanDao.upsertCustomBook(finalBook.toEntity())
        enqueueOutbox("custom_book", finalBook.id, json.encodeToString(finalBook), finalBook.version, false, now)
        return finalBook
    }

    suspend fun deleteCustomBook(bookId: String) {
        val now = System.currentTimeMillis()
        val existing = dynamicPlanDao.getCustomBookByIdIncludingDeleted(bookId)
        val nextVersion = (existing?.version ?: 1) + 1
        dynamicPlanDao.softDeleteCustomBook(bookId, now)
        enqueueOutbox("custom_book", bookId, "{}", nextVersion, true, now)
    }

    suspend fun saveSubjectBookLink(link: SubjectBookLink): SubjectBookLink {
        val now = System.currentTimeMillis()
        val finalLink = link.copy(
            id = link.id.ifBlank { UUID.randomUUID().toString() },
            prescribedProgressPercent = link.prescribedProgressPercent.coerceIn(0, 100),
            createdAtEpochMillis = if (link.createdAtEpochMillis > 0L) link.createdAtEpochMillis else now,
            updatedAtEpochMillis = now,
            version = link.version + 1
        )
        dynamicPlanDao.upsertSubjectBookLink(finalLink.toEntity())
        enqueueOutbox("subject_book", finalLink.id, json.encodeToString(finalLink), finalLink.version, false, now)
        return finalLink
    }

    suspend fun unlinkBookFromSubject(linkId: String) {
        val now = System.currentTimeMillis()
        dynamicPlanDao.softDeleteSubjectBookLink(linkId, now)
        enqueueOutbox("subject_book", linkId, "{}", 1, true, now)
    }

    suspend fun saveCustomLesson(lesson: CustomLesson): CustomLesson {
        require(lesson.title.isNotBlank()) { "Informe o tema da aula." }
        val now = System.currentTimeMillis()
        val finalLesson = lesson.copy(
            id = lesson.id.ifBlank { UUID.randomUUID().toString() },
            title = lesson.title.trim(),
            createdAtEpochMillis = if (lesson.createdAtEpochMillis > 0L) lesson.createdAtEpochMillis else now,
            updatedAtEpochMillis = now,
            version = lesson.version + 1
        )
        dynamicPlanDao.upsertCustomLesson(finalLesson.toEntity())
        enqueueOutbox("custom_lesson", finalLesson.id, json.encodeToString(finalLesson), finalLesson.version, false, now)
        return finalLesson
    }

    suspend fun toggleCustomLessonCompleted(lessonId: String, completed: Boolean) {
        val now = System.currentTimeMillis()
        dynamicPlanDao.setCustomLessonCompleted(lessonId, completed, now)
        dynamicPlanDao.getCustomLessonById(lessonId)?.let { updated ->
            enqueueOutbox("custom_lesson", updated.id, json.encodeToString(updated.toDomain()), updated.version, false, now)
        }
    }

    suspend fun saveCustomAssignment(assignment: CustomAssignment): CustomAssignment {
        require(assignment.title.isNotBlank()) { "Informe a descrição da avaliação." }
        val now = System.currentTimeMillis()
        val finalAssignment = assignment.copy(
            id = assignment.id.ifBlank { UUID.randomUUID().toString() },
            title = assignment.title.trim(),
            createdAtEpochMillis = if (assignment.createdAtEpochMillis > 0L) assignment.createdAtEpochMillis else now,
            updatedAtEpochMillis = now,
            version = assignment.version + 1
        )
        dynamicPlanDao.upsertCustomAssignment(finalAssignment.toEntity())
        enqueueOutbox("custom_assignment", finalAssignment.id, json.encodeToString(finalAssignment), finalAssignment.version, false, now)
        return finalAssignment
    }

    private suspend fun enqueueOutbox(
        entityType: String,
        entityId: String,
        payloadJson: String,
        version: Int,
        isDeleted: Boolean,
        now: Long
    ) {
        userProgressDao.upsertSyncQueueItem(
            SyncQueueEntity(
                entityKey = "$entityType:$entityId",
                entityType = entityType,
                entityId = entityId,
                payloadJson = payloadJson,
                updatedAtEpochMillis = now,
                syncedAtEpochMillis = null,
                recordVersion = version,
                isDeleted = isDeleted,
                retryCount = 0,
                nextRetryAtEpochMillis = 0L,
                isPrivateContent = false
            )
        )
    }

    private fun shiftYearIso(dateIso: String, yearDelta: Int): String {
        if (dateIso.length < 10 || yearDelta == 0) return dateIso
        val year = dateIso.substring(0, 4).toIntOrNull() ?: return dateIso
        return "${year + yearDelta}${dateIso.substring(4)}"
    }
}

private fun AcademicPlanEntity.toDomain() = AcademicPlan(
    id = id,
    title = title,
    year = year,
    startDateIso = startDateIso,
    endDateIso = endDateIso,
    description = description,
    type = type,
    status = status,
    isActive = isActive,
    includeDevotional = includeDevotional,
    sourcePlanId = sourcePlanId,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun AcademicPlan.toEntity() = AcademicPlanEntity(
    id = id,
    title = title,
    year = year,
    startDateIso = startDateIso,
    endDateIso = endDateIso,
    description = description,
    type = type,
    status = status,
    isActive = isActive,
    includeDevotional = includeDevotional,
    sourcePlanId = sourcePlanId,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun SubjectEntity.toDomain() = DynamicSubject(
    id = id,
    academicPlanId = academicPlanId,
    name = name,
    code = code,
    description = description,
    colorHex = colorHex,
    iconKey = iconKey,
    weeklyGoalHours = weeklyGoalHours,
    sortOrder = sortOrder,
    isOfficial = isOfficial,
    isArchived = isArchived,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun DynamicSubject.toEntity() = SubjectEntity(
    id = id,
    academicPlanId = academicPlanId,
    name = name,
    code = code,
    description = description,
    colorHex = colorHex,
    iconKey = iconKey,
    weeklyGoalHours = weeklyGoalHours,
    sortOrder = sortOrder,
    isOfficial = isOfficial,
    isArchived = isArchived,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun CustomBookEntity.toDomain() = CustomBook(
    id = id,
    title = title,
    author = author,
    publisher = publisher,
    edition = edition,
    publicationYear = publicationYear,
    isbn = isbn,
    totalPages = totalPages,
    pagesRead = pagesRead,
    totalChapters = totalChapters,
    chaptersRead = chaptersRead,
    language = language,
    category = category,
    description = description,
    coverUrl = coverUrl,
    referenceUrl = referenceUrl,
    personalNotes = personalNotes,
    bookFormat = bookFormat,
    status = status,
    isFavorite = isFavorite,
    isArchived = isArchived,
    officialBookId = officialBookId,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun CustomBook.toEntity() = CustomBookEntity(
    id = id,
    title = title,
    author = author,
    publisher = publisher,
    edition = edition,
    publicationYear = publicationYear,
    isbn = isbn,
    totalPages = totalPages,
    pagesRead = pagesRead,
    totalChapters = totalChapters,
    chaptersRead = chaptersRead,
    language = language,
    category = category,
    description = description,
    coverUrl = coverUrl,
    referenceUrl = referenceUrl,
    personalNotes = personalNotes,
    bookFormat = bookFormat,
    status = status,
    isFavorite = isFavorite,
    isArchived = isArchived,
    officialBookId = officialBookId,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun SubjectBookCrossRefEntity.toDomain() = SubjectBookLink(
    id = id,
    academicPlanId = academicPlanId,
    subjectId = subjectId,
    bookId = bookId,
    isOfficialBook = isOfficialBook,
    readingOrder = readingOrder,
    priority = priority,
    readingType = readingType,
    prescribedChapters = prescribedChapters,
    prescribedPages = prescribedPages,
    dueDateIso = dueDateIso,
    academicNotes = academicNotes,
    readingGoal = readingGoal,
    prescribedProgressPercent = prescribedProgressPercent,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun SubjectBookLink.toEntity() = SubjectBookCrossRefEntity(
    id = id,
    academicPlanId = academicPlanId,
    subjectId = subjectId,
    bookId = bookId,
    isOfficialBook = isOfficialBook,
    readingOrder = readingOrder,
    priority = priority,
    readingType = readingType,
    prescribedChapters = prescribedChapters,
    prescribedPages = prescribedPages,
    dueDateIso = dueDateIso,
    academicNotes = academicNotes,
    readingGoal = readingGoal,
    prescribedProgressPercent = prescribedProgressPercent,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun CustomLessonEntity.toDomain() = CustomLesson(
    id = id,
    academicPlanId = academicPlanId,
    subjectId = subjectId,
    subjectName = subjectName,
    dateIso = dateIso,
    title = title,
    type = type,
    readingReference = readingReference,
    durationMinutes = durationMinutes,
    notes = notes,
    isCompleted = isCompleted,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun CustomLesson.toEntity() = CustomLessonEntity(
    id = id,
    academicPlanId = academicPlanId,
    subjectId = subjectId,
    subjectName = subjectName,
    dateIso = dateIso,
    title = title,
    type = type,
    readingReference = readingReference,
    durationMinutes = durationMinutes,
    notes = notes,
    isCompleted = isCompleted,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun CustomAssignmentEntity.toDomain() = CustomAssignment(
    id = id,
    academicPlanId = academicPlanId,
    subjectId = subjectId,
    subjectName = subjectName,
    dateIso = dateIso,
    title = title,
    criteria = criteria,
    status = status,
    grade = grade,
    observations = observations,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)

private fun CustomAssignment.toEntity() = CustomAssignmentEntity(
    id = id,
    academicPlanId = academicPlanId,
    subjectId = subjectId,
    subjectName = subjectName,
    dateIso = dateIso,
    title = title,
    criteria = criteria,
    status = status,
    grade = grade,
    observations = observations,
    ownerUserId = ownerUserId,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    version = version,
    deletedAtEpochMillis = deletedAtEpochMillis
)
