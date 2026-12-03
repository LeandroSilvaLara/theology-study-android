package br.com.planoteologico2027.preview

import br.com.planoteologico2027.core.common.LessonFilterCriteria
import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.AcademicYearPhase
import br.com.planoteologico2027.core.model.Assignment
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.BookAcquisition
import br.com.planoteologico2027.core.model.BookIndexUnit
import br.com.planoteologico2027.core.model.CloudSyncState
import br.com.planoteologico2027.core.model.CurriculumMetadata
import br.com.planoteologico2027.core.model.Devotional
import br.com.planoteologico2027.core.model.DevotionalJournalEntry
import br.com.planoteologico2027.core.model.DevotionalProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.DisciplineProgressSummary
import br.com.planoteologico2027.core.model.Flashcard
import br.com.planoteologico2027.core.model.HighlightColor
import br.com.planoteologico2027.core.model.IndexVerificationCategory
import br.com.planoteologico2027.core.model.LearningAnalyticsSummary
import br.com.planoteologico2027.core.model.LearningMilestone
import br.com.planoteologico2027.core.model.Lesson
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.MonthlyProgressSummary
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.PersonalRescheduleItem
import br.com.planoteologico2027.core.model.QuizAttempt
import br.com.planoteologico2027.core.model.QuizOrigin
import br.com.planoteologico2027.core.model.QuizQuestion
import br.com.planoteologico2027.core.model.QuizQuestionType
import br.com.planoteologico2027.core.model.ReadingHighlight
import br.com.planoteologico2027.core.model.ReadingPreferences
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ReadmeEntry
import br.com.planoteologico2027.core.model.StudentOnboardingProfile
import br.com.planoteologico2027.core.model.StudySessionRecord
import br.com.planoteologico2027.core.model.TheologicalBook
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UserPreferences
import br.com.planoteologico2027.core.model.WeeklyGridEntry
import br.com.planoteologico2027.core.ui.TheologyCalendarMarker
import br.com.planoteologico2027.feature.calendar.CalendarScreenData
import br.com.planoteologico2027.feature.devotional.DevotionalScreenData
import br.com.planoteologico2027.feature.home.HomeDashboardData
import br.com.planoteologico2027.feature.lessons.FlashcardsScreenState
import br.com.planoteologico2027.feature.lessons.LessonsListData
import br.com.planoteologico2027.feature.lessons.LessonsMonthGroup
import br.com.planoteologico2027.feature.lessons.PomodoroTimerState
import br.com.planoteologico2027.feature.lessons.QuizzesScreenState
import br.com.planoteologico2027.feature.lessons.StudyModeScreenState
import br.com.planoteologico2027.feature.lessons.StudyTimerState
import br.com.planoteologico2027.feature.library.LibraryScreenData
import br.com.planoteologico2027.feature.library.LibraryTab
import br.com.planoteologico2027.feature.notes.NotesScreenData
import br.com.planoteologico2027.feature.progress.ProgressAnalyticsData
import br.com.planoteologico2027.feature.settings.SettingsScreenData
import java.time.LocalDate
import java.time.YearMonth

/**
 * Dados de exemplo utilizados EXCLUSIVAMENTE em Jetpack Compose @Preview.
 * Jamais referenciados por repositórios, ViewModels ou telas em produção.
 */
internal object PreviewSampleData {

    private const val SAMPLE_EPOCH = 1800000000000L

