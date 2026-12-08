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

    /**
     * Migração não-destrutiva v2 -> v3:
     * Cria tabelas multi-ano (`academic_plans`, `subjects`, `custom_books`, `subject_books`,
     * `custom_lessons`, `custom_assignments`) e registra o Plano Oficial 2027 sem apagar
     * nenhum dado curricular ou registro pessoal existente.
     */
    val MIGRATION_2_3 = object : Migration(2, 3) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS academic_plans (
                    id TEXT NOT NULL PRIMARY KEY,
                    title TEXT NOT NULL,
                    year INTEGER NOT NULL,
                    startDateIso TEXT NOT NULL,
                    endDateIso TEXT NOT NULL,
                    description TEXT NOT NULL,
                    type TEXT NOT NULL,
                    status TEXT NOT NULL,
                    isActive INTEGER NOT NULL,
                    includeDevotional INTEGER NOT NULL,
                    sourcePlanId TEXT,
                    ownerUserId TEXT,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL,
                    version INTEGER NOT NULL,
                    deletedAtEpochMillis INTEGER
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_academic_plans_year ON academic_plans(year)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_academic_plans_isActive ON academic_plans(isActive)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_academic_plans_status ON academic_plans(status)")

            db.execSQL(
                """
                INSERT OR IGNORE INTO academic_plans (
                    id, title, year, startDateIso, endDateIso, description, type, status,
                    isActive, includeDevotional, sourcePlanId, ownerUserId,
                    createdAtEpochMillis, updatedAtEpochMillis, version, deletedAtEpochMillis
                ) VALUES (
                    'plan-official-2027',
                    'Plano Teológico 2027',
                    2027,
                    '2027-01-01',
                    '2027-12-31',
                    'Currículo oficial completo com 261 encontros, 365 devocionais, 109 obras e 38 avaliações.',
                    'official',
                    'active',
                    1,
                    1,
                    NULL,
                    NULL,
                    1735689600000,
                    1735689600000,
                    1,
                    NULL
                )
                """.trimIndent()
            )

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS subjects (
                    id TEXT NOT NULL PRIMARY KEY,
                    academicPlanId TEXT NOT NULL,
                    name TEXT NOT NULL,
                    code TEXT NOT NULL,
                    description TEXT NOT NULL,
                    colorHex TEXT NOT NULL,
                    iconKey TEXT NOT NULL,
                    weeklyGoalHours REAL NOT NULL,
                    sortOrder INTEGER NOT NULL,
                    isOfficial INTEGER NOT NULL,
                    isArchived INTEGER NOT NULL,
                    ownerUserId TEXT,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL,
                    version INTEGER NOT NULL,
                    deletedAtEpochMillis INTEGER,
                    FOREIGN KEY(academicPlanId) REFERENCES academic_plans(id) ON UPDATE NO ACTION ON DELETE CASCADE
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subjects_academicPlanId ON subjects(academicPlanId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subjects_academicPlanId_sortOrder ON subjects(academicPlanId, sortOrder)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subjects_isArchived ON subjects(isArchived)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS custom_books (
                    id TEXT NOT NULL PRIMARY KEY,
                    title TEXT NOT NULL,
                    author TEXT NOT NULL,
                    publisher TEXT NOT NULL,
                    edition TEXT NOT NULL,
                    publicationYear INTEGER,
                    isbn TEXT NOT NULL,
                    totalPages INTEGER,
                    pagesRead INTEGER,
                    totalChapters INTEGER,
                    chaptersRead INTEGER,
                    language TEXT NOT NULL,
                    category TEXT NOT NULL,
                    description TEXT NOT NULL,
                    coverUrl TEXT NOT NULL,
                    referenceUrl TEXT NOT NULL,
                    personalNotes TEXT NOT NULL,
                    status TEXT NOT NULL,
                    isFavorite INTEGER NOT NULL,
                    isArchived INTEGER NOT NULL,
                    officialBookId TEXT,
                    ownerUserId TEXT,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL,
                    version INTEGER NOT NULL,
                    deletedAtEpochMillis INTEGER
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_books_title ON custom_books(title)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_books_author ON custom_books(author)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_books_status ON custom_books(status)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_books_officialBookId ON custom_books(officialBookId)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS subject_books (
                    id TEXT NOT NULL PRIMARY KEY,
                    academicPlanId TEXT NOT NULL,
                    subjectId TEXT NOT NULL,
                    bookId TEXT NOT NULL,
                    isOfficialBook INTEGER NOT NULL,
                    readingOrder INTEGER NOT NULL,
                    priority TEXT NOT NULL,
                    readingType TEXT NOT NULL,
                    prescribedChapters TEXT NOT NULL,
                    prescribedPages TEXT NOT NULL,
                    dueDateIso TEXT NOT NULL,
                    academicNotes TEXT NOT NULL,
                    readingGoal TEXT NOT NULL,
                    prescribedProgressPercent INTEGER NOT NULL,
                    ownerUserId TEXT,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL,
                    version INTEGER NOT NULL,
                    deletedAtEpochMillis INTEGER,
                    FOREIGN KEY(academicPlanId) REFERENCES academic_plans(id) ON UPDATE NO ACTION ON DELETE CASCADE,
                    FOREIGN KEY(subjectId) REFERENCES subjects(id) ON UPDATE NO ACTION ON DELETE CASCADE
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subject_books_academicPlanId ON subject_books(academicPlanId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subject_books_subjectId ON subject_books(subjectId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subject_books_bookId ON subject_books(bookId)")
            db.execSQL("CREATE UNIQUE INDEX IF NOT EXISTS index_subject_books_subjectId_bookId ON subject_books(subjectId, bookId)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS custom_lessons (
                    id TEXT NOT NULL PRIMARY KEY,
                    academicPlanId TEXT NOT NULL,
                    subjectId TEXT NOT NULL,
                    subjectName TEXT NOT NULL,
                    dateIso TEXT NOT NULL,
                    title TEXT NOT NULL,
                    type TEXT NOT NULL,
                    readingReference TEXT NOT NULL,
                    durationMinutes INTEGER NOT NULL,
                    notes TEXT NOT NULL,
                    isCompleted INTEGER NOT NULL,
                    ownerUserId TEXT,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL,
                    version INTEGER NOT NULL,
                    deletedAtEpochMillis INTEGER,
                    FOREIGN KEY(academicPlanId) REFERENCES academic_plans(id) ON UPDATE NO ACTION ON DELETE CASCADE,
                    FOREIGN KEY(subjectId) REFERENCES subjects(id) ON UPDATE NO ACTION ON DELETE CASCADE
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_lessons_academicPlanId ON custom_lessons(academicPlanId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_lessons_subjectId ON custom_lessons(subjectId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_lessons_dateIso ON custom_lessons(dateIso)")

            db.execSQL(
                """
                CREATE TABLE IF NOT EXISTS custom_assignments (
                    id TEXT NOT NULL PRIMARY KEY,
                    academicPlanId TEXT NOT NULL,
                    subjectId TEXT NOT NULL,
                    subjectName TEXT NOT NULL,
                    dateIso TEXT NOT NULL,
                    title TEXT NOT NULL,
                    criteria TEXT NOT NULL,
                    status TEXT NOT NULL,
                    grade REAL,
                    observations TEXT NOT NULL,
                    ownerUserId TEXT,
                    createdAtEpochMillis INTEGER NOT NULL,
                    updatedAtEpochMillis INTEGER NOT NULL,
                    version INTEGER NOT NULL,
                    deletedAtEpochMillis INTEGER,
                    FOREIGN KEY(academicPlanId) REFERENCES academic_plans(id) ON UPDATE NO ACTION ON DELETE CASCADE,
                    FOREIGN KEY(subjectId) REFERENCES subjects(id) ON UPDATE NO ACTION ON DELETE CASCADE
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_assignments_academicPlanId ON custom_assignments(academicPlanId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_assignments_subjectId ON custom_assignments(subjectId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_assignments_dateIso ON custom_assignments(dateIso)")
        }
    }

    /**
     * Migração não-destrutiva v3 -> v4:
     * Adiciona o formato do livro pessoal (Físico, Digital, Kindle) em `custom_books`
     * preservando integralmente todos os livros, planos e registros existentes.
     */
    val MIGRATION_3_4 = object : Migration(3, 4) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL("ALTER TABLE custom_books ADD COLUMN bookFormat TEXT NOT NULL DEFAULT 'Físico'")
        }
    }

    /**
     * Migração não-destrutiva v4 -> v5 (Plano Teológico 4.5):
     * Cria índices por `ownerUserId` nas tabelas dinâmicas multi-ano para isolamento multiusuário
     * e filtragem rápida sem apagar ou reescrever registros locais existentes.
     */
    val MIGRATION_4_5 = object : Migration(4, 5) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL("CREATE INDEX IF NOT EXISTS index_academic_plans_ownerUserId ON academic_plans(ownerUserId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subjects_ownerUserId ON subjects(ownerUserId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_books_ownerUserId ON custom_books(ownerUserId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_subject_books_ownerUserId ON subject_books(ownerUserId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_lessons_ownerUserId ON custom_lessons(ownerUserId)")
            db.execSQL("CREATE INDEX IF NOT EXISTS index_custom_assignments_ownerUserId ON custom_assignments(ownerUserId)")
        }
    }
}
