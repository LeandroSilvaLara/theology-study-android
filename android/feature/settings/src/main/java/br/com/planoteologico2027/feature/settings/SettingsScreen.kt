package br.com.planoteologico2027.feature.settings

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.outlined.Assessment
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.CloudSync
import androidx.compose.material.icons.outlined.DeleteForever
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.PictureAsPdf
import androidx.compose.material.icons.outlined.Quiz
import androidx.compose.material.icons.outlined.Style
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material.icons.outlined.Upload
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.CloudSyncState
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.EmptyStateView
import br.com.planoteologico2027.core.ui.ErrorStateView
import br.com.planoteologico2027.core.ui.LoadingSkeletonList
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyAccountCard
import br.com.planoteologico2027.core.ui.TheologyDialog
import br.com.planoteologico2027.core.ui.TheologySyncDialog
import br.com.planoteologico2027.core.ui.TheologySyncStatus
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileSettingsRoute(
    appVersionName: String,
    onOpenCalendar: () -> Unit,
    onOpenAssignments: () -> Unit,
    onOpenNotes: () -> Unit,
    onOpenProgressReport: () -> Unit,
    onOpenMethodSources: () -> Unit,
    onOpenModels: () -> Unit,
    onOpenOnboarding: () -> Unit = {},
    onOpenStudyMode: () -> Unit = {},
    onOpenFlashcards: () -> Unit = {},
    onOpenQuizzes: () -> Unit = {},
    onWritePdfReport: (Uri, List<String>) -> Result<Unit>,
    viewModel: SettingsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedbackMessage.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(feedback) {
        val msg = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.consumeFeedback()
    }

    // SAF: Exportar JSON completo
    val exportBackupLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            runCatching {
                val payload = viewModel.buildBackupJson(appVersionName)
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(payload.toByteArray(Charsets.UTF_8))
                } ?: error("Não foi possível abrir o arquivo selecionado.")
            }.onSuccess {
                snackbarHostState.showSnackbar("Backup JSON v2 exportado com sucesso.")
            }.onFailure { err ->
                snackbarHostState.showSnackbar("Erro ao exportar JSON: ${err.message}")
            }
        }
    }

    // SAF: Restaurar JSON
    val importBackupLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            runCatching {
                context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
                    ?: error("Não foi possível ler o arquivo selecionado.")
            }.onSuccess { raw ->
                viewModel.restoreBackupJson(raw)
            }.onFailure { err ->
                snackbarHostState.showSnackbar("Erro ao ler arquivo: ${err.message}")
            }
        }
    }

    // SAF: Exportar CSV histórico de estudos
    val exportCsvLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("text/csv")
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            runCatching {
                val csv = viewModel.buildStudyHistoryCsv()
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(csv.toByteArray(Charsets.UTF_8))
                } ?: error("Não foi possível gravar CSV.")
            }.onSuccess {
                snackbarHostState.showSnackbar("Histórico CSV exportado com sucesso.")
            }.onFailure { err ->
                snackbarHostState.showSnackbar("Erro ao exportar CSV: ${err.message}")
            }
        }
    }

    // SAF: Exportar Markdown do Caderno Teológico
    val exportNotesMdLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("text/markdown")
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            runCatching {
                val md = viewModel.buildNotesMarkdown()
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(md.toByteArray(Charsets.UTF_8))
                } ?: error("Não foi possível gravar Markdown.")
            }.onSuccess {
                snackbarHostState.showSnackbar("Caderno Teológico exportado em Markdown.")
            }.onFailure { err ->
                snackbarHostState.showSnackbar("Erro ao exportar Markdown: ${err.message}")
            }
        }
    }

    // SAF: Exportar Markdown do Diário Devocional Privado
    val exportDiaryMdLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("text/markdown")
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            runCatching {
                val md = viewModel.buildDevotionalDiaryMarkdown()
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(md.toByteArray(Charsets.UTF_8))
                } ?: error("Não foi possível gravar Diário.")
            }.onSuccess {
                snackbarHostState.showSnackbar("Diário devocional privado exportado em Markdown.")
            }.onFailure { err ->
                snackbarHostState.showSnackbar("Erro ao exportar Diário: ${err.message}")
            }
        }
    }

    // SAF: Exportar Relatório PDF
    val exportPdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/pdf")
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            runCatching {
                val lines = viewModel.buildPerformanceReportLines()
                onWritePdfReport(uri, lines).getOrThrow()
            }.onSuccess {
                snackbarHostState.showSnackbar("Relatório PDF de desempenho gerado com sucesso.")
            }.onFailure { err ->
                snackbarHostState.showSnackbar("Erro ao gerar PDF: ${err.message}")
            }
        }
    }

    var pendingNotificationAction by remember { mutableStateOf<(() -> Unit)?>(null) }
    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) pendingNotificationAction?.invoke()
        else scope.launch { snackbarHostState.showSnackbar("Permissão de notificações não concedida.") }
        pendingNotificationAction = null
    }

    fun requestNotificationIfNeeded(onGranted: () -> Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) onGranted()
            else {
                pendingNotificationAction = onGranted
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } else {
            onGranted()
        }
    }

    ProfileSettingsScreen(
        state = state,
        appVersionName = appVersionName,
        snackbarHostState = snackbarHostState,
        onOpenCalendar = onOpenCalendar,
        onOpenAssignments = onOpenAssignments,
        onOpenNotes = onOpenNotes,
        onOpenProgressReport = onOpenProgressReport,
        onOpenMethodSources = onOpenMethodSources,
        onOpenModels = onOpenModels,
        onOpenOnboarding = onOpenOnboarding,
        onOpenStudyMode = onOpenStudyMode,
        onOpenFlashcards = onOpenFlashcards,
        onOpenQuizzes = onOpenQuizzes,
        onSetThemeMode = viewModel::setThemeMode,
        onSetReadingTheme = viewModel::setReadingTheme,
        onSetReadingFontScale = viewModel::setReadingFontScale,
        onSetReadingLineHeight = viewModel::setReadingLineHeight,
        onSetHapticsEnabled = viewModel::setHapticsEnabled,
        onUpdateDevotionalReminder = { enabled, hour, minute ->
            if (enabled) requestNotificationIfNeeded {
                viewModel.updateDevotionalReminder(true, hour, minute)
            } else viewModel.updateDevotionalReminder(false, hour, minute)
        },
        onUpdateStudyReminder = { enabled, hour, minute ->
            if (enabled) requestNotificationIfNeeded {
                viewModel.updateStudyReminder(true, hour, minute)
            } else viewModel.updateStudyReminder(false, hour, minute)
        },
        onUpdateAssignmentReminder = { enabled ->
            if (enabled) requestNotificationIfNeeded { viewModel.updateAssignmentReminder(true) }
            else viewModel.updateAssignmentReminder(false)
        },
        onUpdateOverdueReminder = { enabled ->
            if (enabled) requestNotificationIfNeeded { viewModel.updateOverdueReminder(true) }
            else viewModel.updateOverdueReminder(false)
        },
        onExportBackupJson = { exportBackupLauncher.launch("plano-teologico-2027-backup.json") },
        onImportBackupJson = { importBackupLauncher.launch(arrayOf("application/json", "text/plain")) },
        onExportPdfReport = { exportPdfLauncher.launch("plano-teologico-2027-relatorio.pdf") },
        onExportCsvHistory = { exportCsvLauncher.launch("plano-teologico-2027-historico.csv") },
        onExportNotesMarkdown = { exportNotesMdLauncher.launch("plano-teologico-2027-caderno.md") },
        onExportDiaryMarkdown = { exportDiaryMdLauncher.launch("plano-teologico-2027-diario-privado.md") },
        onSaveSupabaseConfig = viewModel::saveSupabaseConfig,
        onUpdateSyncPrivacy = viewModel::updateSyncPrivacy,
        onSignInWithGoogle = { clientId -> viewModel.signInWithGoogle(context, clientId, switchAccount = false) },
        onSwitchGoogleAccount = { clientId -> viewModel.signInWithGoogle(context, clientId, switchAccount = true) },
        onSignIn = viewModel::signIn,
        onSignUp = viewModel::signUp,
        onTriggerSync = viewModel::triggerSyncAttempt,
        onSignOut = { viewModel.signOut(context) },
        onSendPasswordRecovery = viewModel::sendPasswordRecovery,
        onDeleteRemoteAccount = viewModel::deleteRemoteAccount
    )
}

