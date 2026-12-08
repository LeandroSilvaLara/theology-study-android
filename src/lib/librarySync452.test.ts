import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SYNC_BATCH_SIZE,
  buildNormalizedSeedBookRecord,
  buildSanitizedSyncDiagnosticReport,
  classifyDetailedSyncError,
  evaluateBooksSchemaProbeResult,
  executeResilientBatchUpsert,
  normalizeBookRecordForSync,
  resolveHistoricalOutboxErrorMetadata,
  sanitizeIsoTimestampOrNull,
  validateBookUpsertRowForPostgres,
  type LibraryImportSeedItem,
  type PostgresBookUpsertRow,
  type SyncBatchProgressEvent,
} from './bookSyncNormalizer';
import {
  buildReactivatedOutboxItems,
  buildReclassifiedLegacyOutboxItems,
  classifyOutboxItems,
  type BookRecord,
  type SyncOutboxItem,
} from './db';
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

test('Hotfix 4.5.2 Outbox Recovery: reclassifies 197 legacy unknown + 150 missing_column errors to missing_column (PGRST204) and reactivates all 347 records preserving id, scope, payload, version, and updatedAt', () => {
  // Exact reproduction of William's diagnostic state:
  // 197 historical errors without PGRST204 code (classified as unknown) + 150 missing_column permanent errors
  const legacyMsgGeneric = 'Could not find the column in the schema cache';
  const legacyMsgExact = "Could not find the 'book_format' column of 'books' in the schema cache";

  const genericResolved = resolveHistoricalOutboxErrorMetadata({
    lastError: legacyMsgGeneric,
    lastErrorCategory: 'unknown',
    lastErrorCode: null,
    lastErrorPermanent: false,
  });
  assert.equal(genericResolved.category, 'missing_column');
  assert.equal(genericResolved.code, 'PGRST204');
  assert.equal(genericResolved.isPermanent, true);
  assert.equal(genericResolved.wasReclassifiedFromLegacy, true);

  const originalOutbox: SyncOutboxItem[] = REAL_SEED_BOOKS.map((item, idx) => {
    const isLegacyUnknown = idx < 197;
    const updatedAt = `2026-12-08T10:${String(Math.floor(idx / 60)).padStart(2, '0')}:${String(idx % 60).padStart(2, '0')}.000Z`;
    const bookRecord = buildNormalizedSeedBookRecord(item, idx, WILLIAM_USER_ID, updatedAt);
    return {
      id: `${WILLIAM_USER_ID}:book:${bookRecord.id}`,
      scope: WILLIAM_USER_ID,
      entityType: 'book',
      entityId: bookRecord.id,
      academicPlanId: null,
      payload: { operation: 'upsert', source: 'library_import_seed', seedIndex: idx + 1 },
      version: (idx % 3) + 1,
      deletedAt: null,
      isPrivateContent: false,
      retryCount: isLegacyUnknown ? 2 : 1,
      nextRetryAt: isLegacyUnknown ? '2026-12-08T14:30:00.000Z' : null,
      lastError: isLegacyUnknown
        ? idx % 2 === 0
          ? legacyMsgExact
          : legacyMsgGeneric
        : `Coluna ausente ou schema desatualizado no Supabase (PGRST204): ${legacyMsgExact}`,
      lastErrorCode: isLegacyUnknown ? null : 'PGRST204',
      lastErrorStatus: isLegacyUnknown ? null : 400,
      lastErrorCategory: isLegacyUnknown ? 'unknown' : 'missing_column',
      lastErrorTable: isLegacyUnknown ? null : 'books',
      lastErrorPermanent: !isLegacyUnknown,
      updatedAt,
      syncedAt: null,
    };
  });

  // 1. Audit immediately collapses all 347 (197 legacy + 150 permanent) into ONE missing_column / PGRST204 group (0 unknown)
  const auditBeforeFix = classifyOutboxItems(
    originalOutbox,
    { allowPrivateNotesSync: false, allowJournalSync: false },
    Date.parse('2026-12-08T14:00:00.000Z'),
    347,
  );
  assert.equal(auditBeforeFix.booksPendingCount, 347);
  assert.equal(auditBeforeFix.booksSyncedCount, 0);
  assert.equal(auditBeforeFix.booksErroredCount, 347);
  assert.equal(auditBeforeFix.permanentErrorCount, 347);
  assert.equal(auditBeforeFix.eligibleNowCount, 0);
  assert.equal(auditBeforeFix.errorGroups.length, 1);
  assert.equal(auditBeforeFix.errorGroups[0].category, 'missing_column');
  assert.equal(auditBeforeFix.errorGroups[0].code, 'PGRST204');
  assert.equal(auditBeforeFix.errorGroups[0].count, 347);

  // 2. Reclassification upgrades strictly the 197 legacy items in-place without mutating core identity/metadata
  const reclassified = buildReclassifiedLegacyOutboxItems(originalOutbox);
  assert.equal(reclassified.length, 197);
  for (const upgraded of reclassified) {
    const before = originalOutbox.find((x) => x.id === upgraded.id)!;
    assert.equal(upgraded.id, before.id);
    assert.equal(upgraded.scope, before.scope);
    assert.deepEqual(upgraded.payload, before.payload);
    assert.equal(upgraded.version, before.version);
    assert.equal(upgraded.updatedAt, before.updatedAt);
    assert.equal(upgraded.lastErrorCategory, 'missing_column');
    assert.equal(upgraded.lastErrorCode, 'PGRST204');
    assert.equal(upgraded.lastErrorPermanent, true);
  }

  // 3. Schema probe before fix reports unavailable (PGRST204), after fix reports available (HTTP 200)
  const probeBeforeFix = evaluateBooksSchemaProbeResult({
    code: 'PGRST204',
    status: 400,
    message: legacyMsgExact,
  });
  assert.equal(probeBeforeFix.available, false);
  assert.equal(probeBeforeFix.reason, 'missing_column');
  assert.equal(probeBeforeFix.code, 'PGRST204');

  const probeAfterFix = evaluateBooksSchemaProbeResult(null);
  assert.equal(probeAfterFix.available, true);
  assert.equal(probeAfterFix.reason, 'ok');
  assert.equal(probeAfterFix.httpStatus, 200);

  // 4. Explicit reactivation after schema fix recovers all 347 records in-place WITHOUT recreating or duplicating
  const plan = buildReactivatedOutboxItems(originalOutbox, { includePermanent: true });
  assert.equal(plan.recoveredCount, 347);
  assert.equal(plan.recoveredBookCount, 347);
  assert.equal(plan.toUpdate.length, 347);
  assert.equal(new Set(plan.toUpdate.map((i) => i.id)).size, 347, 'Zero duplicate Outbox IDs');

  for (let i = 0; i < 347; i++) {
    const before = originalOutbox[i];
    const after = plan.toUpdate[i];
    assert.equal(after.id, before.id);
    assert.equal(after.scope, before.scope);
    assert.equal(after.entityType, before.entityType);
    assert.equal(after.entityId, before.entityId);
    assert.deepEqual(after.payload, before.payload);
    assert.equal(after.version, before.version);
    assert.equal(after.updatedAt, before.updatedAt);
    assert.equal(after.syncedAt, null);
    assert.equal(after.lastErrorPermanent, false);
    assert.equal(after.lastError, null);
    assert.equal(after.nextRetryAt, null);
  }
});

