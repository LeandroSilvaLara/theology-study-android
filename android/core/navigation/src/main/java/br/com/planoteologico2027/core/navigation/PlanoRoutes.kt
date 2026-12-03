package br.com.planoteologico2027.core.navigation

import kotlinx.serialization.Serializable

/**
 * Rotas tipadas para Navigation Compose 2.8+.
 * Cinco destinos principais na barra inferior + rotas secundárias e módulos EdTech.
 */
object PlanoRoutes {

    // Fluxo opcional de boas-vindas
    @Serializable data object Onboarding

    // 5 Destinos da barra inferior / rail
    @Serializable data object Home
    @Serializable data object Studies
    @Serializable data object Devotional
    @Serializable data object Library
    @Serializable data object Profile

    // Rotas secundárias e EdTech
    @Serializable data class LessonDetail(val lessonId: String)
    @Serializable data class DevotionalReader(val devotionalId: String)
    @Serializable data object Calendar
    @Serializable data object Assignments
    @Serializable data class Notes(val entityType: String? = null, val entityId: String? = null, val entityLabel: String? = null)
    @Serializable data object ProgressReport
    @Serializable data object MethodAndSources
    @Serializable data object AcademicModels
    @Serializable data object StudyMode
    @Serializable data object Flashcards
    @Serializable data object Quizzes
}
