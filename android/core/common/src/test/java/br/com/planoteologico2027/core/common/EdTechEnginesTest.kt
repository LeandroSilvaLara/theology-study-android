package br.com.planoteologico2027.core.common

import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.BackupAssignmentProgressDto
import br.com.planoteologico2027.core.model.BackupFlashcardDto
import br.com.planoteologico2027.core.model.BackupLessonProgressDto
import br.com.planoteologico2027.core.model.DevotionalJournalEntry
import br.com.planoteologico2027.core.model.Flashcard
import br.com.planoteologico2027.core.model.FlashcardDifficulty
import br.com.planoteologico2027.core.model.Lesson
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.StudySessionRecord
import br.com.planoteologico2027.core.model.UserBackupEnvelope
import com.google.common.truth.Truth.assertThat
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneOffset

class EdTechEnginesTest {

    private fun sampleLesson(
        id: String,
        date: LocalDate,
        status: LessonStatus = LessonStatus.NAO_REALIZADA
    ): LessonWithProgress {
        return LessonWithProgress(
            lesson = Lesson(
                id = id,
                sequenceNumber = 1,
                date = date,
                weekdayLabel = "Segunda-feira",
                trimester = "1º Trimestre",
                schedule = "19:30–21:00",
                discipline = "Hermenêutica bíblica",
                type = LessonType.AULA,
                lessonNumber = 1,
                topic = "Tema $id",
                baseScripture = "Ne 8:1-8",
                guidingQuestion = "Como interpretar o texto em seu contexto?",
                preparatoryReading = "Introdução à hermenêutica",
                activity = "Leitura dirigida",
                script90Min = "20m leitura + 40m estudo + 30m síntese",
                learningEvidence = "Síntese escrita",
                prescribedReading = "Cap. 1",
                trainingExercise = "Aplicar método histórico-gramatical",
                indexSourceAndNotes = "Índice confirmado",
                defaultStatus = LessonStatus.NAO_REALIZADA,
                defaultReadingStatus = ReadingStatus.NAO_INICIADO,
                defaultNotes = null
            ),
            progress = LessonProgress(
                lessonId = id,
                status = status,
                readingStatus = if (status == LessonStatus.CONCLUIDA) ReadingStatus.CONCLUIDO else ReadingStatus.NAO_INICIADO,
                studySecondsLogged = if (status == LessonStatus.CONCLUIDA) 3600L else 0L,
                updatedAtEpochMillis = date.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli()
            )
        )
    }

    @Test
    fun sm2EngineRespectsIntervalsAndMinEaseFloor() {
        val baseDate = LocalDate.of(2027, 2, 1)
        val initial = Flashcard(
            id = "fc-1",
            discipline = "Grego bíblico",
            front = "λóγος",
            back = "Palavra, razão, discurso",
            nextReviewDate = baseDate
        )

        val firstGood = SpacedRepetitionEngine.review(initial, FlashcardDifficulty.GOOD, baseDate)
        assertThat(firstGood.repetitions).isEqualTo(1)
        assertThat(firstGood.intervalDays).isEqualTo(1)
        assertThat(firstGood.nextReviewDate).isEqualTo(LocalDate.of(2027, 2, 2))

        val secondGood = SpacedRepetitionEngine.review(firstGood, FlashcardDifficulty.GOOD, LocalDate.of(2027, 2, 2))
        assertThat(secondGood.repetitions).isEqualTo(2)
        assertThat(secondGood.intervalDays).isEqualTo(6)
        assertThat(secondGood.nextReviewDate).isEqualTo(LocalDate.of(2027, 2, 8))

        // Falhas repetidas não podem derrubar easeFactor abaixo de 1.3
        var struggled = secondGood
        repeat(10) {
            struggled = SpacedRepetitionEngine.review(struggled, FlashcardDifficulty.AGAIN, LocalDate.of(2027, 2, 8))
        }
        assertThat(struggled.repetitions).isEqualTo(0)
        assertThat(struggled.intervalDays).isEqualTo(1)
        assertThat(struggled.easeFactor).isAtLeast(1.3)
    }

    @Test
    fun adaptivePlannerPreservesOfficial2027DatesAndRespectsAllowedDays() {
        val overdue = listOf(
            sampleLesson("L1", LocalDate.of(2027, 1, 4)),
            sampleLesson("L2", LocalDate.of(2027, 1, 5)),
            sampleLesson("L3", LocalDate.of(2027, 1, 6))
        )
        // Somente terça (2) e quinta (4), 1 encontro por dia, começando em segunda 2027-02-01
        val plan = AdaptivePlannerEngine.generateRecoveryPlan(
            overdueLessons = overdue,
            startDate = LocalDate.of(2027, 2, 1),
            allowedDaysOfWeek = setOf(2, 4),
            maxEncountersPerDay = 1
        )

        assertThat(plan).hasSize(3)
        assertThat(plan[0].officialDate).isEqualTo(LocalDate.of(2027, 1, 4))
        assertThat(plan[0].personalTargetDate).isEqualTo(LocalDate.of(2027, 2, 2)) // Terça
        assertThat(plan[1].officialDate).isEqualTo(LocalDate.of(2027, 1, 5))
        assertThat(plan[1].personalTargetDate).isEqualTo(LocalDate.of(2027, 2, 4)) // Quinta
        assertThat(plan[2].personalTargetDate).isEqualTo(LocalDate.of(2027, 2, 9)) // Próxima terça
    }

