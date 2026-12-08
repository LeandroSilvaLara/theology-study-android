package br.com.planoteologico2027.core.database.sync

import br.com.planoteologico2027.core.database.dao.DynamicPlanDao
import br.com.planoteologico2027.core.database.dao.EdTechDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.entity.AcademicPlanEntity
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.CustomAssignmentEntity
import br.com.planoteologico2027.core.database.entity.CustomBookEntity
import br.com.planoteologico2027.core.database.entity.CustomLessonEntity
import br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalProgressEntity
import br.com.planoteologico2027.core.database.entity.FlashcardEntity
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity
import br.com.planoteologico2027.core.database.entity.StudySessionEntity
import br.com.planoteologico2027.core.database.entity.SubjectBookCrossRefEntity
import br.com.planoteologico2027.core.database.entity.SubjectEntity
import br.com.planoteologico2027.core.database.entity.SyncQueueEntity
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.BackupAssignmentProgressDto
import br.com.planoteologico2027.core.model.BackupDevotionalJournalDto
import br.com.planoteologico2027.core.model.BackupDevotionalProgressDto
import br.com.planoteologico2027.core.model.BackupFlashcardDto
import br.com.planoteologico2027.core.model.BackupLessonProgressDto
import br.com.planoteologico2027.core.model.BackupPersonalNoteDto
import br.com.planoteologico2027.core.model.BackupRescheduleDto
import br.com.planoteologico2027.core.model.BackupStudySessionDto
import br.com.planoteologico2027.core.model.CloudSyncState
import br.com.planoteologico2027.core.model.CustomBookStatus
import br.com.planoteologico2027.core.model.GoogleIdentitySummary
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.OFFICIAL_PLAN_2027_ID
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.SyncPrivacyPreferences
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.math.min

/**
 * Contrato de sincronização real offline-first com Supabase Auth + PostgreSQL PostgREST + RLS.
 *
 * Regras invioláveis:
 * - Jamais incorpora chaves `service_role` ou credenciais administrativas no aplicativo.
 * - Jamais bloqueia o uso 100% offline.
 * - Jamais simula login ou sincronização bem-sucedida.
 * - Jamais envia anotações privadas ou diário devocional sem consentimento explícito do estudante.
 */
