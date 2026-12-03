package br.com.planoteologico2027.preview

import android.content.res.Configuration
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import br.com.planoteologico2027.core.designsystem.PlanoTeologicoTheme
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.feature.calendar.CalendarScreen
import br.com.planoteologico2027.feature.devotional.DevotionalScreen
import br.com.planoteologico2027.feature.home.HomeScreen
import br.com.planoteologico2027.feature.lessons.FlashcardsScreen
import br.com.planoteologico2027.feature.lessons.LessonDetailScreen
import br.com.planoteologico2027.feature.lessons.LessonsListScreen
import br.com.planoteologico2027.feature.lessons.QuizzesScreen
import br.com.planoteologico2027.feature.lessons.StudyModeScreen
import br.com.planoteologico2027.feature.library.LibraryScreen
import br.com.planoteologico2027.feature.notes.NotesScreen
import br.com.planoteologico2027.feature.progress.ProgressReportScreen
import br.com.planoteologico2027.feature.settings.OnboardingScreen
import br.com.planoteologico2027.feature.settings.ProfileSettingsScreen

private const val PHONE_DEVICE = "spec:width=411dp,height=891dp,dpi=420"
private const val TABLET_DEVICE = "spec:width=1280dp,height=800dp,dpi=240"

@Composable
private fun PreviewContainer(
    themeMode: ThemeMode = ThemeMode.LIGHT,
    readingThemeOverride: ReadingTheme? = null,
    readingFontScale: Float = 1.0f,
    content: @Composable () -> Unit
) {
    PlanoTeologicoTheme(
        themeMode = themeMode,
        readingThemeOverride = readingThemeOverride,
        readingFontScale = readingFontScale
    ) {
        Surface {
            content()
        }
    }
}

// 1. Dashboard (Light, Dark, Fonte grande, Tablet)
@Preview(name = "01 Dashboard - Light Phone", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewDashboardLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        HomeScreen(
            state = UiState.Success(PreviewSampleData.homeData),
            onOpenLesson = {},
            onOpenDevotional = {},
            onOpenCalendar = {},
            onOpenNotes = {},
            onOpenAssignments = {},
            onOpenProgressReport = {}
        )
    }
}

@Preview(name = "01 Dashboard - Dark Phone", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewDashboardDark() {
    PreviewContainer(ThemeMode.DARK) {
        HomeScreen(
            state = UiState.Success(PreviewSampleData.homeData),
            onOpenLesson = {},
            onOpenDevotional = {},
            onOpenCalendar = {},
            onOpenNotes = {},
            onOpenAssignments = {},
            onOpenProgressReport = {}
        )
    }
}

@Preview(name = "01 Dashboard - Large Font", showBackground = true, device = PHONE_DEVICE, fontScale = 1.3f)
@Composable
private fun PreviewDashboardLargeFont() {
    PreviewContainer(ThemeMode.LIGHT, readingFontScale = 1.3f) {
        HomeScreen(
            state = UiState.Success(PreviewSampleData.homeData),
            onOpenLesson = {},
            onOpenDevotional = {},
            onOpenCalendar = {},
            onOpenNotes = {},
            onOpenAssignments = {},
            onOpenProgressReport = {}
        )
    }
}

@Preview(name = "01 Dashboard - Tablet", showBackground = true, device = TABLET_DEVICE)
@Composable
private fun PreviewDashboardTablet() {
    PreviewContainer(ThemeMode.LIGHT) {
        HomeScreen(
            state = UiState.Success(PreviewSampleData.homeData),
            onOpenLesson = {},
            onOpenDevotional = {},
            onOpenCalendar = {},
            onOpenNotes = {},
            onOpenAssignments = {},
            onOpenProgressReport = {}
        )
    }
}

// 2. Onboarding (Light, Dark)
@Preview(name = "02 Onboarding - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewOnboardingLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        OnboardingScreen(
            initialPrefs = PreviewSampleData.samplePreferences,
            onComplete = { _, _, _, _, _ -> },
            initialStep = 0
        )
    }
}

@Preview(name = "02 Onboarding - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewOnboardingDark() {
    PreviewContainer(ThemeMode.DARK) {
        OnboardingScreen(
            initialPrefs = PreviewSampleData.samplePreferences,
            onComplete = { _, _, _, _, _ -> },
            initialStep = 2
        )
    }
}

