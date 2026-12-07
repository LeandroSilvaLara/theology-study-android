import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Heart,
  Lock,
  Minus,
  Play,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { AchievementItem, DisciplineBreakdownItem } from '../lib/studyEngines';
import { getDisciplineVisual, type SemanticTone } from './tokens';
import { DisciplineIcon, SemanticIconBox } from './icons';
import { TheologyAvatar, TheologyBadge, TheologyButton } from './components';
import { TheologyRadialProgress } from './charts';
import { formatDate } from '../lib/plan';

/**
 * Plano Teológico 2027 — Design System 4.0 Components
 * Componentes executivos de produtividade, métricas clicáveis, Bento Grid,
 * capas editoriais tipográficas, metas semanais e conquistas vetoriais.
 */

// 1. TheologyBentoGrid & TheologyBentoItem
export function TheologyBentoGrid({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`bento-grid ${className}`.trim()}>{children}</div>;
}

export function TheologyBentoItem({
  span = 12,
  children,
  className = '',
}: {
  span?: 3 | 4 | 5 | 6 | 7 | 8 | 12;
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`bento-${span} ${className}`.trim()}>{children}</div>;
}

// 2. TheologySparkline (Renders ONLY when real historical points are supplied)
export function TheologySparkline({
  values,
  color = 'var(--ds-academic)',
  width = 76,
  height = 26,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (!values || values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(1, max - min);
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - 3 - ((v - min) / range) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{ overflow: 'visible' }}>
      <polyline fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

// 3. TheologyTrendIndicator
export function TheologyTrendIndicator({
  direction,
  label,
}: {
  direction: 'up' | 'down' | 'neutral';
  label: string;
}) {
  const Icon = direction === 'up' ? TrendingUp : direction === 'down' ? TrendingDown : Minus;
  return (
    <span className={`th-trend th-trend-${direction}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

// 4. TheologyMetricCard (Clickable KPI Card with semantic icon medallion, progress bar & real sparkline)
export function TheologyMetricCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'blue',
  percent,
  sparkline,
  trend,
  compact = false,
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel: string;
  icon: React.ReactNode;
  tone?: SemanticTone;
  percent?: number;
  sparkline?: number[] | null;
  trend?: { direction: 'up' | 'down' | 'neutral'; label: string } | null;
  compact?: boolean;
  onClick?: () => void;
}) {
  const accentColorVar: Record<SemanticTone, string> = {
    navy: 'var(--ds-primary)',
    blue: 'var(--ds-academic)',
    green: 'var(--ds-devotional)',
    purple: 'var(--ds-library)',
    amber: 'var(--ds-assessment)',
    orange: 'var(--ds-achievement)',
    gold: 'var(--ds-gold)',
    error: 'var(--ds-error)',
  };

  const inner = (
    <>
      <div className="th-between" style={{ alignItems: 'flex-start' }}>
        <div className="th-row" style={{ gap: 10 }}>
          <SemanticIconBox tone={tone} size={compact ? 'sm' : 'md'}>
            {icon}
          </SemanticIconBox>
          <span className="th-metric-label">{label}</span>
        </div>
        {trend ? (
          <TheologyTrendIndicator direction={trend.direction} label={trend.label} />
        ) : onClick ? (
          <ChevronRight size={15} style={{ color: 'var(--ds-text-muted)', flexShrink: 0 }} aria-hidden="true" />
        ) : null}
      </div>

      <div className="th-between" style={{ alignItems: 'flex-end', gap: 10 }}>
        <div>
          <div className="th-metric-value">{value}</div>
          <div className="th-metric-foot">{sublabel}</div>
        </div>
        {sparkline && sparkline.length >= 2 && (
          <TheologySparkline values={sparkline} color={accentColorVar[tone]} />
        )}
      </div>

      {percent !== undefined && (
        <div className="th-progress-track" style={{ height: 5 }} aria-hidden="true">
          <div
            style={{
              width: `${Math.min(100, Math.max(0, percent))}%`,
              height: '100%',
              borderRadius: 99,
              background: accentColorVar[tone],
              transition: 'width 350ms ease',
            }}
          />
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`th-metric-card ${compact ? 'th-metric-card-compact' : ''}`}
        onClick={onClick}
      >
        {inner}
      </button>
    );
  }

  return (
    <article className={`th-metric-card ${compact ? 'th-metric-card-compact' : ''}`}>
      {inner}
    </article>
  );
}

// 5. TheologyDashboardHeader (Compact executive header — replaces giant dark hero banner)
export function TheologyDashboardHeader({
  greeting,
  displayName,
  dateLabel,
  planLabel = 'Plano Teológico 2027',
  initials,
  isPreStart,
  daysUntilStart,
  startDateLabel,
  continueLabel = 'Continuar estudando',
  onContinue,
  onOpenAnalytics,
}: {
  greeting: string;
  displayName: string;
  dateLabel: string;
  planLabel?: string;
  initials: string;
  isPreStart: boolean;
  daysUntilStart: number;
  startDateLabel: string;
  continueLabel?: string;
  onContinue: () => void;
  onOpenAnalytics?: () => void;
}) {
  return (
    <div className="th-stack-sm">
      <header className="th-dash-v4-header" data-testid="dashboard-header-v4">
        <div className="th-dash-v4-identity">
          <TheologyAvatar initials={initials} size={44} label={displayName} />
          <div style={{ minWidth: 0 }}>
            <h1 className="th-dash-v4-title">
              {greeting}{displayName ? `, ${displayName}` : ''}
            </h1>
            <div className="th-dash-v4-sub">
              <span style={{ textTransform: 'capitalize' }}>{dateLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{planLabel}</span>
            </div>
          </div>
        </div>

        <div className="th-dash-v4-actions">
          {onOpenAnalytics && (
            <TheologyButton variant="outlined" size="sm" onClick={onOpenAnalytics}>
              Minha evolução
            </TheologyButton>
          )}
          <TheologyButton size="sm" icon={<Play size={14} />} onClick={onContinue}>
            {continueLabel}
          </TheologyButton>
        </div>
      </header>

      {isPreStart && (
        <div className="th-prestart-strip" role="status" data-testid="prestart-notice">
          <div className="th-row" style={{ gap: 10 }}>
            <CalendarDays size={16} style={{ color: 'var(--ds-academic)', flexShrink: 0 }} aria-hidden="true" />
            <span>
              <strong>Período de preparação:</strong> faltam{' '}
              <strong className="tabular-nums">{daysUntilStart} dia(s)</strong> para o início oficial do plano em{' '}
              <strong>{startDateLabel}</strong>. Nenhuma atividade futura consta como atrasada.
            </span>
          </div>
          <button
            type="button"
            className="th-btn th-btn-ghost th-btn-sm"
            onClick={onContinue}
            style={{ color: 'var(--ds-academic)' }}
          >
            <span>Explorar primeira aula</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

// 6. TheologyWeeklyGoal
export function TheologyWeeklyGoal({
  weeklyMinutes,
  goalMinutes,
  streakDays,
  longestStreakDays,
  onOpenFocus,
}: {
  weeklyMinutes: number;
  goalMinutes: number;
  streakDays: number;
  longestStreakDays: number;
  onOpenFocus: () => void;
}) {
  const pct = Math.min(100, Math.round((weeklyMinutes / Math.max(30, goalMinutes)) * 100));
  const doneHours = (weeklyMinutes / 60).toFixed(1);
  const goalHours = (goalMinutes / 60).toFixed(1);

  return (
    <section className="th-chart-card" aria-label="Meta semanal de estudo">
      <div className="th-chart-header">
        <div>
          <h3 className="t-title-md">Meta Semanal</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
            Ritmo de foco dos últimos 7 dias
          </p>
        </div>
        <TheologyButton size="sm" variant="outlined" onClick={onOpenFocus}>
          Iniciar foco
        </TheologyButton>
      </div>

      <div className="th-row" style={{ gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        <TheologyRadialProgress
          percent={pct}
          label="Meta semanal"
          valueLabel={`${pct}%`}
          sublabel={`${doneHours}h/${goalHours}h`}
          color="var(--ds-achievement)"
          size={104}
          strokeWidth={9}
        />
        <div className="th-stack-sm" style={{ flex: 1, minWidth: 160 }}>
          <div className="th-between" style={{ padding: '8px 12px', borderRadius: 10, background: 'var(--ds-canvas)' }}>
            <span className="th-row" style={{ gap: 8, fontSize: '0.8rem', color: 'var(--ds-text-secondary)' }}>
              <Flame size={15} style={{ color: 'var(--ds-achievement)' }} aria-hidden="true" />
              Sequência atual
            </span>
            <strong className="tabular-nums">{streakDays} dia(s)</strong>
          </div>
          <div className="th-between" style={{ padding: '8px 12px', borderRadius: 10, background: 'var(--ds-canvas)' }}>
            <span className="th-row" style={{ gap: 8, fontSize: '0.8rem', color: 'var(--ds-text-secondary)' }}>
              <Target size={15} style={{ color: 'var(--ds-academic)' }} aria-hidden="true" />
              Maior sequência
            </span>
            <strong className="tabular-nums">{longestStreakDays} dia(s)</strong>
          </div>
          <div className="th-between" style={{ padding: '8px 12px', borderRadius: 10, background: 'var(--ds-canvas)' }}>
            <span className="th-row" style={{ gap: 8, fontSize: '0.8rem', color: 'var(--ds-text-secondary)' }}>
              <Clock size={15} style={{ color: 'var(--ds-devotional)' }} aria-hidden="true" />
              Restante na semana
            </span>
            <strong className="tabular-nums">
              {Math.max(0, Math.round((goalMinutes - weeklyMinutes) / 6) / 10).toFixed(1)}h
            </strong>
          </div>
        </div>
      </div>
    </section>
  );
}

// 7. TheologySubjectCard (Individual Discipline Card)
export function TheologySubjectCard({
  item,
  onSelect,
}: {
  item: DisciplineBreakdownItem;
  onSelect: () => void;
}) {
  const visual = getDisciplineVisual(item.discipline);
  return (
    <button type="button" className="th-subject-card" onClick={onSelect}>
      <div className="th-between" style={{ alignItems: 'flex-start' }}>
        <div className="th-row" style={{ gap: 12, alignItems: 'flex-start' }}>
          <SemanticIconBox tone={visual.tone} size="md">
            <DisciplineIcon discipline={item.discipline} size={19} />
          </SemanticIconBox>
          <div>
            <h3 className="t-title-md" style={{ color: 'var(--ds-text-primary)' }}>
              {item.discipline}
            </h3>
            <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
              {item.totalLessons} encontros · {item.totalBooks} obra(s) · {item.totalAssignments} entrega(s)
            </span>
          </div>
        </div>
        <span className="t-title-md tabular-nums" style={{ color: visual.colorVar, fontWeight: 700 }}>
          {item.percent}%
        </span>
      </div>

      <div className="th-progress-track" style={{ height: 6 }}>
        <div
          style={{
            width: `${item.percent}%`,
            height: '100%',
            borderRadius: 99,
            background: visual.colorVar,
            transition: 'width 350ms ease',
          }}
        />
      </div>

      <div className="th-between" style={{ fontSize: '0.78rem', color: 'var(--ds-text-secondary)' }}>
        <span className="tabular-nums">{item.completedLessons} concluída(s) · {item.pendingLessons} pendente(s)</span>
        <span className="tabular-nums">{(item.studyMinutes / 60).toFixed(1)}h focadas</span>
      </div>

      {item.nextLesson && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            background: 'var(--ds-canvas)',
            fontSize: '0.78rem',
            color: 'var(--ds-text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Próximo: <strong>{item.nextLesson.topic}</strong>
          </span>
          <span className="tabular-nums" style={{ color: 'var(--ds-text-muted)', flexShrink: 0 }}>
            {formatDate(item.nextLesson.date)}
          </span>
        </div>
      )}
    </button>
  );
}

// 8. TheologyBookProgressCard (Original Editorial Typographic Book Jacket — No fabricated artwork)
export function TheologyBookProgressCard({
  title,
  author,
  discipline,
  publisher,
  coverUrl = '',
  formats = [],
  location = '',
  usage = '',
  status,
  progressPercent,
  favorite,
  onProgressChange,
  onToggleFavorite,
  onOpenDetail,
  onOpen,
}: {
  title: string;
  author: string;
  discipline: string;
  publisher: string;
  coverUrl?: string;
  formats?: ('kindle' | 'physical')[];
  location?: string;
  usage?: string;
  status: 'Não iniciado' | 'Em andamento' | 'Concluído' | 'Pausado' | 'Lista de desejos';
  progressPercent: number;
  favorite: boolean;
  onProgressChange?: (nextPercent: number, nextStatus: 'Não iniciado' | 'Em andamento' | 'Concluído') => void;
  onToggleFavorite: () => void;
  onOpenDetail?: () => void;
  onOpen?: () => void;
}) {
  const handleOpen = onOpenDetail ?? onOpen ?? (() => {});
  const visual = getDisciplineVisual(discipline);
  const coverGradient = `linear-gradient(135deg, #142438 0%, ${visual.color} 100%)`;

  return (
    <article className="th-book-progress-card">
      <div className="th-book-cover" style={{ background: coverGradient }}>
        {coverUrl && /^https?:\/\//i.test(coverUrl) && (
          <img
            className="th-book-cover-image"
            src={coverUrl}
            alt={`Capa de ${title}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        )}
        <div className="th-between" style={{ alignItems: 'flex-start' }}>
          <span
            style={{
              fontSize: '0.68rem',
              fontWeight: 600,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.82)',
            }}
          >
            {visual.shortLabel}
          </span>
          <button
            type="button"
            aria-label={favorite ? `Remover ${title} dos favoritos` : `Favoritar ${title}`}
            onClick={onToggleFavorite}
            style={{
              border: 0,
              background: 'rgba(255,255,255,0.16)',
              color: favorite ? '#F6D38B' : '#FFFFFF',
              width: 30,
              height: 30,
              borderRadius: 8,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Heart size={14} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleOpen}
          style={{ border: 0, background: 'transparent', padding: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}
        >
          <h3 className="th-book-cover-title">{title}</h3>
          <div className="th-book-cover-author">{author || 'Autor conforme bibliografia oficial'}</div>
          {formats.length > 0 && (
            <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
              {formats.includes('kindle') && (
                <span style={{ padding: '3px 6px', borderRadius: 6, background: 'rgba(255,255,255,0.18)', fontSize: '0.68rem', fontWeight: 700 }}>
                  KINDLE
                </span>
              )}
              {formats.includes('physical') && (
                <span style={{ padding: '3px 6px', borderRadius: 6, background: 'rgba(255,255,255,0.18)', fontSize: '0.68rem', fontWeight: 700 }}>
                  FÍSICO
                </span>
              )}
            </div>
          )}
        </button>
      </div>

      <div className="th-stack-sm" style={{ padding: 14, flex: 1, justifyContent: 'space-between' }}>
        <div className="th-stack-xs" style={{ gap: 4 }}>
          <div className="th-between">
            <TheologyBadge
              tone={status === 'Concluído' ? 'success' : status === 'Em andamento' ? 'primary' : 'neutral'}
            >
              {status}
            </TheologyBadge>
            <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-text-secondary)' }}>
              {progressPercent}%
            </span>
          </div>
          <div className="th-progress-track" style={{ height: 6 }}>
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                borderRadius: 99,
                background: status === 'Concluído' ? 'var(--ds-devotional)' : 'var(--ds-library)',
              }}
            />
          </div>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)', marginTop: 4 }}>
            {location || 'Bibliografia oficial'}{publisher ? ` · ${publisher}` : ''}
          </p>
          {usage && (
            <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', fontSize: '0.78rem' }}>
              {usage}
            </p>
          )}
        </div>

        <div className="th-row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {onProgressChange && (
            <select
              className="th-select"
              style={{ minHeight: 34, padding: '4px 8px', fontSize: '0.78rem', flex: 1 }}
              aria-label={`Progresso de leitura de ${title}`}
              value={progressPercent}
              onChange={e => {
                const pct = Number(e.target.value);
                const nextStatus = pct >= 100 ? 'Concluído' : pct > 0 ? 'Em andamento' : 'Não iniciado';
                onProgressChange(pct, nextStatus);
              }}
            >
              <option value={0}>0% — Não iniciado</option>
              <option value={25}>25% — Em andamento</option>
              <option value={50}>50% — Metade lida</option>
              <option value={75}>75% — Reta final</option>
              <option value={100}>100% — Concluído</option>
            </select>
          )}
          <TheologyButton size="sm" variant="ghost" onClick={handleOpen}>
            Detalhes
          </TheologyButton>
        </div>
      </div>
    </article>
  );
}

// 9. TheologyActivityTimeline
export interface ActivityTimelineEntry {
  id: string;
  dateLabel: string;
  title: string;
  subtitle: string;
  tone: SemanticTone;
  done?: boolean;
  onClick?: () => void;
}
export function TheologyActivityTimeline({
  title,
  items,
  emptyLabel = 'Nenhuma atividade prevista nesta seção.',
}: {
  title?: string;
  items: ActivityTimelineEntry[];
  emptyLabel?: string;
}) {
  return (
    <section className="th-chart-card" aria-label={title || 'Linha do tempo de atividades'}>
      {title && <h3 className="t-title-md">{title}</h3>}
      {items.length === 0 ? (
        <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
          {emptyLabel}
        </p>
      ) : (
        <div className="th-stack-sm">
          {items.map(item => {
            const body = (
              <div className="th-row" style={{ alignItems: 'flex-start', width: '100%' }}>
                <SemanticIconBox tone={item.done ? 'green' : item.tone} size="sm">
                  {item.done ? <CheckCircle2 size={15} /> : <BookOpen size={15} />}
                </SemanticIconBox>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="th-between" style={{ gap: 8 }}>
                    <strong className="t-title-sm" style={{ color: 'var(--ds-text-primary)' }}>
                      {item.title}
                    </strong>
                    <span className="t-label-sm tabular-nums" style={{ color: 'var(--ds-text-muted)', flexShrink: 0 }}>
                      {item.dateLabel}
                    </span>
                  </div>
                  <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                    {item.subtitle}
                  </p>
                </div>
              </div>
            );

            return item.onClick ? (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                style={{
                  border: '1px solid var(--ds-border-subtle)',
                  background: 'var(--ds-canvas)',
                  borderRadius: 10,
                  padding: '10px 12px',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                {body}
              </button>
            ) : (
              <div
                key={item.id}
                style={{
                  border: '1px solid var(--ds-border-subtle)',
                  background: 'var(--ds-canvas)',
                  borderRadius: 10,
                  padding: '10px 12px',
                }}
              >
                {body}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// 10. TheologyAchievementCard (Original Vector SVG Emblem — Unlocked vs Locked)
function AchievementVectorEmblem({
  unlocked,
  category,
}: {
  unlocked: boolean;
  category: AchievementItem['category'];
}) {
  const fill = unlocked
    ? category === 'devotional'
      ? '#238C77'
      : category === 'library'
        ? '#9272CB'
        : category === 'consistency'
          ? '#DC8C38'
          : '#C5A572'
    : '#94A3B8';

  return (
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id={`emb-${category}-${unlocked ? 'on' : 'off'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity={unlocked ? 0.95 : 0.3} />
          <stop offset="100%" stopColor={unlocked ? '#142438' : '#64748B'} stopOpacity={unlocked ? 0.95 : 0.25} />
        </linearGradient>
      </defs>
      <polygon
        points="26,3 46,14.5 46,37.5 26,49 6,37.5 6,14.5"
        fill={`url(#emb-${category}-${unlocked ? 'on' : 'off'})`}
        stroke={unlocked ? '#C5A572' : 'var(--ds-border)'}
        strokeWidth="2"
      />
      <circle cx="26" cy="26" r="13" fill="rgba(255,255,255,0.14)" />
      {unlocked ? (
        <path
          d="M20 26.5L24.2 30.5L32.5 21.5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M22 25V22.5C22 20.3 23.8 18.5 26 18.5C28.2 18.5 30 20.3 30 22.5V25M20.5 25H31.5V33H20.5V25Z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function TheologyAchievementCard({ item }: { item: AchievementItem }) {
  return (
    <article className={`th-achievement-card ${item.unlocked ? 'unlocked' : 'locked'}`}>
      <div className="th-row" style={{ alignItems: 'flex-start', gap: 14 }}>
        <AchievementVectorEmblem unlocked={item.unlocked} category={item.category} />
        <div className="th-stack-xs" style={{ flex: 1, minWidth: 0 }}>
          <div className="th-between" style={{ gap: 8 }}>
            <h3 className="t-title-md">{item.title}</h3>
            <TheologyBadge tone={item.unlocked ? 'gold' : 'neutral'} icon={item.unlocked ? <Award size={12} /> : <Lock size={11} />}>
              {item.unlocked ? 'Desbloqueada' : 'Em progresso'}
            </TheologyBadge>
          </div>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
            {item.description}
          </p>
        </div>
      </div>

      <div className="th-stack-xs" style={{ gap: 5 }}>
        <div className="th-between" style={{ fontSize: '0.76rem' }}>
          <span style={{ color: 'var(--ds-text-muted)' }}>Progresso real</span>
          <strong className="tabular-nums">{item.progressText}</strong>
        </div>
        <div className="th-progress-track" style={{ height: 6 }}>
          <div
            style={{
              width: `${item.progressPercent}%`,
              height: '100%',
              borderRadius: 99,
              background: item.unlocked ? 'var(--ds-gold)' : 'var(--ds-academic)',
              transition: 'width 350ms ease',
            }}
          />
        </div>
      </div>
    </article>
  );
}

export { Sparkles };
