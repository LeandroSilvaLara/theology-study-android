import { createClient, type SupabaseClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  allRecords,
  commitOutboxItemSynced,
  db,
  enqueueSyncOutbox,
  exportFullScopeBackup,
  favoriteKey,
  getSyncCursor,
  inspectOutboxAudit,
  OFFICIAL_PLAN_2027_ID,
  reactivateOutboxForRecovery,
  reclassifyLegacyOutboxErrors,
  recordKey,
  recordOutboxItemFailure,
  resolvePostgresTableForSyncEntity,
  scopedKey,
  setSyncCursor,
  type AcademicPlanRecord,
  type BookFormat,
  type BookLibraryFormat,
  type BookReadingStatus,
  type BookRecord,
  type CustomAssignmentRecord,
  type CustomLessonRecord,
  type DevotionalJournalEntry,
  type EntityType,
  type FavoriteItem,
  type FlashcardRecord,
  type OutboxAuditSummary,
  type ProgressPayload,
  type ProgressRecord,
  type StudySessionRecord,
  type SubjectBookCrossRef,
  type SubjectBookPriority,
  type SubjectBookReadingType,
  type SubjectRecord,
  type SyncEntityType,
  type SyncOutboxItem,
  type TheologicalNote,
  type UserWebPreferences,
} from './db';
import {
  SYNC_BATCH_SIZE,
  classifyDetailedSyncError,
  evaluateBooksSchemaProbeResult,
  executeResilientBatchUpsert,
  normalizeBookDedupeKey,
  normalizeBookRecordForSync,
  normalizeIsbnKey,
  resolveHistoricalOutboxErrorMetadata,
  sanitizeIsoTimestampOrNull,
  sanitizeRequiredIsoTimestamp,
  validateBookUpsertRowForPostgres,
  type BooksSchemaProbeResult,
  type DetailedSyncErrorCategory,
  type PostgresBookUpsertRow,
  type SyncBatchProgressEvent,
} from './bookSyncNormalizer';
import { computeBackoffMs, createOfficial2027Plan, resolveSyncConflict } from './planEngine';
import {
  APP_VERSION,
  BUILD_ID,
  detectRuntimeEnvironmentLabel,
  getSanitizedCurrentAppUrl,
  resolveCloudConfig,
  type CloudConfigResolution,
  type CloudConfigSource,
} from '../config/cloudConfig';

export { APP_VERSION, BUILD_ID, detectRuntimeEnvironmentLabel, getSanitizedCurrentAppUrl };
export type { CloudConfigResolution, CloudConfigSource };

export const cloudConfigResolution: CloudConfigResolution = resolveCloudConfig();
export const supabaseConfigValidation = cloudConfigResolution;
export const cloudConfigured = cloudConfigResolution.configured;
export const cloudConfigSource: CloudConfigSource = cloudConfigResolution.source;
export const supabaseConfigError = cloudConfigResolution.rejectionReason;
export const supabasePublicKeyFormat = cloudConfigResolution.keyFormat;

export const supabase: SupabaseClient | null = cloudConfigured
  ? createClient(cloudConfigResolution.url, cloudConfigResolution.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        storageKey: 'plano-teologico-auth',
      },
    })
  : null;

export interface SupabaseConnectionTestResult {
  ok: boolean;
  httpStatus: number | null;
  statusText: string;
  googleProviderEnabled: boolean | null;
  emailProviderEnabled: boolean | null;
  latencyMs: number;
  checkedAt: string;
  errorMessage: string | null;
}

export interface AuthRuntimeDiagnostics {
  lastGoogleButtonAction: string;
  lastGoogleButtonActionAt: string | null;
  lastOAuthError: string | null;
  lastConnectionTest: SupabaseConnectionTestResult | null;
  lastBooksSchemaProbe: BooksSchemaProbeResult | null;
}

const authDiagnosticsState: AuthRuntimeDiagnostics = {
  lastGoogleButtonAction: 'Nenhuma ação executada nesta sessão',
  lastGoogleButtonActionAt: null,
  lastOAuthError: supabaseConfigError,
  lastConnectionTest: null,
  lastBooksSchemaProbe: null,
};

const authDiagnosticsListeners = new Set<() => void>();

function notifyAuthDiagnostics(): void {
  for (const listener of authDiagnosticsListeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function subscribeAuthDiagnostics(listener: () => void): () => void {
  authDiagnosticsListeners.add(listener);
  return () => {
    authDiagnosticsListeners.delete(listener);
  };
}

export function getAuthRuntimeDiagnostics(): AuthRuntimeDiagnostics {
  return { ...authDiagnosticsState };
}

export function recordGoogleAuthAction(action: string, errorMessage?: string | null): void {
  authDiagnosticsState.lastGoogleButtonAction = action;
  authDiagnosticsState.lastGoogleButtonActionAt = new Date().toISOString();
  if (errorMessage !== undefined) {
    authDiagnosticsState.lastOAuthError = errorMessage;
  }
  notifyAuthDiagnostics();
}

/**
 * Executa teste HTTP real contra `/auth/v1/settings` do projeto Supabase configurado,
 * verificando conectividade e se o provedor Google (`external.google`) está ativo.
 * Jamais expõe chaves, tokens ou segredos no retorno ou em logs.
 */
export async function testSupabaseConnection(): Promise<SupabaseConnectionTestResult> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const checkedAt = new Date().toISOString();

  if (!cloudConfigured || !cloudConfigResolution.url || !cloudConfigResolution.key) {
    const result: SupabaseConnectionTestResult = {
      ok: false,
      httpStatus: null,
      statusText: 'Não configurado',
      googleProviderEnabled: null,
      emailProviderEnabled: null,
      latencyMs: 0,
      checkedAt,
      errorMessage:
        supabaseConfigError || 'Configuração pública do Supabase indisponível neste ambiente.',
    };
    authDiagnosticsState.lastConnectionTest = result;
    notifyAuthDiagnostics();
    return result;
  }

  try {
    const response = await fetch(`${cloudConfigResolution.url}/auth/v1/settings`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: cloudConfigResolution.key,
        Accept: 'application/json',
      },
    });

    const elapsed = Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt),
    );

    let googleProviderEnabled: boolean | null = null;
    let emailProviderEnabled: boolean | null = null;
    let errorMessage: string | null = null;

    if (response.ok) {
      const payload = (await response.json()) as {
        external?: { google?: boolean; email?: boolean };
      };
      googleProviderEnabled =
        typeof payload?.external?.google === 'boolean' ? payload.external.google : null;
      emailProviderEnabled =
        typeof payload?.external?.email === 'boolean' ? payload.external.email : null;
      if (googleProviderEnabled === false) {
        errorMessage = 'Provedor Google está desativado nas configurações de Auth do Supabase.';
      }
    } else {
      errorMessage = `Servidor respondeu HTTP ${response.status}${response.statusText ? ` (${response.statusText})` : ''}.`;
    }

    const result: SupabaseConnectionTestResult = {
      ok: response.ok && googleProviderEnabled !== false,
      httpStatus: response.status,
      statusText: response.statusText || (response.ok ? 'OK' : 'Erro HTTP'),
      googleProviderEnabled,
      emailProviderEnabled,
      latencyMs: elapsed,
      checkedAt,
      errorMessage,
    };
    authDiagnosticsState.lastConnectionTest = result;
    notifyAuthDiagnostics();

    // Se já existir uma sessão Google autenticada, verifica também se `public.books.book_format` está disponível no PostgREST
    if (result.ok && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const activeUserId = sessionData.session?.user?.id;
        if (activeUserId) {
          await verifyBooksSchemaBookFormatAvailable(activeUserId);
        }
      } catch {
        // Probe autenticado falhou silenciosamente; erro permanece isolado no diagnóstico do schema
      }
    }

    return result;
  } catch (err) {
    const elapsed = Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt),
    );
    const result: SupabaseConnectionTestResult = {
      ok: false,
      httpStatus: null,
      statusText: 'Falha de rede',
      googleProviderEnabled: null,
      emailProviderEnabled: null,
      latencyMs: elapsed,
      checkedAt,
      errorMessage:
        err instanceof Error
          ? `Falha de conexão com Supabase: ${err.message}`
          : 'Falha de rede ao consultar /auth/v1/settings.',
    };
    authDiagnosticsState.lastConnectionTest = result;
    notifyAuthDiagnostics();
    return result;
  }
}

/**
 * Verifica através da API autenticada do Supabase se a coluna `public.books.book_format`
 * está efetivamente disponível no schema cache do PostgREST antes de reativar itens permanentes da Outbox.
 * Consulta somente leitura, protegida por RLS (`eq('user_id', userId).limit(1)`).
 */
export async function verifyBooksSchemaBookFormatAvailable(
  userId: string,
): Promise<BooksSchemaProbeResult> {
  const checkedAt = new Date().toISOString();
  if (!supabase) {
    const result: BooksSchemaProbeResult = {
      available: false,
      checkedAt,
      table: 'public.books',
      column: 'book_format',
      code: null,
      httpStatus: null,
      reason: 'unknown',
      message: supabaseConfigError || 'Cliente Supabase indisponível nesta compilação.',
    };
    authDiagnosticsState.lastBooksSchemaProbe = result;
    notifyAuthDiagnostics();
    return result;
  }

  try {
    const { error } = await supabase
      .from('books')
      .select('id,book_format')
      .eq('user_id', userId)
      .limit(1);
    const result = evaluateBooksSchemaProbeResult(error, checkedAt);
    authDiagnosticsState.lastBooksSchemaProbe = result;
    notifyAuthDiagnostics();
    return result;
  } catch (thrown) {
    const result = evaluateBooksSchemaProbeResult(thrown, checkedAt);
    authDiagnosticsState.lastBooksSchemaProbe = result;
    notifyAuthDiagnostics();
    return result;
  }
}

export interface AuthenticatedGoogleUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  provider: string;
}

export type CloudSyncVisualState =
  | 'unconfigured'
  | 'local'
  | 'connected'
  | 'offline'
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'partial'
  | 'error';

export type SyncErrorCategory = DetailedSyncErrorCategory;
export type { SyncBatchProgressEvent };
export { SYNC_BATCH_SIZE };

export interface SyncItemError {
  phase: 'profile' | 'push' | 'pull';
  table?: string;
  entityType: string;
  entityId: string;
  category: SyncErrorCategory;
  message: string;
  code?: string;
  httpStatus?: number | null;
  isPermanent?: boolean;
}

export type SyncOutcomeStatus = 'synced' | 'partial' | 'error' | 'offline' | 'cancelled';

export interface SyncExecutionResult {
  status: SyncOutcomeStatus;
  completedFullSync: boolean;
  pushed: number;
  pulled: number;
  recoveredCount: number;
  reclassifiedCount: number;
  pendingRemaining: number;
  pendingEligible: number;
  awaitingRetry: number;
  failedCount: number;
  privateLocalOnlyCount: number;
  conflictsResolved: number;
  dependencyFailures: number;
  errors: SyncItemError[];
  earliestNextRetryAt: string | null;
  profilePatch?: SyncProfilePatch | null;
  schemaProbe?: BooksSchemaProbeResult | null;
  outboxAudit: OutboxAuditSummary;
  completedAt: string;
}

export interface SyncProfilePatch {
  displayName?: string;
  activePlanId?: string;
  autoSync?: boolean;
  allowPrivateNotesSync?: boolean;
  allowJournalSync?: boolean;
}

export function classifySyncErrorCategory(rawError: unknown): {
  category: SyncErrorCategory;
  message: string;
  code?: string;
  httpStatus?: number | null;
  isPermanent: boolean;
  isGlobalBatchError: boolean;
  shouldAbortRemaining: boolean;
} {
  const classified = classifyDetailedSyncError(rawError);
  return {
    category: classified.category,
    code: classified.code,
    httpStatus: classified.httpStatus ?? null,
    message: classified.message,
    isPermanent: classified.isPermanent,
    isGlobalBatchError: classified.isGlobalBatchError,
    shouldAbortRemaining: classified.shouldAbortRemaining,
  };
}

export function computeSyncExecutionStatus(params: {
  pushed: number;
  pulled: number;
  pendingEligible: number;
  awaitingRetry: number;
  failedCount: number;
  pullErrorsCount: number;
}): { status: 'synced' | 'partial' | 'error'; completedFullSync: boolean } {
  const hasAnyError = params.failedCount > 0 || params.pullErrorsCount > 0;
  const hasPendingWork = params.pendingEligible > 0 || params.awaitingRetry > 0;
  const completedFullSync = !hasAnyError && !hasPendingWork;

  if (completedFullSync) {
    return { status: 'synced', completedFullSync: true };
  }
  if (params.pushed > 0 || params.pulled > 0 || (!hasAnyError && hasPendingWork)) {
    return { status: 'partial', completedFullSync: false };
  }
  return { status: 'error', completedFullSync: false };
}

