package br.com.planoteologico2027.core.database

import br.com.planoteologico2027.core.database.sync.TimestampConflictResolver
import br.com.planoteologico2027.core.model.SyncPrivacyPreferences
import com.google.common.truth.Truth.assertThat
import org.junit.Test

class CloudSyncLogicTest {

    @Test
    fun conflictResolverPrioritizesHigherVersionThenNewerTimestamp() {
        val remoteWinsByVersion = TimestampConflictResolver.resolve(
            localUpdatedAt = 5_000L,
            remoteUpdatedAt = 1_000L,
            localVersion = 1,
            remoteVersion = 2
        )
        assertThat(remoteWinsByVersion.winner).isEqualTo("remote")
        assertThat(remoteWinsByVersion.resolvedVersion).isEqualTo(2)

        val localWinsByTimestamp = TimestampConflictResolver.resolve(
            localUpdatedAt = 9_000L,
            remoteUpdatedAt = 4_000L,
            localVersion = 3,
            remoteVersion = 3
        )
        assertThat(localWinsByTimestamp.winner).isEqualTo("local")
        assertThat(localWinsByTimestamp.resolvedUpdatedAt).isEqualTo(9_000L)
    }

    @Test
    fun exponentialBackoffGrowsAndCapsAtThirtyMinutes() {
        val now = 1_000_000L
        assertThat(TimestampConflictResolver.computeNextRetryMillis(now, 0)).isEqualTo(now + 5_000L)
        assertThat(TimestampConflictResolver.computeNextRetryMillis(now, 1)).isEqualTo(now + 10_000L)
        assertThat(TimestampConflictResolver.computeNextRetryMillis(now, 2)).isEqualTo(now + 20_000L)
        // Retry alto nunca ultrapassa 1800 segundos (30 minutos)
        assertThat(TimestampConflictResolver.computeNextRetryMillis(now, 12)).isEqualTo(now + 1_800_000L)
    }

    @Test
    fun privacyGateBlocksPrivateNotesAndDevotionalDiaryByDefault() {
        val defaultPrivacy = SyncPrivacyPreferences()
        assertThat(defaultPrivacy.allowPrivateNotesSync).isFalse()
        assertThat(defaultPrivacy.allowDevotionalJournalSync).isFalse()

        // Progresso acadêmico comum pode sincronizar
        assertThat(
            TimestampConflictResolver.isAllowedToSync(
                entityType = "lesson",
                isPrivateContent = false,
                privacy = defaultPrivacy
            )
        ).isTrue()

        // Notas privadas e diário devocional são bloqueados sem opt-in explícito
        assertThat(
            TimestampConflictResolver.isAllowedToSync(
                entityType = "note",
                isPrivateContent = true,
                privacy = defaultPrivacy
            )
        ).isFalse()
        assertThat(
            TimestampConflictResolver.isAllowedToSync(
                entityType = "devotional_journal",
                isPrivateContent = true,
                privacy = defaultPrivacy
            )
        ).isFalse()

        // Após opt-in explícito do estudante, libera apenas o escopo autorizado
        val notesOptIn = SyncPrivacyPreferences(allowPrivateNotesSync = true, allowDevotionalJournalSync = false)
        assertThat(TimestampConflictResolver.isAllowedToSync("note", true, notesOptIn)).isTrue()
        assertThat(TimestampConflictResolver.isAllowedToSync("devotional_journal", true, notesOptIn)).isFalse()
    }

    @Test
    fun accountSwitchDetectionTriggersResetOnlyWhenUserChanges() {
        assertThat(TimestampConflictResolver.shouldResetSyncStateForAccountSwitch(null, "user-a")).isFalse()
        assertThat(TimestampConflictResolver.shouldResetSyncStateForAccountSwitch("user-a", "user-a")).isFalse()
        assertThat(TimestampConflictResolver.shouldResetSyncStateForAccountSwitch("user-a", "user-b")).isTrue()
    }
}
