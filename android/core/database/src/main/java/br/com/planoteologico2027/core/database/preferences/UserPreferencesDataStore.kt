package br.com.planoteologico2027.core.database.preferences

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import br.com.planoteologico2027.core.database.BuildConfig
import br.com.planoteologico2027.core.model.ReadingPreferences
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.StudentOnboardingProfile
import br.com.planoteologico2027.core.model.SyncPrivacyPreferences
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UserPreferences
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

private val Context.planoPreferencesDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "plano_teologico_2027_prefs"
)

@Singleton
class UserPreferencesDataStore @Inject constructor(
    @ApplicationContext private val context: Context
) {
    private object Keys {
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val READING_FONT_SCALE = floatPreferencesKey("reading_font_scale")
        val READING_THEME = stringPreferencesKey("reading_theme")
        val READING_LINE_HEIGHT = floatPreferencesKey("reading_line_height")
        val HAPTICS_ENABLED = booleanPreferencesKey("haptics_enabled")
        val LAST_VISITED_LESSON_ID = stringPreferencesKey("last_visited_lesson_id")
        val LAST_VISITED_DEVOTIONAL_ID = stringPreferencesKey("last_visited_devotional_id")

        // Onboarding personalizado
        val DISPLAY_NAME = stringPreferencesKey("student_display_name")
        val LEARNING_GOAL = stringPreferencesKey("student_learning_goal")
        val PREFERRED_STUDY_TIME = stringPreferencesKey("student_preferred_study_time")
        val DAILY_GOAL_MINUTES = intPreferencesKey("student_daily_goal_minutes")
        val WEEKLY_STUDY_DAYS = stringPreferencesKey("student_weekly_study_days")
        val WEEKLY_GOAL_ENCOUNTERS = intPreferencesKey("student_weekly_goal_encounters")
        val ONBOARDING_COMPLETED = booleanPreferencesKey("onboarding_completed")

        // Consentimento explícito de privacidade para sincronização
        val ALLOW_PRIVATE_NOTES_SYNC = booleanPreferencesKey("allow_private_notes_sync")
        val ALLOW_DEVOTIONAL_JOURNAL_SYNC = booleanPreferencesKey("allow_devotional_journal_sync")

        // Lembretes locais
        val DEVOTIONAL_REMINDER_ENABLED = booleanPreferencesKey("devotional_reminder_enabled")
        val DEVOTIONAL_REMINDER_HOUR = intPreferencesKey("devotional_reminder_hour")
        val DEVOTIONAL_REMINDER_MINUTE = intPreferencesKey("devotional_reminder_minute")
        val STUDY_REMINDER_ENABLED = booleanPreferencesKey("study_reminder_enabled")
        val STUDY_REMINDER_HOUR = intPreferencesKey("study_reminder_hour")
        val STUDY_REMINDER_MINUTE = intPreferencesKey("study_reminder_minute")
        val ASSIGNMENT_REMINDER_ENABLED = booleanPreferencesKey("assignment_reminder_enabled")
        val OVERDUE_REMINDER_ENABLED = booleanPreferencesKey("overdue_reminder_enabled")

        // Configuração opcional Supabase (apenas URL pública + anon key)
        val SUPABASE_URL = stringPreferencesKey("supabase_url")
        val SUPABASE_ANON_KEY = stringPreferencesKey("supabase_anon_key")
    }

    val preferences: Flow<UserPreferences> = context.planoPreferencesDataStore.data.map { prefs ->
        val fontScale = (prefs[Keys.READING_FONT_SCALE] ?: 1.0f).coerceIn(0.85f, 1.35f)
        val studyDays = prefs[Keys.WEEKLY_STUDY_DAYS]
            ?.split(",")
            ?.mapNotNull { it.trim().toIntOrNull() }
            ?.filter { it in 1..7 }
            ?.toSet()
            ?.ifEmpty { setOf(1, 2, 3, 4, 5) }
            ?: setOf(1, 2, 3, 4, 5)

        UserPreferences(
            themeMode = prefs[Keys.THEME_MODE]?.let { name ->
                ThemeMode.entries.firstOrNull { it.name == name }
            } ?: ThemeMode.SYSTEM,
            readingFontScale = fontScale,
            readingPreferences = ReadingPreferences(
                readingTheme = prefs[Keys.READING_THEME]?.let { name ->
                    ReadingTheme.entries.firstOrNull { it.name == name }
                } ?: ReadingTheme.LIGHT,
                fontScale = fontScale,
                lineHeightMultiplier = (prefs[Keys.READING_LINE_HEIGHT] ?: 1.15f).coerceIn(1.0f, 1.5f),
                hapticsEnabled = prefs[Keys.HAPTICS_ENABLED] ?: true,
                lastVisitedLessonId = prefs[Keys.LAST_VISITED_LESSON_ID]?.ifBlank { null },
                lastVisitedDevotionalId = prefs[Keys.LAST_VISITED_DEVOTIONAL_ID]?.ifBlank { null }
            ),
            onboardingProfile = StudentOnboardingProfile(
                displayName = prefs[Keys.DISPLAY_NAME].orEmpty(),
                learningGoal = prefs[Keys.LEARNING_GOAL] ?: "Formação teológica sólida em 2027",
                preferredStudyTime = prefs[Keys.PREFERRED_STUDY_TIME] ?: "19:30–21:00",
                dailyStudyGoalMinutes = (prefs[Keys.DAILY_GOAL_MINUTES] ?: 90).coerceIn(15, 360),
                weeklyStudyDays = studyDays,
                weeklyGoalEncounters = (prefs[Keys.WEEKLY_GOAL_ENCOUNTERS] ?: 5).coerceIn(1, 14),
                onboardingCompleted = prefs[Keys.ONBOARDING_COMPLETED] ?: false
            ),
            syncPrivacy = SyncPrivacyPreferences(
                allowPrivateNotesSync = prefs[Keys.ALLOW_PRIVATE_NOTES_SYNC] ?: false,
                allowDevotionalJournalSync = prefs[Keys.ALLOW_DEVOTIONAL_JOURNAL_SYNC] ?: false
            ),
            devotionalReminderEnabled = prefs[Keys.DEVOTIONAL_REMINDER_ENABLED] ?: false,
            devotionalReminderHour = prefs[Keys.DEVOTIONAL_REMINDER_HOUR] ?: 7,
            devotionalReminderMinute = prefs[Keys.DEVOTIONAL_REMINDER_MINUTE] ?: 0,
            studyReminderEnabled = prefs[Keys.STUDY_REMINDER_ENABLED] ?: false,
            studyReminderHour = prefs[Keys.STUDY_REMINDER_HOUR] ?: 19,
            studyReminderMinute = prefs[Keys.STUDY_REMINDER_MINUTE] ?: 15,
            assignmentReminderEnabled = prefs[Keys.ASSIGNMENT_REMINDER_ENABLED] ?: false,
            overdueReminderEnabled = prefs[Keys.OVERDUE_REMINDER_ENABLED] ?: false,
            supabaseUrl = prefs[Keys.SUPABASE_URL].orEmpty().ifBlank { BuildConfig.SUPABASE_URL },
            supabaseAnonKey = prefs[Keys.SUPABASE_ANON_KEY].orEmpty().ifBlank { BuildConfig.SUPABASE_ANON_KEY }
        )
    }

    fun resolvedGoogleWebClientId(overrideValue: String = ""): String {
        val candidate = overrideValue.trim().ifBlank { BuildConfig.GOOGLE_WEB_CLIENT_ID.trim() }
        return if (isPlaceholderValue(candidate)) "" else candidate
    }

    fun hasBuildTimeCloudConfig(): Boolean =
        isValidPublicSupabaseConfig(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_ANON_KEY)

    suspend fun setThemeMode(mode: ThemeMode) {
        context.planoPreferencesDataStore.edit { it[Keys.THEME_MODE] = mode.name }
    }

    suspend fun setReadingFontScale(scale: Float) {
        context.planoPreferencesDataStore.edit {
            it[Keys.READING_FONT_SCALE] = scale.coerceIn(0.85f, 1.35f)
        }
    }

    suspend fun setReadingTheme(theme: ReadingTheme) {
        context.planoPreferencesDataStore.edit { it[Keys.READING_THEME] = theme.name }
    }

    suspend fun setReadingLineHeight(multiplier: Float) {
        context.planoPreferencesDataStore.edit {
            it[Keys.READING_LINE_HEIGHT] = multiplier.coerceIn(1.0f, 1.5f)
        }
    }

    suspend fun setHapticsEnabled(enabled: Boolean) {
        context.planoPreferencesDataStore.edit { it[Keys.HAPTICS_ENABLED] = enabled }
    }

    suspend fun setLastVisitedLesson(lessonId: String) {
        context.planoPreferencesDataStore.edit { it[Keys.LAST_VISITED_LESSON_ID] = lessonId }
    }

    suspend fun setLastVisitedDevotional(devotionalId: String) {
        context.planoPreferencesDataStore.edit { it[Keys.LAST_VISITED_DEVOTIONAL_ID] = devotionalId }
    }

    suspend fun saveOnboardingProfile(profile: StudentOnboardingProfile) {
        context.planoPreferencesDataStore.edit {
            it[Keys.DISPLAY_NAME] = profile.displayName.trim()
            it[Keys.LEARNING_GOAL] = profile.learningGoal.trim().ifBlank { "Formação teológica sólida em 2027" }
            it[Keys.PREFERRED_STUDY_TIME] = profile.preferredStudyTime.trim().ifBlank { "19:30–21:00" }
            it[Keys.DAILY_GOAL_MINUTES] = profile.dailyStudyGoalMinutes.coerceIn(15, 360)
            it[Keys.WEEKLY_STUDY_DAYS] = profile.weeklyStudyDays.sorted().joinToString(",")
            it[Keys.WEEKLY_GOAL_ENCOUNTERS] = profile.weeklyGoalEncounters.coerceIn(1, 14)
            it[Keys.ONBOARDING_COMPLETED] = profile.onboardingCompleted
        }
    }

    suspend fun setOnboardingCompleted(completed: Boolean) {
        context.planoPreferencesDataStore.edit { it[Keys.ONBOARDING_COMPLETED] = completed }
    }

    suspend fun setSyncPrivacy(allowPrivateNotes: Boolean, allowDevotionalJournal: Boolean) {
        context.planoPreferencesDataStore.edit {
            it[Keys.ALLOW_PRIVATE_NOTES_SYNC] = allowPrivateNotes
            it[Keys.ALLOW_DEVOTIONAL_JOURNAL_SYNC] = allowDevotionalJournal
        }
    }

    suspend fun setDevotionalReminder(enabled: Boolean, hour: Int, minute: Int) {
        context.planoPreferencesDataStore.edit {
            it[Keys.DEVOTIONAL_REMINDER_ENABLED] = enabled
            it[Keys.DEVOTIONAL_REMINDER_HOUR] = hour.coerceIn(0, 23)
            it[Keys.DEVOTIONAL_REMINDER_MINUTE] = minute.coerceIn(0, 59)
        }
    }

    suspend fun setStudyReminder(enabled: Boolean, hour: Int, minute: Int) {
        context.planoPreferencesDataStore.edit {
            it[Keys.STUDY_REMINDER_ENABLED] = enabled
            it[Keys.STUDY_REMINDER_HOUR] = hour.coerceIn(0, 23)
            it[Keys.STUDY_REMINDER_MINUTE] = minute.coerceIn(0, 59)
        }
    }

    suspend fun setAssignmentReminder(enabled: Boolean) {
        context.planoPreferencesDataStore.edit { it[Keys.ASSIGNMENT_REMINDER_ENABLED] = enabled }
    }

    suspend fun setOverdueReminder(enabled: Boolean) {
        context.planoPreferencesDataStore.edit { it[Keys.OVERDUE_REMINDER_ENABLED] = enabled }
    }

    /**
     * Armazena apenas a URL pública HTTPS e a chave pública (sb_publishable_ ou anon) do projeto Supabase.
     * Nunca aceita nem persiste chaves sb_secret_, service_role ou credenciais administrativas.
     */
    suspend fun setSupabaseConfig(url: String, anonKey: String) {
        val cleanUrl = url.trim().trimEnd('/')
        val cleanKey = anonKey.trim()
        if (cleanUrl.isNotEmpty()) {
            require(cleanUrl.startsWith("https://", ignoreCase = true) && !isPlaceholderValue(cleanUrl)) {
                "A URL do Supabase deve utilizar HTTPS seguro (https://...)."
            }
        }
        require(!isForbiddenSupabaseKey(cleanKey)) {
            "Chaves privadas (sb_secret_ ou service_role) nunca devem ser configuradas no aplicativo."
        }
        context.planoPreferencesDataStore.edit {
            it[Keys.SUPABASE_URL] = cleanUrl
            it[Keys.SUPABASE_ANON_KEY] = cleanKey
        }
    }

    companion object {
        fun isPlaceholderValue(value: String): Boolean {
            val lower = value.trim().lowercase()
            if (lower.isEmpty()) return false
            return lower.contains("seu-projeto") ||
                lower.contains("sua-chave") ||
                lower.contains("cole_seu") ||
                lower.contains("your-project") ||
                lower.contains("your-anon-key") ||
                lower.contains("placeholder")
        }

        fun isForbiddenSupabaseKey(key: String): Boolean {
            val trimmed = key.trim()
            if (trimmed.isEmpty()) return false
            val lower = trimmed.lowercase()
            if (lower.startsWith("sb_secret_") || lower.contains("sb_secret_") || lower.contains("service_role")) {
                return true
            }
            val parts = trimmed.split(".")
            if (parts.size == 3 && parts[0].startsWith("eyJ")) {
                val decoded = runCatching {
                    String(java.util.Base64.getUrlDecoder().decode(parts[1]), Charsets.UTF_8)
                }.getOrNull().orEmpty()
                if (decoded.contains("\"role\":\"service_role\"", ignoreCase = true) ||
                    decoded.contains("\"role\": \"service_role\"", ignoreCase = true)
                ) {
                    return true
                }
            }
            return false
        }

        fun isValidPublicSupabaseKey(key: String): Boolean {
            val trimmed = key.trim()
            if (trimmed.isEmpty() || isPlaceholderValue(trimmed) || isForbiddenSupabaseKey(trimmed)) {
                return false
            }
            if (trimmed.startsWith("sb_publishable_") && trimmed.length >= 24) {
                return true
            }
            val parts = trimmed.split(".")
            return parts.size == 3 && parts[0].startsWith("eyJ") && trimmed.length >= 40
        }

        fun isValidPublicSupabaseConfig(url: String, key: String): Boolean {
            val cleanUrl = url.trim().trimEnd('/')
            return cleanUrl.startsWith("https://", ignoreCase = true) &&
                !isPlaceholderValue(cleanUrl) &&
                isValidPublicSupabaseKey(key)
        }
    }
}
