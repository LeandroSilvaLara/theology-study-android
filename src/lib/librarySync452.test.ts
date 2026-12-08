import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SYNC_BATCH_SIZE,
  buildNormalizedSeedBookRecord,
  buildSanitizedSyncDiagnosticReport,
  classifyDetailedSyncError,
  executeResilientBatchUpsert,
  normalizeBookRecordForSync,
  sanitizeIsoTimestampOrNull,
  validateBookUpsertRowForPostgres,
  type LibraryImportSeedItem,
  type PostgresBookUpsertRow,
  type SyncBatchProgressEvent,
} from './bookSyncNormalizer';
import { classifyOutboxItems, type BookRecord, type SyncOutboxItem } from './db';
import { buildBookUpsertRow } from './supabase';

const REAL_SEED_BOOKS = JSON.parse(
  fs.readFileSync(path.resolve('src/data/libraryImportSeed.json'), 'utf8'),
) as LibraryImportSeedItem[];

const WILLIAM_USER_ID = 'william-1111-4111-8111-111111111111';
const LEANDRO_USER_ID = 'leandro-2222-4222-8222-222222222222';

test('Hotfix 4.5.2: ALL 347 real books from libraryImportSeed.json normalize cleanly and satisfy every PostgreSQL public.books constraint', () => {
  assert.equal(REAL_SEED_BOOKS.length, 347, 'libraryImportSeed.json must contain all 347 real books');

  const nowIso = '2026-12-08T12:00:00.000Z';
  const seenIds = new Set<string>();
  const failures: Array<{ index: number; id: string; title: string; issues: string[] }> = [];

  for (const [idx, seedItem] of REAL_SEED_BOOKS.entries()) {
    const record = buildNormalizedSeedBookRecord(seedItem, idx, WILLIAM_USER_ID, nowIso);
    assert.ok(!seenIds.has(record.id), `Duplicate deterministic book id detected: ${record.id}`);
    seenIds.add(record.id);

    // Original metadata must be preserved losslessly locally
    assert.equal(record.technicalMetadata?.importSource, 'library_import_seed');
    assert.equal(record.technicalMetadata?.seedIndex, String(idx + 1));

    const pgRow = buildBookUpsertRow(record, WILLIAM_USER_ID, 1, null);
    const issues = validateBookUpsertRowForPostgres(pgRow as unknown as Record<string, unknown>);
    if (issues.length > 0) {
      failures.push({ index: idx, id: record.id, title: record.title, issues });
    }
  }

  assert.equal(failures.length, 0, `Invalid seed books found: ${JSON.stringify(failures.slice(0, 5))}`);
  assert.equal(seenIds.size, 347);
});

test('Hotfix 4.5.2: Edge-case book payloads (empty timestamps, invalid dates, out-of-range years/pages, NUL bytes) normalize without data loss', () => {
  const dirtyBook: BookRecord = {
    id: 'book-dirty-1',
    scope: WILLIAM_USER_ID,
    title: '  Teologia Sistemática\u0000  ',
    author: '  Louis Berkhof  ',
    publisher: 'Cultura Cristã',
    edition: '2ª',
    publicationYear: 999, // fora da faixa 1400..2100
    isbn: '978-85-7622-000-0',
    totalPages: -50, // inválido (> 0)
    language: 'Português',
    category: 'Teologia sistemática',
    description: 'Teste de normalização',
    coverUrl: '',
    referenceUrl: '',
    notes: 'Anotação pessoal com\u0000controle',
    formats: ['kindle', 'physical'],
    chapters: ['Cap 1', '', 'Cap 2\u0000'],
    readingStatus: 'Lendo' as BookRecord['readingStatus'],
    pagesRead: -3,
    chaptersCompleted: 2,
    startedAt: '', // string vazia que causaria 22007 no timestamptz
    completedAt: 'data-invalida-nao-iso',
    readingHistory: [{ date: '2026-12-08', pagesRead: 25, chaptersCompleted: 1, note: 'OK' }],
    favorite: true,
    archived: false,
    origin: 'custom',
    officialBookId: null,
    createdAt: '2026-12-08',
    updatedAt: '2026-12-08',
    version: 3,
    deletedAt: '',
  };

  const normalized = normalizeBookRecordForSync(dirtyBook, '2026-12-08T12:00:00.000Z');
  assert.equal(normalized.title, 'Teologia Sistemática');
  assert.equal(normalized.author, 'Louis Berkhof');
  assert.equal(normalized.publicationYear, null);
  assert.equal(normalized.technicalMetadata?.originalPublicationYear, '999');
  assert.equal(normalized.totalPages, null);
  assert.equal(normalized.technicalMetadata?.originalTotalPages, '-50');
  assert.equal(normalized.readingStatus, 'Em andamento');
  assert.equal(normalized.format, 'Kindle');
  assert.equal(normalized.startedAt, null);
  assert.equal(normalized.completedAt, null);
  assert.equal(normalized.technicalMetadata?.originalCompletedAt, 'data-invalida-nao-iso');
  assert.equal(normalized.deletedAt, null);
  assert.deepEqual(normalized.chapters, ['Cap 1', 'Cap 2']);
  assert.equal(sanitizeIsoTimestampOrNull('2026-12-08'), '2026-12-08T00:00:00.000Z');

  const pgRow = buildBookUpsertRow(normalized, WILLIAM_USER_ID, 3, null);
  assert.deepEqual(validateBookUpsertRowForPostgres(pgRow as unknown as Record<string, unknown>), []);
});

