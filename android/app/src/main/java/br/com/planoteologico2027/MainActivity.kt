package br.com.planoteologico2027

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoStories
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material3.Scaffold
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.material3.windowsizeclass.calculateWindowSizeClass
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import br.com.planoteologico2027.core.database.preferences.UserPreferencesDataStore
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.designsystem.PlanoMotion
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTeologicoTheme
import br.com.planoteologico2027.core.model.UserPreferences
import br.com.planoteologico2027.core.navigation.PlanoRoutes
import br.com.planoteologico2027.core.ui.TheologyErrorState
import br.com.planoteologico2027.core.ui.TheologyNavItem
import br.com.planoteologico2027.core.ui.TheologyNavigationBar
import br.com.planoteologico2027.core.ui.TheologyNavigationRail
import br.com.planoteologico2027.core.ui.TheologySkeleton
import br.com.planoteologico2027.export.PdfReportExporter
import br.com.planoteologico2027.feature.assignments.AcademicModelsRoute
import br.com.planoteologico2027.feature.assignments.AssignmentsRoute
import br.com.planoteologico2027.feature.calendar.CalendarRoute
import br.com.planoteologico2027.feature.devotional.DevotionalRoute
import br.com.planoteologico2027.feature.home.HomeRoute
import br.com.planoteologico2027.feature.lessons.FlashcardsRoute
import br.com.planoteologico2027.feature.lessons.LessonDetailRoute
import br.com.planoteologico2027.feature.lessons.LessonsListRoute
import br.com.planoteologico2027.feature.lessons.QuizzesRoute
import br.com.planoteologico2027.feature.lessons.StudyModeRoute
import br.com.planoteologico2027.feature.library.LibraryRoute
import br.com.planoteologico2027.feature.notes.NotesRoute
import br.com.planoteologico2027.feature.progress.ProgressReportRoute
import br.com.planoteologico2027.feature.settings.MethodAndSourcesRoute
import br.com.planoteologico2027.feature.settings.OnboardingRoute
import br.com.planoteologico2027.feature.settings.ProfileSettingsRoute
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.flow.first
import javax.inject.Inject

private data class TopLevelDestination(
    val route: Any,
    val label: String,
    val icon: ImageVector
)

