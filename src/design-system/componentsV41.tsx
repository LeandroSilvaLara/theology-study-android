/**
 * Design System 4.1 — Componentes para Autenticação Google Real, Sincronização Interativa,
 * Planos Multi-Anuais, Disciplinas Customizáveis, Biblioteca Dinâmica e Planejamento de Leituras (RF01–RF07).
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Link2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import {
  TheologyAvatar,
  TheologyBadge,
  TheologyButton,
  TheologyCard,
  TheologyDialog,
  TheologyOutlinedButton,
  TheologySearchBar,
  TheologySwitch,
} from './components';
import { SemanticIconBox, SubjectIconByKey } from './icons';
import { importarLivroPorUrl } from '../lib/bookImporter';
import type {
  AcademicPlanRecord,
  BookFormat,
  BookReadingStatus,
  OutboxAuditSummary,
  SubjectBookCrossRef,
  SubjectBookPriority,
  SubjectBookReadingType,
  SubjectIconKey,
  SubjectRecord,
  UserWebPreferences,
} from '../lib/db';
import {
  buildSanitizedSyncDiagnosticReport,
  type SanitizedErrorGroupInput,
} from '../lib/bookSyncNormalizer';
import {
  APP_VERSION,
  BUILD_ID,
  buildExternalGoogleAuthUrl,
  cloudConfigResolution,
  cloudConfigSource,
  detectRuntimeEnvironmentLabel,
  getAuthRuntimeDiagnostics,
  getSanitizedCurrentAppUrl,
  isEmbeddedInIframe,
  recordGoogleAuthAction,
  subscribeAuthDiagnostics,
  supabase,
  testSupabaseConnection,
  type AuthRuntimeDiagnostics,
  type AuthenticatedGoogleUser,
  type CloudSyncVisualState,
  type GuestMigrationSummary,
  type SyncBatchProgressEvent,
  type SyncExecutionResult,
} from '../lib/supabase';
import {
  detectDuplicateBooks,
  validateBookFormInput,
  type DuplicateBookCandidate,
  type UnifiedBookItem,
} from '../lib/planEngine';
import { formatDate } from '../lib/plan';

const SUBJECT_COLOR_SWATCHES = [
  { label: 'Azul Acadêmico', hex: '#5275C8' },
  { label: 'Verde Devocional', hex: '#238C77' },
  { label: 'Roxo Biblioteca', hex: '#9272CB' },
  { label: 'Âmbar História', hex: '#C5913D' },
  { label: 'Laranja Conquista', hex: '#DC8C38' },
  { label: 'Vermelho Homilética', hex: '#C94D55' },
  { label: 'Marinho Institucional', hex: '#142438' },
];

const SUBJECT_ICON_OPTIONS: Array<{ key: SubjectIconKey; label: string }> = [
  { key: 'book', label: 'Livro' },
  { key: 'heart', label: 'Pastoral' },
  { key: 'scale', label: 'Exegese' },
  { key: 'shield', label: 'Doutrina' },
  { key: 'landmark', label: 'História' },
  { key: 'languages', label: 'Línguas' },
  { key: 'scroll', label: 'Manuscrito' },
  { key: 'mic', label: 'Pregação' },
  { key: 'compass', label: 'Missão' },
  { key: 'sparkles', label: 'Estudo' },
];

// ============================================================================
// 1. TheologyGoogleSignInButton (RF01)
// ============================================================================
export function TheologyGoogleSignInButton({
  label = 'Entrar com Google',
  loading = false,
  disabled = false,
  onClick,
  fullWidth = false,
}: {
  label?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
  fullWidth?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      data-testid="google-signin-btn"
      className="th-btn th-btn-outlined"
      style={{
        width: fullWidth ? '100%' : undefined,
        justifyContent: 'center',
        gap: 10,
        background: 'var(--ds-surface)',
        borderColor: 'var(--ds-border)',
        fontWeight: 600,
      }}
    >
      {loading ? (
        <Loader2 size={16} className="ds-spin" aria-hidden="true" />
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
          />
          <path
            fill="#EA4335"
            d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
          />
        </svg>
      )}
      <span>{loading ? 'Conectando à sua conta Google...' : label}</span>
    </button>
  );
}

function GoogleLogoSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </svg>
  );
}

/**
 * Quando o app roda dentro de um iframe (como o preview do Google AI Studio),
 * `accounts.google.com` bloqueia a navegação via `X-Frame-Options: DENY`.
 * Este bloco abre a própria URL da aplicação em aba externa (`?auth_action=google_signin`)
 * para que o PKCE (`code_verifier` + `?code=`) comece e termine no mesmo contexto top-level.
 */
function TheologyExternalBrowserAuthNotice({
  switchAccount = false,
  fullWidth = false,
}: {
  switchAccount?: boolean;
  fullWidth?: boolean;
}) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const externalUrl = useMemo(
    () => buildExternalGoogleAuthUrl({ switchAccount }),
    [switchAccount],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(externalUrl);
      setCopyStatus('copied');
      recordGoogleAuthAction('Link de login externo copiado para a área de transferência', null);
      window.setTimeout(() => setCopyStatus('idle'), 2600);
    } catch {
      setCopyStatus('failed');
      recordGoogleAuthAction('Cópia bloqueada pelo sandbox — use o botão Abrir em nova aba', null);
      window.setTimeout(() => setCopyStatus('idle'), 3500);
    }
  };

  return (
    <div
      data-testid="iframe-oauth-notice"
      className="th-stack-sm"
      style={{
        padding: '12px 14px',
        borderRadius: 12,
        background: 'var(--ds-academic-subtle)',
        border: '1px solid var(--ds-border)',
      }}
    >
      <p className="t-body-sm" style={{ color: 'var(--ds-text-primary)' }}>
        <strong>Abertura em navegador externo necessária:</strong> o Google bloqueia login dentro de painéis incorporados.
        Abra em uma nova aba para autenticar com segurança preservando o código PKCE.
      </p>
      <div className="th-row-wrap" style={{ gap: 8 }}>
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="external-google-signin-link"
          onClick={() =>
            recordGoogleAuthAction(
              switchAccount
                ? 'Abertura em nova aba iniciada para trocar conta Google (iframe)'
                : 'Abertura em nova aba iniciada para entrar com Google (iframe)',
              null,
            )
          }
          className="th-btn th-btn-outlined"
          style={{
            width: fullWidth ? '100%' : undefined,
            justifyContent: 'center',
            gap: 10,
            background: 'var(--ds-surface)',
            borderColor: 'var(--ds-border)',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          <GoogleLogoSvg />
          <span>{switchAccount ? 'Abrir em nova aba para trocar conta' : 'Abrir em nova aba para entrar com Google'}</span>
          <ExternalLink size={14} aria-hidden="true" />
        </a>
        <TheologyOutlinedButton
          size="sm"
          data-testid="copy-external-google-signin-btn"
          icon={copyStatus === 'copied' ? <Check size={14} /> : <Copy size={14} />}
          onClick={() => void handleCopy()}
        >
          {copyStatus === 'copied'
            ? 'Link copiado'
            : copyStatus === 'failed'
              ? 'Use o botão acima'
              : 'Copiar link de login'}
        </TheologyOutlinedButton>
      </div>
    </div>
  );
}

// ============================================================================
// 2. TheologyAccountCard (RF01)
// ============================================================================
export function TheologyAccountCard({
  user,
  displayName,
  cloudConfigured,
  authLoading,
  authError,
  onSignInGoogle,
  onSwitchAccount,
  onSignOut,
}: {
  user: AuthenticatedGoogleUser | null;
  displayName: string;
  cloudConfigured: boolean;
  authLoading?: boolean;
  authError?: string;
  onSignInGoogle: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
}) {
  return (
    <TheologyCard>
      <div className="th-stack-md">
        <div className="th-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="th-row" style={{ gap: 12 }}>
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--ds-border)' }}
              />
            ) : (
              <TheologyAvatar initials={user?.fullName || displayName || 'PT'} size={46} />
            )}
            <div>
              <span className="th-eyebrow">
                {user ? 'CONTA GOOGLE CONECTADA (SUPABASE AUTH)' : 'MODO OFFLINE LOCAL'}
              </span>
              <h3 className="t-title-md">
                {user ? user.fullName : 'Nenhuma conta conectada'}
              </h3>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                {user
                  ? user.email
                  : 'Seus estudos funcionam 100% offline. Conecte uma conta Google para sincronizar entre dispositivos.'}
              </p>
            </div>
          </div>
          <TheologyBadge tone={user ? 'success' : cloudConfigured ? 'neutral' : 'warning'}>
            {user ? 'Autenticado' : cloudConfigured ? 'Local' : 'Servidor não configurado'}
          </TheologyBadge>
        </div>

        {user && displayName && displayName !== user.fullName && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-canvas)',
              border: '1px solid var(--ds-border-subtle)',
              fontSize: '0.84rem',
            }}
          >
            <strong>Nome de exibição no app:</strong> {displayName}{' '}
            <span style={{ color: 'var(--ds-text-muted)' }}>(independente da identidade Google)</span>
          </div>
        )}

        {!cloudConfigured && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-assessment-subtle)',
              border: '1px solid var(--ds-border)',
              color: 'var(--ds-text-primary)',
              fontSize: '0.84rem',
            }}
          >
            <strong>Sincronização em nuvem indisponível nesta versão:</strong> esta compilação ainda não recebeu as
            credenciais públicas do servidor de autenticação. Você pode continuar utilizando todo o aplicativo no modo
            local com seus dados salvos no dispositivo.
          </div>
        )}

        {authLoading && (
          <div
            role="status"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-academic-subtle)',
              color: 'var(--ds-text-primary)',
              fontSize: '0.84rem',
            }}
          >
            Conectando à sua conta Google...
          </div>
        )}

        {authError && (
          <div
            role="alert"
            data-testid="account-card-auth-error"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-error-subtle)',
              color: 'var(--ds-error)',
              fontSize: '0.84rem',
            }}
          >
            {authError}
          </div>
        )}

        {cloudConfigured && isEmbeddedInIframe() && (
          <TheologyExternalBrowserAuthNotice switchAccount={Boolean(user)} />
        )}

        <div className="th-row-wrap" style={{ gap: 8 }}>
          {!user ? (
            !isEmbeddedInIframe() && (
              <TheologyGoogleSignInButton
                label="Entrar com Google"
                loading={authLoading}
                onClick={onSignInGoogle}
              />
            )
          ) : (
            <>
              {!isEmbeddedInIframe() && (
                <TheologyGoogleSignInButton
                  label="Trocar conta Google"
                  loading={authLoading}
                  onClick={onSwitchAccount}
                />
              )}
              <TheologyOutlinedButton size="sm" icon={<LogOut size={14} />} onClick={onSignOut}>
                Sair da conta
              </TheologyOutlinedButton>
            </>
          )}
        </div>
        <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
          Privacidade garantida: usamos sua conta Google apenas para identificar seu perfil (nome, e-mail e foto) e
          sincronizar seus estudos entre dispositivos. Nenhum acesso ao Gmail ou Google Drive é solicitado.
        </p>
      </div>
    </TheologyCard>
  );
}

