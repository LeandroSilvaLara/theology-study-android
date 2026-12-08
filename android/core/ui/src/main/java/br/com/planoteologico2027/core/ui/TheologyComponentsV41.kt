package br.com.planoteologico2027.core.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.Book
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.CloudDone
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.CloudQueue
import androidx.compose.material.icons.outlined.CloudSync
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.Sync
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTheme
import br.com.planoteologico2027.core.model.AcademicPlan
import br.com.planoteologico2027.core.model.CloudSyncState
import br.com.planoteologico2027.core.model.GoogleIdentitySummary

/**
 * Design System 4.1 — Componentes nativos Jetpack Compose para:
 * - Autenticação real Google (Credential Manager)
 * - Status e Diálogo interativo de Sincronização
 * - Seletor e Cards de Planos Acadêmicos Multi-Ano
 * - Formulários de Disciplinas, Livros, Associação M:N e Planejamento de Leitura
 */

@Composable
fun TheologyGoogleSignInButton(
    label: String = "Entrar com Google",
    enabled: Boolean = true,
    loading: Boolean = false,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Button(
        onClick = onClick,
        enabled = enabled && !loading,
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = PlanoSpacing.minTouchTarget),
        shape = RoundedCornerShape(12.dp)
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp,
                color = MaterialTheme.colorScheme.onPrimary
            )
            Spacer(Modifier.width(8.dp))
            Text(text = "Conectando com Google...", fontWeight = FontWeight.SemiBold)
        } else {
            Icon(Icons.Outlined.AccountCircle, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text(text = label, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
fun TheologyAccountCard(
    identity: GoogleIdentitySummary?,
    displayName: String,
    isServerConfigured: Boolean,
    onConnectGoogle: () -> Unit,
    onSignOut: () -> Unit,
    isLoading: Boolean = false,
    onSwitchAccount: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    EditorialCard(modifier = modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.primaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = (displayName.ifBlank { identity?.fullName ?: "E" }).take(1).uppercase(),
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = identity?.fullName?.ifBlank { displayName.ifBlank { "Estudante" } }
                            ?: displayName.ifBlank { "Modo offline (sem conta Google)" },
                        style = MaterialTheme.typography.titleSmall,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = identity?.email
                            ?: if (isServerConfigured) {
                                "Entre com sua conta Google para salvar e sincronizar seus estudos entre celular e computador."
                            } else {
                                "Operando 100% offline neste aparelho. A sincronização em nuvem ainda não está habilitada neste build."
                            },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            if (identity == null) {
                TheologyGoogleSignInButton(
                    label = "Entrar com Google",
                    enabled = isServerConfigured,
                    loading = isLoading,
                    onClick = onConnectGoogle
                )
                Text(
                    text = "Usamos apenas nome, foto e e-mail para identificar sua conta. Nunca acessamos seu Gmail ou Google Drive.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (onSwitchAccount != null) {
                        OutlinedButton(
                            onClick = onSwitchAccount,
                            enabled = !isLoading,
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = PlanoSpacing.minTouchTarget)
                        ) {
                            Text("Trocar conta")
                        }
                    }
                    OutlinedButton(
                        onClick = onSignOut,
                        enabled = !isLoading,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = PlanoSpacing.minTouchTarget)
                    ) {
                        Text("Sair")
                    }
                }
            }
        }
    }
}

@Composable
fun TheologySyncStatus(
    syncState: CloudSyncState,
    pendingCount: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val (label, icon, tint) = when (syncState) {
        CloudSyncState.NotConfigured -> Triple("Modo local", Icons.Outlined.CloudOff, MaterialTheme.colorScheme.onSurfaceVariant)
        CloudSyncState.LocalOnly -> Triple("Conectar nuvem", Icons.Outlined.CloudQueue, MaterialTheme.colorScheme.primary)
        is CloudSyncState.Ready -> Triple(
            if (pendingCount > 0) "Pendentes ($pendingCount)" else "Conectado",
            Icons.Outlined.CloudSync,
            PlanoTheme.extendedColors.chartBlue
        )
        CloudSyncState.Syncing -> Triple("Sincronizando...", Icons.Outlined.Sync, MaterialTheme.colorScheme.primary)
        is CloudSyncState.Partial -> Triple(
            "Parcial (${syncState.pendingCount})",
            Icons.Outlined.ErrorOutline,
            PlanoTheme.extendedColors.warning
        )
        is CloudSyncState.Synced -> Triple("Sincronizado", Icons.Outlined.CloudDone, PlanoTheme.extendedColors.success)
        is CloudSyncState.Error -> Triple("Erro de sync", Icons.Outlined.ErrorOutline, MaterialTheme.colorScheme.error)
    }

    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp))
            .clickable(onClick = onClick),
        color = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(imageVector = icon, contentDescription = label, tint = tint, modifier = Modifier.size(18.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = tint,
                maxLines = 1
            )
        }
    }
}

