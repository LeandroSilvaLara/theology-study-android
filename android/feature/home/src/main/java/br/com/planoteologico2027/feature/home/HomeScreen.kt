package br.com.planoteologico2027.feature.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Assessment
import androidx.compose.material.icons.outlined.Book
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Quiz
import androidx.compose.material.icons.outlined.Style
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LabeledProgressBar
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.ProgressRing
import br.com.planoteologico2027.core.ui.RingSeries
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyDashboardHeader
import br.com.planoteologico2027.core.ui.TheologyDevotionalCard
import br.com.planoteologico2027.core.ui.TheologyLessonCard
import br.com.planoteologico2027.core.ui.TheologyMetricCard
import br.com.planoteologico2027.core.ui.TheologyMultiRingChart
import br.com.planoteologico2027.core.ui.TheologyWeeklyGoal
import java.util.Locale

@Composable
fun HomeRoute(
    onOpenLesson: (String) -> Unit,
    onOpenDevotional: (String) -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenNotes: () -> Unit,
    onOpenAssignments: () -> Unit,
    onOpenProgressReport: () -> Unit,
    onOpenStudyMode: () -> Unit = {},
    onOpenFlashcards: () -> Unit = {},
    onOpenQuizzes: () -> Unit = {},
    onOpenLibrary: () -> Unit = {},
    viewModel: HomeViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    HomeScreen(
        state = state,
        onOpenLesson = onOpenLesson,
        onOpenDevotional = onOpenDevotional,
        onOpenCalendar = onOpenCalendar,
        onOpenNotes = onOpenNotes,
        onOpenAssignments = onOpenAssignments,
        onOpenProgressReport = onOpenProgressReport,
        onOpenStudyMode = onOpenStudyMode,
        onOpenFlashcards = onOpenFlashcards,
        onOpenQuizzes = onOpenQuizzes,
        onOpenLibrary = onOpenLibrary
    )
}

