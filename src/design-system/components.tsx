import React, { useEffect, useId } from 'react';
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Heart,
  LibraryBig,
  LoaderCircle,
  Menu,
  Minus,
  Monitor,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { ThemeMode } from './tokens';

/**
 * Plano Teológico 2027 — Design System 3.0
 * Biblioteca Oficial Web com todos os 38 componentes Theology* reutilizáveis.
 */

// 1. TheologyButton
export type TheologyButtonVariant = 'primary' | 'secondary' | 'outlined' | 'ghost' | 'danger';
export interface TheologyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TheologyButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}
export function TheologyButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: TheologyButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`th-btn th-btn-${variant} ${size !== 'md' ? `th-btn-${size}` : ''} ${fullWidth ? 'th-btn-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {loading ? <LoaderCircle size={16} className="ds-spin" aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}

// 2. TheologyIconButton
export interface TheologyIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  bordered?: boolean;
  active?: boolean;
}
export function TheologyIconButton({
  label,
  bordered = false,
  active = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: TheologyIconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`th-icon-btn ${bordered ? 'bordered' : ''} ${active ? 'active' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

// 3. TheologyOutlinedButton
export function TheologyOutlinedButton(props: Omit<TheologyButtonProps, 'variant'>) {
  return <TheologyButton {...props} variant="outlined" />;
}

// 4. TheologyTextField
export interface TheologyTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  multiline?: boolean;
  rows?: number;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  minLength?: number;
}
export function TheologyTextField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  multiline = false,
  rows = 3,
  error,
  hint,
  required,
  disabled,
  minLength,
}: TheologyTextFieldProps) {
  const id = useId();
  return (
    <div className="th-field">
      <label className="th-field-label" htmlFor={id}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          className={`th-textarea ${error ? 'has-error' : ''}`}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
        />
      ) : (
        <input
          id={id}
          type={type}
          className={`th-input ${error ? 'has-error' : ''}`}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          minLength={minLength}
          aria-invalid={Boolean(error) || undefined}
        />
      )}
      {error && <span className="th-field-error" role="alert">{error}</span>}
      {!error && hint && <span className="th-field-hint">{hint}</span>}
    </div>
  );
}