test('Hotfix 4.5.2: William scenario — 347 books push in 14 batches of 25 with live progress, multi-user isolation (William + Leandro), update, delete, and second-device pull', async () => {
  const nowIso = '2026-12-08T13:00:00.000Z';

  // In-memory PostgreSQL public.books simulator enforcing composite PK (user_id, id), RLS, and constraints
  const remoteBooksTable = new Map<string, PostgresBookUpsertRow>();
  const upsertSimulatedPostgres = async (authUid: string, rows: PostgresBookUpsertRow[]) => {
    for (const row of rows) {
      if (row.user_id !== authUid) {
        return { error: { code: '42501', status: 403, message: 'new row violates row-level security policy for table "books"' } };
      }
      const issues = validateBookUpsertRowForPostgres(row as unknown as Record<string, unknown>);
      if (issues.length > 0) {
        return { error: { code: '23514', status: 400, message: issues.join('; ') } };
      }
    }
    for (const row of rows) {
      remoteBooksTable.set(`${row.user_id}::${row.id}`, row);
    }
    return { error: null };
  };

  // 1. William pushes all 347 real books in batches of 25
  const williamEntries = REAL_SEED_BOOKS.map((item, idx) => {
    const rec = buildNormalizedSeedBookRecord(item, idx, WILLIAM_USER_ID, nowIso);
    return { item: rec.id, row: buildBookUpsertRow(rec, WILLIAM_USER_ID, 1, null) };
  });

  const progressEvents: SyncBatchProgressEvent[] = [];
  const williamRes = await executeResilientBatchUpsert({
    entries: williamEntries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: (rows) => upsertSimulatedPostgres(WILLIAM_USER_ID, rows),
    onProgress: (ev) => progressEvents.push(ev),
  });

  assert.equal(williamRes.succeeded.length, 347);
  assert.equal(williamRes.failed.length, 0);
  assert.equal(williamRes.aborted, false);
  assert.equal(williamRes.batchCalls, Math.ceil(347 / 25)); // 14 batch HTTP requests instead of 347!
  assert.equal(progressEvents.length, 14);
  assert.equal(progressEvents[progressEvents.length - 1].processed, 347);
  assert.equal(
    progressEvents[progressEvents.length - 1].message,
    'Sincronizando sua biblioteca — 347 de 347 registros processados.',
  );

  // 2. Leandro ALSO pushes the exact same 347 seed books — zero PK collision, strict user isolation!
  const leandroEntries = REAL_SEED_BOOKS.map((item, idx) => {
    const rec = buildNormalizedSeedBookRecord(item, idx, LEANDRO_USER_ID, nowIso);
    return { item: rec.id, row: buildBookUpsertRow(rec, LEANDRO_USER_ID, 1, null) };
  });

  const leandroRes = await executeResilientBatchUpsert({
    entries: leandroEntries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: (rows) => upsertSimulatedPostgres(LEANDRO_USER_ID, rows),
  });

  assert.equal(leandroRes.succeeded.length, 347);
  assert.equal(leandroRes.failed.length, 0);
  assert.equal(remoteBooksTable.size, 694);

  // 3. William edits book #1 and soft-deletes book #2, then a 2nd device pulls ONLY William's rows
  const editedBook = {
    ...williamEntries[0].row,
    reading_status: 'Em andamento' as const,
    pages_read: 42,
    version: 2,
    updated_at: '2026-12-08T13:10:00.000Z',
  };
  const deletedBook = {
    ...williamEntries[1].row,
    deleted_at: '2026-12-08T13:11:00.000Z',
    version: 2,
    updated_at: '2026-12-08T13:11:00.000Z',
  };
  const mutationRes = await upsertSimulatedPostgres(WILLIAM_USER_ID, [editedBook, deletedBook]);
  assert.equal(mutationRes.error, null);

  const secondDeviceWilliamRows = Array.from(remoteBooksTable.values()).filter((r) => r.user_id === WILLIAM_USER_ID);
  assert.equal(secondDeviceWilliamRows.length, 347);
  assert.equal(secondDeviceWilliamRows.find((r) => r.id === editedBook.id)?.pages_read, 42);
  assert.equal(secondDeviceWilliamRows.find((r) => r.id === deletedBook.id)?.deleted_at, '2026-12-08T13:11:00.000Z');
  assert.equal(
    secondDeviceWilliamRows.every((r) => r.user_id === WILLIAM_USER_ID),
    true,
    'Second device pull must never leak Leandro records into William account',
  );
});

