package br.com.planoteologico2027.feature.lessons

import br.com.planoteologico2027.core.common.CurriculumJsonParser
import br.com.planoteologico2027.core.model.LessonType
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
class LessonsViewModelTest {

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
    fun lessonsViewModelFilters261EncountersByTypeAndDiscipline() = runTest {
        val repo = FakePlanoRepository(loadPlan())
        val viewModel = LessonsViewModel(repo)

        val initial = viewModel.uiState.first { it is UiState.Success } as UiState.Success
        assertThat(initial.data.totalCount).isEqualTo(261)
        assertThat(initial.data.filteredCount).isEqualTo(261)

        viewModel.selectType(LessonType.REVISAO)
        val reviews = viewModel.uiState.first {
            it is UiState.Success && it.data.criteria.type == LessonType.REVISAO
        } as UiState.Success
        assertThat(reviews.data.filteredCount).isEqualTo(20)

        viewModel.clearFilters()
        viewModel.selectDiscipline("Grego bíblico")
        val greek = viewModel.uiState.first {
            it is UiState.Success && it.data.criteria.discipline == "Grego bíblico"
        } as UiState.Success
        assertThat(greek.data.filteredCount).isGreaterThan(0)
    }
}