// ============================================================================
// 2B. TheologyAuthWelcomeModal (RF01 — Modern Welcome & Google Sign-In UX)
// ============================================================================
export function TheologyAuthWelcomeModal({
  open,
  cloudConfigured,
  authLoading,
  authError,
  onSignInGoogle,
  onContinueOffline,
}: {
  open: boolean;
  cloudConfigured: boolean;
  authLoading?: boolean;
  authError?: string;
  onSignInGoogle: () => void;
  onContinueOffline: () => void;
}) {
  return (
    <TheologyDialog
      open={open}
      onClose={onContinueOffline}
      title="Bem-vindo ao Plano Teológico"
      width={500}
    >
      <div className="th-stack-md" data-testid="auth-welcome-modal">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 16px',
            borderRadius: 14,
            background: 'var(--ds-academic-subtle)',
            border: '1px solid var(--ds-border-subtle)',
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'var(--ds-navy)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontFamily: 'var(--font-serif)',
              fontWeight: 700,
              fontSize: '1.15rem',
            }}
            aria-hidden="true"
          >
            PT
          </div>
          <div>
            <span className="th-eyebrow">FORMAÇÃO TEOLÓGICA MULTI-ANUAL</span>
            <h3 className="t-title-md" style={{ marginTop: 2 }}>
              Seus estudos sincronizados onde você estiver
            </h3>
          </div>
        </div>

        <p className="t-body-md" style={{ color: 'var(--ds-text-secondary)' }}>
          Entre com sua conta Google para manter seus planos acadêmicos, disciplinas, biblioteca pessoal, leituras e
          metas sincronizados entre o navegador e o aplicativo Android — sem criar outra senha.
        </p>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: 'var(--ds-canvas)',
            border: '1px solid var(--ds-border-subtle)',
          }}
          className="th-stack-xs"
        >
          <div className="th-row" style={{ gap: 8 }}>
            <ShieldCheck size={16} style={{ color: 'var(--ds-devotional)', flexShrink: 0 }} aria-hidden="true" />
            <strong className="t-label-lg">Privacidade e segurança em primeiro lugar</strong>
          </div>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
            Solicitamos apenas sua identidade básica (nome, e-mail e foto). Nunca acessamos seu Gmail ou Google Drive, e
            suas anotações privadas só sincronizam se você autorizar.
          </p>
        </div>

        {!cloudConfigured && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-assessment-subtle)',
              border: '1px solid var(--ds-border)',
              fontSize: '0.84rem',
            }}
          >
            A conexão com a nuvem não está habilitada neste ambiente de demonstração. Você pode começar agora mesmo no
            modo offline com todos os recursos locais disponíveis.
          </div>
        )}

        {authError && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-error-subtle)',
              color: 'var(--ds-error)',
              fontSize: '0.84rem',
            }}
          >
            {authError}
          </div>
        )}

        <div className="th-stack-sm">
          {cloudConfigured && isEmbeddedInIframe() ? (
            <TheologyExternalBrowserAuthNotice fullWidth />
          ) : (
            <TheologyGoogleSignInButton
              label="Entrar com Google"
              loading={authLoading}
              fullWidth
              onClick={onSignInGoogle}
            />
          )}
          <TheologyOutlinedButton
            fullWidth
            data-testid="continue-offline-btn"
            onClick={onContinueOffline}
          >
            Continuar sem conta (modo offline)
          </TheologyOutlinedButton>
        </div>
      </div>
    </TheologyDialog>
  );
}

// ============================================================================
// 3. TheologySyncStatus (RF02 / v4.5 — Interactive Cloud Indicator with 9 states)
// ============================================================================
export function TheologySyncStatus({
  state,
  pendingCount,
  onClick,
}: {
  state: CloudSyncVisualState;
  pendingCount: number;
  onClick: () => void;
}) {
  const meta: Record<
    CloudSyncVisualState,
    { label: string; color: string; bg: string; icon: React.ReactNode }
  > = {
    unconfigured: {
      label: 'Nuvem pendente',
      color: 'var(--ds-assessment)',
      bg: 'var(--ds-assessment-subtle)',
      icon: <CloudOff size={14} />,
    },
    local: {
      label: 'Modo local',
      color: 'var(--ds-text-secondary)',
      bg: 'var(--ds-surface-subtle)',
      icon: <CloudOff size={14} />,
    },
    connected: {
      label: 'Conectado',
      color: 'var(--ds-academic)',
      bg: 'var(--ds-academic-subtle)',
      icon: <Cloud size={14} />,
    },
    syncing: {
      label: 'Sincronizando…',
      color: 'var(--ds-academic)',
      bg: 'var(--ds-academic-subtle)',
      icon: <Loader2 size={14} className="ds-spin" />,
    },
    synced: {
      label: 'Tudo atualizado',
      color: 'var(--ds-devotional)',
      bg: 'var(--ds-devotional-subtle)',
      icon: <CheckCircle2 size={14} />,
    },
    partial: {
      label: pendingCount > 0 ? `Parcial (${pendingCount})` : 'Sync parcial',
      color: 'var(--ds-assessment)',
      bg: 'var(--ds-assessment-subtle)',
      icon: <AlertTriangle size={14} />,
    },
    offline: {
      label: 'Sem internet',
      color: 'var(--ds-assessment)',
      bg: 'var(--ds-assessment-subtle)',
      icon: <WifiOff size={14} />,
    },
    pending: {
      label: `${pendingCount} pendente(s)`,
      color: 'var(--ds-achievement)',
      bg: 'var(--ds-achievement-subtle)',
      icon: <RefreshCw size={14} />,
    },
    error: {
      label: 'Erro na nuvem',
      color: 'var(--ds-error)',
      bg: 'var(--ds-error-subtle)',
      icon: <AlertCircle size={14} />,
    },
  };

  const spec = meta[state];

  return (
    <button
      type="button"
      className="ds-sync-indicator"
      data-testid="cloud-sync-indicator"
      onClick={onClick}
      aria-label={`Gerenciar sincronização em nuvem: ${spec.label}`}
      style={{
        background: spec.bg,
        color: spec.color,
        borderColor: 'transparent',
        fontWeight: 600,
      }}
    >
      {spec.icon}
      <span className="ds-desktop-only">{spec.label}</span>
    </button>
  );
}

const SYNC_ENTITY_LABELS: Record<string, string> = {
  user_profiles: 'Perfil da conta',
  academic_plan: 'Planos acadêmicos',
  academic_plans: 'Planos acadêmicos',
  subject: 'Disciplinas',
  subjects: 'Disciplinas',
  book: 'Biblioteca pessoal',
  books: 'Biblioteca pessoal',
  subject_book: 'Leituras vinculadas',
  subject_books: 'Leituras vinculadas',
  custom_lesson: 'Aulas personalizadas',
  custom_lessons: 'Aulas personalizadas',
  custom_assignment: 'Avaliações personalizadas',
  custom_assignments: 'Avaliações personalizadas',
  lesson_progress: 'Progresso de aulas',
  devotional_progress: 'Progresso de devocionais',
  assignment_progress: 'Progresso de avaliações',
  book_progress: 'Progresso de leituras',
  study_session: 'Sessões de estudo',
  flashcard: 'Flashcards',
  note: 'Caderno teológico',
  devotional_journal: 'Diário devocional',
  favorite: 'Favoritos',
  user_progress: 'Progresso geral',
};

