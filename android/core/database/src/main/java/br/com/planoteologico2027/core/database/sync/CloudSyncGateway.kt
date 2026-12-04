package br.com.planoteologico2027.core.database.sync

import br.com.planoteologico2027.core.database.dao.EdTechDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalProgressEntity
import br.com.planoteologico2027.core.database.entity.FlashcardEntity
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity
import br.com.planoteologico2027.core.database.entity.StudySessionEntity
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
import br.com.planoteologico2027.core.model.GoogleIdentitySummary
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.SyncPrivacyPreferences
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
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
data class RemoteUserProgressRow(
    @SerialName("user_id") val userId: String,
    @SerialName("entity_type") val entityType: String,
    @SerialName("entity_id") val entityId: String,
    val payload: JsonElement,
    val version: Int = 1,
    @SerialName("deleted_at") val deletedAt: String? = null,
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
    private val sessionStore: EncryptedSessionStore,
    private val httpClient: OkHttpClient
) : CloudSyncGateway {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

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
        return prefs.supabaseUrl.startsWith("https://", ignoreCase = true) &&
            prefs.supabaseAnonKey.isNotBlank() &&
            !prefs.supabaseAnonKey.contains("service_role", ignoreCase = true)
    }

    private suspend fun requireValidConfig(): Pair<String, String> {
        val prefs = preferencesDataStore.preferences.first()
        val url = prefs.supabaseUrl.trim().trimEnd('/')
        val key = prefs.supabaseAnonKey.trim()
        require(url.startsWith("https://", ignoreCase = true) && key.isNotBlank()) {
            "Sincronização em nuvem desativada: informe a URL HTTPS e a chave pública (anon key) do Supabase."
        }
        require(!key.contains("service_role", ignoreCase = true)) {
            "Chave service_role detectada e bloqueada por segurança."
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
        runSuspendCatching {
            val (baseUrl, anonKey) = requireValidConfig()
            val activeSession = ensureFreshSession(baseUrl, anonKey)
                ?: throw IllegalStateException("Nenhuma sessão autenticada. Faça login na sua conta Supabase para sincronizar.")

            _syncState.value = CloudSyncState.Syncing
            val prefs = preferencesDataStore.preferences.first()
            val now = System.currentTimeMillis()
            val eligible = userProgressDao.getEligibleSyncItems(now)

            var pushed = 0
            for (item in eligible) {
                if (!TimestampConflictResolver.isAllowedToSync(item.entityType, item.isPrivateContent, prefs.syncPrivacy)) {
                    continue
                }
                val payloadElement = runCatching { json.parseToJsonElement(item.payloadJson) }
                    .getOrElse { JsonObject(emptyMap()) }
                val row = RemoteUserProgressRow(
                    userId = activeSession.userId,
                    entityType = item.entityType,
                    entityId = item.entityId,
                    payload = payloadElement,
                    version = item.recordVersion,
                    deletedAt = if (item.isDeleted) Instant.ofEpochMilli(item.updatedAtEpochMillis).toString() else null,
                    updatedAt = Instant.ofEpochMilli(item.updatedAtEpochMillis).toString()
                )
                val body = json.encodeToString(listOf(row))
                val pushRequest = Request.Builder()
                    .url("$baseUrl/rest/v1/user_progress?on_conflict=user_id,entity_type,entity_id")
                    .addHeader("apikey", anonKey)
                    .addHeader("Authorization", "Bearer ${activeSession.accessToken}")
                    .addHeader("Content-Type", "application/json")
                    .addHeader("Prefer", "resolution=merge-duplicates,return=minimal")
                    .post(body.toRequestBody(jsonMediaType))
                    .build()

                val pushSuccess = runSuspendCatching {
                    httpClient.newCall(pushRequest).execute().use { it.isSuccessful }
                }.getOrDefault(false)

                if (pushSuccess) {
                    userProgressDao.markSynced(item.entityKey, System.currentTimeMillis())
                    pushed++
                } else {
                    val nextRetry = TimestampConflictResolver.computeNextRetryMillis(now, item.retryCount)
                    userProgressDao.markSyncRetry(item.entityKey, item.retryCount + 1, nextRetry)
                }
            }

            // Pull incremental baseado no cursor armazenado
            val cursor = sessionStore.loadLastSyncCursor()
            val pullUrl = buildString {
                append("$baseUrl/rest/v1/user_progress?select=user_id,entity_type,entity_id,payload,version,deleted_at,updated_at")
                append("&user_id=eq.${URLEncoder.encode(activeSession.userId, "UTF-8")}")
                if (!cursor.isNullOrBlank()) {
                    append("&updated_at=gt.${URLEncoder.encode(cursor, "UTF-8")}")
                }
                append("&order=updated_at.asc")
            }

            val pullRequest = Request.Builder()
                .url(pullUrl)
                .addHeader("apikey", anonKey)
                .addHeader("Authorization", "Bearer ${activeSession.accessToken}")
                .get()
                .build()

            var pulled = 0
            var latestCursor = cursor
            httpClient.newCall(pullRequest).execute().use { response ->
                val respBody = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val msg = extractErrorMessage(respBody, "Erro ao baixar registros remotos (${response.code}).")
                    _syncState.value = CloudSyncState.Error(msg)
                    throw IllegalStateException(msg)
                }
                val rows = json.decodeFromString<List<RemoteUserProgressRow>>(respBody)
                for (row in rows) {
                    if (applyRemoteRow(row, activeSession.userId)) {
                        pulled++
                    }
                    latestCursor = row.updatedAt
                }
            }

            if (!latestCursor.isNullOrBlank()) {
                sessionStore.saveLastSyncCursor(latestCursor)
            }
            _syncState.value = CloudSyncState.Synced(
                userEmail = activeSession.email,
                pulled = pulled,
                pushed = pushed,
                syncedAtEpochMillis = System.currentTimeMillis()
            )
        }.onFailure { err ->
            if (_syncState.value is CloudSyncState.Syncing) {
                _syncState.value = CloudSyncState.Error(err.message ?: "Falha de sincronização em nuvem.")
            }
        }
    }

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
            val refreshed = parseAuthSession(body, current.email)
            if (refreshed != null) sessionStore.saveSession(refreshed)
            refreshed
        }
    }

    private suspend fun applyRemoteRow(row: RemoteUserProgressRow, expectedUserId: String): Boolean {
        if (row.userId != expectedUserId) return false
        val remoteMillis = runCatching { Instant.parse(row.updatedAt).toEpochMilli() }
            .getOrElse { System.currentTimeMillis() }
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
