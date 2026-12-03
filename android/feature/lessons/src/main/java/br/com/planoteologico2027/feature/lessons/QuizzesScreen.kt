package br.com.planoteologico2027.feature.lessons

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.QuizAttempt
import br.com.planoteologico2027.core.model.QuizOrigin
import br.com.planoteologico2027.core.model.QuizQuestion
import br.com.planoteologico2027.core.model.QuizQuestionType
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyButtonVariant
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyEmptyState
import br.com.planoteologico2027.core.ui.TheologyFilterChip
import br.com.planoteologico2027.core.ui.TheologyTextField
import br.com.planoteologico2027.core.ui.TheologyTopAppBar
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID
import javax.inject.Inject

data class QuizzesScreenState(
    val selectedDiscipline: String?,
    val disciplines: List<String>,
    val personalQuestions: List<QuizQuestion>,
    val officialAssignmentPromptsCount: Int,
    val attempts: List<QuizAttempt>
)

@HiltViewModel
class QuizzesViewModel @Inject constructor(
    private val repository: PlanoRepository
) : ViewModel() {

    private val _selectedDiscipline = MutableStateFlow<String?>(null)

    val uiState: StateFlow<QuizzesScreenState> = combine(
        repository.observeQuizQuestions(),
        repository.observeQuizAttempts(),
        repository.observeAssignmentsWithProgress(),
        _selectedDiscipline
    ) { questions, attempts, assignments, selectedDisc ->
        val filtered = if (selectedDisc == null) questions else questions.filter { it.discipline == selectedDisc }
        val disciplines = (assignments.map { it.assignment.discipline } + questions.map { it.discipline }).distinct()
        QuizzesScreenState(
            selectedDiscipline = selectedDisc,
            disciplines = disciplines,
            personalQuestions = filtered,
            officialAssignmentPromptsCount = assignments.size,
            attempts = attempts
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = QuizzesScreenState(null, emptyList(), emptyList(), 0, emptyList())
    )

    fun selectDiscipline(discipline: String?) {
        _selectedDiscipline.value = discipline
    }

    fun createQuestion(
        discipline: String,
        type: QuizQuestionType,
        prompt: String,
        options: List<String>,
        correctOptionIndex: Int?,
        correctBoolean: Boolean?,
        referenceAnswer: String
    ) {
        if (prompt.isBlank()) return
        viewModelScope.launch {
            repository.saveQuizQuestion(
                QuizQuestion(
                    id = "qq-${UUID.randomUUID()}",
                    discipline = discipline.ifBlank { "Estudo Geral" },
                    origin = QuizOrigin.PERSONAL,
                    type = type,
                    prompt = prompt.trim(),
                    options = options.map { it.trim() }.filter { it.isNotBlank() },
                    correctOptionIndex = correctOptionIndex,
                    correctBoolean = correctBoolean,
                    referenceAnswer = referenceAnswer.trim(),
                    createdAtEpochMillis = System.currentTimeMillis()
                )
            )
        }
    }

    fun deleteQuestion(id: String) {
        viewModelScope.launch { repository.deleteQuizQuestion(id) }
    }

    fun submitAttempt(
        discipline: String,
        totalQuestions: Int,
        correctCount: Int,
        summary: String
    ) {
        if (totalQuestions <= 0) return
        val score = (correctCount * 100f) / totalQuestions.toFloat()
        viewModelScope.launch {
            repository.recordQuizAttempt(
                QuizAttempt(
                    id = "qa-${UUID.randomUUID()}",
                    discipline = discipline,
                    origin = QuizOrigin.PERSONAL,
                    totalQuestions = totalQuestions,
                    correctCount = correctCount,
                    scorePercent = score,
                    attemptedAtEpochMillis = System.currentTimeMillis(),
                    reviewSummary = summary
                )
            )
        }
    }
}

@Composable
fun QuizzesRoute(
    onBack: () -> Unit,
    viewModel: QuizzesViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    QuizzesScreen(
        state = state,
        onBack = onBack,
        onSelectDiscipline = viewModel::selectDiscipline,
        onCreateQuestion = { discipline, type, prompt, options, correctOptionIndex, correctBoolean, referenceAnswer ->
            viewModel.createQuestion(
                discipline = discipline,
                type = type,
                prompt = prompt,
                options = options,
                correctOptionIndex = correctOptionIndex,
                correctBoolean = correctBoolean,
                referenceAnswer = referenceAnswer
            )
        },
        onDeleteQuestion = viewModel::deleteQuestion,
        onSubmitAttempt = { discipline, totalQuestions, correctCount, summary ->
            viewModel.submitAttempt(
                discipline = discipline,
                totalQuestions = totalQuestions,
                correctCount = correctCount,
                summary = summary
            )
        }
    )
}

@Composable
fun QuizzesScreen(
    state: QuizzesScreenState,
    onBack: () -> Unit,
    onSelectDiscipline: (String?) -> Unit,
    onCreateQuestion: (
        discipline: String,
        type: QuizQuestionType,
        prompt: String,
        options: List<String>,
        correctOptionIndex: Int?,
        correctBoolean: Boolean?,
        referenceAnswer: String
    ) -> Unit,
    onDeleteQuestion: (String) -> Unit,
    onSubmitAttempt: (discipline: String, totalQuestions: Int, correctCount: Int, summary: String) -> Unit
) {
    var showCreateDialog by remember { mutableStateOf(false) }
    var runningQuiz by remember { mutableStateOf(false) }
    var showReview by remember { mutableStateOf(false) }
    val selectedOptionAnswers = remember { mutableStateMapOf<String, Int>() }
    val selectedBooleanAnswers = remember { mutableStateMapOf<String, Boolean>() }
    val essayAnswers = remember { mutableStateMapOf<String, String>() }

    Scaffold(
        topBar = {
            TheologyTopAppBar(
                title = "Simulados & Autoavaliação",
                subtitle = "Exercícios pessoais separados das 38 avaliações oficiais",
                onBack = onBack
            )
        },
        floatingActionButton = {
            if (!runningQuiz) {
                FloatingActionButton(onClick = { showCreateDialog = true }) {
                    Icon(Icons.Outlined.Add, contentDescription = "Nova questão")
                }
            }
        }
    ) { padding ->
        if (runningQuiz && state.personalQuestions.isNotEmpty()) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(PlanoSpacing.md),
                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
            ) {
                item {
                    SectionHeader(
                        eyebrow = QuizOrigin.PERSONAL.label,
                        title = "Autoavaliação em andamento (${state.personalQuestions.size} questões)"
                    )
                }
                items(state.personalQuestions, key = { it.id }) { q ->
                    TheologyCard {
                        EditorialStatusBadge(
                            label = "${q.type.label} · ${q.discipline}",
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(q.prompt, style = MaterialTheme.typography.titleSmall)
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        when (q.type) {
                            QuizQuestionType.MULTIPLE_CHOICE -> {
                                q.options.forEachIndexed { idx, opt ->
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        RadioButton(
                                            selected = selectedOptionAnswers[q.id] == idx,
                                            onClick = { if (!showReview) selectedOptionAnswers[q.id] = idx }
                                        )
                                        Text(opt, style = MaterialTheme.typography.bodyMedium)
                                    }
                                }
                                if (showReview && q.correctOptionIndex != null) {
                                    val isRight = selectedOptionAnswers[q.id] == q.correctOptionIndex
                                    Text(
                                        text = if (isRight) "Correta!" else "Gabarito: ${q.options.getOrNull(q.correctOptionIndex).orEmpty()}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (isRight) PlanoTheme.extendedColors.success else MaterialTheme.colorScheme.error
                                    )
                                }
                            }
                            QuizQuestionType.TRUE_FALSE -> {
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                                    TheologyFilterChip(
                                        label = "Verdadeiro",
                                        selected = selectedBooleanAnswers[q.id] == true,
                                        onClick = { if (!showReview) selectedBooleanAnswers[q.id] = true }
                                    )
                                    TheologyFilterChip(
                                        label = "Falso",
                                        selected = selectedBooleanAnswers[q.id] == false,
                                        onClick = { if (!showReview) selectedBooleanAnswers[q.id] = false }
                                    )
                                }
                                if (showReview && q.correctBoolean != null) {
                                    val isRight = selectedBooleanAnswers[q.id] == q.correctBoolean
                                    Text(
                                        text = if (isRight) "Correta!" else "Gabarito: ${if (q.correctBoolean) "Verdadeiro" else "Falso"}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (isRight) PlanoTheme.extendedColors.success else MaterialTheme.colorScheme.error
                                    )
                                }
                            }
                            QuizQuestionType.ESSAY -> {
                                TheologyTextField(
                                    value = essayAnswers[q.id].orEmpty(),
                                    onValueChange = { if (!showReview) essayAnswers[q.id] = it },
                                    label = "Sua resposta discursiva",
                                    singleLine = false,
                                    minLines = 3
                                )
                                if (showReview && q.referenceAnswer.isNotBlank()) {
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = "Resposta de referência: ${q.referenceAnswer}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = PlanoTheme.extendedColors.goldAccent
                                    )
                                }
                            }
                        }
                    }
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                        if (!showReview) {
                            TheologyButton(
                                text = "Corrigir e registrar tentativa",
                                onClick = {
                                    var correct = 0
                                    state.personalQuestions.forEach { q ->
                                        when (q.type) {
                                            QuizQuestionType.MULTIPLE_CHOICE -> if (selectedOptionAnswers[q.id] == q.correctOptionIndex) correct++
                                            QuizQuestionType.TRUE_FALSE -> if (selectedBooleanAnswers[q.id] == q.correctBoolean) correct++
                                            QuizQuestionType.ESSAY -> if (essayAnswers[q.id].orEmpty().trim().length >= 15) correct++
                                        }
                                    }
                                    onSubmitAttempt(
                                        state.selectedDiscipline ?: "Geral",
                                        state.personalQuestions.size,
                                        correct,
                                        "$correct/${state.personalQuestions.size} acertos em exercício pessoal"
                                    )
                                    showReview = true
                                },
                                modifier = Modifier.weight(1f)
                            )
                        } else {
                            TheologyButton(
                                text = "Concluir revisão",
                                onClick = {
                                    runningQuiz = false
                                    showReview = false
                                    selectedOptionAnswers.clear()
                                    selectedBooleanAnswers.clear()
                                    essayAnswers.clear()
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(PlanoSpacing.md),
                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
            ) {
                item {
                    TheologyCard {
                        EditorialStatusBadge(
                            label = "Separação curricular garantida",
                            containerColor = PlanoTheme.extendedColors.goldContainer,
                            contentColor = PlanoTheme.extendedColors.onGoldContainer
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "As ${state.officialAssignmentPromptsCount} avaliações oficiais do plano permanecem na aba Avaliações. " +
                                "Aqui você cria seus próprios exercícios de autoavaliação (Múltipla Escolha, V/F e Discursiva) sem alterar o currículo oficial.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        item {
                            TheologyFilterChip(
                                label = "Todas",
                                selected = state.selectedDiscipline == null,
                                onClick = { onSelectDiscipline(null) }
                            )
                        }
                        items(state.disciplines) { disc ->
                            TheologyFilterChip(
                                label = disc,
                                selected = state.selectedDiscipline == disc,
                                onClick = { onSelectDiscipline(if (state.selectedDiscipline == disc) null else disc) }
                            )
                        }
                    }
                }

                if (state.personalQuestions.isNotEmpty()) {
                    item {
                        TheologyButton(
                            text = "Iniciar simulado (${state.personalQuestions.size} questões)",
                            onClick = { runningQuiz = true; showReview = false },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                item {
                    SectionHeader(eyebrow = "Banco pessoal", title = "Suas questões (${state.personalQuestions.size})")
                }

                if (state.personalQuestions.isEmpty()) {
                    item {
                        TheologyEmptyState(
                            title = "Nenhuma questão pessoal cadastrada",
                            message = "Adicione questões de revisão baseadas nas suas leituras obrigatórias para treinar antes das avaliações oficiais.",
                            actionLabel = "Criar questão",
                            onAction = { showCreateDialog = true }
                        )
                    }
                } else {
                    items(state.personalQuestions, key = { it.id }) { q ->
                        TheologyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                EditorialStatusBadge(
                                    label = "${q.origin.label} · ${q.type.label}",
                                    containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                    contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                IconButton(onClick = { onDeleteQuestion(q.id) }) {
                                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Excluir questão")
                                }
                            }
                            Text(q.discipline, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            Text(q.prompt, style = MaterialTheme.typography.titleSmall)
                        }
                    }
                }

                if (state.attempts.isNotEmpty()) {
                    item {
                        SectionHeader(eyebrow = "Histórico", title = "Tentativas recentes")
                    }
                    items(state.attempts.take(10), key = { it.id }) { attempt ->
                        TheologyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(attempt.discipline, style = MaterialTheme.typography.titleSmall)
                                Text(
                                    text = "${attempt.scorePercent.toInt()}% (${attempt.correctCount}/${attempt.totalQuestions})",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = PlanoTheme.extendedColors.success
                                )
                            }
                            Text(attempt.reviewSummary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }
    }

    if (showCreateDialog) {
        var discipline by remember { mutableStateOf(state.selectedDiscipline ?: state.disciplines.firstOrNull().orEmpty()) }
        var type by remember { mutableStateOf(QuizQuestionType.MULTIPLE_CHOICE) }
        var prompt by remember { mutableStateOf("") }
        var optA by remember { mutableStateOf("") }
        var optB by remember { mutableStateOf("") }
        var optC by remember { mutableStateOf("") }
        var correctIdx by remember { mutableIntStateOf(0) }
        var correctBool by remember { mutableStateOf(true) }
        var refAnswer by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showCreateDialog = false },
            title = { Text("Nova questão de autoavaliação") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(QuizQuestionType.entries) { t ->
                            TheologyFilterChip(label = t.label, selected = type == t, onClick = { type = t })
                        }
                    }
                    TheologyTextField(value = discipline, onValueChange = { discipline = it }, label = "Disciplina")
                    TheologyTextField(value = prompt, onValueChange = { prompt = it }, label = "Enunciado", singleLine = false, minLines = 2)
                    when (type) {
                        QuizQuestionType.MULTIPLE_CHOICE -> {
                            TheologyTextField(value = optA, onValueChange = { optA = it }, label = "Alternativa A")
                            TheologyTextField(value = optB, onValueChange = { optB = it }, label = "Alternativa B")
                            TheologyTextField(value = optC, onValueChange = { optC = it }, label = "Alternativa C")
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                listOf(0 to "A", 1 to "B", 2 to "C").forEach { (i, lbl) ->
                                    TheologyFilterChip(label = "Correta: $lbl", selected = correctIdx == i, onClick = { correctIdx = i })
                                }
                            }
                        }
                        QuizQuestionType.TRUE_FALSE -> {
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                TheologyFilterChip(label = "Gabarito: V", selected = correctBool, onClick = { correctBool = true })
                                TheologyFilterChip(label = "Gabarito: F", selected = !correctBool, onClick = { correctBool = false })
                            }
                        }
                        QuizQuestionType.ESSAY -> {
                            TheologyTextField(value = refAnswer, onValueChange = { refAnswer = it }, label = "Resposta de referência", singleLine = false, minLines = 2)
                        }
                    }
                }
            },
            confirmButton = {
                TheologyButton(
                    text = "Salvar",
                    onClick = {
                        val opts = listOf(optA, optB, optC).filter { it.isNotBlank() }
                        onCreateQuestion(
                            discipline,
                            type,
                            prompt,
                            opts,
                            if (type == QuizQuestionType.MULTIPLE_CHOICE) correctIdx.coerceIn(0, (opts.size - 1).coerceAtLeast(0)) else null,
                            if (type == QuizQuestionType.TRUE_FALSE) correctBool else null,
                            refAnswer
                        )
                        showCreateDialog = false
                    },
                    enabled = prompt.isNotBlank()
                )
            },
            dismissButton = {
                TextButton(onClick = { showCreateDialog = false }) { Text("Cancelar") }
            }
        )
    }
}