// 3. Aulas (Light, Dark, Tablet)
@Preview(name = "03 Aulas - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewLessonsLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        LessonsListScreen(
            state = UiState.Success(PreviewSampleData.lessonsListData),
            onQueryChange = {},
            onSelectDiscipline = {},
            onSelectTrimester = {},
            onSelectMonth = {},
            onSelectStatus = {},
            onSelectType = {},
            onClearFilters = {},
            onOpenLessonDetail = {}
        )
    }
}

@Preview(name = "03 Aulas - Dark Tablet", showBackground = true, device = TABLET_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewLessonsDarkTablet() {
    PreviewContainer(ThemeMode.DARK) {
        LessonsListScreen(
            state = UiState.Success(PreviewSampleData.lessonsListData),
            onQueryChange = {},
            onSelectDiscipline = {},
            onSelectTrimester = {},
            onSelectMonth = {},
            onSelectStatus = {},
            onSelectType = {},
            onClearFilters = {},
            onOpenLessonDetail = {}
        )
    }
}

// 4. Detalhes da aula (Light, Dark, Fonte grande)
@Preview(name = "04 Detalhes da Aula - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewLessonDetailLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        LessonDetailScreen(
            state = UiState.Success(PreviewSampleData.sampleLesson1),
            timerState = PreviewSampleData.lessonTimerState,
            onBack = {},
            onOpenLinkedNotes = { _, _ -> },
            onUpdateStatus = { _, _ -> },
            onUpdateReadingStatus = { _, _ -> },
            onToggleTimer = {},
            onCommitTimerSession = {},
            onResetTimer = {},
            onSavePersonalNotes = { _, _ -> }
        )
    }
}

@Preview(name = "04 Detalhes da Aula - Dark Large Font", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES, fontScale = 1.3f)
@Composable
private fun PreviewLessonDetailDarkLargeFont() {
    PreviewContainer(ThemeMode.DARK, readingFontScale = 1.3f) {
        LessonDetailScreen(
            state = UiState.Success(PreviewSampleData.sampleLesson1),
            timerState = PreviewSampleData.lessonTimerState,
            onBack = {},
            onOpenLinkedNotes = { _, _ -> },
            onUpdateStatus = { _, _ -> },
            onUpdateReadingStatus = { _, _ -> },
            onToggleTimer = {},
            onCommitTimerSession = {},
            onResetTimer = {},
            onSavePersonalNotes = { _, _ -> }
        )
    }
}

// 5. Devocional (Light, Dark, Sepia, Fonte grande)
@Preview(name = "05 Devocional - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewDevotionalLight() {
    DevotionalScreen(
        state = UiState.Success(PreviewSampleData.devotionalData(ReadingTheme.LIGHT, 1.0f)),
        onStepDay = {},
        onToggleImmersiveMode = {},
        onUpdateReadingTheme = {},
        onUpdateFontScale = {},
        onUpdateLineHeight = {},
        onToggleCompleted = {},
        onDeleteHighlight = {},
        onScheduleAutoSaveRecords = { _, _, _ -> },
        onUpdateDiaryQuery = {},
        onToggleDiaryFavoritesOnly = {},
        onToggleDiaryFavorite = {},
        onDeleteDiaryEntry = {},
        onAddHighlight = { _, _, _, _, _ -> },
        onSaveDiaryEntry = { _, _, _, _, _, _, _ -> }
    )
}

@Preview(name = "05 Devocional - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewDevotionalDark() {
    DevotionalScreen(
        state = UiState.Success(PreviewSampleData.devotionalData(ReadingTheme.DARK, 1.0f)),
        onStepDay = {},
        onToggleImmersiveMode = {},
        onUpdateReadingTheme = {},
        onUpdateFontScale = {},
        onUpdateLineHeight = {},
        onToggleCompleted = {},
        onDeleteHighlight = {},
        onScheduleAutoSaveRecords = { _, _, _ -> },
        onUpdateDiaryQuery = {},
        onToggleDiaryFavoritesOnly = {},
        onToggleDiaryFavorite = {},
        onDeleteDiaryEntry = {},
        onAddHighlight = { _, _, _, _, _ -> },
        onSaveDiaryEntry = { _, _, _, _, _, _, _ -> }
    )
}

