package br.com.planoteologico2027.feature.settings

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.planoteologico2027.core.common.ExportDataFormatter
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.sync.CloudSyncGateway
import br.com.planoteologico2027.core.database.sync.GoogleCredentialAuthHelper
import br.com.planoteologico2027.core.database.usecase.ObserveLearningAnalyticsUseCase
import br.com.planoteologico2027.core.model.CloudSyncState
import br.com.planoteologico2027.core.model.CurriculumMetadata
import br.com.planoteologico2027.core.model.GoogleIdentitySummary
import br.com.planoteologico2027.core.model.MethodSourceEntry
import br.com.planoteologico2027.core.model.ReadmeEntry
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.StudentOnboardingProfile
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.model.UserPreferences
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SettingsScreenData(
    val preferences: UserPreferences,
    val metadata: CurriculumMetadata?,
    val readmeEntries: List<ReadmeEntry>,
    val methodSources: List<MethodSourceEntry>,
    val syncState: CloudSyncState,
    val pendingSyncCount: Int,
    val accountIdentity: GoogleIdentitySummary? = null,
    val hasBuildTimeCloudConfig: Boolean = false,
    val isAuthBusy: Boolean = false
)

@HiltViewModel
class SettingsViewModel @Inject constructor(
    private val repository: PlanoRepository,
    private val preferencesDataStore: UserPreferencesDataStore,
    private val cloudSyncGateway: CloudSyncGateway,
    private val googleCredentialAuthHelper: GoogleCredentialAuthHelper,
    private val reminderScheduler: ReminderScheduler,
    private val observeAnalytics: ObserveLearningAnalyticsUseCase
) : ViewModel() {

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    private val _authBusy = MutableStateFlow(false)
    val authBusy: StateFlow<Boolean> = _authBusy.asStateFlow()

    val uiState: StateFlow<UiState<SettingsScreenData>> = combine(
        preferencesDataStore.preferences,
        repository.observeMetadata(),
        repository.observeReadmeEntries(),
        repository.observeMethodSources(),
        combine(
            cloudSyncGateway.syncState,
            repository.observePendingSyncCount(),
            _authBusy
        ) { s, c, busy -> Triple(s, c, busy) }
    ) { prefs, metadata, readme, methods, (syncState, pendingCount, busy) ->
        UiState.Success(
            SettingsScreenData(
                preferences = prefs,
                metadata = metadata,
                readmeEntries = readme,
                methodSources = methods,
                syncState = syncState,
                pendingSyncCount = pendingCount,
                accountIdentity = cloudSyncGateway.getCurrentAccountIdentity(),
                hasBuildTimeCloudConfig = preferencesDataStore.hasBuildTimeCloudConfig(),
                isAuthBusy = busy
            )
        )
    }.catch { err ->
        emit(UiState.Error(err.message ?: "Erro ao carregar configurações.", err))
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UiState.Loading
    )

    fun setThemeMode(mode: ThemeMode) {
        viewModelScope.launch { preferencesDataStore.setThemeMode(mode) }
    }

    fun setReadingFontScale(scale: Float) {
        viewModelScope.launch { preferencesDataStore.setReadingFontScale(scale) }
    }

    fun setReadingTheme(theme: ReadingTheme) {
        viewModelScope.launch { preferencesDataStore.setReadingTheme(theme) }
    }

    fun setReadingLineHeight(multiplier: Float) {
        viewModelScope.launch { preferencesDataStore.setReadingLineHeight(multiplier) }
    }

    fun setHapticsEnabled(enabled: Boolean) {
        viewModelScope.launch { preferencesDataStore.setHapticsEnabled(enabled) }
    }

    fun completeOnboarding(
        profile: StudentOnboardingProfile,
        themeMode: ThemeMode,
        readingTheme: ReadingTheme,
        enableDevotionalReminder: Boolean,
        enableStudyReminder: Boolean
    ) {
        viewModelScope.launch {
            preferencesDataStore.saveOnboardingProfile(profile.copy(onboardingCompleted = true))
            preferencesDataStore.setThemeMode(themeMode)
            preferencesDataStore.setReadingTheme(readingTheme)
            val current = preferencesDataStore.preferences.first()
            preferencesDataStore.setDevotionalReminder(
                enableDevotionalReminder,
                current.devotionalReminderHour,
                current.devotionalReminderMinute
            )
            preferencesDataStore.setStudyReminder(
                enableStudyReminder,
                current.studyReminderHour,
                current.studyReminderMinute
            )
            reminderScheduler.rescheduleAll(preferencesDataStore.preferences.first())
        }
    }

    fun updateSyncPrivacy(allowPrivateNotes: Boolean, allowDevotionalJournal: Boolean) {
        viewModelScope.launch {
            preferencesDataStore.setSyncPrivacy(allowPrivateNotes, allowDevotionalJournal)
            _feedbackMessage.value = "Preferências de privacidade de sincronização atualizadas."
        }
    }

    fun updateDevotionalReminder(enabled: Boolean, hour: Int, minute: Int) {
        viewModelScope.launch {
            preferencesDataStore.setDevotionalReminder(enabled, hour, minute)
            reminderScheduler.rescheduleAll(preferencesDataStore.preferences.first())
            _feedbackMessage.value = if (enabled) {
                "Lembrete devocional agendado para %02d:%02d.".format(hour, minute)
            } else {
                "Lembrete devocional desativado."
            }
        }
    }

    fun updateStudyReminder(enabled: Boolean, hour: Int, minute: Int) {
        viewModelScope.launch {
            preferencesDataStore.setStudyReminder(enabled, hour, minute)
            reminderScheduler.rescheduleAll(preferencesDataStore.preferences.first())
            _feedbackMessage.value = if (enabled) {
                "Lembrete de estudos agendado para %02d:%02d.".format(hour, minute)
            } else {
                "Lembrete de estudos desativado."
            }
        }
    }

    fun updateAssignmentReminder(enabled: Boolean) {
        viewModelScope.launch {
            preferencesDataStore.setAssignmentReminder(enabled)
            reminderScheduler.rescheduleAll(preferencesDataStore.preferences.first())
        }
    }

    fun updateOverdueReminder(enabled: Boolean) {
        viewModelScope.launch {
            preferencesDataStore.setOverdueReminder(enabled)
            reminderScheduler.rescheduleAll(preferencesDataStore.preferences.first())
        }
    }

    fun saveSupabaseConfig(url: String, anonKey: String) {
        viewModelScope.launch {
            runCatching {
                preferencesDataStore.setSupabaseConfig(url, anonKey)
            }.onSuccess {
                _feedbackMessage.value = "Configuração pública HTTPS do Supabase salva."
            }.onFailure { err ->
                _feedbackMessage.value = err.message ?: "Configuração rejeitada."
            }
        }
    }

    fun signUp(email: String, password: String) {
        viewModelScope.launch {
            cloudSyncGateway.signUp(email, password)
                .onSuccess { _feedbackMessage.value = "Cadastro enviado. Verifique seu e-mail se a confirmação estiver ativa." }
                .onFailure { err -> _feedbackMessage.value = err.message ?: "Erro ao cadastrar." }
        }
    }

    fun signInWithGoogle(
        activityContext: Context,
        googleWebClientIdOverride: String = "",
        switchAccount: Boolean = false
    ) {
        if (_authBusy.value) return
        viewModelScope.launch {
            _authBusy.value = true
            try {
                val resolvedClientId = preferencesDataStore.resolvedGoogleWebClientId(googleWebClientIdOverride)
                googleCredentialAuthHelper.requestGoogleIdToken(
                    activityContext = activityContext,
                    webClientId = resolvedClientId,
                    switchAccount = switchAccount
                )
                    .onSuccess { tokenPayload ->
                        cloudSyncGateway.signInWithGoogleIdToken(tokenPayload.idToken, tokenPayload.rawNonce)
                            .onSuccess {
                                val syncResult = cloudSyncGateway.syncNow()
                                _feedbackMessage.value = if (syncResult.isSuccess) {
                                    "Conta Google conectada e dados sincronizados com segurança."
                                } else {
                                    "Conta Google conectada. A sincronização continuará automaticamente quando houver internet."
                                }
                            }
                            .onFailure { err ->
                                _feedbackMessage.value = err.message ?: "Erro ao validar sua conta Google no servidor."
                            }
                    }
                    .onFailure { err ->
                        _feedbackMessage.value = err.message ?: "Login com Google cancelado."
                    }
            } finally {
                _authBusy.value = false
            }
        }
    }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            cloudSyncGateway.signIn(email, password)
                .onSuccess { _feedbackMessage.value = "Sessão autenticada e protegida no Android Keystore." }
                .onFailure { err -> _feedbackMessage.value = err.message ?: "Erro ao autenticar." }
        }
    }

    fun sendPasswordRecovery(email: String) {
        viewModelScope.launch {
            cloudSyncGateway.sendPasswordRecovery(email)
                .onSuccess { _feedbackMessage.value = "E-mail de recuperação de senha solicitado." }
                .onFailure { err -> _feedbackMessage.value = err.message ?: "Erro ao recuperar senha." }
        }
    }

    fun signOut(activityContext: Context? = null) {
        viewModelScope.launch {
            if (activityContext != null) {
                googleCredentialAuthHelper.clearCredentialState(activityContext)
            }
            cloudSyncGateway.signOut()
                .onSuccess { _feedbackMessage.value = "Sessão encerrada com segurança. Seus dados locais permanecem no aparelho." }
                .onFailure { err -> _feedbackMessage.value = err.message }
        }
    }

    fun triggerSyncAttempt() {
        viewModelScope.launch {
            cloudSyncGateway.syncNow()
                .onSuccess { _feedbackMessage.value = "Sincronização concluída." }
                .onFailure { err -> _feedbackMessage.value = err.message }
        }
    }

    fun deleteRemoteAccount() {
        viewModelScope.launch {
            cloudSyncGateway.deleteRemoteAccount()
                .onSuccess { _feedbackMessage.value = "Conta remota excluída. Dados locais permanecem neste aparelho." }
                .onFailure { err -> _feedbackMessage.value = err.message ?: "Erro ao excluir conta remota." }
        }
    }

    suspend fun buildBackupJson(appVersion: String): String =
        repository.exportBackupJson(appVersion)

    suspend fun buildStudyHistoryCsv(): String {
        val lessons = repository.observeLessonsWithProgress().first()
        val sessions = repository.observeStudySessions().first()
        return ExportDataFormatter.formatStudyHistoryCsv(lessons, sessions)
    }

    suspend fun buildNotesMarkdown(): String {
        val notes = repository.observePersonalNotes().first()
        return ExportDataFormatter.formatNotesMarkdown(notes)
    }

    suspend fun buildDevotionalDiaryMarkdown(): String {
        val entries = repository.observeDevotionalJournal().first()
        return ExportDataFormatter.formatDevotionalDiaryMarkdown(entries)
    }

    suspend fun buildPerformanceReportLines(): List<String> {
        val prefs = preferencesDataStore.preferences.first()
        val report = repository.observeProgressReport().first()
        val analytics = observeAnalytics().first()
        return ExportDataFormatter.formatPerformanceReportLines(
            studentName = prefs.onboardingProfile.displayName,
            report = report,
            analytics = analytics
        )
    }

    fun restoreBackupJson(rawJson: String) {
        viewModelScope.launch {
            repository.restoreBackupJson(rawJson)
                .onSuccess { summary ->
                    _feedbackMessage.value = "Backup restaurado atomicamente: ${summary.lessonsRestored} aulas, " +
                        "${summary.devotionalsRestored} devocionais, ${summary.assignmentsRestored} avaliações, " +
                        "${summary.notesRestored} anotações e ${summary.flashcardsRestored} flashcards."
                }
                .onFailure { err ->
                    _feedbackMessage.value = "Falha ao restaurar backup: ${err.message}"
                }
        }
    }

    fun consumeFeedback() {
        _feedbackMessage.value = null
    }
}
