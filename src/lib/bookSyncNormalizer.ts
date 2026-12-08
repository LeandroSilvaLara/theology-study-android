import type { BookFormat, BookLibraryFormat, BookReadingHistoryEntry, BookReadingStatus, BookRecord } from './db';

export const SYNC_BATCH_SIZE = 25;
export const SYNC_BATCH_CONCURRENCY = 1;

export type LibraryImportSeedItem = {
  title: string;
  author: string;
  category: string;
  formats: BookLibraryFormat[];
  kindleStatus?: 'Adquirido' | 'Emprestado' | '';
  physical?: boolean;
  physicalNote?: string;
  alsoKindle?: boolean;
};

export type DetailedSyncErrorCategory =
  | 'network'
  | 'auth_session'
  | 'rls_permission'
  | 'missing_column'
  | 'invalid_constraint'
  | 'duplicate_key'
  | 'dependency_fk'
  | 'serialization'
  | 'permanent'
  | 'temporary'
  | 'schema_constraint'
  | 'unknown';

export interface ClassifiedSyncError {
  category: DetailedSyncErrorCategory;
  code?: string;
  httpStatus?: number | null;
  message: string;
  rawMessage: string;
  isPermanent: boolean;
  isGlobalBatchError: boolean;
  shouldAbortRemaining: boolean;
}

export interface SyncBatchProgressEvent {
  phase: 'profile' | 'push' | 'pull';
  entityType: string;
  processed: number;
  total: number;
  pushed: number;
  failed: number;
  batchIndex: number;
  totalBatches: number;
  message: string;
}

const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_BOOK_FORMATS = new Set<BookFormat>(['Físico', 'Digital', 'Kindle']);
const ALLOWED_READING_STATUSES = new Set<BookReadingStatus>([
  'Não iniciado',
  'Em andamento',
  'Concluído',
  'Pausado',
  'Lista de desejos',
]);
const ALLOWED_ORIGINS = new Set<BookRecord['origin']>(['custom', 'official_override']);

/**
 * Normaliza texto removendo caracteres de controle inválidos para PostgreSQL (`\u0000`)
 * sem alterar acentuação, pontuação editorial ou metadados bibliográficos legítimos.
 */
export function sanitizePostgresText(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/\u0000/g, '').trim();
  return cleaned || fallback;
}

/**
 * Converte qualquer entrada de timestamp ou data ISO (`YYYY-MM-DD` ou ISO 8601)
 * para um `timestamptz` ISO 8601 válido para PostgreSQL, ou `null` se vazio/inválido.
 */
export function sanitizeIsoTimestampOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (ISO_DATE_ONLY_RE.test(trimmed)) {
    const parsed = Date.parse(`${trimmed}T00:00:00.000Z`);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

export function sanitizeRequiredIsoTimestamp(value: unknown, fallbackIso?: string): string {
  return (
    sanitizeIsoTimestampOrNull(value) ??
    sanitizeIsoTimestampOrNull(fallbackIso) ??
    new Date().toISOString()
  );
}

export function normalizeBookTextKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeBookDedupeKey(title: string, author?: string): string {
  return `${normalizeBookTextKey(title)}::${normalizeBookTextKey(author ?? '')}`;
}

export function normalizeIsbnKey(isbn?: string | null): string {
  if (!isbn) return '';
  return isbn.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function deriveCanonicalBookFormat(format?: unknown, formats?: BookLibraryFormat[]): BookFormat {
  if (format === 'Físico' || format === 'Digital' || format === 'Kindle') {
    return format;
  }
  if (Array.isArray(formats) && formats.length > 0) {
    if (formats.includes('kindle')) return 'Kindle';
    if (formats.includes('physical')) return 'Físico';
  }
  return 'Físico';
}

export function sanitizeBookReadingStatusStrict(value: unknown): BookReadingStatus {
  if (typeof value === 'string' && ALLOWED_READING_STATUSES.has(value as BookReadingStatus)) {
    return value as BookReadingStatus;
  }
  if (value === 'Lendo') return 'Em andamento';
  return 'Não iniciado';
}

export function sanitizeBookChapters(chapters: unknown): string[] {
  if (!Array.isArray(chapters)) return [];
  return chapters
    .map((entry) => (typeof entry === 'string' ? entry.replace(/\u0000/g, '').trim() : ''))
    .filter((entry) => entry.length > 0);
}

export function sanitizeBookReadingHistory(history: unknown): BookReadingHistoryEntry[] {
  if (!Array.isArray(history)) return [];
  const result: BookReadingHistoryEntry[] = [];
  for (const raw of history) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const date = typeof item.date === 'string' ? item.date.trim() : '';
    if (!date) continue;
    const pagesRaw = item.pagesRead;
    const pagesRead =
      typeof pagesRaw === 'number' && Number.isFinite(pagesRaw) && pagesRaw >= 0
        ? Math.round(pagesRaw)
        : null;
    const chaptersRaw = Number(item.chaptersCompleted ?? 0);
    const chaptersCompleted = Number.isFinite(chaptersRaw) && chaptersRaw >= 0 ? Math.round(chaptersRaw) : 0;
    const note = typeof item.note === 'string' ? item.note.replace(/\u0000/g, '') : '';
    result.push({ date, pagesRead, chaptersCompleted, note });
  }
  return result;
}

export function sanitizeBookPublicationYear(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  return rounded >= 1400 && rounded <= 2100 ? rounded : null;
}

export function sanitizeBookPositivePages(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  return rounded > 0 ? rounded : null;
}

export function sanitizeBookPagesRead(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  return rounded >= 0 ? rounded : null;
}

/**
 * Converte um registro do catálogo inicial (`libraryImportSeed.json`) em um `BookRecord`
 * 100% compatível com Dexie e PostgreSQL, preservando integralmente os metadados originais.
 */
export function buildNormalizedSeedBookRecord(
  item: LibraryImportSeedItem,
  seedIndex: number,
  scope: string,
  nowIso: string,
): BookRecord {
  const normalizedTitleSlug = normalizeBookTextKey(item.title).slice(0, 48).replace(/\s+/g, '-') || `obra-${seedIndex + 1}`;
  const id = `seed-lib-${String(seedIndex + 1).padStart(3, '0')}-${normalizedTitleSlug}`;
  const formats: BookLibraryFormat[] =
    Array.isArray(item.formats) && item.formats.length > 0
      ? Array.from(new Set(item.formats.filter((f): f is BookLibraryFormat => f === 'kindle' || f === 'physical')))
      : item.physical
        ? ['physical']
        : ['kindle'];

  const technicalMetadata: Record<string, string> = {
    importSource: 'library_import_seed',
    seedIndex: String(seedIndex + 1),
    originalFormats: formats.join(','),
  };
  if (item.kindleStatus) technicalMetadata.kindleStatus = item.kindleStatus;
  if (item.physicalNote) technicalMetadata.physicalNote = item.physicalNote;
  if (typeof item.physical === 'boolean') technicalMetadata.physical = String(item.physical);
  if (typeof item.alsoKindle === 'boolean') technicalMetadata.alsoKindle = String(item.alsoKindle);

  return normalizeBookRecordForSync(
    {
      id,
      scope,
      title: item.title,
      author: item.author,
      publisher: '',
      edition: '',
      publicationYear: null,
      isbn: '',
      totalPages: null,
      language: 'Português',
      category: item.category,
      description: '',
      coverUrl: '',
      referenceUrl: '',
      notes: '',
      technicalMetadata,
      format: deriveCanonicalBookFormat(undefined, formats),
      formats,
      kindleStatus: item.kindleStatus ?? '',
      physicalNote: item.physicalNote ?? '',
      chapters: [],
      readingStatus: 'Não iniciado',
      pagesRead: null,
      chaptersCompleted: 0,
      startedAt: null,
      completedAt: null,
      readingHistory: [],
      favorite: false,
      archived: false,
      origin: 'custom',
      officialBookId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
      deletedAt: null,
    },
    nowIso,
  );
}

/**
 * Normaliza qualquer `BookRecord` para o contrato rigoroso de `public.books`
 * preservando os dados originais em `technicalMetadata` caso algum valor fora de faixa precise ser ajustado.
 */
export function normalizeBookRecordForSync(book: BookRecord, fallbackIso?: string): BookRecord {
  const safeFallback = sanitizeRequiredIsoTimestamp(fallbackIso);
  const technicalMetadata: Record<string, string> = { ...(book.technicalMetadata ?? {}) };

  const normalizedYear = sanitizeBookPublicationYear(book.publicationYear);
  if (book.publicationYear !== null && book.publicationYear !== undefined && normalizedYear === null) {
    technicalMetadata.originalPublicationYear = String(book.publicationYear);
  }

  const normalizedPages = sanitizeBookPositivePages(book.totalPages);
  if (book.totalPages !== null && book.totalPages !== undefined && normalizedPages === null) {
    technicalMetadata.originalTotalPages = String(book.totalPages);
  }

  const normalizedPagesRead = sanitizeBookPagesRead(book.pagesRead);
  const normalizedStartedAt = sanitizeIsoTimestampOrNull(book.startedAt);
  if (book.startedAt && !normalizedStartedAt) {
    technicalMetadata.originalStartedAt = String(book.startedAt);
  }
  const normalizedCompletedAt = sanitizeIsoTimestampOrNull(book.completedAt);
  if (book.completedAt && !normalizedCompletedAt) {
    technicalMetadata.originalCompletedAt = String(book.completedAt);
  }

  const canonicalFormat = deriveCanonicalBookFormat(book.format, book.formats);
  const formats: BookLibraryFormat[] | undefined =
    Array.isArray(book.formats) && book.formats.length > 0
      ? Array.from(new Set(book.formats.filter((f): f is BookLibraryFormat => f === 'kindle' || f === 'physical')))
      : canonicalFormat === 'Kindle' || canonicalFormat === 'Digital'
        ? ['kindle']
        : ['physical'];

  return {
    ...book,
    id: sanitizePostgresText(book.id, 'book-unknown'),
    scope: sanitizePostgresText(book.scope, 'guest'),
    title: sanitizePostgresText(book.title, 'Obra sem título'),
    author: sanitizePostgresText(book.author, 'Autor não informado'),
    publisher: sanitizePostgresText(book.publisher, ''),
    edition: sanitizePostgresText(book.edition, ''),
    publicationYear: normalizedYear,
    isbn: sanitizePostgresText(book.isbn, ''),
    totalPages: normalizedPages,
    language: sanitizePostgresText(book.language, 'Português'),
    category: sanitizePostgresText(book.category, ''),
    description: sanitizePostgresText(book.description, ''),
    coverUrl: sanitizePostgresText(book.coverUrl, ''),
    referenceUrl: sanitizePostgresText(book.referenceUrl, ''),
    notes: typeof book.notes === 'string' ? book.notes.replace(/\u0000/g, '') : '',
    technicalMetadata: Object.keys(technicalMetadata).length > 0 ? technicalMetadata : undefined,
    format: canonicalFormat,
    formats,
    kindleStatus: book.kindleStatus === 'Adquirido' || book.kindleStatus === 'Emprestado' ? book.kindleStatus : '',
    physicalNote: sanitizePostgresText(book.physicalNote, ''),
    chapters: sanitizeBookChapters(book.chapters),
    readingStatus: sanitizeBookReadingStatusStrict(book.readingStatus),
    pagesRead: normalizedPagesRead,
    chaptersCompleted: Math.max(0, Math.round(Number(book.chaptersCompleted ?? 0) || 0)),
    startedAt: normalizedStartedAt,
    completedAt: normalizedCompletedAt,
    readingHistory: sanitizeBookReadingHistory(book.readingHistory),
    favorite: Boolean(book.favorite),
    archived: Boolean(book.archived),
    origin: ALLOWED_ORIGINS.has(book.origin) ? book.origin : 'custom',
    officialBookId: typeof book.officialBookId === 'string' && book.officialBookId.trim() ? book.officialBookId.trim() : null,
    createdAt: sanitizeRequiredIsoTimestamp(book.createdAt, safeFallback),
    updatedAt: sanitizeRequiredIsoTimestamp(book.updatedAt, safeFallback),
    version: Math.max(1, Math.round(Number(book.version ?? 1) || 1)),
    deletedAt: sanitizeIsoTimestampOrNull(book.deletedAt),
  };
}

export interface PostgresBookUpsertRow {
  id: string;
  user_id: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  publication_year: number | null;
  isbn: string;
  total_pages: number | null;
  language: string;
  category: string;
  book_format: BookFormat;
  description: string;
  cover_url: string;
  reference_url: string;
  notes: string;
  chapters: string[];
  reading_status: BookReadingStatus;
  pages_read: number | null;
  chapters_completed: number;
  started_at: string | null;
  completed_at: string | null;
  reading_history: BookReadingHistoryEntry[];
  favorite: boolean;
  archived: boolean;
  origin: 'official_override' | 'custom';
  official_book_id: string | null;
  version: number;
  deleted_at: string | null;
  updated_at: string;
}

/**
 * Valida localmente se uma linha pronta para `public.books` satisfaz TODOS os tipos,
 * colunas NOT NULL e CHECK constraints do PostgreSQL (migrações v3 + v4 + v5 + v6).
 * Retorna lista vazia se 100% válida.
 */
export function validateBookUpsertRowForPostgres(row: Record<string, unknown>): string[] {
  const issues: string[] = [];

  if (typeof row.id !== 'string' || row.id.trim().length === 0) issues.push('id ausente ou vazio');
  if (typeof row.user_id !== 'string' || row.user_id.trim().length === 0) issues.push('user_id ausente ou vazio');
  if (typeof row.title !== 'string' || row.title.trim().length === 0) issues.push('title ausente ou vazio');
  if (typeof row.author !== 'string') issues.push('author deve ser texto');

  if (row.publication_year !== null) {
    if (
      typeof row.publication_year !== 'number' ||
      !Number.isInteger(row.publication_year) ||
      row.publication_year < 1400 ||
      row.publication_year > 2100
    ) {
      issues.push(`publication_year fora da faixa 1400..2100: ${String(row.publication_year)}`);
    }
  }

  if (row.total_pages !== null) {
    if (typeof row.total_pages !== 'number' || !Number.isInteger(row.total_pages) || row.total_pages <= 0) {
      issues.push(`total_pages deve ser inteiro > 0 ou null: ${String(row.total_pages)}`);
    }
  }

  if (row.pages_read !== null) {
    if (typeof row.pages_read !== 'number' || !Number.isInteger(row.pages_read) || row.pages_read < 0) {
      issues.push(`pages_read deve ser inteiro >= 0 ou null: ${String(row.pages_read)}`);
    }
  }

  if (
    typeof row.chapters_completed !== 'number' ||
    !Number.isInteger(row.chapters_completed) ||
    row.chapters_completed < 0
  ) {
    issues.push(`chapters_completed deve ser inteiro >= 0: ${String(row.chapters_completed)}`);
  }

  if (typeof row.book_format !== 'string' || !ALLOWED_BOOK_FORMATS.has(row.book_format as BookFormat)) {
    issues.push(`book_format inválido: ${String(row.book_format)}`);
  }

  if (typeof row.reading_status !== 'string' || !ALLOWED_READING_STATUSES.has(row.reading_status as BookReadingStatus)) {
    issues.push(`reading_status inválido: ${String(row.reading_status)}`);
  }

  if (typeof row.origin !== 'string' || !ALLOWED_ORIGINS.has(row.origin as BookRecord['origin'])) {
    issues.push(`origin inválido: ${String(row.origin)}`);
  }

  if (typeof row.version !== 'number' || !Number.isInteger(row.version) || row.version < 1) {
    issues.push(`version deve ser inteiro >= 1: ${String(row.version)}`);
  }

  for (const tsField of ['started_at', 'completed_at', 'deleted_at'] as const) {
    const val = row[tsField];
    if (val !== null && (typeof val !== 'string' || !Number.isFinite(Date.parse(val)))) {
      issues.push(`${tsField} inválido para timestamptz: ${String(val)}`);
    }
  }

  if (typeof row.updated_at !== 'string' || !Number.isFinite(Date.parse(row.updated_at))) {
    issues.push(`updated_at inválido para timestamptz: ${String(row.updated_at)}`);
  }

  if (!Array.isArray(row.chapters)) issues.push('chapters deve ser array JSON');
  if (!Array.isArray(row.reading_history)) issues.push('reading_history deve ser array JSON');
  if (typeof row.favorite !== 'boolean') issues.push('favorite deve ser boolean');
  if (typeof row.archived !== 'boolean') issues.push('archived deve ser boolean');

  try {
    const serialized = JSON.stringify(row);
    if (serialized.includes('\\u0000')) {
      issues.push('payload contém caractere nulo \\u0000 não suportado pelo PostgreSQL');
    }
  } catch {
    issues.push('payload não serializável em JSON');
  }

  return issues;
}

/**
 * Classificação estruturada e completa de erros de sincronização Supabase/PostgREST/PostgreSQL.
 * Distingue claramente falhas temporárias (rede/rate-limit) de falhas permanentes (schema/coluna/constraint/RLS)
 * e nunca mascara o código real retornado pelo servidor.
 */
export function classifyDetailedSyncError(rawError: unknown): ClassifiedSyncError {
  const errObj = (rawError ?? {}) as {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    details?: unknown;
    hint?: unknown;
    name?: unknown;
  };
  const code = typeof errObj.code === 'string' && errObj.code.trim() ? errObj.code.trim() : undefined;
  const httpStatus =
    typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.statusCode === 'number'
        ? errObj.statusCode
        : null;
  const rawMessage =
    rawError instanceof Error
      ? rawError.message
      : typeof errObj.message === 'string' && errObj.message.trim()
        ? errObj.message.trim()
        : 'Erro desconhecido durante a sincronização.';
  const details = typeof errObj.details === 'string' ? errObj.details : '';
  const hint = typeof errObj.hint === 'string' ? errObj.hint : '';
  const combined = `${code ?? ''} ${httpStatus ?? ''} ${rawMessage} ${details} ${hint}`.toLowerCase();

  // 1. Missing column / stale PostgREST schema cache (PGRST204, 42703)
  const isSchemaCacheMissingColumn =
    code === 'PGRST204' ||
    code === '42703' ||
    combined.includes('schema cache') ||
    /could\s+not\s+find\s+the\s+(?:['"][^'"]+['"]\s+)?column\b/i.test(combined) ||
    combined.includes('could not find the') ||
    (combined.includes('column') && combined.includes('does not exist'));

  if (isSchemaCacheMissingColumn) {
    return {
      category: 'missing_column',
      code: code ?? 'PGRST204',
      httpStatus: httpStatus ?? 400,
      rawMessage,
      message: `Coluna ausente ou schema desatualizado no Supabase (${code ?? 'PGRST204'}): ${rawMessage}`,
      isPermanent: true,
      isGlobalBatchError: true,
      shouldAbortRemaining: true,
    };
  }

  // 2. Auth / expired JWT / unauthorized session
  if (
    code === 'PGRST301' ||
    code === 'PGRST302' ||
    httpStatus === 401 ||
    combined.includes('jwt') ||
    combined.includes('session') ||
    combined.includes('not authenticated') ||
    combined.includes('invalid claim') ||
    combined.includes('unauthorized')
  ) {
    return {
      category: 'auth_session',
      code,
      httpStatus: httpStatus ?? 401,
      rawMessage,
      message: 'Sessão Google expirada ou inválida. Entre novamente com sua conta Google.',
      isPermanent: false,
      isGlobalBatchError: true,
      shouldAbortRemaining: true,
    };
  }

  // 3. RLS / permission denied (42501 / 403)
  if (
    code === '42501' ||
    httpStatus === 403 ||
    combined.includes('row-level security') ||
    combined.includes('permission denied')
  ) {
    return {
      category: 'rls_permission',
      code: code ?? '42501',
      httpStatus: httpStatus ?? 403,
      rawMessage,
      message: `Permissão negada pelas políticas de segurança da conta (RLS / ${code ?? '42501'}): ${rawMessage}`,
      isPermanent: true,
      isGlobalBatchError: true,
      shouldAbortRemaining: false,
    };
  }

  // 4. Duplicate key / PK or unique constraint collision (23505 / 409)
  if (
    code === '23505' ||
    httpStatus === 409 ||
    combined.includes('duplicate key') ||
    combined.includes('unique constraint') ||
    combined.includes('books_pkey')
  ) {
    return {
      category: 'duplicate_key',
      code: code ?? '23505',
      httpStatus: httpStatus ?? 409,
      rawMessage,
      message: `Conflito de chave única/primária no banco (${code ?? '23505'}): ${rawMessage}`,
      isPermanent: true,
      isGlobalBatchError: false,
      shouldAbortRemaining: false,
    };
  }

  // 5. Foreign key dependency missing (23503)
  if (code === '23503' || combined.includes('foreign key') || combined.includes('violates foreign key')) {
    return {
      category: 'dependency_fk',
      code: code ?? '23503',
      httpStatus: httpStatus ?? 409,
      rawMessage,
      message: `Dependência ausente na nuvem (plano, disciplina ou livro ainda não sincronizado): ${rawMessage}`,
      isPermanent: false,
      isGlobalBatchError: false,
      shouldAbortRemaining: false,
    };
  }

  // 6. Check / Not-null / invalid input syntax / timestamp format (23514, 23502, 22P02, 22007, 22003)
  if (
    code === '23514' ||
    code === '23502' ||
    code === '22P02' ||
    code === '22007' ||
    code === '22003' ||
    combined.includes('check constraint') ||
    combined.includes('not-null constraint') ||
    combined.includes('invalid input syntax') ||
    combined.includes('value too long')
  ) {
    return {
      category: 'invalid_constraint',
      code,
      httpStatus: httpStatus ?? 400,
      rawMessage,
      message: `Registro fora do formato esperado pelo banco (${code ?? 'constraint'}): ${rawMessage}`,
      isPermanent: true,
      isGlobalBatchError: false,
      shouldAbortRemaining: false,
    };
  }

  // 7. Client-side serialization error
  if (
    rawError instanceof TypeError &&
    (combined.includes('json') || combined.includes('bigint') || combined.includes('circular'))
  ) {
    return {
      category: 'serialization',
      code: 'SERIALIZATION_ERROR',
      httpStatus: null,
      rawMessage,
      message: `Falha de serialização do registro local: ${rawMessage}`,
      isPermanent: true,
      isGlobalBatchError: false,
      shouldAbortRemaining: false,
    };
  }

  // 8. Network / offline / timeout / 5xx / 429 rate-limit
  if (
    httpStatus === 429 ||
    (httpStatus !== null && httpStatus >= 500) ||
    combined.includes('failed to fetch') ||
    combined.includes('network') ||
    combined.includes('timeout') ||
    combined.includes('offline') ||
    combined.includes('econnreset') ||
    combined.includes('etimedout') ||
    combined.includes('load failed')
  ) {
    return {
      category: 'network',
      code,
      httpStatus,
      rawMessage,
      message: 'Falha de conexão com a nuvem. Suas alterações continuam protegidas localmente.',
      isPermanent: false,
      isGlobalBatchError: true,
      shouldAbortRemaining: true,
    };
  }

  // 9. Remaining 4xx (permanent) vs unknown (temporary)
  if (httpStatus !== null && httpStatus >= 400 && httpStatus < 500) {
    return {
      category: 'permanent',
      code,
      httpStatus,
      rawMessage,
      message: `Requisição rejeitada pelo Supabase (HTTP ${httpStatus}${code ? ` / ${code}` : ''}): ${rawMessage}`,
      isPermanent: true,
      isGlobalBatchError: false,
      shouldAbortRemaining: false,
    };
  }

  return {
    category: 'unknown',
    code,
    httpStatus,
    rawMessage,
    message: rawMessage,
    isPermanent: false,
    isGlobalBatchError: false,
    shouldAbortRemaining: false,
  };
}

export interface ResolvedOutboxErrorMetadata {
  category: DetailedSyncErrorCategory;
  code: string | null;
  httpStatus: number | null;
  isPermanent: boolean;
  wasReclassifiedFromLegacy: boolean;
}

/**
 * Classifica erros históricos já gravados no IndexedDB Outbox mesmo quando
 * versões anteriores não armazenaram `lastErrorCode`, `lastErrorCategory` ou `lastErrorPermanent`.
 * Em especial, mensagens como "Could not find the 'book_format' column of 'books' in the schema cache"
 * ou "Could not find the column in the schema cache" são sempre promovidas para `missing_column` (PGRST204).
 */
export function resolveHistoricalOutboxErrorMetadata(input: {
  lastError?: string | null;
  lastErrorCode?: string | null;
  lastErrorStatus?: number | null;
  lastErrorCategory?: string | null;
  lastErrorPermanent?: boolean | null;
}): ResolvedOutboxErrorMetadata {
  const storedCategory =
    typeof input.lastErrorCategory === 'string' && input.lastErrorCategory.trim()
      ? (input.lastErrorCategory.trim() as DetailedSyncErrorCategory)
      : null;
  const storedCode =
    typeof input.lastErrorCode === 'string' && input.lastErrorCode.trim()
      ? input.lastErrorCode.trim()
      : null;
  const storedStatus = typeof input.lastErrorStatus === 'number' ? input.lastErrorStatus : null;

  const inferred = classifyDetailedSyncError({
    code: storedCode ?? undefined,
    status: storedStatus ?? undefined,
    message: input.lastError ?? '',
  });

  // Sempre promove erros históricos de schema cache / coluna ausente mesmo se salvos como unknown ou sem código PGRST204
  if (inferred.category === 'missing_column') {
    const wasReclassified =
      storedCategory !== 'missing_column' || storedCode !== (inferred.code ?? 'PGRST204') || !input.lastErrorPermanent;
    return {
      category: 'missing_column',
      code: storedCode ?? inferred.code ?? 'PGRST204',
      httpStatus: storedStatus ?? inferred.httpStatus ?? 400,
      isPermanent: true,
      wasReclassifiedFromLegacy: wasReclassified,
    };
  }

  // Para outros erros legados sem categoria (ou classificados como unknown), aproveita a inferência detalhada
  if (!storedCategory || storedCategory === 'unknown') {
    const resolvedCategory = inferred.category;
    return {
      category: resolvedCategory,
      code: storedCode ?? inferred.code ?? null,
      httpStatus: storedStatus ?? inferred.httpStatus ?? null,
      isPermanent: Boolean(input.lastErrorPermanent) || inferred.isPermanent,
      wasReclassifiedFromLegacy: resolvedCategory !== 'unknown' || Boolean(!storedCode && inferred.code),
    };
  }

  return {
    category: storedCategory,
    code: storedCode ?? inferred.code ?? null,
    httpStatus: storedStatus ?? inferred.httpStatus ?? null,
    isPermanent: Boolean(input.lastErrorPermanent),
    wasReclassifiedFromLegacy: false,
  };
}

export interface BooksSchemaProbeResult {
  available: boolean;
  checkedAt: string;
  table: 'public.books';
  column: 'book_format';
  code: string | null;
  httpStatus: number | null;
  reason: DetailedSyncErrorCategory | 'ok';
  message: string;
}

/**
 * Avalia de forma pura o resultado de uma consulta autenticada a `public.books(id, book_format)`.
 */
export function evaluateBooksSchemaProbeResult(
  error: unknown | null,
  checkedAt = new Date().toISOString(),
): BooksSchemaProbeResult {
  if (!error) {
    return {
      available: true,
      checkedAt,
      table: 'public.books',
      column: 'book_format',
      code: null,
      httpStatus: 200,
      reason: 'ok',
      message: 'Coluna public.books.book_format confirmada na API autenticada do Supabase.',
    };
  }

  const classified = classifyDetailedSyncError(error);
  return {
    available: false,
    checkedAt,
    table: 'public.books',
    column: 'book_format',
    code: classified.code ?? null,
    httpStatus: classified.httpStatus ?? null,
    reason: classified.category,
    message: classified.message,
  };
}

export interface BatchUpsertEntry<TItem, TRow> {
  item: TItem;
  row: TRow;
}

export interface BatchUpsertResult<TItem> {
  succeeded: TItem[];
  failed: Array<{ item: TItem; error: ClassifiedSyncError }>;
  aborted: boolean;
  batchCalls: number;
}

export interface BatchUpsertResponse {
  error: unknown | null;
  /**
   * Lista de IDs efetivamente confirmados pela resposta real do Supabase (`.select('id,user_id,...')`).
   * Quando fornecida, nenhum item é marcado como sincronizado se o seu ID não constar na confirmação do servidor.
   */
  confirmedIds?: string[] | null;
}

/**
 * Executa envio em lotes de tamanho controlado (`batchSize = 25`), com concorrência limitada,
 * confirmação real dos IDs devolvidos pelo Supabase e fallback automático por bisseção binária
 * quando ocorre erro de linha específica:
 * - Se um lote de 25 livros passa e o servidor confirma os 25 IDs → 1 única requisição HTTP confirma todos os 25!
 * - Se ocorre erro global (rede, sessão, coluna ausente, RLS de tabela) → evita 25 tentativas inúteis.
 * - Se ocorre erro específico de linha (constraint, PK duplicada, FK, serialização) → divide o lote
 *   recursivamente até isolar exatamente o(s) livro(s) inválido(s), garantindo que 1 registro inválido
 *   JAMAIS bloqueie os outros 346!
 */
export async function executeResilientBatchUpsert<TItem, TRow>(params: {
  entries: Array<BatchUpsertEntry<TItem, TRow>>;
  batchSize?: number;
  entityType: string;
  entityLabel: string;
  getEntryId?: (entry: BatchUpsertEntry<TItem, TRow>) => string;
  upsertRows: (rows: TRow[]) => Promise<BatchUpsertResponse>;
  onItemSucceeded?: (item: TItem) => Promise<void> | void;
  onItemFailed?: (item: TItem, error: ClassifiedSyncError) => Promise<void> | void;
  onProgress?: (event: SyncBatchProgressEvent) => void;
  isCancelled?: () => boolean;
}): Promise<BatchUpsertResult<TItem>> {
  const batchSize = Math.max(1, params.batchSize ?? SYNC_BATCH_SIZE);
  const total = params.entries.length;
  const succeeded: TItem[] = [];
  const failed: Array<{ item: TItem; error: ClassifiedSyncError }> = [];
  let aborted = false;
  let batchCalls = 0;

  if (total === 0) {
    return { succeeded, failed, aborted: false, batchCalls: 0 };
  }

  const chunks: Array<Array<BatchUpsertEntry<TItem, TRow>>> = [];
  for (let i = 0; i < total; i += batchSize) {
    chunks.push(params.entries.slice(i, i + batchSize));
  }

  const emitProgress = (batchIndex: number) => {
    const processed = succeeded.length + failed.length;
    params.onProgress?.({
      phase: 'push',
      entityType: params.entityType,
      processed,
      total,
      pushed: succeeded.length,
      failed: failed.length,
      batchIndex,
      totalBatches: chunks.length,
      message: `Sincronizando ${params.entityLabel} — ${processed} de ${total} registros processados.`,
    });
  };

  const processSlice = async (slice: Array<BatchUpsertEntry<TItem, TRow>>, batchIndex: number): Promise<void> => {
    if (slice.length === 0 || aborted || params.isCancelled?.()) return;

    let upsertError: unknown | null = null;
    let confirmedIds: string[] | null | undefined;
    try {
      batchCalls++;
      const res = await params.upsertRows(slice.map((entry) => entry.row));
      upsertError = res?.error ?? null;
      confirmedIds = res?.confirmedIds;
    } catch (thrown) {
      upsertError = thrown;
    }

    if (!upsertError) {
      const confirmedSet = Array.isArray(confirmedIds) ? new Set(confirmedIds) : null;
      for (const entry of slice) {
        if (confirmedSet !== null) {
          const expectedId =
            params.getEntryId?.(entry) ??
            ((entry.row as Record<string, unknown> | null)?.id as string | undefined) ??
            ((entry.item as Record<string, unknown> | null)?.entityId as string | undefined);
          if (!expectedId || !confirmedSet.has(expectedId)) {
            const unconfirmedErr: ClassifiedSyncError = {
              category: 'unknown',
              code: 'UNCONFIRMED_WRITE',
              httpStatus: null,
              rawMessage: `O Supabase não retornou confirmação de persistência para o registro ${expectedId ?? 'desconhecido'}.`,
              message: `Gravação não confirmada na resposta do Supabase para ${expectedId ?? 'registro'}. Item mantido na Outbox para segurança.`,
              isPermanent: false,
              isGlobalBatchError: false,
              shouldAbortRemaining: false,
            };
            failed.push({ item: entry.item, error: unconfirmedErr });
            await params.onItemFailed?.(entry.item, unconfirmedErr);
            continue;
          }
        }
        succeeded.push(entry.item);
        await params.onItemSucceeded?.(entry.item);
      }
      emitProgress(batchIndex);
      return;
    }

    const classified = classifyDetailedSyncError(upsertError);

    // Erro global de lote (rede, sessão expirada, coluna ausente ou RLS na tabela) ou lote unitário
    if (slice.length === 1 || classified.isGlobalBatchError) {
      for (const entry of slice) {
        failed.push({ item: entry.item, error: classified });
        await params.onItemFailed?.(entry.item, classified);
      }
      if (classified.shouldAbortRemaining) {
        aborted = true;
      }
      emitProgress(batchIndex);
      return;
    }

    // Erro de linha específica: bisseção binária para isolar rapidamente o(s) item(ns) problemático(s)
    const mid = Math.ceil(slice.length / 2);
    await processSlice(slice.slice(0, mid), batchIndex);
    if (!aborted && !params.isCancelled?.()) {
      await processSlice(slice.slice(mid), batchIndex);
    }
  };

  for (let batchIdx = 0; batchIdx < chunks.length; batchIdx++) {
    if (aborted || params.isCancelled?.()) break;
    await processSlice(chunks[batchIdx], batchIdx + 1);
  }

  return { succeeded, failed, aborted, batchCalls };
}

/**
 * Remove qualquer token, segredo ou string sensível antes de exibir ou copiar relatório técnico.
 */
export function sanitizeDiagnosticText(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, '[JWT_REDACTED]')
    .replace(/sb_secret_[A-Za-z0-9_\-]+/gi, '[SECRET_KEY_REDACTED]')
    .replace(/(access_token|refresh_token|client_secret|apikey|authorization)=([^&\s]+)/gi, '$1=[REDACTED]')
    .slice(0, 400);
}

