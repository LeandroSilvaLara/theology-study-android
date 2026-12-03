package br.com.planoteologico2027.feature.lessons

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.common.SpacedRepetitionEngine
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.usecase.ReviewFlashcardUseCase
import br.com.planoteologico2027.core.designsystem.LocalHapticsEnabled
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.Flashcard
import br.com.planoteologico2027.core.model.FlashcardDifficulty
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyButtonVariant
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyEmptyState
import br.com.planoteologico2027.core.ui.TheologyFilterChip
import br.com.planoteologico2027.core.ui.TheologyStatCard
import br.com.planoteologico2027.core.ui.TheologyTextField
import br.com.planoteologico2027.core.ui.TheologyTopAppBar
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.util.UUID
import javax.inject.Inject

data class FlashcardsScreenState(
    val selectedDiscipline: String?,
    val disciplines: List<String>,
    val allCards: List<Flashcard>,
    val dueCards: List<Flashcard>,
    val retentionPercent: Int
)

@HiltViewModel
class FlashcardsViewModel @Inject constructor(
    private val repository: PlanoRepository,
    private val reviewFlashcardUseCase: ReviewFlashcardUseCase
) : ViewModel() {

    private val _selectedDiscipline = MutableStateFlow<String?>(null)

    val uiState: StateFlow<FlashcardsScreenState> = combine(
        repository.observeFlashcards(),
        repository.observeLessonsWithProgress(),
        _selectedDiscipline
    ) { cards, lessons, selectedDisc ->
        val today = LocalDate.now()
        val filtered = if (selectedDisc == null) cards else cards.filter { it.discipline == selectedDisc }
        FlashcardsScreenState(
            selectedDiscipline = selectedDisc,
            disciplines = (lessons.map { it.lesson.discipline } + cards.map { it.discipline }).distinct(),
            allCards = filtered,
            dueCards = SpacedRepetitionEngine.dueCards(filtered, today),
            retentionPercent = SpacedRepetitionEngine.averageRetentionPercent(filtered)
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = FlashcardsScreenState(null, emptyList(), emptyList(), emptyList(), 0)
    )

    fun selectDiscipline(discipline: String?) {
        _selectedDiscipline.value = discipline
    }

    fun createCard(discipline: String, front: String, back: String) {
        if (front.isBlank() || back.isBlank()) return
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            repository.saveFlashcard(
                Flashcard(
                    id = "fc-${UUID.randomUUID()}",
                    discipline = discipline.ifBlank { "Teologia Geral" },
                    front = front.trim(),
                    back = back.trim(),
                    sourceNoteId = null,
                    nextReviewDate = LocalDate.now(),
                    createdAtEpochMillis = now,
                    updatedAtEpochMillis = now
                )
            )
        }
    }

    fun reviewCard(card: Flashcard, difficulty: FlashcardDifficulty) {
        viewModelScope.launch {
            reviewFlashcardUseCase(card, difficulty, LocalDate.now())
        }
    }

    fun deleteCard(cardId: String) {
        viewModelScope.launch { repository.deleteFlashcard(cardId) }
    }
}

@Composable
fun FlashcardsRoute(
    onBack: () -> Unit,
    viewModel: FlashcardsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    FlashcardsScreen(
        state = state,
        onBack = onBack,
        onSelectDiscipline = viewModel::selectDiscipline,
        onCreateCard = viewModel::createCard,
        onReviewCard = viewModel::reviewCard,
        onDeleteCard = viewModel::deleteCard
    )
}

