package br.com.planoteologico2027

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import androidx.hilt.work.HiltWorkerFactory
import androidx.work.Configuration
import br.com.planoteologico2027.notifications.PlanoNotificationChannels
import dagger.hilt.android.HiltAndroidApp
import javax.inject.Inject

@HiltAndroidApp
class PlanoTeologicoApplication : Application(), Configuration.Provider {

    @Inject
    lateinit var workerFactory: HiltWorkerFactory

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder()
            .setWorkerFactory(workerFactory)
            .build()

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java) ?: return
            val channel = NotificationChannel(
                PlanoNotificationChannels.STUDY_REMINDERS_CHANNEL_ID,
                "Lembretes de Estudo e Devocional",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Lembretes locais configuráveis para devocionais, horários de estudo e avaliações do Plano Teológico 2027."
            }
            manager.createNotificationChannel(channel)
        }
    }
}
