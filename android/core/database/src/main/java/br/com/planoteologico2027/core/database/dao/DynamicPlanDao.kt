package br.com.planoteologico2027.core.database.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import br.com.planoteologico2027.core.database.entity.AcademicPlanEntity
import br.com.planoteologico2027.core.database.entity.CustomAssignmentEntity
import br.com.planoteologico2027.core.database.entity.CustomBookEntity
import br.com.planoteologico2027.core.database.entity.CustomLessonEntity
import br.com.planoteologico2027.core.database.entity.SubjectBookCrossRefEntity
import br.com.planoteologico2027.core.database.entity.SubjectEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface DynamicPlanDao {

    // Planos Acadêmicos (RF03)
    @Query("SELECT * FROM academic_plans WHERE deletedAtEpochMillis IS NULL ORDER BY year DESC, title ASC")
    fun observeAcademicPlans(): Flow<List<AcademicPlanEntity>>

    @Query("SELECT * FROM academic_plans WHERE isActive = 1 AND deletedAtEpochMillis IS NULL LIMIT 1")
    fun observeActivePlan(): Flow<AcademicPlanEntity?>

    @Query("SELECT * FROM academic_plans WHERE id = :planId AND deletedAtEpochMillis IS NULL LIMIT 1")
    suspend fun getPlanById(planId: String): AcademicPlanEntity?

    @Query("SELECT * FROM academic_plans WHERE id = :planId LIMIT 1")
    suspend fun getPlanByIdIncludingDeleted(planId: String): AcademicPlanEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPlan(plan: AcademicPlanEntity)

    @Query("UPDATE academic_plans SET isActive = CASE WHEN id = :planId THEN 1 ELSE 0 END, updatedAtEpochMillis = :now WHERE deletedAtEpochMillis IS NULL")
    suspend fun setActivePlan(planId: String, now: Long)

    @Query("UPDATE academic_plans SET deletedAtEpochMillis = :now, updatedAtEpochMillis = :now, isActive = 0 WHERE id = :planId")
    suspend fun softDeletePlan(planId: String, now: Long)

    // Disciplinas Personalizáveis (RF04)
    @Query("SELECT * FROM subjects WHERE academicPlanId = :planId AND deletedAtEpochMillis IS NULL ORDER BY sortOrder ASC, name ASC")
    fun observeSubjectsForPlan(planId: String): Flow<List<SubjectEntity>>

    @Query("SELECT * FROM subjects WHERE deletedAtEpochMillis IS NULL ORDER BY sortOrder ASC, name ASC")
    fun observeAllSubjects(): Flow<List<SubjectEntity>>

    @Query("SELECT * FROM subjects WHERE id = :subjectId AND deletedAtEpochMillis IS NULL LIMIT 1")
    suspend fun getSubjectById(subjectId: String): SubjectEntity?

    @Query("SELECT * FROM subjects WHERE id = :subjectId LIMIT 1")
    suspend fun getSubjectByIdIncludingDeleted(subjectId: String): SubjectEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSubject(subject: SubjectEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSubjects(subjects: List<SubjectEntity>)

    @Query("UPDATE subjects SET deletedAtEpochMillis = :now, updatedAtEpochMillis = :now WHERE id = :subjectId")
    suspend fun softDeleteSubject(subjectId: String, now: Long)

    // Biblioteca Dinâmica (RF05)
    @Query("SELECT * FROM custom_books WHERE deletedAtEpochMillis IS NULL ORDER BY title ASC")
    fun observeCustomBooks(): Flow<List<CustomBookEntity>>

    @Query("SELECT * FROM custom_books WHERE id = :bookId AND deletedAtEpochMillis IS NULL LIMIT 1")
    suspend fun getCustomBookById(bookId: String): CustomBookEntity?

    @Query("SELECT * FROM custom_books WHERE id = :bookId LIMIT 1")
    suspend fun getCustomBookByIdIncludingDeleted(bookId: String): CustomBookEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCustomBook(book: CustomBookEntity)

    @Query("UPDATE custom_books SET deletedAtEpochMillis = :now, updatedAtEpochMillis = :now WHERE id = :bookId")
    suspend fun softDeleteCustomBook(bookId: String, now: Long)

    // Associação M:N Disciplina <-> Livro (RF06)
    @Query("SELECT * FROM subject_books WHERE academicPlanId = :planId AND deletedAtEpochMillis IS NULL ORDER BY readingOrder ASC")
    fun observeSubjectBooksForPlan(planId: String): Flow<List<SubjectBookCrossRefEntity>>

    @Query("SELECT * FROM subject_books WHERE subjectId = :subjectId AND deletedAtEpochMillis IS NULL ORDER BY readingOrder ASC")
    fun observeLinksForSubject(subjectId: String): Flow<List<SubjectBookCrossRefEntity>>

    @Query("SELECT * FROM subject_books WHERE bookId = :bookId AND deletedAtEpochMillis IS NULL ORDER BY readingOrder ASC")
    fun observeLinksForBook(bookId: String): Flow<List<SubjectBookCrossRefEntity>>

    @Query("SELECT * FROM subject_books WHERE id = :linkId LIMIT 1")
    suspend fun getSubjectBookByIdIncludingDeleted(linkId: String): SubjectBookCrossRefEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSubjectBookLink(link: SubjectBookCrossRefEntity)

    @Query("UPDATE subject_books SET deletedAtEpochMillis = :now, updatedAtEpochMillis = :now WHERE id = :linkId")
    suspend fun softDeleteSubjectBookLink(linkId: String, now: Long)

    // Aulas e Avaliações Personalizadas (RF07)
    @Query("SELECT * FROM custom_lessons WHERE academicPlanId = :planId AND deletedAtEpochMillis IS NULL ORDER BY dateIso ASC")
    fun observeCustomLessonsForPlan(planId: String): Flow<List<CustomLessonEntity>>

    @Query("SELECT * FROM custom_lessons WHERE id = :lessonId AND deletedAtEpochMillis IS NULL LIMIT 1")
    suspend fun getCustomLessonById(lessonId: String): CustomLessonEntity?

    @Query("SELECT * FROM custom_lessons WHERE id = :lessonId LIMIT 1")
    suspend fun getCustomLessonByIdIncludingDeleted(lessonId: String): CustomLessonEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCustomLesson(lesson: CustomLessonEntity)

    @Query("UPDATE custom_lessons SET isCompleted = :completed, updatedAtEpochMillis = :now, version = version + 1 WHERE id = :lessonId")
    suspend fun setCustomLessonCompleted(lessonId: String, completed: Boolean, now: Long)

    @Query("UPDATE custom_lessons SET deletedAtEpochMillis = :now, updatedAtEpochMillis = :now WHERE id = :lessonId")
    suspend fun softDeleteCustomLesson(lessonId: String, now: Long)

    @Query("SELECT * FROM custom_assignments WHERE academicPlanId = :planId AND deletedAtEpochMillis IS NULL ORDER BY dateIso ASC")
    fun observeCustomAssignmentsForPlan(planId: String): Flow<List<CustomAssignmentEntity>>

    @Query("SELECT * FROM custom_assignments WHERE id = :assignmentId LIMIT 1")
    suspend fun getCustomAssignmentByIdIncludingDeleted(assignmentId: String): CustomAssignmentEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCustomAssignment(assignment: CustomAssignmentEntity)

    @Query("UPDATE custom_assignments SET deletedAtEpochMillis = :now, updatedAtEpochMillis = :now WHERE id = :assignmentId")
    suspend fun softDeleteCustomAssignment(assignmentId: String, now: Long)

    @Transaction
    suspend fun duplicatePlanStructure(
        newPlan: AcademicPlanEntity,
        clonedSubjects: List<SubjectEntity>,
        clonedLinks: List<SubjectBookCrossRefEntity>,
        clonedLessons: List<CustomLessonEntity>,
        clonedAssignments: List<CustomAssignmentEntity>
    ) {
        upsertPlan(newPlan)
        if (clonedSubjects.isNotEmpty()) upsertSubjects(clonedSubjects)
        clonedLinks.forEach { upsertSubjectBookLink(it) }
        clonedLessons.forEach { upsertCustomLesson(it) }
        clonedAssignments.forEach { upsertCustomAssignment(it) }
    }
}
