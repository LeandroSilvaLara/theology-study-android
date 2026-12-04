package br.com.planoteologico2027.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.model.AcademicPlan
import br.com.planoteologico2027.core.model.DynamicSubject
import br.com.planoteologico2027.core.model.OFFICIAL_PLAN_2027_ID
import br.com.planoteologico2027.core.ui.EditorialCard
import br.com.planoteologico2027.core.ui.SectionHeader
import br.com.planoteologico2027.core.ui.TheologyAcademicPlanCard
import br.com.planoteologico2027.core.ui.TheologyBookForm
import br.com.planoteologico2027.core.ui.TheologyConfirmationDialog
import br.com.planoteologico2027.core.ui.TheologySubjectForm

/**
 * Tela nativa Jetpack Compose para gerenciamento de Planos Acadêmicos Multi-Ano (RF03),
 * Disciplinas Personalizáveis (RF04) e cadastro rápido de livros (RF05).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AcademicPlansScreen(
    plans: List<AcademicPlan>,
    subjects: List<DynamicSubject>,
    onBack: () -> Unit,
    onCreatePlan: (title: String, year: Int, description: String) -> Unit,
    onActivatePlan: (planId: String) -> Unit,
    onDuplicatePlan: (sourcePlanId: String, targetYear: Int) -> Unit,
    onDeletePlan: (planId: String) -> Unit,
    onCreateSubject: (planId: String, name: String, code: String, description: String) -> Unit,
    onCreateBook: (title: String, author: String, publisher: String, totalPages: Int?) -> Unit
) {
    var showCreatePlanDialog by remember { mutableStateOf(false) }
    var showCreateSubjectDialog by remember { mutableStateOf(false) }
    var showCreateBookDialog by remember { mutableStateOf(false) }
    var planToDelete by remember { mutableStateOf<AcademicPlan?>(null) }

    val activePlan = plans.firstOrNull { it.isActive } ?: plans.firstOrNull()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Meus planos acadêmicos") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Voltar")
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { showCreatePlanDialog = true }) {
                Icon(Icons.Outlined.Add, contentDescription = "Criar novo plano acadêmico")
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(PlanoSpacing.md),
            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
        ) {
            item {
                SectionHeader(
                    eyebrow = "Planejamento Multi-Ano (RF03)",
                    title = "Anos letivos e ciclos de estudo"
                )
            }

            items(plans, key = { it.id }) { plan ->
                val planSubjects = subjects.count { it.academicPlanId == plan.id }
                TheologyAcademicPlanCard(
                    plan = plan,
                    subjectCount = planSubjects,
                    lessonCount = if (plan.id == OFFICIAL_PLAN_2027_ID) 261 else 0,
                    onActivate = { onActivatePlan(plan.id) },
                    onDuplicate = { onDuplicatePlan(plan.id, plan.year + 1) },
                    onDelete = if (plan.id != OFFICIAL_PLAN_2027_ID) {
                        { planToDelete = plan }
                    } else null
                )
            }

            if (activePlan != null) {
                item {
                    EditorialCard {
                        SectionHeader(
                            eyebrow = "Disciplinas e Biblioteca (${activePlan.year})",
                            title = "Ações rápidas no plano ativo"
                        )
                        Spacer(modifier = Modifier.height(PlanoSpacing.xs))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { showCreateSubjectDialog = true },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Nova disciplina")
                            }
                            OutlinedButton(
                                onClick = { showCreateBookDialog = true },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Adicionar livro")
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCreatePlanDialog) {
        var title by remember { mutableStateOf("Plano Teológico 2028") }
        var yearText by remember { mutableStateOf("2028") }
        var description by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showCreatePlanDialog = false },
            title = { Text("Criar novo plano acadêmico") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("Título do plano *") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = yearText,
                        onValueChange = { yearText = it.filter { ch -> ch.isDigit() }.take(4) },
                        label = { Text("Ano letivo *") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it },
                        label = { Text("Descrição") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val parsedYear = yearText.toIntOrNull() ?: 2028
                        onCreatePlan(title.trim(), parsedYear, description.trim())
                        showCreatePlanDialog = false
                    },
                    enabled = title.trim().isNotEmpty() && (yearText.toIntOrNull() ?: 0) >= 2020
                ) {
                    Text("Criar plano")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCreatePlanDialog = false }) { Text("Cancelar") }
            }
        )
    }

    if (showCreateSubjectDialog && activePlan != null) {
        TheologySubjectForm(
            onSubmit = { name, code, description ->
                onCreateSubject(activePlan.id, name, code, description)
                showCreateSubjectDialog = false
            },
            onDismiss = { showCreateSubjectDialog = false }
        )
    }

    if (showCreateBookDialog) {
        TheologyBookForm(
            onSubmit = { title, author, publisher, totalPages ->
                onCreateBook(title, author, publisher, totalPages)
                showCreateBookDialog = false
            },
            onDismiss = { showCreateBookDialog = false }
        )
    }

    planToDelete?.let { target ->
        TheologyConfirmationDialog(
            title = "Excluir plano ${target.title}?",
            message = "Esta ação remove o plano personalizado e suas disciplinas associadas. O currículo oficial 2027 permanece intacto.",
            confirmLabel = "Excluir plano",
            destructive = true,
            onConfirm = {
                onDeletePlan(target.id)
                planToDelete = null
            },
            onDismiss = { planToDelete = null }
        )
    }
}
