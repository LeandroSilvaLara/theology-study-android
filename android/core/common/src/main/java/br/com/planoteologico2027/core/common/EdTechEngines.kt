package br.com.planoteologico2027.core.common

import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.DevotionalJournalEntry
import br.com.planoteologico2027.core.model.Flashcard
import br.com.planoteologico2027.core.model.FlashcardDifficulty
import br.com.planoteologico2027.core.model.LearningAnalyticsSummary
import br.com.planoteologico2027.core.model.LearningMilestone
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonWithProgress
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.PersonalRescheduleItem
import br.com.planoteologico2027.core.model.QuizAttempt
import br.com.planoteologico2027.core.model.StudySessionRecord
import br.com.planoteologico2027.core.model.UserBackupEnvelope
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Algoritmo SM-2 adaptado para revisão espaçada de flashcards teológicos.
 */
object SpacedRepetitionEngine {
    private const val MIN_EASE_FACTOR = 1.3

    fun review(
        card: Flashcard,
        difficulty: FlashcardDifficulty,
        reviewDate: LocalDate,
        nowEpochMillis: Long = System.currentTimeMillis()
    ): Flashcard {
        val q = difficulty.qualityScore
        val isCorrect = q >= 3

        val nextRepetitions: Int
        val nextInterval: Int
        if (!isCorrect) {
            nextRepetitions = 0
            nextInterval = 1
        } else {
            nextRepetitions = card.repetitions + 1
            nextInterval = when (nextRepetitions) {
                1 -> 1
                2 -> 6
                else -> max(1, (card.intervalDays * card.easeFactor).roundToInt())
            }
        }

        val updatedEase = max(
            MIN_EASE_FACTOR,
            card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
        )

        return card.copy(
            easeFactor = updatedEase,
            intervalDays = nextInterval,
            repetitions = nextRepetitions,
            nextReviewDate = reviewDate.plusDays(nextInterval.toLong()),
            lastDifficulty = difficulty,
            totalReviews = card.totalReviews + 1,
            correctReviews = card.correctReviews + if (isCorrect) 1 else 0,
            updatedAtEpochMillis = nowEpochMillis
        )
    }

    fun dueCards(cards: List<Flashcard>, today: LocalDate): List<Flashcard> =
        cards.filter { !it.nextReviewDate.isAfter(today) }.sortedBy { it.nextReviewDate }

    fun averageRetentionPercent(cards: List<Flashcard>): Int {
        val reviewed = cards.filter { it.totalReviews > 0 }
        if (reviewed.isEmpty()) return 0
        val total = reviewed.sumOf { it.totalReviews }
        val correct = reviewed.sumOf { it.correctReviews }
        return if (total == 0) 0 else ((correct * 100.0) / total).roundToInt()
    }
}

/**
 * Motor de planejamento adaptativo que gera agendas pessoais de recuperação
 * preservando integralmente as datas oficiais do currículo 2027.
 */
object AdaptivePlannerEngine {

    fun generateRecoveryPlan(
        overdueLessons: List<LessonWithProgress>,
        startDate: LocalDate,
        allowedDaysOfWeek: Set<Int>,
        maxEncountersPerDay: Int = 1,
        nowEpochMillis: Long = System.currentTimeMillis()
    ): List<PersonalRescheduleItem> {
        if (overdueLessons.isEmpty()) return emptyList()
        val activeDays = allowedDaysOfWeek.ifEmpty { setOf(1, 2, 3, 4, 5) }
        val dailyCap = maxEncountersPerDay.coerceIn(1, 3)

        val result = mutableListOf<PersonalRescheduleItem>()
        var cursorDate = startDate
        var scheduledToday = 0

        overdueLessons.sortedBy { it.lesson.date }.forEach { item ->
            while (cursorDate.dayOfWeek.value !in activeDays || scheduledToday >= dailyCap) {
                cursorDate = cursorDate.plusDays(1)
                scheduledToday = 0
            }
            result += PersonalRescheduleItem(
                id = "reschedule-${item.lesson.id}",
                lessonId = item.lesson.id,
                officialDate = item.lesson.date,
                personalTargetDate = cursorDate,
                reason = "Agenda pessoal de recuperação",
                isRecoveryPlan = true,
                updatedAtEpochMillis = nowEpochMillis
            )
            scheduledToday++
        }
        return result
    }
}

