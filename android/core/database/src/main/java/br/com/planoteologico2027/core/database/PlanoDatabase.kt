package br.com.planoteologico2027.core.database

import androidx.room.Database
import androidx.room.RoomDatabase
import br.com.planoteologico2027.core.database.dao.CurriculumDao
import br.com.planoteologico2027.core.database.dao.EdTechDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.entity.AcademicModelSectionEntity
import br.com.planoteologico2027.core.database.entity.AssignmentEntity
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.BookAcquisitionEntity
import br.com.planoteologico2027.core.database.entity.BookIndexUnitEntity
import br.com.planoteologico2027.core.database.entity.CurriculumMetadataEntity
import br.com.planoteologico2027.core.database.entity.DevotionalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalProgressEntity
import br.com.planoteologico2027.core.database.entity.FlashcardEntity
import br.com.planoteologico2027.core.database.entity.LessonEntity
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.MethodSourceEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity
import br.com.planoteologico2027.core.database.entity.QuizAttemptEntity
import br.com.planoteologico2027.core.database.entity.QuizQuestionEntity
import br.com.planoteologico2027.core.database.entity.ReadingHighlightEntity
import br.com.planoteologico2027.core.database.entity.ReadmeEntity
import br.com.planoteologico2027.core.database.entity.StudySessionEntity
import br.com.planoteologico2027.core.database.entity.SyncQueueEntity
import br.com.planoteologico2027.core.database.entity.TheologicalBookEntity
import br.com.planoteologico2027.core.database.entity.WeeklyGridEntity

@Database(
    entities = [
        CurriculumMetadataEntity::class,
        LessonEntity::class,
        DevotionalEntity::class,
        TheologicalBookEntity::class,
        BookIndexUnitEntity::class,
        BookAcquisitionEntity::class,
        AssignmentEntity::class,
        WeeklyGridEntity::class,
        MethodSourceEntity::class,
        AcademicModelSectionEntity::class,
        ReadmeEntity::class,
        LessonProgressEntity::class,
        DevotionalProgressEntity::class,
        AssignmentProgressEntity::class,
        PersonalNoteEntity::class,
        SyncQueueEntity::class,
        StudySessionEntity::class,
        PersonalRescheduleEntity::class,
        FlashcardEntity::class,
        QuizQuestionEntity::class,
        QuizAttemptEntity::class,
        ReadingHighlightEntity::class,
        DevotionalJournalEntity::class
    ],
    version = 2,
    exportSchema = true
)
abstract class PlanoDatabase : RoomDatabase() {
    abstract fun curriculumDao(): CurriculumDao
    abstract fun userProgressDao(): UserProgressDao
    abstract fun edTechDao(): EdTechDao

    companion object {
        const val DATABASE_NAME = "plano_teologico_2027.db"
    }
}
