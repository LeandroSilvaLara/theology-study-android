import { useMemo, useState } from 'react';
import {
  Award,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  GraduationCap,
  Heart,
  Layers,
} from 'lucide-react';
import {
  TheologyAreaChart,
  TheologyBarChart,
  TheologyBentoGrid,
  TheologyBentoItem,
  TheologyBiblicalProgressChart,
  TheologyButton,
  TheologyDistributionChart,
  TheologyHeatmap,
  TheologyHorizontalDisciplineChart,
  TheologyLineChart,
  TheologyMetricCard,
  TheologyMultiRingChart,
  TheologyOutlinedButton,
  TheologySectionHeader,
  TheologyWeeklyGoal,
} from '../design-system/components';
import { todayISO, type Row } from '../lib/plan';
import type {
  AcademicPlanRecord,
  FlashcardRecord,
  ProgressRecord,
  StudySessionRecord,
  SubjectBookCrossRef,
  SubjectRecord,
} from '../lib/db';
import type {
  UnifiedAssignmentItem,
  UnifiedBookItem,
  UnifiedLessonItem,
} from '../lib/planEngine';
import {
  buildAnnualHeatmap,
  buildBiblicalReadingProgress,
  buildDisciplineBreakdown,
  buildGradeEvolution,
  buildPeriodActivitySeries,
  buildPlannedVsActualSeries,
  buildStudyDistribution,
  type AnalyticsSnapshot,
  type ChartPeriod,
} from '../lib/studyEngines';