// 5. TheologySearchBar
export function TheologySearchBar({
  value,
  onChange,
  placeholder = 'Pesquisar…',
  ariaLabel = 'Pesquisar',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  return (
    <div className="th-searchbar">
      <Search size={16} aria-hidden="true" style={{ color: 'var(--ds-text-muted)', flexShrink: 0 }} />
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
      {value && (
        <TheologyIconButton label="Limpar busca" onClick={() => onChange('')} style={{ width: 28, height: 28, minWidth: 28 }}>
          <X size={14} />
        </TheologyIconButton>
      )}
    </div>
  );
}

// 6. TheologyCard
export interface TheologyCardProps {
  children: React.ReactNode;
  highlighted?: boolean;
  warning?: boolean;
  compact?: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}
export function TheologyCard({
  children,
  highlighted = false,
  warning = false,
  compact = false,
  onClick,
  className = '',
  style,
}: TheologyCardProps) {
  const classes = `th-card ${compact ? 'th-card-compact' : ''} ${highlighted ? 'th-card-highlighted' : ''} ${warning ? 'th-card-warning' : ''} ${onClick ? 'th-card-interactive' : ''} ${className}`.trim();
  if (onClick) {
    return (
      <button type="button" className={classes} style={style} onClick={onClick}>
        {children}
      </button>
    );
  }
  return <section className={classes} style={style}>{children}</section>;
}

// 21. TheologyBadge (clean editorial label)
export type TheologyBadgeTone = 'neutral' | 'primary' | 'gold' | 'success' | 'warning' | 'error' | 'info' | 'accent';
export function TheologyBadge({
  children,
  tone = 'neutral',
  icon,
}: {
  children: React.ReactNode;
  tone?: TheologyBadgeTone;
  icon?: React.ReactNode;
}) {
  const mappedTone = tone === 'info' ? 'primary' : tone === 'accent' ? 'gold' : tone;
  return (
    <span className={`th-badge th-badge-${mappedTone}`}>
      {icon}
      <span>{children}</span>
    </span>
  );
}

// 7. TheologyLessonCard
export function TheologyLessonCard({
  dateLabel,
  discipline,
  typeLabel,
  schedule,
  topic,
  scripture,
  status,
  onOpen,
  trailing,
}: {
  dateLabel: string;
  discipline: string;
  typeLabel: string;
  schedule?: string;
  topic: string;
  scripture?: string;
  status: string;
  onOpen?: () => void;
  trailing?: React.ReactNode;
}) {
  const tone: TheologyBadgeTone = status === 'Sim' ? 'success' : status === 'Parcial' ? 'warning' : 'neutral';
  const statusText = status === 'Sim' ? 'Concluída' : status === 'Parcial' ? 'Parcial' : 'Pendente';
  return (
    <TheologyCard compact>
      <div className="th-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div className="th-stack-xs" style={{ flex: 1, minWidth: 200 }}>
          <div className="th-meta-line">
            <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--ds-text-primary)' }}>{dateLabel}</span>
            <span className="th-meta-sep" aria-hidden="true">·</span>
            <span>{discipline}</span>
            <span className="th-meta-sep" aria-hidden="true">·</span>
            <span>{typeLabel}</span>
            {schedule && (
              <>
                <span className="th-meta-sep" aria-hidden="true">·</span>
                <span className="tabular-nums">{schedule}</span>
              </>
            )}
          </div>
          <h3 className="t-title-lg" style={{ color: 'var(--ds-text-primary)' }}>{topic}</h3>
          {scripture && (
            <div className="th-meta-line" style={{ color: 'var(--ds-ocean)' }}>
              <BookOpen size={14} aria-hidden="true" />
              <span>{scripture}</span>
            </div>
          )}
        </div>
        <div className="th-row" style={{ gap: 8 }}>
          <TheologyBadge tone={tone} icon={status === 'Sim' ? <Check size={12} /> : undefined}>
            {statusText}
          </TheologyBadge>
          {trailing}
          {onOpen && (
            <TheologyIconButton label={`Abrir aula ${topic}`} bordered onClick={onOpen}>
              <ChevronRight size={16} />
            </TheologyIconButton>
          )}
        </div>
      </div>
    </TheologyCard>
  );
}

// 8. TheologyDevotionalCard
export function TheologyDevotionalCard({
  dateLabel,
  themeBlock,
  scripture,
  reading,
  completed,
  onToggle,
  onRead,
}: {
  dateLabel: string;
  themeBlock: string;
  scripture: string;
  reading: string;
  completed: boolean;
  onToggle?: () => void;
  onRead?: () => void;
}) {
  return (
    <TheologyCard compact>
      <div className="th-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div className="th-stack-xs" style={{ flex: 1, minWidth: 200 }}>
          <div className="th-meta-line">
            <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--ds-gold-text)' }}>{dateLabel}</span>
            <span className="th-meta-sep" aria-hidden="true">·</span>
            <span>{themeBlock}</span>
          </div>
          <h3 className="t-title-lg">{scripture}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{reading}</p>
        </div>
        <div className="th-row" style={{ gap: 8 }}>
          {onToggle && (
            <TheologyButton
              size="sm"
              variant={completed ? 'secondary' : 'outlined'}
              onClick={onToggle}
              icon={completed ? <CheckCircle2 size={15} /> : <Heart size={15} />}
            >
              {completed ? 'Concluído' : 'Concluir'}
            </TheologyButton>
          )}
          {onRead && (
            <TheologyButton size="sm" variant="ghost" onClick={onRead}>
              Ler
            </TheologyButton>
          )}
        </div>
      </div>
    </TheologyCard>
  );
}

