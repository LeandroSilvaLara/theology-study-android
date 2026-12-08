import {
  isForbiddenSupabaseSecretKey,
  isValidGoogleWebClientId,
  validateSupabasePublicConfig,
  type SupabasePublicConfigValidation,
  type SupabasePublicKeyFormat,
} from '../lib/supabaseConfig';

export const APP_VERSION = '4.5.2';
export const BUILD_ID = '4.5.2-sync-recovery';

/**
 * Configuração pública oficial do projeto Plano Teológico (Web + Android).
 *
 * SEGURANÇA:
 * - Contém exclusivamente identificadores públicos destinados ao cliente (URL pública,
 *   chave publishable protegida por Row Level Security no PostgreSQL e Google Web Client ID público).
 * - Jamais incluir `sb_secret_`, `service_role`, Google Client Secret ou tokens privados.
 * - O Google Web Client ID é opcional na Web (o Supabase Auth usa o provider Google configurado no backend)
 *   e nunca bloqueia o login Web caso ausente.
 */
export const PUBLIC_CLOUD_CONFIG = {
  supabaseUrl: 'https://dvyuduiruutymafxnpxx.supabase.co',
  supabasePublishableKey: 'sb_publishable_KVj4ER8h9yk0arOzv6njVg_ywt8OOzM',
  googleWebClientId: '942761560432-78624r0g90j3op3e6plfd1mr585l4p1i.apps.googleusercontent.com',
  expectedCallbackUrl: 'https://dvyuduiruutymafxnpxx.supabase.co/auth/v1/callback',
} as const;

export type CloudConfigSource = 'RUNTIME' | 'ENV' | 'FALLBACK' | 'NONE';

export interface RuntimeCloudConfigOverride {
  supabaseUrl?: string | null;
  supabaseAnonKey?: string | null;
  supabasePublishableKey?: string | null;
  googleWebClientId?: string | null;
}

export interface CloudConfigResolution extends SupabasePublicConfigValidation {
  source: CloudConfigSource;
  hasUrl: boolean;
  hasPublishableKey: boolean;
  googleWebClientId: string;
  keyFormat: SupabasePublicKeyFormat;
}

declare global {
  interface Window {
    __PLANO_CLOUD_CONFIG__?: RuntimeCloudConfigOverride;
  }
}

function readRuntimeOverride(): RuntimeCloudConfigOverride | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.__PLANO_CLOUD_CONFIG__;
}

function readViteEnv(): RuntimeCloudConfigOverride {
  if (typeof import.meta === 'undefined' || !import.meta.env) {
    return {};
  }
  return {
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
    googleWebClientId: import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined,
  };
}

function normalizeCandidate(candidate?: RuntimeCloudConfigOverride): {
  url: string;
  key: string;
  googleWebClientId: string;
} {
  return {
    url: (candidate?.supabaseUrl ?? '').trim(),
    key: (candidate?.supabasePublishableKey ?? candidate?.supabaseAnonKey ?? '').trim(),
    googleWebClientId: (candidate?.googleWebClientId ?? '').trim(),
  };
}

/**
 * Resolve a configuração pública do Supabase em ordem determinística de prioridade:
 * 1. `RUNTIME` (`window.__PLANO_CLOUD_CONFIG__`, opcional)
 * 2. `ENV` (`import.meta.env.VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`)
 * 3. `FALLBACK` (`PUBLIC_CLOUD_CONFIG` oficial do projeto)
 *
 * Regra estrita de segurança:
 * - Se `RUNTIME` ou `ENV` fornecer uma chave privada proibida (`sb_secret_` ou `service_role`),
 *   a resolução falha explicitamente (`configured: false`) sem mascarar o erro com fallback.
 * - A ausência de `VITE_GOOGLE_WEB_CLIENT_ID` nunca impede `configured: true`.
 */
