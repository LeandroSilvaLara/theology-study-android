package br.com.planoteologico2027.feature.progress

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.usecase.ObserveLearningAnalyticsUseCase
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.AcademicProgressReport
import br.com.planoteologico2027.core.model.LearningAnalyticsSummary
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.ChartBarPoint
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LabeledProgressBar
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.RingSeries
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyAchievementCard
import br.com.planoteologico2027.core.ui.TheologyBarChart
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyMultiRingChart
import br.com.planoteologico2027.core.ui.TheologyStatCard
import br.com.planoteologico2027.core.ui.TheologyTopAppBar
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import java.util.Locale
import javax.inject.Inject

data class ProgressAnalyticsData(
    val studentName: String,
    val report: AcademicProgressReport,
    val analytics: LearningAnalyticsSummary
)

@HiltViewModel
class ProgressReportViewModel @Inject constructor(
    repository: PlanoRepository,
    preferencesDataStore: UserPreferencesDataStore,
    observeAnalytics: ObserveLearningAnalyticsUseCase
) : ViewModel() {

    val uiState: StateFlow<UiState<ProgressAnalyticsData>> = combine(
        repository.observeProgressReport(),
        observeAnalytics(),
        preferencesDataStore.preferences
    ) { report, analytics, prefs ->
        if (report.totalEncounters == 0 && report.totalDevotionals == 0) {
            UiState.Empty("Importe o plano oficial de 2027 para calcular os relatórios.")
        } else {
            UiState.Success(
                ProgressAnalyticsData(
                    studentName = prefs.onboardingProfile.displayName,
                    report = report,
                    analytics = analytics
                )
            )
        }
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao gerar analytics de aprendizagem.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )
}

@Composable
fun ProgressReportRoute(
    onBack: () -> Unit,
    viewModel: ProgressReportViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    ProgressReportScreen(state = state, onBack = onBack)
}