    val sampleLesson1 = LessonWithProgress(
        lesson = Lesson(
            id = "preview-aula-1",
            sequenceNumber = 1,
            date = LocalDate.of(2027, 1, 4),
            weekdayLabel = "Segunda-feira",
            trimester = "1º Trimestre",
            schedule = "19:30–21:00",
            discipline = "Introdução Bíblica & Hermenêutica",
            type = LessonType.AULA,
            lessonNumber = 1,
            topic = "Revelação, Inspiração e Autoridade das Escrituras",
            baseScripture = "2Tm 3.16-17; 2Pe 1.19-21",
            guidingQuestion = "Como a doutrina da inspiração orienta a leitura fiel do texto bíblico?",
            preparatoryReading = "Introdução à Hermenêutica Bíblica — Cap. 1",
            activity = "Mapeamento dos princípios histórico-gramaticais",
            script90Min = "15 min leitura · 45 min exposição · 20 min exercício · 10 min síntese",
            learningEvidence = "Resumo estruturado de 1 página sobre inspiração e cânon",
            prescribedReading = "Capítulo 1 (Seções 1.1–1.4)",
            trainingExercise = "Analisar 2Tm 3.16 em seu contexto literário e pastoral.",
            indexSourceAndNotes = "Índice editorial de exemplo para visualização de layout.",
            defaultStatus = LessonStatus.NAO_REALIZADA,
            defaultReadingStatus = ReadingStatus.NAO_INICIADO,
            defaultNotes = null
        ),
        progress = LessonProgress(
            lessonId = "preview-aula-1",
            status = LessonStatus.CONCLUIDA,
            readingStatus = ReadingStatus.CONCLUIDO,
            personalNotes = "A inspiração plenária sustenta a unidade redentiva das Escrituras.",
            studySecondsLogged = 5400L,
            updatedAtEpochMillis = SAMPLE_EPOCH
        )
    )

    val sampleLesson2 = LessonWithProgress(
        lesson = sampleLesson1.lesson.copy(
            id = "preview-aula-2",
            sequenceNumber = 2,
            date = LocalDate.of(2027, 1, 5),
            weekdayLabel = "Terça-feira",
            discipline = "Teologia Sistemática",
            lessonNumber = 2,
            topic = "Doutrina de Deus: Atributos Incomunicáveis e Comunicáveis",
            baseScripture = "Êx 3.14; Sl 139.1-18"
        ),
        progress = LessonProgress(
            lessonId = "preview-aula-2",
            status = LessonStatus.PARCIAL,
            readingStatus = ReadingStatus.EM_ANDAMENTO,
            personalNotes = "",
            studySecondsLogged = 1800L,
            updatedAtEpochMillis = SAMPLE_EPOCH
        )
    )

    val sampleDevotional = DevotionalWithProgress(
        devotional = Devotional(
            id = "preview-dev-1",
            dayOfYear = 4,
            date = LocalDate.of(2027, 1, 4),
            weekdayLabel = "Segunda-feira",
            monthlyThemeBlock = "Janeiro · Criação, Aliança e Reverência",
            annualBibleReading = "Gênesis 10–12",
            devotionalReading = "Salmo 19.1-14 — Os céus proclamam a glória de Deus e a Lei do Senhor restaura a alma.",
            meditationAndPrayerGuide = "Medite na fidelidade da promessa a Abraão e ore por constância na vocação acadêmica."
        ),
        progress = DevotionalProgress(
            devotionalId = "preview-dev-1",
            completed = true,
            personalRecord = "Gratidão pela clareza da Palavra no início da semana.",
            answeredPrayer = "Paz e disciplina para organizar o horário noturno de estudos.",
            updatedAtEpochMillis = SAMPLE_EPOCH
        )
    )

    val sampleAssignment = AssignmentWithProgress(
        assignment = Assignment(
            id = "preview-ent-1",
            sequenceNumber = 1,
            date = LocalDate.of(2027, 1, 29),
            discipline = "Introdução Bíblica & Hermenêutica",
            description = "Fichamento crítico sobre cânon e método histórico-gramatical",
            criteria = "Fidelidade textual, clareza argumentativa e aplicação exegética",
            associatedModel = "Modelo de Fichamento Teológico"
        ),
        progress = AssignmentProgress(
            assignmentId = "preview-ent-1",
            status = AssignmentStatus.PENDENTE,
            grade = null,
            observations = "",
            updatedAtEpochMillis = SAMPLE_EPOCH
        )
    )

