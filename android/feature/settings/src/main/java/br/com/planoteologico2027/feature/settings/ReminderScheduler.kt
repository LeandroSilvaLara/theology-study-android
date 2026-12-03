package br.com.planoteologico2027.feature.settings

import br.com.planoteologico2027.core.model.UserPreferences

/**
 * Interface de agendamento de lembretes locais implementada via WorkManager no módulo :app.
 */
interface ReminderScheduler {
    fun rescheduleAll(preferences: UserPreferences)
}
