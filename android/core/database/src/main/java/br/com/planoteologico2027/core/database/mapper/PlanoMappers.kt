package br.com.planoteologico2027.core.database.mapper

import br.com.planoteologico2027.core.database.entity.AcademicModelSectionEntity
import br.com.planoteologico2027.core.database.entity.AssignmentEntity
import br.com.planoteologico2027.core.database.entity.AssignmentProgressEntity
import br.com.planoteologico2027.core.database.entity.BookAcquisitionEntity
import br.com.planoteologico2027.core.database.entity.BookIndexUnitEntity
import br.com.planoteologico2027.core.database.entity.CurriculumMetadataEntity
import br.com.planoteologico2027.core.database.entity.DevotionalEntity
import br.com.planoteologico2027.core.database.entity.DevotionalProgressEntity
import br.com.planoteologico2027.core.database.entity.LessonEntity
import br.com.planoteologico2027.core.database.entity.LessonProgressEntity
import br.com.planoteologico2027.core.database.entity.MethodSourceEntity
import br.com.planoteologico2027.core.database.entity.PersonalNoteEntity
import br.com.planoteologico2027.core.database.entity.ReadmeEntity
import br.com.planoteologico2027.core.database.entity.TheologicalBookEntity
import br.com.planoteologico2027.core.database.entity.WeeklyGridEntity
import br.com.planoteologico2027.core.model.AcademicModelItem
import br.com.planoteologico2027.core.model.AcademicModelSection
import br.com.planoteologico2027.core.model.Assignment
import br.com.planoteologico2027.core.model.AssignmentProgress
import br.com.planoteologico2027.core.model.AssignmentStatus
import br.com.planoteologico2027.core.model.BookAcquisition
import br.com.planoteologico2027.core.model.BookIndexUnit
import br.com.planoteologico2027.core.model.CurriculumMetadata
import br.com.planoteologico2027.core.model.Devotional
import br.com.planoteologico2027.core.model.DevotionalProgress
import br.com.planoteologico2027.core.model.IndexVerificationCategory
import br.com.planoteologico2027.core.model.Lesson
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.MethodSourceEntry
import br.com.planoteologico2027.core.model.NoteEntityType
import br.com.planoteologico2027.core.model.PersonalNote
import br.com.planoteologico2027.core.model.ReadmeEntry
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.TheologicalBook
import br.com.planoteologico2027.core.model.WeeklyGridEntry
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.time.LocalDate

private val mapperJson = Json { ignoreUnknownKeys = true }

@Serializable
private data class SerializedModelItem(
    val label: String,
    val description: String? = null,
    val weight: String? = null
)

fun CurriculumMetadata.toEntity() = CurriculumMetadataEntity(
    id = 1,
    sourceFile = sourceFile,
    sourceWorkbookVersion = sourceWorkbookVersion,
    dataPolicy = dataPolicy,
    curriculumSchemaVersion = curriculumSchemaVersion,
    importedAtEpochMillis = importedAtEpochMillis
)

fun CurriculumMetadataEntity.toDomain() = CurriculumMetadata(
    sourceFile = sourceFile,
    sourceWorkbookVersion = sourceWorkbookVersion,
    dataPolicy = dataPolicy,
    curriculumSchemaVersion = curriculumSchemaVersion,
    importedAtEpochMillis = importedAtEpochMillis
)

fun Lesson.toEntity() = LessonEntity(
    id = id,
    sequenceNumber = sequenceNumber,
    dateIso = date.toString(),
    weekdayLabel = weekdayLabel,
    trimester = trimester,
    schedule = schedule,
    discipline = discipline,
    type = type.name,
    lessonNumber = lessonNumber,
    topic = topic,
    baseScripture = baseScripture,
    guidingQuestion = guidingQuestion,
    preparatoryReading = preparatoryReading,
    activity = activity,
    script90Min = script90Min,
    learningEvidence = learningEvidence,
    prescribedReading = prescribedReading,
    trainingExercise = trainingExercise,
    indexSourceAndNotes = indexSourceAndNotes,
    defaultStatus = defaultStatus.code,
    defaultReadingStatus = defaultReadingStatus.code,
    defaultNotes = defaultNotes
)