@Composable
fun ProfileSettingsScreen(
    state: UiState<SettingsScreenData>,
    appVersionName: String,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    onOpenCalendar: () -> Unit = {},
    onOpenAssignments: () -> Unit = {},
    onOpenNotes: () -> Unit = {},
    onOpenProgressReport: () -> Unit = {},
    onOpenMethodSources: () -> Unit = {},
    onOpenModels: () -> Unit = {},
    onOpenOnboarding: () -> Unit = {},
    onOpenStudyMode: () -> Unit = {},
    onOpenFlashcards: () -> Unit = {},
    onOpenQuizzes: () -> Unit = {},
    onSetThemeMode: (ThemeMode) -> Unit = {},
    onSetReadingTheme: (ReadingTheme) -> Unit = {},
    onSetReadingFontScale: (Float) -> Unit = {},
    onSetReadingLineHeight: (Float) -> Unit = {},
    onSetHapticsEnabled: (Boolean) -> Unit = {},
    onUpdateDevotionalReminder: (Boolean, Int, Int) -> Unit = { _, _, _ -> },
    onUpdateStudyReminder: (Boolean, Int, Int) -> Unit = { _, _, _ -> },
    onUpdateAssignmentReminder: (Boolean) -> Unit = {},
    onUpdateOverdueReminder: (Boolean) -> Unit = {},
    onExportBackupJson: () -> Unit = {},
    onImportBackupJson: () -> Unit = {},
    onExportPdfReport: () -> Unit = {},
    onExportCsvHistory: () -> Unit = {},
    onExportNotesMarkdown: () -> Unit = {},
    onExportDiaryMarkdown: () -> Unit = {},
    onSaveSupabaseConfig: (String, String) -> Unit = { _, _ -> },
    onUpdateSyncPrivacy: (Boolean, Boolean) -> Unit = { _, _ -> },
    onSignInWithGoogle: (String) -> Unit = {},
    onSwitchGoogleAccount: (String) -> Unit = {},
    onSignIn: (String, String) -> Unit = { _, _ -> },
    onSignUp: (String, String) -> Unit = { _, _ -> },
    onTriggerSync: () -> Unit = {},
    onSignOut: () -> Unit = {},
    onSendPasswordRecovery: (String) -> Unit = {},
    onDeleteRemoteAccount: () -> Unit = {}
) {
    var showDeleteAccountDialog by remember { mutableStateOf(false) }
    var showSyncDialog by remember { mutableStateOf(false) }
    var showAdvancedConfig by remember { mutableStateOf(false) }
    var showEmailFallback by remember { mutableStateOf(false) }
    var googleWebClientId by remember { mutableStateOf("") }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Configurações indisponíveis", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                val data = current.data
                val prefs = data.preferences
                var supabaseUrl by remember(prefs.supabaseUrl) { mutableStateOf(prefs.supabaseUrl) }
                var supabaseAnonKey by remember(prefs.supabaseAnonKey) { mutableStateOf(prefs.supabaseAnonKey) }
                var authEmail by remember { mutableStateOf("") }
                var authPassword by remember { mutableStateOf("") }
                val isServerConfigured = prefs.supabaseUrl.startsWith("https://", ignoreCase = true) &&
                    prefs.supabaseAnonKey.isNotBlank()

                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .imePadding(),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
                ) {
                    item {
                        SectionHeader(
                            eyebrow = "Perfil do estudante",
                            title = prefs.onboardingProfile.displayName.ifBlank { "Ferramentas de formação" },
                            actionLabel = "Personalizar",
                            onActionClick = onOpenOnboarding
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        EditorialCard {
                            Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    OutlinedButton(onClick = onOpenStudyMode, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.Timer, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Modo Estudo")
                                    }
                                    OutlinedButton(onClick = onOpenFlashcards, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.Style, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Flashcards")
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    OutlinedButton(onClick = onOpenQuizzes, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.Quiz, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Simulados")
                                    }
                                    OutlinedButton(onClick = onOpenCalendar, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.CalendarMonth, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Planejador")
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    OutlinedButton(onClick = onOpenProgressReport, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.Assessment, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Analytics")
                                    }
                                    OutlinedButton(onClick = onOpenNotes, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.EditNote, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Caderno")
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    OutlinedButton(onClick = onOpenAssignments, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.AutoMirrored.Outlined.Assignment, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Avaliações")
                                    }
                                    OutlinedButton(onClick = onOpenMethodSources, modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)) {
                                        Icon(Icons.Outlined.MenuBook, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Método")
                                    }
                                }
                                OutlinedButton(onClick = onOpenModels, modifier = Modifier.fillMaxWidth().heightIn(min = PlanoSpacing.minTouchTarget)) {
                                    Text("Modelos acadêmicos e rubricas")
                                }
                            }
                        }
                    }

                    item {
                        EditorialCard {
                            SectionHeader(eyebrow = "Aparência e leitura", title = "Tema, papel e acessibilidade")
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                ThemeMode.entries.forEachIndexed { idx, mode ->
                                    SegmentedButton(
                                        selected = prefs.themeMode == mode,
                                        onClick = { onSetThemeMode(mode) },
                                        shape = SegmentedButtonDefaults.itemShape(idx, ThemeMode.entries.size)
                                    ) {
                                        Text(mode.label, maxLines = 1)
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Text("Tema de leitura (Devocional / Aulas)", style = MaterialTheme.typography.labelLarge)
                            Spacer(modifier = Modifier.height(6.dp))
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                ReadingTheme.entries.forEachIndexed { idx, rTheme ->
                                    SegmentedButton(
                                        selected = prefs.readingPreferences.readingTheme == rTheme,
                                        onClick = { onSetReadingTheme(rTheme) },
                                        shape = SegmentedButtonDefaults.itemShape(idx, ReadingTheme.entries.size)
                                    ) {
                                        Text(rTheme.label, maxLines = 1)
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Text("Escala de fonte (${(prefs.readingFontScale * 100).toInt()}%)", style = MaterialTheme.typography.bodyMedium)
                            Slider(
                                value = prefs.readingFontScale,
                                onValueChange = onSetReadingFontScale,
                                valueRange = 0.85f..1.35f
                            )
                            Text("Espaçamento entre linhas (${"%.2fx".format(prefs.readingPreferences.lineHeightMultiplier)})", style = MaterialTheme.typography.bodyMedium)
                            Slider(
                                value = prefs.readingPreferences.lineHeightMultiplier,
                                onValueChange = onSetReadingLineHeight,
                                valueRange = 1.0f..1.45f
                            )
                            ReminderSwitchRow(
                                title = "Feedback tátil (haptics)",
                                subtitle = "Vibração sutil em ações principais e revisão de flashcards",
                                checked = prefs.readingPreferences.hapticsEnabled,
                                onCheckedChange = onSetHapticsEnabled
                            )
                        }
                    }

                    item {
                        EditorialCard {
                            SectionHeader(eyebrow = "Notificações locais", title = "Lembretes de estudo")
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            ReminderSwitchRow(
                                title = "Devocional diário",
                                subtitle = "Horário padrão: %02d:%02d".format(prefs.devotionalReminderHour, prefs.devotionalReminderMinute),
                                checked = prefs.devotionalReminderEnabled,
                                onCheckedChange = { enable ->
                                    onUpdateDevotionalReminder(enable, prefs.devotionalReminderHour, prefs.devotionalReminderMinute)
                                }
                            )
                            HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                            ReminderSwitchRow(
                                title = "Horário de estudo (Seg–Sex)",
                                subtitle = "Horário padrão: %02d:%02d".format(prefs.studyReminderHour, prefs.studyReminderMinute),
                                checked = prefs.studyReminderEnabled,
                                onCheckedChange = { enable ->
                                    onUpdateStudyReminder(enable, prefs.studyReminderHour, prefs.studyReminderMinute)
                                }
                            )
                            HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                            ReminderSwitchRow(
                                title = "Entregas próximas",
                                subtitle = "Alerta local sobre avaliações nos próximos dias",
                                checked = prefs.assignmentReminderEnabled,
                                onCheckedChange = onUpdateAssignmentReminder
                            )
                            HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                            ReminderSwitchRow(
                                title = "Atividades pendentes",
                                subtitle = "Lembrete semanal de encontros atrasados",
                                checked = prefs.overdueReminderEnabled,
                                onCheckedChange = onUpdateOverdueReminder
                            )
                        }
                    }

                    item {
                        EditorialCard {
                            SectionHeader(eyebrow = "Portabilidade SAF", title = "Exportação multiformato e backup")
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            Text(
                                text = "Exporte seus dados em PDF, CSV, Markdown ou JSON completo com validação pré-voo antes da restauração.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    Button(
                                        onClick = onExportBackupJson,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Icon(Icons.Outlined.Download, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Backup JSON")
                                    }
                                    OutlinedButton(
                                        onClick = onImportBackupJson,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Icon(Icons.Outlined.Upload, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Restaurar")
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    OutlinedButton(
                                        onClick = onExportPdfReport,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Icon(Icons.Outlined.PictureAsPdf, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Relatório PDF")
                                    }
                                    OutlinedButton(
                                        onClick = onExportCsvHistory,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Text("Histórico CSV")
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    OutlinedButton(
                                        onClick = onExportNotesMarkdown,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Text("Notas (.md)")
                                    }
                                    OutlinedButton(
                                        onClick = onExportDiaryMarkdown,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Text("Diário (.md)")
                                    }
                                }
                            }
                        }
                    }

                    item {
                        TheologyAccountCard(
                            identity = data.accountIdentity,
                            displayName = prefs.onboardingProfile.displayName,
                            isServerConfigured = isServerConfigured,
                            isLoading = data.isAuthBusy,
                            onConnectGoogle = { onSignInWithGoogle(googleWebClientId) },
                            onSwitchAccount = { onSwitchGoogleAccount(googleWebClientId) },
                            onSignOut = onSignOut
                        )
                    }

                    item {
                        EditorialCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                SectionHeader(eyebrow = "Sincronização em nuvem", title = "Backup entre dispositivos")
                                TheologySyncStatus(
                                    syncState = data.syncState,
                                    pendingCount = data.pendingSyncCount,
                                    onClick = { showSyncDialog = true }
                                )
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            val syncStatusLabel = when (val s = data.syncState) {
                                CloudSyncState.NotConfigured -> "Operando 100% offline neste aparelho. Alterações salvas localmente: ${data.pendingSyncCount}."
                                CloudSyncState.LocalOnly -> "Entre com sua conta Google acima para sincronizar planos, disciplinas e progresso entre celular e Web."
                                is CloudSyncState.Ready -> "Conectado como ${s.userEmail}. Alterações pendentes: ${data.pendingSyncCount}."
                                CloudSyncState.Syncing -> "Sincronizando alterações..."
                                is CloudSyncState.Partial -> "${s.message} Enviados: ${s.pushed}, recebidos: ${s.pulled}."
                                is CloudSyncState.Synced -> "Sincronizado (${s.userEmail}): ${s.pushed} enviado(s), ${s.pulled} recebido(s)."
                                is CloudSyncState.Error -> "Não foi possível sincronizar: ${s.message}"
                            }
                            Text(
                                text = syncStatusLabel,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )

                            if (data.accountIdentity != null) {
                                Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                                Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                    Button(
                                        onClick = onTriggerSync,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Icon(Icons.Outlined.CloudSync, contentDescription = null)
                                        Spacer(Modifier.width(6.dp))
                                        Text("Sincronizar agora")
                                    }
                                    OutlinedButton(
                                        onClick = onSignOut,
                                        modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Text("Sair")
                                    }
                                }
                            }

                            HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.sm))
                            Text("Privacidade da sincronização", style = MaterialTheme.typography.titleSmall)
                            ReminderSwitchRow(
                                title = "Sincronizar Caderno Teológico",
                                subtitle = "Opcional — desativado por padrão para manter suas notas somente neste aparelho",
                                checked = prefs.syncPrivacy.allowPrivateNotesSync,
                                onCheckedChange = {
                                    onUpdateSyncPrivacy(it, prefs.syncPrivacy.allowDevotionalJournalSync)
                                }
                            )
                            ReminderSwitchRow(
                                title = "Sincronizar Diário Devocional e Orações",
                                subtitle = "Opcional — nunca envia reflexões sem sua autorização explícita",
                                checked = prefs.syncPrivacy.allowDevotionalJournalSync,
                                onCheckedChange = {
                                    onUpdateSyncPrivacy(prefs.syncPrivacy.allowPrivateNotesSync, it)
                                }
                            )

                            if (isServerConfigured) {
                                HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                                TextButton(onClick = { showEmailFallback = !showEmailFallback }) {
                                    Text(if (showEmailFallback) "Ocultar acesso alternativo por e-mail" else "Usar e-mail e senha (opcional)")
                                }
                                if (showEmailFallback) {
                                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                    OutlinedTextField(
                                        value = authEmail,
                                        onValueChange = { authEmail = it },
                                        label = { Text("E-mail") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                    OutlinedTextField(
                                        value = authPassword,
                                        onValueChange = { authPassword = it },
                                        label = { Text("Senha (mín. 6 caracteres)") },
                                        singleLine = true,
                                        visualTransformation = PasswordVisualTransformation(),
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                                    Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                                        Button(
                                            onClick = { onSignIn(authEmail, authPassword) },
                                            modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                        ) {
                                            Text("Entrar")
                                        }
                                        OutlinedButton(
                                            onClick = { onSignUp(authEmail, authPassword) },
                                            modifier = Modifier.weight(1f).heightIn(min = PlanoSpacing.minTouchTarget)
                                        ) {
                                            Text("Criar conta")
                                        }
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        TextButton(onClick = { onSendPasswordRecovery(authEmail) }) {
                                            Text("Recuperar senha")
                                        }
                                        if (data.accountIdentity != null) {
                                            TextButton(
                                                onClick = { showDeleteAccountDialog = true },
                                                colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)
                                            ) {
                                                Icon(Icons.Outlined.DeleteForever, contentDescription = null)
                                                Spacer(Modifier.width(4.dp))
                                                Text("Excluir conta remota")
                                            }
                                        }
                                    }
                                } else if (data.accountIdentity != null) {
                                    TextButton(
                                        onClick = { showDeleteAccountDialog = true },
                                        colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)
                                    ) {
                                        Icon(Icons.Outlined.DeleteForever, contentDescription = null)
                                        Spacer(Modifier.width(4.dp))
                                        Text("Excluir conta na nuvem")
                                    }
                                }
                            }

                            if (!data.hasBuildTimeCloudConfig) {
                                HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.xs))
                                TextButton(onClick = { showAdvancedConfig = !showAdvancedConfig }) {
                                    Text(
                                        if (showAdvancedConfig) "Ocultar configuração avançada (desenvolvedor)"
                                        else "Configuração avançada do servidor (somente desenvolvedor)"
                                    )
                                }
                                if (showAdvancedConfig) {
                                    Text(
                                        text = "Em builds oficiais de produção, estes parâmetros são injetados automaticamente na compilação.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                    OutlinedTextField(
                                        value = googleWebClientId,
                                        onValueChange = { googleWebClientId = it },
                                        label = { Text("Google Web Client ID (*.apps.googleusercontent.com)") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                    OutlinedTextField(
                                        value = supabaseUrl,
                                        onValueChange = { supabaseUrl = it },
                                        label = { Text("URL HTTPS do projeto Supabase") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                    OutlinedTextField(
                                        value = supabaseAnonKey,
                                        onValueChange = { supabaseAnonKey = it },
                                        label = { Text("Chave pública (anon key — nunca service_role)") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                                    OutlinedButton(
                                        onClick = { onSaveSupabaseConfig(supabaseUrl, supabaseAnonKey) },
                                        modifier = Modifier.fillMaxWidth().heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Text("Salvar configuração de servidor")
                                    }
                                }
                            }
                        }
                    }

                    item {
                        EditorialCard {
                            SectionHeader(eyebrow = "Privacidade e transparência", title = "Sobre o plano e privacidade")
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            Text("Versão do aplicativo: $appVersionName", style = MaterialTheme.typography.titleSmall)
                            data.metadata?.let { meta ->
                                Text(
                                    text = "Fonte curricular: ${meta.sourceFile} (v${meta.sourceWorkbookVersion})",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            Text(
                                text = "Política de privacidade: seus registros acadêmicos, notas e devocionais permanecem localmente no dispositivo. " +
                                    "A sincronização em nuvem só opera se você configurar um projeto Supabase com RLS e autorizar explicitamente os tipos privados.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            if (data.readmeEntries.isNotEmpty()) {
                                HorizontalDivider(modifier = Modifier.padding(vertical = PlanoSpacing.sm))
                                Text("Orientações oficiais (Leia-me)", style = MaterialTheme.typography.titleSmall)
                                Spacer(modifier = Modifier.height(6.dp))
                                data.readmeEntries.forEach { entry ->
                                    Text(entry.topic, style = MaterialTheme.typography.labelMedium, color = PlanoTheme.extendedColors.goldAccent)
                                    Text(entry.content, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Spacer(modifier = Modifier.height(6.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showSyncDialog && state is UiState.Success) {
        val data = state.data
        val prefs = data.preferences
        val configured = prefs.supabaseUrl.startsWith("https://", ignoreCase = true) &&
            prefs.supabaseAnonKey.isNotBlank()
        TheologySyncDialog(
            syncState = data.syncState,
            identity = data.accountIdentity,
            pendingCount = data.pendingSyncCount,
            allowPrivateNotesSync = prefs.syncPrivacy.allowPrivateNotesSync,
            allowDevotionalJournalSync = prefs.syncPrivacy.allowDevotionalJournalSync,
            isServerConfigured = configured,
            onConnectGoogle = {
                showSyncDialog = false
                onSignInWithGoogle(googleWebClientId)
            },
            onSyncNow = onTriggerSync,
            onUpdatePrivacy = onUpdateSyncPrivacy,
            onSignOut = onSignOut,
            onDismiss = { showSyncDialog = false }
        )
    }

    if (showDeleteAccountDialog) {
        TheologyDialog(
            title = "Excluir conta remota?",
            message = "Esta ação remove definitivamente sua conta e registros sincronizados no Supabase via Edge Function `delete-account`. Seus dados locais neste aparelho permanecem preservados.",
            confirmLabel = "Excluir conta",
            destructive = true,
            onConfirm = {
                showDeleteAccountDialog = false
                onDeleteRemoteAccount()
            },
            onDismiss = { showDeleteAccountDialog = false }
        )
    }
}

@Composable
private fun ReminderSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = PlanoSpacing.minTouchTarget),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(text = title, style = MaterialTheme.typography.titleSmall)
            Text(text = subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MethodAndSourcesRoute(
    onBack: () -> Unit,
    viewModel: SettingsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Método e Fontes") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Voltar")
                    }
                }
            )
        }
    ) { padding ->
        when (val current = state) {
            UiState.Loading -> LoadingSkeletonList(modifier = Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Empty -> EmptyStateView("Sem fontes", current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Error -> ErrorStateView(current.message, Modifier.padding(padding).padding(PlanoSpacing.md))
            is UiState.Success -> {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentPadding = PaddingValues(PlanoSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                ) {
                    items(current.data.methodSources, key = { it.id }) { item ->
                        EditorialCard {
                            Text(item.block, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(text = item.principleOrSequence, style = MaterialTheme.typography.bodyMedium)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Aplicação em 2027: ${item.applicationInPlan}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            if (item.sourceUrl.isNotBlank()) {
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(text = item.sourceUrl, style = MaterialTheme.typography.bodySmall, color = PlanoTheme.extendedColors.goldAccent)
                            }
                        }
                    }
                }
            }
        }
    }
}
