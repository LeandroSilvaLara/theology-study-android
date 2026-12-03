import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Heart,
  LibraryBig,
  Target,
  Timer,
} from 'lucide-react';
import {
  TheologyAchievementCard,
  TheologyAreaChart,
  TheologyBadge,
  TheologyBarChart,
  TheologyBentoGrid,
  TheologyBentoItem,
  TheologyBiblicalProgressChart,
  TheologyBookProgressCard,
  TheologyButton,
  TheologyChip,
  TheologyDashboardHeader,
  TheologyHeatmap,
  TheologyHorizontalDisciplineChart,
  TheologyMetricCard,
  TheologyMultiRingChart,
  TheologySectionHeader,
  TheologyThemeSelector,
  TheologyWeeklyGoal,
} from './components';
import { SemanticIconBox } from './icons';
import { primitiveTokens, type ThemeMode } from './tokens';
import type { ChartPeriod, HeatmapDayCell } from '../lib/studyEngines';

const DEMO_HEATMAP: HeatmapDayCell[] = Array.from({ length: 365 }, (_, i) => {
  const dt = new Date(Date.UTC(2027, 0, 1 + i, 12, 0, 0));
  const iso = dt.toISOString().slice(0, 10);
  const lvl = (i % 9 === 0 ? 4 : i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0) as 0 | 1 | 2 | 3 | 4;
  return {
    date: iso,
    weekday: dt.getUTCDay(),
    intensity: lvl,
    lessonsCount: lvl >= 2 ? 1 : 0,
    readingsCount: lvl >= 3 ? 1 : 0,
    devotionalDone: lvl >= 1,
    studyMinutes: lvl * 25,
    activities: lvl > 0 ? ['Demonstração de catálogo (DS 4.0)'] : [],
  };
});