@Preview(name = "05 Devocional - Sepia Imersivo", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewDevotionalSepia() {
    DevotionalScreen(
        state = UiState.Success(PreviewSampleData.devotionalData(ReadingTheme.SEPIA, 1.15f)),
        onStepDay = {},
        onToggleImmersiveMode = {},
        onUpdateReadingTheme = {},
        onUpdateFontScale = {},
        onUpdateLineHeight = {},
        onToggleCompleted = {},
        onDeleteHighlight = {},
        onScheduleAutoSaveRecords = { _, _, _ -> },
        onUpdateDiaryQuery = {},
        onToggleDiaryFavoritesOnly = {},
        onToggleDiaryFavorite = {},
        onDeleteDiaryEntry = {},
        onAddHighlight = { _, _, _, _, _ -> },
        onSaveDiaryEntry = { _, _, _, _, _, _, _ -> }
    )
}

@Preview(name = "05 Devocional - Sepia Large Font", showBackground = true, device = PHONE_DEVICE, fontScale = 1.3f)
@Composable
private fun PreviewDevotionalSepiaLargeFont() {
    DevotionalScreen(
        state = UiState.Success(PreviewSampleData.devotionalData(ReadingTheme.SEPIA, 1.3f)),
        onStepDay = {},
        onToggleImmersiveMode = {},
        onUpdateReadingTheme = {},
        onUpdateFontScale = {},
        onUpdateLineHeight = {},
        onToggleCompleted = {},
        onDeleteHighlight = {},
        onScheduleAutoSaveRecords = { _, _, _ -> },
        onUpdateDiaryQuery = {},
        onToggleDiaryFavoritesOnly = {},
        onToggleDiaryFavorite = {},
        onDeleteDiaryEntry = {},
        onAddHighlight = { _, _, _, _, _ -> },
        onSaveDiaryEntry = { _, _, _, _, _, _, _ -> }
    )
}

// 6. Calendário (Light, Dark, Tablet)
@Preview(name = "06 Calendario - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewCalendarLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        CalendarScreen(
            state = UiState.Success(PreviewSampleData.calendarData),
            onBack = {},
            onOpenLesson = {},
            onOpenDevotional = {},
            onOpenAssignments = {},
            onSelectDate = {},
            onStepMonth = {},
            onGenerateRecoveryPlan = {},
            onClearReschedule = {},
            onRescheduleLessonPersonal = { _, _ -> }
        )
    }
}

@Preview(name = "06 Calendario - Dark Tablet", showBackground = true, device = TABLET_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewCalendarDarkTablet() {
    PreviewContainer(ThemeMode.DARK) {
        CalendarScreen(
            state = UiState.Success(PreviewSampleData.calendarData),
            onBack = {},
            onOpenLesson = {},
            onOpenDevotional = {},
            onOpenAssignments = {},
            onSelectDate = {},
            onStepMonth = {},
            onGenerateRecoveryPlan = {},
            onClearReschedule = {},
            onRescheduleLessonPersonal = { _, _ -> }
        )
    }
}

// 7. Biblioteca (Light, Dark)
@Preview(name = "07 Biblioteca - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewLibraryLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        LibraryScreen(
            state = UiState.Success(PreviewSampleData.libraryData),
            onSelectTab = {},
            onQueryChange = {},
            onSelectDiscipline = {}
        )
    }
}

@Preview(name = "07 Biblioteca - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewLibraryDark() {
    PreviewContainer(ThemeMode.DARK) {
        LibraryScreen(
            state = UiState.Success(PreviewSampleData.libraryData),
            onSelectTab = {},
            onQueryChange = {},
            onSelectDiscipline = {}
        )
    }
}

// 8. Caderno teológico (Light, Dark, Fonte grande)
@Preview(name = "08 Caderno Teologico - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewNotesLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        NotesScreen(
            state = UiState.Success(PreviewSampleData.notesData),
            onBack = {},
            onQueryChange = {},
            onToggleFavoritesOnly = {},
            onSelectType = {},
            onSelectTag = {},
            onToggleFavorite = {},
            onConvertToFlashcard = {},
            onSaveNote = { _, _, _, _, _, _, _, _, _, _, _ -> },
            onDeleteNote = {}
        )
    }
}

@Preview(name = "08 Caderno Teologico - Dark Large Font", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES, fontScale = 1.3f)
@Composable
private fun PreviewNotesDarkLargeFont() {
    PreviewContainer(ThemeMode.DARK, readingFontScale = 1.3f) {
        NotesScreen(
            state = UiState.Success(PreviewSampleData.notesData),
            onBack = {},
            onQueryChange = {},
            onToggleFavoritesOnly = {},
            onSelectType = {},
            onSelectTag = {},
            onToggleFavorite = {},
            onConvertToFlashcard = {},
            onSaveNote = { _, _, _, _, _, _, _, _, _, _, _ -> },
            onDeleteNote = {}
        )
    }
}

