package br.com.planoteologico2027.core.database

import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

/**
 * Migração versionada e não-destrutiva v1 -> v2 do Room Database.
 * Preserva integralmente todas as tabelas curriculares e todos os registros
 * pessoais de progresso, notas, avaliações e fila de sincronização existentes.
 */
object PlanoMigrations {
    val MIGRATION_1_2 = object : Migration(1, 2) {
        override fun migrate(db: SupportSQLiteDatabase) {
            // Evolução não-destrutiva da tabela personal_notes (Caderno Teológico Avançado + Tombstones)
            db.execSQL("ALTER TABLE personal_notes ADD COLUMN discipline TEXT NOT NULL DEFAULT ''")
            db.execSQL("ALTER TABLE personal_notes ADD COLUMN tagsJson TEXT NOT NULL DEFAULT '[]'")
            db.execSQL("ALTER TABLE personal_notes ADD COLUMN scriptureReference TEXT NOT NULL DEFAULT ''")
            db.execSQL("ALTER TABLE personal_notes ADD COLUMN bookReference TEXT NOT NULL DEFAULT ''")
            db.execSQL("ALTER TABLE personal_notes ADD COLUMN isFavorite INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE personal_notes ADD COLUMN isDeleted INTEGER NOT NULL DEFAULT 0")

            // Evolução não-destrutiva da tabela sync_queue (Outbox Pattern + Tombstones + Retry/Backoff + Privacidade)
            db.execSQL("ALTER TABLE sync_queue ADD COLUMN recordVersion INTEGER NOT NULL DEFAULT 1")
            db.execSQL("ALTER TABLE sync_queue ADD COLUMN isDeleted INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE sync_queue ADD COLUMN retryCount INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE sync_queue ADD COLUMN nextRetryAtEpochMillis INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE sync_queue ADD COLUMN isPrivateContent INTEGER NOT NULL DEFAULT 0")

            // Novas tabelas pessoais EdTech (100% separadas do currículo oficial)
            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS study_sessions (
                    id TEXT NOT NULL PRIMARY KEY,
                    discipline TEXT NOT NULL,
                    lessonId TEXT,
                    lessonTitle TEXT,
                    startedAtEpochMillis INTEGER NOT NULL,
                    durationSeconds INTEGER NOT NULL,
                    pomodoroWorkMinutes INTEGER NOT NULL,
                    pomodoroBreakMinutes INTEGER NOT NULL,
                    completedPomodoros INTEGER NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_study_sessions_discipline ON study_sessions(discipline)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_study_sessions_startedAtEpochMillis ON study_sessions(startedAtEpochMillis)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS personal_reschedules (
                    id TEXT NOT NULL PRIMARY KEY,
                    lessonId TEXT NOT NULL,
                    officialDateIso TEXT NOT NULL,
                    personalTargetDateIso TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    isRecoveryPlan INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE UNIQUE INDEX IF NOT EXISTS index_personal_reschedules_lessonId ON personal_reschedules(lessonId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_personal_reschedules_personalTargetDateIso ON personal_reschedules(personalTargetDateIso)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS flashcards (
                    id TEXT NOT NULL PRIMARY KEY,
                    discipline TEXT NOT NULL,
                    front TEXT NOT NULL,
                    back TEXT NOT NULL,
                    sourceNoteId TEXT,
                    easeFactor REAL NOT NULL,
                    intervalDays INTEGER NOT NULL,
                    repetitions INTEGER NOT NULL,
                    nextReviewDateIso TEXT NOT NULL,
                    lastDifficulty TEXT,
                    totalReviews INTEGER NOT NULL,
                    correctReviews INTEGER NOT NULL,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_flashcards_discipline ON flashcards(discipline)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_flashcards_nextReviewDateIso ON flashcards(nextReviewDateIso)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS quiz_questions (
                    id TEXT NOT NULL PRIMARY KEY,
                    discipline TEXT NOT NULL,
                    origin TEXT NOT NULL,
                    type TEXT NOT NULL,
                    prompt TEXT NOT NULL,
                    optionsJson TEXT NOT NULL,
                    correctOptionIndex INTEGER,
                    correctBoolean INTEGER,
                    referenceAnswer TEXT NOT NULL,
                    createdAtEpochMillis INTEGER NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_quiz_questions_discipline ON quiz_questions(discipline)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_quiz_questions_origin ON quiz_questions(origin)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS quiz_attempts (
                    id TEXT NOT NULL PRIMARY KEY,
                    discipline TEXT NOT NULL,
                    origin TEXT NOT NULL,
                    totalQuestions INTEGER NOT NULL,
                    correctCount INTEGER NOT NULL,
                    scorePercent REAL NOT NULL,
                    attemptedAtEpochMillis INTEGER NOT NULL,
                    reviewSummary TEXT NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_quiz_attempts_discipline ON quiz_attempts(discipline)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_quiz_attempts_attemptedAtEpochMillis ON quiz_attempts(attemptedAtEpochMillis)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS reading_highlights (
                    id TEXT NOT NULL PRIMARY KEY,
                    entityType TEXT NOT NULL,
                    entityId TEXT NOT NULL,
                    excerpt TEXT NOT NULL,
                    color TEXT NOT NULL,
                    isBookmark INTEGER NOT NULL,
                    note TEXT NOT NULL,
                    createdAtEpochMillis INTEGER NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_reading_highlights_entityType_entityId ON reading_highlights(entityType, entityId)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS devotional_journal (
                    id TEXT NOT NULL PRIMARY KEY,
                    devotionalId TEXT NOT NULL,
                    dateIso TEXT NOT NULL,
                    reflection TEXT NOT NULL,
                    prayerRequest TEXT NOT NULL,
                    answeredPrayer TEXT NOT NULL,
                    isFavorite INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_devotional_journal_devotionalId ON devotional_journal(devotionalId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_devotional_journal_dateIso ON devotional_journal(dateIso)")
        }
    }
}