/**
 * Analytics de aprendizagem 100% derivado de dados reais persistidos.
 * Diferencia explicitamente resultados alcançados de estimativas projetadas.
 */
object LearningAnalyticsEngine {

    fun calculate(
        report: AcademicProgressReport,
        lessons: List<LessonWithProgress>,
        sessions: List<StudySessionRecord>,
        flashcards: List<Flashcard>,
        quizAttempts: List<QuizAttempt>,
        weeklyGoalEncounters: Int,
        today: LocalDate
    ): LearningAnalyticsSummary {
        val sessionSeconds = sessions.sumOf { it.durationSeconds }
        val lessonLoggedSeconds = lessons.sumOf { it.progress.studySecondsLogged }
        val totalSeconds = max(sessionSeconds, lessonLoggedSeconds)
        val totalHours = totalSeconds / 3600.0

        val studyDates = buildSet {
            sessions.forEach { s ->
                add(Instant.ofEpochMilli(s.startedAtEpochMillis).atZone(ZoneOffset.UTC).toLocalDate())
            }
            lessons.filter { it.progress.status == LessonStatus.CONCLUIDA && it.progress.updatedAtEpochMillis > 0L }
                .forEach { l ->
                    add(Instant.ofEpochMilli(l.progress.updatedAtEpochMillis).atZone(ZoneOffset.UTC).toLocalDate())
                }
        }.sorted()

        val activeDaysCount = studyDates.size
        val dailyAverageMinutes = if (activeDaysCount == 0) 0.0 else (totalSeconds / 60.0) / activeDaysCount
        val activeWeeks = max(1, (activeDaysCount + 6) / 7)
        val weeklyAverageHours = if (totalSeconds == 0L) 0.0 else totalHours / activeWeeks

        val (currentStreak, longestStreak) = computeStreaks(studyDates, today)

        val weekStart = today.minusDays((today.dayOfWeek.value - 1).toLong())
        val dayLabels = listOf("Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom")
        val weeklyHoursByDay = (0..6).map { offset ->
            val targetDate = weekStart.plusDays(offset.toLong())
            val secondsOnDay = sessions.filter {
                Instant.ofEpochMilli(it.startedAtEpochMillis).atZone(ZoneOffset.UTC).toLocalDate() == targetDate
            }.sumOf { it.durationSeconds }
            dayLabels[offset] to (secondsOnDay / 3600.0)
        }

        val completedThisWeek = lessons.count {
            it.progress.status == LessonStatus.CONCLUIDA &&
                it.progress.updatedAtEpochMillis > 0L &&
                !Instant.ofEpochMilli(it.progress.updatedAtEpochMillis).atZone(ZoneOffset.UTC).toLocalDate().isBefore(weekStart)
        }
        val weeklyGoalPct = if (weeklyGoalEncounters <= 0) 0 else ((completedThisWeek * 100) / weeklyGoalEncounters).coerceAtMost(100)

        val quizAvg = if (quizAttempts.isEmpty()) null else quizAttempts.map { it.scorePercent }.average().toFloat()
        val flashcardRetention = SpacedRepetitionEngine.averageRetentionPercent(flashcards)

        val topicsNeedingReview = buildList {
            lessons.filter { it.progress.status == LessonStatus.PARCIAL }
                .take(4)
                .forEach { add("${it.lesson.discipline}: ${it.lesson.topic}") }
            SpacedRepetitionEngine.dueCards(flashcards, today)
                .take(3)
                .forEach { add("Flashcard pendente (${it.discipline}): ${it.front}") }
        }

        val remainingEncounters = (report.totalEncounters - report.completedEncounters).coerceAtLeast(0)
        val estimatedDate = if (report.completedEncounters >= 3 && activeDaysCount > 0 && remainingEncounters > 0) {
            val pacePerDay = report.completedEncounters.toDouble() / activeDaysCount.toDouble()
            if (pacePerDay > 0.05) {
                val daysNeeded = (remainingEncounters / pacePerDay).roundToInt().coerceAtMost(1825)
                today.plusDays(daysNeeded.toLong())
            } else null
        } else null

        val disclaimer = if (estimatedDate != null) {
            "Previsão estimada com base no seu ritmo real recente (${report.completedEncounters} encontros em $activeDaysCount dia(s) ativos). Trata-se de projeção, não de garantia acadêmica."
        } else {
            "Conclua ao menos 3 encontros para gerar uma estimativa realista de conclusão."
        }

        val milestones = listOf(
            LearningMilestone(
                id = "ms_first_step",
                title = "Primeiro passo teológico",
                description = "Concluir o primeiro encontro do plano 2027",
                achieved = report.completedEncounters >= 1,
                progressFraction = (report.completedEncounters / 1f).coerceIn(0f, 1f),
                detailLabel = "${report.completedEncounters.coerceAtMost(1)}/1"
            ),
            LearningMilestone(
                id = "ms_quarter_plan",
                title = "Primeiro trimestre consolidado",
                description = "Concluir 65 encontros completos",
                achieved = report.completedEncounters >= 65,
                progressFraction = (report.completedEncounters / 65f).coerceIn(0f, 1f),
                detailLabel = "${report.completedEncounters.coerceAtMost(65)}/65"
            ),
            LearningMilestone(
                id = "ms_devotional_month",
                title = "Constância devocional",
                description = "Completar 30 devocionais diários",
                achieved = report.completedDevotionals >= 30,
                progressFraction = (report.completedDevotionals / 30f).coerceIn(0f, 1f),
                detailLabel = "${report.completedDevotionals.coerceAtMost(30)}/30"
            ),
            LearningMilestone(
                id = "ms_full_year",
                title = "Percurso 2027 completo",
                description = "Concluir os 261 encontros e as 38 entregas",
                achieved = report.completedEncounters >= 261 && report.deliveredAssignments >= 38,
                progressFraction = report.overallAnnualFraction,
                detailLabel = "${(report.overallAnnualFraction * 100f).toInt()}%"
            )
        )

        return LearningAnalyticsSummary(
            totalStudyHours = totalHours,
            dailyAverageMinutes = dailyAverageMinutes,
            weeklyAverageHours = weeklyAverageHours,
            studyStreakDays = currentStreak,
            longestStreakDays = longestStreak,
            weeklyActivityHoursByDay = weeklyHoursByDay,
            completionRatePercent = if (report.totalEncounters == 0) 0 else (report.completedEncounters * 100) / report.totalEncounters,
            weeklyGoalCompletionPercent = weeklyGoalPct,
            quizAveragePercent = quizAvg,
            flashcardRetentionPercent = flashcardRetention,
            topicsNeedingReview = topicsNeedingReview,
            estimatedCompletionDate = estimatedDate,
            estimationDisclaimer = disclaimer,
            milestones = milestones,
            personalCertificateEligible = report.completedEncounters >= 261 && report.deliveredAssignments >= 38
        )
    }

