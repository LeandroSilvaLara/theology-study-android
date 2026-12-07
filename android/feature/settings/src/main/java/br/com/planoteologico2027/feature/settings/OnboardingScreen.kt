package br.com.planoteologico2027.feature.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.GoogleIdentitySummary
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.StudentOnboardingProfile
import br.com.planoteologico2027.core.model.ThemeMode
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.ui.TheologyButton
import br.com.planoteologico2027.core.ui.TheologyButtonVariant
import br.com.planoteologico2027.core.ui.TheologyCard
import br.com.planoteologico2027.core.ui.TheologyFilterChip
import br.com.planoteologico2027.core.ui.TheologyGoogleSignInButton
import br.com.planoteologico2027.core.ui.TheologyTextField

@Composable
fun OnboardingRoute(
    onFinished: () -> Unit,
    viewModel: SettingsViewModel = hiltViewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val feedback by viewModel.feedbackMessage.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }
    val successData = (state as? UiState.Success)?.data
    val initialPrefs = successData?.preferences
    val isServerConfigured = initialPrefs != null &&
        initialPrefs.supabaseUrl.startsWith("https://", ignoreCase = true) &&
        initialPrefs.supabaseAnonKey.isNotBlank()

    LaunchedEffect(feedback) {
        val msg = feedback ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.consumeFeedback()
    }

    OnboardingScreen(
        initialPrefs = initialPrefs,
        onComplete = { profile, themeMode, readingTheme, enableDevotionalReminder, enableStudyReminder ->
            viewModel.completeOnboarding(
                profile = profile,
                themeMode = themeMode,
                readingTheme = readingTheme,
                enableDevotionalReminder = enableDevotionalReminder,
                enableStudyReminder = enableStudyReminder
            )
            onFinished()
        },
        accountIdentity = successData?.accountIdentity,
        isServerConfigured = isServerConfigured,
        isAuthBusy = successData?.isAuthBusy ?: false,
        snackbarHostState = snackbarHostState,
        onSignInWithGoogle = { viewModel.signInWithGoogle(context) }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OnboardingScreen(
    initialPrefs: br.com.planoteologico2027.core.model.UserPreferences?,
    onComplete: (
        profile: StudentOnboardingProfile,
        themeMode: ThemeMode,
        readingTheme: ReadingTheme,
        enableDevotionalReminder: Boolean,
        enableStudyReminder: Boolean
    ) -> Unit,
    initialStep: Int = 0,
    accountIdentity: GoogleIdentitySummary? = null,
    isServerConfigured: Boolean = false,
    isAuthBusy: Boolean = false,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    onSignInWithGoogle: () -> Unit = {}
) {
    var step by remember(initialStep) { mutableIntStateOf(initialStep) }
    var displayName by remember(initialPrefs, accountIdentity) {
        mutableStateOf(
            initialPrefs?.onboardingProfile?.displayName?.ifBlank {
                accountIdentity?.fullName.orEmpty()
            }.orEmpty()
        )
    }
    var learningGoal by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.onboardingProfile?.learningGoal ?: "Formação teológica sólida em 2027")
    }
    var preferredTime by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.onboardingProfile?.preferredStudyTime ?: "19:30–21:00")
    }
    var dailyGoalMinutes by remember(initialPrefs) {
        mutableFloatStateOf((initialPrefs?.onboardingProfile?.dailyStudyGoalMinutes ?: 90).toFloat())
    }
    var weeklyDays by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.onboardingProfile?.weeklyStudyDays ?: setOf(1, 2, 3, 4, 5))
    }
    var themeMode by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.themeMode ?: ThemeMode.SYSTEM)
    }
    var readingTheme by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.readingPreferences?.readingTheme ?: ReadingTheme.LIGHT)
    }
    var enableDevotionalReminder by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.devotionalReminderEnabled ?: false)
    }
    var enableStudyReminder by remember(initialPrefs) {
        mutableStateOf(initialPrefs?.studyReminderEnabled ?: false)
    }

    val dayLabels = listOf(1 to "Seg", 2 to "Ter", 3 to "Qua", 4 to "Qui", 5 to "Sex", 6 to "Sáb", 7 to "Dom")

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .imePadding(),
            contentPadding = PaddingValues(PlanoSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "PLANO TEOLÓGICO · PASSO ${step + 1} DE 3",
                        style = MaterialTheme.typography.labelSmall,
                        color = PlanoTheme.extendedColors.goldAccent
                    )
                    TextButton(
                        onClick = {
                            onComplete(
                                StudentOnboardingProfile(
                                    displayName = displayName,
                                    learningGoal = learningGoal,
                                    preferredStudyTime = preferredTime,
                                    dailyStudyGoalMinutes = dailyGoalMinutes.toInt(),
                                    weeklyStudyDays = weeklyDays,
                                    weeklyGoalEncounters = weeklyDays.size.coerceAtLeast(1),
                                    onboardingCompleted = true
                                ),
                                themeMode,
                                readingTheme,
                                enableDevotionalReminder,
                                enableStudyReminder
                            )
                        }
                    ) {
                        Text("Pular")
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                LinearProgressIndicator(
                    progress = { (step + 1) / 3f },
                    modifier = Modifier.fillMaxWidth()
                )
            }

            when (step) {
                0 -> {
                    item {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(MaterialTheme.colorScheme.primary)
                                    .semantics { contentDescription = "Marca Plano Teológico" },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "PT",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onPrimary
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Bem-vindo ao Plano Teológico",
                                    style = MaterialTheme.typography.headlineSmall
                                )
                                Text(
                                    text = "Sua formação teológica estruturada, offline e sincronizada.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                    item {
                        TheologyCard(highlighted = true) {
                            Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                                if (accountIdentity != null) {
                                    Text(
                                        text = "Conta conectada: ${accountIdentity.email}",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = PlanoTheme.extendedColors.success
                                    )
                                    Text(
                                        text = "Seus planos, livros e progresso ficarão sincronizados automaticamente entre celular e computador.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                } else {
                                    Text(
                                        text = "Entre com sua conta Google",
                                        style = MaterialTheme.typography.titleSmall
                                    )
                                    Text(
                                        text = "Salve seus planos anuais, livros e progresso na nuvem sem criar novas senhas. Se preferir, comece agora 100% offline.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    TheologyGoogleSignInButton(
                                        label = "Entrar com Google",
                                        enabled = isServerConfigured,
                                        loading = isAuthBusy,
                                        onClick = onSignInWithGoogle
                                    )
                                    OutlinedButton(
                                        onClick = { step = 1 },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = PlanoSpacing.minTouchTarget)
                                    ) {
                                        Text("Continuar sem conta (modo offline)")
                                    }
                                    Text(
                                        text = if (isServerConfigured) {
                                            "Privacidade garantida: solicitamos apenas nome, foto e e-mail. Nunca acessamos Gmail ou Drive."
                                        } else {
                                            "Modo offline ativo neste build. Você poderá conectar sua conta Google assim que a sincronização estiver habilitada."
                                        },
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                    item {
                        TheologyCard {
                            TheologyTextField(
                                value = displayName,
                                onValueChange = { displayName = it },
                                label = "Como prefere ser chamado? (opcional)",
                                placeholder = "Ex.: João, Maria, Pr. Marcos..."
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.sm))
                            TheologyTextField(
                                value = learningGoal,
                                onValueChange = { learningGoal = it },
                                label = "Seu objetivo principal de estudos",
                                singleLine = false,
                                minLines = 2
                            )
                        }
                    }
                }

                1 -> {
                    item {
                        Text("Ritmo e rotina de estudos", style = MaterialTheme.typography.headlineMedium)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Usado pelo Planejador Adaptativo e pelo acompanhamento semanal sem alterar as datas oficiais de 2027.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    item {
                        TheologyCard {
                            Text("Dias disponíveis para estudo", style = MaterialTheme.typography.titleSmall)
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                dayLabels.forEach { (dayInt, label) ->
                                    val selected = dayInt in weeklyDays
                                    TheologyFilterChip(
                                        label = label,
                                        selected = selected,
                                        onClick = {
                                            weeklyDays = if (selected && weeklyDays.size > 1) weeklyDays - dayInt else weeklyDays + dayInt
                                        }
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            TheologyTextField(
                                value = preferredTime,
                                onValueChange = { preferredTime = it },
                                label = "Horário preferencial de estudo",
                                placeholder = "19:30–21:00"
                            )
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            Text("Meta diária de estudo: ${dailyGoalMinutes.toInt()} minutos", style = MaterialTheme.typography.titleSmall)
                            Slider(
                                value = dailyGoalMinutes,
                                onValueChange = { dailyGoalMinutes = it },
                                valueRange = 30f..180f,
                                steps = 9
                            )
                        }
                    }
                }

                else -> {
                    item {
                        Text("Leitura editorial e lembretes", style = MaterialTheme.typography.headlineMedium)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Escolha o tema visual e o papel de leitura confortável para seus estudos e devocionais.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    item {
                        TheologyCard {
                            Text("Tema do aplicativo", style = MaterialTheme.typography.titleSmall)
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                ThemeMode.entries.forEachIndexed { idx, mode ->
                                    SegmentedButton(
                                        selected = themeMode == mode,
                                        onClick = { themeMode = mode },
                                        shape = SegmentedButtonDefaults.itemShape(idx, ThemeMode.entries.size)
                                    ) {
                                        Text(mode.label, maxLines = 1)
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            Text("Papel de leitura (Devocional e Aulas)", style = MaterialTheme.typography.titleSmall)
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                ReadingTheme.entries.forEachIndexed { idx, rTheme ->
                                    SegmentedButton(
                                        selected = readingTheme == rTheme,
                                        onClick = { readingTheme = rTheme },
                                        shape = SegmentedButtonDefaults.itemShape(idx, ReadingTheme.entries.size)
                                    ) {
                                        Text(rTheme.label, maxLines = 1)
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.md))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("Lembrete devocional diário", style = MaterialTheme.typography.titleSmall)
                                    Text("Notificação local opcional às 07:00", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Switch(checked = enableDevotionalReminder, onCheckedChange = { enableDevotionalReminder = it })
                            }
                            Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("Lembrete de estudo", style = MaterialTheme.typography.titleSmall)
                                    Text("Notificação local opcional às 19:15", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Switch(checked = enableStudyReminder, onCheckedChange = { enableStudyReminder = it })
                            }
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
                ) {
                    if (step > 0) {
                        TheologyButton(
                            text = "Voltar",
                            onClick = { step-- },
                            variant = TheologyButtonVariant.OUTLINE,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    TheologyButton(
                        text = if (step < 2) "Continuar" else "Começar Plano 2027",
                        onClick = {
                            if (step < 2) {
                                step++
                            } else {
                                onComplete(
                                    StudentOnboardingProfile(
                                        displayName = displayName,
                                        learningGoal = learningGoal,
                                        preferredStudyTime = preferredTime,
                                        dailyStudyGoalMinutes = dailyGoalMinutes.toInt(),
                                        weeklyStudyDays = weeklyDays,
                                        weeklyGoalEncounters = weeklyDays.size.coerceAtLeast(1),
                                        onboardingCompleted = true
                                    ),
                                    themeMode,
                                    readingTheme,
                                    enableDevotionalReminder,
                                    enableStudyReminder
                                )
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}