private val TopLevelDestinations = listOf(
    TopLevelDestination(PlanoRoutes.Home, "Início", Icons.Outlined.Home),
    TopLevelDestination(PlanoRoutes.Studies, "Estudos", Icons.Outlined.MenuBook),
    TopLevelDestination(PlanoRoutes.Devotional, "Devocional", Icons.Outlined.AutoStories),
    TopLevelDestination(PlanoRoutes.Library, "Biblioteca", Icons.Outlined.LocalLibrary),
    TopLevelDestination(PlanoRoutes.Profile, "Perfil", Icons.Outlined.PersonOutline)
)

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject
    lateinit var repository: PlanoRepository

    @Inject
    lateinit var preferencesDataStore: UserPreferencesDataStore

    @OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val prefs by preferencesDataStore.preferences.collectAsStateWithLifecycle(
                initialValue = UserPreferences()
            )
            val windowSizeClass = calculateWindowSizeClass(this)
            val useNavigationRail = windowSizeClass.widthSizeClass != WindowWidthSizeClass.Compact
            val isExpandedScreen = windowSizeClass.widthSizeClass == WindowWidthSizeClass.Expanded

            var bootstrapReady by remember { mutableStateOf(false) }
            var initialRoute by remember { mutableStateOf<Any>(PlanoRoutes.Home) }
            var bootstrapError by remember { mutableStateOf<String?>(null) }

            LaunchedEffect(Unit) {
                val persistedPrefs = runCatching { preferencesDataStore.preferences.first() }
                    .getOrDefault(UserPreferences())
                initialRoute = if (persistedPrefs.onboardingProfile.onboardingCompleted) {
                    PlanoRoutes.Home
                } else {
                    PlanoRoutes.Onboarding
                }
                repository.ensureCurriculumImported()
                    .onSuccess { bootstrapReady = true }
                    .onFailure { err -> bootstrapError = err.message ?: "Erro ao importar currículo." }
            }

            PlanoTeologicoTheme(
                themeMode = prefs.themeMode,
                readingFontScale = prefs.readingFontScale,
                lineHeightMultiplier = prefs.readingPreferences.lineHeightMultiplier,
                hapticsEnabled = prefs.readingPreferences.hapticsEnabled
            ) {
                when {
                    bootstrapError != null -> {
                        Box(modifier = Modifier.fillMaxSize().padding(PlanoSpacing.md)) {
                            TheologyErrorState(message = bootstrapError!!)
                        }
                    }
                    !bootstrapReady -> {
                        Box(modifier = Modifier.fillMaxSize().padding(PlanoSpacing.md)) {
                            TheologySkeleton(itemCount = 5)
                        }
                    }
                    else -> {
                        PlanoAppShell(
                            startDestination = initialRoute,
                            useNavigationRail = useNavigationRail,
                            isExpandedScreen = isExpandedScreen
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PlanoAppShell(
    startDestination: Any,
    useNavigationRail: Boolean,
    isExpandedScreen: Boolean
) {
    val navController = rememberNavController()
    val context = LocalContext.current
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination

    val isTopLevel = TopLevelDestinations.any { dest ->
        currentDestination?.hasRoute(dest.route::class) == true
    }

    fun navigateTopLevel(route: Any) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    val navItems = TopLevelDestinations.map { dest ->
        TheologyNavItem(
            id = dest.label,
            label = dest.label,
            icon = dest.icon,
            selected = currentDestination?.hasRoute(dest.route::class) == true,
            onClick = { navigateTopLevel(dest.route) }
        )
    }

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        bottomBar = {
            if (isTopLevel && !useNavigationRail) {
                TheologyNavigationBar(items = navItems)
            }
        }
    ) { innerPadding ->
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (isTopLevel && useNavigationRail) {
                TheologyNavigationRail(items = navItems)
            }

            NavHost(
                navController = navController,
                startDestination = startDestination,
                modifier = Modifier.weight(1f),
                enterTransition = { fadeIn(animationSpec = tween(PlanoMotion.durationStandardMs)) },
                exitTransition = { fadeOut(animationSpec = tween(PlanoMotion.durationFastMs)) },
                popEnterTransition = { fadeIn(animationSpec = tween(PlanoMotion.durationStandardMs)) },
                popExitTransition = { fadeOut(animationSpec = tween(PlanoMotion.durationFastMs)) }
            ) {
                composable<PlanoRoutes.Onboarding> {
                    OnboardingRoute(
                        onFinished = {
                            navController.navigate(PlanoRoutes.Home) {
                                popUpTo(PlanoRoutes.Onboarding) { inclusive = true }
                                launchSingleTop = true
                            }
                        }
                    )
                }

                composable<PlanoRoutes.Home> {
                    HomeRoute(
                        onOpenLesson = { lessonId -> navController.navigate(PlanoRoutes.LessonDetail(lessonId)) },
                        onOpenDevotional = { devId -> navController.navigate(PlanoRoutes.DevotionalReader(devId)) },
                        onOpenCalendar = { navController.navigate(PlanoRoutes.Calendar) },
                        onOpenNotes = { navController.navigate(PlanoRoutes.Notes()) },
                        onOpenAssignments = { navController.navigate(PlanoRoutes.Assignments) },
                        onOpenProgressReport = { navController.navigate(PlanoRoutes.ProgressReport) },
                        onOpenStudyMode = { navController.navigate(PlanoRoutes.StudyMode) },
                        onOpenFlashcards = { navController.navigate(PlanoRoutes.Flashcards) },
                        onOpenQuizzes = { navController.navigate(PlanoRoutes.Quizzes) },
                        onOpenLibrary = { navigateTopLevel(PlanoRoutes.Library) }
                    )
                }

                composable<PlanoRoutes.Studies> {
                    LessonsListRoute(
                        onOpenLessonDetail = { lessonId -> navController.navigate(PlanoRoutes.LessonDetail(lessonId)) },
                        isExpandedScreen = isExpandedScreen
                    )
                }

                composable<PlanoRoutes.Devotional> {
                    DevotionalRoute(initialDevotionalId = null)
                }

                composable<PlanoRoutes.DevotionalReader> { entry ->
                    val args = entry.toRoute<PlanoRoutes.DevotionalReader>()
                    DevotionalRoute(initialDevotionalId = args.devotionalId)
                }

                composable<PlanoRoutes.Library> {
                    LibraryRoute()
                }

                composable<PlanoRoutes.Profile> {
                    ProfileSettingsRoute(
                        appVersionName = BuildConfig.VERSION_NAME,
                        onOpenCalendar = { navController.navigate(PlanoRoutes.Calendar) },
                        onOpenAssignments = { navController.navigate(PlanoRoutes.Assignments) },
                        onOpenNotes = { navController.navigate(PlanoRoutes.Notes()) },
                        onOpenProgressReport = { navController.navigate(PlanoRoutes.ProgressReport) },
                        onOpenMethodSources = { navController.navigate(PlanoRoutes.MethodAndSources) },
                        onOpenModels = { navController.navigate(PlanoRoutes.AcademicModels) },
                        onOpenOnboarding = { navController.navigate(PlanoRoutes.Onboarding) },
                        onOpenStudyMode = { navController.navigate(PlanoRoutes.StudyMode) },
                        onOpenFlashcards = { navController.navigate(PlanoRoutes.Flashcards) },
                        onOpenQuizzes = { navController.navigate(PlanoRoutes.Quizzes) },
                        onWritePdfReport = { uri, lines ->
                            PdfReportExporter.writeToUri(context.contentResolver, uri, lines)
                        }
                    )
                }

                composable<PlanoRoutes.LessonDetail> {
                    LessonDetailRoute(
                        onBack = { navController.navigateUp() },
                        onOpenLinkedNotes = { lessonId, label ->
                            navController.navigate(
                                PlanoRoutes.Notes(
                                    entityType = "lesson",
                                    entityId = lessonId,
                                    entityLabel = label
                                )
                            )
                        }
                    )
                }

                composable<PlanoRoutes.Calendar> {
                    CalendarRoute(
                        onBack = { navController.navigateUp() },
                        onOpenLesson = { lessonId -> navController.navigate(PlanoRoutes.LessonDetail(lessonId)) },
                        onOpenDevotional = { devId -> navController.navigate(PlanoRoutes.DevotionalReader(devId)) },
                        onOpenAssignments = { navController.navigate(PlanoRoutes.Assignments) }
                    )
                }

                composable<PlanoRoutes.Assignments> {
                    AssignmentsRoute(
                        onBack = { navController.navigateUp() },
                        onOpenModels = { navController.navigate(PlanoRoutes.AcademicModels) }
                    )
                }

                composable<PlanoRoutes.AcademicModels> {
                    AcademicModelsRoute(onBack = { navController.navigateUp() })
                }

                composable<PlanoRoutes.Notes> { entry ->
                    val args = entry.toRoute<PlanoRoutes.Notes>()
                    NotesRoute(
                        onBack = { navController.navigateUp() },
                        linkedEntityType = args.entityType,
                        linkedEntityId = args.entityId,
                        linkedEntityLabel = args.entityLabel
                    )
                }

                composable<PlanoRoutes.ProgressReport> {
                    ProgressReportRoute(onBack = { navController.navigateUp() })
                }

                composable<PlanoRoutes.MethodAndSources> {
                    MethodAndSourcesRoute(onBack = { navController.navigateUp() })
                }

                composable<PlanoRoutes.StudyMode> {
                    StudyModeRoute(onBack = { navController.navigateUp() })
                }

                composable<PlanoRoutes.Flashcards> {
                    FlashcardsRoute(onBack = { navController.navigateUp() })
                }

                composable<PlanoRoutes.Quizzes> {
                    QuizzesRoute(onBack = { navController.navigateUp() })
                }
            }
        }
    }
}
