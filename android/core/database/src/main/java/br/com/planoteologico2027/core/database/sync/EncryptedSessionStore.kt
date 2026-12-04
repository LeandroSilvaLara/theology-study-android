package br.com.planoteologico2027.core.database.sync

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.inject.Inject
import javax.inject.Singleton

@Serializable
data class CloudAuthSession(
    val userId: String,
    val email: String,
    val accessToken: String,
    val refreshToken: String,
    val expiresAtEpochMillis: Long,
    val displayName: String = "",
    val avatarUrl: String? = null,
    val provider: String = "email"
)

/**
 * Armazenamento criptografado com Android Keystore (AES-256-GCM) para tokens de sessão Supabase.
 * - Exige `setRandomizedEncryptionRequired(true)` para IV criptográfico único por operação.
 * - Limpa o buffer em memória (`plaintext.fill(0)`) após cifragem.
 * - O arquivo `plano_secure_session.xml` é explicitamente excluído do Android Auto Backup
 *   em `backup_rules.xml` e `data_extraction_rules.xml`.
 * - Nenhum token é armazenado em texto plano nem registrado em logs.
 */
@Singleton
class EncryptedSessionStore @Inject constructor(
    @ApplicationContext private val context: Context
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val prefs by lazy {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    companion object {
        private const val PREFS_NAME = "plano_secure_session"
        private const val KEY_ALIAS = "plano_teologico_2027_session_aes_key"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val FIELD_SESSION_CIPHERTEXT = "session_gcm_b64"
        private const val FIELD_SYNC_CURSOR = "last_sync_cursor_iso"
        private const val FIELD_LAST_USER_ID = "last_authenticated_user_id"
        private const val GCM_TAG_BITS = 128
        private const val GCM_IV_BYTES = 12
    }

    fun saveSession(session: CloudAuthSession) {
        val plaintext = json.encodeToString(session).toByteArray(Charsets.UTF_8)
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
            val iv = cipher.iv
            require(iv != null && iv.size == GCM_IV_BYTES) {
                "IV AES-GCM inválido gerado pelo provedor de criptografia."
            }
            val ciphertext = cipher.doFinal(plaintext)
            val combined = ByteArray(iv.size + ciphertext.size)
            System.arraycopy(iv, 0, combined, 0, iv.size)
            System.arraycopy(ciphertext, 0, combined, iv.size, ciphertext.size)
            prefs.edit()
                .putString(FIELD_SESSION_CIPHERTEXT, Base64.encodeToString(combined, Base64.NO_WRAP))
                .putString(FIELD_LAST_USER_ID, session.userId)
                .apply()
        } finally {
            plaintext.fill(0)
        }
    }

    fun loadSession(): CloudAuthSession? {
        val encoded = prefs.getString(FIELD_SESSION_CIPHERTEXT, null) ?: return null
        return try {
            val combined = Base64.decode(encoded, Base64.NO_WRAP)
            if (combined.size <= GCM_IV_BYTES) {
                clearSessionOnly()
                return null
            }
            val iv = combined.copyOfRange(0, GCM_IV_BYTES)
            val ciphertext = combined.copyOfRange(GCM_IV_BYTES, combined.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(), GCMParameterSpec(GCM_TAG_BITS, iv))
            val decrypted = cipher.doFinal(ciphertext)
            try {
                json.decodeFromString<CloudAuthSession>(decrypted.toString(Charsets.UTF_8))
            } finally {
                decrypted.fill(0)
            }
        } catch (_: GeneralSecurityException) {
            // Chave invalidada ou ciphertext corrompido: limpa sessão com segurança para exigir novo login.
            clearSessionOnly()
            null
        } catch (_: IllegalArgumentException) {
            clearSessionOnly()
            null
        }
    }

    fun clearSession() {
        prefs.edit()
            .remove(FIELD_SESSION_CIPHERTEXT)
            .remove(FIELD_SYNC_CURSOR)
            .apply()
    }

    private fun clearSessionOnly() {
        prefs.edit().remove(FIELD_SESSION_CIPHERTEXT).apply()
    }

    fun saveLastSyncCursor(isoTimestamp: String?) {
        prefs.edit().apply {
            if (isoTimestamp.isNullOrBlank()) remove(FIELD_SYNC_CURSOR)
            else putString(FIELD_SYNC_CURSOR, isoTimestamp)
        }.apply()
    }

    fun loadLastSyncCursor(): String? = prefs.getString(FIELD_SYNC_CURSOR, null)

    fun loadLastAuthenticatedUserId(): String? = prefs.getString(FIELD_LAST_USER_ID, null)

    private fun getOrCreateSecretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setKeySize(256)
            .build()
        generator.init(spec)
        return generator.generateKey()
    }
}
