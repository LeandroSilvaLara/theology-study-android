package br.com.planoteologico2027.core.database

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import androidx.room.Room
import androidx.sqlite.db.framework.FrameworkSQLiteOpenHelperFactory
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Teste instrumentado de migração não-destrutiva v1 -> v2 (PlanoMigrations.MIGRATION_1_2).
 * Cria um banco SQLite com o schema exato da v1 populado com progresso pessoal e notas,
 * executa MIGRATION_1_2 via Room e verifica preservação integral de todos os dados.
 */
@RunWith(AndroidJUnit4::class)
class PlanoDatabaseMigrationTest {

    private val dbName = "plano_migration_test_v1_v2.db"
    private lateinit var context: Context

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
        context.deleteDatabase(dbName)
    }

    @After
    fun tearDown() {
        context.deleteDatabase(dbName)
    }

    @Test
    fun migration1To2PreservesExistingProgressNotesAndCreatesEdTechTables() = runTest {
        // 1. Cria um banco SQLite com o schema exato da v1 (PlanoEntities.kt) populado com dados pessoais
        val helper = object : SQLiteOpenHelper(context, dbName, null, 1) {
            override fun onCreate(db: SQLiteDatabase) {
                db.execSQL("CREATE TABLE curriculum_metadata (id INTEGER NOT NULL PRIMARY KEY, sourceFile TEXT NOT NULL, sourceWorkbookVersion TEXT NOT NULL, dataPolicy TEXT NOT NULL, curriculumSchemaVersion INTEGER NOT NULL, importedAtEpochMillis INTEGER NOT NULL)")
                db.execSQL("CREATE TABLE curriculum_lessons (id TEXT NOT NULL PRIMARY KEY, sequenceNumber INTEGER NOT NULL, dateIso TEXT NOT NULL, weekdayLabel TEXT NOT NULL, trimester TEXT NOT NULL, schedule TEXT NOT NULL, discipline TEXT NOT NULL, type TEXT NOT NULL, lessonNumber INTEGER, topic TEXT NOT NULL, baseScripture TEXT NOT NULL, guidingQuestion TEXT NOT NULL, preparatoryReading TEXT NOT NULL, activity TEXT NOT NULL, script90Min TEXT NOT NULL, learningEvidence TEXT NOT NULL, prescribedReading TEXT NOT NULL, trainingExercise TEXT NOT NULL, indexSourceAndNotes TEXT NOT NULL, defaultStatus TEXT NOT NULL, defaultReadingStatus TEXT NOT NULL, defaultNotes TEXT)")
                db.execSQL("CREATE INDEX index_curriculum_lessons_dateIso ON curriculum_lessons(dateIso)")
                db.execSQL("CREATE INDEX index_curriculum_lessons_discipline ON curriculum_lessons(discipline)")
                db.execSQL("CREATE INDEX index_curriculum_lessons_trimester ON curriculum_lessons(trimester)")
                db.execSQL("CREATE TABLE curriculum_devotionals (id TEXT NOT NULL PRIMARY KEY, dayOfYear INTEGER NOT NULL, dateIso TEXT NOT NULL, weekdayLabel TEXT NOT NULL, monthlyThemeBlock TEXT NOT NULL, annualBibleReading TEXT NOT NULL, devotionalReading TEXT NOT NULL, meditationAndPrayerGuide TEXT NOT NULL)")
                db.execSQL("CREATE INDEX index_curriculum_devotionals_dateIso ON curriculum_devotionals(dateIso)")
                db.execSQL("CREATE TABLE curriculum_books (id TEXT NOT NULL PRIMARY KEY, discipline TEXT NOT NULL, readingOrder INTEGER NOT NULL, title TEXT NOT NULL, authors TEXT NOT NULL, ownershipLocation TEXT NOT NULL, planUsage TEXT NOT NULL, studyLevel TEXT NOT NULL, curriculumRole TEXT NOT NULL, publisher TEXT NOT NULL, confirmationSource TEXT NOT NULL)")
                db.execSQL("CREATE INDEX index_curriculum_books_discipline ON curriculum_books(discipline)")
                db.execSQL("CREATE TABLE curriculum_book_indexes (id TEXT NOT NULL PRIMARY KEY, discipline TEXT NOT NULL, bookAndAuthor TEXT NOT NULL, unit TEXT NOT NULL, contentTitle TEXT NOT NULL, initialPage TEXT, rawStatus TEXT NOT NULL, verificationCategory TEXT NOT NULL, editionObservation TEXT NOT NULL, publicSource TEXT)")
                db.execSQL("CREATE INDEX index_curriculum_book_indexes_discipline ON curriculum_book_indexes(discipline)")
                db.execSQL("CREATE INDEX index_curriculum_book_indexes_bookAndAuthor ON curriculum_book_indexes(bookAndAuthor)")
                db.execSQL("CREATE TABLE curriculum_acquisitions (id TEXT NOT NULL PRIMARY KEY, priority TEXT NOT NULL, title TEXT NOT NULL, authors TEXT NOT NULL, publisher TEXT NOT NULL, minObservedPriceBrl REAL, maxCatalogPriceBrl REAL, observedRangeText TEXT NOT NULL, whenToUse TEXT NOT NULL, academicPurpose TEXT NOT NULL, consultedRetailers TEXT NOT NULL, historicalVerificationNote TEXT NOT NULL)")
                db.execSQL("CREATE TABLE curriculum_assignments (id TEXT NOT NULL PRIMARY KEY, sequenceNumber INTEGER NOT NULL, dateIso TEXT NOT NULL, discipline TEXT NOT NULL, description TEXT NOT NULL, criteria TEXT NOT NULL, associatedModel TEXT NOT NULL)")
                db.execSQL("CREATE INDEX index_curriculum_assignments_dateIso ON curriculum_assignments(dateIso)")
                db.execSQL("CREATE INDEX index_curriculum_assignments_discipline ON curriculum_assignments(discipline)")
                db.execSQL("CREATE TABLE curriculum_weekly_grid (id TEXT NOT NULL PRIMARY KEY, dayOfWeek TEXT NOT NULL, schedule TEXT NOT NULL, discipline TEXT NOT NULL, period TEXT NOT NULL, annualLessonsCount INTEGER NOT NULL, annualHours REAL NOT NULL)")
                db.execSQL("CREATE TABLE curriculum_method_sources (id TEXT NOT NULL PRIMARY KEY, block TEXT NOT NULL, principleOrSequence TEXT NOT NULL, applicationInPlan TEXT NOT NULL, sourceUrl TEXT NOT NULL)")
                db.execSQL("CREATE TABLE curriculum_models (id TEXT NOT NULL PRIMARY KEY, title TEXT NOT NULL, itemsJson TEXT NOT NULL)")
                db.execSQL("CREATE TABLE curriculum_readme (id TEXT NOT NULL PRIMARY KEY, topic TEXT NOT NULL, content TEXT NOT NULL)")

                db.execSQL("CREATE TABLE lesson_progress (lessonId TEXT NOT NULL PRIMARY KEY, statusCode TEXT NOT NULL, readingStatusCode TEXT NOT NULL, personalNotes TEXT NOT NULL, studySecondsLogged INTEGER NOT NULL, updatedAtEpochMillis INTEGER NOT NULL)")
                db.execSQL("CREATE TABLE devotional_progress (devotionalId TEXT NOT NULL PRIMARY KEY, completed INTEGER NOT NULL, personalRecord TEXT NOT NULL, answeredPrayer TEXT NOT NULL, updatedAtEpochMillis INTEGER NOT NULL)")
                db.execSQL("CREATE TABLE assignment_progress (assignmentId TEXT NOT NULL PRIMARY KEY, statusCode TEXT NOT NULL, grade REAL, observations TEXT NOT NULL, updatedAtEpochMillis INTEGER NOT NULL)")
                db.execSQL("CREATE TABLE personal_notes (id TEXT NOT NULL PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL, entityType TEXT NOT NULL, entityId TEXT, entityLabel TEXT, createdAtEpochMillis INTEGER NOT NULL, updatedAtEpochMillis INTEGER NOT NULL)")
                db.execSQL("CREATE INDEX index_personal_notes_entityType_entityId ON personal_notes(entityType, entityId)")
                db.execSQL("CREATE TABLE sync_queue (entityKey TEXT NOT NULL PRIMARY KEY, entityType TEXT NOT NULL, entityId TEXT NOT NULL, payloadJson TEXT NOT NULL, updatedAtEpochMillis INTEGER NOT NULL, syncedAtEpochMillis INTEGER)")

                // Popula dados pessoais reais na versão 1
                db.execSQL(
                    "INSERT INTO lesson_progress VALUES ('lesson-001', 'Sim', 'Concluído', 'Anotação da v1', 2400, 1700000000000)"
                )
                db.execSQL(
                    "INSERT INTO personal_notes VALUES ('note-v1', 'Nota histórica v1', 'Texto salvo antes da migração', 'lesson', 'lesson-001', 'Aula 1', 1700000000000, 1700000000100)"
                )
                db.execSQL(
                    "INSERT INTO sync_queue VALUES ('lesson:lesson-001', 'lesson', 'lesson-001', '{}', 1700000000200, NULL)"
                )
            }

            override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
        }
        helper.writableDatabase.close()

        // 2. Abre via Room v2 aplicando PlanoMigrations.MIGRATION_1_2 (sem migração destrutiva)
        val migratedDb = Room.databaseBuilder(context, PlanoDatabase::class.java, dbName)
            .openHelperFactory(FrameworkSQLiteOpenHelperFactory())
            .addMigrations(PlanoMigrations.MIGRATION_1_2)
            .allowMainThreadQueries()
            .build()

        try {
            val lessonProgress = migratedDb.userProgressDao().getAllLessonProgress()
            assertThat(lessonProgress).hasSize(1)
            assertThat(lessonProgress.first().lessonId).isEqualTo("lesson-001")
            assertThat(lessonProgress.first().personalNotes).isEqualTo("Anotação da v1")
            assertThat(lessonProgress.first().studySecondsLogged).isEqualTo(2400L)

            val notes = migratedDb.userProgressDao().observeNotes().first()
            assertThat(notes).hasSize(1)
            assertThat(notes.first().title).isEqualTo("Nota histórica v1")
            assertThat(notes.first().isFavorite).isFalse()
            assertThat(notes.first().isDeleted).isFalse()

            val pendingSync = migratedDb.userProgressDao().getEligibleSyncItems(Long.MAX_VALUE)
            assertThat(pendingSync).hasSize(1)
            assertThat(pendingSync.first().entityKey).isEqualTo("lesson:lesson-001")
            assertThat(pendingSync.first().recordVersion).isEqualTo(1)
            assertThat(pendingSync.first().isPrivateContent).isFalse()

            // Verifica que novas tabelas EdTech existem e aceitam consultas
            assertThat(migratedDb.edTechDao().getAllFlashcards()).isEmpty()
            assertThat(migratedDb.edTechDao().getAllStudySessions()).isEmpty()
            assertThat(migratedDb.edTechDao().getAllDevotionalJournal()).isEmpty()
        } finally {
            migratedDb.close()
        }
    }
}