export function resolveCloudConfig(overrides?: {
  runtime?: RuntimeCloudConfigOverride;
  env?: RuntimeCloudConfigOverride;
  fallback?: RuntimeCloudConfigOverride | null;
}): CloudConfigResolution {
  const runtimeRaw = normalizeCandidate(overrides?.runtime ?? readRuntimeOverride());
  const envRaw = normalizeCandidate(overrides?.env ?? readViteEnv());
  const fallbackRaw =
    overrides?.fallback === null
      ? { url: '', key: '', googleWebClientId: '' }
      : normalizeCandidate(overrides?.fallback ?? PUBLIC_CLOUD_CONFIG);

  const googleWebClientId =
    (isValidGoogleWebClientId(runtimeRaw.googleWebClientId) && runtimeRaw.googleWebClientId) ||
    (isValidGoogleWebClientId(envRaw.googleWebClientId) && envRaw.googleWebClientId) ||
    (isValidGoogleWebClientId(fallbackRaw.googleWebClientId) && fallbackRaw.googleWebClientId) ||
    '';

  // 1. Runtime override (se presente)
  if (runtimeRaw.url || runtimeRaw.key) {
    if (isForbiddenSupabaseSecretKey(runtimeRaw.key)) {
      const blocked = validateSupabasePublicConfig(runtimeRaw.url, runtimeRaw.key);
      return {
        ...blocked,
        source: 'RUNTIME',
        hasUrl: Boolean(runtimeRaw.url),
        hasPublishableKey: false,
        googleWebClientId,
      };
    }
    const validatedRuntime = validateSupabasePublicConfig(runtimeRaw.url, runtimeRaw.key);
    if (validatedRuntime.configured) {
      return {
        ...validatedRuntime,
        source: 'RUNTIME',
        hasUrl: Boolean(validatedRuntime.url),
        hasPublishableKey: Boolean(validatedRuntime.key),
        googleWebClientId,
      };
    }
  }

  // 2. Variáveis de ambiente Vite (se válidas; bloqueia chave secreta explicitamente)
  if (envRaw.url || envRaw.key) {
    if (isForbiddenSupabaseSecretKey(envRaw.key)) {
      const blocked = validateSupabasePublicConfig(envRaw.url, envRaw.key);
      return {
        ...blocked,
        source: 'ENV',
        hasUrl: Boolean(envRaw.url),
        hasPublishableKey: false,
        googleWebClientId,
      };
    }
    const validatedEnv = validateSupabasePublicConfig(envRaw.url, envRaw.key);
    if (validatedEnv.configured) {
      return {
        ...validatedEnv,
        source: 'ENV',
        hasUrl: Boolean(validatedEnv.url),
        hasPublishableKey: Boolean(validatedEnv.key),
        googleWebClientId,
      };
    }
  }

  // 3. Fallback público oficial do projeto (validado pelo mesmo validador rigoroso)
  if (fallbackRaw.url || fallbackRaw.key) {
    const validatedFallback = validateSupabasePublicConfig(fallbackRaw.url, fallbackRaw.key);
    if (validatedFallback.configured) {
      return {
        ...validatedFallback,
        source: 'FALLBACK',
        hasUrl: Boolean(validatedFallback.url),
        hasPublishableKey: Boolean(validatedFallback.key),
        googleWebClientId,
      };
    }
    return {
      ...validatedFallback,
      source: 'NONE',
      hasUrl: Boolean(validatedFallback.url),
      hasPublishableKey: Boolean(validatedFallback.key),
      googleWebClientId,
    };
  }

  return {
    configured: false,
    url: '',
    key: '',
    keyFormat: 'none',
    rejectionReason: 'Configuração pública do Supabase não encontrada.',
    source: 'NONE',
    hasUrl: false,
    hasPublishableKey: false,
    googleWebClientId,
  };
}

export function detectRuntimeEnvironmentLabel(href?: string): string {
  const target = href ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!target) return 'Indefinido';
  try {
    const { hostname } = new URL(target);
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'Local';
    }
    if (hostname.startsWith('ais-dev-')) {
      return 'Development (AI Studio)';
    }
    if (hostname.startsWith('ais-pre-')) {
      return 'Preview (AI Studio)';
    }
    return 'Produção';
  } catch {
    return 'Indefinido';
  }
}

export function getSanitizedCurrentAppUrl(href?: string): string {
  const target = href ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!target) return '';
  try {
    const parsed = new URL(target);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '';
  }
}
