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
  Plus,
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
  formatDate,
  todayISO,
  type Row,
} from '../lib/plan';
import type {
  AcademicPlanRecord,
  ProgressRecord,
  StudySessionRecord,
  SubjectBookCrossRef,
  SubjectRecord,
  UserWebPreferences,
} from '../lib/db';
import type {
  UnifiedAssignmentItem,
  UnifiedBookItem,
  UnifiedLessonItem,
} from '../lib/planEngine';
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
  | 'plans'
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
  activePlan,
  planSubjects,
  planLessons,
  planAssignments,
  catalogBooks,
  subjectBooks,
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
  onQuickNewBook,
  onQuickNewSubject,
  onQuickNewLesson,
  onQuickNewAssignment,
}: {
  activePlan: AcademicPlanRecord;
  planSubjects: SubjectRecord[];
  planLessons: UnifiedLessonItem[];
  planAssignments: UnifiedAssignmentItem[];
  catalogBooks: UnifiedBookItem[];
  subjectBooks: SubjectBookCrossRef[];
  prefs: UserWebPreferences;
  analytics: AnalyticsSnapshot;
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  nextLesson: UnifiedLessonItem | undefined;
  todayDevotional: (Row & { id: string; date: string }) | undefined;
  onNavigate: (page: AppPage) => void;
  onOpenDiscipline: (discipline: string) => void;
  onOpenLessonReader: (lessonId: string) => void;
  onOpenDevotionalReader: (devId: string) => void;
  onToggleDevotional: (devId: string, completed: boolean) => void;
  onQuickNewBook?: () => void;
  onQuickNewSubject?: () => void;
  onQuickNewLesson?: () => void;
  onQuickNewAssignment?: () => void;
}) {
  const [period, setPeriod] = useState<ChartPeriod>('year');
  const today = todayISO();
  const displayName = prefs.displayName.trim() || 'estudante';

  const disciplineNames = useMemo(
    () =>
      planSubjects
        .filter(s => !s.deletedAt && s.status !== 'archived')
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(s => s.name),
    [planSubjects],
  );

  const minimalLessons = useMemo(
    () =>
      planLessons.map(l => ({
        id: l.id,
        date: l.date,
        discipline: l.discipline,
        type: l.type,
        topic: l.topic,
      })),
    [planLessons],
  );

  const minimalBooks = useMemo(() => {
    const planSubjectById = new Map(planSubjects.map(s => [s.id, s]));
    const bookById = new Map(catalogBooks.map(b => [b.id, b]));
    const list: Array<{ id: string; discipline: string; title: string }> = [];
    const seen = new Set<string>();

    for (const ref of subjectBooks) {
      if (ref.deletedAt || ref.academicPlanId !== activePlan.id) continue;
      const subj = planSubjectById.get(ref.subjectId);
      const book = bookById.get(ref.bookId);
      if (!subj || !book) continue;
      const key = `${subj.name}::${book.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push({ id: book.id, discipline: subj.name, title: book.title });
      }
    }

    if (activePlan.origin === 'official_2027') {
      for (const b of catalogBooks) {
        if (!b.isOfficial || b.archived) continue;
        const key = `${b.disciplineLabel}::${b.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({ id: b.id, discipline: b.disciplineLabel, title: b.title });
        }
      }
    }
    return list;
  }, [activePlan.id, activePlan.origin, catalogBooks, planSubjects, subjectBooks]);

  const minimalAssignments = useMemo(
    () =>
      planAssignments.map(a => ({
        id: a.id,
        date: a.date,
        discipline: a.discipline,
        title: a.title,
      })),
    [planAssignments],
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
        planYear: activePlan.year,
      }),
    [period, minimalLessons, records, studySessions, today, activePlan.year],
  );

  const disciplineBreakdown = useMemo(
    () =>
      buildDisciplineBreakdown({
        disciplines: disciplineNames,
        lessons: minimalLessons,
        books: minimalBooks,
        assignments: minimalAssignments,
        records,
        studySessions,
      }),
    [disciplineNames, minimalLessons, minimalBooks, minimalAssignments, records, studySessions],
  );

  const heatmapDays = useMemo(
    () => buildAnnualHeatmap({ year: activePlan.year, lessons: minimalLessons, records, studySessions }),
    [activePlan.year, minimalLessons, records, studySessions],
  );

  // Real sparkline ONLY when enough history exists (never fabricate curves)
  const monthlyActualSparkline = useMemo(
    () => buildRealSparkline(plannedVsActual.map(p => p.actualMonthly), 2),
    [plannedVsActual],
  );

  const resumeLesson =
    (prefs.lastReadType === 'lesson' && prefs.lastReadId
      ? planLessons.find(l => l.id === prefs.lastReadId)
      : undefined) ??
    nextLesson ??
    planLessons[0];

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
      planAssignments
        .filter(a => records[`assignment:${a.id}`]?.payload.status !== 'Sim')
        .slice(0, 5)
        .map(a => ({
          id: a.id,
          dateLabel: formatDate(a.date),
          title: a.title,
          subtitle: `${a.discipline}${a.weight ? ` · ${a.weight}` : ''}`,
          tone: 'amber' as const,
          onClick: () => onNavigate('deliveries'),
        })),
    [planAssignments, records, onNavigate],
  );

  return (
    <div className="th-stack-md" data-testid="bento-dashboard-v4">
      {/* Compact Personalized Dashboard Header */}
      <TheologyDashboardHeader
        greeting={contextualGreeting()}
        displayName={displayName}
        dateLabel={formattedLongToday()}
        planLabel={activePlan.title}
        initials={displayName}
        isPreStart={analytics.isPreStart}
        daysUntilStart={analytics.daysUntilStart}
        startDateLabel={formatDate(analytics.startDateIso)}
        continueLabel={
          planLessons.length === 0
            ? 'Configurar disciplinas'
            : analytics.completedLessons > 0
              ? 'Continuar estudando'
              : 'Iniciar 1ª aula'
        }
        onContinue={() =>
          resumeLesson ? onOpenLessonReader(resumeLesson.id) : onNavigate('disciplines')
        }
        onOpenAnalytics={() => onNavigate('analytics')}
      />

      {/* Quick Action Shortcuts (Mobile & Desktop 1-click access) */}
      {(onQuickNewBook || onQuickNewSubject || onQuickNewLesson || onQuickNewAssignment) && (
        <section
          aria-label="Atalhos rápidos de criação"
          data-testid="home-quick-actions"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            borderRadius: 14,
            background: 'var(--ds-surface)',
            border: '1px solid var(--ds-border-subtle)',
          }}
        >
          <span className="th-eyebrow" style={{ marginRight: 4 }}>
            ATALHOS RÁPIDOS
          </span>
          {onQuickNewBook && (
            <TheologyOutlinedButton size="sm" icon={<Plus size={14} />} data-testid="quick-new-book" onClick={onQuickNewBook}>
              Novo livro
            </TheologyOutlinedButton>
          )}
          {onQuickNewSubject && (
            <TheologyOutlinedButton size="sm" icon={<Plus size={14} />} data-testid="quick-new-subject" onClick={onQuickNewSubject}>
              Nova disciplina
            </TheologyOutlinedButton>
          )}
          {onQuickNewLesson && (
            <TheologyOutlinedButton size="sm" icon={<Plus size={14} />} data-testid="quick-new-lesson" onClick={onQuickNewLesson}>
              Nova aula
            </TheologyOutlinedButton>
          )}
          {onQuickNewAssignment && (
            <TheologyOutlinedButton size="sm" icon={<Plus size={14} />} data-testid="quick-new-assignment" onClick={onQuickNewAssignment}>
              Nova avaliação
            </TheologyOutlinedButton>
          )}
        </section>
      )}

      {/* Helpful empty-plan guidance when user creates a brand new custom plan */}
      {planLessons.length === 0 && (
        <TheologyCard highlighted compact>
          <div className="th-between" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong className="t-title-sm" style={{ display: 'block' }}>
                {activePlan.title} ({activePlan.year}) pronto para personalização
              </strong>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                Cadastre suas disciplinas, associe livros da biblioteca e planeje suas aulas. Todos os indicadores e gráficos serão calculados dinamicamente a partir deste plano.
              </p>
            </div>
            <div className="th-row-wrap" style={{ gap: 8 }}>
              <TheologyButton size="sm" onClick={() => onNavigate('disciplines')}>
                Ir para Minhas disciplinas
              </TheologyButton>
              <TheologyOutlinedButton size="sm" onClick={() => onNavigate('plans')}>
                Gerenciar planos
              </TheologyOutlinedButton>
            </div>
          </div>
        </TheologyCard>
      )}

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
            title={`Anéis de Formação ${activePlan.year}`}
            subtitle="Progresso real integrado"
            centerValue={`${analytics.annualPercent}%`}
            centerLabel={`Plano ${activePlan.year}`}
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
                onClick: () => onNavigate('library'),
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
              sublabel={
                analytics.totalDevotionals > 0
                  ? `${analytics.biblicalReadingPercent}% da leitura bíblica anual`
                  : 'Plano devocional não incluído neste ciclo'
              }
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

        {/* ROW 2: Secondary 6-card KPI Strip */}
        <TheologyBentoItem span={12}>
          <div className="bento-kpi-strip" aria-label="Indicadores complementares">
            <TheologyMetricCard
              compact
              label="Aulas regulares"
              value={`${analytics.completedRegularLessons}/${analytics.totalRegularLessons}`}
              sublabel={`Ciclo ${activePlan.year}`}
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
              sublabel={activePlan.origin === 'official_2027' ? 'Avaliações oficiais' : `Avaliações ${activePlan.year}`}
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
            {nextLesson ? (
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
                      <h3 className="t-title-md">{nextLesson.topic}</h3>
                    </div>
                  </div>
                  <TheologyBadge tone="primary">{nextLesson.type}</TheologyBadge>
                </div>
                <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  <strong>{nextLesson.discipline}</strong>
                  {nextLesson.scripture ? ` · ${nextLesson.scripture}` : ''}
                </p>
                <div className="th-between" style={{ marginTop: 'auto' }}>
                  <span className="t-label-sm tabular-nums" style={{ color: 'var(--ds-text-muted)' }}>
                    {nextLesson.timeSlot || '19:30–21:00'}
                  </span>
                  <div className="th-row" style={{ gap: 8 }}>
                    <TheologyButton size="sm" variant="ghost" onClick={() => onNavigate('lessons')}>
                      Ver {planLessons.length} <ArrowUpRight size={13} />
                    </TheologyButton>
                    <TheologyButton size="sm" icon={<Play size={13} />} onClick={() => onOpenLessonReader(nextLesson.id)}>
                      Abrir aula
                    </TheologyButton>
                  </div>
                </div>
              </section>
            ) : (
              <section className="th-chart-card" style={{ flex: 1 }}>
                <h3 className="t-title-md">Nenhuma aula agendada em {activePlan.year}</h3>
                <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Crie aulas nas suas disciplinas para vê-las aqui e no calendário acadêmico.
                </p>
                <div style={{ marginTop: 'auto' }}>
                  <TheologyButton size="sm" onClick={() => onNavigate('disciplines')}>
                    Planejar aula
                  </TheologyButton>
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
          <TheologyHeatmap days={heatmapDays} year={activePlan.year} />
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
              title={`Próximas entregas (${activePlan.year})`}
              items={upcomingDeliveries.slice(0, 3)}
              emptyLabel={
                planAssignments.length === 0
                  ? 'Nenhuma entrega cadastrada neste plano.'
                  : `Todas as ${planAssignments.length} entregas concluídas.`
              }
            />
          </div>
        </TheologyBentoItem>
      </TheologyBentoGrid>
    </div>
  );
}

export { BookOpen, CalendarDays };
