package br.com.planoteologico2027.feature.devotional

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.AcademicDateResolver
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.model.DevotionalJournalEntry
import br.com.planoteologico2027.core.model.DevotionalProgress
import br.com.planoteologico2027.core.model.DevotionalWithProgress
import br.com.planoteologico2027.core.model.HighlightColor
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.ReadingHighlight
import br.com.planoteologico2027.core.model.ReadingPreferences
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.UiState
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.util.UUID
import javax.inject.Inject

data class DevotionalScreenData(
    val allDevotionals: List<DevotionalWithProgress>,
    val selectedIndex: Int,
    val selected: DevotionalWithProgress,
    val completedCount: Int,
    val totalCount: Int,
    val readingPreferences: ReadingPreferences,
    val immersiveMode: Boolean,
    val highlights: List<ReadingHighlight>,
    val journalEntries: List<DevotionalJournalEntry>,
    val diaryQuery: String,
    val diaryFavoritesOnly: Boolean
) {
    val annualFraction: Float
        get() = if (totalCount == 0) 0f else completedCount.toFloat() / totalCount.toFloat()
}

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
@HiltViewModel
class DevotionalViewModel @Inject constructor(
    private val repository: PlanoRepository,
    private val preferencesDataStore: UserPreferencesDataStore
) : ViewModel() {

    private val _selectedId = MutableStateFlow<String?>(null)
    private val _immersiveMode = MutableStateFlow(false)
    private val _diaryQuery = MutableStateFlow("")
    private val _diaryFavoritesOnly = MutableStateFlow(false)
    private val _autoSaveStatus = MutableStateFlow<String?>(null)
    val autoSaveStatus: StateFlow<String?> = _autoSaveStatus.asStateFlow()

    private var autoSaveJob: Job? = null

    private val activeHighlights = _selectedId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList())
        else repository.observeReadingHighlights(NoteEntityType.DEVOTIONAL, id)
    }

    val uiState: StateFlow<UiState<DevotionalScreenData>> = combine(
        repository.observeDevotionalsWithProgress(),
        _selectedId,
        _immersiveMode,
        preferencesDataStore.preferences,
        combine(
            activeHighlights,
            repository.observeDevotionalJournal(),
            _diaryQuery,
            _diaryFavoritesOnly
        ) { hl, journal, q, fav -> listOf(hl, journal, q, fav) }
    ) { devotionals, requestedId, immersive, prefs, extras ->
        if (devotionals.isEmpty()) {
            UiState.Empty("Os 365 devocionais ainda não foram carregados.")
        } else {
            val defaultTarget = AcademicDateResolver.contextualDevotional(devotionals, LocalDate.now())
                ?: devotionals.first()
            val targetId = requestedId ?: prefs.readingPreferences.lastVisitedDevotionalId ?: defaultTarget.devotional.id
            val idx = devotionals.indexOfFirst { it.devotional.id == targetId }.takeIf { it >= 0 } ?: 0
            val selectedItem = devotionals[idx]

            @Suppress("UNCHECKED_CAST")
            val highlights = extras[0] as List<ReadingHighlight>
            @Suppress("UNCHECKED_CAST")
            val allJournal = extras[1] as List<DevotionalJournalEntry>
            val q = (extras[2] as String).trim().lowercase()
            val favOnly = extras[3] as Boolean

            val filteredJournal = allJournal.filter { entry ->
                val matchFav = !favOnly || entry.isFavorite
                val matchQ = q.isEmpty() ||
                    entry.reflection.lowercase().contains(q) ||
                    entry.prayerRequest.lowercase().contains(q) ||
                    entry.answeredPrayer.lowercase().contains(q)
                matchFav && matchQ
            }

            UiState.Success(
                DevotionalScreenData(
                    allDevotionals = devotionals,
                    selectedIndex = idx,
                    selected = selectedItem,
                    completedCount = devotionals.count { it.progress.completed },
                    totalCount = devotionals.size,
                    readingPreferences = prefs.readingPreferences,
                    immersiveMode = immersive,
                    highlights = highlights,
                    journalEntries = filteredJournal,
                    diaryQuery = extras[2] as String,
                    diaryFavoritesOnly = favOnly
                )
            )
        }
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar devocionais.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun selectById(devotionalId: String) {
        _selectedId.value = devotionalId
        viewModelScope.launch { preferencesDataStore.setLastVisitedDevotional(devotionalId) }
    }

    fun stepDay(delta: Int) {
        val current = (uiState.value as? UiState.Success)?.data ?: return
        val nextIdx = (current.selectedIndex + delta).coerceIn(0, current.allDevotionals.lastIndex)
        selectById(current.allDevotionals[nextIdx].devotional.id)
    }

    fun toggleImmersiveMode() { _immersiveMode.value = !_immersiveMode.value }

    fun updateFontScale(scale: Float) {
        viewModelScope.launch { preferencesDataStore.setReadingFontScale(scale) }
    }

    fun updateLineHeight(multiplier: Float) {
        viewModelScope.launch { preferencesDataStore.setReadingLineHeight(multiplier) }
    }

    fun updateReadingTheme(theme: ReadingTheme) {
        viewModelScope.launch { preferencesDataStore.setReadingTheme(theme) }
    }

    fun toggleCompleted(progress: DevotionalProgress) {
        viewModelScope.launch {
            repository.saveDevotionalProgress(progress.copy(completed = !progress.completed))
            _autoSaveStatus.value = if (!progress.completed) "Leitura devocional concluída." else "Leitura desmarcada."
        }
    }

    fun addHighlight(devotionalId: String, excerpt: String, color: HighlightColor, isBookmark: Boolean, note: String) {
        if (excerpt.isBlank()) return
        viewModelScope.launch {
            repository.saveReadingHighlight(
                ReadingHighlight(
                    id = "hl-${UUID.randomUUID()}",
                    entityType = NoteEntityType.DEVOTIONAL,
                    entityId = devotionalId,
                    excerpt = excerpt.trim(),
                    color = color,
                    isBookmark = isBookmark,
                    note = note.trim(),
                    createdAtEpochMillis = System.currentTimeMillis()
                )
            )
            _autoSaveStatus.value = if (isBookmark) "Marcador salvo." else "Destaque de leitura salvo."
        }
    }

    fun deleteHighlight(highlightId: String) {
        viewModelScope.launch { repository.deleteReadingHighlight(highlightId) }
    }

    fun updateDiaryQuery(q: String) { _diaryQuery.value = q }
    fun toggleDiaryFavoritesOnly() { _diaryFavoritesOnly.value = !_diaryFavoritesOnly.value }

    fun saveDiaryEntry(
        id: String?,
        devotionalId: String,
        date: LocalDate,
        reflection: String,
        prayerRequest: String,
        answeredPrayer: String,
        isFavorite: Boolean
    ) {
        if (reflection.isBlank() && prayerRequest.isBlank() && answeredPrayer.isBlank()) return
        viewModelScope.launch {
            repository.saveDevotionalJournalEntry(
                DevotionalJournalEntry(
                    id = id ?: "dj-${UUID.randomUUID()}",
                    devotionalId = devotionalId,
                    date = date,
                    reflection = reflection.trim(),
                    prayerRequest = prayerRequest.trim(),
                    answeredPrayer = answeredPrayer.trim(),
                    isFavorite = isFavorite,
                    updatedAtEpochMillis = System.currentTimeMillis()
                )
            )
            _autoSaveStatus.value = "Entrada salva no Diário Devocional Privado."
        }
    }

    fun toggleDiaryFavorite(entry: DevotionalJournalEntry) {
        viewModelScope.launch {
            repository.saveDevotionalJournalEntry(entry.copy(isFavorite = !entry.isFavorite))
        }
    }

    fun deleteDiaryEntry(id: String) {
        viewModelScope.launch { repository.deleteDevotionalJournalEntry(id) }
    }

    fun scheduleAutoSaveRecords(
        current: DevotionalProgress,
        personalRecord: String,
        answeredPrayer: String
    ) {
        autoSaveJob?.cancel()
        autoSaveJob = viewModelScope.launch {
            delay(650L)
            repository.saveDevotionalProgress(
                current.copy(
                    personalRecord = personalRecord,
                    answeredPrayer = answeredPrayer
                )
            )
            _autoSaveStatus.value = "Registro salvo automaticamente."
        }
    }

    fun consumeStatus() { _autoSaveStatus.value = null }
}