// ============================================================================
// 4. TheologySyncDialog (RF02 / v4.5 — Central de Sincronização Completa)
// ============================================================================
export function TheologySyncDialog({
  open,
  onClose,
  state,
  user,
  cloudConfigured,
  isOnline,
  pendingCount,
  lastSyncedAt,
  authError,
  syncError,
  syncMessage,
  syncProgressInfo,
  lastSyncReport,
  outboxAudit,
  prefs,
  authLoading,
  guestMigration,
  onSignInGoogle,
  onSwitchAccount,
  onSignOut,
  onSyncNow,
  onRetryNow,
  onExportBackup,
  onRestoreBackup,
  onMigrateGuest,
  onUpdatePrefs,
}: {
  open: boolean;
  onClose: () => void;
  state: CloudSyncVisualState;
  user: AuthenticatedGoogleUser | null;
  cloudConfigured: boolean;
  isOnline: boolean;
  pendingCount: number;
  lastSyncedAt: string | null | undefined;
  authError?: string;
  syncError: string;
  syncMessage?: string;
  syncProgressInfo?: SyncBatchProgressEvent | null;
  lastSyncReport?: SyncExecutionResult | null;
  outboxAudit?: OutboxAuditSummary | null;
  prefs: UserWebPreferences;
  authLoading: boolean;
  guestMigration: GuestMigrationSummary | null;
  onSignInGoogle: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onRetryNow?: () => void;
  onExportBackup?: () => void;
  onRestoreBackup?: (file?: File) => void;
  onMigrateGuest: (strategy: 'merge' | 'keep_remote_only') => void;
  onUpdatePrefs: (patch: Partial<UserWebPreferences>) => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);
  const [showTechDiagnostics, setShowTechDiagnostics] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [authDiagnostics, setAuthDiagnostics] = useState<AuthRuntimeDiagnostics>(() =>
    getAuthRuntimeDiagnostics(),
  );

  useEffect(() => {
    if (!open) return;
    setAuthDiagnostics(getAuthRuntimeDiagnostics());
    return subscribeAuthDiagnostics(() => {
      setAuthDiagnostics(getAuthRuntimeDiagnostics());
    });
  }, [open]);

  const handleTestSupabaseConnection = async () => {
    setTestingConnection(true);
    try {
      await testSupabaseConnection();
    } finally {
      setTestingConnection(false);
    }
  };

  const statusLabels: Record<CloudSyncVisualState, string> = {
    unconfigured: 'Configuração indisponível',
    local: 'Modo local (sem conta conectada)',
    connected: 'Conectado à nuvem',
    syncing: 'Sincronizando alterações…',
    synced: 'Tudo atualizado',
    partial: 'Sincronização parcial',
    offline: 'Sem internet (fila offline ativa)',
    pending: `Alterações pendentes (${pendingCount})`,
    error: 'Erro de sincronização',
  };

  const formattedLastSync = lastSyncedAt
    ? new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(lastSyncedAt))
    : 'Nenhuma sincronização completa';

  const formattedNextRetry =
    outboxAudit?.earliestNextRetryAt
      ? new Intl.DateTimeFormat('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(new Date(outboxAudit.earliestNextRetryAt))
      : null;

  const privateLocalCount =
    outboxAudit?.privateLocalOnlyCount ?? lastSyncReport?.privateLocalOnlyCount ?? 0;
  const erroredCount = Math.max(
    lastSyncReport?.failedCount ?? 0,
    outboxAudit?.erroredCount ?? 0,
  );
  const awaitingRetryCount = outboxAudit?.awaitingRetryCount ?? lastSyncReport?.awaitingRetry ?? 0;
  const needsRetryAction =
    Boolean(user) &&
    (state === 'error' || state === 'partial' || erroredCount > 0 || awaitingRetryCount > 0);

  const groupedErrors: SanitizedErrorGroupInput[] = useMemo(() => {
    if (outboxAudit?.errorGroups && outboxAudit.errorGroups.length > 0) {
      return outboxAudit.errorGroups.map((g) => ({
        table: g.table,
        entityType: g.entityType,
        code: g.code,
        httpStatus: g.httpStatus,
        category: g.category,
        message: g.message,
        count: g.count,
        sampleEntityId: g.sampleEntityId,
        maxRetryCount: g.maxRetryCount,
        earliestNextRetryAt: g.earliestNextRetryAt,
        isPermanent: g.isPermanent,
      }));
    }
    const reportErrors = lastSyncReport?.errors ?? [];
    if (reportErrors.length === 0) return [];
    const map = new Map<string, SanitizedErrorGroupInput>();
    for (const err of reportErrors) {
      const table = err.table || err.entityType;
      const key = `${table}|${err.entityType}|${err.code ?? ''}|${err.httpStatus ?? ''}|${err.category}|${err.message}`;
      const prev = map.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(key, {
          table,
          entityType: err.entityType,
          code: err.code ?? null,
          httpStatus: err.httpStatus ?? null,
          category: err.category,
          message: err.message,
          count: 1,
          sampleEntityId: err.entityId,
          maxRetryCount: 1,
          earliestNextRetryAt: outboxAudit?.earliestNextRetryAt ?? null,
          isPermanent: Boolean(err.isPermanent),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [outboxAudit, lastSyncReport]);

  useEffect(() => {
    if (open && erroredCount > 0) {
      setShowErrorDetails(true);
    }
  }, [open, erroredCount]);

  const handleCopyTechnicalReport = async () => {
    const reportJson = buildSanitizedSyncDiagnosticReport({
      appVersion: APP_VERSION,
      buildId: BUILD_ID,
      environmentLabel: detectRuntimeEnvironmentLabel(),
      currentUrl: getSanitizedCurrentAppUrl() || 'N/A',
      cloudConfigSource,
      isOnline,
      isAuthenticated: Boolean(user),
      syncState: state,
      lastSyncedAt,
      pendingEligible: outboxAudit?.eligibleNowCount ?? lastSyncReport?.pendingEligible ?? 0,
      awaitingRetry: awaitingRetryCount,
      erroredCount,
      permanentErrorCount: outboxAudit?.permanentErrorCount ?? 0,
      booksPendingCount: outboxAudit?.booksPendingCount ?? 0,
      booksSyncedCount: outboxAudit?.booksSyncedCount ?? 0,
      booksErroredCount: outboxAudit?.booksErroredCount ?? 0,
      recoveredCount: lastSyncReport?.recoveredCount ?? 0,
      booksSchemaProbe: lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe ?? null,
      byEntityType: (outboxAudit?.byEntityType ?? {}) as Record<string, number | undefined>,
      errorGroups: groupedErrors,
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reportJson);
      }
      setReportCopied(true);
      window.setTimeout(() => setReportCopied(false), 2600);
    } catch {
      setReportCopied(false);
    }
  };

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title="Central de Sincronização & Conta Google"
      width={660}
    >
      <div className="th-stack-md" data-testid="cloud-sync-dialog">
        {/* 1. Minha conta Google */}
        <div className="th-stack-xs">
          <span className="th-eyebrow">MINHA CONTA GOOGLE</span>
          {user ? (
            <div
              className="th-between"
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                border: '1px solid var(--ds-border-subtle)',
                background: 'var(--ds-surface)',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div className="th-row" style={{ gap: 10 }}>
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    referrerPolicy="no-referrer"
                    style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  <TheologyAvatar initials={user.fullName} size={42} />
                )}
                <div>
                  <div className="th-row" style={{ gap: 6 }}>
                    <strong className="t-title-sm">{user.fullName}</strong>
                    <TheologyBadge tone="success">Conectada</TheologyBadge>
                  </div>
                  <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                    {user.email}
                  </span>
                </div>
              </div>
              <div className="th-row-wrap" style={{ gap: 8 }}>
                {!isEmbeddedInIframe() && (
                  <TheologyOutlinedButton size="sm" onClick={onSwitchAccount}>
                    Trocar conta
                  </TheologyOutlinedButton>
                )}
                <TheologyOutlinedButton size="sm" icon={<LogOut size={14} />} onClick={onSignOut}>
                  Desconectar
                </TheologyOutlinedButton>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                border: '1px solid var(--ds-border-subtle)',
                background: 'var(--ds-surface)',
              }}
              className="th-stack-sm"
            >
              <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                {cloudConfigured
                  ? 'Conecte sua conta Google para sincronizar planos acadêmicos, disciplinas, biblioteca pessoal, aulas, progresso e metas entre dispositivos.'
                  : 'O servidor Supabase ainda não foi configurado neste ambiente. Seus dados continuam salvos com segurança no IndexedDB local.'}
              </p>
              {authLoading && (
                <div
                  role="status"
                  data-testid="sync-dialog-auth-loading"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--ds-academic-subtle)',
                    color: 'var(--ds-text-primary)',
                    fontSize: '0.84rem',
                  }}
                >
                  Conectando à sua conta Google...
                </div>
              )}
              {authError && (
                <div
                  role="alert"
                  data-testid="sync-dialog-auth-error"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--ds-error-subtle)',
                    color: 'var(--ds-error)',
                    fontSize: '0.84rem',
                  }}
                >
                  {authError}
                </div>
              )}
              {cloudConfigured && isEmbeddedInIframe() ? (
                <TheologyExternalBrowserAuthNotice />
              ) : null}
              <div className="th-row-wrap" style={{ gap: 8 }}>
                {!(cloudConfigured && isEmbeddedInIframe()) && (
                  <TheologyGoogleSignInButton
                    label="Entrar com Google"
                    loading={authLoading}
                    onClick={onSignInGoogle}
                  />
                )}
                <TheologyOutlinedButton size="sm" onClick={onClose}>
                  Continuar offline
                </TheologyOutlinedButton>
              </div>
            </div>
          )}
        </div>

        {/* 2. Status da sincronização & Métricas honestas */}
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--ds-canvas)',
            border: '1px solid var(--ds-border)',
          }}
          className="th-stack-sm"
        >
          <div className="th-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="th-eyebrow">STATUS DA SINCRONIZAÇÃO</span>
              <p className="t-title-sm" style={{ marginTop: 4 }} data-testid="sync-dialog-status-label">
                {statusLabels[state]}
              </p>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                Rede: {isOnline ? 'Online' : 'Sem conexão'} · Última sincronização completa:{' '}
                <strong className="tabular-nums">{formattedLastSync}</strong>
              </p>
            </div>
            <div className="th-row-wrap" style={{ gap: 8 }}>
              {user && (
                <TheologyButton
                  size="sm"
                  icon={<RefreshCw size={14} />}
                  disabled={state === 'syncing' || !isOnline}
                  onClick={onSyncNow}
                  data-testid="sync-now-btn"
                >
                  Sincronizar agora
                </TheologyButton>
              )}
              {needsRetryAction && onRetryNow && (
                <TheologyOutlinedButton
                  size="sm"
                  icon={<RefreshCw size={14} />}
                  disabled={state === 'syncing' || !isOnline}
                  onClick={onRetryNow}
                  data-testid="sync-retry-btn"
                >
                  Tentar novamente agora
                </TheologyOutlinedButton>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: 8,
              paddingTop: 6,
            }}
          >
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-surface)', border: '1px solid var(--ds-border-subtle)' }}>
              <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Enviados</span>
              <strong className="t-title-sm tabular-nums" style={{ display: 'block' }}>
                {lastSyncReport?.pushed ?? 0}
              </strong>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-surface)', border: '1px solid var(--ds-border-subtle)' }}>
              <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Recebidos</span>
              <strong className="t-title-sm tabular-nums" style={{ display: 'block' }}>
                {lastSyncReport?.pulled ?? 0}
              </strong>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-surface)', border: '1px solid var(--ds-border-subtle)' }}>
              <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Pendentes</span>
              <strong className="t-title-sm tabular-nums" style={{ display: 'block' }} data-testid="sync-dialog-pending-count">
                {pendingCount}
              </strong>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-surface)', border: '1px solid var(--ds-border-subtle)' }}>
              <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Erros</span>
              <strong
                className="t-title-sm tabular-nums"
                style={{ display: 'block', color: erroredCount > 0 ? 'var(--ds-error)' : undefined }}
              >
                {erroredCount}
              </strong>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-surface)', border: '1px solid var(--ds-border-subtle)' }}>
              <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Privados locais</span>
              <strong className="t-title-sm tabular-nums" style={{ display: 'block' }}>
                {privateLocalCount}
              </strong>
            </div>
          </div>

          {state === 'syncing' && syncProgressInfo && syncProgressInfo.total > 0 && (
            <div
              data-testid="sync-progress-banner"
              className="th-stack-xs"
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--ds-academic-subtle)',
                border: '1px solid var(--ds-border)',
              }}
            >
              <div className="th-between">
                <span className="t-label-md" style={{ color: 'var(--ds-text-primary)' }}>
                  {syncProgressInfo.message}
                </span>
                <strong className="t-label-md tabular-nums">
                  {Math.min(100, Math.round((syncProgressInfo.processed / syncProgressInfo.total) * 100))}%
                </strong>
              </div>
              <div
                style={{
                  height: 6,
                  borderRadius: 999,
                  background: 'var(--ds-border-subtle)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, Math.round((syncProgressInfo.processed / syncProgressInfo.total) * 100))}%`,
                    background: 'var(--ds-academic)',
                    transition: 'width 180ms ease-out',
                  }}
                />
              </div>
              <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-secondary)' }}>
                Lote {syncProgressInfo.batchIndex} de {syncProgressInfo.totalBatches} · {syncProgressInfo.pushed} enviado(s)
                {syncProgressInfo.failed > 0 ? ` · ${syncProgressInfo.failed} falha(s)` : ''}
              </span>
            </div>
          )}

          {syncMessage && !syncError && (
            <p
              className="t-body-sm"
              style={{
                color: state === 'partial' ? 'var(--ds-assessment)' : 'var(--ds-text-secondary)',
              }}
            >
              {syncMessage}
            </p>
          )}
        </div>

        {/* 2B. Detalhes dos erros agrupados + Relatório técnico sanitizado (Hotfix 4.5.2) */}
        <div
          data-testid="sync-error-details-section"
          style={{
            borderRadius: 12,
            border: `1px solid ${erroredCount > 0 ? 'var(--ds-error)' : 'var(--ds-border-subtle)'}`,
            background: 'var(--ds-surface)',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            data-testid="sync-error-details-toggle"
            onClick={() => setShowErrorDetails(prev => !prev)}
            className="th-between"
            style={{
              width: '100%',
              padding: '10px 14px',
              background: erroredCount > 0 ? 'var(--ds-error-subtle)' : 'transparent',
              border: 0,
              cursor: 'pointer',
              color: erroredCount > 0 ? 'var(--ds-error)' : 'var(--ds-text-primary)',
            }}
          >
            <div className="th-row" style={{ gap: 8 }}>
              <span className="t-label-lg">Detalhes dos erros</span>
              <TheologyBadge tone={erroredCount > 0 ? 'error' : 'success'}>
                {erroredCount > 0 ? `${erroredCount} ocorrência(s)` : 'Sem erros'}
              </TheologyBadge>
            </div>
            {showErrorDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showErrorDetails && (
            <div
              data-testid="sync-error-details-panel"
              className="th-stack-sm"
              style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--ds-border-subtle)' }}
            >
              <div className="th-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div className="th-row-wrap" style={{ gap: 8 }}>
                  <TheologyBadge tone="neutral">
                    Livros sincronizados: {outboxAudit?.booksSyncedCount ?? 0}
                  </TheologyBadge>
                  <TheologyBadge tone={(outboxAudit?.booksPendingCount ?? 0) > 0 ? 'warning' : 'neutral'}>
                    Livros pendentes: {outboxAudit?.booksPendingCount ?? 0}
                  </TheologyBadge>
                  <TheologyBadge tone={(outboxAudit?.booksErroredCount ?? 0) > 0 ? 'error' : 'neutral'}>
                    Livros com erro: {outboxAudit?.booksErroredCount ?? 0}
                  </TheologyBadge>
                  {(lastSyncReport?.recoveredCount ?? 0) > 0 && (
                    <TheologyBadge tone="success">
                      Recuperados da Outbox: {lastSyncReport?.recoveredCount}
                    </TheologyBadge>
                  )}
                  {(lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe) && (
                    <TheologyBadge
                      tone={
                        (lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe)?.available
                          ? 'success'
                          : 'error'
                      }
                    >
                      public.books.book_format:{' '}
                      {(lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe)?.available
                        ? 'Disponível'
                        : ((lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe)?.code ?? 'Indisponível')}
                    </TheologyBadge>
                  )}
                </div>
                <TheologyOutlinedButton
                  size="sm"
                  data-testid="copy-sync-error-report-btn"
                  icon={reportCopied ? <Check size={14} /> : <Copy size={14} />}
                  onClick={() => void handleCopyTechnicalReport()}
                >
                  {reportCopied ? 'Relatório copiado' : 'Copiar relatório técnico'}
                </TheologyOutlinedButton>
              </div>

              {groupedErrors.length === 0 ? (
                <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Nenhum erro de sincronização registrado nesta conta. Build ativo: <strong>{BUILD_ID}</strong>.
                </p>
              ) : (
                <div className="th-stack-xs" style={{ maxHeight: 240, overflowY: 'auto' }}>
                  {groupedErrors.map((group, idx) => (
                    <div
                      key={`${group.table}-${group.entityType}-${group.code ?? 'none'}-${idx}`}
                      className="th-stack-xs"
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--ds-error-subtle)',
                        border: '1px solid var(--ds-border-subtle)',
                        color: 'var(--ds-text-primary)',
                      }}
                    >
                      <div className="th-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                        <strong className="t-label-lg" style={{ color: 'var(--ds-error)' }}>
                          Tabela: {group.table} · {SYNC_ENTITY_LABELS[group.entityType] ?? group.entityType}
                        </strong>
                        <TheologyBadge tone="error">{group.count} registro(s)</TheologyBadge>
                      </div>
                      <div className="ds-grid-2" style={{ gap: 6 }}>
                        <span className="t-body-sm">
                          Código: <strong>{group.code ?? 'N/A'}</strong> · HTTP:{' '}
                          <strong>{group.httpStatus ?? 'N/A'}</strong>
                        </span>
                        <span className="t-body-sm">
                          Categoria: <strong>{group.category}</strong> ·{' '}
                          {group.isPermanent ? 'Erro permanente (retry manual)' : 'Temporário'}
                        </span>
                        <span className="t-body-sm">
                          Tentativas: <strong className="tabular-nums">{group.maxRetryCount}</strong> · Build:{' '}
                          <strong>{BUILD_ID}</strong>
                        </span>
                        <span className="t-body-sm">
                          Próxima tentativa:{' '}
                          <strong>
                            {group.isPermanent
                              ? 'Aguardando correção / retry manual'
                              : group.earliestNextRetryAt
                                ? new Date(group.earliestNextRetryAt).toLocaleTimeString('pt-BR')
                                : 'Imediata'}
                          </strong>
                        </span>
                      </div>
                      <p className="t-body-sm" style={{ color: 'var(--ds-error)', wordBreak: 'break-word' }}>
                        <strong>1º erro representativo ({group.sampleEntityId}):</strong> {group.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                O relatório copiado é sanitizado automaticamente e nunca inclui tokens, segredos ou anotações privadas.
              </p>
            </div>
          )}
        </div>

        {/* 3. Detalhes expansíveis da fila Outbox & erros */}
        <div
          style={{
            borderRadius: 12,
            border: '1px solid var(--ds-border-subtle)',
            background: 'var(--ds-surface)',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            data-testid="sync-details-toggle"
            onClick={() => setShowDetails(prev => !prev)}
            className="th-between"
            style={{
              width: '100%',
              padding: '10px 14px',
              background: 'transparent',
              border: 0,
              cursor: 'pointer',
              color: 'var(--ds-text-primary)',
            }}
          >
            <span className="t-label-lg">Visualizar detalhes da fila e integridade</span>
            {showDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showDetails && (
            <div
              data-testid="sync-details-panel"
              className="th-stack-sm"
              style={{ padding: '0 14px 14px', borderTop: '1px solid var(--ds-border-subtle)', paddingTop: 12 }}
            >
              <div className="ds-grid-2" style={{ gap: 8 }}>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Registros pessoais pendentes:{' '}
                  <strong className="tabular-nums">{outboxAudit?.userPersonalCount ?? 0}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Catálogo inicial importado:{' '}
                  <strong className="tabular-nums">{outboxAudit?.seedImportedCount ?? 0}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Aguardando retry automático:{' '}
                  <strong className="tabular-nums">{awaitingRetryCount}</strong>
                  {formattedNextRetry ? ` (próximo às ${formattedNextRetry})` : ''}
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Conflitos resolvidos:{' '}
                  <strong className="tabular-nums">{lastSyncReport?.conflictsResolved ?? 0}</strong>
                </div>
              </div>

              {outboxAudit && Object.keys(outboxAudit.byEntityType).length > 0 && (
                <div className="th-stack-xs">
                  <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>
                    Pendentes por entidade
                  </span>
                  <div className="th-row-wrap" style={{ gap: 6 }}>
                    {Object.entries(outboxAudit.byEntityType).map(([entity, count]) => (
                      <TheologyBadge key={entity} tone="neutral">
                        {SYNC_ENTITY_LABELS[entity] ?? entity}: {count}
                      </TheologyBadge>
                    ))}
                  </div>
                </div>
              )}

              {((lastSyncReport?.errors.length ?? 0) > 0 || (outboxAudit?.sampleErrors.length ?? 0) > 0) && (
                <div className="th-stack-xs">
                  <span className="t-label-sm" style={{ color: 'var(--ds-error)' }}>
                    Ocorrências registradas
                  </span>
                  <div className="th-stack-xs" style={{ maxHeight: 140, overflowY: 'auto' }}>
                    {(lastSyncReport?.errors ?? []).slice(0, 6).map((err, idx) => (
                      <div
                        key={`${err.entityType}-${err.entityId}-${idx}`}
                        className="t-body-sm"
                        style={{
                          padding: '6px 8px',
                          borderRadius: 8,
                          background: 'var(--ds-error-subtle)',
                          color: 'var(--ds-error)',
                        }}
                      >
                        <strong>{SYNC_ENTITY_LABELS[err.entityType] ?? err.entityType}:</strong> {err.message}
                      </div>
                    ))}
                    {(lastSyncReport?.errors.length ?? 0) === 0 &&
                      (outboxAudit?.sampleErrors ?? []).slice(0, 6).map((err, idx) => (
                        <div
                          key={`${err.entityType}-${err.entityId}-${idx}`}
                          className="t-body-sm"
                          style={{
                            padding: '6px 8px',
                            borderRadius: 8,
                            background: 'var(--ds-error-subtle)',
                            color: 'var(--ds-error)',
                          }}
                        >
                          <strong>{SYNC_ENTITY_LABELS[err.entityType] ?? err.entityType}</strong> (tentativa{' '}
                          {err.retryCount}): {err.lastError}
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3B. Diagnóstico técnico real (Auth & Supabase) — sem expor segredos ou tokens */}
        <div
          style={{
            borderRadius: 12,
            border: '1px solid var(--ds-border-subtle)',
            background: 'var(--ds-surface)',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            data-testid="sync-tech-diagnostics-toggle"
            onClick={() => setShowTechDiagnostics(prev => !prev)}
            className="th-between"
            style={{
              width: '100%',
              padding: '10px 14px',
              background: 'transparent',
              border: 0,
              cursor: 'pointer',
              color: 'var(--ds-text-primary)',
            }}
          >
            <span className="t-label-lg">Diagnóstico técnico (Auth &amp; Supabase)</span>
            {showTechDiagnostics ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showTechDiagnostics && (
            <div
              data-testid="sync-tech-diagnostics-panel"
              className="th-stack-sm"
              style={{
                padding: '12px 14px 14px',
                borderTop: '1px solid var(--ds-border-subtle)',
              }}
            >
              <div className="th-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                  Estado real da inicialização pública (sem exibição de segredos ou tokens)
                </span>
                <TheologyOutlinedButton
                  size="sm"
                  data-testid="test-supabase-connection-btn"
                  disabled={testingConnection}
                  icon={
                    testingConnection ? (
                      <Loader2 size={14} className="ds-spin" />
                    ) : (
                      <RefreshCw size={14} />
                    )
                  }
                  onClick={() => void handleTestSupabaseConnection()}
                >
                  {testingConnection ? 'Testando conexão...' : 'Testar conexão com Supabase'}
                </TheologyOutlinedButton>
              </div>

              <div className="ds-grid-2" style={{ gap: 8 }}>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Versão da aplicação: <strong data-testid="diag-app-version">{APP_VERSION}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Identificador do build: <strong data-testid="diag-build-id">{BUILD_ID}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', wordBreak: 'break-all' }}>
                  URL atual: <strong data-testid="diag-current-url">{getSanitizedCurrentAppUrl() || 'N/A'}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Ambiente: <strong data-testid="diag-env-label">{detectRuntimeEnvironmentLabel()}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Execução em iframe:{' '}
                  <strong data-testid="diag-iframe">
                    {isEmbeddedInIframe() ? 'Dentro de iframe' : 'Fora de iframe (top-level)'}
                  </strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Supabase URL configurada:{' '}
                  <strong data-testid="diag-has-url">{cloudConfigResolution.hasUrl ? 'Sim' : 'Não'}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Publishable Key configurada:{' '}
                  <strong data-testid="diag-has-key">
                    {cloudConfigResolution.hasPublishableKey ? 'Sim' : 'Não'}
                  </strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Origem da configuração:{' '}
                  <strong data-testid="diag-config-source">{cloudConfigSource}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  cloudConfigured:{' '}
                  <strong data-testid="diag-cloud-configured">{String(cloudConfigured)}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  SupabaseClient inicializado:{' '}
                  <strong data-testid="diag-client-init">{supabase ? 'Sim' : 'Não'}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Google Provider habilitado:{' '}
                  <strong data-testid="diag-google-provider">
                    {authDiagnostics.lastConnectionTest?.googleProviderEnabled === true
                      ? 'Sim'
                      : authDiagnostics.lastConnectionTest?.googleProviderEnabled === false
                        ? 'Não'
                        : 'Clique em "Testar conexão"'}
                  </strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  HTTP /auth/v1/settings:{' '}
                  <strong data-testid="diag-settings-http">
                    {authDiagnostics.lastConnectionTest
                      ? authDiagnostics.lastConnectionTest.httpStatus !== null
                        ? `HTTP ${authDiagnostics.lastConnectionTest.httpStatus} (${authDiagnostics.lastConnectionTest.latencyMs}ms)`
                        : `${authDiagnostics.lastConnectionTest.statusText} (${authDiagnostics.lastConnectionTest.latencyMs}ms)`
                      : 'Não testado'}
                  </strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Sessão autenticada:{' '}
                  <strong data-testid="diag-session-active">{user ? 'Sim' : 'Não'}</strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Schema public.books.book_format:{' '}
                  <strong data-testid="diag-books-schema">
                    {(lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe)
                      ? (lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe)?.available
                        ? 'Disponível (HTTP 200)'
                        : `Indisponível (${(lastSyncReport?.schemaProbe ?? authDiagnostics.lastBooksSchemaProbe)?.code ?? 'erro'})`
                      : user
                        ? 'Clique em "Testar conexão" ou "Tentar novamente agora"'
                        : 'Requer sessão Google autenticada'}
                  </strong>
                </div>
                <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  Última ação do botão Google:{' '}
                  <strong data-testid="diag-last-action">{authDiagnostics.lastGoogleButtonAction}</strong>
                </div>
              </div>

              <div
                className="t-body-sm"
                data-testid="diag-last-oauth-error"
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background:
                    authDiagnostics.lastOAuthError || authError
                      ? 'var(--ds-error-subtle)'
                      : 'var(--ds-canvas)',
                  color:
                    authDiagnostics.lastOAuthError || authError
                      ? 'var(--ds-error)'
                      : 'var(--ds-text-secondary)',
                }}
              >
                <strong>Último erro OAuth:</strong> {authDiagnostics.lastOAuthError || authError || 'Nenhum'}
              </div>

              {authDiagnostics.lastConnectionTest?.errorMessage && (
                <div
                  role="alert"
                  className="t-body-sm"
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--ds-error-subtle)',
                    color: 'var(--ds-error)',
                  }}
                >
                  {authDiagnostics.lastConnectionTest.errorMessage}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Guest-to-Account Migration Prompt when local offline data exists */}
        {user && guestMigration && guestMigration.hasLocalGuestData && (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              border: '1px solid var(--ds-academic)',
              background: 'var(--ds-academic-subtle)',
            }}
            className="th-stack-sm"
          >
            <strong className="t-title-sm">Migração segura de dados locais detectada</strong>
            <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
              Encontramos <strong>{guestMigration.localItemsCount}</strong> registro(s) criados no modo local antes do
              login
              {guestMigration.hasRemoteData
                ? ` e ${guestMigration.remoteItemsCount} registro(s) na sua conta na nuvem`
                : ''}
              . Um snapshot de segurança é gravado automaticamente antes de mesclar:
            </p>
            <div className="th-row-wrap" style={{ gap: 8 }}>
              <TheologyButton size="sm" onClick={() => onMigrateGuest('merge')}>
                Mesclar dados locais com minha conta
              </TheologyButton>
              <TheologyOutlinedButton size="sm" onClick={() => onMigrateGuest('keep_remote_only')}>
                Manter apenas dados da nuvem
              </TheologyOutlinedButton>
            </div>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-error-subtle)',
              color: 'var(--ds-error)',
              fontSize: '0.84rem',
            }}
          >
            {syncError}
          </div>
        )}

        {/* 5. Backup & Transferência entre domínios */}
        {(onExportBackup || onRestoreBackup) && (
          <div className="th-stack-xs">
            <span className="th-eyebrow">BACKUP E PORTABILIDADE</span>
            <div className="th-row-wrap" style={{ gap: 8 }}>
              {onExportBackup && (
                <TheologyOutlinedButton
                  size="sm"
                  icon={<Download size={14} />}
                  onClick={onExportBackup}
                  data-testid="sync-export-backup-btn"
                >
                  Exportar backup JSON
                </TheologyOutlinedButton>
              )}
              {onRestoreBackup && (
                <label className="th-btn th-btn-outlined th-btn-sm" style={{ cursor: 'pointer', gap: 6 }}>
                  <Upload size={14} aria-hidden="true" />
                  <span>Restaurar backup JSON</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    style={{ display: 'none' }}
                    onChange={e => {
                      onRestoreBackup(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {/* 6. Sync Preferences & Privacy */}
        <div className="th-stack-sm">
          <span className="th-eyebrow">PREFERÊNCIAS & PRIVACIDADE</span>
          <TheologySwitch
            checked={prefs.autoSync}
            onChange={v => onUpdatePrefs({ autoSync: v })}
            label="Sincronização automática ao recuperar conexão"
            description="Envia alterações pendentes da fila Outbox assim que a internet voltar."
          />
          <TheologySwitch
            checked={prefs.allowPrivateNotesSync}
            onChange={v => onUpdatePrefs({ allowPrivateNotesSync: v })}
            label="Sincronizar Caderno Teológico privado"
            description="Desativado por padrão: anotações pessoais permanecem apenas no dispositivo."
          />
          <TheologySwitch
            checked={prefs.allowJournalSync}
            onChange={v => onUpdatePrefs({ allowJournalSync: v })}
            label="Sincronizar Diário Devocional privado"
            description="Desativado por padrão: reflexões e orações permanecem privadas localmente."
          />
        </div>

        {user && (
          <div className="th-between" style={{ paddingTop: 6, borderTop: '1px solid var(--ds-border-subtle)' }}>
            <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
              Isolamento garantido por Row Level Security (PostgreSQL + auth.uid()).
            </span>
          </div>
        )}
      </div>
    </TheologyDialog>
  );
}

// ============================================================================
// 5. TheologyAcademicPlanSelector (RF03 — Visible Header Plan Selector)
// ============================================================================
export function TheologyAcademicPlanSelector({
  plans,
  activePlanId,
  onSelectPlan,
  onManagePlans,
}: {
  plans: AcademicPlanRecord[];
  activePlanId: string;
  onSelectPlan: (planId: string) => void;
  onManagePlans: () => void;
}) {
  const activePlans = plans.filter(p => !p.deletedAt && p.status !== 'archived');
  const options = activePlans.length > 0 ? activePlans : plans.filter(p => !p.deletedAt);

  return (
    <div
      className="th-row ds-plan-selector"
      data-testid="academic-plan-selector"
      style={{
        gap: 6,
        padding: '4px 8px',
        borderRadius: 10,
        border: '1px solid var(--ds-border)',
        background: 'var(--ds-surface)',
        minWidth: 0,
      }}
    >
      <CalendarDays size={14} style={{ color: 'var(--ds-academic)', flexShrink: 0 }} aria-hidden="true" />
      <label htmlFor="header-plan-select" className="t-label-sm ds-desktop-only" style={{ color: 'var(--ds-text-muted)' }}>
        Ano acadêmico:
      </label>
      <select
        id="header-plan-select"
        aria-label="Selecionar ano ou plano acadêmico"
        value={activePlanId}
        onChange={e => {
          if (e.target.value === '__manage__') {
            onManagePlans();
          } else {
            onSelectPlan(e.target.value);
          }
        }}
        style={{
          border: 0,
          background: 'transparent',
          color: 'var(--ds-text-primary)',
          fontWeight: 700,
          fontSize: '0.82rem',
          cursor: 'pointer',
          outline: 'none',
          minWidth: 0,
          maxWidth: '100%',
          textOverflow: 'ellipsis',
        }}
      >
        {options.map(p => (
          <option key={p.id} value={p.id}>
            {p.year} — {p.title.length > 26 ? `${p.title.slice(0, 26)}…` : p.title}
          </option>
        ))}
        <option value="__manage__">+ Gerenciar planos…</option>
      </select>
    </div>
  );
}

// ============================================================================
// 6. TheologyAcademicPlanCard (RF03)
// ============================================================================
export function TheologyAcademicPlanCard({
  plan,
  isActive,
  stats,
  onActivate,
  onEdit,
  onDuplicate,
  onToggleArchive,
  onDelete,
}: {
  plan: AcademicPlanRecord;
  isActive: boolean;
  stats: { subjectsCount: number; lessonsCount: number; completedLessons: number; booksLinked: number };
  onActivate: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onToggleArchive: () => void;
  onDelete?: () => void;
}) {
  const pct = stats.lessonsCount > 0 ? Math.round((stats.completedLessons / stats.lessonsCount) * 100) : 0;
  const originLabel =
    plan.origin === 'official_2027'
      ? 'Currículo oficial'
      : plan.origin === 'template_official'
        ? 'Modelo oficial'
        : plan.origin === 'duplicated'
          ? 'Duplicado'
          : 'Personalizado';

  return (
    <TheologyCard
      className={isActive ? 'th-card-active-plan' : ''}
      style={{
        borderColor: isActive ? 'var(--ds-academic)' : undefined,
        boxShadow: isActive ? '0 0 0 1px var(--ds-academic)' : undefined,
      }}
    >
      <div className="th-stack-sm">
        <div className="th-between" style={{ alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div className="th-row-wrap" style={{ gap: 6, marginBottom: 4 }}>
              <TheologyBadge tone={isActive ? 'info' : 'neutral'}>{plan.year}</TheologyBadge>
              <TheologyBadge tone={plan.origin === 'official_2027' ? 'accent' : 'neutral'}>
                {originLabel}
              </TheologyBadge>
              {isActive && <TheologyBadge tone="success">Plano ativo</TheologyBadge>}
              {plan.status === 'archived' && <TheologyBadge tone="warning">Arquivado</TheologyBadge>}
            </div>
            <h3 className="t-title-md">{plan.title}</h3>
            {plan.description && (
              <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginTop: 2 }}>
                {plan.description}
              </p>
            )}
          </div>
          {!isActive && plan.status !== 'archived' && (
            <TheologyButton size="sm" onClick={onActivate}>
              Ativar plano
            </TheologyButton>
          )}
        </div>

        <div className="th-row-wrap t-body-sm" style={{ gap: 14, color: 'var(--ds-text-muted)' }}>
          <span>
            Período: <strong>{formatDate(plan.startDate)}</strong> – <strong>{formatDate(plan.endDate)}</strong>
          </span>
          <span className="tabular-nums">
            Meta: <strong>{plan.weeklyHoursGoal}h/sem</strong> · <strong>{plan.weeklyLessonsGoal} aulas/sem</strong>
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 8,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--ds-canvas)',
          }}
        >
          <div>
            <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Disciplinas</span>
            <strong className="t-title-sm tabular-nums" style={{ display: 'block' }}>{stats.subjectsCount}</strong>
          </div>
          <div>
            <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Aulas</span>
            <strong className="t-title-sm tabular-nums" style={{ display: 'block' }}>
              {stats.completedLessons}/{stats.lessonsCount} ({pct}%)
            </strong>
          </div>
          <div>
            <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Obras vinculadas</span>
            <strong className="t-title-sm tabular-nums" style={{ display: 'block' }}>{stats.booksLinked}</strong>
          </div>
        </div>

        <div className="th-row-wrap" style={{ gap: 8, paddingTop: 4 }}>
          <TheologyOutlinedButton size="sm" icon={<Edit3 size={13} />} onClick={onEdit}>
            Editar
          </TheologyOutlinedButton>
          <TheologyOutlinedButton size="sm" icon={<Copy size={13} />} onClick={onDuplicate}>
            Duplicar estrutura
          </TheologyOutlinedButton>
          {plan.origin !== 'official_2027' && (
            <TheologyOutlinedButton size="sm" icon={<Archive size={13} />} onClick={onToggleArchive}>
              {plan.status === 'archived' ? 'Reativar' : 'Arquivar'}
            </TheologyOutlinedButton>
          )}
          {onDelete && plan.origin !== 'official_2027' && (
            <TheologyOutlinedButton size="sm" icon={<Trash2 size={13} />} onClick={onDelete}>
              Excluir
            </TheologyOutlinedButton>
          )}
        </div>
      </div>
    </TheologyCard>
  );
}

// ============================================================================
// 7. TheologySubjectForm (RF04 — Create / Edit Subject)
// ============================================================================
export interface SubjectFormValues {
  name: string;
  description: string;
  knowledgeArea: string;
  academicPlanId: string;
  plannedHours: number | null;
  learningObjectives: string;
  color: string;
  iconKey: SubjectIconKey;
}

export function TheologySubjectForm({
  open,
  onClose,
  initial,
  plans,
  defaultPlanId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial?: SubjectRecord | null;
  plans: AcademicPlanRecord[];
  defaultPlanId: string;
  onSubmit: (values: SubjectFormValues) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [knowledgeArea, setKnowledgeArea] = useState(initial?.knowledgeArea ?? '');
  const [academicPlanId, setAcademicPlanId] = useState(initial?.academicPlanId ?? defaultPlanId);
  const [plannedHours, setPlannedHours] = useState(initial?.plannedHours ? String(initial.plannedHours) : '');
  const [learningObjectives, setLearningObjectives] = useState(initial?.learningObjectives ?? '');
  const [color, setColor] = useState(initial?.color ?? '#238C77');
  const [iconKey, setIconKey] = useState<SubjectIconKey>(initial?.iconKey ?? 'heart');
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setDescription(initial?.description ?? '');
    setKnowledgeArea(initial?.knowledgeArea ?? '');
    setAcademicPlanId(initial?.academicPlanId ?? defaultPlanId);
    setPlannedHours(initial?.plannedHours ? String(initial.plannedHours) : '');
    setLearningObjectives(initial?.learningObjectives ?? '');
    setColor(initial?.color ?? '#238C77');
    setIconKey(initial?.iconKey ?? 'heart');
    setError('');
  }, [open, initial, defaultPlanId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Informe o nome da disciplina.');
      return;
    }
    const hrs = plannedHours.trim() ? Number(plannedHours) : null;
    if (hrs !== null && (!Number.isFinite(hrs) || hrs < 0 || hrs > 2000)) {
      setError('Carga horária prevista deve ser um número válido entre 0 e 2000.');
      return;
    }
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      knowledgeArea: knowledgeArea.trim(),
      academicPlanId,
      plannedHours: hrs,
      learningObjectives: learningObjectives.trim(),
      color,
      iconKey,
    });
  };

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title={initial ? `Editar disciplina: ${initial.name}` : 'Nova disciplina'}
      width={620}
    >
      <form className="th-stack-md" onSubmit={handleSubmit} data-testid="subject-form">
        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="subj-name" className="t-label-md">Nome da disciplina *</label>
            <input
              id="subj-name"
              className="th-input"
              required
              placeholder="Ex.: Psicologia Pastoral"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="subj-plan" className="t-label-md">Plano acadêmico *</label>
            <select
              id="subj-plan"
              className="th-select"
              value={academicPlanId}
              onChange={e => setAcademicPlanId(e.target.value)}
            >
              {plans.filter(p => !p.deletedAt).map(p => (
                <option key={p.id} value={p.id}>
                  {p.year} — {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="th-stack-xs">
          <label htmlFor="subj-desc" className="t-label-md">Descrição</label>
          <textarea
            id="subj-desc"
            className="th-textarea"
            rows={2}
            placeholder="Ementa resumida e foco de estudo da disciplina…"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </div>

        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="subj-area" className="t-label-md">Área de conhecimento (opcional)</label>
            <input
              id="subj-area"
              className="th-input"
              placeholder="Ex.: Teologia Prática"
              value={knowledgeArea}
              onChange={e => setKnowledgeArea(e.target.value)}
            />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="subj-hours" className="t-label-md">Carga horária prevista em horas (opcional)</label>
            <input
              id="subj-hours"
              type="number"
              min={0}
              max={2000}
              className="th-input"
              placeholder="Ex.: 45"
              value={plannedHours}
              onChange={e => setPlannedHours(e.target.value)}
            />
          </div>
        </div>

        <div className="th-stack-xs">
          <label htmlFor="subj-obj" className="t-label-md">Objetivos de aprendizagem (opcional)</label>
          <textarea
            id="subj-obj"
            className="th-textarea"
            rows={2}
            placeholder="Competências e leituras esperadas ao final da matéria…"
            value={learningObjectives}
            onChange={e => setLearningObjectives(e.target.value)}
          />
        </div>

        <div className="th-stack-xs">
          <span className="t-label-md">Cor de identificação</span>
          <div className="th-row-wrap" style={{ gap: 8 }}>
            {SUBJECT_COLOR_SWATCHES.map(sw => (
              <button
                key={sw.hex}
                type="button"
                aria-label={sw.label}
                aria-pressed={color === sw.hex}
                onClick={() => setColor(sw.hex)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: sw.hex,
                  border: color === sw.hex ? '3px solid var(--ds-text-primary)' : '2px solid transparent',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                }}
              >
                {color === sw.hex && <Check size={14} />}
              </button>
            ))}
          </div>
        </div>

        <div className="th-stack-xs">
          <span className="t-label-md">Ícone da disciplina</span>
          <div className="th-row-wrap" style={{ gap: 6 }}>
            {SUBJECT_ICON_OPTIONS.map(opt => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={iconKey === opt.key}
                onClick={() => setIconKey(opt.key)}
                className={`th-chip ${iconKey === opt.key ? 'selected' : ''}`}
              >
                <SubjectIconByKey iconKey={opt.key} size={14} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="t-body-sm" style={{ color: 'var(--ds-error)' }}>
            {error}
          </p>
        )}

        <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>
            Cancelar
          </TheologyOutlinedButton>
          <TheologyButton type="submit" icon={<Check size={15} />}>
            {initial ? 'Salvar alterações' : 'Criar disciplina'}
          </TheologyButton>
        </div>
      </form>
    </TheologyDialog>
  );
}

// ============================================================================
// 8. TheologyBookForm (RF05 — Create / Edit Book with Duplicate Detection)
// ============================================================================
export interface BookFormSubmitValues {
  title: string;
  author: string;
  publisher: string;
  edition: string;
  publicationYear: number | null;
  isbn: string;
  totalPages: number | null;
  language: string;
  category: string;
  format: BookFormat;
  description: string;
  coverUrl: string;
  referenceUrl: string;
  notes: string;
  chapters: string[];
  readingStatus: BookReadingStatus;
  pagesRead: number | null;
  chaptersCompleted: number;
  technicalMetadata?: Record<string, string>;
  associateSubjectId?: string;
}

export function TheologyBookForm({
  open,
  onClose,
  initial,
  existingCatalog,
  subjects,
  defaultSubjectId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial?: UnifiedBookItem | null;
  existingCatalog: UnifiedBookItem[];
  subjects: SubjectRecord[];
  defaultSubjectId?: string;
  onSubmit: (values: BookFormSubmitValues) => void;
}) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [publisher, setPublisher] = useState('');
  const [edition, setEdition] = useState('');
  const [publicationYear, setPublicationYear] = useState('');
  const [isbn, setIsbn] = useState('');
  const [totalPages, setTotalPages] = useState('');
  const [language, setLanguage] = useState('Português');
  const [category, setCategory] = useState('');
  const [format, setFormat] = useState<BookFormat>('Físico');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [chaptersText, setChaptersText] = useState('');
  const [readingStatus, setReadingStatus] = useState<BookReadingStatus>('Não iniciado');
  const [pagesRead, setPagesRead] = useState('');
  const [chaptersCompleted, setChaptersCompleted] = useState('0');
  const [associateSubjectId, setAssociateSubjectId] = useState(defaultSubjectId ?? '');
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const [technicalMetadata, setTechnicalMetadata] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? '');
    setAuthor(initial?.author ?? '');
    setPublisher(initial?.publisher ?? '');
    setEdition(initial?.edition ?? '');
    setPublicationYear(initial?.publicationYear ? String(initial.publicationYear) : '');
    setIsbn(initial?.isbn ?? '');
    setTotalPages(initial?.totalPages ? String(initial.totalPages) : '');
    setLanguage(initial?.language || 'Português');
    setCategory(initial?.category ?? '');
    setFormat(initial?.format ?? 'Físico');
    setDescription(initial?.description ?? '');
    setCoverUrl(initial?.coverUrl ?? '');
    setReferenceUrl(initial?.referenceUrl ?? '');
    setNotes(initial?.notes ?? '');
    setChaptersText((initial?.chapters ?? []).join('\n'));
    setReadingStatus(initial?.readingStatus ?? 'Não iniciado');
    setPagesRead(initial?.pagesRead !== null && initial?.pagesRead !== undefined ? String(initial.pagesRead) : '');
    setChaptersCompleted(String(initial?.chaptersCompleted ?? 0));
    setAssociateSubjectId(defaultSubjectId ?? '');
    setErrors([]);
    setConfirmDuplicate(false);
    setImportUrl(initial?.referenceUrl ?? '');
    setImportError('');
    setImportSuccess('');
    setTechnicalMetadata(initial?.technicalMetadata ?? {});
  }, [open, initial, defaultSubjectId]);

  const duplicates: DuplicateBookCandidate[] = useMemo(() => {
    if (!title.trim()) return [];
    return detectDuplicateBooks(
      { title, author, isbn, excludeId: initial?.id },
      existingCatalog.map(b => ({
        id: b.id,
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        edition: b.edition,
        origin: b.isOfficial ? 'official' : 'custom',
      })),
    );
  }, [title, author, isbn, initial?.id, existingCatalog]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBookFormInput({
      title,
      author,
      publicationYear,
      totalPages,
      pagesRead,
      isbn,
      coverUrl,
      referenceUrl,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    if (duplicates.length > 0 && !confirmDuplicate) {
      setErrors(['Possível duplicidade detectada abaixo. Confirme para cadastrar como outra edição ou revise os dados.']);
      return;
    }

    const chapters = chaptersText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    onSubmit({
      title: title.trim(),
      author: author.trim(),
      publisher: publisher.trim(),
      edition: edition.trim(),
      publicationYear: publicationYear.trim() ? Number(publicationYear) : null,
      isbn: isbn.trim(),
      totalPages: totalPages.trim() ? Number(totalPages) : null,
      language: language.trim() || 'Português',
      category: category.trim(),
      format,
      description: description.trim(),
      coverUrl: coverUrl.trim(),
      referenceUrl: referenceUrl.trim(),
      notes: notes.trim(),
      chapters,
      readingStatus,
      pagesRead: pagesRead.trim() ? Number(pagesRead) : null,
      chaptersCompleted: Math.max(0, Number(chaptersCompleted) || 0),
      technicalMetadata,
      associateSubjectId: associateSubjectId || undefined,
    });
  };

  const handleImportUrl = async () => {
    const url = importUrl.trim();
    setImportError('');
    setImportSuccess('');
    if (!/^https?:\/\//i.test(url)) {
      setImportError('Cole um endereço válido iniciando com http:// ou https://.');
      return;
    }

    setImporting(true);
    try {
      const dados = await importarLivroPorUrl(url);
      setTitle(dados.titulo);
      setAuthor(dados.autor);
      setPublisher(dados.editora || dados.fichaTecnica?.Editora || dados.fichaTecnica?.['Editora:'] || '');
      setEdition(dados.edicao || dados.fichaTecnica?.Edição || dados.fichaTecnica?.Edicao || '');
      setIsbn(dados.isbn || dados.fichaTecnica?.ISBN || '');
      setTotalPages(dados.paginas || dados.fichaTecnica?.Páginas || dados.fichaTecnica?.Paginas || '');
      setLanguage(dados.idioma || dados.fichaTecnica?.Idioma || 'Português');
      setCategory(dados.fichaTecnica?.Categorias || dados.fichaTecnica?.Categoria || '');
      setDescription(dados.sinopse);
      setCoverUrl(dados.capaUrl);
      setReferenceUrl(dados.urlOrigem);

      const yearSource = dados.dataPublicacao
        || dados.edicao
        || dados.fichaTecnica?.Edição
        || dados.fichaTecnica?.Edicao
        || '';
      const yearMatch = yearSource.match(/\d{4}/);
      setPublicationYear(yearMatch?.[0] ?? '');
      setTechnicalMetadata(dados.fichaTecnica ?? {});
      setImportSuccess(
        `Dados importados: ${dados.titulo ? 'título, ' : ''}${dados.autor ? 'autor, ' : ''}${dados.capaUrl ? 'capa, ' : ''}${dados.sinopse ? 'sinopse, ' : ''}${dados.isbn ? 'ISBN, ' : ''}${Object.keys(dados.fichaTecnica ?? {}).length ? 'ficha técnica.' : 'metadados disponíveis.'}`
          .replace(/, metadados/, ', metadados')
      );
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Falha ao importar os dados do livro.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title={initial ? (initial.isOfficial ? 'Personalizar metadados da obra oficial' : 'Editar obra bibliográfica') : 'Adicionar livro à biblioteca'}
      width={680}
    >
      <form className="th-stack-md" onSubmit={handleSubmit} data-testid="book-form">
        {initial?.isOfficial && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-academic-subtle)',
              fontSize: '0.84rem',
            }}
          >
            Esta obra pertence ao currículo oficial de 2027. Suas alterações serão salvas como metadados pessoais sem modificar o arquivo curricular original.
          </div>
        )}

        <TheologyCard compact>
            <div className="th-stack-sm">
              <div>
                <strong className="t-label-lg">Importar dados de uma página do livro</strong>
                <p className="t-body-sm" style={{ margin: '4px 0 0', color: 'var(--ds-text-secondary)' }}>
                  Cole o link da editora ou livraria. Título, autor, capa, sinopse e ficha técnica serão preenchidos para revisão.
                </p>
              </div>
              <div className="th-row-wrap" style={{ gap: 8 }}>
                <input
                  id="book-import-url"
                  className="th-input"
                  style={{ flex: '1 1 280px' }}
                  type="url"
                  placeholder="https://www.editorafiel.com.br/providencia-john-piper"
                  value={importUrl}
                  onChange={e => setImportUrl(e.target.value)}
                  disabled={importing}
                />
                <TheologyOutlinedButton
                  type="button"
                  size="sm"
                  icon={importing ? <Loader2 size={14} /> : <Link2 size={14} />}
                  onClick={() => void handleImportUrl()}
                  disabled={importing}
                >
                  {importing ? 'Importando...' : 'Importar dados'}
                </TheologyOutlinedButton>
              </div>
              {importError && (
                <p role="alert" className="t-body-sm" style={{ margin: 0, color: 'var(--ds-danger)' }}>
                  {importError}
                </p>
              )}
              {importSuccess && (
                <p role="status" className="t-body-sm" style={{ margin: 0, color: 'var(--ds-success)' }}>
                  {importSuccess}
                </p>
              )}
              {Object.keys(technicalMetadata).length > 0 && (
                <p className="t-body-sm" style={{ margin: 0, color: 'var(--ds-text-secondary)' }}>
                  Ficha técnica importada: {Object.keys(technicalMetadata).length} campo(s).
                </p>
              )}
            </div>
        </TheologyCard>

        {coverUrl && /^https?:\/\//i.test(coverUrl) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: 10,
              borderRadius: 10,
              border: '1px solid var(--ds-border)',
              background: 'var(--ds-canvas)',
            }}
          >
            <img
              src={coverUrl}
              alt={`Prévia da capa de ${title || 'livro importado'}`}
              referrerPolicy="no-referrer"
              style={{
                width: 72,
                height: 104,
                objectFit: 'cover',
                borderRadius: 6,
                background: 'var(--ds-surface)',
              }}
            />
            <div className="th-stack-xs">
              <strong className="t-label-md">Capa do livro</strong>
              <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                Prévia dos dados importados. Você pode substituir o endereço da capa abaixo.
              </span>
            </div>
          </div>
        )}

        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="book-title" className="t-label-md">Título da obra *</label>
            <input
              id="book-title"
              className="th-input"
              required
              placeholder="Ex.: Aconselhamento Bíblico"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-author" className="t-label-md">Autor *</label>
            <input
              id="book-author"
              className="th-input"
              required
              placeholder="Ex.: Jay E. Adams"
              value={author}
              onChange={e => setAuthor(e.target.value)}
            />
          </div>
        </div>

        {duplicates.length > 0 && (
          <div
            role="status"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-assessment-subtle)',
              border: '1px solid var(--ds-assessment)',
            }}
            className="th-stack-xs"
          >
            <div className="th-row" style={{ gap: 6 }}>
              <AlertTriangle size={15} style={{ color: 'var(--ds-assessment)' }} />
              <strong className="t-label-lg">Possível obra semelhante já cadastrada</strong>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem' }}>
              {duplicates.slice(0, 3).map(d => (
                <li key={d.id}>
                  {d.title} — {d.author} ({d.origin === 'official' ? 'Biblioteca oficial' : 'Minha obra'})
                </li>
              ))}
            </ul>
            <label className="th-row" style={{ gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={confirmDuplicate}
                onChange={e => setConfirmDuplicate(e.target.checked)}
              />
              <span>Confirmar cadastro mesmo assim (ex.: outra edição ou tradução)</span>
            </label>
          </div>
        )}

        <div className="ds-grid-3">
          <div className="th-stack-xs">
            <label htmlFor="book-pub" className="t-label-md">Editora</label>
            <input id="book-pub" className="th-input" placeholder="Ex.: Fiel" value={publisher} onChange={e => setPublisher(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-edition" className="t-label-md">Edição</label>
            <input id="book-edition" className="th-input" placeholder="Ex.: 2ª ed." value={edition} onChange={e => setEdition(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-year" className="t-label-md">Ano de publicação</label>
            <input id="book-year" type="number" className="th-input" placeholder="Ex.: 2022" value={publicationYear} onChange={e => setPublicationYear(e.target.value)} />
          </div>
        </div>

        <div className="ds-grid-3">
          <div className="th-stack-xs">
            <label htmlFor="book-isbn" className="t-label-md">ISBN</label>
            <input id="book-isbn" className="th-input" placeholder="10 ou 13 dígitos" value={isbn} onChange={e => setIsbn(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-pages" className="t-label-md">Total de páginas</label>
            <input id="book-pages" type="number" min={1} className="th-input" placeholder="Opcional" value={totalPages} onChange={e => setTotalPages(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-lang" className="t-label-md">Idioma</label>
            <input id="book-lang" className="th-input" value={language} onChange={e => setLanguage(e.target.value)} />
          </div>
        </div>

        <div className="ds-grid-3">
          <div className="th-stack-xs">
            <label htmlFor="book-category" className="t-label-md">Categoria / Área</label>
            <input id="book-category" className="th-input" placeholder="Ex.: Teologia Pastoral" value={category} onChange={e => setCategory(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-format" className="t-label-md">Formato da obra</label>
            <select
              id="book-format"
              className="th-select"
              value={format}
              onChange={e => setFormat(e.target.value as BookFormat)}
            >
              <option value="Físico">Físico</option>
              <option value="Digital">Digital (PDF / ePub)</option>
              <option value="Kindle">Kindle</option>
            </select>
          </div>
          {!initial && subjects.length > 0 && (
            <div className="th-stack-xs">
              <label htmlFor="book-subject" className="t-label-md">Associar à disciplina (opcional)</label>
              <select
                id="book-subject"
                className="th-select"
                value={associateSubjectId}
                onChange={e => setAssociateSubjectId(e.target.value)}
              >
                <option value="">Não associar agora</option>
                {subjects.filter(s => !s.deletedAt && s.status !== 'archived').map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="ds-grid-3">
          <div className="th-stack-xs">
            <label htmlFor="book-status" className="t-label-md">Status de leitura</label>
            <select
              id="book-status"
              className="th-select"
              value={readingStatus}
              onChange={e => setReadingStatus(e.target.value as BookReadingStatus)}
            >
              <option value="Não iniciado">Não iniciado</option>
              <option value="Em andamento">Em andamento</option>
              <option value="Concluído">Concluído</option>
              <option value="Pausado">Pausado</option>
              <option value="Lista de desejos">Lista de desejos</option>
            </select>
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-pages-read" className="t-label-md">Páginas lidas</label>
            <input id="book-pages-read" type="number" min={0} className="th-input" placeholder="Opcional" value={pagesRead} onChange={e => setPagesRead(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-ch-done" className="t-label-md">Capítulos concluídos</label>
            <input id="book-ch-done" type="number" min={0} className="th-input" value={chaptersCompleted} onChange={e => setChaptersCompleted(e.target.value)} />
          </div>
        </div>

        <div className="th-stack-xs">
          <label htmlFor="book-chapters" className="t-label-md">Capítulos ou unidades de leitura (um por linha, opcional)</label>
          <textarea
            id="book-chapters"
            className="th-textarea"
            rows={2}
            placeholder={'Cap. 1 — Fundamentos\nCap. 2 — Prática pastoral'}
            value={chaptersText}
            onChange={e => setChaptersText(e.target.value)}
          />
        </div>

        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="book-desc" className="t-label-md">Descrição / Sinopse</label>
            <textarea id="book-desc" className="th-textarea" rows={6} value={description} onChange={e => setDescription(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="book-notes" className="t-label-md">Observações pessoais</label>
            <textarea id="book-notes" className="th-textarea" rows={2} value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>

        {errors.length > 0 && (
          <div role="alert" style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--ds-error-subtle)', color: 'var(--ds-error)', fontSize: '0.84rem' }}>
            {errors.map((err, i) => (
              <div key={i}>{err}</div>
            ))}
          </div>
        )}

        <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>
            Cancelar
          </TheologyOutlinedButton>
          <TheologyButton type="submit" icon={<Check size={15} />}>
            {initial ? 'Salvar obra' : 'Cadastrar obra'}
          </TheologyButton>
        </div>
      </form>
    </TheologyDialog>
  );
}

// ============================================================================
// 9. TheologyReadingPlanner & 10. TheologyBookSelector (RF06 — M:N Links)
// ============================================================================
export interface ReadingPlanFormValues {
  readingOrder: number;
  priority: SubjectBookPriority;
  readingType: SubjectBookReadingType;
  prescribedChapters: string;
  prescribedPages: string;
  dueDate: string;
  academicNotes: string;
  readingGoal: string;
  prescribedCompleted: boolean;
  prescribedProgressPercent: number;
}

export function TheologyReadingPlanner({
  open,
  onClose,
  bookTitle,
  subjectName,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  bookTitle: string;
  subjectName: string;
  initial: SubjectBookCrossRef | null;
  onSave: (values: ReadingPlanFormValues) => void;
}) {
  const [readingOrder, setReadingOrder] = useState('1');
  const [priority, setPriority] = useState<SubjectBookPriority>('media');
  const [readingType, setReadingType] = useState<SubjectBookReadingType>('obrigatoria');
  const [prescribedChapters, setPrescribedChapters] = useState('');
  const [prescribedPages, setPrescribedPages] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [readingGoal, setReadingGoal] = useState('');
  const [academicNotes, setAcademicNotes] = useState('');
  const [prescribedCompleted, setPrescribedCompleted] = useState(false);
  const [prescribedProgressPercent, setPrescribedProgressPercent] = useState(0);

  React.useEffect(() => {
    if (!open || !initial) return;
    setReadingOrder(String(initial.readingOrder || 1));
    setPriority(initial.priority);
    setReadingType(initial.readingType);
    setPrescribedChapters(initial.prescribedChapters);
    setPrescribedPages(initial.prescribedPages);
    setDueDate(initial.dueDate);
    setReadingGoal(initial.readingGoal);
    setAcademicNotes(initial.academicNotes);
    setPrescribedCompleted(initial.prescribedCompleted);
    setPrescribedProgressPercent(initial.prescribedProgressPercent);
  }, [open, initial]);

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title={`Planejar leitura — ${bookTitle}`}
      width={580}
    >
      <form
        className="th-stack-md"
        data-testid="reading-planner-form"
        onSubmit={e => {
          e.preventDefault();
          onSave({
            readingOrder: Math.max(1, Number(readingOrder) || 1),
            priority,
            readingType,
            prescribedChapters: prescribedChapters.trim(),
            prescribedPages: prescribedPages.trim(),
            dueDate: dueDate.trim(),
            academicNotes: academicNotes.trim(),
            readingGoal: readingGoal.trim(),
            prescribedCompleted,
            prescribedProgressPercent: prescribedCompleted ? 100 : prescribedProgressPercent,
          });
        }}
      >
        <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
          Disciplina vinculada: <strong>{subjectName}</strong>. O progresso prescrito desta disciplina é acompanhado separadamente do progresso geral da obra na biblioteca.
        </p>

        <div className="ds-grid-3">
          <div className="th-stack-xs">
            <label htmlFor="rp-order" className="t-label-md">Ordem de leitura</label>
            <input id="rp-order" type="number" min={1} className="th-input" value={readingOrder} onChange={e => setReadingOrder(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="rp-type" className="t-label-md">Tipo de leitura</label>
            <select id="rp-type" className="th-select" value={readingType} onChange={e => setReadingType(e.target.value as SubjectBookReadingType)}>
              <option value="obrigatoria">Obrigatória</option>
              <option value="complementar">Complementar</option>
            </select>
          </div>
          <div className="th-stack-xs">
            <label htmlFor="rp-prio" className="t-label-md">Prioridade</label>
            <select id="rp-prio" className="th-select" value={priority} onChange={e => setPriority(e.target.value as SubjectBookPriority)}>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
          </div>
        </div>

        <div className="ds-grid-3">
          <div className="th-stack-xs">
            <label htmlFor="rp-ch" className="t-label-md">Capítulos prescritos</label>
            <input id="rp-ch" className="th-input" placeholder="Ex.: Caps. 1 a 4" value={prescribedChapters} onChange={e => setPrescribedChapters(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="rp-pg" className="t-label-md">Páginas prescritas</label>
            <input id="rp-pg" className="th-input" placeholder="Ex.: p. 15–112" value={prescribedPages} onChange={e => setPrescribedPages(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="rp-due" className="t-label-md">Prazo de leitura</label>
            <input id="rp-due" type="date" className="th-input" value={dueDate} onChange={e => setDueDate(e.target.value)} />
          </div>
        </div>

        <div className="th-stack-xs">
          <label htmlFor="rp-goal" className="t-label-md">Meta de leitura</label>
          <input id="rp-goal" className="th-input" placeholder="Ex.: Concluir resenha crítica dos capítulos introdutórios" value={readingGoal} onChange={e => setReadingGoal(e.target.value)} />
        </div>

        <div className="th-stack-xs">
          <label htmlFor="rp-notes" className="t-label-md">Observações acadêmicas</label>
          <textarea id="rp-notes" className="th-textarea" rows={2} value={academicNotes} onChange={e => setAcademicNotes(e.target.value)} />
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--ds-canvas)',
            border: '1px solid var(--ds-border-subtle)',
          }}
          className="th-stack-sm"
        >
          <div className="th-between">
            <span className="t-label-md">Cumprimento da leitura prescrita</span>
            <strong className="t-label-lg tabular-nums">
              {prescribedCompleted ? 100 : prescribedProgressPercent}%
            </strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Percentual da leitura prescrita"
            value={prescribedCompleted ? 100 : prescribedProgressPercent}
            onChange={e => {
              const v = Number(e.target.value);
              setPrescribedProgressPercent(v);
              setPrescribedCompleted(v === 100);
            }}
          />
          <TheologySwitch
            checked={prescribedCompleted}
            onChange={v => {
              setPrescribedCompleted(v);
              if (v) setPrescribedProgressPercent(100);
            }}
            label="Marcar leitura prescrita na disciplina como concluída"
          />
        </div>

        <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>
            Cancelar
          </TheologyOutlinedButton>
          <TheologyButton type="submit" icon={<Check size={15} />}>
            Salvar planejamento
          </TheologyButton>
        </div>
      </form>
    </TheologyDialog>
  );
}

export function TheologyBookSelector({
  open,
  onClose,
  subjectName,
  catalog,
  alreadyLinkedBookIds,
  onSelectBook,
  onCreateNewBook,
}: {
  open: boolean;
  onClose: () => void;
  subjectName: string;
  catalog: UnifiedBookItem[];
  alreadyLinkedBookIds: Set<string>;
  onSelectBook: (
    bookId: string,
    config: {
      readingType: SubjectBookReadingType;
      priority: SubjectBookPriority;
      prescribedChapters: string;
      prescribedPages: string;
      dueDate: string;
      readingGoal: string;
    },
  ) => void;
  onCreateNewBook: () => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedBookId, setSelectedBookId] = useState('');
  const [readingType, setReadingType] = useState<SubjectBookReadingType>('obrigatoria');
  const [priority, setPriority] = useState<SubjectBookPriority>('alta');
  const [prescribedChapters, setPrescribedChapters] = useState('');
  const [prescribedPages, setPrescribedPages] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [readingGoal, setReadingGoal] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setSearch('');
    setSelectedBookId('');
    setReadingType('obrigatoria');
    setPriority('alta');
    setPrescribedChapters('');
    setPrescribedPages('');
    setDueDate('');
    setReadingGoal('');
  }, [open]);

  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter(b => {
      if (b.archived || alreadyLinkedBookIds.has(b.id)) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
      );
    });
  }, [catalog, alreadyLinkedBookIds, search]);

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title={`Associar livro existente — ${subjectName}`}
      width={660}
    >
      <div className="th-stack-md" data-testid="book-selector-dialog">
        <div className="th-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <TheologySearchBar value={search} onChange={setSearch} placeholder="Buscar por título, autor ou ISBN…" />
          </div>
          <TheologyOutlinedButton size="sm" icon={<Plus size={14} />} onClick={onCreateNewBook}>
            Cadastrar novo livro
          </TheologyOutlinedButton>
        </div>

        <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {available.length === 0 ? (
            <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)', padding: 12 }}>
              Nenhuma obra disponível com esse filtro. Você pode cadastrar um novo livro agora.
            </p>
          ) : (
            available.slice(0, 40).map(b => {
              const selected = selectedBookId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBookId(b.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: `1px solid ${selected ? 'var(--ds-academic)' : 'var(--ds-border-subtle)'}`,
                    background: selected ? 'var(--ds-academic-subtle)' : 'var(--ds-canvas)',
                    cursor: 'pointer',
                  }}
                >
                  <div className="th-between" style={{ gap: 8 }}>
                    <strong className="t-label-lg">{b.title}</strong>
                    <TheologyBadge tone={b.isOfficial ? 'accent' : 'info'}>
                      {b.isOfficial ? 'Oficial' : 'Minha obra'}
                    </TheologyBadge>
                  </div>
                  <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                    {b.author} {b.publisher ? `· ${b.publisher}` : ''}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {selectedBookId && (
          <div
            className="th-stack-sm"
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              background: 'var(--ds-canvas)',
              border: '1px solid var(--ds-border)',
            }}
          >
            <span className="th-eyebrow">CONFIGURAÇÃO DA ASSOCIAÇÃO NA DISCIPLINA</span>
            <div className="ds-grid-2">
              <div className="th-stack-xs">
                <label className="t-label-sm">Tipo de leitura</label>
                <select className="th-select" value={readingType} onChange={e => setReadingType(e.target.value as SubjectBookReadingType)}>
                  <option value="obrigatoria">Obrigatória</option>
                  <option value="complementar">Complementar</option>
                </select>
              </div>
              <div className="th-stack-xs">
                <label className="t-label-sm">Prioridade</label>
                <select className="th-select" value={priority} onChange={e => setPriority(e.target.value as SubjectBookPriority)}>
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                  <option value="baixa">Baixa</option>
                </select>
              </div>
            </div>
            <div className="ds-grid-3">
              <input className="th-input" placeholder="Capítulos prescritos" value={prescribedChapters} onChange={e => setPrescribedChapters(e.target.value)} />
              <input className="th-input" placeholder="Páginas prescritas" value={prescribedPages} onChange={e => setPrescribedPages(e.target.value)} />
              <input type="date" className="th-input" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </div>
            <input className="th-input" placeholder="Meta de leitura (opcional)" value={readingGoal} onChange={e => setReadingGoal(e.target.value)} />
          </div>
        )}

        <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>
            Cancelar
          </TheologyOutlinedButton>
          <TheologyButton
            type="button"
            disabled={!selectedBookId}
            icon={<Link2 size={14} />}
            onClick={() => {
              if (!selectedBookId) return;
              onSelectBook(selectedBookId, {
                readingType,
                priority,
                prescribedChapters,
                prescribedPages,
                dueDate,
                readingGoal,
              });
            }}
          >
            Associar obra
          </TheologyButton>
        </div>
      </div>
    </TheologyDialog>
  );
}

// ============================================================================
// 11. TheologyConfirmationDialog (Safe Delete with Archive Alternative)
// ============================================================================
export function TheologyConfirmationDialog({
  open,
  onClose,
  title,
  message,
  associatedSummary,
  confirmLabel = 'Confirmar exclusão',
  archiveLabel,
  onArchiveInstead,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  message: string;
  associatedSummary?: string;
  confirmLabel?: string;
  archiveLabel?: string;
  onArchiveInstead?: () => void;
  onConfirm: () => void;
}) {
  return (
    <TheologyDialog open={open} onClose={onClose} title={title} width={480}>
      <div className="th-stack-md" data-testid="confirmation-dialog">
        <p className="t-body-md" style={{ color: 'var(--ds-text-secondary)' }}>
          {message}
        </p>
        {associatedSummary && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--ds-assessment-subtle)',
              border: '1px solid var(--ds-border)',
              fontSize: '0.84rem',
            }}
          >
            <strong>Registros associados:</strong> {associatedSummary}
          </div>
        )}
        <div className="th-row-wrap" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>
            Cancelar
          </TheologyOutlinedButton>
          {archiveLabel && onArchiveInstead && (
            <TheologyOutlinedButton type="button" icon={<Archive size={14} />} onClick={onArchiveInstead}>
              {archiveLabel}
            </TheologyOutlinedButton>
          )}
          <button
            type="button"
            className="th-btn"
            style={{ background: 'var(--ds-error)', color: '#fff', borderColor: 'var(--ds-error)' }}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </TheologyDialog>
  );
}

export { BookOpen, Search, ShieldCheck, SlidersHorizontal, SemanticIconBox };