fun LessonEntity.toDomain() = Lesson(
    id = id,
    sequenceNumber = sequenceNumber,
    date = LocalDate.parse(dateIso),
    weekdayLabel = weekdayLabel,
    trimester = trimester,
    schedule = schedule,
    discipline = discipline,
    type = LessonType.valueOf(type),
    lessonNumber = lessonNumber,
    topic = topic,
    baseScripture = baseScripture,
    guidingQuestion = guidingQuestion,
    preparatoryReading = preparatoryReading,
    activity = activity,
    script90Min = script90Min,
    learningEvidence = learningEvidence,
    prescribedReading = prescribedReading,
    trainingExercise = trainingExercise,
    indexSourceAndNotes = indexSourceAndNotes,
    defaultStatus = LessonStatus.fromCode(defaultStatus),
    defaultReadingStatus = ReadingStatus.fromCode(defaultReadingStatus),
    defaultNotes = defaultNotes
)

fun LessonProgressEntity.toDomain() = LessonProgress(
    lessonId = lessonId,
    status = LessonStatus.fromCode(statusCode),
    readingStatus = ReadingStatus.fromCode(readingStatusCode),
    personalNotes = personalNotes,
    studySecondsLogged = studySecondsLogged,
    updatedAtEpochMillis = updatedAtEpochMillis
)

fun LessonProgress.toEntity() = LessonProgressEntity(
    lessonId = lessonId,
    statusCode = status.code,
    readingStatusCode = readingStatus.code,
    personalNotes = personalNotes,
    studySecondsLogged = studySecondsLogged,
    updatedAtEpochMillis = updatedAtEpochMillis
)

fun Devotional.toEntity() = DevotionalEntity(
    id = id,
    dayOfYear = dayOfYear,
    dateIso = date.toString(),
    weekdayLabel = weekdayLabel,
    monthlyThemeBlock = monthlyThemeBlock,
    annualBibleReading = annualBibleReading,
    devotionalReading = devotionalReading,
    meditationAndPrayerGuide = meditationAndPrayerGuide
)

fun DevotionalEntity.toDomain() = Devotional(
    id = id,
    dayOfYear = dayOfYear,
    date = LocalDate.parse(dateIso),
    weekdayLabel = weekdayLabel,
    monthlyThemeBlock = monthlyThemeBlock,
    annualBibleReading = annualBibleReading,
    devotionalReading = devotionalReading,
    meditationAndPrayerGuide = meditationAndPrayerGuide
)

fun DevotionalProgressEntity.toDomain() = DevotionalProgress(
    devotionalId = devotionalId,
    completed = completed,
    personalRecord = personalRecord,
    answeredPrayer = answeredPrayer,
    updatedAtEpochMillis = updatedAtEpochMillis
)

fun DevotionalProgress.toEntity() = DevotionalProgressEntity(
    devotionalId = devotionalId,
    completed = completed,
    personalRecord = personalRecord,
    answeredPrayer = answeredPrayer,
    updatedAtEpochMillis = updatedAtEpochMillis
)

fun TheologicalBook.toEntity() = TheologicalBookEntity(
    id = id,
    discipline = discipline,
    readingOrder = readingOrder,
    title = title,
    authors = authors,
    ownershipLocation = ownershipLocation,
    planUsage = planUsage,
    studyLevel = studyLevel,
    curriculumRole = curriculumRole,
    publisher = publisher,
    confirmationSource = confirmationSource
)

fun TheologicalBookEntity.toDomain() = TheologicalBook(
    id = id,
    discipline = discipline,
    readingOrder = readingOrder,
    title = title,
    authors = authors,
    ownershipLocation = ownershipLocation,
    planUsage = planUsage,
    studyLevel = studyLevel,
    curriculumRole = curriculumRole,
    publisher = publisher,
    confirmationSource = confirmationSource
)

fun BookIndexUnit.toEntity() = BookIndexUnitEntity(
    id = id,
    discipline = discipline,
    bookAndAuthor = bookAndAuthor,
    unit = unit,
    contentTitle = contentTitle,
    initialPage = initialPage,
    rawStatus = rawStatus,
    verificationCategory = verificationCategory.name,
    editionObservation = editionObservation,
    publicSource = publicSource
)

fun BookIndexUnitEntity.toDomain() = BookIndexUnit(
    id = id,
    discipline = discipline,
    bookAndAuthor = bookAndAuthor,
    unit = unit,
    contentTitle = contentTitle,
    initialPage = initialPage,
    rawStatus = rawStatus,
    verificationCategory = IndexVerificationCategory.valueOf(verificationCategory),
    editionObservation = editionObservation,
    publicSource = publicSource
)