@Composable
fun TheologySyncDialog(
    syncState: CloudSyncState,
    identity: GoogleIdentitySummary?,
    pendingCount: Int,
    allowPrivateNotesSync: Boolean,
    allowDevotionalJournalSync: Boolean,
    isServerConfigured: Boolean,
    onConnectGoogle: () -> Unit,
    onSyncNow: () -> Unit,
    onUpdatePrivacy: (Boolean, Boolean) -> Unit,
    onSignOut: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Central de Sincronização") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(PlanoSpacing.sm)) {
                Text(
                    text = when (syncState) {
                        CloudSyncState.NotConfigured ->
                            "Configuração do servidor pendente. O aplicativo funciona integralmente em modo offline-first neste aparelho."
                        CloudSyncState.LocalOnly ->
                            "Backend Supabase configurado. Conecte sua conta Google para sincronizar seus planos, disciplinas e progresso."
                        is CloudSyncState.Ready ->
                            "Conectado como ${syncState.userEmail}. Alterações pendentes no Outbox: $pendingCount."
                        CloudSyncState.Syncing ->
                            "Enviando e recebendo alterações incrementais..."
                        is CloudSyncState.Partial ->
                            "${syncState.message} (${syncState.userEmail}). Enviados: ${syncState.pushed}, recebidos: ${syncState.pulled}, pendentes: ${syncState.pendingCount}."
                        is CloudSyncState.Synced ->
                            "Sincronizado (${syncState.userEmail}). Enviados: ${syncState.pushed}, recebidos: ${syncState.pulled}."
                        is CloudSyncState.Error ->
                            "Erro de sincronização: ${syncState.message}"
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                if (identity != null) {
                    Text(
                        text = "Conta Google: ${identity.email}",
                        style = MaterialTheme.typography.labelLarge
                    )
                }

                HorizontalDivider()

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Sincronizar notas privadas", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    Switch(
                        checked = allowPrivateNotesSync,
                        onCheckedChange = { onUpdatePrivacy(it, allowDevotionalJournalSync) }
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Sincronizar diário devocional", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    Switch(
                        checked = allowDevotionalJournalSync,
                        onCheckedChange = { onUpdatePrivacy(allowPrivateNotesSync, it) }
                    )
                }

                if (identity == null) {
                    TheologyGoogleSignInButton(
                        label = "Conectar conta Google",
                        enabled = isServerConfigured,
                        onClick = onConnectGoogle
                    )
                } else {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = onSyncNow, modifier = Modifier.weight(1f)) {
                            Text("Sincronizar agora")
                        }
                        OutlinedButton(onClick = onSignOut, modifier = Modifier.weight(1f)) {
                            Text("Sair")
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Fechar")
            }
        }
    )
}

@Composable
fun TheologyAcademicPlanSelector(
    plans: List<AcademicPlan>,
    activePlan: AcademicPlan?,
    onSelectPlan: (String) -> Unit,
    onManagePlans: () -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }

    Box(modifier = modifier) {
        Surface(
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp))
                .clickable { expanded = true },
            color = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(12.dp)
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(Icons.Outlined.School, contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
                Text(
                    text = activePlan?.let { "${it.title} (${it.year})" } ?: "Selecionar plano",
                    style = MaterialTheme.typography.labelLarge,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Icon(Icons.Outlined.ExpandMore, contentDescription = "Trocar plano acadêmico", modifier = Modifier.size(18.dp))
            }
        }

        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            plans.forEach { plan ->
                DropdownMenuItem(
                    text = {
                        Text(
                            text = "${plan.title} · ${plan.year}",
                            fontWeight = if (plan.id == activePlan?.id) FontWeight.Bold else FontWeight.Normal
                        )
                    },
                    onClick = {
                        expanded = false
                        onSelectPlan(plan.id)
                    }
                )
            }
            HorizontalDivider()
            DropdownMenuItem(
                text = { Text("Gerenciar planos acadêmicos...") },
                onClick = {
                    expanded = false
                    onManagePlans()
                }
            )
        }
    }
}

@Composable
fun TheologyAcademicPlanCard(
    plan: AcademicPlan,
    subjectCount: Int,
    lessonCount: Int,
    onActivate: () -> Unit,
    onDuplicate: () -> Unit,
    onDelete: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    EditorialCard(modifier = modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "${plan.year} · ${if (plan.type == "official") "Currículo Oficial" else "Plano Personalizado"}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(text = plan.title, style = MaterialTheme.typography.titleMedium)
                }
                if (plan.isActive) {
                    Icon(
                        imageVector = Icons.Outlined.CheckCircle,
                        contentDescription = "Plano ativo",
                        tint = PlanoTheme.extendedColors.success
                    )
                }
            }
            if (plan.description.isNotBlank()) {
                Text(
                    text = plan.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(
                text = "$subjectCount disciplina(s) · $lessonCount aula(s) · ${plan.startDateIso} até ${plan.endDateIso}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (!plan.isActive) {
                    Button(onClick = onActivate, modifier = Modifier.weight(1f)) {
                        Text("Ativar")
                    }
                }
                OutlinedButton(onClick = onDuplicate, modifier = Modifier.weight(1f)) {
                    Text("Duplicar")
                }
                if (onDelete != null) {
                    TextButton(
                        onClick = onDelete,
                        colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)
                    ) {
                        Text("Excluir")
                    }
                }
            }
        }
    }
}