    val sampleWeeklyGrid = listOf(
        WeeklyGridEntry("wg-1", "Segunda-feira", "19:30–21:00", "Introdução Bíblica & Hermenêutica", "Anual", 48, 72.0),
        WeeklyGridEntry("wg-2", "Terça-feira", "19:30–21:00", "Teologia Sistemática", "Anual", 48, 72.0),
        WeeklyGridEntry("wg-3", "Quarta-feira", "19:30–21:00", "História da Igreja", "Anual", 48, 72.0)
    )

    val sampleReport = AcademicProgressReport(
        totalEncounters = 261,
        completedEncounters = 42,
        partialEncounters = 6,
        totalRegularLessons = 241,
        completedRegularLessons = 39,
        totalReviews = 20,
        completedReviews = 3,
        completedReadings = 38,
        totalDevotionals = 365,
        completedDevotionals = 64,
        totalAssignments = 38,
        deliveredAssignments = 5,
        pendingAssignments = 33,
        averageGrade = 9.2,
        gradedAssignmentsCount = 5,
        overallAnnualFraction = 0.17f,
        disciplineSummaries = listOf(
            DisciplineProgressSummary("Introdução Bíblica & Hermenêutica", 48, 12, 2, 10),
            DisciplineProgressSummary("Teologia Sistemática", 48, 10, 1, 9),
            DisciplineProgressSummary("História da Igreja", 48, 8, 1, 8)
        ),
        monthlySummaries = listOf(
            MonthlyProgressSummary(1, "Jan", 21, 21, 31, 31),
            MonthlyProgressSummary(2, "Fev", 20, 18, 28, 28),
            MonthlyProgressSummary(3, "Mar", 23, 3, 31, 5)
        )
    )

    val sampleAnalytics = LearningAnalyticsSummary(
        totalStudyHours = 36.5,
        dailyAverageMinutes = 78.0,
        weeklyAverageHours = 7.5,
        studyStreakDays = 14,
        longestStreakDays = 21,
        weeklyActivityHoursByDay = listOf(
            "Seg" to 1.5,
            "Ter" to 1.5,
            "Qua" to 2.0,
            "Qui" to 1.0,
            "Sex" to 1.5,
            "Sáb" to 0.5,
            "Dom" to 0.5
        ),
        completionRatePercent = 16,
        weeklyGoalCompletionPercent = 100,
        quizAveragePercent = 88f,
        flashcardRetentionPercent = 91,
        topicsNeedingReview = listOf("Teologia Sistemática · Atributos de Deus", "História da Igreja · Concílio de Niceia"),
        estimatedCompletionDate = LocalDate.of(2027, 12, 18),
        estimationDisclaimer = "Estimativa calculada sobre seu ritmo recente; não substitui o calendário oficial de 2027.",
        milestones = listOf(
            LearningMilestone("m1", "Primeiro Mês Firme", "Conclua 20 encontros", true, 1f, "20/20"),
            LearningMilestone("m2", "50 Horas de Estudo", "Acumule 50h em sessões reais", false, 0.73f, "36.5h/50h")
        ),
        personalCertificateEligible = false
    )

    val samplePreferences = UserPreferences(
        themeMode = ThemeMode.LIGHT,
        readingFontScale = 1.0f,
        readingPreferences = ReadingPreferences(
            readingTheme = ReadingTheme.LIGHT,
            fontScale = 1.0f,
            lineHeightMultiplier = 1.2f,
            hapticsEnabled = true
        ),
        onboardingProfile = StudentOnboardingProfile(
            displayName = "Lucas",
            learningGoal = "Aprofundar exegese e teologia sistemática em 2027",
            preferredStudyTime = "19:30–21:00",
            dailyStudyGoalMinutes = 90,
            weeklyStudyDays = setOf(1, 2, 3, 4, 5),
            weeklyGoalEncounters = 5,
            onboardingCompleted = true
        )
    )

