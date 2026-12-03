package br.com.planoteologico2027.core.common

import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.AcademicYearPhase
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.DisciplineProgressSummary
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.MonthlyProgressSummary
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.TheologicalBook
import java.time.LocalDate

object GradeValidator {
    const val MIN_GRADE = 0.0
    const val MAX_GRADE = 10.0

    sealed interface GradeValidationResult {
        data class Valid(val value: Double?) : GradeValidationResult
        data class Invalid(val errorMessage: String) : GradeValidationResult
    }

    fun validateInput(rawInput: String): GradeValidationResult {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return GradeValidationResult.Valid(null)
        val normalized = trimmed.replace(',', '.')
        val parsed = normalized.toDoubleOrNull()
            ?: return GradeValidationResult.Invalid("Informe uma nota numérica entre 0 e 10.")
        if (!parsed.isFinite() || parsed < MIN_GRADE || parsed > MAX_GRADE) {
            return GradeValidationResult.Invalid("A nota deve estar entre 0,0 e 10,0.")
        }
        val rounded = kotlin.math.round(parsed * 100.0) / 100.0
        return GradeValidationResult.Valid(rounded)
    }

    fun isValid(grade: Double?): Boolean {
        if (grade == null) return true
        return grade.isFinite() && grade in MIN_GRADE..MAX_GRADE
    }
}

object ProgressCalculator {

    /**
     * Calcula indicadores reais a partir dos registros persistidos.
     * Regra acadêmica estrita: atividades marcadas como PARCIAL nunca contam como integralmente concluídas.
     */
    fun calculateReport(
        lessons: List<LessonWithProgress>,
        devotionals: List<DevotionalWithProgress>,
        assignments: List<AssignmentWithProgress>
    ): AcademicProgressReport {
        val completedEncounters = lessons.count { it.progress.status == LessonStatus.CONCLUIDA }
        val partialEncounters = lessons.count { it.progress.status == LessonStatus.PARCIAL }

        val regularLessons = lessons.filter { it.lesson.type == LessonType.AULA }
        val reviews = lessons.filter { it.lesson.type == LessonType.REVISAO }
        val completedRegular = regularLessons.count { it.progress.status == LessonStatus.CONCLUIDA }
        val completedReviews = reviews.count { it.progress.status == LessonStatus.CONCLUIDA }
        val completedReadings = lessons.count { it.progress.readingStatus == ReadingStatus.CONCLUIDO }

        val completedDevotionals = devotionals.count { it.progress.completed }
        val deliveredAssignments = assignments.count { it.progress.status == AssignmentStatus.ENTREGUE }
        val pendingAssignments = assignments.size - deliveredAssignments

        val validGrades = assignments.mapNotNull { it.progress.grade }.filter { GradeValidator.isValid(it) }
        val averageGrade = if (validGrades.isEmpty()) null else validGrades.average()

        val totalCoreItems = lessons.size + devotionals.size + assignments.size
        val completedCoreItems = completedEncounters + completedDevotionals + deliveredAssignments
        val overallFraction = if (totalCoreItems == 0) 0f else completedCoreItems.toFloat() / totalCoreItems.toFloat()

        val disciplineSummaries = lessons
            .groupBy { it.lesson.discipline }
            .entries
            .map { (discipline, items) ->
                DisciplineProgressSummary(
                    discipline = discipline,
                    totalEncounters = items.size,
                    completedEncounters = items.count { it.progress.status == LessonStatus.CONCLUIDA },
                    partialEncounters = items.count { it.progress.status == LessonStatus.PARCIAL },
                    completedReadings = items.count { it.progress.readingStatus == ReadingStatus.CONCLUIDO }
                )
            }

        val monthlySummaries = (1..12).map { month ->
            val monthLessons = lessons.filter { it.lesson.date.monthValue == month }
            val monthDevotionals = devotionals.filter { it.devotional.date.monthValue == month }
            MonthlyProgressSummary(
                month = month,
                monthShortLabel = ExcelDateConverter.monthShortPtBr(month),
                totalEncounters = monthLessons.size,
                completedEncounters = monthLessons.count { it.progress.status == LessonStatus.CONCLUIDA },
                totalDevotionals = monthDevotionals.size,
                completedDevotionals = monthDevotionals.count { it.progress.completed }
            )
        }

        return AcademicProgressReport(
            totalEncounters = lessons.size,
            completedEncounters = completedEncounters,
            partialEncounters = partialEncounters,
            totalRegularLessons = regularLessons.size,
            completedRegularLessons = completedRegular,
            totalReviews = reviews.size,
            completedReviews = completedReviews,
            completedReadings = completedReadings,
            totalDevotionals = devotionals.size,
            completedDevotionals = completedDevotionals,
            totalAssignments = assignments.size,
            deliveredAssignments = deliveredAssignments,
            pendingAssignments = pendingAssignments,
            averageGrade = averageGrade,
            gradedAssignmentsCount = validGrades.size,
            overallAnnualFraction = overallFraction,
            disciplineSummaries = disciplineSummaries,
            monthlySummaries = monthlySummaries
        )
    }
}

object AcademicDateResolver {