@Serializable
data class RemoteUserProfileRow(
    @SerialName("user_id") val userId: String,
    @SerialName("display_name") val displayName: String = "",
    @SerialName("google_email") val googleEmail: String = "",
    @SerialName("google_name") val googleName: String = "",
    @SerialName("avatar_url") val avatarUrl: String = "",
    @SerialName("active_plan_id") val activePlanId: String = OFFICIAL_PLAN_2027_ID,
    @SerialName("auto_sync") val autoSync: Boolean = true,
    @SerialName("allow_private_notes_sync") val allowPrivateNotesSync: Boolean = false,
    @SerialName("allow_journal_sync") val allowJournalSync: Boolean = false,
    val version: Int = 1,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteUserProgressRow(
    @SerialName("user_id") val userId: String,
    @SerialName("entity_type") val entityType: String,
    @SerialName("entity_id") val entityId: String,
    val payload: JsonElement,
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteAcademicPlanRow(
    val id: String,
    @SerialName("user_id") val userId: String,
    val year: Int = 2027,
    val title: String = "Plano Teológico",
    val description: String = "",
    @SerialName("start_date") val startDate: String = "2027-01-01",
    @SerialName("end_date") val endDate: String = "2027-12-31",
    val origin: String = "empty",
    @SerialName("source_plan_id") val sourcePlanId: String? = null,
    val status: String = "active",
    @SerialName("include_official_devotionals") val includeOfficialDevotionals: Boolean = true,
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteSubjectRow(
    val id: String,
    @SerialName("user_id") val userId: String,
    @SerialName("academic_plan_id") val academicPlanId: String,
    val name: String,
    val description: String = "",
    @SerialName("planned_hours") val plannedHours: Int? = null,
    val color: String = "#5275C8",
    @SerialName("icon_key") val iconKey: String = "book",
    @SerialName("sort_order") val sortOrder: Int = 0,
    val origin: String = "custom",
    val status: String = "active",
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteBookRow(
    val id: String,
    @SerialName("user_id") val userId: String,
    val title: String,
    val author: String,
    val publisher: String = "",
    val edition: String = "",
    @SerialName("publication_year") val publicationYear: Int? = null,
    val isbn: String = "",
    @SerialName("total_pages") val totalPages: Int? = null,
    val language: String = "Português",
    val category: String = "Teologia",
    val description: String = "",
    @SerialName("cover_url") val coverUrl: String = "",
    @SerialName("reference_url") val referenceUrl: String = "",
    val notes: String = "",
    @SerialName("book_format") val bookFormat: String = "Físico",
    @SerialName("reading_status") val readingStatus: String = "Não iniciado",
    @SerialName("pages_read") val pagesRead: Int? = null,
    @SerialName("chapters_completed") val chaptersCompleted: Int = 0,
    val favorite: Boolean = false,
    val archived: Boolean = false,
    val origin: String = "custom",
    @SerialName("official_book_id") val officialBookId: String? = null,
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteSubjectBookRow(
    val id: String,
    @SerialName("user_id") val userId: String,
    @SerialName("academic_plan_id") val academicPlanId: String,
    @SerialName("subject_id") val subjectId: String,
    @SerialName("book_id") val bookId: String,
    @SerialName("reading_order") val readingOrder: Int = 1,
    val priority: String = "media",
    @SerialName("reading_type") val readingType: String = "obrigatoria",
    @SerialName("prescribed_chapters") val prescribedChapters: String = "",
    @SerialName("prescribed_pages") val prescribedPages: String = "",
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("academic_notes") val academicNotes: String = "",
    @SerialName("reading_goal") val readingGoal: String = "",
    @SerialName("prescribed_progress_percent") val prescribedProgressPercent: Int = 0,
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteCustomLessonRow(
    val id: String,
    @SerialName("user_id") val userId: String,
    @SerialName("academic_plan_id") val academicPlanId: String,
    @SerialName("subject_id") val subjectId: String,
    @SerialName("discipline_name") val disciplineName: String,
    val title: String,
    @SerialName("lesson_date") val lessonDate: String? = null,
    @SerialName("duration_minutes") val durationMinutes: Int = 90,
    @SerialName("lesson_type") val lessonType: String = "Aula",
    val description: String = "",
    @SerialName("prescribed_reading") val prescribedReading: String = "",
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class RemoteCustomAssignmentRow(
    val id: String,
    @SerialName("user_id") val userId: String,
    @SerialName("academic_plan_id") val academicPlanId: String,
    @SerialName("subject_id") val subjectId: String,
    @SerialName("discipline_name") val disciplineName: String,
    val title: String,
    @SerialName("due_date") val dueDate: String? = null,
    val description: String = "",
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String
)

data class SyncConflictResolution(
    val winner: String,
    val resolvedUpdatedAt: Long,
    val resolvedVersion: Int
)

interface CloudSyncGateway {
    val syncState: Flow<CloudSyncState>
    suspend fun isBackendConfigured(): Boolean
    suspend fun getCurrentAccountIdentity(): GoogleIdentitySummary?
    suspend fun signInWithGoogleIdToken(idToken: String, rawNonce: String): Result<Unit>
    suspend fun signUp(email: String, password: String): Result<Unit>
    suspend fun signIn(email: String, password: String): Result<Unit>
    suspend fun sendPasswordRecovery(email: String): Result<Unit>
    suspend fun signOut(): Result<Unit>
    suspend fun syncNow(): Result<Unit>
    suspend fun deleteRemoteAccount(): Result<Unit>
}

/**
 * Resolução determinística de conflitos baseada em versão monotônica e timestamp UTC.
 */
object TimestampConflictResolver {
    fun resolve(
        localUpdatedAt: Long,
        remoteUpdatedAt: Long,
        localVersion: Int = 1,
        remoteVersion: Int = 1
    ): SyncConflictResolution {
        return when {
            remoteVersion > localVersion -> SyncConflictResolution("remote", remoteUpdatedAt, remoteVersion)
            localVersion > remoteVersion -> SyncConflictResolution("local", localUpdatedAt, localVersion)
            remoteUpdatedAt > localUpdatedAt -> SyncConflictResolution("remote", remoteUpdatedAt, remoteVersion)
            else -> SyncConflictResolution("local", localUpdatedAt, localVersion)
        }
    }

    /**
     * Calcula backoff exponencial limitado a 30 minutos para falhas transitórias de rede.
     */
    fun computeNextRetryMillis(nowEpochMillis: Long, currentRetryCount: Int): Long {
        val baseSeconds = 5L
        val shift = currentRetryCount.coerceIn(0, 10)
        val delaySeconds = min(1800L, baseSeconds * (1L shl shift))
        return nowEpochMillis + (delaySeconds * 1000L)
    }

    /**
     * Valida política de privacidade antes de transmitir qualquer registro do Outbox.
     */
    fun isAllowedToSync(
        entityType: String,
        isPrivateContent: Boolean,
        privacy: SyncPrivacyPreferences
    ): Boolean {
        if (!isPrivateContent) return true
        return when (entityType) {
            "note" -> privacy.allowPrivateNotesSync
            "devotional", "devotional_journal" -> privacy.allowDevotionalJournalSync
            else -> false
        }
    }

    /**
     * Determina se houve troca de conta para limpar cursor e Outbox anterior com segurança.
     */
    fun shouldResetSyncStateForAccountSwitch(previousUserId: String?, newUserId: String): Boolean =
        !previousUserId.isNullOrBlank() && previousUserId != newUserId
}

private inline fun <T> runSuspendCatching(block: () -> T): Result<T> = try {
    Result.success(block())
} catch (ce: kotlinx.coroutines.CancellationException) {
    throw ce
} catch (t: Throwable) {
    Result.failure(t)
}

@Singleton
class SupabaseCloudSyncGateway @Inject constructor(
    private val preferencesDataStore: UserPreferencesDataStore,
    private val userProgressDao: UserProgressDao,
    private val edTechDao: EdTechDao,
    private val dynamicPlanDao: DynamicPlanDao,
    private val sessionStore: EncryptedSessionStore,
    private val httpClient: OkHttpClient
) : CloudSyncGateway {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val syncMutex = Mutex()
    private val pullPageSize = 500

    private val _syncState = MutableStateFlow<CloudSyncState>(CloudSyncState.NotConfigured)
    override val syncState: Flow<CloudSyncState> = _syncState.asStateFlow()

    init {
        val existing = sessionStore.loadSession()
        if (existing != null) {
            _syncState.value = CloudSyncState.Ready(userEmail = existing.email, pendingCount = 0)
        }
    }

    override suspend fun isBackendConfigured(): Boolean {
        val prefs = preferencesDataStore.preferences.first()
        return UserPreferencesDataStore.isValidPublicSupabaseConfig(
            prefs.supabaseUrl,
            prefs.supabaseAnonKey
        )
    }

    private suspend fun requireValidConfig(): Pair<String, String> {
        val prefs = preferencesDataStore.preferences.first()
        val url = prefs.supabaseUrl.trim().trimEnd('/')
        val key = prefs.supabaseAnonKey.trim()
        require(!UserPreferencesDataStore.isForbiddenSupabaseKey(key)) {
            "Chave privada (sb_secret_ ou service_role) detectada e bloqueada por segurança."
        }
        require(UserPreferencesDataStore.isValidPublicSupabaseConfig(url, key)) {
            "Sincronização em nuvem indisponível neste build: modo offline ativo."
        }
        return url to key
    }

    private suspend fun handleAccountSwitchIfNeeded(newUserId: String) {
        val previousUserId = sessionStore.loadLastAuthenticatedUserId()
        if (TimestampConflictResolver.shouldResetSyncStateForAccountSwitch(previousUserId, newUserId)) {
            sessionStore.saveLastSyncCursor(null)
            userProgressDao.clearSyncQueue()
        }
    }

    override suspend fun getCurrentAccountIdentity(): GoogleIdentitySummary? {
        val session = sessionStore.loadSession() ?: return null
        return GoogleIdentitySummary(
            userId = session.userId,
            email = session.email,
            fullName = session.displayName,
            avatarUrl = session.avatarUrl,
            provider = session.provider
        )
    }

    override suspend fun signInWithGoogleIdToken(idToken: String, rawNonce: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runSuspendCatching {
                val (baseUrl, anonKey) = requireValidConfig()
                require(idToken.isNotBlank()) { "ID Token do Google ausente." }
                val payload = buildJsonObject {
                    put("provider", "google")
                    put("id_token", idToken)
                    if (rawNonce.isNotBlank()) {
                        put("nonce", rawNonce)
                    }
                }.toString()

                val request = Request.Builder()
                    .url("$baseUrl/auth/v1/token?grant_type=id_token")
                    .addHeader("apikey", anonKey)
                    .addHeader("Content-Type", "application/json")
                    .post(payload.toRequestBody(jsonMediaType))
                    .build()

                httpClient.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        val msg = extractErrorMessage(body, "Falha ao autenticar com Google (${response.code}).")
                        _syncState.value = CloudSyncState.Error(msg)
                        throw IllegalStateException(msg)
                    }
                    val session = parseAuthSession(body, "")
                        ?: throw IllegalStateException("Resposta de autenticação Google sem token de acesso válido.")
                    handleAccountSwitchIfNeeded(session.userId)
                    sessionStore.saveSession(session.copy(provider = "google"))
                    val pending = userProgressDao.getEligibleSyncItems(System.currentTimeMillis()).size
                    _syncState.value = CloudSyncState.Ready(session.email, pending)
                }
            }
        }

    override suspend fun signUp(email: String, password: String): Result<Unit> = withContext(Dispatchers.IO) {
        runSuspendCatching {
            val (baseUrl, anonKey) = requireValidConfig()
            val cleanEmail = email.trim()
            require(cleanEmail.contains("@") && password.length >= 6) {
                "Informe um e-mail válido e senha com ao menos 6 caracteres."
            }
            val payload = buildJsonObject {
                put("email", cleanEmail)
                put("password", password)
            }.toString()

            val request = Request.Builder()
                .url("$baseUrl/auth/v1/signup")
                .addHeader("apikey", anonKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val msg = extractErrorMessage(body, "Falha ao criar conta (${response.code}).")
                    _syncState.value = CloudSyncState.Error(msg)
                    throw IllegalStateException(msg)
                }
                val parsed = parseAuthSession(body, cleanEmail)
                if (parsed != null) {
                    handleAccountSwitchIfNeeded(parsed.userId)
                    sessionStore.saveSession(parsed)
                    val pending = userProgressDao.getEligibleSyncItems(System.currentTimeMillis()).size
                    _syncState.value = CloudSyncState.Ready(parsed.email, pending)
                } else {
                    _syncState.value = CloudSyncState.LocalOnly
                }
            }
        }
    }

    override suspend fun signIn(email: String, password: String): Result<Unit> = withContext(Dispatchers.IO) {
        runSuspendCatching {
            val (baseUrl, anonKey) = requireValidConfig()
            val cleanEmail = email.trim()
            require(cleanEmail.contains("@") && password.length >= 6) {
                "Informe um e-mail válido e senha com ao menos 6 caracteres."
            }
            val payload = buildJsonObject {
                put("email", cleanEmail)
                put("password", password)
            }.toString()

            val request = Request.Builder()
                .url("$baseUrl/auth/v1/token?grant_type=password")
                .addHeader("apikey", anonKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val msg = extractErrorMessage(body, "Credenciais inválidas ou indisponíveis (${response.code}).")
                    _syncState.value = CloudSyncState.Error(msg)
                    throw IllegalStateException(msg)
                }
                val session = parseAuthSession(body, cleanEmail)
                    ?: throw IllegalStateException("Resposta de autenticação sem token de acesso válido.")
                handleAccountSwitchIfNeeded(session.userId)
                sessionStore.saveSession(session)
                val pending = userProgressDao.getEligibleSyncItems(System.currentTimeMillis()).size
                _syncState.value = CloudSyncState.Ready(session.email, pending)
            }
        }
    }

    override suspend fun sendPasswordRecovery(email: String): Result<Unit> = withContext(Dispatchers.IO) {
        runSuspendCatching {
            val (baseUrl, anonKey) = requireValidConfig()
            val cleanEmail = email.trim()
            require(cleanEmail.contains("@")) { "Informe um e-mail válido para recuperação de senha." }
            val payload = buildJsonObject { put("email", cleanEmail) }.toString()
            val request = Request.Builder()
                .url("$baseUrl/auth/v1/recover")
                .addHeader("apikey", anonKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    val body = response.body?.string().orEmpty()
                    throw IllegalStateException(extractErrorMessage(body, "Erro ao solicitar recuperação (${response.code})."))
                }
            }
        }
    }

    override suspend fun signOut(): Result<Unit> = withContext(Dispatchers.IO) {
        runSuspendCatching {
            val session = sessionStore.loadSession()
            if (session != null && isBackendConfigured()) {
                val (baseUrl, anonKey) = requireValidConfig()
                val request = Request.Builder()
                    .url("$baseUrl/auth/v1/logout")
                    .addHeader("apikey", anonKey)
                    .addHeader("Authorization", "Bearer ${session.accessToken}")
                    .post("{}".toRequestBody(jsonMediaType))
                    .build()
                runSuspendCatching { httpClient.newCall(request).execute().close() }
            }
            sessionStore.clearSession()
            _syncState.value = if (isBackendConfigured()) CloudSyncState.LocalOnly else CloudSyncState.NotConfigured
        }
    }

    override suspend fun syncNow(): Result<Unit> = withContext(Dispatchers.IO) {
        syncMutex.withLock {
            runSuspendCatching {
                val (baseUrl, anonKey) = requireValidConfig()
                val activeSession = ensureFreshSession(baseUrl, anonKey)
                    ?: throw IllegalStateException("Nenhuma sessão autenticada. Entre com sua conta Google para sincronizar.")

                _syncState.value = CloudSyncState.Syncing
                val prefs = preferencesDataStore.preferences.first()
                val now = System.currentTimeMillis()
                val nowIso = Instant.ofEpochMilli(now).toString()

                // 0. Sync 8ª tabela: public.user_profiles (on_conflict=user_id)
                var profileWarning: String? = null
                runSuspendCatching {
                    val profileRow = RemoteUserProfileRow(
                        userId = activeSession.userId,
                        displayName = prefs.onboardingProfile.displayName.ifBlank { activeSession.displayName },
                        googleEmail = activeSession.email,
                        googleName = activeSession.displayName,
                        avatarUrl = activeSession.avatarUrl.orEmpty(),
                        activePlanId = OFFICIAL_PLAN_2027_ID,
                        autoSync = true,
                        allowPrivateNotesSync = prefs.syncPrivacy.allowPrivateNotesSync,
                        allowJournalSync = prefs.syncPrivacy.allowDevotionalJournalSync,
                        version = 1,
                        updatedAt = nowIso
                    )
                    val ok = postUpsert(
                        "$baseUrl/rest/v1/user_profiles?on_conflict=user_id",
                        anonKey,
                        activeSession.accessToken,
                        json.encodeToString(listOf(profileRow))
                    )
                    if (!ok) {
                        profileWarning = "Falha ao atualizar perfil remoto."
                    }
                }.onFailure { err ->
                    profileWarning = err.message ?: "Falha ao atualizar perfil remoto."
                }

                val eligible = userProgressDao.getEligibleSyncItems(now)
                val orderedEligible = eligible.sortedBy { outboxDependencyOrder(it.entityType) }
                val ensuredPlanIds = mutableSetOf<String>()

                var pushed = 0
                var failedCount = if (profileWarning != null) 1 else 0
                var privateLocalOnlyCount = 0
                for (item in orderedEligible) {
                    if (!TimestampConflictResolver.isAllowedToSync(item.entityType, item.isPrivateContent, prefs.syncPrivacy)) {
                        privateLocalOnlyCount++
                        continue
                    }
                    val pushSuccess = pushOutboxItem(baseUrl, anonKey, activeSession, item, ensuredPlanIds)
                    if (pushSuccess) {
                        userProgressDao.markSyncedIfUnchanged(
                            entityKey = item.entityKey,
                            expectedVersion = item.recordVersion,
                            expectedUpdatedAt = item.updatedAtEpochMillis,
                            syncedAt = System.currentTimeMillis()
                        )
                        pushed++
                    } else {
                        failedCount++
                        val nextRetry = TimestampConflictResolver.computeNextRetryMillis(now, item.retryCount)
                        userProgressDao.markSyncRetry(item.entityKey, item.retryCount + 1, nextRetry)
                    }
                }

                // 1. Pull incremental paginado de user_progress (500 registros/página)
                val cursor = sessionStore.loadLastSyncCursor()
                val pullBaseUrl = buildString {
                    append("$baseUrl/rest/v1/user_progress?select=user_id,entity_type,entity_id,payload,version,deleted_at,updated_at")
                    append("&user_id=eq.${URLEncoder.encode(activeSession.userId, "UTF-8")}")
                    if (!cursor.isNullOrBlank()) {
                        append("&updated_at=gt.${URLEncoder.encode(cursor, "UTF-8")}")
                    }
                    append("&order=updated_at.asc")
                }

                var pulled = 0
                var pullErrorsCount = 0
                var latestCursor = cursor
                runSuspendCatching {
                    val rows = executePaginatedGetJson<RemoteUserProgressRow>(pullBaseUrl, anonKey, activeSession.accessToken)
                    for (row in rows) {
                        if (applyRemoteRow(row, activeSession.userId)) {
                            pulled++
                        }
                        latestCursor = maxIsoTimestamp(latestCursor, row.updatedAt)
                    }
                }.onFailure {
                    pullErrorsCount++
                }

                // 2. Pull paginado das 6 tabelas normalizadas v3 (Web <-> Android parity)
                val (dynamicPulled, dynamicErrors) = pullDynamicTables(baseUrl, anonKey, activeSession, cursor) { ts ->
                    latestCursor = maxIsoTimestamp(latestCursor, ts)
                }
                pulled += dynamicPulled
                pullErrorsCount += dynamicErrors

                // Regra honesta 4.5: só avança o cursor quando nenhuma tabela de pull falhou
                if (pullErrorsCount == 0 && !latestCursor.isNullOrBlank()) {
                    sessionStore.saveLastSyncCursor(latestCursor)
                }

                val totalPendingAfter = userProgressDao.countPendingSyncItems()
                val syncablePendingAfter = (totalPendingAfter - privateLocalOnlyCount).coerceAtLeast(0)
                val totalErrors = failedCount + pullErrorsCount

                _syncState.value = when {
                    totalErrors == 0 && syncablePendingAfter == 0 -> CloudSyncState.Synced(
                        userEmail = activeSession.email,
                        pulled = pulled,
                        pushed = pushed,
                        syncedAtEpochMillis = System.currentTimeMillis()
                    )
                    pushed > 0 || pulled > 0 || (totalErrors == 0 && syncablePendingAfter > 0) -> CloudSyncState.Partial(
                        userEmail = activeSession.email,
                        pulled = pulled,
                        pushed = pushed,
                        pendingCount = syncablePendingAfter,
                        failedCount = totalErrors,
                        message = if (totalErrors > 0) {
                            "Sincronização parcial: $totalErrors erro(s) e $syncablePendingAfter item(ns) pendente(s)."
                        } else {
                            "Sincronização parcial: $syncablePendingAfter item(ns) aguardando próxima janela de envio."
                        }
                    )
                    else -> CloudSyncState.Error(
                        profileWarning ?: "Não foi possível sincronizar os $syncablePendingAfter item(ns) pendentes ($totalErrors erro(s))."
                    )
                }
            }.onFailure { err ->
                if (_syncState.value is CloudSyncState.Syncing) {
                    _syncState.value = CloudSyncState.Error(err.message ?: "Falha de sincronização em nuvem.")
                }
            }
        }
    }

    private fun outboxDependencyOrder(entityType: String): Int = when (entityType) {
        "academic_plan" -> 0
        "subject" -> 1
        "custom_book", "book" -> 2
        "subject_book" -> 3
        "custom_lesson", "custom_assignment" -> 4
        else -> 5
    }

    private suspend fun ensureParentPlanRemote(
        baseUrl: String,
        anonKey: String,
        session: CloudAuthSession,
        planId: String,
        ensuredPlanIds: MutableSet<String>
    ) {
        if (planId.isBlank() || ensuredPlanIds.contains(planId)) return
        val local = dynamicPlanDao.getPlanByIdIncludingDeleted(planId)
        val origin = when {
            planId == OFFICIAL_PLAN_2027_ID -> "official_2027"
            local?.type == "duplicated" -> "duplicated"
            local?.type == "official" -> "official_2027"
            else -> "empty"
        }
        val row = RemoteAcademicPlanRow(
            id = planId,
            userId = session.userId,
            year = (local?.year ?: 2027).coerceIn(2000, 2150),
            title = local?.title ?: "Plano Teológico 2027",
            description = local?.description.orEmpty(),
            startDate = local?.startDateIso?.takeIf { it.length == 10 } ?: "2027-01-01",
            endDate = local?.endDateIso?.takeIf { it.length == 10 } ?: "2027-12-31",
            origin = origin,
            sourcePlanId = local?.sourcePlanId,
            status = if (local?.status == "archived") "archived" else "active",
            includeOfficialDevotionals = local?.includeDevotional ?: true,
            version = local?.version ?: 1,
            deletedAt = local?.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
            updatedAt = Instant.ofEpochMilli(local?.updatedAtEpochMillis ?: System.currentTimeMillis()).toString()
        )
        if (
            postUpsert(
                url = "$baseUrl/rest/v1/academic_plans?on_conflict=user_id,id",
                anonKey = anonKey,
                accessToken = session.accessToken,
                body = json.encodeToString(listOf(row)),
                ignoreDuplicates = true
            )
        ) {
            ensuredPlanIds.add(planId)
        }
    }

    private suspend fun pushOutboxItem(
        baseUrl: String,
        anonKey: String,
        session: CloudAuthSession,
        item: SyncQueueEntity,
        ensuredPlanIds: MutableSet<String>
    ): Boolean {
        val updatedIso = Instant.ofEpochMilli(item.updatedAtEpochMillis).toString()
        val deletedIso = if (item.isDeleted) updatedIso else null
        return when (item.entityType) {
            "academic_plan" -> {
                val local = dynamicPlanDao.getPlanByIdIncludingDeleted(item.entityId)
                val origin = when {
                    item.entityId == OFFICIAL_PLAN_2027_ID -> "official_2027"
                    local?.type == "duplicated" -> "duplicated"
                    local?.type == "official" -> "official_2027"
                    else -> "empty"
                }
                val row = RemoteAcademicPlanRow(
                    id = item.entityId,
                    userId = session.userId,
                    year = (local?.year ?: 2027).coerceIn(2000, 2150),
                    title = local?.title ?: "Plano Teológico",
                    description = local?.description.orEmpty(),
                    startDate = local?.startDateIso?.takeIf { it.length == 10 } ?: "2027-01-01",
                    endDate = local?.endDateIso?.takeIf { it.length == 10 } ?: "2027-12-31",
                    origin = origin,
                    sourcePlanId = local?.sourcePlanId,
                    status = if (local?.status == "archived") "archived" else "active",
                    includeOfficialDevotionals = local?.includeDevotional ?: true,
                    version = local?.version ?: item.recordVersion,
                    deletedAt = deletedIso ?: local?.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
                    updatedAt = updatedIso
                )
                postUpsert("$baseUrl/rest/v1/academic_plans?on_conflict=user_id,id", anonKey, session.accessToken, json.encodeToString(listOf(row))).also { ok ->
                    if (ok) ensuredPlanIds.add(item.entityId)
                }
            }

            "subject" -> {
                val local = dynamicPlanDao.getSubjectByIdIncludingDeleted(item.entityId) ?: return true
                ensureParentPlanRemote(baseUrl, anonKey, session, local.academicPlanId, ensuredPlanIds)
                val row = RemoteSubjectRow(
                    id = local.id,
                    userId = session.userId,
                    academicPlanId = local.academicPlanId,
                    name = local.name,
                    description = local.description,
                    plannedHours = (local.weeklyGoalHours * 48.0).toInt().takeIf { it >= 0 },
                    color = local.colorHex,
                    iconKey = local.iconKey,
                    sortOrder = local.sortOrder,
                    origin = if (local.isOfficial) "official" else "custom",
                    status = if (local.isArchived) "archived" else "active",
                    version = local.version,
                    deletedAt = deletedIso ?: local.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
                    updatedAt = updatedIso
                )
                postUpsert("$baseUrl/rest/v1/subjects?on_conflict=user_id,id", anonKey, session.accessToken, json.encodeToString(listOf(row)))
            }

            "custom_book", "book" -> {
                val local = dynamicPlanDao.getCustomBookByIdIncludingDeleted(item.entityId) ?: return true
                val row = RemoteBookRow(
                    id = local.id,
                    userId = session.userId,
                    title = local.title,
                    author = local.author,
                    publisher = local.publisher,
                    edition = local.edition,
                    publicationYear = local.publicationYear?.takeIf { it in 1400..2100 },
                    isbn = local.isbn,
                    totalPages = local.totalPages?.takeIf { it > 0 },
                    language = local.language,
                    category = local.category,
                    description = local.description,
                    coverUrl = local.coverUrl,
                    referenceUrl = local.referenceUrl,
                    notes = local.personalNotes,
                    bookFormat = normalizeBookFormat(local.bookFormat),
                    readingStatus = mapBookStatusToSupabase(local.status),
                    pagesRead = local.pagesRead?.takeIf { it >= 0 },
                    chaptersCompleted = (local.chaptersRead ?: 0).coerceAtLeast(0),
                    favorite = local.isFavorite,
                    archived = local.isArchived,
                    origin = if (local.officialBookId != null) "official_override" else "custom",
                    officialBookId = local.officialBookId,
                    version = local.version,
                    deletedAt = deletedIso ?: local.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
                    updatedAt = updatedIso
                )
                postUpsert("$baseUrl/rest/v1/books?on_conflict=user_id,id", anonKey, session.accessToken, json.encodeToString(listOf(row)))
            }

            "subject_book" -> {
                val local = dynamicPlanDao.getSubjectBookByIdIncludingDeleted(item.entityId) ?: return true
                ensureParentPlanRemote(baseUrl, anonKey, session, local.academicPlanId, ensuredPlanIds)
                val row = RemoteSubjectBookRow(
                    id = local.id,
                    userId = session.userId,
                    academicPlanId = local.academicPlanId,
                    subjectId = local.subjectId,
                    bookId = local.bookId,
                    readingOrder = local.readingOrder,
                    priority = local.priority.lowercase().takeIf { it in setOf("alta", "media", "baixa") } ?: "media",
                    readingType = if (local.readingType.equals("complementar", ignoreCase = true)) "complementar" else "obrigatoria",
                    prescribedChapters = local.prescribedChapters,
                    prescribedPages = local.prescribedPages,
                    dueDate = local.dueDateIso.ifBlank { null },
                    academicNotes = local.academicNotes,
                    readingGoal = local.readingGoal,
                    prescribedProgressPercent = local.prescribedProgressPercent.coerceIn(0, 100),
                    version = local.version,
                    deletedAt = deletedIso ?: local.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
                    updatedAt = updatedIso
                )
                postUpsert("$baseUrl/rest/v1/subject_books?on_conflict=user_id,id", anonKey, session.accessToken, json.encodeToString(listOf(row)))
            }

            "custom_lesson" -> {
                val local = dynamicPlanDao.getCustomLessonByIdIncludingDeleted(item.entityId) ?: return true
                ensureParentPlanRemote(baseUrl, anonKey, session, local.academicPlanId, ensuredPlanIds)
                val normalizedType = local.type.takeIf { it in setOf("Aula", "Revisão", "Seminário", "Prática") } ?: "Aula"
                val row = RemoteCustomLessonRow(
                    id = local.id,
                    userId = session.userId,
                    academicPlanId = local.academicPlanId,
                    subjectId = local.subjectId,
                    disciplineName = local.subjectName,
                    title = local.title,
                    lessonDate = local.dateIso.ifBlank { null },
                    durationMinutes = local.durationMinutes.coerceIn(5, 600),
                    lessonType = normalizedType,
                    description = local.notes,
                    prescribedReading = local.readingReference,
                    version = local.version,
                    deletedAt = deletedIso ?: local.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
                    updatedAt = updatedIso
                )
                postUpsert("$baseUrl/rest/v1/custom_lessons?on_conflict=user_id,id", anonKey, session.accessToken, json.encodeToString(listOf(row)))
            }

            "custom_assignment" -> {
                val local = dynamicPlanDao.getCustomAssignmentByIdIncludingDeleted(item.entityId) ?: return true
                ensureParentPlanRemote(baseUrl, anonKey, session, local.academicPlanId, ensuredPlanIds)
                val row = RemoteCustomAssignmentRow(
                    id = local.id,
                    userId = session.userId,
                    academicPlanId = local.academicPlanId,
                    subjectId = local.subjectId,
                    disciplineName = local.subjectName,
                    title = local.title,
                    dueDate = local.dateIso.ifBlank { null },
                    description = local.criteria.ifBlank { local.observations },
                    version = local.version,
                    deletedAt = deletedIso ?: local.deletedAtEpochMillis?.let { Instant.ofEpochMilli(it).toString() },
                    updatedAt = updatedIso
                )
                postUpsert("$baseUrl/rest/v1/custom_assignments?on_conflict=user_id,id", anonKey, session.accessToken, json.encodeToString(listOf(row)))
            }

            else -> {
                val payloadElement = runCatching { json.parseToJsonElement(item.payloadJson) }
                    .getOrElse { JsonObject(emptyMap()) }
                val row = RemoteUserProgressRow(
                    userId = session.userId,
                    entityType = item.entityType,
                    entityId = item.entityId,
                    payload = payloadElement,
                    version = item.recordVersion,
                    deletedAt = deletedIso,
                    updatedAt = updatedIso
                )
                postUpsert(
                    "$baseUrl/rest/v1/user_progress?on_conflict=user_id,entity_type,entity_id",
                    anonKey,
                    session.accessToken,
                    json.encodeToString(listOf(row))
                )
            }
        }
    }

    private suspend fun pullDynamicTables(
        baseUrl: String,
        anonKey: String,
        session: CloudAuthSession,
        cursor: String?,
        onTimestamp: (String) -> Unit
    ): Pair<Int, Int> {
        var applied = 0
        var errors = 0
        val encodedUser = URLEncoder.encode(session.userId, "UTF-8")
        val cursorFilter = if (!cursor.isNullOrBlank()) "&updated_at=gt.${URLEncoder.encode(cursor, "UTF-8")}" else ""

        // 1. academic_plans (paginado)
        runSuspendCatching {
            val url = "$baseUrl/rest/v1/academic_plans?select=*&user_id=eq.$encodedUser$cursorFilter&order=updated_at.asc"
            val rows = executePaginatedGetJson<RemoteAcademicPlanRow>(url, anonKey, session.accessToken)
            for (row in rows) {
                if (row.userId != session.userId) continue
                onTimestamp(row.updatedAt)
                val remoteMillis = parseIsoMillis(row.updatedAt)
                val local = dynamicPlanDao.getPlanByIdIncludingDeleted(row.id)
                if (local != null) {
                    val decision = TimestampConflictResolver.resolve(local.updatedAtEpochMillis, remoteMillis, local.version, row.version)
                    if (decision.winner == "local") continue
                }
                dynamicPlanDao.upsertPlan(
                    AcademicPlanEntity(
                        id = row.id,
                        title = row.title,
                        year = row.year,
                        startDateIso = row.startDate,
                        endDateIso = row.endDate,
                        description = row.description,
                        type = if (row.origin == "official_2027") "official" else if (row.origin == "duplicated") "duplicated" else "custom",
                        status = row.status,
                        isActive = local?.isActive ?: (row.id == OFFICIAL_PLAN_2027_ID),
                        includeDevotional = row.includeOfficialDevotionals,
                        sourcePlanId = row.sourcePlanId,
                        ownerUserId = row.userId,
                        createdAtEpochMillis = row.createdAt?.let { parseIsoMillis(it) } ?: remoteMillis,
                        updatedAtEpochMillis = remoteMillis,
                        version = row.version,
                        deletedAtEpochMillis = row.deletedAt?.let { parseIsoMillis(it) }
                    )
                )
                applied++
            }
        }.onFailure { errors++ }

        // 2. subjects (paginado)
        runSuspendCatching {
            val url = "$baseUrl/rest/v1/subjects?select=*&user_id=eq.$encodedUser$cursorFilter&order=updated_at.asc"
            val rows = executePaginatedGetJson<RemoteSubjectRow>(url, anonKey, session.accessToken)
            for (row in rows) {
                if (row.userId != session.userId) continue
                onTimestamp(row.updatedAt)
                val remoteMillis = parseIsoMillis(row.updatedAt)
                val local = dynamicPlanDao.getSubjectByIdIncludingDeleted(row.id)
                if (local != null) {
                    val decision = TimestampConflictResolver.resolve(local.updatedAtEpochMillis, remoteMillis, local.version, row.version)
                    if (decision.winner == "local") continue
                }
                dynamicPlanDao.upsertSubject(
                    SubjectEntity(
                        id = row.id,
                        academicPlanId = row.academicPlanId,
                        name = row.name,
                        code = local?.code.orEmpty(),
                        description = row.description,
                        colorHex = row.color,
                        iconKey = row.iconKey,
                        weeklyGoalHours = (row.plannedHours?.toDouble()?.div(48.0)) ?: local?.weeklyGoalHours ?: 2.0,
                        sortOrder = row.sortOrder,
                        isOfficial = row.origin == "official",
                        isArchived = row.status == "archived",
                        ownerUserId = row.userId,
                        createdAtEpochMillis = row.createdAt?.let { parseIsoMillis(it) } ?: remoteMillis,
                        updatedAtEpochMillis = remoteMillis,
                        version = row.version,
                        deletedAtEpochMillis = row.deletedAt?.let { parseIsoMillis(it) }
                    )
                )
                applied++
            }
        }.onFailure { errors++ }

        // 3. books (paginado)
        runSuspendCatching {
            val url = "$baseUrl/rest/v1/books?select=*&user_id=eq.$encodedUser$cursorFilter&order=updated_at.asc"
            val rows = executePaginatedGetJson<RemoteBookRow>(url, anonKey, session.accessToken)
            for (row in rows) {
                if (row.userId != session.userId) continue
                onTimestamp(row.updatedAt)
                val remoteMillis = parseIsoMillis(row.updatedAt)
                val local = dynamicPlanDao.getCustomBookByIdIncludingDeleted(row.id)
                if (local != null) {
                    val decision = TimestampConflictResolver.resolve(local.updatedAtEpochMillis, remoteMillis, local.version, row.version)
                    if (decision.winner == "local") continue
                }
                dynamicPlanDao.upsertCustomBook(
                    CustomBookEntity(
                        id = row.id,
                        title = row.title,
                        author = row.author,
                        publisher = row.publisher,
                        edition = row.edition,
                        publicationYear = row.publicationYear,
                        isbn = row.isbn,
                        totalPages = row.totalPages,
                        pagesRead = row.pagesRead,
                        totalChapters = local?.totalChapters,
                        chaptersRead = row.chaptersCompleted,
                        language = row.language,
                        category = row.category,
                        description = row.description,
                        coverUrl = row.coverUrl,
                        referenceUrl = row.referenceUrl,
                        personalNotes = row.notes,
                        bookFormat = normalizeBookFormat(row.bookFormat),
                        status = mapBookStatusFromSupabase(row.readingStatus),
                        isFavorite = row.favorite,
                        isArchived = row.archived,
                        officialBookId = row.officialBookId,
                        ownerUserId = row.userId,
                        createdAtEpochMillis = row.createdAt?.let { parseIsoMillis(it) } ?: remoteMillis,
                        updatedAtEpochMillis = remoteMillis,
                        version = row.version,
                        deletedAtEpochMillis = row.deletedAt?.let { parseIsoMillis(it) }
                    )
                )
                applied++
            }
        }.onFailure { errors++ }

        // 4. subject_books (paginado)
        runSuspendCatching {
            val url = "$baseUrl/rest/v1/subject_books?select=*&user_id=eq.$encodedUser$cursorFilter&order=updated_at.asc"
            val rows = executePaginatedGetJson<RemoteSubjectBookRow>(url, anonKey, session.accessToken)
            for (row in rows) {
                if (row.userId != session.userId) continue
                onTimestamp(row.updatedAt)
                val remoteMillis = parseIsoMillis(row.updatedAt)
                val local = dynamicPlanDao.getSubjectBookByIdIncludingDeleted(row.id)
                if (local != null) {
                    val decision = TimestampConflictResolver.resolve(local.updatedAtEpochMillis, remoteMillis, local.version, row.version)
                    if (decision.winner == "local") continue
                }
                dynamicPlanDao.upsertSubjectBookLink(
                    SubjectBookCrossRefEntity(
                        id = row.id,
                        academicPlanId = row.academicPlanId,
                        subjectId = row.subjectId,
                        bookId = row.bookId,
                        isOfficialBook = row.bookId.startsWith("book-"),
                        readingOrder = row.readingOrder,
                        priority = row.priority,
                        readingType = row.readingType,
                        prescribedChapters = row.prescribedChapters,
                        prescribedPages = row.prescribedPages,
                        dueDateIso = row.dueDate.orEmpty(),
                        academicNotes = row.academicNotes,
                        readingGoal = row.readingGoal,
                        prescribedProgressPercent = row.prescribedProgressPercent.coerceIn(0, 100),
                        ownerUserId = row.userId,
                        createdAtEpochMillis = row.createdAt?.let { parseIsoMillis(it) } ?: remoteMillis,
                        updatedAtEpochMillis = remoteMillis,
                        version = row.version,
                        deletedAtEpochMillis = row.deletedAt?.let { parseIsoMillis(it) }
                    )
                )
                applied++
            }
        }.onFailure { errors++ }

        // 5. custom_lessons (paginado)
        runSuspendCatching {
            val url = "$baseUrl/rest/v1/custom_lessons?select=*&user_id=eq.$encodedUser$cursorFilter&order=updated_at.asc"
            val rows = executePaginatedGetJson<RemoteCustomLessonRow>(url, anonKey, session.accessToken)
            for (row in rows) {
                if (row.userId != session.userId) continue
                onTimestamp(row.updatedAt)
                val remoteMillis = parseIsoMillis(row.updatedAt)
                val local = dynamicPlanDao.getCustomLessonByIdIncludingDeleted(row.id)
                if (local != null) {
                    val decision = TimestampConflictResolver.resolve(local.updatedAtEpochMillis, remoteMillis, local.version, row.version)
                    if (decision.winner == "local") continue
                }
                dynamicPlanDao.upsertCustomLesson(
                    CustomLessonEntity(
                        id = row.id,
                        academicPlanId = row.academicPlanId,
                        subjectId = row.subjectId,
                        subjectName = row.disciplineName,
                        dateIso = row.lessonDate.orEmpty(),
                        title = row.title,
                        type = row.lessonType,
                        readingReference = row.prescribedReading,
                        durationMinutes = row.durationMinutes,
                        notes = row.description,
                        isCompleted = local?.isCompleted ?: false,
                        ownerUserId = row.userId,
                        createdAtEpochMillis = row.createdAt?.let { parseIsoMillis(it) } ?: remoteMillis,
                        updatedAtEpochMillis = remoteMillis,
                        version = row.version,
                        deletedAtEpochMillis = row.deletedAt?.let { parseIsoMillis(it) }
                    )
                )
                applied++
            }
        }.onFailure { errors++ }

        // 6. custom_assignments (paginado)
        runSuspendCatching {
            val url = "$baseUrl/rest/v1/custom_assignments?select=*&user_id=eq.$encodedUser$cursorFilter&order=updated_at.asc"
            val rows = executePaginatedGetJson<RemoteCustomAssignmentRow>(url, anonKey, session.accessToken)
            for (row in rows) {
                if (row.userId != session.userId) continue
                onTimestamp(row.updatedAt)
                val remoteMillis = parseIsoMillis(row.updatedAt)
                val local = dynamicPlanDao.getCustomAssignmentByIdIncludingDeleted(row.id)
                if (local != null) {
                    val decision = TimestampConflictResolver.resolve(local.updatedAtEpochMillis, remoteMillis, local.version, row.version)
                    if (decision.winner == "local") continue
                }
                dynamicPlanDao.upsertCustomAssignment(
                    CustomAssignmentEntity(
                        id = row.id,
                        academicPlanId = row.academicPlanId,
                        subjectId = row.subjectId,
                        subjectName = row.disciplineName,
                        dateIso = row.dueDate.orEmpty(),
                        title = row.title,
                        criteria = row.description,
                        status = local?.status ?: AssignmentStatus.PENDENTE.code,
                        grade = local?.grade,
                        observations = local?.observations.orEmpty(),
                        ownerUserId = row.userId,
                        createdAtEpochMillis = row.createdAt?.let { parseIsoMillis(it) } ?: remoteMillis,
                        updatedAtEpochMillis = remoteMillis,
                        version = row.version,
                        deletedAtEpochMillis = row.deletedAt?.let { parseIsoMillis(it) }
                    )
                )
                applied++
            }
        }.onFailure { errors++ }

        return applied to errors
    }

    private fun postUpsert(
        url: String,
        anonKey: String,
        accessToken: String,
        body: String,
        ignoreDuplicates: Boolean = false
    ): Boolean {
        val preferHeader = if (ignoreDuplicates) {
            "resolution=ignore-duplicates,return=minimal"
        } else {
            "resolution=merge-duplicates,return=minimal"
        }
        val request = Request.Builder()
            .url(url)
            .addHeader("apikey", anonKey)
            .addHeader("Authorization", "Bearer $accessToken")
            .addHeader("Content-Type", "application/json")
            .addHeader("Prefer", preferHeader)
            .post(body.toRequestBody(jsonMediaType))
            .build()
        return runSuspendCatching {
            httpClient.newCall(request).execute().use { it.isSuccessful }
        }.getOrDefault(false)
    }

    private inline fun <reified T> executePaginatedGetJson(
        url: String,
        anonKey: String,
        accessToken: String
    ): List<T> {
        val all = mutableListOf<T>()
        var offset = 0
        while (true) {
            val end = offset + pullPageSize - 1
            val respBody = executeGetJson(url, anonKey, accessToken, rangeHeader = "$offset-$end")
            val page = json.decodeFromString<List<T>>(respBody)
            all.addAll(page)
            if (page.size < pullPageSize) break
            offset += pullPageSize
        }
        return all
    }

    private fun executeGetJson(
        url: String,
        anonKey: String,
        accessToken: String,
        rangeHeader: String? = null
    ): String {
        val builder = Request.Builder()
            .url(url)
            .addHeader("apikey", anonKey)
            .addHeader("Authorization", "Bearer $accessToken")
            .get()
        if (!rangeHeader.isNullOrBlank()) {
            builder.addHeader("Range-Unit", "items")
            builder.addHeader("Range", rangeHeader)
        }
        val request = builder.build()
        return httpClient.newCall(request).execute().use { response ->
            val respBody = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val msg = extractErrorMessage(respBody, "Erro ao baixar registros remotos (${response.code}).")
                throw IllegalStateException(msg)
            }
            respBody
        }
    }

    private fun parseIsoMillis(iso: String): Long =
        runCatching { Instant.parse(iso).toEpochMilli() }.getOrElse { System.currentTimeMillis() }

    private fun maxIsoTimestamp(a: String?, b: String?): String? {
        if (a.isNullOrBlank()) return b
        if (b.isNullOrBlank()) return a
        return if (parseIsoMillis(b) >= parseIsoMillis(a)) b else a
    }

    private fun normalizeBookFormat(raw: String): String = when (raw.trim().lowercase()) {
        "digital" -> "Digital"
        "kindle" -> "Kindle"
        else -> "Físico"
    }

    private fun mapBookStatusToSupabase(code: String): String = when (CustomBookStatus.fromCode(code)) {
        CustomBookStatus.NOT_STARTED -> "Não iniciado"
        CustomBookStatus.READING -> "Em andamento"
        CustomBookStatus.COMPLETED -> "Concluído"
        CustomBookStatus.PAUSED -> "Pausado"
        CustomBookStatus.WISHLIST -> "Lista de desejos"
        CustomBookStatus.ARCHIVED -> "Pausado"
    }

    private fun mapBookStatusFromSupabase(label: String): String = CustomBookStatus.fromCode(label).code

    override suspend fun deleteRemoteAccount(): Result<Unit> = withContext(Dispatchers.IO) {
        runSuspendCatching {
            val (baseUrl, anonKey) = requireValidConfig()
            val activeSession = ensureFreshSession(baseUrl, anonKey)
                ?: throw IllegalStateException("Faça login para solicitar a exclusão definitiva da conta remota.")

            val request = Request.Builder()
                .url("$baseUrl/functions/v1/delete-account")
                .addHeader("apikey", anonKey)
                .addHeader("Authorization", "Bearer ${activeSession.accessToken}")
                .addHeader("Content-Type", "application/json")
                .post("""{"confirm":true}""".toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    throw IllegalStateException(extractErrorMessage(body, "Erro ao excluir conta remota (${response.code})."))
                }
            }
            sessionStore.clearSession()
            sessionStore.saveLastSyncCursor(null)
            userProgressDao.clearSyncQueue()
            _syncState.value = CloudSyncState.LocalOnly
        }
    }

    private suspend fun ensureFreshSession(baseUrl: String, anonKey: String): CloudAuthSession? {
        val current = sessionStore.loadSession() ?: return null
        if (current.expiresAtEpochMillis - System.currentTimeMillis() > 60_000L) {
            return current
        }
        if (current.refreshToken.isBlank()) {
            sessionStore.clearSession()
            return null
        }
        val payload = buildJsonObject { put("refresh_token", current.refreshToken) }.toString()
        val request = Request.Builder()
            .url("$baseUrl/auth/v1/token?grant_type=refresh_token")
            .addHeader("apikey", anonKey)
            .addHeader("Content-Type", "application/json")
            .post(payload.toRequestBody(jsonMediaType))
            .build()

        return httpClient.newCall(request).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                sessionStore.clearSession()
                return@use null
            }
            val parsed = parseAuthSession(body, current.email)
            val refreshed = parsed?.copy(
                displayName = parsed.displayName.ifBlank { current.displayName },
                avatarUrl = parsed.avatarUrl ?: current.avatarUrl,
                provider = if (parsed.provider == "email" && current.provider == "google") current.provider else parsed.provider
            )
            if (refreshed != null) sessionStore.saveSession(refreshed)
            refreshed
        }
    }

    private suspend fun applyRemoteRow(row: RemoteUserProgressRow, expectedUserId: String): Boolean {
        if (row.userId != expectedUserId) return false
        val remoteMillis = parseIsoMillis(row.updatedAt)
        val key = "${row.entityType}:${row.entityId}"
        val localQueue = userProgressDao.getSyncQueueItem(key)
        if (localQueue != null) {
            val decision = TimestampConflictResolver.resolve(
                localUpdatedAt = localQueue.updatedAtEpochMillis,
                remoteUpdatedAt = remoteMillis,
                localVersion = localQueue.recordVersion,
                remoteVersion = row.version
            )
            if (decision.winner == "local") return false
        }

        val payloadRaw = row.payload.toString()
        val isTombstone = !row.deletedAt.isNullOrBlank()
        return runSuspendCatching {
            when (row.entityType) {
                "lesson" -> if (!isTombstone) {
                    val dto = json.decodeFromString<BackupLessonProgressDto>(payloadRaw)
                    userProgressDao.upsertLessonProgress(
                        LessonProgressEntity(
                            lessonId = dto.lessonId,
                            statusCode = LessonStatus.fromCode(dto.status).code,
                            readingStatusCode = ReadingStatus.fromCode(dto.readingStatus).code,
                            personalNotes = dto.personalNotes,
                            studySecondsLogged = dto.studySecondsLogged,
                            updatedAtEpochMillis = remoteMillis
                        )
                    )
                }
                "devotional" -> if (!isTombstone) {
                    val dto = json.decodeFromString<BackupDevotionalProgressDto>(payloadRaw)
                    userProgressDao.upsertDevotionalProgress(
                        DevotionalProgressEntity(
                            devotionalId = dto.devotionalId,
                            completed = dto.completed,
                            personalRecord = dto.personalRecord,
                            answeredPrayer = dto.answeredPrayer,
                            updatedAtEpochMillis = remoteMillis
                        )
                    )
                }
                "assignment" -> if (!isTombstone) {
                    val dto = json.decodeFromString<BackupAssignmentProgressDto>(payloadRaw)
                    userProgressDao.upsertAssignmentProgress(
                        AssignmentProgressEntity(
                            assignmentId = dto.assignmentId,
                            statusCode = AssignmentStatus.fromCode(dto.status).code,
                            grade = dto.grade,
                            observations = dto.observations,
                            updatedAtEpochMillis = remoteMillis
                        )
                    )
                }
                "note" -> if (isTombstone) {
                    userProgressDao.softDeleteNote(row.entityId, remoteMillis)
                } else {
                    val dto = json.decodeFromString<BackupPersonalNoteDto>(payloadRaw)
                    userProgressDao.upsertNote(
                        PersonalNoteEntity(
                            id = dto.id,
                            title = dto.title,
                            content = dto.content,
                            entityType = NoteEntityType.fromCode(dto.entityType).code,
                            entityId = dto.entityId,
                            entityLabel = dto.entityLabel,
                            createdAtEpochMillis = dto.createdAtEpochMillis,
                            updatedAtEpochMillis = remoteMillis,
                            discipline = dto.discipline,
                            tagsJson = json.encodeToString(dto.tags),
                            scriptureReference = dto.scriptureReference,
                            bookReference = dto.bookReference,
                            isFavorite = dto.isFavorite,
                            isDeleted = false
                        )
                    )
                }
                "study_session" -> if (!isTombstone) {
                    val dto = json.decodeFromString<BackupStudySessionDto>(payloadRaw)
                    edTechDao.upsertStudySession(
                        StudySessionEntity(
                            id = dto.id,
                            discipline = dto.discipline,
                            lessonId = dto.lessonId,
                            lessonTitle = dto.lessonTitle,
                            startedAtEpochMillis = dto.startedAtEpochMillis,
                            durationSeconds = dto.durationSeconds,
                            pomodoroWorkMinutes = dto.pomodoroWorkMinutes,
                            pomodoroBreakMinutes = dto.pomodoroBreakMinutes,
                            completedPomodoros = dto.completedPomodoros
                        )
                    )
                }
                "flashcard" -> if (isTombstone) {
                    edTechDao.deleteFlashcard(row.entityId)
                } else {
                    val dto = json.decodeFromString<BackupFlashcardDto>(payloadRaw)
                    edTechDao.upsertFlashcard(
                        FlashcardEntity(
                            id = dto.id,
                            discipline = dto.discipline,
                            front = dto.front,
                            back = dto.back,
                            sourceNoteId = dto.sourceNoteId,
                            easeFactor = dto.easeFactor,
                            intervalDays = dto.intervalDays,
                            repetitions = dto.repetitions,
                            nextReviewDateIso = dto.nextReviewDateIso,
                            lastDifficulty = null,
                            totalReviews = dto.totalReviews,
                            correctReviews = dto.correctReviews,
                            createdAtEpochMillis = dto.createdAtEpochMillis,
                            updatedAtEpochMillis = remoteMillis
                        )
                    )
                }
                "reschedule" -> if (isTombstone) {
                    edTechDao.deleteRescheduleByLessonId(row.entityId)
                } else {
                    val dto = json.decodeFromString<BackupRescheduleDto>(payloadRaw)
                    edTechDao.upsertReschedule(
                        PersonalRescheduleEntity(
                            id = dto.id,
                            lessonId = dto.lessonId,
                            officialDateIso = dto.officialDateIso,
                            personalTargetDateIso = dto.personalTargetDateIso,
                            reason = dto.reason,
                            isRecoveryPlan = dto.isRecoveryPlan,
                            updatedAtEpochMillis = remoteMillis
                        )
                    )
                }
                "devotional_journal" -> if (isTombstone) {
                    edTechDao.deleteDevotionalJournalEntry(row.entityId)
                } else {
                    val dto = json.decodeFromString<BackupDevotionalJournalDto>(payloadRaw)
                    edTechDao.upsertDevotionalJournalEntry(
                        DevotionalJournalEntity(
                            id = dto.id,
                            devotionalId = dto.devotionalId,
                            dateIso = dto.dateIso,
                            reflection = dto.reflection,
                            prayerRequest = dto.prayerRequest,
                            answeredPrayer = dto.answeredPrayer,
                            isFavorite = dto.isFavorite,
                            updatedAtEpochMillis = remoteMillis
                        )
                    )
                }
                else -> return@runSuspendCatching false
            }
            true
        }.getOrDefault(false)
    }

    private fun parseAuthSession(rawJson: String, fallbackEmail: String): CloudAuthSession? {
        return runCatching {
            val root = json.parseToJsonElement(rawJson).jsonObject
            val accessToken = root["access_token"]?.jsonPrimitive?.content ?: return null
            val refreshToken = root["refresh_token"]?.jsonPrimitive?.content.orEmpty()
            val expiresIn = root["expires_in"]?.jsonPrimitive?.content?.toLongOrNull() ?: 3600L
            val userObj = root["user"]?.jsonObject
            val userId = userObj?.get("id")?.jsonPrimitive?.content ?: return null
            val email = userObj["email"]?.jsonPrimitive?.content ?: fallbackEmail
            val metadata = userObj["user_metadata"]?.jsonObject
            val fullName = metadata?.get("full_name")?.jsonPrimitive?.content
                ?: metadata?.get("name")?.jsonPrimitive?.content
                ?: ""
            val avatarUrl = metadata?.get("avatar_url")?.jsonPrimitive?.content
                ?: metadata?.get("picture")?.jsonPrimitive?.content
            val appMetadata = userObj["app_metadata"]?.jsonObject
            val provider = appMetadata?.get("provider")?.jsonPrimitive?.content ?: "email"
            CloudAuthSession(
                userId = userId,
                email = email,
                accessToken = accessToken,
                refreshToken = refreshToken,
                expiresAtEpochMillis = System.currentTimeMillis() + (expiresIn * 1000L),
                displayName = fullName,
                avatarUrl = avatarUrl,
                provider = provider
            )
        }.getOrNull()
    }

    private fun extractErrorMessage(rawJson: String, fallback: String): String {
        return runCatching {
            val root = json.parseToJsonElement(rawJson).jsonObject
            root["error_description"]?.jsonPrimitive?.content
                ?: root["msg"]?.jsonPrimitive?.content
                ?: root["message"]?.jsonPrimitive?.content
                ?: root["error"]?.jsonPrimitive?.content
                ?: fallback
        }.getOrDefault(fallback)
    }
}
