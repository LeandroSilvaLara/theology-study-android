package br.com.planoteologico2027.core.database

import androidx.room.Database
import androidx.room.RoomDatabase
import br.com.planoteologico2027.core.database.dao.CurriculumDao
import br.com.planoteologico2027.core.database.dao.DynamicPlanDao
import br.com.planoteologico2027.core.database.dao.EdTechDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.entity.AcademicModelSectionEntity
import br.com.planoteologico2027.core.database.entity.AcademicPlanEntity
import br.com.planoteologico2027.core.database.entity.AssignmentEntity
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.BookAcquisitionEntity
import br.com.planoteologico2027.core.database.entity.BookIndexUnitEntity
import br.com.planoteologico2027.core.database.entity.CurriculumMetadataEntity
import br.com.planoteologico2027.core.database.entity.CustomAssignmentEntity
import br.com.planoteologico2027.core.database.entity.CustomBookEntity
import br.com.planoteologico2027.core.database.entity.CustomLessonEntity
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
import br.com.planoteologico2027.core.database.entity.SubjectBookCrossRefEntity
import br.com.planoteologico2027.core.database.entity.SubjectEntity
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
        DevotionalJournalEntity::class,
        AcademicPlanEntity::class,
        SubjectEntity::class,
        CustomBookEntity::class,
        SubjectBookCrossRefEntity::class,
        CustomLessonEntity::class,
        CustomAssignmentEntity::class
    ],
    version = 5,
    exportSchema = true
)
abstract class PlanoDatabase : RoomDatabase() {
    abstract fun curriculumDao(): CurriculumDao
    abstract fun userProgressDao(): UserProgressDao
    abstract fun edTechDao(): EdTechDao
    abstract fun dynamicPlanDao(): DynamicPlanDao

    companion object {
        const val DATABASE_NAME = "plano_teologico_2027.db"
    }
}