export function mapSupabaseUser(user: SupabaseAuthUser | null | undefined): AuthenticatedGoogleUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawAvatar =
    typeof meta.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta.picture === 'string'
        ? meta.picture
        : null;
  const safeAvatar = rawAvatar && /^https:\/\//i.test(rawAvatar) ? rawAvatar : null;
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (user.email ? user.email.split('@')[0] : 'Conta conectada');
  const provider =
    (user.app_metadata && typeof user.app_metadata.provider === 'string' ? user.app_metadata.provider : null) ||
    'google';

  return {
    id: user.id,
    email: user.email ?? '',
    fullName,
    avatarUrl: safeAvatar,
    provider,
  };
}

export const EXTERNAL_AUTH_ACTION_PARAM = 'auth_action';
export const EXTERNAL_AUTH_GOOGLE_SIGNIN = 'google_signin';
export const EXTERNAL_AUTH_GOOGLE_SWITCH = 'google_switch';

/**
 * Detecta se a aplicação está executando dentro de um <iframe> (ex.: preview incorporado do Google AI Studio),
 * onde o Google bloqueia accounts.google.com via `X-Frame-Options: DENY` e o navegador particiona o localStorage.
 */
export function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Monta a URL da própria aplicação para abrir em aba externa (top-level) e iniciar o fluxo PKCE
 * diretamente no storage não particionado, garantindo que `code_verifier` e `?code=` compartilhem o mesmo contexto.
 */
export function buildExternalGoogleAuthUrl(options?: {
  switchAccount?: boolean;
  currentHref?: string;
}): string {
  const baseHref =
    options?.currentHref ?? (typeof window !== 'undefined' ? window.location.href : 'http://localhost:3000/');
  const url = new URL(baseHref);
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  url.searchParams.delete('error_code');
  url.searchParams.delete('error_description');
  url.searchParams.set(
    EXTERNAL_AUTH_ACTION_PARAM,
    options?.switchAccount ? EXTERNAL_AUTH_GOOGLE_SWITCH : EXTERNAL_AUTH_GOOGLE_SIGNIN,
  );
  url.hash = '';
  return url.toString();
}

/**
 * Lê e consome o parâmetro `?auth_action=google_signin|google_switch` na janela top-level,
 * limpando a URL sem recarregar a página para evitar loops de redirecionamento.
 */
export function consumeExternalAuthIntent(currentHref?: string): 'signin' | 'switch' | null {
  const href = currentHref ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!href) return null;
  let parsed: URL;
  try {
    parsed = new URL(href);
  } catch {
    return null;
  }
  const action = parsed.searchParams.get(EXTERNAL_AUTH_ACTION_PARAM);
  if (action !== EXTERNAL_AUTH_GOOGLE_SIGNIN && action !== EXTERNAL_AUTH_GOOGLE_SWITCH) {
    return null;
  }

  if (!currentHref && typeof window !== 'undefined') {
    try {
      parsed.searchParams.delete(EXTERNAL_AUTH_ACTION_PARAM);
      window.history.replaceState({}, document.title, parsed.pathname + parsed.search + parsed.hash);
    } catch {
      // Ignore history replace errors in restricted sandboxes
    }
  }

  return action === EXTERNAL_AUTH_GOOGLE_SWITCH ? 'switch' : 'signin';
}

export function hasOAuthCallbackCode(search?: string): boolean {
  const query = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  return new URLSearchParams(query).has('code');
}

export function stripOAuthCallbackParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('code');
    cleanUrl.searchParams.delete('state');
    cleanUrl.searchParams.delete('error');
    cleanUrl.searchParams.delete('error_code');
    cleanUrl.searchParams.delete('error_description');
    window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  } catch {
    // Ignore history replace errors
  }
}

export function translateOAuthCallbackError(rawMessage?: string | null): string {
  const lower = (rawMessage ?? '').toLowerCase();
  if (lower.includes('invalid_client') || lower.includes('unable to exchange external code')) {
    return 'A credencial OAuth do Google no Supabase rejeitou a troca do código externo (invalid_client). Verifique o Client ID/Secret no painel Supabase Auth e tente novamente.';
  }
  if (lower.includes('code verifier') || lower.includes('flow_state_not_found') || lower.includes('pkce')) {
    return 'O código de segurança PKCE não foi encontrado nesta aba. Inicie o login com Google diretamente em uma aba externa do navegador e conclua o retorno na mesma aba.';
  }
  if (lower.includes('invalid_grant') || lower.includes('expired')) {
    return 'O código de autorização do Google expirou ou já foi utilizado. Clique novamente em "Entrar com Google".';
  }
  if (lower.includes('access_denied') || lower.includes('cancel')) {
    return 'Login com Google cancelado. Você pode continuar no modo offline ou tentar novamente quando quiser.';
  }
  return rawMessage
    ? `Não foi possível concluir a troca de sessão com o Google: ${rawMessage}`
    : 'Não foi possível concluir a autenticação com Google. Tente novamente.';
}

export interface AuthInitResult {
  user: AuthenticatedGoogleUser | null;
  callbackError: string | null;
  hadCallbackCode: boolean;
}

let authInitSingletonPromise: Promise<AuthInitResult> | null = null;

/**
 * Plano Teológico 4.5 — Inicialização única de sessão OAuth (estratégia única).
 *
 * Depende exclusivamente de `detectSessionInUrl: true` do singleton `supabase` (PKCE S256),
 * sem chamar `exchangeCodeForSession()` manualmente em paralelo e protegendo contra
 * dupla execução do React StrictMode.
 */
export function initializeAuthSessionOnce(): Promise<AuthInitResult> {
  if (!authInitSingletonPromise) {
    authInitSingletonPromise = (async (): Promise<AuthInitResult> => {
      const redirectError = consumeOAuthRedirectError();
      const hadCallbackCode = hasOAuthCallbackCode();

      if (!supabase) {
        if (hadCallbackCode) stripOAuthCallbackParams();
        return { user: null, callbackError: redirectError, hadCallbackCode };
      }

      try {
        const { data, error } = await supabase.auth.getSession();
        let mappedUser = mapSupabaseUser(data.session?.user);
        let callbackError = redirectError;

        if (error) {
          callbackError = translateOAuthCallbackError(error.message);
        }

        // Caso o callback ainda esteja em processamento interno pelo client, aguarda brevemente antes de concluir erro
        if (!mappedUser && !callbackError && hadCallbackCode) {
          await new Promise(resolve => setTimeout(resolve, 250));
          const retrySession = await supabase.auth.getSession();
          mappedUser = mapSupabaseUser(retrySession.data.session?.user);
          if (retrySession.error) {
            callbackError = translateOAuthCallbackError(retrySession.error.message);
          } else if (!mappedUser) {
            callbackError = translateOAuthCallbackError(
              'PKCE code verifier ausente ou código de autorização já consumido nesta aba.',
            );
          }
        }

        if (hadCallbackCode || redirectError) {
          stripOAuthCallbackParams();
        }

        if (callbackError) {
          recordGoogleAuthAction('Erro no retorno do callback OAuth', callbackError);
        } else if (mappedUser && hadCallbackCode) {
          recordGoogleAuthAction('Sessão Google autenticada via callback PKCE', null);
        }

        return {
          user: mappedUser,
          callbackError,
          hadCallbackCode,
        };
      } catch (err) {
        if (hadCallbackCode) stripOAuthCallbackParams();
        const translated = translateOAuthCallbackError(err instanceof Error ? err.message : undefined);
        recordGoogleAuthAction('Falha ao inicializar sessão OAuth', translated);
        return {
          user: null,
          callbackError: translated,
          hadCallbackCode,
        };
      }
    })();
  }
  return authInitSingletonPromise;
}

export function resetAuthInitForTests(): void {
  authInitSingletonPromise = null;
}

/**
 * Valida que existe uma sessão Supabase ativa e que o usuário autenticado corresponde ao `expectedUserId`
 * antes de executar qualquer leitura ou gravação remota.
 */
export async function verifyAuthenticatedSessionUser(
  expectedUserId: string,
): Promise<{ valid: boolean; reason?: string }> {
  if (!supabase) {
    return { valid: false, reason: 'Supabase não configurado nesta compilação.' };
  }
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr || !sessionData.session?.access_token) {
    return { valid: false, reason: 'Sessão Google expirada ou desconectada. Faça login novamente.' };
  }
  if (sessionData.session.user.id !== expectedUserId) {
    return { valid: false, reason: 'A conta autenticada foi alterada durante a sincronização.' };
  }
  // Valida também o token junto ao Auth se possível (garante que o JWT não foi revogado)
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return {
      valid: false,
      reason: userErr?.message || 'Não foi possível validar sua sessão Google na nuvem.',
    };
  }
  if (userData.user.id !== expectedUserId) {
    return { valid: false, reason: 'A sessão ativa pertence a outra conta Google.' };
  }
  return { valid: true };
}

/**
 * Traduz erros de callback OAuth na URL (ex.: cancelamento pelo usuário) para mensagem amigável em pt-BR
 * e limpa os parâmetros sensíveis da barra de endereço sem recarregar a página.
 */
export function consumeOAuthRedirectError(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  const errorCode = searchParams.get('error') || hashParams.get('error');
  const errorDesc = searchParams.get('error_description') || hashParams.get('error_description') || '';
  if (!errorCode) return null;

  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('error');
    cleanUrl.searchParams.delete('error_code');
    cleanUrl.searchParams.delete('error_description');
    cleanUrl.searchParams.delete('code');
    if (cleanUrl.hash.includes('error=')) {
      cleanUrl.hash = '';
    }
    window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  } catch {
    // Ignore history replace errors in restricted sandboxes
  }

  if (errorCode === 'access_denied' || errorDesc.toLowerCase().includes('cancel')) {
    return 'Login com Google cancelado. Você pode continuar no modo offline ou tentar novamente quando quiser.';
  }
  return errorDesc
    ? `Não foi possível concluir o login com Google: ${errorDesc}`
    : 'Não foi possível concluir a autenticação com Google. Tente novamente.';
}

/**
 * RF01: Inicia fluxo real de autenticação Google via Supabase Auth (PKCE).
 * Solicita exclusivamente escopos básicos de identidade (openid email profile) — jamais Gmail ou Drive.
 */
export async function signInWithGoogle(options?: { switchAccount?: boolean }): Promise<void> {
  const actionLabel = options?.switchAccount ? 'Trocar conta Google' : 'Entrar com Google';
  recordGoogleAuthAction(`${actionLabel}: validando cliente Supabase…`, null);

  if (!supabase) {
    const msg =
      supabaseConfigError ||
      'A sincronização em nuvem ainda não está ativada nesta compilação. Você pode continuar usando todos os recursos no modo local offline.';
    recordGoogleAuthAction(`${actionLabel}: bloqueado (Supabase não inicializado)`, msg);
    throw new Error(msg);
  }
  if (isEmbeddedInIframe()) {
    const msg =
      'O Google bloqueia autenticação dentro de painéis incorporados (X-Frame-Options: DENY). Use o botão "Abrir em nova aba para entrar com Google" para autenticar preservando o código PKCE.';
    recordGoogleAuthAction(`${actionLabel}: bloqueado em iframe (use aba externa)`, msg);
    throw new Error(msg);
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;

  recordGoogleAuthAction(`${actionLabel}: iniciando OAuth PKCE S256 no Supabase…`, null);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      scopes: 'openid email profile',
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    const msg = error.message || 'Falha ao iniciar autenticação com Google.';
    recordGoogleAuthAction(`${actionLabel}: erro retornado pelo Supabase`, msg);
    throw new Error(msg);
  }
  if (data?.url) {
    recordGoogleAuthAction(`${actionLabel}: redirecionando para Google OAuth (PKCE S256)…`, null);
  }
}

export async function signOutAccount(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message || 'Erro ao encerrar sessão.');
}

export interface GuestMigrationSummary {
  hasLocalGuestData: boolean;
  localItemsCount: number;
  hasRemoteData: boolean;
  remoteItemsCount: number;
  alreadyMigrated?: boolean;
  guestFingerprint?: string;
}

const GUEST_MIGRATION_COMPLETED_PREFIX = 'guest-migration-completed:';

interface GuestMigrationMarkerRecord {
  strategy: 'merge' | 'keep_remote_only';
  fingerprint: string;
  completedAt: string;
  migratedCount: number;
  skippedDuplicates: number;
}