test('Hotfix 4.5.2: Batch bisection isolates 1 invalid book so the remaining 346 books succeed without blocking', async () => {
  const nowIso = '2026-12-08T13:00:00.000Z';
  const entries = REAL_SEED_BOOKS.map((item, idx) => {
    const rec = buildNormalizedSeedBookRecord(item, idx, WILLIAM_USER_ID, nowIso);
    return { item: rec.id, row: buildBookUpsertRow(rec, WILLIAM_USER_ID, 1, null) };
  });

  const poisonedId = entries[137].item;

  const res = await executeResilientBatchUpsert({
    entries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: async (rows) => {
      if (rows.some((r) => r.id === poisonedId)) {
        return {
          error: {
            code: '23514',
            status: 400,
            message: 'new row for relation "books" violates check constraint "books_reading_status_check"',
          },
        };
      }
      return { error: null };
    },
  });

  assert.equal(res.succeeded.length, 346);
  assert.equal(res.failed.length, 1);
  assert.equal(res.failed[0].item, poisonedId);
  assert.equal(res.failed[0].error.code, '23514');
  assert.equal(res.failed[0].error.category, 'invalid_constraint');
  assert.equal(res.failed[0].error.isPermanent, true);
  assert.equal(res.aborted, false);
});

test('Hotfix 4.5.2: Global schema error (PGRST204) aborts cleanly in 1 request and offline interruption resumes seamlessly from remaining items', async () => {
  const nowIso = '2026-12-08T13:00:00.000Z';
  const entries = REAL_SEED_BOOKS.map((item, idx) => {
    const rec = buildNormalizedSeedBookRecord(item, idx, WILLIAM_USER_ID, nowIso);
    return { item: rec.id, row: buildBookUpsertRow(rec, WILLIAM_USER_ID, 1, null) };
  });

  // Scenario A: Missing column PGRST204 — must NOT send 347 individual failing requests!
  const schemaFailRes = await executeResilientBatchUpsert({
    entries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: async () => ({
      error: {
        code: 'PGRST204',
        status: 400,
        message: "Could not find the 'book_format' column of 'books' in the schema cache",
      },
    }),
  });
  assert.equal(schemaFailRes.aborted, true);
  assert.equal(schemaFailRes.batchCalls, 1);
  assert.equal(schemaFailRes.failed[0].error.category, 'missing_column');
  assert.equal(schemaFailRes.failed[0].error.isPermanent, true);

  // Scenario B: Network drops on batch 5 after 100 books succeed -> resume pushes remaining 247
  const persisted = new Set<string>();
  let callNum = 0;
  const firstRun = await executeResilientBatchUpsert({
    entries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: async (rows) => {
      callNum++;
      if (callNum === 5) {
        return { error: new Error('TypeError: Failed to fetch') };
      }
      for (const r of rows) persisted.add(r.id);
      return { error: null };
    },
  });

  assert.equal(firstRun.succeeded.length, 100);
  assert.equal(firstRun.aborted, true);
  assert.equal(persisted.size, 100);

  const remainingEntries = entries.filter((e) => !persisted.has(e.item));
  assert.equal(remainingEntries.length, 247);

  const resumeRun = await executeResilientBatchUpsert({
    entries: remainingEntries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: async (rows) => {
      for (const r of rows) persisted.add(r.id);
      return { error: null };
    },
  });
  assert.equal(resumeRun.succeeded.length, 247);
  assert.equal(resumeRun.failed.length, 0);
  assert.equal(persisted.size, 347);
});

