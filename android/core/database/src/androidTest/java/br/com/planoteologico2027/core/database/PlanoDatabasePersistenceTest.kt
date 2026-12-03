package br.com.planoteologico2027.core.database

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import br.com.planoteologico2027.core.common.CurriculumJsonParser
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.mapper.toEntity
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PlanoDatabasePersistenceTest {

    private lateinit var db: PlanoDatabase

    @Before
    fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        db = Room.inMemoryDatabaseBuilder(context, PlanoDatabase::class.java)
            .allowMainThreadQueries()
            .build()
    }

    @After
    fun tearDown() {
        db.close()
    }

    @Test
    fun curriculumUpdatePreservesUserProgressAndPersonalNotes() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val rawJson = context.assets.open("planData.json").bufferedReader().use { it.readText() }
        val parsed = CurriculumJsonParser().parse(rawJson)

        val curriculumDao = db.curriculumDao()
        val progressDao = db.userProgressDao()

        curriculumDao.replaceCurriculumOnly(
            metadata = parsed.metadata.toEntity(),
            lessons = parsed.lessons.map { it.toEntity() },
            devotionals = parsed.devotionals.map { it.toEntity() },
            books = parsed.books.map { it.toEntity() },
            bookIndexes = parsed.bookIndexes.map { it.toEntity() },
            acquisitions = parsed.acquisitions.map { it.toEntity() },
            assignments = parsed.assignments.map { it.toEntity() },
            weeklyGrid = parsed.weeklyGrid.map { it.toEntity() },
            methodSources = parsed.methodSources.map { it.toEntity() },
            modelSections = parsed.modelSections.map { it.toEntity() },
            readme = parsed.readmeEntries.map { it.toEntity() }
        )

        val firstLessonId = parsed.lessons.first().id
        progressDao.upsertLessonProgress(
            LessonProgressEntity(
                lessonId = firstLessonId,
                statusCode = "Sim",
                readingStatusCode = "Concluído",
                personalNotes = "Anotação preservada após atualização.",
                studySecondsLogged = 1800L,
                updatedAtEpochMillis = 123456789L
            )
        )
        progressDao.upsertNote(
            PersonalNoteEntity(
                id = "note-1",
                title = "Síntese de Neemias 8",
                content = "Conteúdo pessoal do estudante",
                entityType = "lesson",
                entityId = firstLessonId,
                entityLabel = "Aula 1",
                createdAtEpochMillis = 100L,
                updatedAtEpochMillis = 200L
            )
        )

        // Simula reimportação do currículo (nova versão curricular)
        curriculumDao.replaceCurriculumOnly(
            metadata = parsed.metadata.copy(curriculumSchemaVersion = 2).toEntity(),
            lessons = parsed.lessons.map { it.toEntity() },
            devotionals = parsed.devotionals.map { it.toEntity() },
            books = parsed.books.map { it.toEntity() },
            bookIndexes = parsed.bookIndexes.map { it.toEntity() },
            acquisitions = parsed.acquisitions.map { it.toEntity() },
            assignments = parsed.assignments.map { it.toEntity() },
            weeklyGrid = parsed.weeklyGrid.map { it.toEntity() },
            methodSources = parsed.methodSources.map { it.toEntity() },
            modelSections = parsed.modelSections.map { it.toEntity() },
            readme = parsed.readmeEntries.map { it.toEntity() }
        )

        val preservedProgress = progressDao.getAllLessonProgress()
        val preservedNotes = progressDao.observeNotes().first()

        assertEquals(261, curriculumDao.observeLessons().first().size)
        assertEquals(1, preservedProgress.size)
        assertEquals("Sim", preservedProgress.first().statusCode)
        assertEquals("Anotação preservada após atualização.", preservedProgress.first().personalNotes)
        assertEquals(1, preservedNotes.size)
        assertEquals("Síntese de Neemias 8", preservedNotes.first().title)
    }
}
