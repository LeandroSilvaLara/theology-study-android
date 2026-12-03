package br.com.planoteologico2027

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PlanoNavigationUiTest {

    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun bottomNavigationTraversesAllFivePrimaryDestinations() {
        composeRule.waitUntil(timeoutMillis = 10_000) {
            composeRule.onAllNodesWithText("Início").fetchSemanticsNodes().isNotEmpty() ||
                composeRule.onAllNodesWithText("Pular").fetchSemanticsNodes().isNotEmpty()
        }

        if (composeRule.onAllNodesWithText("Pular").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Pular").performClick()
            composeRule.waitUntil(timeoutMillis = 5_000) {
                composeRule.onAllNodesWithText("Início").fetchSemanticsNodes().isNotEmpty()
            }
        }

        composeRule.onNodeWithText("Estudos").performClick()
        composeRule.onNodeWithText("ESTUDOS 2027").assertIsDisplayed()

        composeRule.onNodeWithText("Devocional").performClick()
        composeRule.onNodeWithText("Diário Privado").assertIsDisplayed()

        composeRule.onNodeWithText("Biblioteca").performClick()
        composeRule.onNodeWithText("Bibliografia (109)").assertIsDisplayed()

        composeRule.onNodeWithText("Perfil").performClick()
        composeRule.onNodeWithText("Tema, papel e acessibilidade").assertIsDisplayed()
    }
}