    val homeData = HomeDashboardData(
        displayName = "Lucas",
        greeting = "Boa noite",
        formattedToday = "Segunda-feira, 4 de janeiro de 2027",
        academicPhase = AcademicYearPhase.IN_2027,
        phaseNotice = null,
        report = sampleReport,
        resumeLesson = sampleLesson1,
        nextLesson = sampleLesson2,
        todayDevotional = sampleDevotional,
        upcomingAssignments = listOf(sampleAssignment),
        overdueLessonsCount = 0,
        overdueAssignmentsCount = 0,
        totalStudyHours = 36.5,
        studyStreakDays = 14,
        dueFlashcardsCount = 4,
        weeklyGrid = sampleWeeklyGrid
    )

    val lessonsListData = LessonsListData(
        criteria = LessonFilterCriteria(),
        availableDisciplines = listOf("Introdução Bíblica & Hermenêutica", "Teologia Sistemática", "História da Igreja"),
        availableTrimesters = listOf("1º Trimestre", "2º Trimestre", "3º Trimestre", "4º Trimestre"),
        totalCount = 261,
        filteredCount = 2,
        completedCount = 42,
        groupedByMonth = listOf(
            LessonsMonthGroup(1, "Janeiro de 2027", listOf(sampleLesson1, sampleLesson2))
        )
    )

    val lessonTimerState = StudyTimerState(running = true, sessionSeconds = 1245L)

    fun devotionalData(readingTheme: ReadingTheme = ReadingTheme.LIGHT, fontScale: Float = 1.0f) = DevotionalScreenData(
        allDevotionals = listOf(sampleDevotional),
        selectedIndex = 0,
        selected = sampleDevotional,
        completedCount = 64,
        totalCount = 365,
        readingPreferences = ReadingPreferences(
            readingTheme = readingTheme,
            fontScale = fontScale,
            lineHeightMultiplier = 1.25f,
            hapticsEnabled = true
        ),
        immersiveMode = readingTheme == ReadingTheme.SEPIA,
        highlights = listOf(
            ReadingHighlight(
                id = "hl-1",
                entityType = NoteEntityType.DEVOTIONAL,
                entityId = "preview-dev-1",
                excerpt = "Os céus proclamam a glória de Deus",
                color = HighlightColor.GOLD,
                isBookmark = true,
                note = "Relacionar com Romanos 1.20",
                createdAtEpochMillis = SAMPLE_EPOCH
            )
        ),
        journalEntries = listOf(
            DevotionalJournalEntry(
                id = "dj-1",
                devotionalId = "preview-dev-1",
                date = LocalDate.of(2027, 1, 4),
                reflection = "A fidelidade da aliança sustenta o estudo disciplinado.",
                prayerRequest = "Sabedoria nas leituras de hermenêutica.",
                answeredPrayer = "Organização da rotina noturna.",
                isFavorite = true,
                updatedAtEpochMillis = SAMPLE_EPOCH
            )
        ),
        diaryQuery = "",
        diaryFavoritesOnly = false
    )

    val calendarData = CalendarScreenData(
        currentMonth = YearMonth.of(2027, 1),
        selectedDate = LocalDate.of(2027, 1, 4),
        dayMarkers = mapOf(
            LocalDate.of(2027, 1, 4) to TheologyCalendarMarker(hasPrimaryEvent = true, hasSecondaryEvent = true, isCompleted = true),
            LocalDate.of(2027, 1, 5) to TheologyCalendarMarker(hasPrimaryEvent = true),
            LocalDate.of(2027, 1, 29) to TheologyCalendarMarker(hasAlertEvent = true)
        ),
        selectedLessons = listOf(sampleLesson1),
        selectedDevotional = sampleDevotional,
        selectedAssignments = listOf(sampleAssignment),
        weeklyGrid = sampleWeeklyGrid,
        overdueLessons = listOf(sampleLesson2),
        personalReschedules = listOf(
            PersonalRescheduleItem(
                id = "res-1",
                lessonId = "preview-aula-2",
                officialDate = LocalDate.of(2027, 1, 5),
                personalTargetDate = LocalDate.of(2027, 1, 7),
                reason = "Reagendamento pessoal de revisão",
                isRecoveryPlan = true,
                updatedAtEpochMillis = SAMPLE_EPOCH
            )
        ),
        lessonsById = mapOf("preview-aula-1" to sampleLesson1, "preview-aula-2" to sampleLesson2),
        dailyGoalMinutes = 90,
        weeklyGoalEncounters = 5
    )

