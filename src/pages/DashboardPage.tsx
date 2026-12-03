import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Heart,
  Layers,
  LibraryBig,
  Play,
  Repeat,
  Timer,
} from 'lucide-react';
import {
  TheologyActivityTimeline,
  TheologyAreaChart,
  TheologyBadge,
  TheologyBarChart,
  TheologyBentoGrid,
  TheologyBentoItem,
  TheologyButton,
  TheologyCard,
  TheologyDashboardHeader,
  TheologyHeatmap,
  TheologyHorizontalDisciplineChart,
  TheologyMetricCard,
  TheologyMultiRingChart,
  TheologyOutlinedButton,
  TheologyWeeklyGoal,
} from '../design-system/components';
import { SemanticIconBox } from '../design-system/icons';
import {
  assignments,
  books,
  disciplines,
  formatDate,
  lessons,
  todayISO,
  type Row,
} from '../lib/plan';
import type { ProgressRecord, StudySessionRecord, UserWebPreferences } from '../lib/db';
import {
  buildAnnualHeatmap,
  buildDisciplineBreakdown,
  buildPeriodActivitySeries,
  buildPlannedVsActualSeries,
  buildRealSparkline,
  type AnalyticsSnapshot,
  type ChartPeriod,
} from '../lib/studyEngines';

export type AppPage =
  | 'dashboard'
  | 'analytics'
  | 'disciplines'
  | 'calendar'
  | 'lessons'
  | 'devotional'
  | 'library'
  | 'indexes'
  | 'deliveries'
  | 'flashcards'
  | 'quizzes'
  | 'pomodoro'
  | 'notes'
  | 'journal'
  | 'favorites'
  | 'progress'
  | 'achievements'
  | 'preferences'
  | 'method'
  | 'backup'
  | 'settings'
  | 'gallery';

function contextualGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function formattedLongToday(): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function DashboardPage({
  prefs,
  analytics,
  records,
  studySessions,
  nextLesson,
  todayDevotional,
  onNavigate,
  onOpenDiscipline,
  onOpenLessonReader,
  onOpenDevotionalReader,
  onToggleDevotional,
}: {
  prefs: UserWebPreferences;
  analytics: AnalyticsSnapshot;
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  nextLesson: (Row & { id: string; date: string }) | undefined;
  todayDevotional: (Row & { id: string; date: string }) | undefined;
  onNavigate: (page: AppPage) => void;
  onOpenDiscipline: (discipline: string) => void;
  onOpenLessonReader: (lessonId: string) => void;
  onOpenDevotionalReader: (devId: string) => void;
  onToggleDevotional: (devId: string, completed: boolean) => void;
}) {
  const [period, setPeriod] = useState<ChartPeriod>('year');
  const today = todayISO();
  const displayName = prefs.displayName.trim() || 'estudante';

  const minimalLessons = useMemo(
    () =>
      lessons.map(l => ({
        id: l.id,
        date: l.date,
        discipline: String(l['Matéria'] ?? ''),
        type: String(l['Tipo'] ?? 'Aula'),
        topic: String(l['Tópico'] ?? ''),
      })),
    [],
  );

  const minimalBooks = useMemo(
    () => books.map(b => ({ id: b.id, discipline: String(b['Matéria'] ?? ''), title: String(b['Livro'] ?? '') })),
    [],
  );

  const minimalAssignments = useMemo(
    () =>
      assignments.map(a => ({
        id: a.id,
        date: a.date,
        discipline: String(a['Matéria'] ?? ''),
        title: String(a['Entrega ou avaliação'] ?? ''),
      })),
    [],
  );

  const plannedVsActual = useMemo(
    () => buildPlannedVsActualSeries(minimalLessons, records),
    [minimalLessons, records],
  );

  const periodActivity = useMemo(
    () =>
      buildPeriodActivitySeries({
        period,
        lessons: minimalLessons,
        records,
        studySessions,
        todayIso: today,
      }),
    [period, minimalLessons, records, studySessions, today],
  );

  const disciplineBreakdown = useMemo(
    () =>
      buildDisciplineBreakdown({
        disciplines,
        lessons: minimalLessons,
        books: minimalBooks,
        assignments: minimalAssignments,
        records,
        studySessions,
      }),
    [minimalLessons, minimalBooks, minimalAssignments, records, studySessions],
  );

  const heatmapDays = useMemo(
    () => buildAnnualHeatmap({ year: 2027, lessons: minimalLessons, records, studySessions }),
    [minimalLessons, records, studySessions],
  );

  // Real sparkline ONLY when enough history exists (never fabricate curves)
  const monthlyActualSparkline = useMemo(
    () => buildRealSparkline(plannedVsActual.map(p => p.actualMonthly), 2),
    [plannedVsActual],
  );

  const resumeLesson =
    (prefs.lastReadType === 'lesson' && prefs.lastReadId
      ? lessons.find(l => l.id === prefs.lastReadId)
      : undefined) ??
    nextLesson ??
    lessons[0];

  const devCompleted = todayDevotional
    ? Boolean(records[`devotional:${todayDevotional.id}`]?.payload.completed)
    : false;

  const readingPercent =
    analytics.totalLessons > 0 ? Math.round((analytics.completedReadings / analytics.totalLessons) * 100) : 0;
  const assignmentPercent =
    analytics.totalAssignments > 0
      ? Math.round((analytics.completedAssignments / analytics.totalAssignments) * 100)
      : 0;

  const upcomingDeliveries = useMemo(
    () =>
      assignments
        .filter(a => records[`assignment:${a.id}`]?.payload.status !== 'Sim')
        .slice(0, 5)
        .map(a => ({
          id: a.id,
          dateLabel: formatDate(a.date),
          title: String(a['Entrega ou avaliação'] ?? ''),
          subtitle: `${String(a['Matéria'] ?? '')} · ${String(a['Modelo (aba Modelos)'] ?? 'Avaliação')}`,
          tone: 'amber' as const,
          onClick: () => onNavigate('deliveries'),
        })),
    [records, onNavigate],
  );

  return (
    <div className="th-stack-md" data-testid="bento-dashboard-v4">
      {/* Compact Personalized Dashboard Header (Zero giant dark hero banner) */}
      <TheologyDashboardHeader
        greeting={contextualGreeting()}
        displayName={displayName}
        dateLabel={formattedLongToday()}
        initials={displayName}
        isPreStart={analytics.isPreStart}
        daysUntilStart={analytics.daysUntilStart}
        startDateLabel={formatDate(analytics.startDateIso)}
        continueLabel={analytics.completedLessons > 0 ? 'Continuar estudando' : 'Iniciar 1ª aula'}
        onContinue={() => resumeLesson && onOpenLessonReader(resumeLesson.id)}
        onOpenAnalytics={() => onNavigate('analytics')}
      />

      {/* Overdue Warning Banner (STRICTLY shown only when real overdue items exist) */}
      {(analytics.overdueLessonsCount > 0 || analytics.overdueAssignmentsCount > 0) && (
        <TheologyCard warning compact>
          <div className="th-between" style={{ flexWrap: 'wrap' }}>
            <div className="th-row" style={{ gap: 10 }}>
              <AlertTriangle size={18} style={{ color: 'var(--ds-warning-text)', flexShrink: 0 }} aria-hidden="true" />
              <div>
                <strong className="t-title-sm" style={{ color: 'var(--ds-warning-text)' }}>
                  Atividades pendentes no cronograma
                </strong>
                <p className="t-body-sm" style={{ color: 'var(--ds-text-primary)' }}>
                  {analytics.overdueLessonsCount} encontro(s) e {analytics.overdueAssignmentsCount} entrega(s) anteriores a {formatDate(today)}.
                </p>
              </div>
            </div>
            <TheologyOutlinedButton size="sm" onClick={() => onNavigate('calendar')}>
              Abrir calendário
            </TheologyOutlinedButton>
          </div>
        </TheologyCard>
      )}

      {/* ROW 1 (Above the Fold): Multi-Ring Progress (4 cols) + 4 Primary Clickable KPI Cards (8 cols) */}
      <TheologyBentoGrid>
        <TheologyBentoItem span={4}>
          <TheologyMultiRingChart
            title="Anéis de Formação 2027"
            subtitle="Progresso real integrado"
            centerValue={`${analytics.annualPercent}%`}
            centerLabel="Plano"
            rings={[
              {
                id: 'aulas',
                label: 'Aulas',
                current: analytics.completedLessons,
                total: analytics.totalLessons,
                percent: analytics.annualPercent,
                color: 'var(--ds-academic)',
                onClick: () => onNavigate('lessons'),
              },
              {
                id: 'devocionais',
                label: 'Devocionais',
                current: analytics.completedDevotionals,
                total: analytics.totalDevotionals,
                percent: analytics.devotionalPercent,
                color: 'var(--ds-devotional)',
                onClick: () => onNavigate('devotional'),
              },
              {
                id: 'entregas',
                label: 'Avaliações',
                current: analytics.completedAssignments,
                total: analytics.totalAssignments,
                percent: assignmentPercent,
                color: 'var(--ds-assessment)',
                onClick: () => onNavigate('deliveries'),
              },
              {
                id: 'leituras',
                label: 'Leituras',
                current: analytics.completedReadings,
                total: analytics.totalLessons,
                percent: readingPercent,
                color: 'var(--ds-library)',
                onClick: () => onNavigate('indexes'),
              },
            ]}
          />
        </TheologyBentoItem>

        <TheologyBentoItem span={8}>
          <div className="bento-kpi-2x2">
            <TheologyMetricCard
              label="Encontros concluídos"
              value={`${analytics.completedLessons}/${analytics.totalLessons}`}
              sublabel={`${analytics.completedRegularLessons}/${analytics.totalRegularLessons} aulas · ${analytics.completedReviews}/${analytics.totalReviews} revisões`}
              icon={<GraduationCap size={18} />}
              tone="blue"
              percent={analytics.annualPercent}
              sparkline={monthlyActualSparkline}
              onClick={() => onNavigate('lessons')}
            />
            <TheologyMetricCard
              label="Devocionais & Bíblia"
              value={`${analytics.completedDevotionals}/${analytics.totalDevotionals}`}
              sublabel={`${analytics.biblicalReadingPercent}% da leitura bíblica anual`}
              icon={<Heart size={18} />}
              tone="green"
              percent={analytics.devotionalPercent}
              onClick={() => onNavigate('devotional')}
            />
            <TheologyMetricCard
              label="Horas estudadas"
              value={`${analytics.totalStudyHours}h`}
              sublabel={`Meta semanal: ${(analytics.weeklyStudyMinutes / 60).toFixed(1)}h / ${(analytics.weeklyGoalMinutes / 60).toFixed(1)}h (${analytics.weeklyGoalPercent}%)`}
              icon={<Timer size={18} />}
              tone="amber"
              percent={analytics.weeklyGoalPercent}
              onClick={() => onNavigate('pomodoro')}
            />
            <TheologyMetricCard
              label="Sequência de estudos"
              value={`${analytics.studyStreakDays} dia(s)`}
              sublabel={`Maior sequência registrada: ${analytics.longestStreakDays} dia(s)`}
              icon={<Flame size={18} />}
              tone="orange"
              onClick={() => onNavigate('analytics')}
            />
          </div>
        </TheologyBentoItem>

        {/* ROW 2: Secondary 6-card KPI Strip completing all 14 real indicators */}
        <TheologyBentoItem span={12}>
          <div className="bento-kpi-strip" aria-label="Indicadores complementares">
            <TheologyMetricCard
              compact
              label="Aulas regulares"
              value={`${analytics.completedRegularLessons}/${analytics.totalRegularLessons}`}
              sublabel="Cronograma regular"
              icon={<BookOpen size={15} />}
              tone="blue"
              onClick={() => onNavigate('lessons')}
            />
            <TheologyMetricCard
              compact
              label="Revisões"
              value={`${analytics.completedReviews}/${analytics.totalReviews}`}
              sublabel="Encontros de síntese"
              icon={<Repeat size={15} />}
              tone="navy"
              onClick={() => onNavigate('lessons')}
            />
            <TheologyMetricCard
              compact
              label="Obras bibliográficas"
              value={`${analytics.completedBooks}/${analytics.totalBooks}`}
              sublabel={`${analytics.inProgressBooks} em andamento`}
              icon={<LibraryBig size={15} />}
              tone="purple"
              onClick={() => onNavigate('library')}
            />
            <TheologyMetricCard
              compact
              label="Entregas realizadas"
              value={`${analytics.completedAssignments}/${analytics.totalAssignments}`}
              sublabel="Avaliações oficiais"
              icon={<ClipboardCheck size={15} />}
              tone="amber"
              onClick={() => onNavigate('deliveries')}
            />
            <TheologyMetricCard
              compact
              label="Média avaliações"
              value={analytics.averageAssignmentGrade !== null ? analytics.averageAssignmentGrade.toFixed(1) : '—'}
              sublabel={
                analytics.gradedAssignmentsCount > 0
                  ? `${analytics.gradedAssignmentsCount} nota(s) lançada(s)`
                  : 'Sem notas lançadas'
              }
              icon={<Award size={15} />}
              tone="gold"
              onClick={() => onNavigate('deliveries')}
            />
            <TheologyMetricCard
              compact
              label="Flashcards hoje"
              value={analytics.dueFlashcardsCount}
              sublabel="Revisão SM-2 pendente"
              icon={<Layers size={15} />}
              tone="green"
              onClick={() => onNavigate('flashcards')}
            />
          </div>
        </TheologyBentoItem>

        {/* ROW 3: Planned vs Actual Area Chart (7 cols) + Today's Spotlight Actions (5 cols) */}
        <TheologyBentoItem span={7}>
          <TheologyAreaChart data={plannedVsActual} isPreStart={analytics.isPreStart} />
        </TheologyBentoItem>

        <TheologyBentoItem span={5}>
          <div className="th-stack-md" style={{ height: '100%' }}>
            {/* Next Lesson Spotlight */}
            {nextLesson && (
              <section className="th-chart-card" style={{ flex: 1 }} aria-label="Próximo encontro acadêmico">
                <div className="th-between">
                  <div className="th-row" style={{ gap: 10 }}>
                    <SemanticIconBox tone="blue" size="sm">
                      <GraduationCap size={16} />
                    </SemanticIconBox>
                    <div>
                      <span className="t-label-sm" style={{ color: 'var(--ds-academic)' }}>
                        PRÓXIMO ENCONTRO · {formatDate(nextLesson.date)}
                      </span>
                      <h3 className="t-title-md">{String(nextLesson['Tópico'] ?? '')}</h3>
                    </div>
                  </div>
                  <TheologyBadge tone="primary">{String(nextLesson['Tipo'] ?? 'Aula')}</TheologyBadge>
                </div>
                <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  <strong>{String(nextLesson['Matéria'] ?? '')}</strong> · {String(nextLesson['Texto bíblico-base'] ?? '')}
                </p>
                <div className="th-between" style={{ marginTop: 'auto' }}>
                  <span className="t-label-sm tabular-nums" style={{ color: 'var(--ds-text-muted)' }}>
                    {String(nextLesson['Horário'] ?? '19:30–21:00')}
                  </span>
                  <div className="th-row" style={{ gap: 8 }}>
                    <TheologyButton size="sm" variant="ghost" onClick={() => onNavigate('lessons')}>
                      Ver 261 <ArrowUpRight size={13} />
                    </TheologyButton>
                    <TheologyButton size="sm" icon={<Play size={13} />} onClick={() => onOpenLessonReader(nextLesson.id)}>
                      Abrir aula
                    </TheologyButton>
                  </div>
                </div>
              </section>
            )}

            {/* Today's Devotional Spotlight (NEVER exposes private journal reflections) */}
            {todayDevotional && (
              <section className="th-chart-card" style={{ flex: 1 }} aria-label="Devocional do dia">
                <div className="th-between">
                  <div className="th-row" style={{ gap: 10 }}>
                    <SemanticIconBox tone="green" size="sm">
                      <Heart size={16} />
                    </SemanticIconBox>
                    <div>
                      <span className="t-label-sm" style={{ color: 'var(--ds-devotional)' }}>
                        DEVOCIONAL · {formatDate(todayDevotional.date)}
                      </span>
                      <h3 className="t-title-md">
                        {String(todayDevotional['Leitura bíblica anual (ordem canônica)'] ?? '')}
                      </h3>
                    </div>
                  </div>
                  <TheologyBadge tone={devCompleted ? 'success' : 'neutral'}>
                    {devCompleted ? 'Concluído' : 'Pendente'}
                  </TheologyBadge>
                </div>
                <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  {String(todayDevotional['Leitura devocional'] ?? '')}
                </p>
                <div className="th-between" style={{ marginTop: 'auto' }}>
                  <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>
                    {String(todayDevotional['Bloco do mês'] ?? '')}
                  </span>
                  <div className="th-row" style={{ gap: 8 }}>
                    <TheologyOutlinedButton
                      size="sm"
                      icon={devCompleted ? <CheckCircle2 size={14} /> : <Heart size={14} />}
                      onClick={() => onToggleDevotional(todayDevotional.id, !devCompleted)}
                    >
                      {devCompleted ? 'Feito' : 'Concluir'}
                    </TheologyOutlinedButton>
                    <TheologyButton size="sm" onClick={() => onOpenDevotionalReader(todayDevotional.id)}>
                      Ler
                    </TheologyButton>
                  </div>
                </div>
              </section>
            )}
          </div>
        </TheologyBentoItem>

        {/* ROW 4: Horizontal Discipline Progress (6 cols) + Grouped Period Activity (6 cols) */}
        <TheologyBentoItem span={6}>
          <TheologyHorizontalDisciplineChart
            items={disciplineBreakdown}
            onSelectDiscipline={onOpenDiscipline}
          />
        </TheologyBentoItem>

        <TheologyBentoItem span={6}>
          <TheologyBarChart
            data={periodActivity}
            period={period}
            onPeriodChange={setPeriod}
          />
        </TheologyBentoItem>

        {/* ROW 5: Annual GitHub Heatmap (8 cols) + Weekly Goal & Upcoming Deliveries (4 cols) */}
        <TheologyBentoItem span={8}>
          <TheologyHeatmap days={heatmapDays} year={2027} />
        </TheologyBentoItem>

        <TheologyBentoItem span={4}>
          <div className="th-stack-md" style={{ height: '100%' }}>
            <TheologyWeeklyGoal
              weeklyMinutes={analytics.weeklyStudyMinutes}
              goalMinutes={analytics.weeklyGoalMinutes}
              streakDays={analytics.studyStreakDays}
              longestStreakDays={analytics.longestStreakDays}
              onOpenFocus={() => onNavigate('pomodoro')}
            />
            <TheologyActivityTimeline
              title="Próximas entregas oficiais"
              items={upcomingDeliveries.slice(0, 3)}
              emptyLabel="Todas as 38 entregas concluídas."
            />
          </div>
        </TheologyBentoItem>
      </TheologyBentoGrid>
    </div>
  );
}

export { BookOpen, CalendarDays };