async function computeGuestScopeFingerprint(): Promise<{
  fingerprint: string;
  counts: {
    guestRecs: number;
    guestPlans: number;
    guestSubjects: number;
    guestBooks: BookRecord[];
    guestLinks: number;
    guestLessons: number;
    guestAssignments: number;
    guestNotes: number;
    guestJournal: number;
    guestSessions: number;
    guestFlashcards: number;
    guestFavorites: number;
  };
}> {
  const [
    guestRecsArr,
    guestPlansArr,
    guestSubjectsArr,
    guestBooksArr,
    guestLinksArr,
    guestLessonsArr,
    guestAssignmentsArr,
    guestNotesArr,
    guestJournalArr,
    guestSessionsArr,
    guestFlashcardsArr,
    guestFavoritesArr,
  ] = await Promise.all([
    db.records.where('scope').equals('guest').toArray(),
    db.academicPlans
      .where('scope')
      .equals('guest')
      .filter((p) => p.id !== OFFICIAL_PLAN_2027_ID && !p.deletedAt)
      .toArray(),
    db.subjects
      .where('scope')
      .equals('guest')
      .filter((s) => s.origin === 'custom' && !s.deletedAt)
      .toArray(),
    db.customBooks.where('scope').equals('guest').filter((b) => !b.deletedAt).toArray(),
    db.subjectBooks.where('scope').equals('guest').filter((sb) => !sb.deletedAt).toArray(),
    db.customLessons.where('scope').equals('guest').filter((l) => !l.deletedAt).toArray(),
    db.customAssignments.where('scope').equals('guest').filter((a) => !a.deletedAt).toArray(),
    db.notes.where('scope').equals('guest').toArray(),
    db.journal.where('scope').equals('guest').toArray(),
    db.studySessions.where('scope').equals('guest').toArray(),
    db.flashcards.where('scope').equals('guest').toArray(),
    db.favorites.where('scope').equals('guest').toArray(),
  ]);

  let latestUpdatedAt = '';
  const trackTs = (ts?: string | null) => {
    if (ts && ts > latestUpdatedAt) latestUpdatedAt = ts;
  };
  for (const r of guestRecsArr) trackTs(r.updatedAt);
  for (const p of guestPlansArr) trackTs(p.updatedAt);
  for (const s of guestSubjectsArr) trackTs(s.updatedAt);
  for (const b of guestBooksArr) trackTs(b.updatedAt);
  for (const l of guestLinksArr) trackTs(l.updatedAt);
  for (const l of guestLessonsArr) trackTs(l.updatedAt);
  for (const a of guestAssignmentsArr) trackTs(a.updatedAt);
  for (const n of guestNotesArr) trackTs(n.updatedAt);
  for (const j of guestJournalArr) trackTs(j.updatedAt);
  for (const s of guestSessionsArr) trackTs(s.completedAt);
  for (const f of guestFlashcardsArr) trackTs(f.updatedAt);
  for (const fav of guestFavoritesArr) trackTs(fav.createdAt);

  const fingerprint = [
    guestRecsArr.length,
    guestPlansArr.length,
    guestSubjectsArr.length,
    guestBooksArr.length,
    guestLinksArr.length,
    guestLessonsArr.length,
    guestAssignmentsArr.length,
    guestNotesArr.length,
    guestJournalArr.length,
    guestSessionsArr.length,
    guestFlashcardsArr.length,
    guestFavoritesArr.length,
    latestUpdatedAt,
  ].join('|');

  return {
    fingerprint,
    counts: {
      guestRecs: guestRecsArr.length,
      guestPlans: guestPlansArr.length,
      guestSubjects: guestSubjectsArr.length,
      guestBooks: guestBooksArr,
      guestLinks: guestLinksArr.length,
      guestLessons: guestLessonsArr.length,
      guestAssignments: guestAssignmentsArr.length,
      guestNotes: guestNotesArr.length,
      guestJournal: guestJournalArr.length,
      guestSessions: guestSessionsArr.length,
      guestFlashcards: guestFlashcardsArr.length,
      guestFavorites: guestFavoritesArr.length,
    },
  };
}

async function readGuestMigrationMarker(userId: string): Promise<GuestMigrationMarkerRecord | null> {
  try {
    const raw = await db.meta.get(`${GUEST_MIGRATION_COMPLETED_PREFIX}${userId}`);
    if (!raw?.value) return null;
    const parsed = JSON.parse(raw.value) as Partial<GuestMigrationMarkerRecord>;
    if (typeof parsed.fingerprint === 'string' && typeof parsed.completedAt === 'string') {
      return parsed as GuestMigrationMarkerRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export async function inspectGuestMigrationNeed(userId: string): Promise<GuestMigrationSummary> {
  const [{ fingerprint, counts }, marker, existingUserBooks] = await Promise.all([
    computeGuestScopeFingerprint(),
    readGuestMigrationMarker(userId),
    db.customBooks.where('scope').equals(userId).filter((b) => !b.deletedAt).toArray(),
  ]);

  // Se o mesmo conjunto de dados locais já foi migrado ou dispensado para este usuário, nunca reabrir o prompt em loop!
  if (marker && marker.fingerprint === fingerprint) {
    return {
      hasLocalGuestData: false,
      localItemsCount: 0,
      hasRemoteData: false,
      remoteItemsCount: 0,
      alreadyMigrated: true,
      guestFingerprint: fingerprint,
    };
  }

  // Exclui livros do catálogo seed que já existem com o mesmo conteúdo na conta autenticada (evita falso aviso de 347 duplicatas)
  const existingUserBookIds = new Set(existingUserBooks.map((b) => b.id));
  const existingUserBookKeys = new Set(existingUserBooks.map((b) => normalizeBookDedupeKey(b.title, b.author)));
  const unmigratedGuestBooksCount = counts.guestBooks.filter((gb) => {
    const isSeed = gb.id.startsWith('seed-lib-') || gb.technicalMetadata?.importSource === 'library_import_seed';
    if (!isSeed) return !existingUserBookIds.has(gb.id);
    const alreadyInUser = existingUserBookIds.has(gb.id) || existingUserBookKeys.has(normalizeBookDedupeKey(gb.title, gb.author));
    return !alreadyInUser;
  }).length;

  const localItemsCount =
    counts.guestRecs +
    counts.guestPlans +
    counts.guestSubjects +
    unmigratedGuestBooksCount +
    counts.guestLinks +
    counts.guestLessons +
    counts.guestAssignments +
    counts.guestNotes +
    counts.guestJournal +
    counts.guestSessions +
    counts.guestFlashcards +
    counts.guestFavorites;

  let remoteItemsCount = 0;
  if (supabase && localItemsCount > 0) {
    const [rProg, rPlans, rSubj, rBooks, rLessons] = await Promise.all([
      supabase.from('user_progress').select('entity_id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('academic_plans').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('subjects').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('books').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('custom_lessons').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    ]);
    remoteItemsCount =
      (rProg.count ?? 0) +
      (rPlans.count ?? 0) +
      (rSubj.count ?? 0) +
      (rBooks.count ?? 0) +
      (rLessons.count ?? 0);
  }

  return {
    hasLocalGuestData: localItemsCount > 0,
    localItemsCount,
    hasRemoteData: remoteItemsCount > 0,
    remoteItemsCount,
    alreadyMigrated: false,
    guestFingerprint: fingerprint,
  };
}

/**
 * Migra dados locais do modo offline (`scope = 'guest'`) para a conta autenticada sem perda de dados:
 * - Salva snapshot JSON completo de segurança em `db.meta` antes de copiar qualquer registro.
 * - Preserva intactos os registros do escopo `guest` graças às chaves compostas `[scope+id]`.
 * - Deduplica livros por ID, título/autor normalizados e ISBN para nunca gerar 347 livros duplicados.
 * - Normaliza rigorosamente cada livro antes de salvar e enfileirar no Outbox.
 * - Registra marcador persistente (`guest-migration-completed:${userId}`) para que o aviso não reapareça em loop.
 * - 100% idempotente: clicar novamente em "Mesclar" nunca duplica dados nem perde histórico.
 */
export async function migrateGuestDataToAccount(
  userId: string,
  strategy: 'merge' | 'keep_remote_only',
): Promise<{
  migratedCount: number;
  skippedDuplicates: number;
  backupSaved: boolean;
  alreadyMigrated: boolean;
}> {
  const [{ fingerprint }, existingMarker] = await Promise.all([
    computeGuestScopeFingerprint(),
    readGuestMigrationMarker(userId),
  ]);

  const nowIso = new Date().toISOString();

  if (strategy === 'keep_remote_only') {
    await db.meta.put({
      key: `${GUEST_MIGRATION_COMPLETED_PREFIX}${userId}`,
      value: JSON.stringify({
        strategy: 'keep_remote_only',
        fingerprint,
        completedAt: nowIso,
        migratedCount: 0,
        skippedDuplicates: 0,
      } satisfies GuestMigrationMarkerRecord),
    });
    return { migratedCount: 0, skippedDuplicates: 0, backupSaved: false, alreadyMigrated: false };
  }

  if (existingMarker && existingMarker.strategy === 'merge' && existingMarker.fingerprint === fingerprint) {
    return {
      migratedCount: 0,
      skippedDuplicates: existingMarker.skippedDuplicates,
      backupSaved: true,
      alreadyMigrated: true,
    };
  }

  let backupSaved = false;
  try {
    const guestSnapshot = await exportFullScopeBackup('guest');
    await db.meta.put({
      key: `pre-guest-migration-backup:${userId}`,
      value: JSON.stringify(guestSnapshot),
    });
    backupSaved = true;
  } catch {
    backupSaved = false;
  }

  let migratedCount = 0;
  let skippedDuplicates = 0;
  let migratedSeedBooks = 0;

  const [
    guestPlans,
    guestSubjects,
    guestBooks,
    existingUserBooks,
    guestLinks,
    guestLessons,
    guestAssignments,
    guestRecords,
    guestNotes,
    guestJournal,
    guestSessions,
    guestFlashcards,
    guestQuizzes,
    guestFavorites,
    guestHighlights,
  ] = await Promise.all([
    db.academicPlans.where('scope').equals('guest').toArray(),
    db.subjects.where('scope').equals('guest').toArray(),
    db.customBooks.where('scope').equals('guest').toArray(),
    db.customBooks.where('scope').equals(userId).toArray(),
    db.subjectBooks.where('scope').equals('guest').toArray(),
    db.customLessons.where('scope').equals('guest').toArray(),
    db.customAssignments.where('scope').equals('guest').toArray(),
    db.records.where('scope').equals('guest').toArray(),
    db.notes.where('scope').equals('guest').toArray(),
    db.journal.where('scope').equals('guest').toArray(),
    db.studySessions.where('scope').equals('guest').toArray(),
    db.flashcards.where('scope').equals('guest').toArray(),
    db.quizAttempts.where('scope').equals('guest').toArray(),
    db.favorites.where('scope').equals('guest').toArray(),
    db.highlights.where('scope').equals('guest').toArray(),
  ]);

  const existingBookByTitleKey = new Map<string, BookRecord>();
  const existingBookByIsbn = new Map<string, BookRecord>();
  for (const existingBook of existingUserBooks) {
    if (!existingBook.deletedAt) {
      existingBookByTitleKey.set(normalizeBookDedupeKey(existingBook.title, existingBook.author), existingBook);
      const isbnKey = normalizeIsbnKey(existingBook.isbn);
      if (isbnKey) existingBookByIsbn.set(isbnKey, existingBook);
    }
  }
  const remappedBookIds = new Map<string, string>();

  for (const plan of guestPlans) {
    if (plan.deletedAt) continue;
    const existing = await db.academicPlans.get(scopedKey(userId, plan.id));
    if (!existing || Date.parse(plan.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: AcademicPlanRecord = {
        ...plan,
        scope: userId,
        version: Math.max(plan.version ?? 1, (existing?.version ?? 0) + 1),
      };
      await db.academicPlans.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'academic_plan',
        entityId: cloned.id,
        academicPlanId: cloned.id,
        payload: cloned as unknown as Record<string, unknown>,
        version: cloned.version,
      });
      migratedCount++;
    }
  }

  for (const subj of guestSubjects) {
    if (subj.deletedAt) continue;
    const existing = await db.subjects.get(scopedKey(userId, subj.id));
    if (!existing || Date.parse(subj.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: SubjectRecord = {
        ...subj,
        scope: userId,
        version: Math.max(subj.version ?? 1, (existing?.version ?? 0) + 1),
      };
      await db.subjects.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'subject',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId,
        payload: cloned as unknown as Record<string, unknown>,
        version: cloned.version,
      });
      migratedCount++;
    }
  }

  for (const book of guestBooks) {
    if (book.deletedAt) continue;
    const titleKey = normalizeBookDedupeKey(book.title, book.author);
    const isbnKey = normalizeIsbnKey(book.isbn);
    const duplicate =
      existingBookByTitleKey.get(titleKey) ??
      (isbnKey ? existingBookByIsbn.get(isbnKey) : undefined);

    if (duplicate && duplicate.id !== book.id) {
      remappedBookIds.set(book.id, duplicate.id);
      skippedDuplicates++;
      continue;
    }

    const existing = await db.customBooks.get(scopedKey(userId, book.id));
    if (existing && !existing.deletedAt && Date.parse(existing.updatedAt) >= Date.parse(book.updatedAt)) {
      skippedDuplicates++;
      continue;
    }

    const cloned = normalizeBookRecordForSync(
      {
        ...book,
        scope: userId,
        version: Math.max(book.version ?? 1, (existing?.version ?? 0) + 1),
      },
      nowIso,
    );
    await db.customBooks.put(cloned);
    existingBookByTitleKey.set(titleKey, cloned);
    if (isbnKey) existingBookByIsbn.set(isbnKey, cloned);
    const isSeed = book.id.startsWith('seed-lib-') || book.technicalMetadata?.importSource === 'library_import_seed';
    if (isSeed) migratedSeedBooks++;
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'book',
      entityId: cloned.id,
      payload: {
        ...(cloned as unknown as Record<string, unknown>),
        ...(isSeed ? { source: 'library_import_seed' } : {}),
      },
      version: cloned.version,
    });
    migratedCount++;
  }

  for (const link of guestLinks) {
    if (link.deletedAt) continue;
    const targetBookId = remappedBookIds.get(link.bookId) ?? link.bookId;
    const existing = await db.subjectBooks.get(scopedKey(userId, link.id));
    if (!existing || Date.parse(link.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: SubjectBookCrossRef = {
        ...link,
        scope: userId,
        bookId: targetBookId,
        version: Math.max(link.version ?? 1, (existing?.version ?? 0) + 1),
      };
      await db.subjectBooks.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'subject_book',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId,
        payload: cloned as unknown as Record<string, unknown>,
        version: cloned.version,
      });
      migratedCount++;
    }
  }

  for (const lesson of guestLessons) {
    if (lesson.deletedAt) continue;
    const existing = await db.customLessons.get(scopedKey(userId, lesson.id));
    if (!existing || Date.parse(lesson.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: CustomLessonRecord = {
        ...lesson,
        scope: userId,
        linkedBookIds: (lesson.linkedBookIds ?? []).map((bid) => remappedBookIds.get(bid) ?? bid),
        version: Math.max(lesson.version ?? 1, (existing?.version ?? 0) + 1),
      };
      await db.customLessons.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'custom_lesson',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId,
        payload: cloned as unknown as Record<string, unknown>,
        version: cloned.version,
      });
      migratedCount++;
    }
  }

  for (const assignment of guestAssignments) {
    if (assignment.deletedAt) continue;
    const existing = await db.customAssignments.get(scopedKey(userId, assignment.id));
    if (!existing || Date.parse(assignment.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: CustomAssignmentRecord = {
        ...assignment,
        scope: userId,
        version: Math.max(assignment.version ?? 1, (existing?.version ?? 0) + 1),
      };
      await db.customAssignments.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'custom_assignment',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId,
        payload: cloned as unknown as Record<string, unknown>,
        version: cloned.version,
      });
      migratedCount++;
    }
  }

  for (const rec of guestRecords) {
    const planId = rec.academicPlanId || OFFICIAL_PLAN_2027_ID;
    const newKey = recordKey(rec.entityType, rec.entityId, userId, planId);
    const existing = await db.records.get(newKey);
    if (!existing || Date.parse(rec.updatedAt) > Date.parse(existing.updatedAt)) {
      const migrated: ProgressRecord = {
        ...rec,
        key: newKey,
        scope: userId,
        academicPlanId: planId,
        version: Math.max(rec.version ?? 1, (existing?.version ?? 0) + 1),
        syncedAt: null,
      };
      await db.records.put(migrated);
      const syncType: SyncEntityType =
        rec.entityType === 'lesson'
          ? 'lesson_progress'
          : rec.entityType === 'devotional'
            ? 'devotional_progress'
            : rec.entityType === 'assignment'
              ? 'assignment_progress'
              : 'book_progress';
      await enqueueSyncOutbox({
        scope: userId,
        entityType: syncType,
        entityId: planId === OFFICIAL_PLAN_2027_ID ? rec.entityId : `${planId}:${rec.entityId}`,
        academicPlanId: planId,
        payload: {
          entityType: rec.entityType,
          entityId: rec.entityId,
          academicPlanId: planId,
          ...rec.payload,
        },
        version: migrated.version,
      });
      migratedCount++;
    }
  }

  for (const note of guestNotes) {
    const existing = await db.notes.get(scopedKey(userId, note.id));
    if (!existing || Date.parse(note.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: TheologicalNote = { ...note, scope: userId };
      await db.notes.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'note',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
        payload: cloned as unknown as Record<string, unknown>,
        isPrivateContent: true,
      });
      migratedCount++;
    }
  }
  for (const j of guestJournal) {
    const existing = await db.journal.get(scopedKey(userId, j.id));
    if (!existing || Date.parse(j.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: DevotionalJournalEntry = { ...j, scope: userId };
      await db.journal.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'devotional_journal',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
        payload: cloned as unknown as Record<string, unknown>,
        isPrivateContent: true,
      });
      migratedCount++;
    }
  }
  for (const s of guestSessions) {
    const existing = await db.studySessions.get(scopedKey(userId, s.id));
    if (!existing) {
      const cloned: StudySessionRecord = { ...s, scope: userId };
      await db.studySessions.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'study_session',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
        payload: cloned as unknown as Record<string, unknown>,
      });
      migratedCount++;
    }
  }
  for (const f of guestFlashcards) {
    const existing = await db.flashcards.get(scopedKey(userId, f.id));
    if (!existing || Date.parse(f.updatedAt) > Date.parse(existing.updatedAt)) {
      const cloned: FlashcardRecord = { ...f, scope: userId };
      await db.flashcards.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'flashcard',
        entityId: cloned.id,
        academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
        payload: cloned as unknown as Record<string, unknown>,
      });
      migratedCount++;
    }
  }
  for (const q of guestQuizzes) {
    await db.quizAttempts.put({ ...q, scope: userId });
  }
  for (const fav of guestFavorites) {
    const cloned: FavoriteItem = { ...fav, key: favoriteKey(fav.kind, fav.targetId, userId), scope: userId };
    await db.favorites.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'favorite',
      entityId: `${fav.kind}:${fav.targetId}`,
      payload: cloned as unknown as Record<string, unknown>,
    });
    migratedCount++;
  }
  for (const hl of guestHighlights) {
    await db.highlights.put({ ...hl, scope: userId });
  }

  // Se o catálogo seed de livros foi migrado do guest, marca o seed da conta como concluído para evitar reimportação duplicada
  if (migratedSeedBooks >= 300) {
    await db.meta.put({
      key: `library-kindle-import-v2:${userId}`,
      value: JSON.stringify({ added: migratedSeedBooks, merged: skippedDuplicates, source: 'guest_migration', at: nowIso }),
    });
  }

  // Persiste conclusão da migração para que o aviso nunca reapareça em loop após mesclar com sucesso
  await db.meta.put({
    key: `${GUEST_MIGRATION_COMPLETED_PREFIX}${userId}`,
    value: JSON.stringify({
      strategy: 'merge',
      fingerprint,
      completedAt: nowIso,
      migratedCount,
      skippedDuplicates,
    } satisfies GuestMigrationMarkerRecord),
  });

  return { migratedCount, skippedDuplicates, backupSaved, alreadyMigrated: false };
}

