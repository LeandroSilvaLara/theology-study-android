package br.com.planoteologico2027.feature.library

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
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.BookFilterEngine
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.BookAcquisition
import br.com.planoteologico2027.core.model.BookIndexUnit
import br.com.planoteologico2027.core.model.IndexVerificationCategory
import br.com.planoteologico2027.core.model.TheologicalBook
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
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import javax.inject.Inject

enum class LibraryTab(val label: String) {
    BOOKS("Bibliografia (109)"),
    INDEXES("Índices (225)"),
    ACQUISITIONS("A adquirir")
}

data class LibraryScreenData(
    val selectedTab: LibraryTab,
    val query: String,
    val selectedDiscipline: String?,
    val disciplines: List<String>,
    val books: List<TheologicalBook>,
    val indexes: List<BookIndexUnit>,
    val acquisitions: List<BookAcquisition>,
    val totalBooksCount: Int,
    val totalIndexesCount: Int
)

@HiltViewModel
class LibraryViewModel @Inject constructor(
    repository: PlanoRepository
) : ViewModel() {

    private val _selectedTab = MutableStateFlow(LibraryTab.BOOKS)
    private val _query = MutableStateFlow("")
    private val _discipline = MutableStateFlow<String?>(null)

    val uiState: StateFlow<UiState<LibraryScreenData>> = combine(
        repository.observeBooks(),
        repository.observeBookIndexes(),
        repository.observeAcquisitions(),
        combine(_selectedTab, _query, _discipline) { t, q, d -> Triple(t, q, d) }
    ) { books, indexes, acquisitions, (tab, query, discipline) ->
        val q = query.trim().lowercase()
        val filteredBooks = BookFilterEngine.filter(books, query, discipline)
        val filteredIndexes = indexes.filter { unit ->
            val matchDisc = discipline == null || unit.discipline == discipline
            val matchQ = q.isEmpty() ||
                unit.bookAndAuthor.lowercase().contains(q) ||
                unit.contentTitle.lowercase().contains(q) ||
                unit.unit.lowercase().contains(q) ||
                unit.discipline.lowercase().contains(q)
            matchDisc && matchQ
        }
        val filteredAcquisitions = acquisitions.filter { item ->
            q.isEmpty() ||
                item.title.lowercase().contains(q) ||
                item.authors.lowercase().contains(q) ||
                item.publisher.lowercase().contains(q)
        }
        UiState.Success(
            LibraryScreenData(
                selectedTab = tab,
                query = query,
                selectedDiscipline = discipline,
                disciplines = books.map { it.discipline }.distinct(),
                books = filteredBooks,
                indexes = filteredIndexes,
                acquisitions = filteredAcquisitions,
                totalBooksCount = books.size,
                totalIndexesCount = indexes.size
            )
        )
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar biblioteca teológica.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun selectTab(tab: LibraryTab) {
        _selectedTab.value = tab
    }

    fun updateQuery(query: String) {
        _query.value = query
    }

    fun selectDiscipline(discipline: String?) {
        _discipline.value = discipline
    }
}

@Composable
fun LibraryRoute(
    viewModel: LibraryViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    LibraryScreen(
        state = state,
        onSelectTab = viewModel::selectTab,
        onQueryChange = viewModel::updateQuery,
        onSelectDiscipline = viewModel::selectDiscipline
    )
}

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun LibraryScreen(
    state: UiState<LibraryScreenData>,
    onSelectTab: (LibraryTab) -> Unit,
    onQueryChange: (String) -> Unit,
    onSelectDiscipline: (String?) -> Unit
) {
    when (state) {
        UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(PlanoSpacing.md))
        is UiState.Empty -> EmptyStateView("Biblioteca vazia", state.message, Modifier.padding(PlanoSpacing.md))
        is UiState.Error -> ErrorStateView(state.message, Modifier.padding(PlanoSpacing.md))
        is UiState.Success -> {
            val data = state.data
            Column(modifier = Modifier.fillMaxSize()) {
                PrimaryTabRow(selectedTabIndex = data.selectedTab.ordinal) {
                    LibraryTab.entries.forEach { tab ->
                        Tab(
                            selected = data.selectedTab == tab,
                            onClick = { onSelectTab(tab) },
                            text = { Text(tab.label, maxLines = 1) }
                        )
                    }
                }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                ) {
                    item {
                        OutlinedTextField(
                            value = data.query,
                            onValueChange = onQueryChange,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = { Text("Pesquisar por título, autor ou matéria") },
                            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = "Pesquisar") },
                            trailingIcon = {
                                if (data.query.isNotEmpty()) {
                                    IconButton(onClick = { onQueryChange("") }) {
                                        Icon(Icons.Outlined.Clear, contentDescription = "Limpar")
                                    }
                                }
                            },
                            singleLine = true
                        )
                    }

                    if (data.selectedTab != LibraryTab.ACQUISITIONS) {
                        item {
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                item {
                                    FilterChip(
                                        selected = data.selectedDiscipline == null,
                                        onClick = { onSelectDiscipline(null) },
                                        label = { Text("Todas as matérias") }
                                    )
                                }
                                items(data.disciplines) { disc ->
                                    FilterChip(
                                        selected = data.selectedDiscipline == disc,
                                        onClick = { onSelectDiscipline(if (data.selectedDiscipline == disc) null else disc) },
                                        label = { Text(disc) }
                                    )
                                }
                            }
                        }
                    }

                    when (data.selectedTab) {
                        LibraryTab.BOOKS -> {
                            if (data.books.isEmpty()) {
                                item {
                                    EmptyStateView("Nenhuma obra encontrada", "Tente outro termo de pesquisa ou limpe o filtro.")
                                }
                            } else {
                                items(data.books, key = { it.id }) { book ->
                                    BookCard(book)
                                }
                            }
                        }
                        LibraryTab.INDEXES -> {
                            item {
                                EditorialCard(
                                    containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                    borderColor = MaterialTheme.colorScheme.outlineVariant
                                ) {
                                    Text(
                                        text = "Rastreabilidade oficial: distingue índice confirmado, mapa temático e ausência de sumário público sem inventar páginas ou capítulos.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            items(data.indexes, key = { it.id }) { unit ->
                                BookIndexCard(unit)
                            }
                        }
                        LibraryTab.ACQUISITIONS -> {
                            item {
                                EditorialCard(
                                    containerColor = PlanoTheme.extendedColors.warningContainer,
                                    borderColor = PlanoTheme.extendedColors.warning.copy(alpha = 0.35f)
                                ) {
                                    Text(
                                        text = "Referências comerciais históricas",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = PlanoTheme.extendedColors.warning
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = "As faixas de preço abaixo correspondem exclusivamente à data de verificação original registrada na planilha oficial. Não representam cotações em tempo real.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }
                            }
                            items(data.acquisitions, key = { it.id }) { acq ->
                                AcquisitionCard(acq)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BookCard(book: TheologicalBook) {
    EditorialCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            EditorialStatusBadge(
                label = book.discipline,
                containerColor = MaterialTheme.colorScheme.primaryContainer,
                contentColor = MaterialTheme.colorScheme.onPrimaryContainer
            )
            Text(
                text = "Ordem #${book.readingOrder}",
                style = MaterialTheme.typography.labelMedium,
                color = PlanoTheme.extendedColors.goldAccent
            )
        }
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = book.title, style = MaterialTheme.typography.titleLarge)
        Text(text = book.authors, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
        BookMetaLine("Editora", book.publisher)
        BookMetaLine("Nível de estudo", book.studyLevel)
        BookMetaLine("Função no percurso", book.curriculumRole)
        BookMetaLine("Uso no plano", book.planUsage)
        BookMetaLine("Fonte de confirmação", book.confirmationSource)
    }
}

@Composable
private fun BookIndexCard(unit: BookIndexUnit) {
    val badgeColors = when (unit.verificationCategory) {
        IndexVerificationCategory.CONFIRMADO -> PlanoTheme.extendedColors.successContainer to PlanoTheme.extendedColors.success
        IndexVerificationCategory.MAPA_TEMATICO -> PlanoTheme.extendedColors.goldContainer to PlanoTheme.extendedColors.onGoldContainer
        IndexVerificationCategory.SEM_SUMARIO_PUBLICO -> PlanoTheme.extendedColors.warningContainer to PlanoTheme.extendedColors.warning
    }
    EditorialCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            EditorialStatusBadge(
                label = unit.verificationCategory.label,
                containerColor = badgeColors.first,
                contentColor = badgeColors.second
            )
            Text(
                text = unit.unit,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary
            )
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(text = unit.bookAndAuthor, style = MaterialTheme.typography.titleSmall)
        Text(text = unit.contentTitle, style = MaterialTheme.typography.bodyMedium)
        unit.initialPage?.let { page ->
            Text(text = "Página inicial de referência: $page", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = "Status original: ${unit.rawStatus}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (unit.editionObservation.isNotBlank()) {
            Text(text = unit.editionObservation, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        unit.publicSource?.let { src ->
            Spacer(modifier = Modifier.height(2.dp))
            Text(text = "Fonte: $src", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
        }
    }
}

@Composable
private fun AcquisitionCard(item: BookAcquisition) {
    EditorialCard {
        EditorialStatusBadge(
            label = "Prioridade: ${item.priority}",
            containerColor = PlanoTheme.extendedColors.goldContainer,
            contentColor = PlanoTheme.extendedColors.onGoldContainer
        )
        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
        Text(text = item.title, style = MaterialTheme.typography.titleLarge)
        Text(text = "${item.authors} · ${item.publisher}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
        BookMetaLine("Quando usar", item.whenToUse)
        BookMetaLine("Finalidade acadêmica", item.academicPurpose)
        BookMetaLine("Faixa histórica observada", item.observedRangeText)
        BookMetaLine("Lojas consultadas", item.consultedRetailers)
        BookMetaLine("Verificação original", item.historicalVerificationNote)
    }
}

@Composable
private fun BookMetaLine(label: String, value: String) {
    if (value.isBlank()) return
    Column(modifier = Modifier.padding(vertical = 2.dp)) {
        Text(text = label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(text = value, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
    }
}
