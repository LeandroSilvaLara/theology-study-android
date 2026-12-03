package br.com.planoteologico2027.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import br.com.planoteologico2027.MainActivity
import br.com.planoteologico2027.core.common.ExcelDateConverter
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.model.LessonStatus
import dagger.hilt.EntryPoint
import dagger.hilt.InstallIn
import dagger.hilt.android.EntryPointAccessors
import dagger.hilt.components.SingletonComponent
import kotlinx.coroutines.flow.first
import java.time.LocalDate

/**
 * EntryPoint Hilt para leitura segura de resumo curricular no widget Glance.
 * Por privacidade, o widget exibe EXCLUSIVAMENTE dados curriculares e contadores agregados:
 * nunca carrega nem renderiza notas privadas, diário devocional ou pedidos de oração.
 */
@EntryPoint
@InstallIn(SingletonComponent::class)
interface PlanoWidgetEntryPoint {
    fun repository(): PlanoRepository
}

data class WidgetStudySnapshot(
    val nextLessonTitle: String,
    val nextLessonSubtitle: String,
    val devotionalReference: String,
    val progressSummary: String
)

class PlanoStudyGlanceWidget : GlanceAppWidget() {

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val snapshot = runCatching {
            val entryPoint = EntryPointAccessors.fromApplication(
                context.applicationContext,
                PlanoWidgetEntryPoint::class.java
            )
            val repo = entryPoint.repository()
            val today = LocalDate.now()
            val lessons = repo.observeLessonsWithProgress().first()
            val devotionals = repo.observeDevotionalsWithProgress().first()

            val nextLesson = lessons.firstOrNull {
                it.progress.status != LessonStatus.CONCLUIDA && !it.lesson.date.isBefore(today)
            } ?: lessons.firstOrNull { it.progress.status != LessonStatus.CONCLUIDA }
                ?: lessons.firstOrNull()

            val todayDevotional = devotionals.firstOrNull {
                it.devotional.date.monthValue == today.monthValue &&
                    it.devotional.date.dayOfMonth == today.dayOfMonth
            } ?: devotionals.firstOrNull()

            val completedLessons = lessons.count { it.progress.status == LessonStatus.CONCLUIDA }
            val percent = if (lessons.isEmpty()) 0 else (completedLessons * 100) / lessons.size

            WidgetStudySnapshot(
                nextLessonTitle = nextLesson?.lesson?.topic ?: "Plano Teológico 2027",
                nextLessonSubtitle = nextLesson?.let {
                    "${it.lesson.discipline} · ${ExcelDateConverter.formatBrDate(it.lesson.date)}"
                } ?: "Abra o aplicativo para iniciar",
                devotionalReference = todayDevotional?.devotional?.annualBibleReading
                    ?: "Devocional 2027",
                progressSummary = "$completedLessons/${lessons.size} encontros ($percent%)"
            )
        }.getOrElse {
            WidgetStudySnapshot(
                nextLessonTitle = "Plano Teológico 2027",
                nextLessonSubtitle = "Toque para continuar seus estudos",
                devotionalReference = "Leitura bíblica diária",
                progressSummary = "Modo offline ativo"
            )
        }

        provideContent {
            GlanceTheme {
                PlanoStudyWidgetContent(snapshot)
            }
        }
    }
}

@Composable
private fun PlanoStudyWidgetContent(snapshot: WidgetStudySnapshot) {
    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(GlanceTheme.colors.surface)
            .cornerRadius(16.dp)
            .padding(14.dp)
            .clickable(actionStartActivity<MainActivity>()),
        verticalAlignment = Alignment.Top,
        horizontalAlignment = Alignment.Start
    ) {
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "PLANO TEOLÓGICO 2027",
                style = TextStyle(
                    color = GlanceTheme.colors.primary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                ),
                maxLines = 1
            )
        }
        Spacer(modifier = GlanceModifier.height(6.dp))
        Text(
            text = snapshot.nextLessonTitle,
            style = TextStyle(
                color = GlanceTheme.colors.onSurface,
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold
            ),
            maxLines = 2
        )
        Spacer(modifier = GlanceModifier.height(2.dp))
        Text(
            text = snapshot.nextLessonSubtitle,
            style = TextStyle(
                color = GlanceTheme.colors.onSurfaceVariant,
                fontSize = 12.sp
            ),
            maxLines = 1
        )
        Spacer(modifier = GlanceModifier.height(8.dp))
        Text(
            text = "Devocional: ${snapshot.devotionalReference}",
            style = TextStyle(
                color = GlanceTheme.colors.secondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            ),
            maxLines = 1
        )
        Spacer(modifier = GlanceModifier.height(6.dp))
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = snapshot.progressSummary,
                style = TextStyle(
                    color = GlanceTheme.colors.onSurfaceVariant,
                    fontSize = 11.sp
                ),
                maxLines = 1,
                modifier = GlanceModifier.defaultWeight()
            )
            Text(
                text = "Continuar →",
                style = TextStyle(
                    color = GlanceTheme.colors.primary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                ),
                maxLines = 1
            )
        }
    }
}

class PlanoStudyWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = PlanoStudyGlanceWidget()
}