    val libraryData = LibraryScreenData(
        selectedTab = LibraryTab.BOOKS,
        query = "",
        selectedDiscipline = null,
        disciplines = listOf("Introdução Bíblica & Hermenêutica", "Teologia Sistemática"),
        books = listOf(
            TheologicalBook(
                id = "book-1",
                discipline = "Introdução Bíblica & Hermenêutica",
                readingOrder = 1,
                title = "Introdução à Hermenêutica Bíblica",
                authors = "Walter C. Kaiser Jr. & Moisés Silva",
                ownershipLocation = "Acervo principal",
                planUsage = "Base do 1º Trimestre",
                studyLevel = "Fundamental",
                curriculumRole = "Obra principal",
                publisher = "Cultura Cristã",
                confirmationSource = "Índice confirmado"
            )
        ),
        indexes = listOf(
            BookIndexUnit(
                id = "idx-1",
                discipline = "Introdução Bíblica & Hermenêutica",
                bookAndAuthor = "Introdução à Hermenêutica Bíblica — Kaiser & Silva",
                unit = "Cap. 1",
                contentTitle = "O significado do significado",
                initialPage = "19",
                rawStatus = "Confirmado",
                verificationCategory = IndexVerificationCategory.CONFIRMADO,
                editionObservation = "Edição revisada",
                publicSource = null
            )
        ),
        acquisitions = listOf(
            BookAcquisition(
                id = "acq-1",
                priority = "Alta",
                title = "Teologia Sistemática",
                authors = "Louis Berkhof",
                publisher = "Cultura Cristã",
                minObservedPriceBrl = 149.90,
                maxCatalogPriceBrl = 199.90,
                observedRangeText = "R$ 149,90 – R$ 199,90",
                whenToUse = "1º e 2º Trimestres",
                academicPurpose = "Referência dogmática principal",
                consultedRetailers = "Catálogo editorial",
                historicalVerificationNote = "Preço de referência histórico."
            )
        ),
        totalBooksCount = 109,
        totalIndexesCount = 225
    )

    val notesData = NotesScreenData(
        query = "",
        selectedType = null,
        favoritesOnly = false,
        selectedTag = null,
        availableTags = listOf("hermeneutica", "exegese", "canon"),
        notes = listOf(
            PersonalNote(
                id = "note-1",
                title = "Princípio histórico-gramatical em 2Tm 3.16",
                content = "Toda Escritura é soprada por Deus e útil para o ensino, repreensão, correção e instrução na justiça.",
                entityType = NoteEntityType.LESSON,
                entityId = "preview-aula-1",
                entityLabel = "Introdução Bíblica",
                createdAtEpochMillis = SAMPLE_EPOCH,
                updatedAtEpochMillis = SAMPLE_EPOCH,
                discipline = "Introdução Bíblica & Hermenêutica",
                tags = listOf("hermeneutica", "exegese"),
                scriptureReference = "2Tm 3.16-17",
                bookReference = "Kaiser & Silva, Cap. 1",
                isFavorite = true
            )
        ),
        totalCount = 1
    )