// 9. TheologyBookCard
export function TheologyBookCard({
  discipline,
  title,
  author,
  publisher,
  location,
  usage,
  onSelect,
}: {
  discipline: string;
  title: string;
  author: string;
  publisher: string;
  location: string;
  usage: string;
  onSelect?: () => void;
}) {
  return (
    <TheologyCard compact onClick={onSelect}>
      <div className="th-row" style={{ alignItems: 'flex-start' }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 8,
            background: 'var(--ds-primary-subtle)',
            color: 'var(--ds-ocean)',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <BookMarked size={18} aria-hidden="true" />
        </div>
        <div className="th-stack-xs" style={{ flex: 1, minWidth: 0 }}>
          <div className="th-meta-line">
            <span style={{ fontWeight: 600, color: 'var(--ds-gold-text)' }}>{discipline}</span>
            <span className="th-meta-sep" aria-hidden="true">·</span>
            <span>{publisher || 'Editora registrada na planilha'}</span>
          </div>
          <h3 className="t-title-lg" style={{ color: 'var(--ds-text-primary)' }}>{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{author}</p>
          <div className="th-meta-line">
            <LibraryBig size={13} aria-hidden="true" />
            <span>{location || 'Bibliografia oficial'}</span>
            {usage && (
              <>
                <span className="th-meta-sep" aria-hidden="true">·</span>
                <span>{usage}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </TheologyCard>
  );
}

// 10. TheologyAssignmentCard
export function TheologyAssignmentCard({
  dateLabel,
  discipline,
  title,
  criteria,
  model,
  status,
  grade,
  onStatusChange,
  onGradeChange,
}: {
  dateLabel: string;
  discipline: string;
  title: string;
  criteria: string;
  model: string;
  status: string;
  grade: number | null;
  onStatusChange: (s: string) => void;
  onGradeChange: (g: number | null) => void;
}) {
  return (
    <TheologyCard compact>
      <div className="th-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div className="th-stack-xs" style={{ flex: 1, minWidth: 220 }}>
          <div className="th-meta-line">
            <CalendarDays size={13} aria-hidden="true" />
            <span className="tabular-nums" style={{ fontWeight: 600 }}>{dateLabel}</span>
            <span className="th-meta-sep" aria-hidden="true">·</span>
            <span style={{ color: 'var(--ds-gold-text)', fontWeight: 600 }}>{discipline}</span>
            <span className="th-meta-sep" aria-hidden="true">·</span>
            <span>Modelo: {model || '—'}</span>
          </div>
          <h3 className="t-title-lg">{title}</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{criteria}</p>
        </div>
        <div className="th-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <select
            className="th-select"
            style={{ width: 130 }}
            aria-label={`Status de ${title}`}
            value={status}
            onChange={e => onStatusChange(e.target.value)}
          >
            <option value="Não">Pendente</option>
            <option value="Parcial">Em andamento</option>
            <option value="Sim">Entregue</option>
          </select>
          <input
            type="number"
            className="th-input tabular-nums"
            style={{ width: 88 }}
            min={0}
            max={10}
            step={0.1}
            placeholder="Nota"
            aria-label={`Nota de ${title}`}
            value={grade ?? ''}
            onChange={e => onGradeChange(e.target.value === '' ? null : Number(e.target.value))}
          />
        </div>
      </div>
    </TheologyCard>
  );
}

// 11. TheologyStatCard
export function TheologyStatCard({
  label,
  value,
  supportingText,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  supportingText: string;
  icon?: React.ReactNode;
  tone?: 'primary' | 'gold' | 'success' | 'warning';
}) {
  const accentMap = {
    primary: 'var(--ds-ocean)',
    gold: 'var(--ds-gold-text)',
    success: 'var(--ds-success)',
    warning: 'var(--ds-warning-text)',
  };
  return (
    <TheologyCard compact>
      <div className="th-between" style={{ marginBottom: 8 }}>
        <span className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>{label}</span>
        {icon && <span style={{ color: accentMap[tone] }} aria-hidden="true">{icon}</span>}
      </div>
      <div className="t-headline-lg tabular-nums" style={{ color: 'var(--ds-text-primary)', marginBottom: 4 }}>
        {value}
      </div>
      <div className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{supportingText}</div>
    </TheologyCard>
  );
}

// 12. TheologyProgressCard
export function TheologyProgressCard({
  title,
  valueLabel,
  percent,
  subtitle,
  tone = 'primary',
}: {
  title: string;
  valueLabel: string;
  percent: number;
  subtitle?: string;
  tone?: 'primary' | 'gold' | 'success' | 'warning';
}) {
  return (
    <TheologyCard compact>
      <TheologyProgressIndicator label={title} valueLabel={valueLabel} percent={percent} tone={tone} />
      {subtitle && (
        <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)', marginTop: 8 }}>
          {subtitle}
        </p>
      )}
    </TheologyCard>
  );
}

// 13. TheologyTopAppBar
export function TheologyTopAppBar({
  groupLabel,
  pageTitle,
  onOpenMobileMenu,
  rightContent,
}: {
  groupLabel: string;
  pageTitle: string;
  onOpenMobileMenu: () => void;
  rightContent?: React.ReactNode;
}) {
  return (
    <header className="ds-topbar">
      <div className="ds-topbar-left">
        <TheologyIconButton
          label="Abrir navegação"
          className="ds-mobile-only"
          bordered
          onClick={onOpenMobileMenu}
        >
          <Menu size={18} />
        </TheologyIconButton>
        <nav aria-label="Localização atual" className="ds-breadcrumbs">
          <span className="ds-breadcrumbs-group ds-desktop-only">{groupLabel}</span>
          <span className="ds-breadcrumbs-sep ds-desktop-only" aria-hidden="true">/</span>
          <span className="ds-breadcrumbs-current">{pageTitle}</span>
        </nav>
      </div>
      <div className="ds-topbar-actions">{rightContent}</div>
    </header>
  );
}

// 14. TheologyNavigationBar (compact mobile bottom bar)
export interface NavLinkItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}
export function TheologyNavigationBar({
  items,
  activeId,
  onSelect,
}: {
  items: NavLinkItem[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav
      aria-label="Navegação inferior"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        borderTop: '1px solid var(--ds-border)',
        background: 'var(--ds-surface)',
        padding: '6px 4px',
      }}
    >
      {items.map(item => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={active ? 'page' : undefined}
            style={{
              border: 0,
              background: 'transparent',
              color: active ? 'var(--ds-primary)' : 'var(--ds-text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
              padding: '6px 4px',
              fontSize: '0.72rem',
              fontWeight: active ? 700 : 500,
              minHeight: 48,
            }}
          >
            {item.icon}
            <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

// 15. TheologyNavigationRail (tablet/compact vertical rail)
export function TheologyNavigationRail({
  items,
  activeId,
  onSelect,
}: {
  items: NavLinkItem[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav
      aria-label="Trilho de navegação"
      style={{
        width: 72,
        background: 'var(--ds-surface)',
        borderRight: '1px solid var(--ds-border)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        padding: '12px 6px',
      }}
    >
      {items.map(item => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
            style={{
              width: 54,
              minHeight: 48,
              borderRadius: 10,
              border: 0,
              background: active ? 'var(--ds-primary-subtle)' : 'transparent',
              color: active ? 'var(--ds-primary)' : 'var(--ds-text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              fontSize: '0.68rem',
              fontWeight: active ? 700 : 500,
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

// 16. TheologySidebar
export interface SidebarGroup {
  title: string;
  items: NavLinkItem[];
}
export function TheologySidebar({
  groups,
  activeId,
  collapsed,
  mobileOpen,
  onSelect,
  onToggleCollapse,
  onCloseMobile,
  brandSubtitle = 'Formação 2027',
  footer,
}: {
  groups: SidebarGroup[];
  activeId: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onSelect: (id: string) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  brandSubtitle?: string;
  footer?: React.ReactNode;
}) {
  return (
    <>
      <aside className={`ds-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Menu principal">
        <div className="ds-sidebar-header">
          <button type="button" className="ds-brand" onClick={() => onSelect('dashboard')}>
            <span className="ds-brand-mark" aria-hidden="true">
              <BookOpen size={18} />
            </span>
            <span className="ds-brand-copy">
              <strong>Plano Teológico</strong>
              <span>{brandSubtitle}</span>
            </span>
          </button>
          <TheologyIconButton
            label="Fechar menu"
            className="ds-mobile-only"
            onClick={onCloseMobile}
            style={{ color: 'var(--ds-nav-text)' }}
          >
            <X size={18} />
          </TheologyIconButton>
        </div>
        <div className="ds-sidebar-scroll">
          {groups.map(group => (
            <div className="ds-nav-group" key={group.title}>
              <div className="ds-nav-group-label">{group.title}</div>
              {group.items.map(item => {
                const active = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ds-nav-item ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      onSelect(item.id);
                      onCloseMobile();
                    }}
                  >
                    {item.icon}
                    <span className="ds-nav-label">{item.label}</span>
                    {item.badge !== undefined && <span className="ds-nav-meta">{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="ds-sidebar-footer">
          {footer}
          <button
            type="button"
            className="ds-collapse-btn ds-desktop-only"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          >
            <ChevronRight
              size={15}
              style={{ transform: collapsed ? 'rotate(0deg)' : 'rotate(180deg)', transition: 'transform 160ms ease' }}
            />
            <span className="ds-sidebar-footer-text">{collapsed ? 'Expandir' : 'Recolher menu'}</span>
          </button>
        </div>
      </aside>
      {mobileOpen && <button type="button" className="ds-scrim" onClick={onCloseMobile} aria-label="Fechar navegação" />}
    </>
  );
}

// 17. TheologyBottomSheet
export function TheologyBottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="th-sheet-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="th-sheet" onClick={e => e.stopPropagation()}>
        <div className="th-between" style={{ marginBottom: 16 }}>
          <h3 className="t-headline-sm">{title}</h3>
          <TheologyIconButton label="Fechar painel" onClick={onClose}>
            <X size={18} />
          </TheologyIconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

// 18. TheologyDialog
export function TheologyDialog({
  open,
  title,
  description,
  width,
  onClose,
  actions,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  width?: number;
  onClose: () => void;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="th-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className="th-dialog"
        style={width ? { maxWidth: width, width: '100%' } : undefined}
        onClick={e => e.stopPropagation()}
      >
        <div className="th-between" style={{ marginBottom: 12 }}>
          <h3 className="t-headline-md">{title}</h3>
          <TheologyIconButton label="Fechar diálogo" onClick={onClose}>
            <X size={18} />
          </TheologyIconButton>
        </div>
        {description && (
          <p className="t-body-md" style={{ color: 'var(--ds-text-secondary)', marginBottom: 16 }}>
            {description}
          </p>
        )}
        {children}
        {actions && (
          <div className="th-row" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

// Accessible toggle switch for DS 4.1
export function TheologySwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div
      className="th-between"
      style={{
        gap: 12,
        padding: '10px 12px',
        borderRadius: 12,
        border: '1px solid var(--ds-border-subtle)',
        background: 'var(--ds-surface)',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <label htmlFor={id} style={{ flex: 1, cursor: disabled ? 'default' : 'pointer' }}>
        <div className="t-label-md" style={{ color: 'var(--ds-text-primary)' }}>{label}</div>
        {description && (
          <div className="t-body-sm" style={{ color: 'var(--ds-text-muted)', marginTop: 2 }}>{description}</div>
        )}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        style={{
          width: 44,
          height: 24,
          borderRadius: 999,
          border: 0,
          padding: 2,
          cursor: disabled ? 'not-allowed' : 'pointer',
          background: checked ? 'var(--ds-academic)' : 'var(--ds-border)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: checked ? 'flex-end' : 'flex-start',
          transition: 'background 150ms ease',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: '#FFFFFF',
            boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
          }}
        />
      </button>
    </div>
  );
}

// 19. TheologySnackbar
export function TheologySnackbar({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  if (!message) return null;
  return (
    <div className="th-snackbar" role="status" aria-live="polite">
      <CheckCircle2 size={16} style={{ color: 'var(--ds-gold)', flexShrink: 0 }} aria-hidden="true" />
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar aviso"
          style={{ border: 0, background: 'transparent', color: '#CBD6E2', padding: 2 }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

// 20. TheologyTooltip
export function TheologyTooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span title={text} style={{ display: 'inline-flex', alignItems: 'center' }}>
      {children}
    </span>
  );
}

// 22. TheologyChip
export function TheologyChip({
  label,
  selected = false,
  onClick,
  icon,
}: {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button type="button" className={`th-chip ${selected ? 'selected' : ''}`} onClick={onClick} aria-pressed={selected}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

// 23. TheologyFilterChip
export function TheologyFilterChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <TheologyChip
      label={label}
      selected={selected}
      onClick={onClick}
      icon={selected ? <Check size={13} aria-hidden="true" /> : undefined}
    />
  );
}

// 24. TheologyTabs
export function TheologyTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="th-tabs" role="tablist">
      {tabs.map(t => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={active === t.id}
          className={`th-tab ${active === t.id ? 'active' : ''}`}
          onClick={() => onChange(t.id)}
        >
          <span>{t.label}</span>
          {t.count !== undefined && (
            <span className="tabular-nums" style={{ opacity: 0.72, fontSize: '0.75rem' }}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// 25. TheologyCalendar
export interface CalendarMarker {
  hasLesson?: boolean;
  hasAssignment?: boolean;
  isCompleted?: boolean;
}
export function TheologyCalendar({
  year,
  monthIndex,
  selectedDate,
  markers,
  onSelectDate,
}: {
  year: number;
  monthIndex: number;
  selectedDate: string;
  markers: Record<string, CalendarMarker>;
  onSelectDate: (isoDate: string) => void;
}) {
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const firstDay = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="th-cal-grid" role="grid" aria-label="Calendário mensal">
      {weekdays.map(w => (
        <div key={w} className="th-cal-weekday" role="columnheader">{w}</div>
      ))}
      {cells.map((day, idx) => {
        if (!day) return <div key={`empty-${idx}`} />;
        const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const m = markers[iso];
        const isSelected = iso === selectedDate;
        return (
          <button
            key={iso}
            type="button"
            className={`th-cal-day ${isSelected ? 'selected' : ''} ${m?.isCompleted ? 'completed' : ''}`}
            onClick={() => onSelectDate(iso)}
            aria-label={`Dia ${day}`}
            aria-pressed={isSelected}
          >
            <span>{day}</span>
            <span className="th-cal-dots" aria-hidden="true">
              {m?.hasLesson && (
                <span
                  className="th-cal-dot"
                  style={{ background: isSelected ? 'var(--ds-gold)' : 'var(--ds-ocean)' }}
                />
              )}
              {m?.hasAssignment && (
                <span className="th-cal-dot" style={{ background: 'var(--ds-warning)' }} />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// 26. TheologyTimeline
export function TheologyTimeline({
  items,
}: {
  items: Array<{ id: string; time: string; title: string; subtitle?: string; done?: boolean }>;
}) {
  return (
    <div className="th-timeline">
      {items.map((item, idx) => (
        <div key={item.id} className="th-timeline-item">
          <div className="th-timeline-rail" aria-hidden="true">
            <span className={`th-timeline-node ${item.done ? 'done' : ''}`} />
            {idx < items.length - 1 && <span className="th-timeline-line" />}
          </div>
          <div className="th-stack-xs" style={{ gap: 2 }}>
            <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-gold-text)' }}>{item.time}</span>
            <strong className="t-title-sm">{item.title}</strong>
            {item.subtitle && <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{item.subtitle}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

// 27. TheologyProgressIndicator
export function TheologyProgressIndicator({
  label,
  valueLabel,
  percent,
  tone = 'primary',
}: {
  label: string;
  valueLabel: string;
  percent: number;
  tone?: 'primary' | 'gold' | 'success' | 'warning';
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className="th-stack-xs" style={{ gap: 6 }}>
      <div className="th-between">
        <span className="t-body-sm" style={{ fontWeight: 500, color: 'var(--ds-text-primary)' }}>{label}</span>
        <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-text-secondary)' }}>{valueLabel}</span>
      </div>
      <div className="th-progress-track" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`th-progress-fill ${tone !== 'primary' ? tone : ''}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

// 28. TheologyCircularProgress
export function TheologyCircularProgress({
  percent,
  label,
  valueLabel,
  size = 86,
  strokeWidth = 7,
  tone = 'primary',
}: {
  percent: number;
  label: string;
  valueLabel: string;
  size?: number;
  strokeWidth?: number;
  tone?: 'primary' | 'gold' | 'success';
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="th-ring-wrap" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: ${valueLabel}`}>
      <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center' }}>
        <svg className="th-ring-svg" width={size} height={size}>
          <circle className="th-ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={strokeWidth} />
          <circle
            className={`th-ring-bar ${tone !== 'primary' ? tone : ''}`}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="t-title-md tabular-nums" style={{ position: 'absolute' }}>{valueLabel}</span>
      </div>
      <span className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>{label}</span>
    </div>
  );
}

// 29. TheologyChart
export function TheologyChart({
  data,
  legendPrimary = 'Concluídas',
  legendTotal = 'Previstas',
}: {
  data: Array<{ label: string; value: number; max: number }>;
  legendPrimary?: string;
  legendTotal?: string;
}) {
  const peak = Math.max(1, ...data.map(d => d.max));
  return (
    <div>
      <div className="th-chart" role="img" aria-label={`Gráfico de barras: ${legendPrimary} e ${legendTotal}`}>
        {data.map(item => {
          const totalPct = Math.max(8, Math.round((item.max / peak) * 100));
          const donePct = item.max > 0 ? Math.round((item.value / item.max) * 100) : 0;
          return (
            <div className="th-chart-col" key={item.label} title={`${item.label}: ${item.value}/${item.max}`}>
              <div className="th-chart-bar-wrap" style={{ height: `${totalPct}%`, flex: 'none' }}>
                <div className="th-chart-bar-fill" style={{ height: `${donePct}%` }} />
              </div>
              <span className="th-chart-label">{item.label}</span>
            </div>
          );
        })}
      </div>
      <div className="th-row" style={{ justifyContent: 'center', marginTop: 12, fontSize: '0.78rem', color: 'var(--ds-text-muted)' }}>
        <span className="th-row" style={{ gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--ds-ocean)' }} />
          {legendPrimary}
        </span>
        <span className="th-row" style={{ gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--ds-surface-subtle)', border: '1px solid var(--ds-border)' }} />
          {legendTotal}
        </span>
      </div>
    </div>
  );
}

// 30. TheologySkeleton
export function TheologySkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="th-stack-sm" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <TheologyCard compact key={i}>
          <div className="th-skeleton" style={{ width: '32%', height: 12, marginBottom: 10 }} />
          <div className="th-skeleton" style={{ width: '78%', height: 18, marginBottom: 8 }} />
          <div className="th-skeleton" style={{ width: '55%', height: 13 }} />
        </TheologyCard>
      ))}
    </div>
  );
}

// 31. TheologyEmptyState
export function TheologyEmptyState({
  title,
  description,
  actionLabel,
  onAction,
  action,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="th-empty">
      <BookOpen size={28} style={{ color: 'var(--ds-gold-text)' }} aria-hidden="true" />
      <h3 className="t-title-lg">{title}</h3>
      <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', maxWidth: 420 }}>{description}</p>
      {action}
      {!action && actionLabel && onAction && (
        <TheologyButton size="sm" onClick={onAction}>{actionLabel}</TheologyButton>
      )}
    </div>
  );
}

// 32. TheologyErrorState
export function TheologyErrorState({
  title = 'Não foi possível concluir a operação',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="th-error-state" role="alert">
      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
      <div className="th-stack-xs" style={{ flex: 1 }}>
        <strong className="t-title-sm">{title}</strong>
        <p className="t-body-sm">{message}</p>
        {onRetry && (
          <div>
            <TheologyButton size="sm" variant="danger" onClick={onRetry}>Tentar novamente</TheologyButton>
          </div>
        )}
      </div>
    </div>
  );
}

// 33. TheologyLoadingState
export function TheologyLoadingState({ label = 'Carregando conteúdo acadêmico…' }: { label?: string }) {
  return (
    <div className="th-stack-md" role="status" aria-live="polite">
      <div className="th-row" style={{ color: 'var(--ds-text-secondary)' }}>
        <LoaderCircle size={18} className="ds-spin" aria-hidden="true" />
        <span className="t-body-sm">{label}</span>
      </div>
      <TheologySkeleton rows={3} />
    </div>
  );
}

// 34. TheologySectionHeader
export function TheologySectionHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="th-section-header">
      <div>
        {eyebrow && <span className="th-eyebrow">{eyebrow}</span>}
        <h2 className="t-headline-md">{title}</h2>
        {description && (
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginTop: 4, maxWidth: 680 }}>
            {description}
          </p>
        )}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

// 35. TheologyDivider
export function TheologyDivider() {
  return <hr className="th-divider" />;
}

// 36. TheologyAvatar
export function TheologyAvatar({
  initials,
  size = 36,
  label,
}: {
  initials: string;
  size?: number;
  label?: string;
}) {
  return (
    <span
      className="th-avatar"
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.38)) }}
      aria-label={label}
    >
      {initials.slice(0, 2).toUpperCase()}
    </span>
  );
}

// 37. TheologyReadingToolbar
export function TheologyReadingToolbar({
  fontScale,
  onFontScaleChange,
  lineHeight,
  onLineHeightChange,
  themeMode,
  onThemeChange,
}: {
  fontScale: number;
  onFontScaleChange: (scale: number) => void;
  lineHeight: number;
  onLineHeightChange: (lh: number) => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}) {
  return (
    <div className="th-row-wrap" style={{ gap: 12 }}>
      <div className="th-row" style={{ gap: 6 }}>
        <span className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>Fonte</span>
        <TheologyIconButton
          label="Diminuir fonte"
          bordered
          onClick={() => onFontScaleChange(Math.max(0.85, Math.round((fontScale - 0.1) * 100) / 100))}
        >
          <Minus size={14} />
        </TheologyIconButton>
        <span className="t-label-md tabular-nums" style={{ minWidth: 42, textAlign: 'center' }}>
          {Math.round(fontScale * 100)}%
        </span>
        <TheologyIconButton
          label="Aumentar fonte"
          bordered
          onClick={() => onFontScaleChange(Math.min(1.35, Math.round((fontScale + 0.1) * 100) / 100))}
        >
          <Plus size={14} />
        </TheologyIconButton>
      </div>
      <div className="th-row" style={{ gap: 6 }}>
        <span className="t-label-md" style={{ color: 'var(--ds-text-secondary)' }}>Entrelinha</span>
        <select
          className="th-select"
          style={{ width: 112, minHeight: 36, padding: '4px 8px' }}
          aria-label="Espaçamento entre linhas"
          value={lineHeight}
          onChange={e => onLineHeightChange(Number(e.target.value))}
        >
          <option value={1.45}>Compacta</option>
          <option value={1.65}>Editorial</option>
          <option value={1.85}>Ampla</option>
        </select>
      </div>
      <TheologyThemeSelector value={themeMode} onChange={onThemeChange} compact />
    </div>
  );
}

// 38. TheologyThemeSelector
export function TheologyThemeSelector({
  value,
  onChange,
  compact = false,
}: {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}) {
  const options: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: 'Claro', icon: <Sun size={14} /> },
    { id: 'dark', label: 'Escuro', icon: <Moon size={14} /> },
    { id: 'sepia', label: 'Sépia', icon: <BookOpen size={14} /> },
    { id: 'system', label: 'Sistema', icon: <Monitor size={14} /> },
  ];

  return (
    <div className="th-theme-selector" role="radiogroup" aria-label="Tema visual">
      {options.map(opt => (
        <button
          key={opt.id}
          type="button"
          role="radio"
          aria-checked={value === opt.id}
          aria-label={`Tema ${opt.label}`}
          title={`Tema ${opt.label}`}
          className={`th-theme-opt ${value === opt.id ? 'active' : ''}`}
          onClick={() => onChange(opt.id)}
        >
          {opt.icon}
          {!compact && <span>{opt.label}</span>}
        </button>
      ))}
    </div>
  );
}

export { Clock, Sparkles };

// Design System 4.0 Exports (20 new/evolved components + TheologyCharts)
export {
  TheologyChartTooltip,
  TheologyChartLegend,
  TheologyPeriodSelector,
  TheologyEmptyChart,
  TheologyRadialProgress,
  TheologyMultiRingChart,
  TheologyBarChart,
  TheologyAreaChart,
  TheologyLineChart,
  TheologyHorizontalDisciplineChart,
  TheologyDistributionChart,
  TheologyHeatmap,
  TheologyBiblicalProgressChart,
} from './charts';

export {
  TheologyBentoGrid,
  TheologyBentoItem,
  TheologySparkline,
  TheologyTrendIndicator,
  TheologyMetricCard,
  TheologyDashboardHeader,
  TheologyWeeklyGoal,
  TheologySubjectCard,
  TheologyBookProgressCard,
  TheologyActivityTimeline,
  TheologyAchievementCard,
} from './componentsV4';

// Design System 4.1 Exports (RF01–RF07)
export {
  TheologyGoogleSignInButton,
  TheologyAccountCard,
  TheologyAuthWelcomeModal,
  TheologySyncStatus,
  TheologySyncDialog,
  TheologyAcademicPlanSelector,
  TheologyAcademicPlanCard,
  TheologySubjectForm,
  TheologyBookForm,
  TheologyBookSelector,
  TheologyReadingPlanner,
  TheologyConfirmationDialog,
  type SubjectFormValues,
  type BookFormSubmitValues,
  type ReadingPlanFormValues,
} from './componentsV41';

