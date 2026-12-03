package br.com.planoteologico2027.feature.home

import br.com.planoteologico2027.core.common.CurriculumJsonParser
import br.com.planoteologico2027.core.model.LessonProgress
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.UiState
import br.com.planoteologico2027.core.testing.FakePlanoRepository
import br.com.planoteologico2027.core.testing.MainDispatcherRule
import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Rule
import org.junit.Test
import java.io.File

@OptIn(ExperimentalCoroutinesApi::class)
class HomeViewModelTest {

    @get:Rule
    val mainDispatcherRule = MainDispatcherRule()

    private fun loadPlan() = CurriculumJsonParser().parse(
        listOf(
            File("app/src/main/assets/planData.json"),
            File("../app/src/main/assets/planData.json"),
            File("../../app/src/main/assets/planData.json")
        ).first { it.exists() }.readText(Charsets.UTF_8)
    )

    @Test
    fun homeViewModelComputesRealMetricsAndBackupRoundTrip() = runTest {
        val parsed = loadPlan()
        val repo = FakePlanoRepository(parsed)
        val viewModel = HomeViewModel(repo)

        repo.saveLessonProgress(LessonProgress(parsed.lessons[0].id, status = LessonStatus.CONCLUIDA))
        repo.saveLessonProgress(LessonProgress(parsed.lessons[1].id, status = LessonStatus.PARCIAL))

        val state = viewModel.uiState.first { it is UiState.Success } as UiState.Success
        assertThat(state.data.report.totalEncounters).isEqualTo(261)
        assertThat(state.data.report.completedEncounters).isEqualTo(1)
        assertThat(state.data.report.partialEncounters).isEqualTo(1)
        assertThat(state.data.weeklyGrid).isNotEmpty()

        val backupJson = repo.exportBackupJson("1.0.0")
        val freshRepo = FakePlanoRepository(parsed)
        val restored = freshRepo.restoreBackupJson(backupJson)
        assertThat(restored.isSuccess).isTrue()
        assertThat(restored.getOrThrow().lessonsRestored).isEqualTo(2)
    }
}