fun BookAcquisition.toEntity() = BookAcquisitionEntity(
    id = id,
    priority = priority,
    title = title,
    authors = authors,
    publisher = publisher,
    minObservedPriceBrl = minObservedPriceBrl,
    maxCatalogPriceBrl = maxCatalogPriceBrl,
    observedRangeText = observedRangeText,
    whenToUse = whenToUse,
    academicPurpose = academicPurpose,
    consultedRetailers = consultedRetailers,
    historicalVerificationNote = historicalVerificationNote
)

fun BookAcquisitionEntity.toDomain() = BookAcquisition(
    id = id,
    priority = priority,
    title = title,
    authors = authors,
    publisher = publisher,
    minObservedPriceBrl = minObservedPriceBrl,
    maxCatalogPriceBrl = maxCatalogPriceBrl,
    observedRangeText = observedRangeText,
    whenToUse = whenToUse,
    academicPurpose = academicPurpose,
    consultedRetailers = consultedRetailers,
    historicalVerificationNote = historicalVerificationNote
)

fun Assignment.toEntity() = AssignmentEntity(
    id = id,
    sequenceNumber = sequenceNumber,
    dateIso = date.toString(),
    discipline = discipline,
    description = description,
    criteria = criteria,
    associatedModel = associatedModel
)

fun AssignmentEntity.toDomain() = Assignment(
    id = id,
    sequenceNumber = sequenceNumber,
    date = LocalDate.parse(dateIso),
    discipline = discipline,
    description = description,
    criteria = criteria,
    associatedModel = associatedModel
)

fun AssignmentProgressEntity.toDomain() = AssignmentProgress(
    assignmentId = assignmentId,
    status = AssignmentStatus.fromCode(statusCode),
    grade = grade,
    observations = observations,
    updatedAtEpochMillis = updatedAtEpochMillis
)

fun AssignmentProgress.toEntity() = AssignmentProgressEntity(
    assignmentId = assignmentId,
    statusCode = status.code,
    grade = grade,
    observations = observations,
    updatedAtEpochMillis = updatedAtEpochMillis
)

fun WeeklyGridEntry.toEntity() = WeeklyGridEntity(
    id = id,
    dayOfWeek = dayOfWeek,
    schedule = schedule,
    discipline = discipline,
    period = period,
    annualLessonsCount = annualLessonsCount,
    annualHours = annualHours
)

fun WeeklyGridEntity.toDomain() = WeeklyGridEntry(
    id = id,
    dayOfWeek = dayOfWeek,
    schedule = schedule,
    discipline = discipline,
    period = period,
    annualLessonsCount = annualLessonsCount,
    annualHours = annualHours
)

fun MethodSourceEntry.toEntity() = MethodSourceEntity(
    id = id,
    block = block,
    principleOrSequence = principleOrSequence,
    applicationInPlan = applicationInPlan,
    sourceUrl = sourceUrl
)

fun MethodSourceEntity.toDomain() = MethodSourceEntry(
    id = id,
    block = block,
    principleOrSequence = principleOrSequence,
    applicationInPlan = applicationInPlan,
    sourceUrl = sourceUrl
)

fun AcademicModelSection.toEntity() = AcademicModelSectionEntity(
    id = id,
    title = title,
    itemsJson = mapperJson.encodeToString(
        items.map { SerializedModelItem(it.label, it.description, it.weight) }
    )
)

fun AcademicModelSectionEntity.toDomain(): AcademicModelSection {
    val decoded = runCatching {
        mapperJson.decodeFromString<List<SerializedModelItem>>(itemsJson)
    }.getOrDefault(emptyList())
    return AcademicModelSection(
        id = id,
        title = title,
        items = decoded.map { AcademicModelItem(it.label, it.description, it.weight) }
    )
}

fun ReadmeEntry.toEntity() = ReadmeEntity(id = id, topic = topic, content = content)

fun ReadmeEntity.toDomain() = ReadmeEntry(id = id, topic = topic, content = content)

fun PersonalNoteEntity.toDomain() = PersonalNote(
    id = id,
    title = title,
    content = content,
    entityType = NoteEntityType.fromCode(entityType),
    entityId = entityId,
    entityLabel = entityLabel,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    discipline = discipline,
    tags = runCatching { mapperJson.decodeFromString<List<String>>(tagsJson) }.getOrDefault(emptyList()),
    scriptureReference = scriptureReference,
    bookReference = bookReference,
    isFavorite = isFavorite,
    isDeleted = isDeleted
)

