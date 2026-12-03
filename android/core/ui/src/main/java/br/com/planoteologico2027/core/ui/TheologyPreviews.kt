package br.com.planoteologico2027.core.ui

import android.content.res.Configuration
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Book
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import br.com.planoteologico2027.core.designsystem.PlanoSpacing
import br.com.planoteologico2027.core.designsystem.PlanoTeologicoTheme
import br.com.planoteologico2027.core.model.ReadingTheme
import br.com.planoteologico2027.core.model.ThemeMode

@Preview(name = "Design System 3.0 — Light", showBackground = true)
@Preview(name = "Design System 3.0 — Dark", uiMode = Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
private fun TheologyDesignSystemPreview() {
    PlanoTeologicoTheme(themeMode = ThemeMode.SYSTEM) {
        TheologyPreviewShowcase()
    }
}

@Preview(name = "Design System 3.0 — Sepia Reading", showBackground = true)
@Composable
private fun TheologyDesignSystemSepiaPreview() {
    PlanoTeologicoTheme(themeMode = ThemeMode.LIGHT, readingThemeOverride = ReadingTheme.SEPIA) {
        TheologyPreviewShowcase()
    }
}

@Composable
private fun TheologyPreviewShowcase() {
    Surface {
        Column(
            modifier = Modifier.padding(PlanoSpacing.md),
            verticalArrangement = Arrangement.spacedBy(PlanoSpacing.md)
        ) {
            TheologySectionHeader(eyebrow = "Design System 3.0", title = "Componentes Editoriais")
            TheologySearchBar(query = "", onQueryChange = {}, placeholder = "Buscar aulas, livros ou notas")
            Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                TheologyStatCard(
                    label = "Horas estudadas",
                    value = "0,0 h",
                    subtitle = "Início do plano",
                    icon = Icons.Outlined.Schedule,
                    modifier = Modifier.weight(1f)
                )
                TheologyStatCard(
                    label = "Aulas concluídas",
                    value = "0 / 261",
                    subtitle = "0% do ano",
                    icon = Icons.Outlined.Book,
                    modifier = Modifier.weight(1f)
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(PlanoSpacing.xs)) {
                TheologyButton(
                    text = "Continuar",
                    onClick = {},
                    icon = Icons.Outlined.PlayArrow,
                    modifier = Modifier.weight(1f)
                )
                TheologyOutlinedButton(
                    text = "Caderno",
                    onClick = {},
                    modifier = Modifier.weight(1f)
                )
            }
            TheologyProgressCard(
                title = "Teologia bíblica e sistemática",
                valueLabel = "0 / 48",
                progress = 0f,
                subtitle = "Nenhuma aula concluída ainda"
            )
            TheologyThemeSelector(selected = ThemeMode.SYSTEM, onSelect = {})
        }
    }
}