test('Hotfix 4.5.2 Outbox Recovery: requires real Supabase row confirmation (confirmedIds), reprocesses 347 books in 14 batches, stays idempotent, and recovers on 2nd device', async () => {
  const nowIso = '2026-12-08T14:15:00.000Z';
  const books = REAL_SEED_BOOKS.map((item, idx) =>
    buildNormalizedSeedBookRecord(item, idx, WILLIAM_USER_ID, nowIso),
  );
  const outboxMap = new Map<string, SyncOutboxItem>();
  for (const book of books) {
    const item: SyncOutboxItem = {
      id: `${WILLIAM_USER_ID}:book:${book.id}`,
      scope: WILLIAM_USER_ID,
      entityType: 'book',
      entityId: book.id,
      payload: { operation: 'upsert', source: 'library_import_seed' },
      version: book.version,
      deletedAt: null,
      isPrivateContent: false,
      retryCount: 1,
      nextRetryAt: null,
      lastError: null,
      lastErrorCode: null,
      lastErrorStatus: null,
      lastErrorCategory: null,
      lastErrorTable: null,
      lastErrorPermanent: false,
      updatedAt: book.updatedAt,
      syncedAt: null,
    };
    outboxMap.set(item.id, item);
  }

  // A. Verify unconfirmed server response NEVER marks a missing ID as synced
  const sampleEntries = books.slice(0, 5).map((book) => ({
    item: outboxMap.get(`${WILLIAM_USER_ID}:book:${book.id}`)!,
    row: buildBookUpsertRow(book, WILLIAM_USER_ID, book.version, null),
  }));
  const partialConfirmRes = await executeResilientBatchUpsert({
    entries: sampleEntries,
    batchSize: 5,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: async (rows) => ({
      error: null,
      // Server omits the 3rd row ID from response
      confirmedIds: rows.filter((_, idx) => idx !== 2).map((r) => r.id),
    }),
  });
  assert.equal(partialConfirmRes.succeeded.length, 4);
  assert.equal(partialConfirmRes.failed.length, 1);
  assert.equal(partialConfirmRes.failed[0].item.entityId, sampleEntries[2].item.entityId);
  assert.equal(partialConfirmRes.failed[0].error.code, 'UNCONFIRMED_WRITE');

  // B. Full 347-book controlled batch recovery with real server-confirmed persistence in remote Postgres map
  const remoteBooks = new Map<string, PostgresBookUpsertRow>();
  const allEntries = books.map((book) => ({
    item: outboxMap.get(`${WILLIAM_USER_ID}:book:${book.id}`)!,
    row: buildBookUpsertRow(book, WILLIAM_USER_ID, book.version, null),
  }));

  const fullRun = await executeResilientBatchUpsert({
    entries: allEntries,
    batchSize: SYNC_BATCH_SIZE,
    entityType: 'book',
    entityLabel: 'sua biblioteca',
    upsertRows: async (rows) => {
      const confirmedIds: string[] = [];
      for (const row of rows) {
        assert.equal(validateBookUpsertRowForPostgres(row as unknown as Record<string, unknown>).length, 0);
        remoteBooks.set(`${row.user_id}::${row.id}`, row);
        confirmedIds.push(row.id);
      }
      return { error: null, confirmedIds };
    },
    onItemSucceeded: (item) => {
      const current = outboxMap.get(item.id)!;
      outboxMap.set(item.id, { ...current, syncedAt: '2026-12-08T14:16:00.000Z', lastError: null });
    },
  });

  assert.equal(fullRun.batchCalls, Math.ceil(347 / SYNC_BATCH_SIZE), '347 books processed in exactly 14 batches of 25');
  assert.equal(fullRun.succeeded.length, 347);
  assert.equal(fullRun.failed.length, 0);
  assert.equal(remoteBooks.size, 347);

  // C. Sync Center indicators reflect 347 synced, 0 pending, 0 errors
  const auditAfterSync = classifyOutboxItems(
    Array.from(outboxMap.values()),
    { allowPrivateNotesSync: false, allowJournalSync: false },
    Date.parse('2026-12-08T14:16:05.000Z'),
    347,
  );
  assert.equal(auditAfterSync.booksSyncedCount, 347);
  assert.equal(auditAfterSync.booksPendingCount, 0);
  assert.equal(auditAfterSync.booksErroredCount, 0);
  assert.equal(auditAfterSync.totalUnsynced, 0);

  // D. Idempotency check: re-running recovery plan on synced Outbox produces 0 reactivations & 0 duplicates
  const replayPlan = buildReactivatedOutboxItems(Array.from(outboxMap.values()), { includePermanent: true });
  assert.equal(replayPlan.recoveredCount, 0);
  assert.equal(remoteBooks.size, 347);

  // E. Second device signed in with William's Google account retrieves all 347 persisted books cleanly
  const device2Pulled = Array.from(remoteBooks.values()).filter((row) => row.user_id === WILLIAM_USER_ID);
  assert.equal(device2Pulled.length, 347);
  assert.ok(device2Pulled.every((row) => row.book_format === 'Kindle' || row.book_format === 'Físico' || row.book_format === 'Digital'));
});