fun PersonalNote.toEntity() = PersonalNoteEntity(
    id = id,
    title = title,
    content = content,
    entityType = entityType.code,
    entityId = entityId,
    entityLabel = entityLabel,
    createdAtEpochMillis = createdAtEpochMillis,
    updatedAtEpochMillis = updatedAtEpochMillis,
    discipline = discipline,
    tagsJson = mapperJson.encodeToString(tags),
    scriptureReference = scriptureReference,
    bookReference = bookReference,
    isFavorite = isFavorite,
    isDeleted = isDeleted
)

fun br.com.planoteologico2027.core.database.entity.StudySessionEntity.toDomain() =
    br.com.planoteologico2027.core.model.StudySessionRecord(
        id = id,
        discipline = discipline,
        lessonId = lessonId,
        lessonTitle = lessonTitle,
        startedAtEpochMillis = startedAtEpochMillis,
        durationSeconds = durationSeconds,
        pomodoroWorkMinutes = pomodoroWorkMinutes,
        pomodoroBreakMinutes = pomodoroBreakMinutes,
        completedPomodoros = completedPomodoros
    )

fun br.com.planoteologico2027.core.model.StudySessionRecord.toEntity() =
    br.com.planoteologico2027.core.database.entity.StudySessionEntity(
        id = id,
        discipline = discipline,
        lessonId = lessonId,
        lessonTitle = lessonTitle,
        startedAtEpochMillis = startedAtEpochMillis,
        durationSeconds = durationSeconds,
        pomodoroWorkMinutes = pomodoroWorkMinutes,
        pomodoroBreakMinutes = pomodoroBreakMinutes,
        completedPomodoros = completedPomodoros
    )

fun br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity.toDomain() =
    br.com.planoteologico2027.core.model.PersonalRescheduleItem(
        id = id,
        lessonId = lessonId,
        officialDate = LocalDate.parse(officialDateIso),
        personalTargetDate = LocalDate.parse(personalTargetDateIso),
        reason = reason,
        isRecoveryPlan = isRecoveryPlan,
        updatedAtEpochMillis = updatedAtEpochMillis
    )

fun br.com.planoteologico2027.core.model.PersonalRescheduleItem.toEntity() =
    br.com.planoteologico2027.core.database.entity.PersonalRescheduleEntity(
        id = id,
        lessonId = lessonId,
        officialDateIso = officialDate.toString(),
        personalTargetDateIso = personalTargetDate.toString(),
        reason = reason,
        isRecoveryPlan = isRecoveryPlan,
        updatedAtEpochMillis = updatedAtEpochMillis
    )

fun br.com.planoteologico2027.core.database.entity.FlashcardEntity.toDomain() =
    br.com.planoteologico2027.core.model.Flashcard(
        id = id,
        discipline = discipline,
        front = front,
        back = back,
        sourceNoteId = sourceNoteId,
        easeFactor = easeFactor,
        intervalDays = intervalDays,
        repetitions = repetitions,
        nextReviewDate = LocalDate.parse(nextReviewDateIso),
        lastDifficulty = lastDifficulty?.let { raw ->
            br.com.planoteologico2027.core.model.FlashcardDifficulty.entries.firstOrNull { it.name == raw }
        },
        totalReviews = totalReviews,
        correctReviews = correctReviews,
        createdAtEpochMillis = createdAtEpochMillis,
        updatedAtEpochMillis = updatedAtEpochMillis
    )

fun br.com.planoteologico2027.core.model.Flashcard.toEntity() =
    br.com.planoteologico2027.core.database.entity.FlashcardEntity(
        id = id,
        discipline = discipline,
        front = front,
        back = back,
        sourceNoteId = sourceNoteId,
        easeFactor = easeFactor,
        intervalDays = intervalDays,
        repetitions = repetitions,
        nextReviewDateIso = nextReviewDate.toString(),
        lastDifficulty = lastDifficulty?.name,
        totalReviews = totalReviews,
        correctReviews = correctReviews,
        createdAtEpochMillis = createdAtEpochMillis,
        updatedAtEpochMillis = updatedAtEpochMillis
    )

