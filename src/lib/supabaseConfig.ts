export type SupabasePublicKeyFormat = 'publishable' | 'anon_jwt' | 'none';

export interface SupabasePublicConfigValidation {
  configured: boolean;
  url: string;
  key: string;
  keyFormat: SupabasePublicKeyFormat;
  rejectionReason: string | null;
}

const PLACEHOLDER_MARKERS = [
  'seu-projeto',
  'seu_projeto',
  'sua-chave',
  'sua_chave',
  'your-project',
  'your-anon-key',
  'cole_seu',
  'placeholder',
  'example.supabase.co',
  'changeme',
];

function decodeBase64UrlSegment(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    if (typeof atob === 'function') {
      return atob(padded);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(padded, 'base64').toString('utf8');
    }
    return null;
  } catch {
    return null;
  }
}

export function isPlaceholderValue(rawValue?: string | null): boolean {
  const value = (rawValue ?? '').trim().toLowerCase();
  if (!value) return false;
  return PLACEHOLDER_MARKERS.some((marker) => value.includes(marker));
}

export function isForbiddenSupabaseSecretKey(rawKey?: string | null): boolean {
  const key = (rawKey ?? '').trim();
  if (!key) return false;

  const lower = key.toLowerCase();
  if (lower.startsWith('sb_secret_') || lower.includes('sb_secret_')) {
    return true;
  }
  if (lower.includes('service_role')) {
    return true;
  }

  const parts = key.split('.');
  if (parts.length === 3 && parts[0].startsWith('eyJ')) {
    const decodedPayload = decodeBase64UrlSegment(parts[1]);
    if (decodedPayload) {
      try {
        const payload = JSON.parse(decodedPayload) as { role?: unknown };
        if (typeof payload.role === 'string' && payload.role.toLowerCase() === 'service_role') {
          return true;
        }
      } catch {
        if (decodedPayload.toLowerCase().includes('service_role')) {
          return true;
        }
      }
    }
  }

  return false;
}

export function detectSupabasePublicKeyFormat(rawKey?: string | null): SupabasePublicKeyFormat {
  const key = (rawKey ?? '').trim();
  if (!key || isPlaceholderValue(key) || isForbiddenSupabaseSecretKey(key)) {
    return 'none';
  }
  if (key.startsWith('sb_publishable_') && key.length >= 24) {
    return 'publishable';
  }
  const parts = key.split('.');
  if (parts.length === 3 && parts[0].startsWith('eyJ') && key.length >= 40) {
    return 'anon_jwt';
  }
  return 'none';
}

export function isValidSupabaseUrl(rawUrl?: string | null): boolean {
  const value = (rawUrl ?? '').trim();
  if (!value || isPlaceholderValue(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function isValidGoogleWebClientId(rawClientId?: string | null): boolean {
  const value = (rawClientId ?? '').trim();
  if (!value || isPlaceholderValue(value)) return false;
  return value.endsWith('.apps.googleusercontent.com') && value.length > '.apps.googleusercontent.com'.length + 4;
}

export function validateSupabasePublicConfig(
  rawUrl?: string | null,
  rawKey?: string | null,
): SupabasePublicConfigValidation {
  const url = (rawUrl ?? '').trim().replace(/\/+$/, '');
  const key = (rawKey ?? '').trim();

  if (!url && !key) {
    return {
      configured: false,
      url: '',
      key: '',
      keyFormat: 'none',
      rejectionReason: null,
    };
  }

  if (isForbiddenSupabaseSecretKey(key)) {
    return {
      configured: false,
      url,
      key: '',
      keyFormat: 'none',
      rejectionReason:
        'Chave privada do Supabase (sb_secret_ ou service_role) detectada e bloqueada no cliente. Use exclusivamente a chave pública (sb_publishable_ ou anon).',
    };
  }

  if (!isValidSupabaseUrl(url)) {
    return {
      configured: false,
      url: '',
      key: '',
      keyFormat: 'none',
      rejectionReason: 'VITE_SUPABASE_URL ausente ou inválida. Informe uma URL HTTPS válida do projeto Supabase.',
    };
  }

  const keyFormat = detectSupabasePublicKeyFormat(key);
  if (keyFormat === 'none') {
    return {
      configured: false,
      url,
      key: '',
      keyFormat: 'none',
      rejectionReason:
        'VITE_SUPABASE_ANON_KEY ausente ou em formato inválido. Informe a chave pública sb_publishable_ ou anon do Supabase.',
    };
  }

  return {
    configured: true,
    url,
    key,
    keyFormat,
    rejectionReason: null,
  };
}