    fun nextScheduledLesson(
        lessons: List<LessonWithProgress>,
        today: LocalDate
    ): LessonWithProgress? {
        if (lessons.isEmpty()) return null
        val sorted = lessons.sortedBy { it.lesson.date }
        return when (ExcelDateConverter.academicPhase(today)) {
            AcademicYearPhase.BEFORE_2027 ->
                sorted.firstOrNull { it.progress.status != LessonStatus.CONCLUIDA } ?: sorted.first()
            AcademicYearPhase.IN_2027 ->
                sorted.firstOrNull { !it.lesson.date.isBefore(today) && it.progress.status != LessonStatus.CONCLUIDA }
                    ?: sorted.firstOrNull { !it.lesson.date.isBefore(today) }
                    ?: sorted.last()
            AcademicYearPhase.AFTER_2027 ->
                sorted.firstOrNull { it.progress.status != LessonStatus.CONCLUIDA } ?: sorted.last()
        }
    }

    fun contextualDevotional(
        devotionals: List<DevotionalWithProgress>,
        today: LocalDate
    ): DevotionalWithProgress? {
        if (devotionals.isEmpty()) return null
        val sorted = devotionals.sortedBy { it.devotional.date }
        return when (ExcelDateConverter.academicPhase(today)) {
            AcademicYearPhase.BEFORE_2027 -> sorted.first()
            AcademicYearPhase.IN_2027 ->
                sorted.firstOrNull { it.devotional.date == today }
                    ?: sorted.firstOrNull { !it.devotional.date.isBefore(today) }
                    ?: sorted.last()
            AcademicYearPhase.AFTER_2027 ->
                sorted.firstOrNull { !it.progress.completed } ?: sorted.last()
        }
    }

    fun overdueLessons(
        lessons: List<LessonWithProgress>,
        today: LocalDate
    ): List<LessonWithProgress> {
        if (ExcelDateConverter.academicPhase(today) == AcademicYearPhase.BEFORE_2027) {
            return emptyList()
        }
        return lessons.filter {
            it.lesson.date.isBefore(today) && it.progress.status != LessonStatus.CONCLUIDA
        }.sortedBy { it.lesson.date }
    }

    fun overdueAssignments(
        assignments: List<AssignmentWithProgress>,
        today: LocalDate
    ): List<AssignmentWithProgress> {
        if (ExcelDateConverter.academicPhase(today) == AcademicYearPhase.BEFORE_2027) {
            return emptyList()
        }
        return assignments.filter {
            it.assignment.date.isBefore(today) && it.progress.status != AssignmentStatus.ENTREGUE
        }.sortedBy { it.assignment.date }
    }

    fun upcomingAssignments(
        assignments: List<AssignmentWithProgress>,
        today: LocalDate,
        limit: Int = 5
    ): List<AssignmentWithProgress> {
        val referenceDate = when (ExcelDateConverter.academicPhase(today)) {
            AcademicYearPhase.BEFORE_2027 -> ExcelDateConverter.ACADEMIC_YEAR_START
            AcademicYearPhase.IN_2027 -> today
            AcademicYearPhase.AFTER_2027 -> ExcelDateConverter.ACADEMIC_YEAR_START
        }
        return assignments
            .filter {
                !it.assignment.date.isBefore(referenceDate) &&
                    it.progress.status != AssignmentStatus.ENTREGUE
            }
            .sortedBy { it.assignment.date }
            .take(limit)
    }
}

data class LessonFilterCriteria(
    val query: String = "",
    val discipline: String? = null,
    val trimester: String? = null,
    val month: Int? = null,
    val status: LessonStatus? = null,
    val type: LessonType? = null
)

object LessonFilterEngine {
    fun filter(
        items: List<LessonWithProgress>,
        criteria: LessonFilterCriteria
    ): List<LessonWithProgress> {
        val normalizedQuery = criteria.query.trim().lowercase()
        return items.filter { item ->
            val lesson = item.lesson
            val matchesQuery = normalizedQuery.isEmpty() ||
                lesson.topic.lowercase().contains(normalizedQuery) ||
                lesson.discipline.lowercase().contains(normalizedQuery) ||
                lesson.baseScripture.lowercase().contains(normalizedQuery) ||
                lesson.guidingQuestion.lowercase().contains(normalizedQuery) ||
                lesson.prescribedReading.lowercase().contains(normalizedQuery) ||
                item.progress.personalNotes.lowercase().contains(normalizedQuery)

            val matchesDiscipline = criteria.discipline == null || lesson.discipline == criteria.discipline
            val matchesTrimester = criteria.trimester == null || lesson.trimester == criteria.trimester
            val matchesMonth = criteria.month == null || lesson.date.monthValue == criteria.month
            val matchesStatus = criteria.status == null || item.progress.status == criteria.status
            val matchesType = criteria.type == null || lesson.type == criteria.type

            matchesQuery && matchesDiscipline && matchesTrimester && matchesMonth && matchesStatus && matchesType
        }
    }
}

object BookFilterEngine {
    fun filter(
        books: List<TheologicalBook>,
        query: String,
        discipline: String?
    ): List<TheologicalBook> {
        val q = query.trim().lowercase()
        return books.filter { book ->
            val matchesDiscipline = discipline == null || book.discipline == discipline
            val matchesQuery = q.isEmpty() ||
                book.title.lowercase().contains(q) ||
                book.authors.lowercase().contains(q) ||
                book.discipline.lowercase().contains(q) ||
                book.publisher.lowercase().contains(q) ||
                book.planUsage.lowercase().contains(q)
            matchesDiscipline && matchesQuery
        }
    }
}