test('Hotfix 4.5.2: Outbox audit groups all 347 errors, prevents permanent-error auto-loop, and technical report strips secrets/tokens', () => {
  const nowIso = '2026-12-08T14:00:00.000Z';
  const items: SyncOutboxItem[] = REAL_SEED_BOOKS.map((item, idx) => ({
    id: `${WILLIAM_USER_ID}:book:seed-lib-${String(idx + 1).padStart(3, '0')}`,
    scope: WILLIAM_USER_ID,
    entityType: 'book',
    entityId: `seed-lib-${String(idx + 1).padStart(3, '0')}`,
    payload: { source: 'library_import_seed', title: item.title },
    version: 1,
    deletedAt: null,
    isPrivateContent: false,
    retryCount: 1,
    nextRetryAt: null,
    lastError: "Coluna ausente ou schema desatualizado no Supabase (PGRST204): Could not find the 'book_format' column",
    lastErrorCode: 'PGRST204',
    lastErrorStatus: 400,
    lastErrorCategory: 'missing_column',
    lastErrorTable: 'books',
    lastErrorPermanent: true,
    updatedAt: nowIso,
    syncedAt: null,
  }));

  const audit = classifyOutboxItems(items, { allowPrivateNotesSync: false, allowJournalSync: false }, Date.parse(nowIso), 347);
  assert.equal(audit.booksPendingCount, 347);
  assert.equal(audit.booksErroredCount, 347);
  assert.equal(audit.booksSyncedCount, 0);
  assert.equal(audit.permanentErrorCount, 347);
  assert.equal(audit.eligibleNowCount, 0, 'Permanent errors must NOT stay in eligibleNowCount to prevent infinite retry loops');
  assert.equal(audit.awaitingRetryCount, 347);
  assert.equal(audit.errorGroups.length, 1);
  assert.equal(audit.errorGroups[0].table, 'books');
  assert.equal(audit.errorGroups[0].code, 'PGRST204');
  assert.equal(audit.errorGroups[0].httpStatus, 400);
  assert.equal(audit.errorGroups[0].count, 347);

  // Verify error classifier covers duplicate_key (23505) and serialization
  assert.equal(classifyDetailedSyncError({ code: '23505', message: 'duplicate key value violates unique constraint "books_pkey"' }).category, 'duplicate_key');
  assert.equal(classifyDetailedSyncError(new TypeError('Do not know how to serialize a BigInt in JSON')).category, 'serialization');

  // Verify sanitized technical report strips JWTs, Bearer tokens, and secret keys
  const reportText = buildSanitizedSyncDiagnosticReport({
    appVersion: '4.5.2',
    buildId: '4.5.2-sync-recovery',
    environmentLabel: 'Produção',
    currentUrl: 'https://app.example.com/?access_token=supersecret123',
    cloudConfigSource: 'FALLBACK',
    isOnline: true,
    isAuthenticated: true,
    syncState: 'partial',
    lastSyncedAt: null,
    pendingEligible: 0,
    awaitingRetry: 347,
    erroredCount: 347,
    permanentErrorCount: 347,
    booksPendingCount: 347,
    booksSyncedCount: 0,
    booksErroredCount: 347,
    byEntityType: audit.byEntityType,
    errorGroups: [
      {
        ...audit.errorGroups[0],
        message: 'Erro com Bearer secret_bearer_token_999 e eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature12345 e sb_secret_leak999',
      },
    ],
  });

  assert.equal(reportText.includes('secret_bearer_token_999'), false);
  assert.equal(reportText.includes('eyJhbGciOiJIUzI1NiJ9'), false);
  assert.equal(reportText.includes('sb_secret_leak999'), false);
  assert.equal(reportText.includes('supersecret123'), false);
  assert.ok(reportText.includes('[REDACTED]'));
  assert.ok(reportText.includes('4.5.2-sync-recovery'));
  assert.ok(reportText.includes('PGRST204'));
});

test('Hotfix 4.5.2: SQL migration v6 exists, is transactional, idempotent, enforces composite PK (user_id, id), book_format, RLS, and PostgREST reload', () => {
  const sqlV6 = fs.readFileSync(
    path.resolve('supabase/migrations/202612080001_books_sync_v452_recovery.sql'),
    'utf8',
  );
  assert.ok(sqlV6.includes('begin;'));
  assert.ok(sqlV6.includes('commit;'));
  assert.ok(sqlV6.includes('add column if not exists book_format'));
  assert.ok(sqlV6.includes("'Lista de desejos'"));
  assert.ok(sqlV6.includes('add primary key (user_id, id)'));
  assert.ok(sqlV6.includes('enable row level security'));
  assert.ok(sqlV6.includes('force row level security'));
  assert.ok(sqlV6.includes('auth.uid() = user_id'));
  assert.ok(sqlV6.includes("notify pgrst, 'reload schema'"));
});