type RemoteProgress = {
  entity_type: string;
  entity_id: string;
  academic_plan_id?: string | null;
  payload: Record<string, unknown>;
  version?: number;
  deleted_at?: string | null;
  updated_at: string;
};

type RemoteUserProfile = {
  user_id: string;
  display_name?: string | null;
  google_email?: string | null;
  google_name?: string | null;
  avatar_url?: string | null;
  active_plan_id?: string | null;
  auto_sync?: boolean | null;
  allow_private_notes_sync?: boolean | null;
  allow_journal_sync?: boolean | null;
  version?: number | null;
  updated_at?: string | null;
};

// ============================================================================
// PostgreSQL CHECK-constraint & FK dependency helpers (exported for unit tests)
// ============================================================================

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function outboxDependencyRank(entityType: SyncEntityType): number {
  switch (entityType) {
    case 'preferences':
      return 0;
    case 'academic_plan':
      return 1;
    case 'subject':
      return 2;
    case 'book':
      return 3;
    case 'subject_book':
      return 4;
    case 'custom_lesson':
      return 5;
    case 'custom_assignment':
      return 6;
    default:
      return 7;
  }
}

export function sanitizeIsoDateOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 10);
  return ISO_DATE_RE.test(trimmed) ? trimmed : null;
}

export function sanitizeRequiredIsoDate(value: unknown, fallback: string): string {
  return sanitizeIsoDateOrNull(value) ?? fallback;
}

export function sanitizePositiveIntOrNull(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : null;
}

export function sanitizeNonNegativeIntOrNull(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= 0 ? rounded : null;
}

export function sanitizePublicationYearOrNull(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= 1400 && rounded <= 2100 ? rounded : null;
}

export function sanitizePlanYear(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 2027;
  const rounded = Math.round(value);
  return Math.min(2150, Math.max(2000, rounded));
}

export function sanitizeDurationMinutes(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 90;
  return Math.min(600, Math.max(5, Math.round(value)));
}

export function sanitizePercent(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function sanitizeBookFormat(value: unknown, formats?: BookLibraryFormat[]): BookFormat {
  if (value === 'Digital' || value === 'Kindle' || value === 'Físico') return value;
  if (Array.isArray(formats) && formats.length > 0) {
    if (formats.includes('kindle') && !formats.includes('physical')) return 'Kindle';
    if (formats.includes('kindle') && formats.includes('physical')) return 'Kindle';
    if (formats.includes('physical')) return 'Físico';
  }
  return 'Físico';
}

export function mapRemoteBookFormatToLibraryFormats(
  bookFormat: unknown,
  existingFormats?: BookLibraryFormat[],
): BookLibraryFormat[] | undefined {
  if (Array.isArray(existingFormats) && existingFormats.length > 0) {
    return existingFormats;
  }
  if (bookFormat === 'Kindle' || bookFormat === 'Digital') return ['kindle'];
  if (bookFormat === 'Físico') return ['physical'];
  return undefined;
}

export function sanitizeReadingStatus(value: unknown): BookReadingStatus {
  if (
    value === 'Não iniciado' ||
    value === 'Em andamento' ||
    value === 'Concluído' ||
    value === 'Pausado' ||
    value === 'Lista de desejos'
  ) {
    return value;
  }
  if (value === 'Lendo') return 'Em andamento';
  return 'Não iniciado';
}

export function sanitizeLessonType(value: unknown): CustomLessonRecord['lessonType'] {
  if (value === 'Aula' || value === 'Revisão' || value === 'Seminário' || value === 'Prática') {
    return value;
  }
  return 'Aula';
}

export function sanitizeSubjectBookPriority(value: unknown): SubjectBookPriority {
  if (value === 'alta' || value === 'media' || value === 'baixa') return value;
  return 'media';
}

export function sanitizeSubjectBookReadingType(value: unknown): SubjectBookReadingType {
  if (value === 'obrigatoria' || value === 'complementar') return value;
  return 'obrigatoria';
}

const ALLOWED_PROGRESS_ENTITY_TYPES = new Set([
  'lesson',
  'devotional',
  'assignment',
  'book',
  'study_session',
  'flashcard',
  'note',
  'devotional_journal',
  'favorite',
  'quiz_attempt',
  'preferences',
]);

/**
 * Resolve o registro completo autoritativo do Dexie (escopo + id) antes de enviar ao Supabase,
 * evitando payloads incompletos quando o outbox foi enfileirado apenas com `{ operation }`.
 */
async function hydratePlanForPush(
  scope: string,
  id: string,
  fallback: Record<string, unknown>,
): Promise<AcademicPlanRecord | null> {
  const local = await db.academicPlans.get(scopedKey(scope, id));
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.year === 'number') {
    return fallback as unknown as AcademicPlanRecord;
  }
  return null;
}

async function hydrateSubjectForPush(
  scope: string,
  id: string,
  fallback: Record<string, unknown>,
): Promise<SubjectRecord | null> {
  const local = await db.subjects.get(scopedKey(scope, id));
  if (local) return local;
  if (typeof fallback.name === 'string' && typeof fallback.academicPlanId === 'string') {
    return fallback as unknown as SubjectRecord;
  }
  return null;
}

async function hydrateBookForPush(
  scope: string,
  id: string,
  fallback: Record<string, unknown>,
): Promise<BookRecord | null> {
  const local = await db.customBooks.get(scopedKey(scope, id));
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.author === 'string') {
    return fallback as unknown as BookRecord;
  }
  return null;
}

async function hydrateSubjectBookForPush(
  scope: string,
  id: string,
  fallback: Record<string, unknown>,
): Promise<SubjectBookCrossRef | null> {
  const local = await db.subjectBooks.get(scopedKey(scope, id));
  if (local) return local;
  if (typeof fallback.subjectId === 'string' && typeof fallback.bookId === 'string') {
    return fallback as unknown as SubjectBookCrossRef;
  }
  return null;
}

async function hydrateLessonForPush(
  scope: string,
  id: string,
  fallback: Record<string, unknown>,
): Promise<CustomLessonRecord | null> {
  const local = await db.customLessons.get(scopedKey(scope, id));
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.academicPlanId === 'string') {
    return fallback as unknown as CustomLessonRecord;
  }
  return null;
}

async function hydrateAssignmentForPush(
  scope: string,
  id: string,
  fallback: Record<string, unknown>,
): Promise<CustomAssignmentRecord | null> {
  const local = await db.customAssignments.get(scopedKey(scope, id));
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.academicPlanId === 'string') {
    return fallback as unknown as CustomAssignmentRecord;
  }
  return null;
}

