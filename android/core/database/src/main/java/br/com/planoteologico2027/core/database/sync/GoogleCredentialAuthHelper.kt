package br.com.planoteologico2027.core.database.sync

import android.content.Context
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import java.security.MessageDigest
import java.security.SecureRandom
import javax.inject.Inject
import javax.inject.Singleton

data class GoogleIdTokenPayload(
    val idToken: String,
    val rawNonce: String,
    val email: String,
    val displayName: String,
    val profilePictureUrl: String?
)

/**
 * Integração nativa com Android Credential Manager para autenticação real com Google.
 * Solicita exclusivamente identidade básica (OpenID Connect ID Token — sem acesso a Gmail ou Drive)
 * usando nonce criptográfico SHA-256 para troca segura com Supabase Auth.
 */
@Singleton
class GoogleCredentialAuthHelper @Inject constructor() {

    suspend fun requestGoogleIdToken(
        activityContext: Context,
        webClientId: String,
        switchAccount: Boolean = false
    ): Result<GoogleIdTokenPayload> {
        val cleanClientId = webClientId.trim()
        val lowerClientId = cleanClientId.lowercase()
        val isPlaceholder = lowerClientId.contains("cole_seu") ||
            lowerClientId.contains("seu-client-id") ||
            lowerClientId.contains("placeholder")
        if (cleanClientId.isBlank() || isPlaceholder || !cleanClientId.endsWith(".apps.googleusercontent.com")) {
            return Result.failure(
                IllegalStateException(
                    "Login com Google indisponível neste build: configure um GOOGLE_WEB_CLIENT_ID válido (.apps.googleusercontent.com)."
                )
            )
        }

        val rawNonce = generateSecureNonce()
        val hashedNonce = sha256Hex(rawNonce)

        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(cleanClientId)
            .setAutoSelectEnabled(!switchAccount)
            .setNonce(hashedNonce)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        val credentialManager = CredentialManager.create(activityContext)
        return try {
            val result = credentialManager.getCredential(
                request = request,
                context = activityContext
            )

            val credential = result.credential
            if (credential !is CustomCredential ||
                credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                return Result.failure(
                    IllegalStateException(
                        "A credencial selecionada não corresponde a uma conta Google válida."
                    )
                )
            }

            val googleCredential = GoogleIdTokenCredential.createFrom(credential.data)
            Result.success(
                GoogleIdTokenPayload(
                    idToken = googleCredential.idToken,
                    rawNonce = rawNonce,
                    email = googleCredential.id,
                    displayName = googleCredential.displayName.orEmpty(),
                    profilePictureUrl = googleCredential.profilePictureUri?.toString()
                )
            )
        } catch (_: GetCredentialCancellationException) {
            Result.failure(
                IllegalStateException(
                    "Login com Google cancelado. Você pode continuar estudando normalmente no modo offline."
                )
            )
        } catch (_: NoCredentialException) {
            Result.failure(
                IllegalStateException(
                    "Nenhuma conta Google encontrada neste aparelho. Adicione uma conta nas configurações do Android ou continue em modo offline."
                )
            )
        } catch (err: GetCredentialException) {
            Result.failure(
                IllegalStateException(
                    err.errorMessage?.toString()?.takeIf { it.isNotBlank() }
                        ?: "Não foi possível concluir a autenticação com Google agora."
                )
            )
        } catch (ce: kotlinx.coroutines.CancellationException) {
            throw ce
        } catch (t: Throwable) {
            Result.failure(t)
        }
    }

    suspend fun clearCredentialState(context: Context) {
        try {
            val credentialManager = CredentialManager.create(context)
            credentialManager.clearCredentialState(ClearCredentialStateRequest())
        } catch (ce: kotlinx.coroutines.CancellationException) {
            throw ce
        } catch (_: Throwable) {
            // Melhor esforço: a limpeza local da sessão criptografada ocorre independentemente do Play Services.
        }
    }

    private fun generateSecureNonce(): String {
        val bytes = ByteArray(32)
        SecureRandom().nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun sha256Hex(value: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }
}
