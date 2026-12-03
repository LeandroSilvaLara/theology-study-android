package br.com.planoteologico2027.core.common

import br.com.planoteologico2027.core.model.AcademicYearPhase
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.DevotionalProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.ReadingStatus
import com.google.common.truth.Truth.assertThat
import org.junit.Test
import java.io.File
import java.time.LocalDate

class CurriculumAndCalculatorsTest {

    private fun loadOfficialPlanJson(): String {
        val candidates = listOf(
            File("app/src/main/assets/planData.json"),
            File("../app/src/main/assets/planData.json"),
            File("../../app/src/main/assets/planData.json")
        )
        val file = candidates.firstOrNull { it.exists() }
            ?: error("Arquivo oficial planData.json não localizado para teste de integridade.")
        return file.readText(Charsets.UTF_8)
    }

    @Test
    fun excelSerialDateOrigin1899_12_30ConvertsAccurately() {
        assertThat(ExcelDateConverter.fromExcelSerial(46388.0)).isEqualTo(LocalDate.of(2027, 1, 1))
        assertThat(ExcelDateConverter.fromExcelSerial(46391.0)).isEqualTo(LocalDate.of(2027, 1, 4))
        assertThat(ExcelDateConverter.fromExcelSerial(46752.0)).isEqualTo(LocalDate.of(2027, 12, 31))
        assertThat(ExcelDateConverter.parseFlexible("01/01/2027")).isEqualTo(LocalDate.of(2027, 1, 1))
        assertThat(ExcelDateConverter.parseFlexible("2027-12-31")).isEqualTo(LocalDate.of(2027, 12, 31))
    }

    @Test
    fun officialCurriculumIntegrityMatchesAllExactCounts() {
        val parser = CurriculumJsonParser()
        val parsed = parser.parse(loadOfficialPlanJson())
        val report = parser.validateIntegrity(parsed)

        assertThat(report.isValid).isTrue()
        assertThat(report.totalEncounters).isEqualTo(261)
        assertThat(report.regularLessons).isEqualTo(241)
        assertThat(report.reviewLessons).isEqualTo(20)
        assertThat(report.devotionals).isEqualTo(365)
        assertThat(report.books).isEqualTo(109)
        assertThat(report.bookIndexUnits).isEqualTo(225)
        assertThat(report.assignments).isEqualTo(38)
        assertThat(parsed.weeklyGrid).isNotEmpty()
        assertThat(parsed.methodSources).isNotEmpty()
        assertThat(parsed.modelSections).hasSize(4)
        assertThat(parsed.acquisitions).hasSize(10)
    }

    @Test
    fun gradeValidatorEnforcesZeroToTenRange() {
        assertThat(GradeValidator.validateInput("")).isEqualTo(GradeValidator.GradeValidationResult.Valid(null))
        assertThat(GradeValidator.validateInput("8,5")).isEqualTo(GradeValidator.GradeValidationResult.Valid(8.5))
        assertThat(GradeValidator.validateInput("10")).isEqualTo(GradeValidator.GradeValidationResult.Valid(10.0))
        assertThat(GradeValidator.validateInput("0")).isEqualTo(GradeValidator.GradeValidationResult.Valid(0.0))
        assertThat(GradeValidator.validateInput("-0.5")).isInstanceOf(GradeValidator.GradeValidationResult.Invalid::class.java)
        assertThat(GradeValidator.validateInput("10.1")).isInstanceOf(GradeValidator.GradeValidationResult.Invalid::class.java)
        assertThat(GradeValidator.validateInput("abc")).isInstanceOf(GradeValidator.GradeValidationResult.Invalid::class.java)
    }

    @Test
    fun progressCalculatorDoesNotCountPartialAsCompleted() {
        val parsed = CurriculumJsonParser().parse(loadOfficialPlanJson())
        val lessons = parsed.lessons.mapIndexed { idx, lesson ->
            val progress = when (idx) {
                0 -> LessonProgress(lesson.id, status = LessonStatus.CONCLUIDA, readingStatus = ReadingStatus.CONCLUIDO)
                1 -> LessonProgress(lesson.id, status = LessonStatus.PARCIAL, readingStatus = ReadingStatus.EM_ANDAMENTO)
                else -> LessonProgress(lesson.id)
            }
            LessonWithProgress(lesson, progress)
        }
        val devotionals = parsed.devotionals.mapIndexed { idx, dev ->
            DevotionalWithProgress(dev, DevotionalProgress(dev.id, completed = idx < 10))
        }
        val assignments = parsed.assignments.mapIndexed { idx, a ->
            val progress = when (idx) {
                0 -> AssignmentProgress(a.id, status = AssignmentStatus.ENTREGUE, grade = 9.0)
                1 -> AssignmentProgress(a.id, status = AssignmentStatus.PARCIAL, grade = 7.0)
                else -> AssignmentProgress(a.id)
            }
            AssignmentWithProgress(a, progress)
        }

        val report = ProgressCalculator.calculateReport(lessons, devotionals, assignments)
        assertThat(report.completedEncounters).isEqualTo(1)
        assertThat(report.partialEncounters).isEqualTo(1)
        assertThat(report.completedReadings).isEqualTo(1)
        assertThat(report.completedDevotionals).isEqualTo(10)
        assertThat(report.deliveredAssignments).isEqualTo(1)
        assertThat(report.pendingAssignments).isEqualTo(37)
        assertThat(report.averageGrade).isWithin(0.001).of(8.0)
    }

    @Test
    fun lessonFilterEngineFiltersByDisciplineTypeAndQuery() {
        val parsed = CurriculumJsonParser().parse(loadOfficialPlanJson())
        val items = parsed.lessons.map { LessonWithProgress(it, LessonProgress(it.id)) }

        val reviews = LessonFilterEngine.filter(items, LessonFilterCriteria(type = LessonType.REVISAO))
        assertThat(reviews).hasSize(20)

        val greekLessons = LessonFilterEngine.filter(items, LessonFilterCriteria(discipline = "Grego bíblico"))
        assertThat(greekLessons).isNotEmpty()
        assertThat(greekLessons.all { it.lesson.discipline == "Grego bíblico" }).isTrue()
    }

    @Test
    fun academicDateResolverHandlesBeforeDuringAndAfter2027() {
        val parsed = CurriculumJsonParser().parse(loadOfficialPlanJson())
        val lessons = parsed.lessons.map { LessonWithProgress(it, LessonProgress(it.id)) }

        assertThat(ExcelDateConverter.academicPhase(LocalDate.of(2026, 12, 1))).isEqualTo(AcademicYearPhase.BEFORE_2027)
        assertThat(AcademicDateResolver.overdueLessons(lessons, LocalDate.of(2026, 12, 1))).isEmpty()
        assertThat(AcademicDateResolver.nextScheduledLesson(lessons, LocalDate.of(2026, 12, 1))?.lesson?.date)
            .isEqualTo(LocalDate.of(2027, 1, 1))

        assertThat(ExcelDateConverter.academicPhase(LocalDate.of(2027, 6, 15))).isEqualTo(AcademicYearPhase.IN_2027)
        assertThat(ExcelDateConverter.academicPhase(LocalDate.of(2028, 1, 10))).isEqualTo(AcademicYearPhase.AFTER_2027)
    }
}