    @Test
    fun learningAnalyticsComputesStreaksAndExplicitDisclaimer() {
        val today = LocalDate.of(2027, 1, 10)
        val dates = listOf(
            LocalDate.of(2027, 1, 1),
            LocalDate.of(2027, 1, 2),
            LocalDate.of(2027, 1, 8),
            LocalDate.of(2027, 1, 9),
            LocalDate.of(2027, 1, 10)
        )
        val (current, longest) = LearningAnalyticsEngine.computeStreaks(dates, today)
        assertThat(current).isEqualTo(3)
        assertThat(longest).isEqualTo(3)

        val lessons = listOf(
            sampleLesson("L1", LocalDate.of(2027, 1, 8), LessonStatus.CONCLUIDA),
            sampleLesson("L2", LocalDate.of(2027, 1, 9), LessonStatus.CONCLUIDA),
            sampleLesson("L3", LocalDate.of(2027, 1, 10), LessonStatus.CONCLUIDA)
        )
        val report = AcademicProgressReport(
            totalEncounters = 261,
            completedEncounters = 3,
            partialEncounters = 0,
            totalRegularLessons = 241,
            completedRegularLessons = 3,
            totalReviews = 20,
            completedReviews = 0,
            completedReadings = 3,
            totalDevotionals = 365,
            completedDevotionals = 10,
            totalAssignments = 38,
            deliveredAssignments = 1,
            pendingAssignments = 37,
            averageGrade = 9.0,
            gradedAssignmentsCount = 1,
            overallAnnualFraction = 0.02f,
            disciplineSummaries = emptyList(),
            monthlySummaries = emptyList()
        )
        val sessions = listOf(
            StudySessionRecord(
                id = "s-1",
                discipline = "Hermenêutica bíblica",
                lessonId = "L3",
                lessonTitle = "Tema L3",
                startedAtEpochMillis = today.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli(),
                durationSeconds = 3600L
            )
        )

        val summary = LearningAnalyticsEngine.calculate(
            report = report,
            lessons = lessons,
            sessions = sessions,
            flashcards = emptyList(),
            quizAttempts = emptyList(),
            weeklyGoalEncounters = 5,
            today = today
        )

        assertThat(summary.estimatedCompletionDate).isNotNull()
        assertThat(summary.estimationDisclaimer).contains("projeção")
        assertThat(summary.personalCertificateEligible).isFalse()
    }

    @Test
    fun backupPreflightValidatorRejectsCorruptedSchemaGradesAndDates() {
        val invalid = UserBackupEnvelope(
            schemaVersion = 99,
            appVersion = "1.0.0",
            exportedAtEpochMillis = 1L,
            sourceWorkbookVersion = "2027",
            lessons = listOf(
                BackupLessonProgressDto(
                    lessonId = "",
                    status = "Sim",
                    readingStatus = "Concluído",
                    personalNotes = "",
                    studySecondsLogged = -10L,
                    updatedAtEpochMillis = 1L
                )
            ),
            devotionals = emptyList(),
            assignments = listOf(
                BackupAssignmentProgressDto(
                    assignmentId = "asg-1",
                    status = "Sim",
                    grade = 14.5,
                    observations = "",
                    updatedAtEpochMillis = 1L
                )
            ),
            notes = emptyList(),
            flashcards = listOf(
                BackupFlashcardDto(
                    id = "fc-bad",
                    discipline = "Grego",
                    front = "",
                    back = "verso",
                    nextReviewDateIso = "data-invalida"
                )
            )
        )

        val errors = BackupPreflightValidator.validate(invalid)
        assertThat(errors.size).isAtLeast(5)
    }

    @Test
    fun exportDataFormatterGeneratesValidCsvMarkdownAndReportLines() {
        val lessons = listOf(sampleLesson("L1", LocalDate.of(2027, 1, 4), LessonStatus.CONCLUIDA))
        val csv = ExportDataFormatter.formatStudyHistoryCsv(lessons, emptyList())
        assertThat(csv).contains("tipo,data,disciplina,titulo,status,leitura,minutos_estudados")
        assertThat(csv).contains("\"Hermenêutica bíblica\"")

        val notesMd = ExportDataFormatter.formatNotesMarkdown(
            listOf(
                PersonalNote(
                    id = "n1",
                    title = "Exegese de Romanos 8",
                    content = "Conteúdo analítico pessoal",
                    entityType = NoteEntityType.LESSON,
                    entityId = "L1",
                    entityLabel = "Aula 1",
                    createdAtEpochMillis = 100L,
                    updatedAtEpochMillis = 200L,
                    discipline = "Novo Testamento",
                    tags = listOf("soteriologia"),
                    scriptureReference = "Rm 8:1-4",
                    isFavorite = true
                )
            )
        )
        assertThat(notesMd).contains("# Caderno Teológico")
        assertThat(notesMd).contains("#soteriologia")
        assertThat(notesMd).contains("Rm 8:1-4")

        val diaryMd = ExportDataFormatter.formatDevotionalDiaryMarkdown(
            listOf(
                DevotionalJournalEntry(
                    id = "dj-1",
                    devotionalId = "dev-001",
                    date = LocalDate.of(2027, 1, 1),
                    reflection = "Meditação pessoal",
                    prayerRequest = "Sabedoria nos estudos",
                    answeredPrayer = "Paz no coração"
                )
            )
        )
        assertThat(diaryMd).contains("Diário Devocional Privado")
        assertThat(diaryMd).contains("Sabedoria nos estudos")
    }
}