export function DevComponentGallery({
  themeMode,
  onThemeChange,
  onExit,
}: {
  themeMode: ThemeMode;
  onThemeChange: (m: ThemeMode) => void;
  onExit: () => void;
}) {
  const [period, setPeriod] = useState<ChartPeriod>('year');

  const swatches = [
    { name: 'Primary Navy', hex: primitiveTokens.color.primaryNavy },
    { name: 'Academic Blue', hex: primitiveTokens.color.academicBlue },
    { name: 'Gold Accent', hex: primitiveTokens.color.gold },
    { name: 'Devotional Green', hex: primitiveTokens.color.devotionalGreen },
    { name: 'Library Purple', hex: primitiveTokens.color.libraryPurple },
    { name: 'Assessment Amber', hex: primitiveTokens.color.assessmentAmber },
    { name: 'Achievement Orange', hex: primitiveTokens.color.achievementOrange },
    { name: 'Error Red', hex: primitiveTokens.color.errorRed },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ds-canvas)', padding: '24px 28px 64px' }}>
      <div style={{ maxWidth: 1360, margin: '0 auto' }} className="th-stack-lg">
        <div className="th-between" style={{ flexWrap: 'wrap' }}>
          <div>
            <span className="th-eyebrow">DESIGN SYSTEM 4.0 · CATÁLOGO DE COMPONENTES (DEV)</span>
            <h1 className="t-headline-lg">Plano Teológico 2027 — Biblioteca Visual &amp; TheologyCharts</h1>
            <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginTop: 4 }}>
              Dados ilustrativos exclusivos do catálogo de desenvolvimento (?gallery=1). Telas de produção exibem apenas métricas reais.
            </p>
          </div>
          <div className="th-row" style={{ gap: 10 }}>
            <TheologyThemeSelector value={themeMode} onChange={onThemeChange} />
            <TheologyButton variant="outlined" size="sm" onClick={onExit}>
              Voltar ao aplicativo
            </TheologyButton>
          </div>
        </div>

        {/* Palette & Semantic Icon Boxes */}
        <section className="th-chart-card">
          <TheologySectionHeader eyebrow="TOKENS SEMÂNTICOS 4.0" title="Paleta Modular & Iconografia Lucide" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
            {swatches.map(s => (
              <div
                key={s.name}
                style={{
                  border: '1px solid var(--ds-border)',
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: 'var(--ds-surface)',
                }}
              >
                <div style={{ height: 48, background: s.hex }} />
                <div style={{ padding: '8px 10px' }}>
                  <div className="t-label-md">{s.name}</div>
                  <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ds-text-muted)' }}>
                    {s.hex}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="th-row-wrap" style={{ gap: 12, marginTop: 8 }}>
            <SemanticIconBox tone="navy" size="md"><GraduationCap size={18} /></SemanticIconBox>
            <SemanticIconBox tone="blue" size="md"><BookOpen size={18} /></SemanticIconBox>
            <SemanticIconBox tone="green" size="md"><Heart size={18} /></SemanticIconBox>
            <SemanticIconBox tone="purple" size="md"><LibraryBig size={18} /></SemanticIconBox>
            <SemanticIconBox tone="amber" size="md"><ClipboardCheck size={18} /></SemanticIconBox>
            <SemanticIconBox tone="orange" size="md"><Flame size={18} /></SemanticIconBox>
            <SemanticIconBox tone="gold" size="md"><Target size={18} /></SemanticIconBox>
            <TheologyBadge tone="primary">Acadêmico</TheologyBadge>
            <TheologyBadge tone="success">Devocional</TheologyBadge>
            <TheologyBadge tone="gold">Marco</TheologyBadge>
            <TheologyChip label="Filtro Ativo" selected />
          </div>
        </section>

        {/* Compact Header */}
        <TheologyDashboardHeader
          greeting="Bom dia"
          displayName="Estudante Teológico"
          dateLabel="quinta-feira, 3 de dezembro de 2026"
          initials="ET"
          isPreStart={true}
          daysUntilStart={29}
          startDateLabel="01/01/2027"
          onContinue={onExit}
        />

        {/* Bento Showcase */}
        <TheologyBentoGrid>
          <TheologyBentoItem span={4}>
            <TheologyMultiRingChart
              centerValue="42%"
              centerLabel="Anual"
              rings={[
                { id: 'aulas', label: 'Aulas', current: 110, total: 261, percent: 42, color: 'var(--ds-academic)' },
                { id: 'dev', label: 'Devocionais', current: 185, total: 365, percent: 51, color: 'var(--ds-devotional)' },
                { id: 'ent', label: 'Avaliações', current: 16, total: 38, percent: 42, color: 'var(--ds-assessment)' },
                { id: 'leit', label: 'Leituras', current: 98, total: 261, percent: 38, color: 'var(--ds-library)' },
              ]}
            />
          </TheologyBentoItem>
          <TheologyBentoItem span={8}>
            <div className="bento-kpi-2x2">
              <TheologyMetricCard
                label="Encontros concluídos"
                value="110/261"
                sublabel="98 aulas · 12 revisões"
                icon={<GraduationCap size={18} />}
                tone="blue"
                percent={42}
                sparkline={[4, 7, 6, 9, 11, 14]}
                trend={{ direction: 'up', label: 'Ritmo constante' }}
              />
              <TheologyMetricCard
                label="Devocionais realizados"
                value="185/365"
                sublabel="51% do plano bíblico anual"
                icon={<Heart size={18} />}
                tone="green"
                percent={51}
                sparkline={[5, 6, 7, 7, 6, 7]}
              />
              <TheologyMetricCard
                label="Horas estudadas"
                value="84.5h"
                sublabel="Meta semanal: 5.0h"
                icon={<Timer size={18} />}
                tone="amber"
                percent={78}
              />
              <TheologyMetricCard
                label="Sequência atual"
                value="14 dias"
                sublabel="Maior sequência: 21 dias"
                icon={<Flame size={18} />}
                tone="orange"
                percent={67}
              />
            </div>
          </TheologyBentoItem>

          <TheologyBentoItem span={7}>
            <TheologyAreaChart
              data={[
                { month: 'Jan', monthIndex: 0, plannedMonthly: 22, actualMonthly: 22, plannedCumulative: 22, actualCumulative: 22, delta: 0 },
                { month: 'Fev', monthIndex: 1, plannedMonthly: 20, actualMonthly: 21, plannedCumulative: 42, actualCumulative: 43, delta: 1 },
                { month: 'Mar', monthIndex: 2, plannedMonthly: 23, actualMonthly: 22, plannedCumulative: 65, actualCumulative: 65, delta: 0 },
                { month: 'Abr', monthIndex: 3, plannedMonthly: 21, actualMonthly: 24, plannedCumulative: 86, actualCumulative: 89, delta: 3 },
                { month: 'Mai', monthIndex: 4, plannedMonthly: 22, actualMonthly: 21, plannedCumulative: 108, actualCumulative: 110, delta: 2 },
                { month: 'Jun', monthIndex: 5, plannedMonthly: 22, actualMonthly: 0, plannedCumulative: 130, actualCumulative: 110, delta: -20 },
              ]}
            />
          </TheologyBentoItem>
          <TheologyBentoItem span={5}>
            <TheologyWeeklyGoal
              weeklyMinutes={245}
              goalMinutes={300}
              streakDays={14}
              longestStreakDays={21}
              onOpenFocus={onExit}
            />
          </TheologyBentoItem>

          <TheologyBentoItem span={6}>
            <TheologyBarChart
              period={period}
              onPeriodChange={setPeriod}
              data={[
                { key: '1', label: 'Jan', hours: 18, lessons: 22, readings: 19 },
                { key: '2', label: 'Fev', hours: 16, lessons: 21, readings: 18 },
                { key: '3', label: 'Mar', hours: 20, lessons: 22, readings: 20 },
                { key: '4', label: 'Abr', hours: 19, lessons: 24, readings: 21 },
                { key: '5', label: 'Mai', hours: 17, lessons: 21, readings: 20 },
              ]}
            />
          </TheologyBentoItem>
          <TheologyBentoItem span={6}>
            <TheologyHorizontalDisciplineChart
              items={[
                { discipline: 'Teologia bíblica e sistemática', totalLessons: 52, completedLessons: 26, pendingLessons: 26, percent: 50, completedReadings: 22, studyMinutes: 980, totalBooks: 22, completedBooks: 4, totalAssignments: 8, completedAssignments: 3, nextLesson: null, monthlyEvolution: [] },
                { discipline: 'Hermenêutica e exegese', totalLessons: 38, completedLessons: 20, pendingLessons: 18, percent: 53, completedReadings: 18, studyMinutes: 760, totalBooks: 15, completedBooks: 3, totalAssignments: 6, completedAssignments: 2, nextLesson: null, monthlyEvolution: [] },
                { discipline: 'Grego bíblico', totalLessons: 42, completedLessons: 16, pendingLessons: 26, percent: 38, completedReadings: 14, studyMinutes: 640, totalBooks: 12, completedBooks: 2, totalAssignments: 5, completedAssignments: 2, nextLesson: null, monthlyEvolution: [] },
              ]}
            />
          </TheologyBentoItem>

          <TheologyBentoItem span={7}>
            <TheologyHeatmap days={DEMO_HEATMAP} year={2027} />
          </TheologyBentoItem>
          <TheologyBentoItem span={5}>
            <TheologyBiblicalProgressChart
              summary={{
                otUnitsTotal: 285,
                otUnitsCompleted: 140,
                ntUnitsTotal: 79,
                ntUnitsCompleted: 45,
                transitionUnitsTotal: 1,
                transitionUnitsCompleted: 0,
                totalUnits: 365,
                completedUnits: 185,
                otPercent: 49,
                ntPercent: 57,
                totalPercent: 51,
                unitLabel: 'unidades diárias prescritas de leitura bíblica canônica',
              }}
            />
          </TheologyBentoItem>
        </TheologyBentoGrid>

        {/* Book Covers & Achievement Cards */}
        <div className="ds-grid-3">
          <TheologyBookProgressCard
            title="O Deus presente"
            author="D. A. Carson"
            discipline="Teologia bíblica e sistemática"
            publisher="Editora Fiel"
            location="Kindle"
            usage="Visão geral da história bíblica (jan)"
            status="Em andamento"
            progressPercent={50}
            favorite={true}
            onProgressChange={() => {}}
            onToggleFavorite={() => {}}
            onOpenDetail={() => {}}
          />
          <TheologyAchievementCard
            item={{
              id: 'demo-1',
              title: 'Primeira Aula Concluída',
              description: 'Conclua seu primeiro encontro acadêmico do currículo oficial 2027.',
              unlocked: true,
              progressText: '1/1 aula',
              progressPercent: 100,
              category: 'academic',
              iconKey: 'lesson',
            }}
          />
          <TheologyAchievementCard
            item={{
              id: 'demo-2',
              title: 'Marco Anual (25%)',
              description: 'Alcance 25% dos 261 encontros acadêmicos previstos para 2027.',
              unlocked: false,
              progressText: '12%/25%',
              progressPercent: 48,
              category: 'consistency',
              iconKey: 'annual',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default DevComponentGallery;