    internal fun computeStreaks(sortedUniqueDates: List<LocalDate>, today: LocalDate): Pair<Int, Int> {
        if (sortedUniqueDates.isEmpty()) return 0 to 0
        var longest = 1
        var running = 1
        for (i in 1 until sortedUniqueDates.size) {
            if (sortedUniqueDates[i] == sortedUniqueDates[i - 1].plusDays(1)) {
                running++
                if (running > longest) longest = running
            } else {
                running = 1
            }
        }
        val dateSet = sortedUniqueDates.toSet()
        var cursor = if (today in dateSet) today else today.minusDays(1)
        var current = 0
        while (cursor in dateSet) {
            current++
            cursor = cursor.minusDays(1)
        }
        return current to longest
    }
}

/**
 * Validacao pre-flight atomica de backup JSON antes de abrir transacao no Room.
 */
object BackupPreflightValidator {
    fun validate(envelope: UserBackupEnvelope): List<String> {
        val errors = mutableListOf<String>()
        if (envelope.schemaVersion < 1 || envelope.schemaVersion > 2) {
            errors += "Versão de esquema de backup não suportada: ${envelope.schemaVersion}."
        }
        envelope.lessons.forEach { item ->
            if (item.lessonId.isBlank()) errors += "Registro de aula sem identificador."
            if (item.studySecondsLogged < 0L) errors += "Tempo de estudo negativo em ${item.lessonId}."
        }
        envelope.devotionals.forEach { item ->
            if (item.devotionalId.isBlank()) errors += "Registro devocional sem identificador."
        }
        envelope.assignments.forEach { item ->
            if (item.assignmentId.isBlank()) errors += "Avaliação sem identificador."
            if (!GradeValidator.isValid(item.grade)) {
                errors += "Nota fora do intervalo 0 a 10 em ${item.assignmentId}."
            }
        }
        envelope.notes.forEach { note ->
            if (note.id.isBlank()) errors += "Anotação pessoal sem identificador."
        }
        envelope.flashcards.forEach { card ->
            if (card.id.isBlank() || card.front.isBlank()) errors += "Flashcard inválido (${card.id})."
            if (runCatching { LocalDate.parse(card.nextReviewDateIso) }.isFailure) {
                errors += "Data de revisão inválida no flashcard ${card.id}."
            }
        }
        envelope.reschedules.forEach { r ->
            if (runCatching { LocalDate.parse(r.officialDateIso) }.isFailure ||
                runCatching { LocalDate.parse(r.personalTargetDateIso) }.isFailure
            ) {
                errors += "Data inválida no reagendamento ${r.id}."
            }
        }
        envelope.studySessions.forEach { s ->
            if (s.id.isBlank()) errors += "Sessão de estudo sem identificador."
            if (s.durationSeconds < 0L) errors += "Duração negativa na sessão ${s.id}."
        }
        envelope.devotionalJournal.forEach { j ->
            if (j.id.isBlank()) errors += "Entrada do diário devocional sem identificador."
            if (runCatching { LocalDate.parse(j.dateIso) }.isFailure) {
                errors += "Data inválida no diário devocional ${j.id}."
            }
        }
        return errors
    }
}