    val flashcardsData = FlashcardsScreenState(
        selectedDiscipline = null,
        disciplines = listOf("Introdução Bíblica & Hermenêutica", "Teologia Sistemática"),
        allCards = listOf(
            Flashcard(
                id = "fc-1",
                discipline = "Introdução Bíblica & Hermenêutica",
                front = "O que define o método histórico-gramatical?",
                back = "Interpretar o texto conforme sua gramática, gênero literário e contexto histórico original.",
                sourceNoteId = "note-1",
                easeFactor = 2.5,
                intervalDays = 6,
                repetitions = 2,
                nextReviewDate = LocalDate.of(2027, 1, 4),
                totalReviews = 4,
                correctReviews = 4,
                createdAtEpochMillis = SAMPLE_EPOCH,
                updatedAtEpochMillis = SAMPLE_EPOCH
            )
        ),
        dueCards = listOf(
            Flashcard(
                id = "fc-1",
                discipline = "Introdução Bíblica & Hermenêutica",
                front = "O que define o método histórico-gramatical?",
                back = "Interpretar o texto conforme sua gramática, gênero literário e contexto histórico original.",
                sourceNoteId = "note-1",
                easeFactor = 2.5,
                intervalDays = 6,
                repetitions = 2,
                nextReviewDate = LocalDate.of(2027, 1, 4),
                totalReviews = 4,
                correctReviews = 4,
                createdAtEpochMillis = SAMPLE_EPOCH,
                updatedAtEpochMillis = SAMPLE_EPOCH
            )
        ),
        retentionPercent = 91
    )

    val quizzesData = QuizzesScreenState(
        selectedDiscipline = null,
        disciplines = listOf("Introdução Bíblica & Hermenêutica", "Teologia Sistemática"),
        personalQuestions = listOf(
            QuizQuestion(
                id = "q-1",
                discipline = "Introdução Bíblica & Hermenêutica",
                origin = QuizOrigin.PERSONAL,
                type = QuizQuestionType.MULTIPLE_CHOICE,
                prompt = "Qual é o objetivo central da exegese bíblica?",
                options = listOf(
                    "Extrair o sentido pretendido pelo autor no contexto original",
                    "Projetar sentidos alheios ao texto",
                    "Substituir a leitura canônica por alegoria livre"
                ),
                correctOptionIndex = 0,
                createdAtEpochMillis = SAMPLE_EPOCH
            )
        ),
        officialAssignmentPromptsCount = 38,
        attempts = listOf(
            QuizAttempt(
                id = "att-1",
                discipline = "Introdução Bíblica & Hermenêutica",
                origin = QuizOrigin.PERSONAL,
                totalQuestions = 5,
                correctCount = 5,
                scorePercent = 100f,
                attemptedAtEpochMillis = SAMPLE_EPOCH,
                reviewSummary = "5/5 acertos em exercício pessoal"
            )
        )
    )

    val studyModeData = StudyModeScreenState(
        timer = PomodoroTimerState(
            running = true,
            isBreakPhase = false,
            workMinutes = 25,
            breakMinutes = 5,
            remainingSeconds = 18 * 60L + 42L,
            totalFocusSecondsLogged = 1500L,
            completedPomodoros = 1,
            selectedDiscipline = "Teologia Sistemática"
        ),
        disciplines = listOf("Introdução Bíblica & Hermenêutica", "Teologia Sistemática", "História da Igreja"),
        lessons = listOf(sampleLesson1, sampleLesson2),
        history = listOf(
            StudySessionRecord(
                id = "sess-1",
                discipline = "Teologia Sistemática",
                lessonId = "preview-aula-2",
                lessonTitle = "Doutrina de Deus",
                startedAtEpochMillis = SAMPLE_EPOCH,
                durationSeconds = 3000L,
                pomodoroWorkMinutes = 25,
                pomodoroBreakMinutes = 5,
                completedPomodoros = 2
            )
        )
    )

    val progressAnalyticsData = ProgressAnalyticsData(
        studentName = "Lucas",
        report = sampleReport,
        analytics = sampleAnalytics
    )

    val settingsData = SettingsScreenData(
        preferences = samplePreferences,
        metadata = CurriculumMetadata(
            sourceFile = "planData.json",
            sourceWorkbookVersion = "2027.1",
            dataPolicy = "Currículo oficial preservado sem abas pessoais",
            curriculumSchemaVersion = 2,
            importedAtEpochMillis = SAMPLE_EPOCH
        ),
        readmeEntries = listOf(
            ReadmeEntry("rm-1", "Modo 100% Offline", "Todas as funcionalidades essenciais operam sem internet.")
        ),
        methodSources = emptyList(),
        syncState = CloudSyncState.NotConfigured,
        pendingSyncCount = 0
    )
}
