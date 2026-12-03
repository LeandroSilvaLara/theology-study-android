package br.com.planoteologico2027.feature.notes

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Star
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material.icons.outlined.Style
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.usecase.CreateFlashcardFromNoteUseCase
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.ConfirmDeleteDialog
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EditorialStatusBadge
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.TheologyFilterChip
import br.com.planoteologico2027.core.ui.TheologySearchBar
import br.com.planoteologico2027.core.ui.TheologyTopAppBar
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

data class NotesScreenData(
    val query: String,
    val selectedType: NoteEntityType?,
    val favoritesOnly: Boolean,
    val selectedTag: String?,
    val availableTags: List<String>,
    val notes: List<PersonalNote>,
    val totalCount: Int
)

@HiltViewModel
class NotesViewModel @Inject constructor(
    private val repository: PlanoRepository,
    private val createFlashcardFromNote: CreateFlashcardFromNoteUseCase
) : ViewModel() {

    private val _query = MutableStateFlow("")
    private val _selectedType = MutableStateFlow<NoteEntityType?>(null)
    private val _favoritesOnly = MutableStateFlow(false)
    private val _selectedTag = MutableStateFlow<String?>(null)
    private val _feedback = MutableStateFlow<String?>(null)
    val feedback: StateFlow<String?> = _feedback.asStateFlow()

    val uiState: StateFlow<UiState<NotesScreenData>> = combine(
        repository.observePersonalNotes(),
        _query,
        _selectedType,
        _favoritesOnly,
        _selectedTag
    ) { allNotes, query, filterType, favOnly, tagFilter ->
        val q = query.trim().lowercase()
        val allTags = allNotes.flatMap { it.tags }.distinct().sorted()
        val filtered = allNotes.filter { note ->
            val matchType = filterType == null || note.entityType == filterType
            val matchFav = !favOnly || note.isFavorite
            val matchTag = tagFilter == null || tagFilter in note.tags
            val matchQ = q.isEmpty() ||
                note.title.lowercase().contains(q) ||
                note.content.lowercase().contains(q) ||
                note.discipline.lowercase().contains(q) ||
                note.scriptureReference.lowercase().contains(q) ||
                note.bookReference.lowercase().contains(q) ||
                note.tags.any { it.lowercase().contains(q) }
            matchType && matchFav && matchTag && matchQ
        }
        UiState.Success(
            NotesScreenData(
                query = query,
                selectedType = filterType,
                favoritesOnly = favOnly,
                selectedTag = tagFilter,
                availableTags = allTags,
                notes = filtered,
                totalCount = allNotes.size
            )
        )
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar caderno teológico.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun updateQuery(query: String) { _query.value = query }
    fun selectType(type: NoteEntityType?) { _selectedType.value = type }
    fun toggleFavoritesOnly() { _favoritesOnly.value = !_favoritesOnly.value }
    fun selectTag(tag: String?) { _selectedTag.value = if (_selectedTag.value == tag) null else tag }

    fun saveNote(
        id: String?,
        title: String,
        content: String,
        entityType: NoteEntityType,
        entityId: String?,
        entityLabel: String?,
        discipline: String,
        tagsRaw: String,
        scriptureReference: String,
        bookReference: String,
        isFavorite: Boolean
    ) {
        if (title.isBlank() && content.isBlank()) return
        val tags = tagsRaw.split(",", ";", " ").map { it.trim().removePrefix("#") }.filter { it.isNotBlank() }.distinct()
        viewModelScope.launch {
            repository.savePersonalNote(
                id = id,
                title = title.ifBlank { "Anotação sem título" },
                content = content,
                entityType = entityType,
                entityId = entityId,
                entityLabel = entityLabel,
                discipline = discipline,
                tags = tags,
                scriptureReference = scriptureReference,
                bookReference = bookReference,
                isFavorite = isFavorite
            )
            _feedback.value = "Anotação salva no Caderno Teológico."
        }
    }

    fun toggleFavorite(note: PersonalNote) {
        viewModelScope.launch {
            repository.savePersonalNote(
                id = note.id,
                title = note.title,
                content = note.content,
                entityType = note.entityType,
                entityId = note.entityId,
                entityLabel = note.entityLabel,
                discipline = note.discipline,
                tags = note.tags,
                scriptureReference = note.scriptureReference,
                bookReference = note.bookReference,
                isFavorite = !note.isFavorite
            )
        }
    }

    fun convertToFlashcard(note: PersonalNote) {
        viewModelScope.launch {
            createFlashcardFromNote(note)
            _feedback.value = "Flashcard criado a partir de \"${note.title}\"."
        }
    }

    fun deleteNote(noteId: String) {
        viewModelScope.launch {
            repository.deletePersonalNote(noteId)
            _feedback.value = "Anotação excluída."
        }
    }

    fun consumeFeedback() { _feedback.value = null }
}

@Composable
fun NotesRoute(
    onBack: () -> Unit,
    linkedEntityType: String? = null,
    linkedEntityId: String? = null,
    linkedEntityLabel: String? = null,
    viewModel: NotesViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedback.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(feedback) {
        val msg = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.consumeFeedback()
    }

    NotesScreen(
        state = state,
        snackbarHostState = snackbarHostState,
        linkedEntityType = linkedEntityType,
        linkedEntityId = linkedEntityId,
        linkedEntityLabel = linkedEntityLabel,
        onBack = onBack,
        onQueryChange = viewModel::updateQuery,
        onToggleFavoritesOnly = viewModel::toggleFavoritesOnly,
        onSelectType = viewModel::selectType,
        onSelectTag = viewModel::selectTag,
        onToggleFavorite = viewModel::toggleFavorite,
        onConvertToFlashcard = viewModel::convertToFlashcard,
        onSaveNote = { id, title, content, entityType, entityId, entityLabel, discipline, tagsRaw, scripture, book, isFavorite ->
            viewModel.saveNote(
                id = id,
                title = title,
                content = content,
                entityType = entityType,
                entityId = entityId,
                entityLabel = entityLabel,
                discipline = discipline,
                tagsRaw = tagsRaw,
                scriptureReference = scripture,
                bookReference = book,
                isFavorite = isFavorite
            )
        },
        onDeleteNote = viewModel::deleteNote
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun NotesScreen(
    state: UiState<NotesScreenData>,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    linkedEntityType: String? = null,
    linkedEntityId: String? = null,
    linkedEntityLabel: String? = null,
    onBack: () -> Unit,
    onQueryChange: (String) -> Unit,
    onToggleFavoritesOnly: () -> Unit,
    onSelectType: (NoteEntityType?) -> Unit,
    onSelectTag: (String) -> Unit,
    onToggleFavorite: (PersonalNote) -> Unit,
    onConvertToFlashcard: (PersonalNote) -> Unit,
    onSaveNote: (
        id: String?,
        title: String,
        content: String,
        entityType: NoteEntityType,
        entityId: String?,
        entityLabel: String?,
        discipline: String,
        tagsRaw: String,
        scriptureReference: String,
        bookReference: String,
        isFavorite: Boolean
    ) -> Unit,
    onDeleteNote: (String) -> Unit
) {
    var editingNote by remember { mutableStateOf<PersonalNote?>(null) }
    var showCreateDialog by remember { mutableStateOf(linkedEntityId != null) }
    var pendingDeleteNote by remember { mutableStateOf<PersonalNote?>(null) }

    Scaffold(
        topBar = {
            TheologyTopAppBar(
                title = "Caderno Teológico",
                subtitle = "Tags, referências bíblicas, favoritos e flashcards",
                onBack = onBack
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) },
        floatingActionButton = {
            FloatingActionButton(onClick = { showCreateDialog = true }) {
                Icon(Icons.Outlined.Add, contentDescription = "Nova anotação")
            }
        }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Sem anotações", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                val data = current.data
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                ) {
                    item {
                        TheologySearchBar(
                            query = data.query,
                            onQueryChange = onQueryChange,
                            placeholder = "Buscar por título, versículo, livro ou #tag..."
                        )
                    }
                    item {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                            item {
                                TheologyFilterChip(
                                    label = "Favoritas ★",
                                    selected = data.favoritesOnly,
                                    onClick = onToggleFavoritesOnly
                                )
                            }
                            item {
                                TheologyFilterChip(
                                    label = "Todas (${data.totalCount})",
                                    selected = data.selectedType == null,
                                    onClick = { onSelectType(null) }
                                )
                            }
                            items(NoteEntityType.entries) { type ->
                                TheologyFilterChip(
                                    label = type.label,
                                    selected = data.selectedType == type,
                                    onClick = { onSelectType(if (data.selectedType == type) null else type) }
                                )
                            }
                        }
                    }

                    if (data.availableTags.isNotEmpty()) {
                        item {
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items(data.availableTags) { tag ->
                                    TheologyFilterChip(
                                        label = "#$tag",
                                        selected = data.selectedTag == tag,
                                        onClick = { onSelectTag(tag) }
                                    )
                                }
                            }
                        }
                    }

                    if (data.notes.isEmpty()) {
                        item {
                            EmptyStateView(
                                title = "Nenhuma anotação encontrada",
                                message = "Organize seus estudos por disciplina, texto bíblico, obra bibliográfica e tags.",
                                actionLabel = "Criar anotação",
                                onAction = { showCreateDialog = true }
                            )
                        }
                    } else {
                        items(data.notes, key = { it.id }) { note ->
                            EditorialCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    EditorialStatusBadge(
                                        label = note.discipline.ifBlank { note.entityType.label },
                                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                                    )
                                    Row {
                                        IconButton(onClick = { onToggleFavorite(note) }) {
                                            Icon(
                                                if (note.isFavorite) Icons.Outlined.Star else Icons.Outlined.StarOutline,
                                                contentDescription = "Favoritar",
                                                tint = if (note.isFavorite) PlanoTheme.extendedColors.goldAccent else MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        IconButton(onClick = { onConvertToFlashcard(note) }) {
                                            Icon(Icons.Outlined.Style, contentDescription = "Criar flashcard")
                                        }
                                        IconButton(onClick = { editingNote = note }) {
                                            Icon(Icons.Outlined.Edit, contentDescription = "Editar anotação")
                                        }
                                        IconButton(onClick = { pendingDeleteNote = note }) {
                                            Icon(Icons.Outlined.DeleteOutline, contentDescription = "Excluir anotação")
                                        }
                                    }
                                }
                                if (note.scriptureReference.isNotBlank() || note.bookReference.isNotBlank()) {
                                    Text(
                                        text = listOfNotNull(
                                            note.scriptureReference.takeIf { it.isNotBlank() },
                                            note.bookReference.takeIf { it.isNotBlank() }
                                        ).joinToString(" · "),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = PlanoTheme.extendedColors.goldAccent
                                    )
                                }
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(text = note.title, style = MaterialTheme.typography.titleMedium)
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(text = note.content, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                if (note.tags.isNotEmpty()) {
                                    Spacer(modifier = Modifier.height(6.dp))
                                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        note.tags.forEach { tag ->
                                            Text(
                                                text = "#$tag",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.primary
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
    }

    if (showCreateDialog || editingNote != null) {
        val target = editingNote
        NoteEditorDialog(
            initialNote = target,
            defaultType = target?.entityType ?: NoteEntityType.fromCode(linkedEntityType),
            linkedLabel = target?.entityLabel ?: linkedEntityLabel,
            onDismiss = {
                showCreateDialog = false
                editingNote = null
            },
            onSave = { title, content, type, discipline, tagsRaw, scripture, book, favorite ->
                onSaveNote(
                    target?.id,
                    title,
                    content,
                    type,
                    target?.entityId ?: linkedEntityId,
                    target?.entityLabel ?: linkedEntityLabel,
                    discipline,
                    tagsRaw,
                    scripture,
                    book,
                    favorite
                )
                showCreateDialog = false
                editingNote = null
            }
        )
    }

    pendingDeleteNote?.let { note ->
        ConfirmDeleteDialog(
            title = "Excluir anotação?",
            message = "Deseja excluir definitivamente \"${note.title}\"? Esta ação não pode ser desfeita.",
            onConfirm = {
                onDeleteNote(note.id)
                pendingDeleteNote = null
            },
            onDismiss = { pendingDeleteNote = null }
        )
    }
}

@Composable
private fun NoteEditorDialog(
    initialNote: PersonalNote?,
    defaultType: NoteEntityType,
    linkedLabel: String?,
    onDismiss: () -> Unit,
    onSave: (String, String, NoteEntityType, String, String, String, String, Boolean) -> Unit
) {
    var title by remember { mutableStateOf(initialNote?.title ?: "") }
    var content by remember { mutableStateOf(initialNote?.content ?: "") }
    var selectedType by remember { mutableStateOf(defaultType) }
    var discipline by remember { mutableStateOf(initialNote?.discipline ?: linkedLabel.orEmpty()) }
    var tagsRaw by remember { mutableStateOf(initialNote?.tags?.joinToString(", ") ?: "") }
    var scripture by remember { mutableStateOf(initialNote?.scriptureReference ?: "") }
    var book by remember { mutableStateOf(initialNote?.bookReference ?: "") }
    var isFavorite by remember { mutableStateOf(initialNote?.isFavorite ?: false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initialNote == null) "Nova anotação teológica" else "Editar anotação") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(NoteEntityType.entries) { type ->
                        TheologyFilterChip(label = type.label, selected = selectedType == type, onClick = { selectedType = type })
                    }
                }
                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Título") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = discipline, onValueChange = { discipline = it }, label = { Text("Disciplina") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = scripture, onValueChange = { scripture = it }, label = { Text("Referência bíblica (ex.: Rm 8.1-4)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = book, onValueChange = { book = it }, label = { Text("Livro / capítulo vinculado") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = tagsRaw, onValueChange = { tagsRaw = it }, label = { Text("Tags (separadas por vírgula)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = content, onValueChange = { content = it }, label = { Text("Conteúdo") }, minLines = 3, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(title, content, selectedType, discipline, tagsRaw, scripture, book, isFavorite) },
                enabled = title.isNotBlank() || content.isNotBlank(),
                modifier = Modifier.heightIn(min = PlanoSpacing.minTouchTarget)
            ) {
                Text("Salvar")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}