export function buildPlanUpsertRow(p: AcademicPlanRecord, userId: string, versionOverride?: number, deletedAtOverride?: string | null) {
  const year = sanitizePlanYear(p.year);
  return {
    id: p.id,
    user_id: userId,
    year,
    title: p.title?.trim() || `Plano Teológico ${year}`,
    description: p.description ?? '',
    start_date: sanitizeRequiredIsoDate(p.startDate, `${year}-01-01`),
    end_date: sanitizeRequiredIsoDate(p.endDate, `${year}-12-31`),
    weekly_hours_goal: Math.max(0, Number(p.weeklyHoursGoal ?? 7.5) || 0),
    weekly_lessons_goal: Math.max(0, Math.round(Number(p.weeklyLessonsGoal ?? 5) || 0)),
    origin:
      p.origin === 'official_2027' ||
      p.origin === 'empty' ||
      p.origin === 'template_official' ||
      p.origin === 'duplicated'
        ? p.origin
        : 'empty',
    source_plan_id: p.sourcePlanId ?? null,
    status: p.status === 'archived' ? 'archived' : 'active',
    include_official_devotionals: Boolean(p.includeOfficialDevotionals),
    version: Math.max(versionOverride ?? 1, p.version ?? 1),
    deleted_at: deletedAtOverride ?? p.deletedAt ?? null,
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

export function buildSubjectUpsertRow(s: SubjectRecord, userId: string, versionOverride?: number, deletedAtOverride?: string | null) {
  return {
    id: s.id,
    user_id: userId,
    academic_plan_id: s.academicPlanId,
    name: s.name?.trim() || 'Disciplina',
    description: s.description ?? '',
    knowledge_area: s.knowledgeArea ?? '',
    planned_hours:
      typeof s.plannedHours === 'number' && Number.isFinite(s.plannedHours) && s.plannedHours >= 0
        ? s.plannedHours
        : null,
    learning_objectives: s.learningObjectives ?? '',
    color: s.color || '#5275C8',
    icon_key: s.iconKey || 'book',
    sort_order: Math.round(Number(s.sortOrder ?? 0) || 0),
    origin: s.origin === 'official' ? 'official' : 'custom',
    official_discipline_key: s.officialDisciplineKey ?? null,
    status: s.status === 'archived' ? 'archived' : 'active',
    version: Math.max(versionOverride ?? 1, s.version ?? 1),
    deleted_at: deletedAtOverride ?? s.deletedAt ?? null,
    updated_at: s.updatedAt || new Date().toISOString(),
  };
}

export function buildBookUpsertRow(
  b: BookRecord,
  userId: string,
  versionOverride?: number,
  deletedAtOverride?: string | null,
): PostgresBookUpsertRow {
  const normalized = normalizeBookRecordForSync(b);
  return {
    id: normalized.id,
    user_id: userId,
    title: normalized.title,
    author: normalized.author,
    publisher: normalized.publisher,
    edition: normalized.edition,
    publication_year: sanitizePublicationYearOrNull(normalized.publicationYear),
    isbn: normalized.isbn,
    total_pages: sanitizePositiveIntOrNull(normalized.totalPages),
    language: normalized.language || 'Português',
    category: normalized.category,
    book_format: sanitizeBookFormat(normalized.format, normalized.formats),
    description: normalized.description,
    cover_url: normalized.coverUrl,
    reference_url: normalized.referenceUrl,
    notes: normalized.notes,
    chapters: Array.isArray(normalized.chapters) ? normalized.chapters : [],
    reading_status: sanitizeReadingStatus(normalized.readingStatus),
    pages_read: sanitizeNonNegativeIntOrNull(normalized.pagesRead),
    chapters_completed: Math.max(0, Math.round(Number(normalized.chaptersCompleted ?? 0) || 0)),
    started_at: sanitizeIsoTimestampOrNull(normalized.startedAt),
    completed_at: sanitizeIsoTimestampOrNull(normalized.completedAt),
    reading_history: Array.isArray(normalized.readingHistory) ? normalized.readingHistory : [],
    favorite: Boolean(normalized.favorite),
    archived: Boolean(normalized.archived),
    origin: normalized.origin === 'official_override' ? 'official_override' : 'custom',
    official_book_id: normalized.officialBookId ?? null,
    version: Math.max(versionOverride ?? 1, normalized.version ?? 1),
    deleted_at: sanitizeIsoTimestampOrNull(deletedAtOverride ?? normalized.deletedAt),
    updated_at: sanitizeRequiredIsoTimestamp(normalized.updatedAt),
  };
}

/**
 * Sincroniza bidirecionalmente a tabela `public.user_profiles` (8ª tabela do schema RLS).
 * Nunca expõe segredos e respeita isolamento por `user_id = auth.uid()`.
 */
export async function syncUserProfile(
  user: AuthenticatedGoogleUser,
  prefs?: Partial<UserWebPreferences>,
): Promise<SyncProfilePatch | null> {
  if (!supabase) return null;
  const nowIso = new Date().toISOString();

  const { data: remoteRow, error: readErr } = await supabase
    .from('user_profiles')
    .select(
      'user_id,display_name,google_email,google_name,avatar_url,active_plan_id,auto_sync,allow_private_notes_sync,allow_journal_sync,version,updated_at',
    )
    .eq('user_id', user.id)
    .maybeSingle<RemoteUserProfile>();
  if (readErr) throw readErr;

  const localUpdatedMs = prefs?.updatedAt ? Date.parse(prefs.updatedAt) : 0;
  const remoteUpdatedMs = remoteRow?.updated_at ? Date.parse(remoteRow.updated_at) : 0;

  if (remoteRow && remoteUpdatedMs > localUpdatedMs && localUpdatedMs > 0) {
    // Atualiza apenas identidade Google se mudou e retorna preferências remotas mais recentes
    if (
      remoteRow.google_email !== user.email ||
      remoteRow.google_name !== user.fullName ||
      remoteRow.avatar_url !== (user.avatarUrl ?? '')
    ) {
      await supabase.from('user_profiles').upsert(
        {
          user_id: user.id,
          display_name: remoteRow.display_name || user.fullName,
          google_email: user.email,
          google_name: user.fullName,
          avatar_url: user.avatarUrl ?? '',
          active_plan_id: remoteRow.active_plan_id || OFFICIAL_PLAN_2027_ID,
          auto_sync: remoteRow.auto_sync ?? true,
          allow_private_notes_sync: remoteRow.allow_private_notes_sync ?? false,
          allow_journal_sync: remoteRow.allow_journal_sync ?? false,
          version: (remoteRow.version ?? 1) + 1,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' },
      );
    }

    return {
      displayName: remoteRow.display_name || undefined,
      activePlanId: remoteRow.active_plan_id || undefined,
      autoSync: typeof remoteRow.auto_sync === 'boolean' ? remoteRow.auto_sync : undefined,
      allowPrivateNotesSync:
        typeof remoteRow.allow_private_notes_sync === 'boolean' ? remoteRow.allow_private_notes_sync : undefined,
      allowJournalSync:
        typeof remoteRow.allow_journal_sync === 'boolean' ? remoteRow.allow_journal_sync : undefined,
    };
  }

  const nextVersion = Math.max(1, (remoteRow?.version ?? 0) + 1);
  const { error: writeErr } = await supabase.from('user_profiles').upsert(
    {
      user_id: user.id,
      display_name: (prefs?.displayName && prefs.displayName.trim()) || user.fullName,
      google_email: user.email,
      google_name: user.fullName,
      avatar_url: user.avatarUrl ?? '',
      active_plan_id: prefs?.activePlanId || remoteRow?.active_plan_id || OFFICIAL_PLAN_2027_ID,
      auto_sync: prefs?.autoSync ?? remoteRow?.auto_sync ?? true,
      allow_private_notes_sync: prefs?.allowPrivateNotesSync ?? remoteRow?.allow_private_notes_sync ?? false,
      allow_journal_sync: prefs?.allowJournalSync ?? remoteRow?.allow_journal_sync ?? false,
      version: nextVersion,
      updated_at: prefs?.updatedAt || nowIso,
    },
    { onConflict: 'user_id' },
  );
  if (writeErr) throw writeErr;

  if (remoteRow && !prefs?.displayName && remoteRow.display_name) {
    return {
      displayName: remoteRow.display_name,
      activePlanId: remoteRow.active_plan_id || undefined,
      autoSync: typeof remoteRow.auto_sync === 'boolean' ? remoteRow.auto_sync : undefined,
      allowPrivateNotesSync:
        typeof remoteRow.allow_private_notes_sync === 'boolean' ? remoteRow.allow_private_notes_sync : undefined,
      allowJournalSync:
        typeof remoteRow.allow_journal_sync === 'boolean' ? remoteRow.allow_journal_sync : undefined,
    };
  }

  return null;
}

const SYNC_PULL_PAGE_SIZE = 500;

async function fetchAllPaginatedRows<T extends Record<string, unknown>>(
  tableName: string,
  selectColumns: string,
  userId: string,
  cursorIso: string | null,
  isCancelled?: () => boolean,
): Promise<T[]> {
  if (!supabase) return [];
  const collected: T[] = [];
  let offset = 0;

  while (true) {
    if (isCancelled?.()) break;
    let query = supabase
      .from(tableName)
      .select(selectColumns)
      .eq('user_id', userId)
      .order('updated_at', { ascending: true })
      .range(offset, offset + SYNC_PULL_PAGE_SIZE - 1);

    if (cursorIso) {
      query = query.gt('updated_at', cursorIso);
    }

    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as unknown as T[];
    collected.push(...rows);
    if (rows.length < SYNC_PULL_PAGE_SIZE) break;
    offset += SYNC_PULL_PAGE_SIZE;
  }

  return collected;
}

/**
 * RF02 / Plano Teológico 4.5: Sincronização completa bidirecional com Outbox (retry + backoff + tombstones + RLS),
 * paginação de leitura (`SYNC_PULL_PAGE_SIZE = 500`), cursor incremental, guard otimista de Outbox,
 * auto-garantia de registros pai sem sobrescrita (`ignoreDuplicates: true`) e relatório honesto (`SyncExecutionResult`).
 *
 * Cobre integralmente as 8 tabelas PostgreSQL:
 *   1. user_profiles
 *   2. academic_plans
 *   3. subjects
 *   4. books
 *   5. subject_books
 *   6. custom_lessons
 *   7. custom_assignments
 *   8. user_progress
 */
export async function syncProgress(
  userId: string,
  privacy?: Partial<
    Pick<
      UserWebPreferences,
      'displayName' | 'activePlanId' | 'autoSync' | 'allowPrivateNotesSync' | 'allowJournalSync' | 'updatedAt'
    >
  >,
  authUser?: AuthenticatedGoogleUser | null,
  options?: {
    resetBackoff?: boolean;
    isManual?: boolean;
    fullPull?: boolean;
    isCancelled?: () => boolean;
    onProgress?: (event: SyncBatchProgressEvent) => void;
  },
): Promise<SyncExecutionResult> {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ||
        'Sincronização indisponível nesta compilação. Seus estudos continuam salvos localmente.',
    );
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Dispositivo sem conexão com a internet. Suas alterações seguem protegidas localmente.');
  }

  const isCancelled = options?.isCancelled ?? (() => false);
  const onProgress = options?.onProgress;

  // Valida sessão autenticada antes de qualquer leitura/escrita remota
  const sessionCheck = await verifyAuthenticatedSessionUser(userId);
  if (!sessionCheck.valid) {
    throw new Error(sessionCheck.reason || 'Sessão Google inválida ou expirada.');
  }

  // Reclassifica em memória/IndexedDB erros históricos (ex.: "Could not find the column in the schema cache" sem PGRST204)
  // preservando integralmente id, scope, payload, version e updatedAt.
  const reclassifiedCount = await reclassifyLegacyOutboxErrors(userId);

  let recoveredCount = 0;
  let schemaProbe: BooksSchemaProbeResult | null = null;
  let pushed = 0;
  let pulled = 0;
  let conflictsResolved = 0;
  let dependencyFailures = 0;
  const errors: SyncItemError[] = [];
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Inspeciona Outbox antes da reativação para validar `public.books.book_format` quando há erros permanentes/schema ou retry explícito
  const preOutboxItems = (await db.syncOutbox.where('scope').equals(userId).toArray()).filter(
    (item) => !item.syncedAt,
  );
  const unsyncedBookItems = preOutboxItems.filter((item) => item.entityType === 'book');
  const hasBookPermanentOrSchemaErrors = unsyncedBookItems.some((item) => {
    if (item.lastErrorPermanent) return true;
    if (!item.lastError) return false;
    const resolved = resolveHistoricalOutboxErrorMetadata(item);
    return resolved.isPermanent || resolved.category === 'missing_column';
  });

  const shouldValidateBooksSchema =
    unsyncedBookItems.length > 0 &&
    (Boolean(options?.resetBackoff) || (Boolean(options?.isManual) && hasBookPermanentOrSchemaErrors));

  if (shouldValidateBooksSchema && !isCancelled()) {
    onProgress?.({
      phase: 'push',
      entityType: 'book',
      processed: 0,
      total: unsyncedBookItems.length,
      pushed: 0,
      failed: 0,
      batchIndex: 0,
      totalBatches: Math.ceil(unsyncedBookItems.length / SYNC_BATCH_SIZE),
      message: 'Validando disponibilidade da coluna public.books.book_format no Supabase…',
    });

    schemaProbe = await verifyBooksSchemaBookFormatAvailable(userId);

    if (schemaProbe.available) {
      // Schema confirmado pela API autenticada → reativa explicitamente os registros existentes da Outbox
      // sem recriar, duplicar ou alterar id, scope, payload, version ou updatedAt.
      const recovery = await reactivateOutboxForRecovery(userId, { includePermanent: true });
      recoveredCount = recovery.recoveredCount;
    } else {
      // Schema ainda indisponível (ou falha de sessão/rede): mantém livros protegidos na Outbox sem loop.
      errors.push({
        phase: 'push',
        table: 'books',
        entityType: 'book',
        entityId: 'schema:books.book_format',
        category: schemaProbe.reason === 'ok' ? 'unknown' : schemaProbe.reason,
        code: schemaProbe.code ?? undefined,
        httpStatus: schemaProbe.httpStatus,
        isPermanent: schemaProbe.reason === 'missing_column' || schemaProbe.reason === 'rls_permission',
        message: schemaProbe.message,
      });

      // Se o usuário pediu retry manual, ainda permite reativar itens NÃO-livro que não dependam do schema de books
      if (options?.resetBackoff && schemaProbe.reason === 'missing_column') {
        const nonBookTypes: SyncEntityType[] = [
          'preferences',
          'academic_plan',
          'subject',
          'custom_lesson',
          'custom_assignment',
          'lesson_progress',
          'devotional_progress',
          'assignment_progress',
          'book_progress',
          'study_session',
          'flashcard',
          'note',
          'devotional_journal',
          'favorite',
        ];
        const nonBookRecovery = await reactivateOutboxForRecovery(userId, {
          onlyEntityTypes: nonBookTypes,
          includePermanent: true,
        });
        recoveredCount = nonBookRecovery.recoveredCount;
      }
    }
  } else if (options?.resetBackoff) {
    const recovery = await reactivateOutboxForRecovery(userId, { includePermanent: true });
    recoveredCount = recovery.recoveredCount;
  }

  // 0. Sync `public.user_profiles` (8ª tabela)
  let profilePatch: SyncProfilePatch | null = null;
  if (authUser && authUser.id === userId && !isCancelled()) {
    try {
      profilePatch = await syncUserProfile(authUser, privacy);
      pushed++;
      if (profilePatch) pulled++;
    } catch (err) {
      const classified = classifySyncErrorCategory(err);
      errors.push({
        phase: 'profile',
        table: 'user_profiles',
        entityType: 'user_profiles',
        entityId: userId,
        category: classified.category,
        code: classified.code,
        httpStatus: classified.httpStatus,
        isPermanent: classified.isPermanent,
        message: classified.message,
      });
    }
  }

  // Track parent rows ensured remotely during this sync cycle to prevent FK/RLS violations
  // Usa `ignoreDuplicates: true` (ON CONFLICT DO NOTHING) para JAMAIS sobrescrever um registro pai mais novo na nuvem!
  const ensuredPlanIds = new Set<string>();
  const ensuredSubjectIds = new Set<string>();
  const ensuredBookIds = new Set<string>();

  const ensureParentPlanExists = async (planId: string): Promise<void> => {
    if (!planId || ensuredPlanIds.has(planId)) return;
    let plan = await db.academicPlans.get(scopedKey(userId, planId));
    if (!plan && planId === OFFICIAL_PLAN_2027_ID) {
      plan = createOfficial2027Plan(userId);
    }
    if (!plan) return;
    const { error } = await supabase
      .from('academic_plans')
      .upsert(buildPlanUpsertRow(plan, userId), { onConflict: 'user_id,id', ignoreDuplicates: true });
    if (error) throw error;
    ensuredPlanIds.add(planId);
  };

  const ensureParentSubjectExists = async (subjectId: string, fallbackPlanId?: string): Promise<void> => {
    if (!subjectId || ensuredSubjectIds.has(subjectId)) return;
    const subject = await db.subjects.get(scopedKey(userId, subjectId));
    if (!subject) {
      if (fallbackPlanId) await ensureParentPlanExists(fallbackPlanId);
      return;
    }
    await ensureParentPlanExists(subject.academicPlanId);
    const { error } = await supabase
      .from('subjects')
      .upsert(buildSubjectUpsertRow(subject, userId), { onConflict: 'user_id,id', ignoreDuplicates: true });
    if (error) throw error;
    ensuredSubjectIds.add(subjectId);
  };

  const ensureParentBookExists = async (bookId: string): Promise<void> => {
    if (!bookId || bookId.startsWith('book-') || ensuredBookIds.has(bookId)) return;
    const book = await db.customBooks.get(scopedKey(userId, bookId));
    if (!book) return;
    const { error } = await supabase
      .from('books')
      .upsert(buildBookUpsertRow(book, userId), { onConflict: 'user_id,id', ignoreDuplicates: true });
    if (error) throw error;
    ensuredBookIds.add(bookId);
  };

  // 1. Push eligible Outbox mutations in topological FK dependency order
  const outboxItems = (await db.syncOutbox.where('scope').equals(userId).toArray())
    .filter((item) => {
      if (item.syncedAt) return false;
      // Se o probe confirmou que `public.books.book_format` ainda está indisponível, evita lotes condenados em `books`
      if (item.entityType === 'book' && schemaProbe && !schemaProbe.available) return false;
      // Erros permanentes (incluindo históricos de schema cache) não giram em loop automático;
      // só são reexecutados após validação de schema e reativação explícita.
      if (item.lastErrorPermanent) return false;
      if (item.lastError && resolveHistoricalOutboxErrorMetadata(item).isPermanent) return false;
      if (item.nextRetryAt && Date.parse(item.nextRetryAt) > nowMs) return false;
      if (item.isPrivateContent) {
        if (item.entityType === 'note' && !privacy?.allowPrivateNotesSync) return false;
        if (item.entityType === 'devotional_journal' && !privacy?.allowJournalSync) return false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        outboxDependencyRank(a.entityType) - outboxDependencyRank(b.entityType) ||
        a.updatedAt.localeCompare(b.updatedAt),
    );

  const preBookItems = outboxItems.filter((item) => outboxDependencyRank(item.entityType) < outboxDependencyRank('book'));
  const bookItems = outboxItems.filter((item) => item.entityType === 'book');
  const postBookItems = outboxItems.filter((item) => outboxDependencyRank(item.entityType) > outboxDependencyRank('book'));

  let pushAborted = false;

  const pushSingleOutboxItem = async (item: SyncOutboxItem): Promise<void> => {
    if (isCancelled() || pushAborted) return;
    const targetTable = resolvePostgresTableForSyncEntity(item.entityType);
    try {
      if (item.entityType === 'academic_plan') {
        const p = await hydratePlanForPush(userId, item.entityId, item.payload);
        if (!p) {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          return;
        }
        const { error } = await supabase
          .from('academic_plans')
          .upsert(buildPlanUpsertRow(p, userId, item.version, item.deletedAt), { onConflict: 'user_id,id' });
        if (error) throw error;
        ensuredPlanIds.add(p.id);
      } else if (item.entityType === 'subject') {
        const s = await hydrateSubjectForPush(userId, item.entityId, item.payload);
        if (!s) {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          return;
        }
        await ensureParentPlanExists(s.academicPlanId);
        const { error } = await supabase
          .from('subjects')
          .upsert(buildSubjectUpsertRow(s, userId, item.version, item.deletedAt), { onConflict: 'user_id,id' });
        if (error) throw error;
        ensuredSubjectIds.add(s.id);
      } else if (item.entityType === 'subject_book') {
        const sb = await hydrateSubjectBookForPush(userId, item.entityId, item.payload);
        if (!sb) {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          return;
        }
        await ensureParentPlanExists(sb.academicPlanId);
        await ensureParentSubjectExists(sb.subjectId, sb.academicPlanId);
        await ensureParentBookExists(sb.bookId);
        const { error } = await supabase.from('subject_books').upsert(
          {
            id: sb.id,
            user_id: userId,
            academic_plan_id: sb.academicPlanId,
            subject_id: sb.subjectId,
            book_id: sb.bookId,
            reading_order: Math.max(1, Math.round(Number(sb.readingOrder ?? 1) || 1)),
            priority: sanitizeSubjectBookPriority(sb.priority),
            reading_type: sanitizeSubjectBookReadingType(sb.readingType),
            prescribed_chapters: sb.prescribedChapters ?? '',
            prescribed_pages: sb.prescribedPages ?? '',
            due_date: sanitizeIsoDateOrNull(sb.dueDate),
            academic_notes: sb.academicNotes ?? '',
            reading_goal: sb.readingGoal ?? '',
            prescribed_completed: Boolean(sb.prescribedCompleted),
            prescribed_progress_percent: sanitizePercent(sb.prescribedProgressPercent),
            version: Math.max(item.version, sb.version ?? 1),
            deleted_at: sanitizeIsoTimestampOrNull(item.deletedAt ?? sb.deletedAt),
            updated_at: sanitizeRequiredIsoTimestamp(sb.updatedAt || item.updatedAt),
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'custom_lesson') {
        const l = await hydrateLessonForPush(userId, item.entityId, item.payload);
        if (!l) {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          return;
        }
        await ensureParentPlanExists(l.academicPlanId);
        await ensureParentSubjectExists(l.subjectId, l.academicPlanId);
        const { error } = await supabase.from('custom_lessons').upsert(
          {
            id: l.id,
            user_id: userId,
            academic_plan_id: l.academicPlanId,
            subject_id: l.subjectId,
            discipline_name: l.disciplineName ?? '',
            title: l.title?.trim() || 'Aula sem título',
            lesson_date: sanitizeIsoDateOrNull(l.date),
            time_slot: l.timeSlot ?? '19:30–21:00',
            duration_minutes: sanitizeDurationMinutes(l.durationMinutes),
            lesson_type: sanitizeLessonType(l.lessonType),
            description: l.description ?? '',
            objectives: l.objectives ?? '',
            scripture_ref: l.scriptureRef ?? '',
            linked_book_ids: Array.isArray(l.linkedBookIds) ? l.linkedBookIds : [],
            prescribed_reading: l.prescribedReading ?? '',
            activities: l.activities ?? '',
            exercises: l.exercises ?? '',
            guiding_question: l.guidingQuestion ?? '',
            archived: Boolean(l.archived),
            origin: l.origin === 'official_copy' ? 'official_copy' : 'custom',
            version: Math.max(item.version, l.version ?? 1),
            deleted_at: sanitizeIsoTimestampOrNull(item.deletedAt ?? l.deletedAt),
            updated_at: sanitizeRequiredIsoTimestamp(l.updatedAt || item.updatedAt),
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'custom_assignment') {
        const a = await hydrateAssignmentForPush(userId, item.entityId, item.payload);
        if (!a) {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          return;
        }
        await ensureParentPlanExists(a.academicPlanId);
        await ensureParentSubjectExists(a.subjectId, a.academicPlanId);
        const { error } = await supabase.from('custom_assignments').upsert(
          {
            id: a.id,
            user_id: userId,
            academic_plan_id: a.academicPlanId,
            subject_id: a.subjectId,
            discipline_name: a.disciplineName ?? '',
            title: a.title?.trim() || 'Avaliação sem título',
            due_date: sanitizeIsoDateOrNull(a.date),
            weight: a.weight ?? '',
            description: a.description ?? '',
            archived: Boolean(a.archived),
            version: Math.max(item.version, a.version ?? 1),
            deleted_at: sanitizeIsoTimestampOrNull(item.deletedAt ?? a.deletedAt),
            updated_at: sanitizeRequiredIsoTimestamp(a.updatedAt || item.updatedAt),
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else {
        const mappedEntityType =
          item.entityType === 'lesson_progress'
            ? 'lesson'
            : item.entityType === 'devotional_progress'
              ? 'devotional'
              : item.entityType === 'assignment_progress'
                ? 'assignment'
                : item.entityType === 'book_progress'
                  ? 'book'
                  : item.entityType;

        if (!ALLOWED_PROGRESS_ENTITY_TYPES.has(mappedEntityType)) {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          return;
        }

        let resolvedPayload = item.payload;
        if (item.entityType === 'study_session') {
          const s = await db.studySessions.get(scopedKey(userId, item.entityId));
          if (s) resolvedPayload = s as unknown as Record<string, unknown>;
        } else if (item.entityType === 'flashcard') {
          const f = await db.flashcards.get(scopedKey(userId, item.entityId));
          if (f) resolvedPayload = f as unknown as Record<string, unknown>;
        } else if (item.entityType === 'note') {
          const n = await db.notes.get(scopedKey(userId, item.entityId));
          if (n) resolvedPayload = n as unknown as Record<string, unknown>;
        } else if (item.entityType === 'devotional_journal') {
          const j = await db.journal.get(scopedKey(userId, item.entityId));
          if (j) resolvedPayload = j as unknown as Record<string, unknown>;
        } else if (item.entityType === 'favorite') {
          const fav = await db.favorites.get(`${userId}:${item.entityId}`);
          if (fav) resolvedPayload = fav as unknown as Record<string, unknown>;
        }

        const { error } = await supabase.from('user_progress').upsert(
          {
            user_id: userId,
            entity_type: mappedEntityType,
            entity_id: item.entityId,
            academic_plan_id: item.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
            payload: resolvedPayload ?? {},
            version: Math.max(1, item.version ?? 1),
            deleted_at: sanitizeIsoTimestampOrNull(item.deletedAt),
            updated_at: sanitizeRequiredIsoTimestamp(item.updatedAt),
          },
          { onConflict: 'user_id,entity_type,entity_id' },
        );
        if (error) throw error;
      }

      // Guard otimista: só marca como sincronizado se nenhuma edição mais recente ocorreu durante o voo HTTP
      await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
      pushed++;
    } catch (err) {
      const classified = classifySyncErrorCategory(err);
      if (classified.category === 'dependency_fk' || classified.category === 'rls_permission') {
        dependencyFailures++;
      }
      const nextRetry = classified.isPermanent
        ? null
        : new Date(nowMs + computeBackoffMs(item.retryCount)).toISOString();
      await recordOutboxItemFailure(item.id, item.version, item.updatedAt, classified.message, nextRetry, {
        code: classified.code ?? null,
        httpStatus: classified.httpStatus ?? null,
        category: classified.category,
        table: targetTable,
        isPermanent: classified.isPermanent,
      });
      errors.push({
        phase: 'push',
        table: targetTable,
        entityType: item.entityType,
        entityId: item.entityId,
        category: classified.category,
        code: classified.code,
        httpStatus: classified.httpStatus,
        isPermanent: classified.isPermanent,
        message: classified.message,
      });
      if (classified.shouldAbortRemaining) {
        pushAborted = true;
      }
    }
  };

  // 1A. Pais (planos e disciplinas) primeiro
  for (const item of preBookItems) {
    if (isCancelled() || pushAborted) break;
    await pushSingleOutboxItem(item);
  }

  // 1B. Biblioteca pessoal em lotes resilientes de 25 registros (com bisseção automática em falha por linha)
  if (bookItems.length > 0 && !isCancelled() && !pushAborted) {
    const readyBookEntries: Array<{ item: SyncOutboxItem; row: PostgresBookUpsertRow }> = [];

    for (const item of bookItems) {
      if (isCancelled()) break;
      const b = await hydrateBookForPush(userId, item.entityId, item.payload);
      if (!b) {
        await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
        continue;
      }
      const row = buildBookUpsertRow(b, userId, item.version, item.deletedAt);
      const validationIssues = validateBookUpsertRowForPostgres(row as unknown as Record<string, unknown>);
      if (validationIssues.length > 0) {
        const message = `Validação local rejeitou o livro antes do envio: ${validationIssues.join('; ')}`;
        await recordOutboxItemFailure(item.id, item.version, item.updatedAt, message, null, {
          code: 'LOCAL_VALIDATION',
          httpStatus: null,
          category: 'invalid_constraint',
          table: 'books',
          isPermanent: true,
        });
        errors.push({
          phase: 'push',
          table: 'books',
          entityType: 'book',
          entityId: item.entityId,
          category: 'invalid_constraint',
          code: 'LOCAL_VALIDATION',
          httpStatus: null,
          isPermanent: true,
          message,
        });
        continue;
      }
      readyBookEntries.push({ item, row });
    }

    if (readyBookEntries.length > 0 && !isCancelled()) {
      onProgress?.({
        phase: 'push',
        entityType: 'book',
        processed: 0,
        total: readyBookEntries.length,
        pushed: 0,
        failed: 0,
        batchIndex: 0,
        totalBatches: Math.ceil(readyBookEntries.length / SYNC_BATCH_SIZE),
        message: `Sincronizando sua biblioteca — 0 de ${readyBookEntries.length} registros processados.`,
      });

      const batchOutcome = await executeResilientBatchUpsert({
        entries: readyBookEntries,
        batchSize: SYNC_BATCH_SIZE,
        entityType: 'book',
        entityLabel: 'sua biblioteca',
        upsertRows: async (rows) => {
          const { data, error } = await supabase!
            .from('books')
            .upsert(rows, { onConflict: 'user_id,id' })
            .select('id,user_id,updated_at,version');
          const confirmedIds = Array.isArray(data)
            ? data
                .filter(
                  (r: { id?: unknown; user_id?: unknown }) =>
                    typeof r?.id === 'string' && (!r.user_id || r.user_id === userId),
                )
                .map((r: { id: string }) => r.id)
            : null;
          return { error, confirmedIds };
        },
        onItemSucceeded: async (item) => {
          await commitOutboxItemSynced(item.id, item.version, item.updatedAt, nowIso);
          ensuredBookIds.add(item.entityId);
          pushed++;
        },
        onItemFailed: async (item, classified) => {
          if (classified.category === 'dependency_fk' || classified.category === 'rls_permission') {
            dependencyFailures++;
          }
          const nextRetry = classified.isPermanent
            ? null
            : new Date(nowMs + computeBackoffMs(item.retryCount)).toISOString();
          await recordOutboxItemFailure(item.id, item.version, item.updatedAt, classified.message, nextRetry, {
            code: classified.code ?? null,
            httpStatus: classified.httpStatus ?? null,
            category: classified.category,
            table: 'books',
            isPermanent: classified.isPermanent,
          });
          errors.push({
            phase: 'push',
            table: 'books',
            entityType: 'book',
            entityId: item.entityId,
            category: classified.category,
            code: classified.code,
            httpStatus: classified.httpStatus ?? null,
            isPermanent: classified.isPermanent,
            message: classified.message,
          });
        },
        onProgress,
        isCancelled,
      });

      if (batchOutcome.aborted) {
        pushAborted = true;
      }
    }
  }

  // 1C. Filhos (vínculos disciplina-livro, aulas, avaliações e progresso)
  for (const item of postBookItems) {
    if (isCancelled() || pushAborted) break;
    await pushSingleOutboxItem(item);
  }

  // 2. Pull incremental/paginado das 7 tabelas de dados (nunca trunca após 1000 linhas)
  const existingCursor = options?.fullPull ? null : await getSyncCursor(userId);
  let maxRemoteUpdatedAt = existingCursor ?? '';
  let pullErrorsCount = 0;

  const trackCursor = (iso?: string | null) => {
    if (iso && (!maxRemoteUpdatedAt || iso > maxRemoteUpdatedAt)) {
      maxRemoteUpdatedAt = iso;
    }
  };

  if (!isCancelled()) {
    try {
      const remoteRows = await fetchAllPaginatedRows<RemoteProgress>(
        'user_progress',
        'entity_type,entity_id,academic_plan_id,payload,version,deleted_at,updated_at',
        userId,
        existingCursor,
        isCancelled,
      );
      const local = await allRecords(userId);
      for (const remote of remoteRows) {
        if (isCancelled()) break;
        trackCursor(remote.updated_at);
        const planId = remote.academic_plan_id || OFFICIAL_PLAN_2027_ID;
        const remoteVer = remote.version ?? 1;

        if (
          remote.entity_type === 'lesson' ||
          remote.entity_type === 'devotional' ||
          remote.entity_type === 'assignment' ||
          remote.entity_type === 'book'
        ) {
          const entityType = remote.entity_type as EntityType;
          const rawEntityId = remote.entity_id.startsWith(`${planId}:`)
            ? remote.entity_id.slice(planId.length + 1)
            : remote.entity_id;
          const key = recordKey(entityType, rawEntityId, userId, planId);
          const localRow = local.find((r) => r.key === key);
          const merged = resolveSyncConflict(
            localRow
              ? {
                  id: localRow.key,
                  version: localRow.version ?? 1,
                  updatedAt: localRow.updatedAt,
                  deletedAt: localRow.deletedAt,
                }
              : undefined,
            {
              id: key,
              version: remoteVer,
              updatedAt: remote.updated_at,
              deletedAt: remote.deleted_at ?? null,
            },
          );
          if (merged?.winner === 'remote') {
            if (localRow) conflictsResolved++;
            await db.records.put({
              key,
              scope: userId,
              academicPlanId: planId,
              entityType,
              entityId: rawEntityId,
              payload: (remote.payload ?? {}) as ProgressPayload,
              version: remoteVer,
              deletedAt: remote.deleted_at ?? null,
              updatedAt: remote.updated_at,
              syncedAt: nowIso,
            });
            pulled++;
          }
        } else if (remote.entity_type === 'study_session') {
          const p = remote.payload as Partial<StudySessionRecord>;
          if (remote.deleted_at) {
            await db.studySessions.delete(scopedKey(userId, remote.entity_id));
          } else if (p.date && typeof p.durationMinutes === 'number') {
            await db.studySessions.put({
              id: remote.entity_id,
              scope: userId,
              academicPlanId: p.academicPlanId ?? planId,
              date: p.date,
              durationMinutes: p.durationMinutes,
              mode: p.mode ?? 'pomodoro',
              discipline: p.discipline ?? '',
              lessonId: p.lessonId,
              completedAt: p.completedAt ?? remote.updated_at,
            });
            pulled++;
          }
        } else if (remote.entity_type === 'flashcard') {
          const p = remote.payload as Partial<FlashcardRecord>;
          if (remote.deleted_at) {
            await db.flashcards.delete(scopedKey(userId, remote.entity_id));
          } else if (p.front && p.back) {
            const existing = await db.flashcards.get(scopedKey(userId, remote.entity_id));
            if (!existing || Date.parse(remote.updated_at) > Date.parse(existing.updatedAt)) {
              if (existing) conflictsResolved++;
              await db.flashcards.put({
                id: remote.entity_id,
                scope: userId,
                academicPlanId: p.academicPlanId ?? planId,
                front: p.front,
                back: p.back,
                discipline: p.discipline ?? '',
                repetitions: Number(p.repetitions ?? 0),
                intervalDays: Number(p.intervalDays ?? 1),
                easeFactor: Number(p.easeFactor ?? 2.5),
                dueDate: p.dueDate ?? nowIso.slice(0, 10),
                updatedAt: remote.updated_at,
              });
              pulled++;
            }
          }
        } else if (remote.entity_type === 'favorite') {
          const p = remote.payload as Partial<FavoriteItem>;
          const key = `${userId}:${remote.entity_id}`;
          if (remote.deleted_at) {
            await db.favorites.delete(key);
          } else if (p.kind && p.targetId) {
            await db.favorites.put({
              key: favoriteKey(p.kind, p.targetId, userId),
              scope: userId,
              kind: p.kind,
              targetId: p.targetId,
              title: p.title ?? '',
              subtitle: p.subtitle ?? '',
              createdAt: p.createdAt ?? remote.updated_at,
            });
            pulled++;
          }
        } else if (remote.entity_type === 'note' && privacy?.allowPrivateNotesSync) {
          const p = remote.payload as Partial<TheologicalNote>;
          if (remote.deleted_at) {
            await db.notes.delete(scopedKey(userId, remote.entity_id));
          } else if (p.title) {
            const existing = await db.notes.get(scopedKey(userId, remote.entity_id));
            if (!existing || Date.parse(remote.updated_at) > Date.parse(existing.updatedAt)) {
              if (existing) conflictsResolved++;
              await db.notes.put({
                id: remote.entity_id,
                scope: userId,
                academicPlanId: p.academicPlanId ?? planId,
                title: p.title,
                content: p.content ?? '',
                discipline: p.discipline ?? '',
                scriptureRef: p.scriptureRef ?? '',
                tags: Array.isArray(p.tags) ? p.tags : [],
                linkedEntityId: p.linkedEntityId,
                favorite: Boolean(p.favorite),
                updatedAt: remote.updated_at,
              });
              pulled++;
            }
          }
        } else if (remote.entity_type === 'devotional_journal' && privacy?.allowJournalSync) {
          const p = remote.payload as Partial<DevotionalJournalEntry>;
          if (remote.deleted_at) {
            await db.journal.delete(scopedKey(userId, remote.entity_id));
          } else if (p.date) {
            const existing = await db.journal.get(scopedKey(userId, remote.entity_id));
            if (!existing || Date.parse(remote.updated_at) > Date.parse(existing.updatedAt)) {
              if (existing) conflictsResolved++;
              await db.journal.put({
                id: remote.entity_id,
                scope: userId,
                academicPlanId: p.academicPlanId ?? planId,
                date: p.date,
                scripture: p.scripture ?? '',
                reflection: p.reflection ?? '',
                prayer: p.prayer ?? '',
                gratitude: p.gratitude ?? '',
                privateOnly: Boolean(p.privateOnly),
                updatedAt: remote.updated_at,
              });
              pulled++;
            }
          }
        }
      }
    } catch (err) {
      pullErrorsCount++;
      const classified = classifySyncErrorCategory(err);
      errors.push({
        phase: 'pull',
        table: 'user_progress',
        entityType: 'user_progress',
        entityId: userId,
        category: classified.category,
        code: classified.code,
        httpStatus: classified.httpStatus,
        isPermanent: classified.isPermanent,
        message: classified.message,
      });
    }
  }

  // 3. Pull normalized v4/v4.5 tables paginated with deterministic conflict resolution
  const pullTableSafely = async (
    tableName: string,
    applyRows: (rows: Array<Record<string, unknown>>) => Promise<void>,
  ) => {
    if (isCancelled()) return;
    try {
      const rows = await fetchAllPaginatedRows<Record<string, unknown>>(
        tableName,
        '*',
        userId,
        existingCursor,
        isCancelled,
      );
      await applyRows(rows);
    } catch (err) {
      pullErrorsCount++;
      const classified = classifySyncErrorCategory(err);
      errors.push({
        phase: 'pull',
        table: tableName,
        entityType: tableName,
        entityId: userId,
        category: classified.category,
        code: classified.code,
        httpStatus: classified.httpStatus,
        isPermanent: classified.isPermanent,
        message: classified.message,
      });
    }
  };

  await pullTableSafely('academic_plans', async (rows) => {
    for (const r of rows) {
      if (isCancelled()) break;
      const updatedAt = typeof r.updated_at === 'string' ? r.updated_at : nowIso;
      trackCursor(updatedAt);
      const id = String(r.id);
      const existing = await db.academicPlans.get(scopedKey(userId, id));
      const remoteCandidate: AcademicPlanRecord = {
        id,
        scope: userId,
        year: sanitizePlanYear(r.year),
        title: String(r.title ?? ''),
        description: String(r.description ?? ''),
        startDate: String(r.start_date ?? `${sanitizePlanYear(r.year)}-01-01`),
        endDate: String(r.end_date ?? `${sanitizePlanYear(r.year)}-12-31`),
        weeklyHoursGoal: Number(r.weekly_hours_goal ?? 7.5),
        weeklyLessonsGoal: Number(r.weekly_lessons_goal ?? 5),
        origin: (r.origin as AcademicPlanRecord['origin']) ?? 'empty',
        sourcePlanId: typeof r.source_plan_id === 'string' ? r.source_plan_id : null,
        status: (r.status as AcademicPlanRecord['status']) ?? 'active',
        includeOfficialDevotionals: Boolean(r.include_official_devotionals),
        createdAt: typeof r.created_at === 'string' ? r.created_at : nowIso,
        updatedAt,
        version: Number(r.version ?? 1),
        deletedAt: typeof r.deleted_at === 'string' ? r.deleted_at : null,
      };
      if (resolveSyncConflict(existing, remoteCandidate)?.winner === 'remote') {
        if (existing) conflictsResolved++;
        await db.academicPlans.put(remoteCandidate);
        pulled++;
      }
    }
  });

  await pullTableSafely('subjects', async (rows) => {
    for (const r of rows) {
      if (isCancelled()) break;
      const updatedAt = typeof r.updated_at === 'string' ? r.updated_at : nowIso;
      trackCursor(updatedAt);
      const id = String(r.id);
      const existing = await db.subjects.get(scopedKey(userId, id));
      const remoteCandidate: SubjectRecord = {
        id,
        scope: userId,
        academicPlanId: String(r.academic_plan_id),
        name: String(r.name ?? ''),
        description: String(r.description ?? ''),
        knowledgeArea: String(r.knowledge_area ?? ''),
        plannedHours: typeof r.planned_hours === 'number' ? r.planned_hours : null,
        learningObjectives: String(r.learning_objectives ?? ''),
        color: String(r.color ?? '#5275C8'),
        iconKey: (typeof r.icon_key === 'string' && r.icon_key ? r.icon_key : 'book') as SubjectRecord['iconKey'],
        sortOrder: Number(r.sort_order ?? 0),
        origin: (r.origin as SubjectRecord['origin']) ?? 'custom',
        officialDisciplineKey: typeof r.official_discipline_key === 'string' ? r.official_discipline_key : null,
        status: (r.status as SubjectRecord['status']) ?? 'active',
        createdAt: typeof r.created_at === 'string' ? r.created_at : nowIso,
        updatedAt,
        version: Number(r.version ?? 1),
        deletedAt: typeof r.deleted_at === 'string' ? r.deleted_at : null,
      };
      if (resolveSyncConflict(existing, remoteCandidate)?.winner === 'remote') {
        if (existing) conflictsResolved++;
        await db.subjects.put(remoteCandidate);
        pulled++;
      }
    }
  });

  await pullTableSafely('books', async (rows) => {
    for (const r of rows) {
      if (isCancelled()) break;
      const updatedAt = typeof r.updated_at === 'string' ? r.updated_at : nowIso;
      trackCursor(updatedAt);
      const id = String(r.id);
      const existing = await db.customBooks.get(scopedKey(userId, id));
      const sanitizedFormat = sanitizeBookFormat(r.book_format);
      const remoteCandidate: BookRecord = {
        id,
        scope: userId,
        title: String(r.title ?? ''),
        author: String(r.author ?? ''),
        publisher: String(r.publisher ?? ''),
        edition: String(r.edition ?? ''),
        publicationYear: typeof r.publication_year === 'number' ? r.publication_year : null,
        isbn: String(r.isbn ?? ''),
        totalPages: typeof r.total_pages === 'number' ? r.total_pages : null,
        language: String(r.language ?? 'Português'),
        category: String(r.category ?? ''),
        format: sanitizedFormat,
        formats: mapRemoteBookFormatToLibraryFormats(sanitizedFormat, existing?.formats),
        kindleStatus: existing?.kindleStatus ?? '',
        physicalNote: existing?.physicalNote ?? '',
        technicalMetadata: existing?.technicalMetadata ?? {},
        description: String(r.description ?? ''),
        coverUrl: String(r.cover_url ?? ''),
        referenceUrl: String(r.reference_url ?? ''),
        notes: String(r.notes ?? ''),
        chapters: Array.isArray(r.chapters) ? (r.chapters as BookRecord['chapters']) : [],
        readingStatus: sanitizeReadingStatus(r.reading_status),
        pagesRead: typeof r.pages_read === 'number' ? r.pages_read : null,
        chaptersCompleted: Number(r.chapters_completed ?? 0),
        startedAt: typeof r.started_at === 'string' ? r.started_at : null,
        completedAt: typeof r.completed_at === 'string' ? r.completed_at : null,
        readingHistory: Array.isArray(r.reading_history)
          ? (r.reading_history as BookRecord['readingHistory'])
          : [],
        favorite: Boolean(r.favorite),
        archived: Boolean(r.archived),
        origin: (r.origin as BookRecord['origin']) ?? 'custom',
        officialBookId: typeof r.official_book_id === 'string' ? r.official_book_id : null,
        createdAt: typeof r.created_at === 'string' ? r.created_at : nowIso,
        updatedAt,
        version: Number(r.version ?? 1),
        deletedAt: typeof r.deleted_at === 'string' ? r.deleted_at : null,
      };
      if (resolveSyncConflict(existing, remoteCandidate)?.winner === 'remote') {
        if (existing) conflictsResolved++;
        await db.customBooks.put(remoteCandidate);
        pulled++;
      }
    }
  });

  await pullTableSafely('subject_books', async (rows) => {
    for (const r of rows) {
      if (isCancelled()) break;
      const updatedAt = typeof r.updated_at === 'string' ? r.updated_at : nowIso;
      trackCursor(updatedAt);
      const id = String(r.id);
      const existing = await db.subjectBooks.get(scopedKey(userId, id));
      const remoteCandidate: SubjectBookCrossRef = {
        id,
        scope: userId,
        academicPlanId: String(r.academic_plan_id),
        subjectId: String(r.subject_id),
        bookId: String(r.book_id),
        readingOrder: Number(r.reading_order ?? 1),
        priority: sanitizeSubjectBookPriority(r.priority),
        readingType: sanitizeSubjectBookReadingType(r.reading_type),
        prescribedChapters: String(r.prescribed_chapters ?? ''),
        prescribedPages: String(r.prescribed_pages ?? ''),
        dueDate: typeof r.due_date === 'string' ? r.due_date : '',
        academicNotes: String(r.academic_notes ?? ''),
        readingGoal: String(r.reading_goal ?? ''),
        prescribedCompleted: Boolean(r.prescribed_completed),
        prescribedProgressPercent: sanitizePercent(r.prescribed_progress_percent),
        createdAt: typeof r.created_at === 'string' ? r.created_at : nowIso,
        updatedAt,
        version: Number(r.version ?? 1),
        deletedAt: typeof r.deleted_at === 'string' ? r.deleted_at : null,
      };
      if (resolveSyncConflict(existing, remoteCandidate)?.winner === 'remote') {
        if (existing) conflictsResolved++;
        await db.subjectBooks.put(remoteCandidate);
        pulled++;
      }
    }
  });

  await pullTableSafely('custom_lessons', async (rows) => {
    for (const r of rows) {
      if (isCancelled()) break;
      const updatedAt = typeof r.updated_at === 'string' ? r.updated_at : nowIso;
      trackCursor(updatedAt);
      const id = String(r.id);
      const existing = await db.customLessons.get(scopedKey(userId, id));
      const remoteCandidate: CustomLessonRecord = {
        id,
        scope: userId,
        academicPlanId: String(r.academic_plan_id),
        subjectId: String(r.subject_id),
        disciplineName: String(r.discipline_name ?? ''),
        title: String(r.title ?? ''),
        date: typeof r.lesson_date === 'string' ? r.lesson_date : '',
        timeSlot: String(r.time_slot ?? '19:30–21:00'),
        durationMinutes: sanitizeDurationMinutes(r.duration_minutes),
        lessonType: sanitizeLessonType(r.lesson_type),
        description: String(r.description ?? ''),
        objectives: String(r.objectives ?? ''),
        scriptureRef: String(r.scripture_ref ?? ''),
        linkedBookIds: Array.isArray(r.linked_book_ids) ? (r.linked_book_ids as string[]) : [],
        prescribedReading: String(r.prescribed_reading ?? ''),
        activities: String(r.activities ?? ''),
        exercises: String(r.exercises ?? ''),
        guidingQuestion: String(r.guiding_question ?? ''),
        archived: Boolean(r.archived),
        origin: r.origin === 'official_copy' ? 'official_copy' : 'custom',
        createdAt: typeof r.created_at === 'string' ? r.created_at : nowIso,
        updatedAt,
        version: Number(r.version ?? 1),
        deletedAt: typeof r.deleted_at === 'string' ? r.deleted_at : null,
      };
      if (resolveSyncConflict(existing, remoteCandidate)?.winner === 'remote') {
        if (existing) conflictsResolved++;
        await db.customLessons.put(remoteCandidate);
        pulled++;
      }
    }
  });

  await pullTableSafely('custom_assignments', async (rows) => {
    for (const r of rows) {
      if (isCancelled()) break;
      const updatedAt = typeof r.updated_at === 'string' ? r.updated_at : nowIso;
      trackCursor(updatedAt);
      const id = String(r.id);
      const existing = await db.customAssignments.get(scopedKey(userId, id));
      const remoteCandidate: CustomAssignmentRecord = {
        id,
        scope: userId,
        academicPlanId: String(r.academic_plan_id),
        subjectId: String(r.subject_id),
        disciplineName: String(r.discipline_name ?? ''),
        title: String(r.title ?? ''),
        date: typeof r.due_date === 'string' ? r.due_date : '',
        weight: String(r.weight ?? ''),
        description: String(r.description ?? ''),
        archived: Boolean(r.archived),
        createdAt: typeof r.created_at === 'string' ? r.created_at : nowIso,
        updatedAt,
        version: Number(r.version ?? 1),
        deletedAt: typeof r.deleted_at === 'string' ? r.deleted_at : null,
      };
      if (resolveSyncConflict(existing, remoteCandidate)?.winner === 'remote') {
        if (existing) conflictsResolved++;
        await db.customAssignments.put(remoteCandidate);
        pulled++;
      }
    }
  });

  // Só avança o cursor incremental se TODOS os pulls tiveram sucesso e a execução não foi cancelada
  if (!isCancelled() && pullErrorsCount === 0 && maxRemoteUpdatedAt) {
    await setSyncCursor(userId, maxRemoteUpdatedAt);
  }

  // Reauditoria honesta do Outbox pós-execução
  const outboxAudit = await inspectOutboxAudit(userId, privacy);
  const failedCount = errors.length;
  const pendingEligible = outboxAudit.eligibleNowCount;
  const awaitingRetry = outboxAudit.awaitingRetryCount;
  const pendingRemaining = pendingEligible + awaitingRetry;

  if (isCancelled()) {
    return {
      status: 'cancelled',
      completedFullSync: false,
      pushed,
      pulled,
      recoveredCount,
      reclassifiedCount,
      pendingRemaining,
      pendingEligible,
      awaitingRetry,
      failedCount,
      privateLocalOnlyCount: outboxAudit.privateLocalOnlyCount,
      conflictsResolved,
      dependencyFailures,
      errors,
      earliestNextRetryAt: null,
      profilePatch,
      schemaProbe,
      outboxAudit,
      completedAt: new Date().toISOString(),
    };
  }

  const outcome = computeSyncExecutionStatus({
    pushed,
    pulled,
    pendingEligible,
    awaitingRetry,
    failedCount,
    pullErrorsCount,
  });

  return {
    status: outcome.status,
    completedFullSync: outcome.completedFullSync,
    pushed,
    pulled,
    recoveredCount,
    reclassifiedCount,
    pendingRemaining,
    pendingEligible,
    awaitingRetry,
    failedCount,
    privateLocalOnlyCount: outboxAudit.privateLocalOnlyCount,
    conflictsResolved,
    dependencyFailures,
    errors,
    earliestNextRetryAt: outboxAudit.earliestNextRetryAt,
    profilePatch,
    schemaProbe,
    outboxAudit,
    completedAt: new Date().toISOString(),
  };
}
