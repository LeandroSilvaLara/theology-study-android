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
import { assignments, books, devotionals, disciplines, lessons, todayISO } from '../lib/plan';
import type { FlashcardRecord, ProgressRecord, StudySessionRecord } from '../lib/db';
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

  const minimalDevotionals = useMemo(
    () =>
      devotionals.map(d => ({
        id: d.id,
        date: d.date,
        bibleReading: String(d['Leitura bíblica anual (ordem canônica)'] ?? ''),
      })),
    [],
  );

  const filteredLessons = useMemo(
    () =>
      disciplineFilter === 'Todas'
        ? minimalLessons
        : minimalLessons.filter(l => l.discipline === disciplineFilter),
    [minimalLessons, disciplineFilter],
  );

  const periodData = useMemo(
    () =>
      buildPeriodActivitySeries({
        period,
        lessons: minimalLessons,
        records,
        studySessions,
        todayIso: today,
        disciplineFilter,
      }),
    [period, minimalLessons, records, studySessions, today, disciplineFilter],
  );

  const plannedVsActual = useMemo(
    () => buildPlannedVsActualSeries(filteredLessons, records),
    [filteredLessons, records],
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

  const distribution = useMemo(
    () => buildStudyDistribution({ studySessions, records }),
    [studySessions, records],
  );

  const heatmap = useMemo(
    () => buildAnnualHeatmap({ year: 2027, lessons: minimalLessons, records, studySessions }),
    [minimalLessons, records, studySessions],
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
        eyebrow="CENTRAL ANALÍTICA DE APRENDIZAGEM"
        title="Minha evolução"
        description="Acompanhamento completo de progresso anual, constância diária, distribuição de horas, leitura bíblica e desempenho em avaliações — 100% derivado dos seus registros reais."
        action={
          <div className="th-row-wrap" style={{ gap: 8 }}>
            <select
              className="th-select"
              style={{ width: 'auto', minHeight: 36, fontSize: '0.82rem' }}
              aria-label="Filtrar gráficos por disciplina"
              value={disciplineFilter}
              onChange={e => setDisciplineFilter(e.target.value)}
            >
              <option value="Todas">Todas as disciplinas</option>
              {disciplines.map(d => (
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
            title="3. Anéis de Metas 2027"
            centerValue={`${analytics.annualPercent}%`}
            centerLabel="Anual"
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
            title={`2. Realizado vs. Planejado Oficial${disciplineFilter !== 'Todas' ? ` — ${disciplineFilter}` : ''}`}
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
            title="6. Mapa de Constância Anual (365 dias)"
            days={heatmap}
            year={2027}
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
