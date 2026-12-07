package br.com.planoteologico2027.feature.library

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import br.com.planoteologico2027.core.common.BookFilterEngine
import br.com.planoteologico2027.core.database.repository.DynamicPlanRepository
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.BookAcquisition
import br.com.planoteologico2027.core.model.BookIndexUnit
import br.com.planoteologico2027.core.model.CustomBook
import br.com.planoteologico2027.core.model.CustomBookStatus
import br.com.planoteologico2027.core.model.IndexVerificationCategory
import br.com.planoteologico2027.core.model.TheologicalBook
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.TheologyBookForm
import br.com.planoteologico2027.core.ui.TheologyConfirmationDialog
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class LibraryTab(val label: String) {
    BOOKS("Oficial (109)"),
    PERSONAL("Meus livros"),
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
    val totalIndexesCount: Int,
    val customBooks: List<CustomBook> = emptyList(),
    val selectedFormat: String? = null
)

@HiltViewModel
class LibraryViewModel @Inject constructor(
    repository: PlanoRepository,
    private val dynamicPlanRepository: DynamicPlanRepository
) : ViewModel() {

    private val _selectedTab = MutableStateFlow(LibraryTab.BOOKS)
    private val _query = MutableStateFlow("")
    private val _discipline = MutableStateFlow<String?>(null)
    private val _format = MutableStateFlow<String?>(null)

    val uiState: StateFlow<UiState<LibraryScreenData>> = combine(
        repository.observeBooks(),
        repository.observeBookIndexes(),
        repository.observeAcquisitions(),
        dynamicPlanRepository.observeCustomBooks(),
        combine(_selectedTab, _query, _discipline, _format) { t, q, d, f ->
            LibraryFilterState(t, q, d, f)
        }
    ) { books, indexes, acquisitions, customBooks, filters ->
        val q = filters.query.trim().lowercase()
        val filteredBooks = BookFilterEngine.filter(books, filters.query, filters.discipline)
        val filteredCustomBooks = customBooks.filter { book ->
            val matchFmt = filters.format == null || book.bookFormat.equals(filters.format, ignoreCase = true)
            val matchQ = q.isEmpty() ||
                book.title.lowercase().contains(q) ||
                book.author.lowercase().contains(q) ||
                book.publisher.lowercase().contains(q) ||
                book.category.lowercase().contains(q)
            matchFmt && matchQ
        }
        val filteredIndexes = indexes.filter { unit ->
            val matchDisc = filters.discipline == null || unit.discipline == filters.discipline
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
                selectedTab = filters.tab,
                query = filters.query,
                selectedDiscipline = filters.discipline,
                disciplines = books.map { it.discipline }.distinct(),
                books = filteredBooks,
                indexes = filteredIndexes,
                acquisitions = filteredAcquisitions,
                totalBooksCount = books.size,
                totalIndexesCount = indexes.size,
                customBooks = filteredCustomBooks,
                selectedFormat = filters.format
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

    fun selectFormat(format: String?) {
        _format.value = format
    }

    fun createCustomBook(
        title: String,
        author: String,
        publisher: String,
        totalPages: Int?,
        bookFormat: String
    ) {
        viewModelScope.launch {
            dynamicPlanRepository.saveCustomBook(
                CustomBook(
                    id = "",
                    title = title,
                    author = author,
                    publisher = publisher,
                    totalPages = totalPages,
                    pagesRead = 0,
                    bookFormat = bookFormat,
                    status = CustomBookStatus.NOT_STARTED.code
                )
            )
            _selectedTab.value = LibraryTab.PERSONAL
        }
    }

    fun cycleBookStatus(book: CustomBook) {
        viewModelScope.launch {
            val nextStatus = when (CustomBookStatus.fromCode(book.status)) {
                CustomBookStatus.NOT_STARTED -> CustomBookStatus.READING
                CustomBookStatus.READING -> CustomBookStatus.COMPLETED
                CustomBookStatus.COMPLETED -> CustomBookStatus.PAUSED
                CustomBookStatus.PAUSED -> CustomBookStatus.WISHLIST
                CustomBookStatus.WISHLIST -> CustomBookStatus.NOT_STARTED
                CustomBookStatus.ARCHIVED -> CustomBookStatus.NOT_STARTED
            }
            val nextPages = if (nextStatus == CustomBookStatus.COMPLETED && book.totalPages != null) {
                book.totalPages
            } else if (nextStatus == CustomBookStatus.WISHLIST) {
                0
            } else {
                book.pagesRead
            }
            dynamicPlanRepository.saveCustomBook(
                book.copy(status = nextStatus.code, pagesRead = nextPages)
            )
        }
    }

    fun deleteCustomBook(bookId: String) {
        viewModelScope.launch {
            dynamicPlanRepository.deleteCustomBook(bookId)
        }
    }
}

private data class LibraryFilterState(
    val tab: LibraryTab,
    val query: String,
    val discipline: String?,
    val format: String?
)

@Composable
fun LibraryRoute(
    viewModel: LibraryViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    LibraryScreen(
        state = state,
        onSelectTab = viewModel::selectTab,
        onQueryChange = viewModel::updateQuery,
        onSelectDiscipline = viewModel::selectDiscipline,
        onSelectFormat = viewModel::selectFormat,
        onCreateCustomBook = viewModel::createCustomBook,
        onCycleCustomBookStatus = viewModel::cycleBookStatus,
        onDeleteCustomBook = viewModel::deleteCustomBook
    )
}

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun LibraryScreen(
    state: UiState<LibraryScreenData>,
    onSelectTab: (LibraryTab) -> Unit,
    onQueryChange: (String) -> Unit,
    onSelectDiscipline: (String?) -> Unit,
    onSelectFormat: (String?) -> Unit = {},
    onCreateCustomBook: (title: String, author: String, publisher: String, totalPages: Int?, bookFormat: String) -> Unit = { _, _, _, _, _ -> },
    onCycleCustomBookStatus: (CustomBook) -> Unit = {},
    onDeleteCustomBook: (String) -> Unit = {}
) {
    var showAddBookDialog by remember { mutableStateOf(false) }
    var bookToDelete by remember { mutableStateOf<CustomBook?>(null) }

    when (state) {
        UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(PlanoSpacing.md))
        is UiState.Empty -> EmptyStateView("Biblioteca vazia", state.message, Modifier.padding(PlanoSpacing.md))
        is UiState.Error -> ErrorStateView(state.message, Modifier.padding(PlanoSpacing.md))
        is UiState.Success -> {
            val data = state.data
            Column(modifier = Modifier.fillMaxSize()) {
                PrimaryScrollableTabRow(
                    selectedTabIndex = data.selectedTab.ordinal,
                    edgePadding = PlanoSpacing.md
                ) {
                    LibraryTab.entries.forEach { tab ->
                        Tab(
                            selected = data.selectedTab == tab,
                            onClick = { onSelectTab(tab) },
                            text = { Text(tab.label, maxLines = 1) }
                        )
                    }
                }
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .imePadding(),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                ) {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedTextField(
                                value = data.query,
                                onValueChange = onQueryChange,
                                modifier = Modifier.weight(1f),
                                placeholder = { Text("Pesquisar por título, autor ou matéria") },
                                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = "Pesquisar") },
                                trailingIcon = {
                                    if (data.query.isNotEmpty()) {
                                        IconButton(onClick = { onQueryChange("") }) {
                                            Icon(Icons.Outlined.Clear, contentDescription = "Limpar pesquisa")
                                        }
                                    }
                                },
                                singleLine = true
                            )
                            Button(
                                onClick = { showAddBookDialog = true },
                                modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
                            ) {
                                Icon(Icons.Outlined.Add, contentDescription = "Adicionar livro")
                                Spacer(Modifier.width(4.dp))
                                Text("Livro")
                            }
                        }
                    }

                    if (data.selectedTab == LibraryTab.PERSONAL) {
                        item {
                            val formats = listOf("Físico", "Digital", "Kindle")
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                item {
                                    FilterChip(
                                        selected = data.selectedFormat == null,
                                        onClick = { onSelectFormat(null) },
                                        label = { Text("Todos os formatos") }
                                    )
                                }
                                items(formats) { fmt ->
                                    FilterChip(
                                        selected = data.selectedFormat == fmt,
                                        onClick = { onSelectFormat(if (data.selectedFormat == fmt) null else fmt) },
                                        label = { Text(fmt) }
                                    )
                                }
                            }
                        }
                    } else if (data.selectedTab != LibraryTab.ACQUISITIONS) {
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
                        LibraryTab.PERSONAL -> {
                            if (data.customBooks.isEmpty()) {
                                item {
                                    EmptyStateView(
                                        title = "Nenhum livro pessoal cadastrado",
                                        message = "Toque em \"+ Livro\" para registrar seus livros físicos, digitais ou Kindle e acompanhar suas leituras."
                                    )
                                }
                            } else {
                                items(data.customBooks, key = { it.id }) { custom ->
                                    CustomBookCard(
                                        book = custom,
                                        onCycleStatus = { onCycleCustomBookStatus(custom) },
                                        onDelete = { bookToDelete = custom }
                                    )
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

    if (showAddBookDialog) {
        TheologyBookForm(
            onSubmit = { title, author, publisher, totalPages ->
                onCreateCustomBook(title, author, publisher, totalPages, "Físico")
                showAddBookDialog = false
            },
            onSubmitWithFormat = { title, author, publisher, totalPages, fmt ->
                onCreateCustomBook(title, author, publisher, totalPages, fmt)
                showAddBookDialog = false
            },
            onDismiss = { showAddBookDialog = false }
        )
    }

    bookToDelete?.let { target ->
        TheologyConfirmationDialog(
            title = "Excluir livro pessoal?",
            message = "Deseja remover \"${target.title}\" da sua biblioteca pessoal? O currículo oficial 2027 permanece intacto.",
            confirmLabel = "Excluir",
            destructive = true,
            onConfirm = {
                onDeleteCustomBook(target.id)
                bookToDelete = null
            },
            onDismiss = { bookToDelete = null }
        )
    }
}

@Composable
private fun CustomBookCard(
    book: CustomBook,
    onCycleStatus: () -> Unit,
    onDelete: () -> Unit
) {
    val statusObj = CustomBookStatus.fromCode(book.status)
    val percent = book.readingProgressPercent
    EditorialCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                EditorialStatusBadge(
                    label = book.bookFormat,
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                )
                EditorialStatusBadge(
                    label = statusObj.label,
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                )
            }
            IconButton(onClick = onDelete) {
                Icon(
                    imageVector = Icons.Outlined.DeleteOutline,
                    contentDescription = "Excluir livro ${book.title}",
                    tint = MaterialTheme.colorScheme.error
                )
            }
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = book.title, style = MaterialTheme.typography.titleLarge)
        Text(
            text = if (book.publisher.isNotBlank()) "${book.author} · ${book.publisher}" else book.author,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        if (percent != null && book.totalPages != null && book.totalPages > 0) {
            Spacer(modifier = Modifier.height(8.dp))
            LinearProgressIndicator(
                progress = { (percent / 100f).coerceIn(0f, 1f) },
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "${book.pagesRead ?: 0}/${book.totalPages} páginas ($percent%)",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedButton(
            onClick = onCycleStatus,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = PlanoSpacing.minTouchTarget)
        ) {
            Text("Alterar status de leitura (${statusObj.label})")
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
