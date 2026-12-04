package br.com.planoteologico2027.core.database.sync

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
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
        webClientId: String
    ): Result<GoogleIdTokenPayload> = runCatching {
        val cleanClientId = webClientId.trim()
        require(cleanClientId.isNotBlank() && cleanClientId.endsWith(".apps.googleusercontent.com")) {
            "Configure o Google Web Client ID válido (*.apps.googleusercontent.com) para entrar com Google."
        }

        val rawNonce = generateSecureNonce()
        val hashedNonce = sha256Hex(rawNonce)

        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(cleanClientId)
            .setAutoSelectEnabled(false)
            .setNonce(hashedNonce)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        val credentialManager = CredentialManager.create(activityContext)
        val result = credentialManager.getCredential(
            request = request,
            context = activityContext
        )

        val credential = result.credential
        require(
            credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
        ) {
            "Credencial retornada pelo sistema não corresponde a um ID Token do Google."
        }

        val googleCredential = GoogleIdTokenCredential.createFrom(credential.data)
        GoogleIdTokenPayload(
            idToken = googleCredential.idToken,
            rawNonce = rawNonce,
            email = googleCredential.id,
            displayName = googleCredential.displayName.orEmpty(),
            profilePictureUrl = googleCredential.profilePictureUri?.toString()
        )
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