@Composable
fun HomeScreen(
    state: UiState<HomeDashboardData>,
    onOpenLesson: (String) -> Unit,
    onOpenDevotional: (String) -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenNotes: () -> Unit,
    onOpenAssignments: () -> Unit,
    onOpenProgressReport: () -> Unit,
    onOpenStudyMode: () -> Unit = {},
    onOpenFlashcards: () -> Unit = {},
    onOpenQuizzes: () -> Unit = {},
    onOpenLibrary: () -> Unit = {}
) {
    when (state) {
        UiState.Loading -> LoadingSkeletonList(itemCount = 4, modifier = Modifier.padding(PlanoSpacing.md))
        is UiState.Empty -> EmptyStateView(
            title = "Plano ainda não carregado",
            message = state.message,
            modifier = Modifier.padding(PlanoSpacing.md)
        )
        is UiState.Error -> ErrorStateView(message = state.message, modifier = Modifier.padding(PlanoSpacing.md))
        is UiState.Success -> {
            val data = state.data
            val greetingName = data.displayName.ifBlank { "estudante" }
            val encountersFraction = if (data.report.totalEncounters > 0) {
                data.report.completedEncounters.toFloat() / data.report.totalEncounters
            } else 0f
            val devotionalsFraction = if (data.report.totalDevotionals > 0) {
                data.report.completedDevotionals.toFloat() / data.report.totalDevotionals
            } else 0f
            val assignmentsFraction = if (data.report.totalAssignments > 0) {
                data.report.deliveredAssignments.toFloat() / data.report.totalAssignments
            } else 0f

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(PlanoSpacing.md),
                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
            ) {
                // DS 4.0 Compact Executive Header (zero giant dark banner)
                item {
                    TheologyDashboardHeader(
                        greeting = "${data.greeting}, $greetingName",
                        dateLabel = data.formattedToday,
                        subtitle = data.phaseNotice,
                        statusBadge = "${data.overallAnnualPercent}% anual"
                    )
                }

                // Atalhos rápidos de criação e gestão acadêmica (48dp touch targets)
                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        item {
                            QuickToolButton("Novo livro", Icons.Outlined.Book, onOpenLibrary)
                        }
                        item {
                            QuickToolButton("Nova disciplina", Icons.Outlined.MenuBook, onOpenCalendar)
                        }
                        item {
                            QuickToolButton("Nova aula", Icons.Outlined.Add, onOpenCalendar)
                        }
                        item {
                            QuickToolButton("Nova avaliação", Icons.AutoMirrored.Outlined.Assignment, onOpenAssignments)
                        }
                    }
                }

                // DS 4.0 Multi-Ring Annual Progress + Resume CTA
                item {
                    TheologyCard(highlighted = true) {
                        TheologyMultiRingChart(
                            rings = listOf(
                                RingSeries(
                                    id = "aulas",
                                    label = "Encontros",
                                    fraction = encountersFraction,
                                    valueText = "${data.report.completedEncounters}/${data.report.totalEncounters}",
                                    color = PlanoTheme.extendedColors.chartBlue
                                ),
                                RingSeries(
                                    id = "devocionais",
                                    label = "Devocionais",
                                    fraction = devotionalsFraction,
                                    valueText = "${data.report.completedDevotionals}/${data.report.totalDevotionals}",
                                    color = PlanoTheme.extendedColors.chartTeal
                                ),
                                RingSeries(
                                    id = "entregas",
                                    label = "Avaliações",
                                    fraction = assignmentsFraction,
                                    valueText = "${data.report.deliveredAssignments}/${data.report.totalAssignments}",
                                    color = PlanoTheme.extendedColors.chartGold
                                )
                            ),
                            centerValue = "${data.overallAnnualPercent}%",
                            centerLabel = "Anual"
                        )
                        data.resumeLesson?.let { res ->
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            HorizontalDivider()
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = res.lesson.topic,
                                        style = MaterialTheme.typography.titleSmall,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${res.lesson.discipline} · ${ExcelDateConverter.formatBrDate(res.lesson.date)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                TheologyButton(
                                    text = "Retomar",
                                    onClick = { onOpenLesson(res.lesson.id) },
                                    icon = Icons.Outlined.PlayArrow
                                )
                            }
                        }
                    }
                }

                // DS 4.0 Clickable KPI Metric Cards
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                        TheologyMetricCard(
                            label = "Tempo estudado",
                            value = String.format(Locale("pt", "BR"), "%.1fh", data.totalStudyHours),
                            subtitle = "${data.report.completedEncounters}/${data.report.totalEncounters} encontros",
                            icon = Icons.Outlined.Timer,
                            accentColor = PlanoTheme.extendedColors.chartBlue,
                            accentSoftColor = PlanoTheme.extendedColors.infoContainer,
                            onClick = onOpenProgressReport,
                            modifier = Modifier.weight(1f)
                        )
                        TheologyMetricCard(
                            label = "Sequência",
                            value = "${data.studyStreakDays}d",
                            subtitle = if (data.dueFlashcardsCount > 0) "${data.dueFlashcardsCount} flashcards" else "${data.report.completedDevotionals}/365 devoc.",
                            icon = Icons.Outlined.Assessment,
                            accentColor = PlanoTheme.extendedColors.chartGold,
                            accentSoftColor = PlanoTheme.extendedColors.goldContainer,
                            onClick = if (data.dueFlashcardsCount > 0) onOpenFlashcards else onOpenProgressReport,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                // DS 4.0 Weekly Goal Card
                item {
                    TheologyWeeklyGoal(
                        completedMinutes = (data.totalStudyHours * 60.0).toInt(),
                        goalMinutes = 450,
                        onStartSession = onOpenStudyMode
                    )
                }

                // Alerta objetivo de atividades pendentes / atrasadas
                if (data.overdueLessonsCount > 0 || data.overdueAssignmentsCount > 0) {
                    item {
                        EditorialCard(
                            onClick = onOpenCalendar,
                            containerColor = PlanoTheme.extendedColors.warningContainer,
                            borderColor = PlanoTheme.extendedColors.warning.copy(alpha = 0.4f)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "ATIVIDADES PENDENTES",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = PlanoTheme.extendedColors.warning
                                    )
                                    Text(
                                        text = "${data.overdueLessonsCount} encontro(s) e ${data.overdueAssignmentsCount} entrega(s) aguardando conclusão.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }
                                Text(
                                    text = "Replanejar →",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = PlanoTheme.extendedColors.warning
                                )
                            }
                        }
                    }
                }

                // Aula do dia / próxima programada
                data.nextLesson?.let { next ->
                    item {
                        SectionHeader(eyebrow = "Estudo de hoje", title = "Aula programada")
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        TheologyLessonCard(
                            discipline = next.lesson.discipline,
                            dateLabel = "${ExcelDateConverter.formatBrDate(next.lesson.date)} · ${next.lesson.schedule}",
                            topic = next.lesson.topic,
                            scripture = next.lesson.baseScripture,
                            statusLabel = next.progress.status.label,
                            completed = next.progress.status.name == "CONCLUIDA",
                            isReview = next.lesson.type.name == "REVISAO",
                            onClick = { onOpenLesson(next.lesson.id) }
                        )
                    }
                }

                // Devocional de hoje
                data.todayDevotional?.let { dev ->
                    item {
                        SectionHeader(eyebrow = "Devoção diária", title = "Devocional do dia")
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        TheologyDevotionalCard(
                            dayLabel = "Dia ${dev.devotional.dayOfYear} · ${ExcelDateConverter.formatBrDate(dev.devotional.date)}",
                            themeBlock = dev.devotional.monthlyThemeBlock,
                            bibleReading = dev.devotional.annualBibleReading,
                            devotionalReading = dev.devotional.devotionalReading,
                            completed = dev.progress.completed,
                            onClick = { onOpenDevotional(dev.devotional.id) }
                        )
                    }
                }

                // Acesso rápido às ferramentas EdTech e Caderno Teológico
                item {
                    SectionHeader(eyebrow = "Ferramentas de formação", title = "Acesso rápido")
                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                        item {
                            QuickToolButton("Caderno", Icons.Outlined.EditNote, onOpenNotes)
                        }
                        item {
                            QuickToolButton("Modo Estudo", Icons.Outlined.Timer, onOpenStudyMode)
                        }
                        item {
                            QuickToolButton("Flashcards", Icons.Outlined.Style, onOpenFlashcards)
                        }
                        item {
                            QuickToolButton("Simulados", Icons.Outlined.Quiz, onOpenQuizzes)
                        }
                        item {
                            QuickToolButton("Planejador", Icons.Outlined.CalendarMonth, onOpenCalendar)
                        }
                        item {
                            QuickToolButton("Avaliações", Icons.AutoMirrored.Outlined.Assignment, onOpenAssignments)
                        }
                        item {
                            QuickToolButton("Analytics", Icons.Outlined.Assessment, onOpenProgressReport)
                        }
                    }
                }

                // Próximas avaliações
                if (data.upcomingAssignments.isNotEmpty()) {
                    item {
                        SectionHeader(
                            eyebrow = "Avaliações",
                            title = "Próximas entregas",
                            actionLabel = "Ver todas",
                            onActionClick = onOpenAssignments
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        EditorialCard {
                            data.upcomingAssignments.forEachIndexed { idx, item ->
                                if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                                Text(
                                    text = "${ExcelDateConverter.formatBrDate(item.assignment.date)} · ${item.assignment.discipline}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = PlanoTheme.extendedColors.goldAccent
                                )
                                Text(
                                    text = item.assignment.description,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                            }
                        }
                    }
                }

                // Grade semanal
                item {
                    SectionHeader(eyebrow = "Rotina", title = "Grade semanal de 2027")
                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                    EditorialCard {
                        data.weeklyGrid.forEachIndexed { idx, entry ->
                            if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${entry.dayOfWeek} · ${entry.schedule}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                                    Text(entry.discipline, style = MaterialTheme.typography.bodyMedium)
                                }
                                Text("${entry.annualLessonsCount} aulas", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }

                // Progresso por disciplina
                item {
                    SectionHeader(
                        eyebrow = "Desempenho",
                        title = "Progresso por disciplina",
                        actionLabel = "Analytics",
                        onActionClick = onOpenProgressReport
                    )
                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                    EditorialCard {
                        Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                            data.report.disciplineSummaries.forEach { summary ->
                                LabeledProgressBar(
                                    title = summary.discipline,
                                    trailingText = "${summary.completedEncounters}/${summary.totalEncounters} (${summary.completionPercent}%)",
                                    progress = summary.completionFraction
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickToolButton(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit
) {
    OutlinedButton(
        onClick = onClick,
        modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
    ) {
        Icon(icon, contentDescription = null)
        Spacer(modifier = Modifier.width(6.dp))
        Text(label, maxLines = 1)
    }
}