export function AnalyticsPage({
  activePlan,
  planSubjects,
  planLessons,
  planAssignments,
  planDevotionals,
  catalogBooks,
  subjectBooks,
  analytics,
  records,
  studySessions,
  flashcards,
  onSelectDiscipline,
  onOpenFocus,
  onExportJson,
  onExportCsv,
  onExportMarkdown,
}: {
  activePlan: AcademicPlanRecord;
  planSubjects: SubjectRecord[];
  planLessons: UnifiedLessonItem[];
  planAssignments: UnifiedAssignmentItem[];
  planDevotionals: Array<Row & { id: string; date: string }>;
  catalogBooks: UnifiedBookItem[];
  subjectBooks: SubjectBookCrossRef[];
  analytics: AnalyticsSnapshot;
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  flashcards: FlashcardRecord[];
  onSelectDiscipline: (discipline: string) => void;
  onOpenFocus: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onExportMarkdown: () => void;
}) {
  const [period, setPeriod] = useState<ChartPeriod>('year');
  const [disciplineFilter, setDisciplineFilter] = useState('Todas');
  const today = todayISO();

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
    const subjById = new Map(planSubjects.map(s => [s.id, s]));
    const bookById = new Map(catalogBooks.map(b => [b.id, b]));
    const list: Array<{ id: string; discipline: string; title: string }> = [];
    const seen = new Set<string>();
    for (const ref of subjectBooks) {
      if (ref.deletedAt || ref.academicPlanId !== activePlan.id) continue;
      const subj = subjById.get(ref.subjectId);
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

  const minimalDevotionals = useMemo(
    () =>
      planDevotionals.map(d => ({
        id: d.id,
        date: d.date,
        bibleReading: String(d['Leitura bíblica anual (ordem canônica)'] ?? ''),
      })),
    [planDevotionals],
  );

  const activeFilter = disciplineFilter !== 'Todas' && !disciplineNames.includes(disciplineFilter) ? 'Todas' : disciplineFilter;

  const filteredLessons = useMemo(
    () => (activeFilter === 'Todas' ? minimalLessons : minimalLessons.filter(l => l.discipline === activeFilter)),
    [minimalLessons, activeFilter],
  );

  const periodData = useMemo(
    () =>
      buildPeriodActivitySeries({
        period,
        lessons: minimalLessons,
        records,
        studySessions,
        todayIso: today,
        disciplineFilter: activeFilter,
        planYear: activePlan.year,
      }),
    [period, minimalLessons, records, studySessions, today, activeFilter, activePlan.year],
  );

  const plannedVsActual = useMemo(
    () => buildPlannedVsActualSeries(filteredLessons, records),
    [filteredLessons, records],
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

  const distribution = useMemo(
    () => buildStudyDistribution({ studySessions, records }),
    [studySessions, records],
  );

  const heatmap = useMemo(
    () => buildAnnualHeatmap({ year: activePlan.year, lessons: minimalLessons, records, studySessions }),
    [activePlan.year, minimalLessons, records, studySessions],
  );

  const grades = useMemo(
    () => buildGradeEvolution(minimalAssignments, records),
    [minimalAssignments, records],
  );

  const biblical = useMemo(
    () => buildBiblicalReadingProgress(minimalDevotionals, records),
    [minimalDevotionals, records],
  );

  const reviewedFlashcards = flashcards.filter(f => f.repetitions > 0).length;
  const readingPercent =
    analytics.totalLessons > 0 ? Math.round((analytics.completedReadings / analytics.totalLessons) * 100) : 0;
  const assignmentPercent =
    analytics.totalAssignments > 0
      ? Math.round((analytics.completedAssignments / analytics.totalAssignments) * 100)
      : 0;

  return (
    <div className="th-stack-lg" data-testid="analytics-page-v4">
      <TheologySectionHeader
        eyebrow={`CENTRAL ANALÍTICA · ${activePlan.title.toUpperCase()}`}
        title="Minha evolução"
        description={`Acompanhamento dinâmico de progresso (${activePlan.year}), constância diária, distribuição de horas, leitura bíblica e avaliações — 100% derivado dos seus registros reais.`}
        action={
          <div className="th-row-wrap" style={{ gap: 8 }}>
            <select
              className="th-select"
              style={{ width: 'auto', minHeight: 36, fontSize: '0.82rem' }}
              aria-label="Filtrar gráficos por disciplina"
              value={activeFilter}
              onChange={e => setDisciplineFilter(e.target.value)}
            >
              <option value="Todas">Todas as disciplinas</option>
              {disciplineNames.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <TheologyOutlinedButton size="sm" icon={<FileSpreadsheet size={14} />} onClick={onExportCsv}>
              CSV
            </TheologyOutlinedButton>
            <TheologyOutlinedButton size="sm" icon={<FileText size={14} />} onClick={onExportMarkdown}>
              Markdown
            </TheologyOutlinedButton>
            <TheologyButton size="sm" icon={<Download size={14} />} onClick={onExportJson}>
              Backup JSON
            </TheologyButton>
          </div>
        }
      />

      {/* Top Executive KPI Row */}
      <div className="ds-grid-4">
        <TheologyMetricCard
          label="Encontros concluídos"
          value={`${analytics.completedLessons}/${analytics.totalLessons}`}
          sublabel={`${analytics.annualPercent}% concluído (${analytics.completedRegularLessons} aulas + ${analytics.completedReviews} revisões)`}
          icon={<GraduationCap size={18} />}
          tone="blue"
          percent={analytics.annualPercent}
        />
        <TheologyMetricCard
          label="Horas acumuladas"
          value={`${analytics.totalStudyHours}h`}
          sublabel={`${studySessions.length} sessão(ões) Pomodoro/foco`}
          icon={<Clock size={18} />}
          tone="amber"
          percent={analytics.weeklyGoalPercent}
        />
        <TheologyMetricCard
          label="Média das avaliações"
          value={analytics.averageAssignmentGrade !== null ? analytics.averageAssignmentGrade.toFixed(1) : '—'}
          sublabel={
            analytics.gradedAssignmentsCount > 0
              ? `Baseado em ${analytics.gradedAssignmentsCount} nota(s) registrada(s)`
              : 'Nenhuma nota registrada ainda'
          }
          icon={<Award size={18} />}
          tone="gold"
        />
        <TheologyMetricCard
          label="Retenção SM-2 & Ritmo"
          value={`${reviewedFlashcards}/${flashcards.length}`}
          sublabel={`Sequência: ${analytics.studyStreakDays}d · Máx: ${analytics.longestStreakDays}d`}
          icon={<Layers size={18} />}
          tone="purple"
        />
      </div>

      {/* Full 8-Chart Analytical Bento Grid */}
      <TheologyBentoGrid>
        {/* Chart 1: Grouped Bars (Hours, Lessons, Readings) */}
        <TheologyBentoItem span={7}>
          <TheologyBarChart
            title="1. Atividade por Período (Horas, Aulas e Leituras)"
            data={periodData}
            period={period}
            onPeriodChange={setPeriod}
          />
        </TheologyBentoItem>

        {/* Chart 3: Multi-Ring Radial */}
        <TheologyBentoItem span={5}>
          <TheologyMultiRingChart
            title={`3. Anéis de Metas ${activePlan.year}`}
            centerValue={`${analytics.annualPercent}%`}
            centerLabel={`Ciclo ${activePlan.year}`}
            rings={[
              { id: 'a', label: 'Aulas', current: analytics.completedLessons, total: analytics.totalLessons, percent: analytics.annualPercent, color: 'var(--ds-academic)' },
              { id: 'd', label: 'Devocionais', current: analytics.completedDevotionals, total: analytics.totalDevotionals, percent: analytics.devotionalPercent, color: 'var(--ds-devotional)' },
              { id: 'e', label: 'Avaliações', current: analytics.completedAssignments, total: analytics.totalAssignments, percent: assignmentPercent, color: 'var(--ds-assessment)' },
              { id: 'l', label: 'Leituras', current: analytics.completedReadings, total: analytics.totalLessons, percent: readingPercent, color: 'var(--ds-library)' },
            ]}
          />
        </TheologyBentoItem>

        {/* Chart 2: Planned vs Actual Cumulative Area */}
        <TheologyBentoItem span={8}>
          <TheologyAreaChart
            title={`2. Realizado vs. Planejado (${activePlan.year})${activeFilter !== 'Todas' ? ` — ${activeFilter}` : ''}`}
            data={plannedVsActual}
            isPreStart={analytics.isPreStart}
          />
        </TheologyBentoItem>

        {/* Weekly Goal Panel */}
        <TheologyBentoItem span={4}>
          <TheologyWeeklyGoal
            weeklyMinutes={analytics.weeklyStudyMinutes}
            goalMinutes={analytics.weeklyGoalMinutes}
            streakDays={analytics.studyStreakDays}
            longestStreakDays={analytics.longestStreakDays}
            onOpenFocus={onOpenFocus}
          />
        </TheologyBentoItem>

        {/* Chart 4: Horizontal Bars by Discipline */}
        <TheologyBentoItem span={6}>
          <TheologyHorizontalDisciplineChart
            title="4. Evolução por Disciplina"
            items={disciplineBreakdown}
            onSelectDiscipline={onSelectDiscipline}
          />
        </TheologyBentoItem>

        {/* Chart 5: Study Time Distribution Donut */}
        <TheologyBentoItem span={6}>
          <TheologyDistributionChart
            title="5. Distribuição do Tempo de Estudo"
            byDiscipline={distribution.byDiscipline}
            byActivity={distribution.byActivity}
            totalMinutes={distribution.totalMinutes}
          />
        </TheologyBentoItem>

        {/* Chart 6: Annual Consistency Heatmap */}
        <TheologyBentoItem span={12}>
          <TheologyHeatmap
            title={`6. Mapa de Constância Anual (${activePlan.year})`}
            days={heatmap}
            year={activePlan.year}
          />
        </TheologyBentoItem>

        {/* Chart 7: Academic Performance (Grades) */}
        <TheologyBentoItem span={6}>
          <TheologyLineChart
            title="7. Desempenho em Avaliações (Notas)"
            points={grades.points}
            average={grades.average}
          />
        </TheologyBentoItem>

        {/* Chart 8: Biblical Reading Progress (OT vs NT) */}
        <TheologyBentoItem span={6}>
          <TheologyBiblicalProgressChart summary={biblical} />
        </TheologyBentoItem>
      </TheologyBentoGrid>
    </div>
  );
}

export { Flame, Heart };