/**
 * Exportadores puros e testáveis para CSV, Markdown e Relatório PDF.
 */
object ExportDataFormatter {

    fun formatStudyHistoryCsv(
        lessons: List<LessonWithProgress>,
        sessions: List<StudySessionRecord>
    ): String = buildString {
        appendLine("tipo,data,disciplina,titulo,status,leitura,minutos_estudados")
        lessons.filter { it.progress.status != LessonStatus.NAO_REALIZADA || it.progress.studySecondsLogged > 0L }
            .forEach { item ->
                val minutes = item.progress.studySecondsLogged / 60L
                appendLine(
                    listOf(
                        "Encontro",
                        item.lesson.date.toString(),
                        csvEscape(item.lesson.discipline),
                        csvEscape(item.lesson.topic),
                        csvEscape(item.progress.status.label),
                        csvEscape(item.progress.readingStatus.label),
                        minutes.toString()
                    ).joinToString(",")
                )
            }
        sessions.forEach { s ->
            val date = Instant.ofEpochMilli(s.startedAtEpochMillis).atZone(ZoneOffset.UTC).toLocalDate()
            appendLine(
                listOf(
                    "Sessao_Pomodoro",
                    date.toString(),
                    csvEscape(s.discipline),
                    csvEscape(s.lessonTitle ?: "Estudo livre"),
                    "Concluida",
                    "-",
                    (s.durationSeconds / 60L).toString()
                ).joinToString(",")
            )
        }
    }