// 9. Flashcards (Light, Dark)
@Preview(name = "09 Flashcards - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewFlashcardsLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        FlashcardsScreen(
            state = PreviewSampleData.flashcardsData,
            onBack = {},
            onSelectDiscipline = {},
            onCreateCard = { _, _, _ -> },
            onReviewCard = { _, _ -> },
            onDeleteCard = {}
        )
    }
}

@Preview(name = "09 Flashcards - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewFlashcardsDark() {
    PreviewContainer(ThemeMode.DARK) {
        FlashcardsScreen(
            state = PreviewSampleData.flashcardsData,
            onBack = {},
            onSelectDiscipline = {},
            onCreateCard = { _, _, _ -> },
            onReviewCard = { _, _ -> },
            onDeleteCard = {}
        )
    }
}

// 10. Simulados (Light, Dark)
@Preview(name = "10 Simulados - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewQuizzesLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        QuizzesScreen(
            state = PreviewSampleData.quizzesData,
            onBack = {},
            onSelectDiscipline = {},
            onCreateQuestion = { _, _, _, _, _, _, _ -> },
            onDeleteQuestion = {},
            onSubmitAttempt = { _, _, _, _ -> }
        )
    }
}

@Preview(name = "10 Simulados - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewQuizzesDark() {
    PreviewContainer(ThemeMode.DARK) {
        QuizzesScreen(
            state = PreviewSampleData.quizzesData,
            onBack = {},
            onSelectDiscipline = {},
            onCreateQuestion = { _, _, _, _, _, _, _ -> },
            onDeleteQuestion = {},
            onSubmitAttempt = { _, _, _, _ -> }
        )
    }
}

// 11. Pomodoro (Light, Dark)
@Preview(name = "11 Pomodoro - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewPomodoroLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        StudyModeScreen(
            state = PreviewSampleData.studyModeData,
            onBack = {},
            onToggleRunning = {},
            onResetTimer = {},
            onSaveSession = {},
            onUpdateWorkMinutes = {},
            onUpdateBreakMinutes = {},
            onSelectDiscipline = {}
        )
    }
}

@Preview(name = "11 Pomodoro - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewPomodoroDark() {
    PreviewContainer(ThemeMode.DARK) {
        StudyModeScreen(
            state = PreviewSampleData.studyModeData,
            onBack = {},
            onToggleRunning = {},
            onResetTimer = {},
            onSaveSession = {},
            onUpdateWorkMinutes = {},
            onUpdateBreakMinutes = {},
            onSelectDiscipline = {}
        )
    }
}

// 12. Analytics (Light, Dark, Tablet)
@Preview(name = "12 Analytics - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewAnalyticsLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        ProgressReportScreen(
            state = UiState.Success(PreviewSampleData.progressAnalyticsData),
            onBack = {}
        )
    }
}

@Preview(name = "12 Analytics - Dark Tablet", showBackground = true, device = TABLET_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewAnalyticsDarkTablet() {
    PreviewContainer(ThemeMode.DARK) {
        ProgressReportScreen(
            state = UiState.Success(PreviewSampleData.progressAnalyticsData),
            onBack = {}
        )
    }
}

// 13. Configurações (Light, Dark, Fonte grande)
@Preview(name = "13 Configuracoes - Light", showBackground = true, device = PHONE_DEVICE)
@Composable
private fun PreviewSettingsLight() {
    PreviewContainer(ThemeMode.LIGHT) {
        ProfileSettingsScreen(
            state = UiState.Success(PreviewSampleData.settingsData),
            appVersionName = "1.0.0"
        )
    }
}

@Preview(name = "13 Configuracoes - Dark", showBackground = true, device = PHONE_DEVICE, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PreviewSettingsDark() {
    PreviewContainer(ThemeMode.DARK) {
        ProfileSettingsScreen(
            state = UiState.Success(PreviewSampleData.settingsData),
            appVersionName = "1.0.0"
        )
    }
}

@Preview(name = "13 Configuracoes - Large Font", showBackground = true, device = PHONE_DEVICE, fontScale = 1.3f)
@Composable
private fun PreviewSettingsLargeFont() {
    PreviewContainer(ThemeMode.LIGHT, readingFontScale = 1.3f) {
        ProfileSettingsScreen(
            state = UiState.Success(PreviewSampleData.settingsData),
            appVersionName = "1.0.0"
        )
    }
}
