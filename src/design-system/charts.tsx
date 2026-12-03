import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, CalendarDays, CheckCircle2, Clock, Table2 } from 'lucide-react';
import type {
  BiblicalReadingSummary,
  ChartPeriod,
  DisciplineBreakdownItem,
  DistributionSlice,
  GradePoint,
  HeatmapDayCell,
  PeriodActivityPoint,
  PlannedVsActualPoint,
} from '../lib/studyEngines';
import { getDisciplineVisual } from './tokens';
import { formatDate } from '../lib/plan';

/**
 * Plano Teológico 2027 — TheologyCharts Library (Design System 4.0)
 * Visualizações analíticas interativas com Recharts + SVG responsivo,
 * tooltips semânticos, filtros de período, acessibilidade tabular e estados vazios reais.
 */

// 1. TheologyChartTooltip
export function TheologyChartTooltip({
  active,
  label,
  payload,
  valueFormatter,
}: {
  active?: boolean;
  label?: string | number;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  valueFormatter?: (value: number | string, name: string) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="th-chart-tooltip" role="status">
      {label !== undefined && (
        <div className="t-label-md" style={{ marginBottom: 6, color: 'var(--ds-text-primary)' }}>
          {label}
        </div>
      )}
      <div className="th-stack-xs" style={{ gap: 4 }}>
        {payload.map((entry, idx) => {
          const name = String(entry.name ?? '');
          const rawVal = entry.value ?? 0;
          const display = valueFormatter ? valueFormatter(rawVal, name) : String(rawVal);
          return (
            <div key={`${name}-${idx}`} className="th-between" style={{ gap: 12 }}>
              <span className="th-chart-legend-item" style={{ fontSize: '0.76rem' }}>
                <span className="th-chart-legend-dot" style={{ background: entry.color || 'var(--ds-academic)' }} />
                <span>{name}</span>
              </span>
              <strong className="tabular-nums" style={{ fontSize: '0.78rem' }}>
                {display}
              </strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 2. TheologyChartLegend
export function TheologyChartLegend({
  items,
}: {
  items: Array<{ label: string; color: string; value?: string }>;
}) {
  return (
    <div className="th-chart-legend" role="list" aria-label="Legenda do gráfico">
      {items.map(item => (
        <span key={item.label} className="th-chart-legend-item" role="listitem">
          <span className="th-chart-legend-dot" style={{ background: item.color }} aria-hidden="true" />
          <span>{item.label}</span>
          {item.value && (
            <strong className="tabular-nums" style={{ color: 'var(--ds-text-primary)' }}>
              {item.value}
            </strong>
          )}
        </span>
      ))}
    </div>
  );
}

// 3. TheologyPeriodSelector
export function TheologyPeriodSelector({
  value,
  onChange,
}: {
  value: ChartPeriod;
  onChange: (period: ChartPeriod) => void;
}) {
  const options: Array<{ id: ChartPeriod; label: string }> = [
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: 'quarter', label: 'Trimestre' },
    { id: 'year', label: 'Ano' },
  ];
  return (
    <div className="th-period-selector" role="group" aria-label="Selecionar período do gráfico">
      {options.map(opt => (
        <button
          key={opt.id}
          type="button"
          className={`th-period-btn ${value === opt.id ? 'active' : ''}`}
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// 4. TheologyEmptyChart
export function TheologyEmptyChart({
  title,
  description,
  hint,
}: {
  title: string;
  description: string;
  hint?: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '26px 16px',
        borderRadius: 12,
        background: 'var(--ds-canvas)',
        border: '1px dashed var(--ds-border)',
        gap: 8,
        minHeight: 168,
      }}
    >
      <span className="ds-icon-box size-md tone-blue" aria-hidden="true">
        <BarChart3 size={18} />
      </span>
      <strong className="t-title-sm" style={{ color: 'var(--ds-text-primary)' }}>
        {title}
      </strong>
      <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', maxWidth: 380 }}>
        {description}
      </p>
      {hint && (
        <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>
          {hint}
        </span>
      )}
    </div>
  );
}

// 5. TheologyRadialProgress
export function TheologyRadialProgress({
  percent,
  label,
  valueLabel,
  sublabel,
  color = 'var(--ds-academic)',
  size = 104,
  strokeWidth = 9,
}: {
  percent: number;
  label: string;
  valueLabel: string;
  sublabel?: string;
  color?: string;
  size?: number;
  strokeWidth?: number;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className="th-ring-wrap"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${label}: ${valueLabel}`}
    >
      <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center' }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ds-surface-subtle)" strokeWidth={strokeWidth} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <div style={{ position: 'absolute', textAlign: 'center', lineHeight: 1.15 }}>
          <div className="t-title-md tabular-nums" style={{ fontWeight: 700, color: 'var(--ds-text-primary)' }}>
            {valueLabel}
          </div>
          {sublabel && (
            <div className="t-label-sm" style={{ color: 'var(--ds-text-muted)', fontSize: '0.65rem' }}>
              {sublabel}
            </div>
          )}
        </div>
      </div>
      <span className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>
        {label}
      </span>
    </div>
  );
}

// 6. TheologyMultiRingChart (Apple Fitness style: 4 concentric rings)
export interface MultiRingItem {
  id: string;
  label: string;
  current: number;
  total: number;
  percent: number;
  color: string;
  onClick?: () => void;
}
export function TheologyMultiRingChart({
  title = 'Anéis de Progresso 2027',
  subtitle = 'Aulas, devocionais, entregas e leituras prescritas',
  rings,
  centerValue,
  centerLabel,
}: {
  title?: string;
  subtitle?: string;
  rings: MultiRingItem[];
  centerValue: string;
  centerLabel: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const size = 188;
  const center = size / 2;
  const strokeWidth = 10;
  const gap = 14;

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md" style={{ color: 'var(--ds-text-primary)' }}>{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{subtitle}</p>
        </div>
        <button
          type="button"
          className="th-icon-btn bordered"
          aria-label={showTable ? 'Ver anéis visuais' : 'Ver tabela acessível dos anéis'}
          title={showTable ? 'Ver gráfico' : 'Ver dados em tabela'}
          onClick={() => setShowTable(v => !v)}
        >
          <Table2 size={15} />
        </button>
      </div>

      {showTable ? (
        <div className="th-chart-table-wrap">
          <table className="th-chart-table">
            <thead>
              <tr>
                <th>Dimensão</th>
                <th>Concluído</th>
                <th>Total</th>
                <th>Percentual</th>
              </tr>
            </thead>
            <tbody>
              {rings.map(r => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  <td>{r.current}</td>
                  <td>{r.total}</td>
                  <td>{r.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="th-multiring-layout">
          <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <svg
              width={size}
              height={size}
              role="img"
              aria-label={`${title}: ${rings.map(r => `${r.label} ${r.percent}%`).join(', ')}`}
              style={{ transform: 'rotate(-90deg)' }}
            >
              {rings.map((ring, idx) => {
                const radius = center - 12 - idx * gap;
                const circumference = 2 * Math.PI * radius;
                const pct = Math.min(100, Math.max(0, ring.percent));
                const dashOffset = circumference - (pct / 100) * circumference;
                return (
                  <g key={ring.id}>
                    <circle
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke="var(--ds-surface-subtle)"
                      strokeWidth={strokeWidth}
                    />
                    <circle
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke={ring.color}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                    />
                  </g>
                );
              })}
            </svg>
            <div style={{ position: 'absolute', textAlign: 'center', lineHeight: 1.15 }}>
              <div className="t-headline-md tabular-nums" style={{ fontWeight: 700, color: 'var(--ds-text-primary)' }}>
                {centerValue}
              </div>
              <div className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>
                {centerLabel}
              </div>
            </div>
          </div>

          <div className="th-multiring-legend">
            {rings.map(ring => {
              const content = (
                <>
                  <div className="th-between" style={{ width: '100%' }}>
                    <span className="th-chart-legend-item" style={{ fontWeight: 600, color: 'var(--ds-text-primary)', fontSize: '0.8rem' }}>
                      <span className="th-chart-legend-dot" style={{ background: ring.color, borderRadius: 99 }} />
                      <span>{ring.label}</span>
                    </span>
                    <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-text-secondary)' }}>
                      {ring.current}/{ring.total}
                    </span>
                  </div>
                  <div className="th-progress-track" style={{ height: 5 }}>
                    <div
                      style={{
                        width: `${Math.min(100, Math.max(0, ring.percent))}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: ring.color,
                        transition: 'width 350ms ease',
                      }}
                    />
                  </div>
                </>
              );
              return ring.onClick ? (
                <button
                  key={ring.id}
                  type="button"
                  onClick={ring.onClick}
                  style={{
                    border: 0,
                    background: 'transparent',
                    padding: '4px 6px',
                    borderRadius: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    textAlign: 'left',
                    width: '100%',
                  }}
                >
                  {content}
                </button>
              ) : (
                <div key={ring.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

// 7. TheologyBarChart (Grouped Bar: Study Hours, Lessons, Readings)
export function TheologyBarChart({
  title = 'Atividade de Estudo por Período',
  subtitle = 'Horas registradas, aulas concluídas e leituras prescritas',
  data,
  period,
  onPeriodChange,
}: {
  title?: string;
  subtitle?: string;
  data: PeriodActivityPoint[];
  period: ChartPeriod;
  onPeriodChange: (p: ChartPeriod) => void;
}) {
  const [showTable, setShowTable] = useState(false);
  const hasAnyActivity = data.some(d => d.hours > 0 || d.lessons > 0 || d.readings > 0);

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{subtitle}</p>
        </div>
        <div className="th-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <TheologyPeriodSelector value={period} onChange={onPeriodChange} />
          <button
            type="button"
            className="th-icon-btn bordered"
            aria-label={showTable ? 'Ver gráfico de barras' : 'Ver tabela de atividade'}
            onClick={() => setShowTable(v => !v)}
          >
            <Table2 size={15} />
          </button>
        </div>
      </div>

      {showTable ? (
        <div className="th-chart-table-wrap">
          <table className="th-chart-table">
            <thead>
              <tr>
                <th>Período</th>
                <th>Horas estudadas</th>
                <th>Aulas concluídas</th>
                <th>Leituras concluídas</th>
              </tr>
            </thead>
            <tbody>
              {data.map(row => (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  <td>{row.hours}h</td>
                  <td>{row.lessons}</td>
                  <td>{row.readings}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div style={{ width: '100%', height: 224 }} data-testid="chart-grouped-bars">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={3}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ds-border-subtle)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<TheologyChartTooltip />} />
                <Bar dataKey="hours" name="Horas estudadas" fill="var(--ds-academic)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="lessons" name="Aulas concluídas" fill="var(--ds-devotional)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="readings" name="Leituras concluídas" fill="var(--ds-library)" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {!hasAnyActivity && (
            <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)', marginTop: -6 }}>
              Nenhuma atividade registrada neste período — os eixos exibem o estado real atual (0).
            </p>
          )}
          <TheologyChartLegend
            items={[
              { label: 'Horas estudadas', color: 'var(--ds-academic)' },
              { label: 'Aulas concluídas', color: 'var(--ds-devotional)' },
              { label: 'Leituras concluídas', color: 'var(--ds-library)' },
            ]}
          />
        </>
      )}
    </section>
  );
}

// 8. TheologyAreaChart (Cumulative Realizado vs Planejado oficial)
export function TheologyAreaChart({
  title = 'Evolução Acumulada — Realizado vs. Planejado 2027',
  subtitle = 'Comparativo real dos 261 encontros oficiais distribuídos de janeiro a dezembro',
  data,
  isPreStart = false,
}: {
  title?: string;
  subtitle?: string;
  data: PlannedVsActualPoint[];
  isPreStart?: boolean;
}) {
  const [showTable, setShowTable] = useState(false);
  const latestActual = data[data.length - 1]?.actualCumulative ?? 0;
  const totalPlanned = data[data.length - 1]?.plannedCumulative ?? 261;

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
            {isPreStart
              ? `Meta oficial de ${totalPlanned} encontros em 2027 · ${latestActual} concluído(s) em preparação antecipada`
              : subtitle}
          </p>
        </div>
        <button
          type="button"
          className="th-icon-btn bordered"
          aria-label={showTable ? 'Ver gráfico de área' : 'Ver tabela de realizado versus planejado'}
          onClick={() => setShowTable(v => !v)}
        >
          <Table2 size={15} />
        </button>
      </div>

      {showTable ? (
        <div className="th-chart-table-wrap">
          <table className="th-chart-table">
            <thead>
              <tr>
                <th>Mês</th>
                <th>Planejado (mês)</th>
                <th>Planejado acumulado</th>
                <th>Realizado acumulado</th>
              </tr>
            </thead>
            <tbody>
              {data.map(row => (
                <tr key={row.month}>
                  <td>{row.month}</td>
                  <td>{row.plannedMonthly}</td>
                  <td>{row.plannedCumulative}</td>
                  <td>{row.actualCumulative}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div style={{ width: '100%', height: 232 }} data-testid="chart-planned-actual">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 10, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="plannedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94A3B8" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#94A3B8" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5275C8" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#5275C8" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ds-border-subtle)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<TheologyChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="plannedCumulative"
                  name="Planejado oficial"
                  stroke="#94A3B8"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  fill="url(#plannedGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="actualCumulative"
                  name="Realizado"
                  stroke="var(--ds-academic)"
                  strokeWidth={2.5}
                  fill="url(#actualGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <TheologyChartLegend
            items={[
              { label: 'Curva planejada (261 encontros)', color: '#94A3B8' },
              { label: `Realizado acumulado (${latestActual})`, color: 'var(--ds-academic)' },
            ]}
          />
        </>
      )}
    </section>
  );
}

// 9. TheologyLineChart (Academic Performance / Recorded Assessment Grades — Excludes Ungraded)
export function TheologyLineChart({
  title = 'Desempenho Acadêmico (Avaliações)',
  subtitle = 'Evolução das notas registradas (0 a 10). Avaliações sem nota não entram na média.',
  points,
  average,
}: {
  title?: string;
  subtitle?: string;
  points: GradePoint[];
  average: number | null;
}) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{subtitle}</p>
        </div>
        <div className="th-row" style={{ gap: 8 }}>
          {average !== null && (
            <span className="th-badge th-badge-gold tabular-nums">Média: {average.toFixed(1)}</span>
          )}
          {points.length > 0 && (
            <button
              type="button"
              className="th-icon-btn bordered"
              aria-label={showTable ? 'Ver gráfico de notas' : 'Ver tabela de notas'}
              onClick={() => setShowTable(v => !v)}
            >
              <Table2 size={15} />
            </button>
          )}
        </div>
      </div>

      {points.length === 0 ? (
        <TheologyEmptyChart
          title="Nenhuma avaliação com nota registrada"
          description="Assim que você lançar notas (0 a 10) nas entregas acadêmicas, a curva de desempenho e a média real aparecerão aqui."
          hint="Avaliações pendentes nunca são contabilizadas como nota zero."
        />
      ) : showTable ? (
        <div className="th-chart-table-wrap">
          <table className="th-chart-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Avaliação</th>
                <th>Nota</th>
                <th>Média acumulada</th>
              </tr>
            </thead>
            <tbody>
              {points.map(p => (
                <tr key={p.id}>
                  <td>{formatDate(p.date)}</td>
                  <td>{p.title}</td>
                  <td>{p.grade.toFixed(1)}</td>
                  <td>{p.runningAverage.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ width: '100%', height: 220 }} data-testid="chart-grades">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--ds-border-subtle)" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={v => formatDate(String(v)).slice(0, 5)}
                tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis domain={[0, 10]} tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<TheologyChartTooltip />} />
              {average !== null && (
                <ReferenceLine y={average} stroke="var(--ds-gold)" strokeDasharray="4 4" />
              )}
              <Line
                type="monotone"
                dataKey="grade"
                name="Nota"
                stroke="var(--ds-assessment)"
                strokeWidth={2.5}
                dot={{ r: 4, fill: 'var(--ds-assessment)' }}
              />
              <Line
                type="monotone"
                dataKey="runningAverage"
                name="Média acumulada"
                stroke="var(--ds-academic)"
                strokeWidth={1.8}
                strokeDasharray="4 3"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

// 10. Horizontal Bar Chart: Progress per Discipline
export function TheologyHorizontalDisciplineChart({
  title = 'Progresso por Disciplina',
  subtitle = 'Total oficial, encontros concluídos, pendentes e percentual',
  items,
  onSelectDiscipline,
}: {
  title?: string;
  subtitle?: string;
  items: DisciplineBreakdownItem[];
  onSelectDiscipline?: (discipline: string) => void;
}) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{subtitle}</p>
        </div>
        <button
          type="button"
          className="th-icon-btn bordered"
          aria-label={showTable ? 'Ver barras por disciplina' : 'Ver tabela por disciplina'}
          onClick={() => setShowTable(v => !v)}
        >
          <Table2 size={15} />
        </button>
      </div>

      {showTable ? (
        <div className="th-chart-table-wrap">
          <table className="th-chart-table">
            <thead>
              <tr>
                <th>Disciplina</th>
                <th>Concluídas</th>
                <th>Pendentes</th>
                <th>Total</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              {items.map(d => (
                <tr key={d.discipline}>
                  <td>{d.discipline}</td>
                  <td>{d.completedLessons}</td>
                  <td>{d.pendingLessons}</td>
                  <td>{d.totalLessons}</td>
                  <td>{d.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="th-stack-sm">
          {items.map(item => {
            const visual = getDisciplineVisual(item.discipline);
            return (
              <button
                key={item.discipline}
                type="button"
                onClick={() => onSelectDiscipline?.(item.discipline)}
                style={{
                  border: 0,
                  background: 'transparent',
                  padding: '4px 0',
                  textAlign: 'left',
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div className="th-between" style={{ gap: 8 }}>
                  <span className="t-body-sm" style={{ fontWeight: 600, color: 'var(--ds-text-primary)' }}>
                    {item.discipline}
                  </span>
                  <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-text-secondary)', whiteSpace: 'nowrap' }}>
                    {item.completedLessons}/{item.totalLessons} · {item.percent}%
                  </span>
                </div>
                <div className="th-progress-track" style={{ height: 8 }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, item.percent))}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: visual.colorVar,
                      transition: 'width 360ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

// 11. Distribution Donut Chart (Time by Discipline or Activity Type)
const DONUT_PALETTE = ['#5275C8', '#238C77', '#9272CB', '#C5913D', '#DC8C38', '#C94D55', '#142438'];

export function TheologyDistributionChart({
  title = 'Distribuição do Tempo de Estudo',
  subtitle = 'Proporção real por disciplina e modalidade de foco',
  byDiscipline,
  byActivity,
  totalMinutes,
}: {
  title?: string;
  subtitle?: string;
  byDiscipline: DistributionSlice[];
  byActivity: DistributionSlice[];
  totalMinutes: number;
}) {
  const [mode, setMode] = useState<'discipline' | 'activity'>('discipline');
  const activeData = mode === 'discipline' ? byDiscipline : byActivity;

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{subtitle}</p>
        </div>
        <div className="th-period-selector" role="group" aria-label="Modo de distribuição">
          <button
            type="button"
            className={`th-period-btn ${mode === 'discipline' ? 'active' : ''}`}
            onClick={() => setMode('discipline')}
          >
            Disciplinas
          </button>
          <button
            type="button"
            className={`th-period-btn ${mode === 'activity' ? 'active' : ''}`}
            onClick={() => setMode('activity')}
          >
            Modalidades
          </button>
        </div>
      </div>

      {activeData.length === 0 ? (
        <TheologyEmptyChart
          title="Sem sessões de tempo registradas"
          description="Inicie uma sessão no temporizador Pomodoro ou de estudo livre para visualizar a distribuição real por disciplina."
          hint="Os minutos salvos offline são agregados automaticamente."
        />
      ) : (
        <div className="th-multiring-layout">
          <div style={{ width: 190, height: 190, position: 'relative' }} data-testid="chart-distribution">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {activeData.map((entry, idx) => (
                    <Cell key={entry.name} fill={DONUT_PALETTE[idx % DONUT_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip content={<TheologyChartTooltip valueFormatter={(v) => `${v} ${activeData[0]?.unit ?? 'min'}`} />} />
              </PieChart>
            </ResponsiveContainer>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <strong className="t-title-lg tabular-nums">{(totalMinutes / 60).toFixed(1)}h</strong>
              <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Total</span>
            </div>
          </div>

          <div className="th-multiring-legend">
            {activeData.slice(0, 6).map((item, idx) => (
              <div key={item.name} className="th-between" style={{ fontSize: '0.8rem' }}>
                <span className="th-chart-legend-item">
                  <span className="th-chart-legend-dot" style={{ background: DONUT_PALETTE[idx % DONUT_PALETTE.length] }} />
                  <span>{item.name}</span>
                </span>
                <strong className="tabular-nums">
                  {item.value} {item.unit}
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// 12. TheologyHeatmap (GitHub-style 365-day Consistency Matrix with Clickable Day Inspector)
export function TheologyHeatmap({
  title = 'Constância Anual 2027',
  subtitle = 'Clique em qualquer dia para inspecionar aulas, leituras, devocional e tempo estudado',
  days,
  year = 2027,
}: {
  title?: string;
  subtitle?: string;
  days: HeatmapDayCell[];
  year?: number;
}) {
  const firstActive = useMemo(() => days.find(d => d.intensity > 0) ?? days[0] ?? null, [days]);
  const [selectedDate, setSelectedDate] = useState<string>(firstActive?.date ?? `${year}-01-01`);
  const selectedDay = useMemo(
    () => days.find(d => d.date === selectedDate) ?? firstActive,
    [days, selectedDate, firstActive],
  );
  const activeDayCount = useMemo(() => days.filter(d => d.intensity > 0).length, [days]);

  // Leading empty cells so day 1 aligns with its weekday (Sunday=0 .. Saturday=6)
  const leadingBlanks = days[0]?.weekday ?? 0;

  return (
    <section className="th-chart-card" aria-label={title}>
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{subtitle}</p>
        </div>
        <span className="th-badge th-badge-primary tabular-nums">
          {activeDayCount} dia(s) ativo(s) em {year}
        </span>
      </div>

      <div className="th-heatmap-scroll" data-testid="chart-heatmap">
        <div className="th-heatmap-weeks" role="grid" aria-label={`Mapa anual de constância ${year}`}>
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <span key={`pad-${i}`} style={{ width: 12, height: 12 }} aria-hidden="true" />
          ))}
          {days.map(day => {
            const isSelected = selectedDay?.date === day.date;
            return (
              <button
                key={day.date}
                type="button"
                className={`th-heatmap-cell ${day.intensity > 0 ? `l${day.intensity}` : ''} ${isSelected ? 'selected' : ''}`}
                aria-label={`${formatDate(day.date)}: ${day.lessonsCount} aula(s), ${day.studyMinutes} min`}
                aria-pressed={isSelected}
                title={`${formatDate(day.date)} · ${day.studyMinutes} min · ${day.lessonsCount} aula(s)`}
                onClick={() => setSelectedDate(day.date)}
              />
            );
          })}
        </div>
      </div>

      <div className="th-between" style={{ flexWrap: 'wrap' }}>
        <div className="th-row" style={{ gap: 6, fontSize: '0.74rem', color: 'var(--ds-text-muted)' }}>
          <span>Menos</span>
          {[0, 1, 2, 3, 4].map(lvl => (
            <span
              key={lvl}
              className={`th-heatmap-cell ${lvl > 0 ? `l${lvl}` : ''}`}
              style={{ pointerEvents: 'none' }}
              aria-hidden="true"
            />
          ))}
          <span>Mais</span>
        </div>
        <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
          365 dias · Jan a Dez {year}
        </span>
      </div>

      {selectedDay && (
        <div className="th-heatmap-detail" data-testid="heatmap-day-detail">
          <div className="th-row" style={{ gap: 10 }}>
            <span className="ds-icon-box size-sm tone-blue" aria-hidden="true">
              <CalendarDays size={15} />
            </span>
            <div>
              <strong className="t-title-sm tabular-nums">{formatDate(selectedDay.date)}</strong>
              <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                {selectedDay.activities.length > 0
                  ? selectedDay.activities.slice(0, 3).join(' · ')
                  : 'Nenhuma atividade registrada nesta data.'}
              </div>
            </div>
          </div>
          <div className="th-row-wrap" style={{ gap: 8 }}>
            <span className="th-badge th-badge-neutral tabular-nums">
              <Clock size={12} /> {selectedDay.studyMinutes} min
            </span>
            <span className="th-badge th-badge-primary tabular-nums">
              {selectedDay.lessonsCount} aula(s)
            </span>
            <span className="th-badge th-badge-neutral tabular-nums">
              {selectedDay.readingsCount} leitura(s)
            </span>
            <span className={`th-badge ${selectedDay.devotionalDone ? 'th-badge-success' : 'th-badge-neutral'}`}>
              {selectedDay.devotionalDone ? <CheckCircle2 size={12} /> : null}
              Devocional: {selectedDay.devotionalDone ? 'Concluído' : 'Pendente'}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

// 13. Biblical Reading Chart (OT vs NT Prescribed Units)
export function TheologyBiblicalProgressChart({
  summary,
}: {
  summary: BiblicalReadingSummary;
}) {
  const [showTable, setShowTable] = useState(false);

  const chartData = [
    {
      name: 'Antigo Testamento',
      Concluídas: summary.otUnitsCompleted,
      Restantes: Math.max(0, summary.otUnitsTotal - summary.otUnitsCompleted),
      Total: summary.otUnitsTotal,
      percent: summary.otPercent,
    },
    {
      name: 'Novo Testamento',
      Concluídas: summary.ntUnitsCompleted,
      Restantes: Math.max(0, summary.ntUnitsTotal - summary.ntUnitsCompleted),
      Total: summary.ntUnitsTotal,
      percent: summary.ntPercent,
    },
  ];

  return (
    <section className="th-chart-card" aria-label="Leitura Bíblica Anual — Antigo e Novo Testamento">
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">Leitura Bíblica Anual (AT e NT)</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
            Unidade medida: {summary.unitLabel} ({summary.totalUnits} dias no plano canônico)
          </p>
        </div>
        <button
          type="button"
          className="th-icon-btn bordered"
          aria-label={showTable ? 'Ver gráfico bíblico' : 'Ver tabela de leitura bíblica'}
          onClick={() => setShowTable(v => !v)}
        >
          <Table2 size={15} />
        </button>
      </div>

      {showTable ? (
        <div className="th-chart-table-wrap">
          <table className="th-chart-table">
            <thead>
              <tr>
                <th>Segmento</th>
                <th>Concluídas</th>
                <th>Total prescrito</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Antigo Testamento</td>
                <td>{summary.otUnitsCompleted}</td>
                <td>{summary.otUnitsTotal}</td>
                <td>{summary.otPercent}%</td>
              </tr>
              <tr>
                <td>Novo Testamento</td>
                <td>{summary.ntUnitsCompleted}</td>
                <td>{summary.ntUnitsTotal}</td>
                <td>{summary.ntPercent}%</td>
              </tr>
              {summary.transitionUnitsTotal > 0 && (
                <tr>
                  <td>Transição (Malaquias 4; Mateus 1–2)</td>
                  <td>{summary.transitionUnitsCompleted}</td>
                  <td>{summary.transitionUnitsTotal}</td>
                  <td>{summary.transitionUnitsCompleted > 0 ? '100%' : '0%'}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div style={{ width: '100%', height: 170 }} data-testid="chart-biblical">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ds-border-subtle)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={132} tick={{ fill: 'var(--ds-text-primary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip content={<TheologyChartTooltip />} />
                <Bar dataKey="Concluídas" stackId="a" fill="var(--ds-devotional)" radius={[0, 0, 0, 0]} barSize={22} />
                <Bar dataKey="Restantes" stackId="a" fill="var(--ds-surface-subtle)" radius={[0, 6, 6, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="ds-grid-2" style={{ gap: 12 }}>
            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--ds-canvas)' }}>
              <div className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>Antigo Testamento</div>
              <div className="t-title-lg tabular-nums" style={{ marginTop: 2 }}>
                {summary.otUnitsCompleted}/{summary.otUnitsTotal} <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>({summary.otPercent}%)</span>
              </div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--ds-canvas)' }}>
              <div className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>Novo Testamento</div>
              <div className="t-title-lg tabular-nums" style={{ marginTop: 2 }}>
                {summary.ntUnitsCompleted}/{summary.ntUnitsTotal} <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>({summary.ntPercent}%)</span>
              </div>
            </div>
          </div>
          {summary.transitionUnitsTotal > 0 && (
            <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
              Inclui {summary.transitionUnitsTotal} dia de transição canônica (Malaquias 4; Mateus 1–2), somando exatamente {summary.totalUnits} leituras diárias.
            </span>
          )}
        </>
      )}
    </section>
  );
}