    fun formatNotesMarkdown(notes: List<PersonalNote>): String = buildString {
        appendLine("# Caderno Teológico — Plano Teológico 2027")
        appendLine()
        if (notes.isEmpty()) {
            appendLine("_Nenhuma anotação registrada até o momento._")
            return@buildString
        }
        notes.filterNot { it.isDeleted }.forEach { note ->
            appendLine("## ${note.title}${if (note.isFavorite) " ★" else ""}")
            val meta = buildList {
                if (note.discipline.isNotBlank()) add("**Disciplina:** ${note.discipline}")
                if (note.scriptureReference.isNotBlank()) add("**Referência bíblica:** ${note.scriptureReference}")
                if (note.bookReference.isNotBlank()) add("**Livro:** ${note.bookReference}")
                if (note.tags.isNotEmpty()) add("**Tags:** ${note.tags.joinToString(", ") { "#$it" }}")
            }
            if (meta.isNotEmpty()) {
                appendLine(meta.joinToString(" · "))
                appendLine()
            }
            appendLine(note.content)
            appendLine()
            appendLine("---")
            appendLine()
        }
    }

    fun formatDevotionalDiaryMarkdown(entries: List<DevotionalJournalEntry>): String = buildString {
        appendLine("# Diário Devocional Privado — Plano Teológico 2027")
        appendLine("_Exportação pessoal e privada gerada localmente pelo estudante._")
        appendLine()
        entries.sortedByDescending { it.date }.forEach { entry ->
            appendLine("## ${ExcelDateConverter.formatBrDate(entry.date)}${if (entry.isFavorite) " ★" else ""}")
            if (entry.reflection.isNotBlank()) {
                appendLine("### Reflexão")
                appendLine(entry.reflection)
                appendLine()
            }
            if (entry.prayerRequest.isNotBlank()) {
                appendLine("### Pedidos de oração")
                appendLine(entry.prayerRequest)
                appendLine()
            }
            if (entry.answeredPrayer.isNotBlank()) {
                appendLine("### Orações respondidas")
                appendLine(entry.answeredPrayer)
                appendLine()
            }
            appendLine("---")
            appendLine()
        }
    }

    fun formatPerformanceReportLines(
        studentName: String,
        report: AcademicProgressReport,
        analytics: LearningAnalyticsSummary
    ): List<String> = buildList {
        add("PLANO TEOLÓGICO 2027 — RELATÓRIO DE DESEMPENHO")
        add("Estudante: ${studentName.ifBlank { "Estudante" }}")
        add("Gerado em: ${ExcelDateConverter.formatBrDate(LocalDate.now())}")
        add("")
        add("RESUMO GERAL (DADOS REAIS)")
        add("- Progresso anual geral: ${(report.overallAnnualFraction * 100f).toInt()}%")
        add("- Encontros concluídos: ${report.completedEncounters} / ${report.totalEncounters} (Parciais: ${report.partialEncounters})")
        add("- Aulas regulares: ${report.completedRegularLessons} / ${report.totalRegularLessons} · Revisões: ${report.completedReviews} / ${report.totalReviews}")
        add("- Leituras obrigatórias concluídas: ${report.completedReadings} / ${report.totalEncounters}")
        add("- Devocionais concluídos: ${report.completedDevotionals} / ${report.totalDevotionals}")
        add("- Avaliações entregues: ${report.deliveredAssignments} / ${report.totalAssignments}")
        add(
            "- Média das avaliações: " + (report.averageGrade?.let {
                String.format(Locale("pt", "BR"), "%.2f (%d notas)", it, report.gradedAssignmentsCount)
            } ?: "Sem notas registradas")
        )
        add("- Total de horas estudadas: ${String.format(Locale("pt", "BR"), "%.1f h", analytics.totalStudyHours)}")
        add("- Sequência atual: ${analytics.studyStreakDays} dia(s) · Maior sequência: ${analytics.longestStreakDays} dia(s)")
        add("- Retenção em flashcards: ${analytics.flashcardRetentionPercent}%")
        add("")
        add("PROGRESSO POR DISCIPLINA")
        report.disciplineSummaries.forEach { d ->
            add("- ${d.discipline}: ${d.completedEncounters}/${d.totalEncounters} (${d.completionPercent}%)")
        }
        add("")
        add("OBSERVAÇÃO SOBRE PROJEÇÕES")
        add(analytics.estimationDisclaimer)
        if (analytics.personalCertificateEligible) {
            add("")
            add("DECLARAÇÃO PESSOAL DE CONCLUSÃO (NÃO OFICIAL)")
            add("Registro pessoal de conclusão integral do percurso autodidata Plano Teológico 2027. Não constitui título ou certificação institucional.")
        }
    }

    private fun csvEscape(raw: String): String {
        val clean = raw.replace("\"", "\"\"").replace("\n", " ")
        return "\"$clean\""
    }
}