export interface SanitizedErrorGroupInput {
  table: string;
  entityType: string;
  code: string | null;
  httpStatus: number | null;
  category: string;
  message: string;
  count: number;
  sampleEntityId: string;
  maxRetryCount: number;
  earliestNextRetryAt: string | null;
  isPermanent: boolean;
}

export function buildSanitizedSyncDiagnosticReport(params: {
  appVersion: string;
  buildId: string;
  environmentLabel: string;
  currentUrl: string;
  cloudConfigSource: string;
  isOnline: boolean;
  isAuthenticated: boolean;
  syncState: string;
  lastSyncedAt: string | null | undefined;
  pendingEligible: number;
  awaitingRetry: number;
  erroredCount: number;
  permanentErrorCount: number;
  booksPendingCount: number;
  booksSyncedCount: number;
  booksErroredCount: number;
  recoveredCount?: number;
  booksSchemaProbe?: BooksSchemaProbeResult | null;
  byEntityType: Record<string, number | undefined>;
  errorGroups: SanitizedErrorGroupInput[];
}): string {
  const report = {
    reportType: 'plano_teologico_sync_diagnostics',
    generatedAt: new Date().toISOString(),
    appVersion: params.appVersion,
    buildId: params.buildId,
    environment: params.environmentLabel,
    appUrl: sanitizeDiagnosticText(params.currentUrl),
    configSource: params.cloudConfigSource,
    networkOnline: params.isOnline,
    authenticated: params.isAuthenticated,
    syncState: params.syncState,
    lastFullSyncAt: params.lastSyncedAt ?? null,
    booksSchemaProbe: params.booksSchemaProbe
      ? {
          table: params.booksSchemaProbe.table,
          column: params.booksSchemaProbe.column,
          available: params.booksSchemaProbe.available,
          code: params.booksSchemaProbe.code,
          httpStatus: params.booksSchemaProbe.httpStatus,
          reason: params.booksSchemaProbe.reason,
          checkedAt: params.booksSchemaProbe.checkedAt,
          message: sanitizeDiagnosticText(params.booksSchemaProbe.message),
        }
      : null,
    summary: {
      pendingEligible: params.pendingEligible,
      awaitingRetry: params.awaitingRetry,
      erroredCount: params.erroredCount,
      permanentErrorCount: params.permanentErrorCount,
      recoveredCount: params.recoveredCount ?? 0,
      booksPendingCount: params.booksPendingCount,
      booksSyncedCount: params.booksSyncedCount,
      booksErroredCount: params.booksErroredCount,
      byEntityType: params.byEntityType,
    },
    errorGroups: params.errorGroups.map((group) => ({
      table: group.table,
      entityType: group.entityType,
      code: group.code ?? 'N/A',
      httpStatus: group.httpStatus,
      category: group.category,
      count: group.count,
      isPermanent: group.isPermanent,
      maxRetryCount: group.maxRetryCount,
      earliestNextRetryAt: group.earliestNextRetryAt,
      sampleEntityId: sanitizeDiagnosticText(group.sampleEntityId),
      firstRepresentativeError: sanitizeDiagnosticText(group.message),
    })),
    privacyNotice:
      'Relatório sanitizado automaticamente: não contém tokens de acesso, chaves secretas, senhas, anotações privadas ou entradas do diário devocional.',
  };
  return JSON.stringify(report, null, 2);
}
