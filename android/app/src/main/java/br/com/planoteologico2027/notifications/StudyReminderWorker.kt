package br.com.planoteologico2027.notifications

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import br.com.planoteologico2027.MainActivity
import br.com.planoteologico2027.R
import br.com.planoteologico2027.core.model.UserPreferences
import br.com.planoteologico2027.feature.settings.ReminderScheduler
import dagger.Binds
import dagger.Module
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import java.time.Duration
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton

object PlanoNotificationChannels {
    const val STUDY_REMINDERS_CHANNEL_ID = "plano_teologico_2027_reminders"
}

@HiltWorker
class StudyReminderWorker @AssistedInject constructor(
    @Assisted appContext: Context,
    @Assisted params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    companion object {
        const val KEY_TITLE = "title"
        const val KEY_BODY = "body"
        const val KEY_NOTIFICATION_ID = "notification_id"
    }

    override suspend fun doWork(): Result {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                applicationContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return Result.success()
        }

        val title = inputData.getString(KEY_TITLE) ?: "Plano Teológico 2027"
        val body = inputData.getString(KEY_BODY) ?: "Hora de dedicar-se ao seu plano de estudos."
        val notificationId = inputData.getInt(KEY_NOTIFICATION_ID, 2027)

        val intent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            applicationContext,
            notificationId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(
            applicationContext,
            PlanoNotificationChannels.STUDY_REMINDERS_CHANNEL_ID
        )
            .setSmallIcon(R.drawable.ic_notification_book)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        NotificationManagerCompat.from(applicationContext).notify(notificationId, notification)
        return Result.success()
    }
}

@Singleton
class WorkManagerReminderScheduler @Inject constructor(
    @ApplicationContext private val context: Context
) : ReminderScheduler {

    companion object {
        private const val WORK_DEVOTIONAL = "plano_reminder_devotional"
        private const val WORK_STUDY = "plano_reminder_study"
        private const val WORK_ASSIGNMENTS = "plano_reminder_assignments"
        private const val WORK_OVERDUE = "plano_reminder_overdue"
    }

    override fun rescheduleAll(preferences: UserPreferences) {
        val manager = WorkManager.getInstance(context)

        scheduleOrCancelDaily(
            manager = manager,
            uniqueName = WORK_DEVOTIONAL,
            enabled = preferences.devotionalReminderEnabled,
            hour = preferences.devotionalReminderHour,
            minute = preferences.devotionalReminderMinute,
            title = "Devocional diário — Plano 2027",
            body = "Reserve um momento para a leitura bíblica anual e meditação do dia.",
            notificationId = 1001
        )

        scheduleOrCancelDaily(
            manager = manager,
            uniqueName = WORK_STUDY,
            enabled = preferences.studyReminderEnabled,
            hour = preferences.studyReminderHour,
            minute = preferences.studyReminderMinute,
            title = "Horário de estudo — Plano 2027",
            body = "Prepare seu encontro acadêmico de 90 minutos e suas leituras prescritas.",
            notificationId = 1002
        )

        scheduleOrCancelDaily(
            manager = manager,
            uniqueName = WORK_ASSIGNMENTS,
            enabled = preferences.assignmentReminderEnabled,
            hour = 9,
            minute = 0,
            title = "Avaliações e entregas próximas",
            body = "Confira suas entregas agendadas e modelos de trabalho no Plano Teológico 2027.",
            notificationId = 1003
        )

        if (preferences.overdueReminderEnabled) {
            val request = PeriodicWorkRequestBuilder<StudyReminderWorker>(7, TimeUnit.DAYS)
                .setInputData(
                    workDataOf(
                        StudyReminderWorker.KEY_TITLE to "Revisão semanal de pendências",
                        StudyReminderWorker.KEY_BODY to "Verifique seus encontros ou leituras pendentes para manter o ritmo de 2027.",
                        StudyReminderWorker.KEY_NOTIFICATION_ID to 1004
                    )
                )
                .build()
            manager.enqueueUniquePeriodicWork(
                WORK_OVERDUE,
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
        } else {
            manager.cancelUniqueWork(WORK_OVERDUE)
        }
    }

    private fun scheduleOrCancelDaily(
        manager: WorkManager,
        uniqueName: String,
        enabled: Boolean,
        hour: Int,
        minute: Int,
        title: String,
        body: String,
        notificationId: Int
    ) {
        if (!enabled) {
            manager.cancelUniqueWork(uniqueName)
            return
        }
        val initialDelayMinutes = calculateInitialDelayMinutes(hour, minute)
        val request = PeriodicWorkRequestBuilder<StudyReminderWorker>(24, TimeUnit.HOURS)
            .setInitialDelay(initialDelayMinutes, TimeUnit.MINUTES)
            .setInputData(
                workDataOf(
                    StudyReminderWorker.KEY_TITLE to title,
                    StudyReminderWorker.KEY_BODY to body,
                    StudyReminderWorker.KEY_NOTIFICATION_ID to notificationId
                )
            )
            .build()
        manager.enqueueUniquePeriodicWork(
            uniqueName,
            ExistingPeriodicWorkPolicy.UPDATE,
            request
        )
    }

    private fun calculateInitialDelayMinutes(hour: Int, minute: Int): Long {
        val now = LocalDateTime.now()
        var target = now.withHour(hour.coerceIn(0, 23)).withMinute(minute.coerceIn(0, 59)).withSecond(0)
        if (!target.isAfter(now)) {
            target = target.plusDays(1)
        }
        return Duration.between(now, target).toMinutes().coerceAtLeast(1L)
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ReminderBindingsModule {
    @Binds
    @Singleton
    abstract fun bindReminderScheduler(impl: WorkManagerReminderScheduler): ReminderScheduler
}