@Composable
fun TheologySubjectForm(
    initialName: String = "",
    initialCode: String = "",
    initialDescription: String = "",
    onSubmit: (name: String, code: String, description: String) -> Unit,
    onDismiss: () -> Unit
) {
    var name by remember { mutableStateOf(initialName) }
    var code by remember { mutableStateOf(initialCode) }
    var description by remember { mutableStateOf(initialDescription) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initialName.isBlank()) "Nova disciplina" else "Editar disciplina") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nome da disciplina *") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = code,
                    onValueChange = { code = it },
                    label = { Text("Código (ex.: TEO-208)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text("Descrição / ementa") },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSubmit(name.trim(), code.trim(), description.trim()) },
                enabled = name.trim().isNotEmpty()
            ) {
                Text("Salvar")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TheologyBookForm(
    onSubmit: (title: String, author: String, publisher: String, totalPages: Int?) -> Unit,
    onDismiss: () -> Unit,
    initialTitle: String = "",
    initialAuthor: String = "",
    initialPublisher: String = "",
    initialTotalPages: Int? = null,
    initialFormat: String = "Físico",
    onSubmitWithFormat: ((title: String, author: String, publisher: String, totalPages: Int?, bookFormat: String) -> Unit)? = null
) {
    var title by remember { mutableStateOf(initialTitle) }
    var author by remember { mutableStateOf(initialAuthor) }
    var publisher by remember { mutableStateOf(initialPublisher) }
    var totalPagesText by remember { mutableStateOf(initialTotalPages?.toString().orEmpty()) }
    var bookFormat by remember { mutableStateOf(initialFormat) }
    val formats = listOf("Físico", "Digital", "Kindle")

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initialTitle.isBlank()) "Adicionar livro à biblioteca" else "Editar livro") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Título *") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = author,
                    onValueChange = { author = it },
                    label = { Text("Autor(es) *") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = publisher,
                    onValueChange = { publisher = it },
                    label = { Text("Editora") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = totalPagesText,
                    onValueChange = { totalPagesText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Total de páginas (opcional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Text("Formato do exemplar", style = MaterialTheme.typography.labelMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    formats.forEach { fmt ->
                        FilterChip(
                            selected = bookFormat == fmt,
                            onClick = { bookFormat = fmt },
                            label = { Text(fmt) }
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val cleanTitle = title.trim()
                    val cleanAuthor = author.trim()
                    val cleanPublisher = publisher.trim()
                    val parsedPages = totalPagesText.toIntOrNull()
                    if (onSubmitWithFormat != null) {
                        onSubmitWithFormat(cleanTitle, cleanAuthor, cleanPublisher, parsedPages, bookFormat)
                    } else {
                        onSubmit(cleanTitle, cleanAuthor, cleanPublisher, parsedPages)
                    }
                },
                enabled = title.trim().isNotEmpty() && author.trim().isNotEmpty()
            ) {
                Text(if (initialTitle.isBlank()) "Cadastrar livro" else "Salvar alterações")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}

@Composable
fun TheologyBookSelector(
    books: List<Pair<String, String>>,
    onSelectBook: (bookId: String) -> Unit,
    onDismiss: () -> Unit
) {
    var query by remember { mutableStateOf("") }
    val filtered = remember(books, query) {
        if (query.isBlank()) books.take(20)
        else books.filter { it.second.contains(query, ignoreCase = true) }.take(20)
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Associar livro existente") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    label = { Text("Buscar título ou autor") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                filtered.forEach { (id, label) ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { onSelectBook(id) }
                            .padding(vertical = 8.dp, horizontal = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Outlined.Book, contentDescription = null, modifier = Modifier.size(16.dp))
                        Text(text = label, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Fechar") }
        }
    )
}

@Composable
fun TheologyReadingPlanner(
    bookTitle: String,
    initialPrescribedChapters: String,
    initialProgressPercent: Int,
    onSave: (prescribedChapters: String, progressPercent: Int) -> Unit,
    onDismiss: () -> Unit
) {
    var chapters by remember { mutableStateOf(initialPrescribedChapters) }
    var progress by remember { mutableFloatStateOf(initialProgressPercent.toFloat()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Plano de leitura: $bookTitle") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = chapters,
                    onValueChange = { chapters = it },
                    label = { Text("Capítulos / páginas prescritas") },
                    modifier = Modifier.fillMaxWidth()
                )
                Text("Progresso prescrito: ${progress.toInt()}%", style = MaterialTheme.typography.labelLarge)
                Slider(
                    value = progress,
                    onValueChange = { progress = it },
                    valueRange = 0f..100f
                )
            }
        },
        confirmButton = {
            Button(onClick = { onSave(chapters.trim(), progress.toInt()) }) {
                Text("Salvar plano")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}

@Composable
fun TheologyConfirmationDialog(
    title: String,
    message: String,
    confirmLabel: String,
    destructive: Boolean = false,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    TheologyDialog(
        title = title,
        message = message,
        confirmLabel = confirmLabel,
        destructive = destructive,
        onConfirm = onConfirm,
        onDismiss = onDismiss
    )
}
