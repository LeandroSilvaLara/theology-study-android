package br.com.planoteologico2027.feature.assignments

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.common.GradeValidator
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.AcademicModelSection
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.AssignmentWithProgress
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class AssignmentsScreenData(
    val assignments: List<AssignmentWithProgress>,
    val models: List<AcademicModelSection>,
    val deliveredCount: Int
)

@HiltViewModel
class AssignmentsViewModel @Inject constructor(
    private val repository: PlanoRepository
) : ViewModel() {

    private val _feedback = MutableStateFlow<String?>(null)
    val feedback: StateFlow<String?> = _feedback.asStateFlow()

    val uiState: StateFlow<UiState<AssignmentsScreenData>> = combine(
        repository.observeAssignmentsWithProgress(),
        repository.observeAcademicModels()
    ) { items, models ->
        if (items.isEmpty()) {
            UiState.Empty("Nenhuma entrega ou avaliação carregada.")
        } else {
            UiState.Success(
                AssignmentsScreenData(
                    assignments = items,
                    models = models,
                    deliveredCount = items.count { it.progress.status == AssignmentStatus.ENTREGUE }
                )
            )
        }
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar avaliações.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun saveAssignment(
        assignmentId: String,
        status: AssignmentStatus,
        gradeInput: String,
        observations: String
    ): String? {
        return when (val result = GradeValidator.validateInput(gradeInput)) {
            is GradeValidator.GradeValidationResult.Invalid -> result.errorMessage
            is GradeValidator.GradeValidationResult.Valid -> {
                viewModelScope.launch {
                    repository.saveAssignmentProgress(
                        AssignmentProgress(
                            assignmentId = assignmentId,
                            status = status,
                            grade = result.value,
                            observations = observations.trim()
                        )
                    )
                    _feedback.value = "Avaliação salva com sucesso."
                }
                null
            }
        }
    }

    fun consumeFeedback() {
        _feedback.value = null
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AssignmentsRoute(
    onBack: () -> Unit,
    onOpenModels: () -> Unit,
    viewModel: AssignmentsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedback.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(feedback) {
        val msg = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.consumeFeedback()
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Avaliações e Entregas") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Voltar")
                    }
                },
                actions = {
                    IconButton(onClick = onOpenModels) {
                        Icon(Icons.Outlined.Description, contentDescription = "Modelos acadêmicos")
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Sem entregas", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                val data = current.data
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                ) {
                    item {
                        EditorialCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("38 AVALIAÇÕES OFICIAIS", style = MaterialTheme.typography.labelSmall, color = PlanoTheme.extendedColors.goldAccent)
                                    Text("${data.deliveredCount} de ${data.assignments.size} entregues", style = MaterialTheme.typography.titleMedium)
                                }
                                OutlinedButton(onClick = onOpenModels) {
                                    Text("Modelos")
                                }
                            }
                        }
                    }

                    items(data.assignments, key = { it.assignment.id }) { item ->
                        AssignmentCard(
                            item = item,
                            onSave = { status, gradeText, obs ->
                                viewModel.saveAssignment(item.assignment.id, status, gradeText, obs)
                            }
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AssignmentCard(
    item: AssignmentWithProgress,
    onSave: (AssignmentStatus, String, String) -> String?
) {
    val a = item.assignment
    var status by remember(a.id, item.progress.status) { mutableStateOf(item.progress.status) }
    var gradeInput by remember(a.id, item.progress.grade) {
        mutableStateOf(item.progress.grade?.toString()?.replace('.', ',') ?: "")
    }
    var observations by remember(a.id, item.progress.observations) { mutableStateOf(item.progress.observations) }
    var gradeError by remember(a.id) { mutableStateOf<String?>(null) }

    EditorialCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            EditorialStatusBadge(
                label = a.discipline,
                containerColor = MaterialTheme.colorScheme.primaryContainer,
                contentColor = MaterialTheme.colorScheme.onPrimaryContainer
            )
            Text(
                text = ExcelDateConverter.formatBrDate(a.date),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = a.description, style = MaterialTheme.typography.titleMedium)
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = "Critério: ${a.criteria}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (a.associatedModel.isNotBlank() && a.associatedModel != "—") {
            Text(text = "Modelo associado: ${a.associatedModel}", style = MaterialTheme.typography.bodySmall, color = PlanoTheme.extendedColors.goldAccent)
        }
        HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.sm))

        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
            AssignmentStatus.entries.forEachIndexed { idx, opt ->
                SegmentedButton(
                    selected = status == opt,
                    onClick = { status = opt },
                    shape = SegmentedButtonDefaults.itemShape(idx, AssignmentStatus.entries.size)
                ) {
                    Text(opt.label, maxLines = 1)
                }
            }
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.sm))
        OutlinedTextField(
            value = gradeInput,
            onValueChange = {
                gradeInput = it
                gradeError = null
            },
            label = { Text("Nota (0 a 10)") },
            isError = gradeError != null,
            supportingText = gradeError?.let { err -> { Text(err) } },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        OutlinedTextField(
            value = observations,
            onValueChange = { observations = it },
            label = { Text("Observações") },
            minLines = 2,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(PlanoSpacing.sm))
        Button(
            onClick = { gradeError = onSave(status, gradeInput, observations) },
            modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
        ) {
            Text("Salvar avaliação")
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AcademicModelsRoute(
    onBack: () -> Unit,
    viewModel: AssignmentsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Modelos Acadêmicos") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Voltar")
                    }
                }
            )
        }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Sem modelos", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                ) {
                    items(current.data.models, key = { it.id }) { section ->
                        EditorialCard {
                            Text(
                                text = section.title,
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            section.items.forEachIndexed { idx, row ->
                                if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(text = row.label, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                                    row.weight?.let { w ->
                                        Text(text = "Peso: $w", style = MaterialTheme.typography.labelMedium, color = PlanoTheme.extendedColors.goldAccent)
                                    }
                                }
                                row.description?.let { desc ->
                                    Text(text = desc, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