fun br.com.planoteologico2027.core.database.entity.QuizQuestionEntity.toDomain() =
    br.com.planoteologico2027.core.model.QuizQuestion(
        id = id,
        discipline = discipline,
        origin = br.com.planoteologico2027.core.model.QuizOrigin.entries.firstOrNull { it.name == origin }
            ?: br.com.planoteologico2027.core.model.QuizOrigin.PERSONAL,
        type = br.com.planoteologico2027.core.model.QuizQuestionType.entries.firstOrNull { it.name == type }
            ?: br.com.planoteologico2027.core.model.QuizQuestionType.MULTIPLE_CHOICE,
        prompt = prompt,
        options = runCatching { mapperJson.decodeFromString<List<String>>(optionsJson) }.getOrDefault(emptyList()),
        correctOptionIndex = correctOptionIndex,
        correctBoolean = correctBoolean,
        referenceAnswer = referenceAnswer,
        createdAtEpochMillis = createdAtEpochMillis
    )

fun br.com.planoteologico2027.core.model.QuizQuestion.toEntity() =
    br.com.planoteologico2027.core.database.entity.QuizQuestionEntity(
        id = id,
        discipline = discipline,
        origin = origin.name,
        type = type.name,
        prompt = prompt,
        optionsJson = mapperJson.encodeToString(options),
        correctOptionIndex = correctOptionIndex,
        correctBoolean = correctBoolean,
        referenceAnswer = referenceAnswer,
        createdAtEpochMillis = createdAtEpochMillis
    )

fun br.com.planoteologico2027.core.database.entity.QuizAttemptEntity.toDomain() =
    br.com.planoteologico2027.core.model.QuizAttempt(
        id = id,
        discipline = discipline,
        origin = br.com.planoteologico2027.core.model.QuizOrigin.entries.firstOrNull { it.name == origin }
            ?: br.com.planoteologico2027.core.model.QuizOrigin.PERSONAL,
        totalQuestions = totalQuestions,
        correctCount = correctCount,
        scorePercent = scorePercent,
        attemptedAtEpochMillis = attemptedAtEpochMillis,
        reviewSummary = reviewSummary
    )

fun br.com.planoteologico2027.core.model.QuizAttempt.toEntity() =
    br.com.planoteologico2027.core.database.entity.QuizAttemptEntity(
        id = id,
        discipline = discipline,
        origin = origin.name,
        totalQuestions = totalQuestions,
        correctCount = correctCount,
        scorePercent = scorePercent,
        attemptedAtEpochMillis = attemptedAtEpochMillis,
        reviewSummary = reviewSummary
    )

fun br.com.planoteologico2027.core.database.entity.ReadingHighlightEntity.toDomain() =
    br.com.planoteologico2027.core.model.ReadingHighlight(
        id = id,
        entityType = NoteEntityType.fromCode(entityType),
        entityId = entityId,
        excerpt = excerpt,
        color = br.com.planoteologico2027.core.model.HighlightColor.entries.firstOrNull { it.name == color }
            ?: br.com.planoteologico2027.core.model.HighlightColor.GOLD,
        isBookmark = isBookmark,
        note = note,
        createdAtEpochMillis = createdAtEpochMillis
    )

fun br.com.planoteologico2027.core.model.ReadingHighlight.toEntity() =
    br.com.planoteologico2027.core.database.entity.ReadingHighlightEntity(
        id = id,
        entityType = entityType.code,
        entityId = entityId,
        excerpt = excerpt,
        color = color.name,
        isBookmark = isBookmark,
        note = note,
        createdAtEpochMillis = createdAtEpochMillis
    )

fun br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity.toDomain() =
    br.com.planoteologico2027.core.model.DevotionalJournalEntry(
        id = id,
        devotionalId = devotionalId,
        date = LocalDate.parse(dateIso),
        reflection = reflection,
        prayerRequest = prayerRequest,
        answeredPrayer = answeredPrayer,
        isFavorite = isFavorite,
        updatedAtEpochMillis = updatedAtEpochMillis
    )

fun br.com.planoteologico2027.core.model.DevotionalJournalEntry.toEntity() =
    br.com.planoteologico2027.core.database.entity.DevotionalJournalEntity(
        id = id,
        devotionalId = devotionalId,
        dateIso = date.toString(),
        reflection = reflection,
        prayerRequest = prayerRequest,
        answeredPrayer = answeredPrayer,
        isFavorite = isFavorite,
        updatedAtEpochMillis = updatedAtEpochMillis
    )