@Composable
fun FlashcardsScreen(
    state: FlashcardsScreenState,
    onBack: () -> Unit,
    onSelectDiscipline: (String?) -> Unit,
    onCreateCard: (String, String, String) -> Unit,
    onReviewCard: (Flashcard, FlashcardDifficulty) -> Unit,
    onDeleteCard: (String) -> Unit
) {
    var showCreateDialog by remember { mutableStateOf(false) }
    var reviewingMode by remember { mutableStateOf(false) }
    var showAnswer by remember { mutableStateOf(false) }
    val haptics = LocalHapticFeedback.current
    val hapticsEnabled = LocalHapticsEnabled.current

    Scaffold(
        topBar = {
            TheologyTopAppBar(
                title = "Flashcards & Revisão Espaçada",
                subtitle = "Algoritmo SM-2 · Cartões criados pelo estudante",
                onBack = onBack
            )
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { showCreateDialog = true }) {
                Icon(Icons.Outlined.Add, contentDescription = "Criar flashcard")
            }
        }
    ) { padding ->
        val activeCard = state.dueCards.firstOrNull()
        if (reviewingMode && activeCard != null) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(PlanoSpacing.md),
                verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${activeCard.discipline} · ${state.dueCards.size} restante(s)",
                        style = MaterialTheme.typography.labelLarge,
                        color = PlanoTheme.extendedColors.goldAccent
                    )
                    TextButton(onClick = { reviewingMode = false; showAnswer = false }) {
                        Text("Encerrar sessão")
                    }
                }
                TheologyCard(
                    highlighted = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .clickable { showAnswer = !showAnswer }
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = if (showAnswer) "VERSO / RESPOSTA" else "FRENTE / PERGUNTA",
                            style = MaterialTheme.typography.labelSmall,
                            color = PlanoTheme.extendedColors.goldAccent
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.md))
                        Text(
                            text = if (showAnswer) activeCard.back else activeCard.front,
                            style = MaterialTheme.typography.headlineSmall
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.lg))
                        Text(
                            text = if (showAnswer) "Avalie sua facilidade de recordação abaixo" else "Toque no cartão para revelar a resposta",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                if (showAnswer) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        FlashcardDifficulty.entries.forEach { diff ->
                            TheologyButton(
                                text = diff.label,
                                onClick = {
                                    if (hapticsEnabled) haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onReviewCard(activeCard, diff)
                                    showAnswer = false
                                },
                                variant = if (diff == FlashcardDifficulty.GOOD || diff == FlashcardDifficulty.EASY) {
                                    TheologyButtonVariant.PRIMARY
                                } else {
                                    TheologyButtonVariant.OUTLINE
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                } else {
                    TheologyButton(
                        text = "Mostrar resposta",
                        onClick = { showAnswer = true },
                        modifier = Modifier.fillMaxWidth()
                    )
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
                    Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                        TheologyStatCard(
                            label = "Para revisar hoje",
                            value = state.dueCards.size.toString(),
                            supportingText = "de ${state.allCards.size} cartões",
                            accentColor = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f)
                        )
                        TheologyStatCard(
                            label = "Retenção SM-2",
                            value = "${state.retentionPercent}%",
                            supportingText = "acertos acumulados",
                            accentColor = PlanoTheme.extendedColors.success,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                if (state.dueCards.isNotEmpty()) {
                    item {
                        TheologyButton(
                            text = "Revisar ${state.dueCards.size} cartão(ões) agora",
                            onClick = { reviewingMode = true; showAnswer = false },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                // Mapa visual de retenção inspirado em grades de repetição espaçada
                if (state.allCards.isNotEmpty()) {
                    item {
                        TheologyCard {
                            SectionHeader(eyebrow = "Mapa de domínio", title = "Retenção por cartão")
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            val chunked = state.allCards.take(84).chunked(12)
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                chunked.forEach { rowCards ->
                                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                        rowCards.forEach { card ->
                                            val tileColor = when {
                                                card.totalReviews == 0 -> MaterialTheme.colorScheme.surfaceVariant
                                                card.retentionRate >= 0.8f -> MaterialTheme.colorScheme.primary
                                                card.retentionRate >= 0.5f -> PlanoTheme.extendedColors.goldAccent
                                                else -> MaterialTheme.colorScheme.error.copy(alpha = 0.65f)
                                            }
                                            Box(
                                                modifier = Modifier
                                                    .size(16.dp)
                                                    .clip(RoundedCornerShape(4.dp))
                                                    .background(tileColor)
                                            )
                                        }
                                    }
                                }
                            }
                        }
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

                if (state.allCards.isEmpty()) {
                    item {
                        TheologyEmptyState(
                            title = "Nenhum flashcard criado ainda",
                            message = "Crie seus próprios cartões manualmente ou a partir de suas anotações no Caderno Teológico. Nenhum conteúdo teológico é inventado automaticamente.",
                            actionLabel = "Criar primeiro flashcard",
                            onAction = { showCreateDialog = true }
                        )
                    }
                } else {
                    items(state.allCards, key = { it.id }) { card ->
                        TheologyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${card.discipline} · Próx.: ${ExcelDateConverter.formatBrDate(card.nextReviewDate)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = PlanoTheme.extendedColors.goldAccent
                                )
                                IconButton(onClick = { onDeleteCard(card.id) }) {
                                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Excluir flashcard")
                                }
                            }
                            Text(card.front, style = MaterialTheme.typography.titleSmall)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = card.back,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 3
                            )
                        }
                    }
                }
            }
        }
    }

    if (showCreateDialog) {
        var discipline by remember { mutableStateOf(state.selectedDiscipline ?: state.disciplines.firstOrNull().orEmpty()) }
        var front by remember { mutableStateOf("") }
        var back by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showCreateDialog = false },
            title = { Text("Novo flashcard pessoal") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                    TheologyTextField(value = discipline, onValueChange = { discipline = it }, label = "Disciplina")
                    TheologyTextField(value = front, onValueChange = { front = it }, label = "Frente (Pergunta ou conceito)", singleLine = false, minLines = 2)
                    TheologyTextField(value = back, onValueChange = { back = it }, label = "Verso (Resposta e referência)", singleLine = false, minLines = 3)
                }
            },
            confirmButton = {
                TheologyButton(
                    text = "Salvar",
                    onClick = {
                        onCreateCard(discipline, front, back)
                        showCreateDialog = false
                    },
                    enabled = front.isNotBlank() && back.isNotBlank()
                )
            },
            dismissButton = {
                TextButton(onClick = { showCreateDialog = false }) { Text("Cancelar") }
            }
        )
    }
}