@Composable
fun ProgressReportScreen(
    state: UiState<ProgressAnalyticsData>,
    onBack: () -> Unit
) {
    Scaffold(
        topBar = {
            TheologyTopAppBar(
                title = "Analytics & Evolução",
                subtitle = "Indicadores reais, constância e marcos 2027",
                onBack = onBack
            )
        }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Sem registros", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                val report = current.data.report
                val analytics = current.data.analytics
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                ) {
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                            TheologyStatCard(
                                label = "Horas estudadas",
                                value = String.format(Locale("pt", "BR"), "%.1fh", analytics.totalStudyHours),
                                supportingText = "Média ${analytics.dailyAverageMinutes.toInt()} min/dia",
                                accentColor = PlanoTheme.extendedColors.chartBlue,
                                modifier = Modifier.weight(1f)
                            )
                            TheologyStatCard(
                                label = "Sequência ativa",
                                value = "${analytics.studyStreakDays}d",
                                supportingText = "Recorde: ${analytics.longestStreakDays} dia(s)",
                                accentColor = PlanoTheme.extendedColors.chartGold,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    // DS 4.0 Pure Compose Canvas Bar Chart
                    item {
                        TheologyCard {
                            SectionHeader(eyebrow = "Frequência real", title = "Atividade desta semana (horas)")
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            TheologyBarChart(
                                points = analytics.weeklyActivityHoursByDay.map { (dayLabel, hours) ->
                                    ChartBarPoint(label = dayLabel, primaryValue = hours.toFloat())
                                }
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            Text(
                                text = "Meta semanal atingida: ${analytics.weeklyGoalCompletionPercent}% · Média semanal: ${String.format(Locale("pt", "BR"), "%.1fh", analytics.weeklyAverageHours)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    // DS 4.0 Concentric Multi-Ring Chart
                    item {
                        EditorialCard {
                            SectionHeader(eyebrow = "Indicadores reais", title = "Progresso geral 2027")
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            TheologyMultiRingChart(
                                rings = listOf(
                                    RingSeries(
                                        id = "encounters",
                                        label = "Encontros",
                                        fraction = if (report.totalEncounters == 0) 0f else report.completedEncounters.toFloat() / report.totalEncounters,
                                        valueText = "${report.completedEncounters}/${report.totalEncounters}",
                                        color = PlanoTheme.extendedColors.chartBlue
                                    ),
                                    RingSeries(
                                        id = "devotionals",
                                        label = "Devocionais",
                                        fraction = if (report.totalDevotionals == 0) 0f else report.completedDevotionals.toFloat() / report.totalDevotionals,
                                        valueText = "${report.completedDevotionals}/${report.totalDevotionals}",
                                        color = PlanoTheme.extendedColors.chartTeal
                                    ),
                                    RingSeries(
                                        id = "assignments",
                                        label = "Avaliações",
                                        fraction = if (report.totalAssignments == 0) 0f else report.deliveredAssignments.toFloat() / report.totalAssignments,
                                        valueText = "${report.deliveredAssignments}/${report.totalAssignments}",
                                        color = PlanoTheme.extendedColors.chartGold
                                    )
                                ),
                                centerValue = "${(report.overallAnnualFraction * 100f).toInt()}%",
                                centerLabel = "Geral"
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            MetricRow("Aulas regulares concluídas", "${report.completedRegularLessons} / ${report.totalRegularLessons}")
                            MetricRow("Revisões concluídas", "${report.completedReviews} / ${report.totalReviews}")
                            MetricRow("Avaliações oficiais entregues", "${report.deliveredAssignments} / ${report.totalAssignments}")
                            MetricRow(
                                label = "Média das avaliações oficiais",
                                value = report.averageGrade?.let { String.format(Locale("pt", "BR"), "%.2f", it) } ?: "Sem notas"
                            )
                            MetricRow(
                                label = "Média nos simulados pessoais",
                                value = analytics.quizAveragePercent?.let { "${it.toInt()}%" } ?: "Sem tentativas"
                            )
                            MetricRow("Retenção em flashcards (SM-2)", "${analytics.flashcardRetentionPercent}%")
                        }
                    }

                    // Estimativa de conclusão (claramente diferenciada de resultado alcançado)
                    item {
                        TheologyCard {
                            EditorialStatusBadge(
                                label = "Projeção estimada (não oficial)",
                                containerColor = PlanoTheme.extendedColors.goldContainer,
                                contentColor = PlanoTheme.extendedColors.onGoldContainer
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = analytics.estimatedCompletionDate?.let {
                                    "Conclusão estimada: ${ExcelDateConverter.formatFullDate(it)}"
                                } ?: "Projeção ainda indisponível",
                                style = MaterialTheme.typography.titleMedium
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = analytics.estimationDisclaimer,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    // Tópicos que precisam de revisão
                    if (analytics.topicsNeedingReview.isNotEmpty()) {
                        item {
                            TheologyCard {
                                SectionHeader(eyebrow = "Revisão recomendada", title = "Pontos de atenção")
                                Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                analytics.topicsNeedingReview.forEach { topic ->
                                    Text("• $topic", style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(vertical = 2.dp))
                                }
                            }
                        }
                    }

                    // Gamificação moderada: marcos + declaração pessoal não-oficial
                    item {
                        TheologyCard {
                            SectionHeader(eyebrow = "Marcos de formação", title = "Conquistas do estudante")
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                                analytics.milestones.forEach { m ->
                                    TheologyAchievementCard(
                                        title = m.title,
                                        description = "Marco real de formação",
                                        progressLabel = m.detailLabel,
                                        progressFraction = m.progressFraction,
                                        unlocked = m.achieved
                                    )
                                }
                            }
                            if (analytics.personalCertificateEligible) {
                                Spacer(modifier = Modifier.height(PlanoSpacing.md))
                                EditorialStatusBadge(
                                    label = "Certificado pessoal (não oficial) liberado",
                                    containerColor = PlanoTheme.extendedColors.successContainer,
                                    contentColor = PlanoTheme.extendedColors.success
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "Parabéns, ${current.data.studentName.ifBlank { "Estudante" }}! Você concluiu integralmente o percurso autodidata Plano Teológico 2027. Este registro é estritamente pessoal e não possui caráter institucional.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }

                    item {
                        EditorialCard {
                            SectionHeader(eyebrow = "Disciplinas", title = "Progresso por matéria")
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                                report.disciplineSummaries.forEach { item ->
                                    LabeledProgressBar(
                                        title = item.discipline,
                                        trailingText = "${item.completedEncounters}/${item.totalEncounters} · Leituras: ${item.completedReadings}",
                                        progress = item.completionFraction
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 5.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(text = label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
        Text(text = value, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
    }
}
