import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildUnifiedLibraryCatalog,
  computeBookReadingPercent,
  computeBackoffMs,
  resolveSyncConflict,
} from './planEngine';
import type { BookRecord } from './db';

test('computeBookReadingPercent returns 0 for Lista de desejos and honest page/chapter ratio otherwise', () => {
  assert.equal(computeBookReadingPercent({ readingStatus: 'Lista de desejos', totalPages: 300, pagesRead: 120 }), 0);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Em andamento', totalPages: 200, pagesRead: 50 }), 25);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Em andamento', totalPages: null, pagesRead: null }), null);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Concluído', totalPages: null, pagesRead: null }), 100);
});

test('buildUnifiedLibraryCatalog preserves format (Físico, Digital, Kindle) and Lista de desejos', () => {
  const customBook: BookRecord = {
    id: 'book-custom-kindle-1',
    scope: 'local',
    title: 'Dogmática Reformada',
    author: 'Herman Bavinck',
    publisher: 'Cultura Cristã',
    edition: '1ª',
    publicationYear: 2012,
    isbn: '978-85-7622-000-0',
    totalPages: 640,
    language: 'Português',
    category: 'Teologia Sistemática',
    description: 'Volume 1',
    coverUrl: '',
    referenceUrl: '',
    notes: '',
    chapters: [],
    format: 'Kindle',
    readingStatus: 'Lista de desejos',
    pagesRead: 0,
    chaptersCompleted: 0,
    startedAt: null,
    completedAt: null,
    readingHistory: [],
    favorite: true,
    archived: false,
    origin: 'custom',
    officialBookId: null,
    createdAt: '2026-12-07T10:00:00.000Z',
    updatedAt: '2026-12-07T10:00:00.000Z',
    version: 1,
    deletedAt: null,
  };

  const catalog = buildUnifiedLibraryCatalog({
    officialBooks: [],
    customBooks: [customBook],
    records: {},
    favoriteBookIds: new Set<string>(),
  });
  assert.equal(catalog.length, 1);
  assert.equal(catalog[0].format, 'Kindle');
  assert.equal(catalog[0].readingStatus, 'Lista de desejos');
  assert.equal(catalog[0].readingPercent, 0);
});

test('resolveSyncConflict uses deterministic version-first then UTC timestamp tiebreak', () => {
  assert.equal(
    resolveSyncConflict(
      { id: 'rec-1', version: 2, updatedAt: '2026-12-07T08:00:00.000Z' },
      { id: 'rec-1', version: 1, updatedAt: '2026-12-07T12:00:00.000Z' },
    )?.winner,
    'local',
  );
  assert.equal(
    resolveSyncConflict(
      { id: 'rec-1', version: 2, updatedAt: '2026-12-07T08:00:00.000Z' },
      { id: 'rec-1', version: 3, updatedAt: '2026-12-07T07:00:00.000Z' },
    )?.winner,
    'remote',
  );
  assert.equal(
    resolveSyncConflict(
      { id: 'rec-1', version: 2, updatedAt: '2026-12-07T08:00:00.000Z' },
      { id: 'rec-1', version: 2, updatedAt: '2026-12-07T09:00:00.000Z' },
    )?.winner,
    'remote',
  );
});

test('computeBackoffMs grows exponentially and caps at 30 minutes', () => {
  assert.equal(computeBackoffMs(0), 5000);
  assert.equal(computeBackoffMs(1), 10000);
  assert.equal(computeBackoffMs(2), 20000);
  assert.equal(computeBackoffMs(12), 1800000);
});

test('Web and Android sync contracts target identical composite PK on_conflict=user_id,id and v4 tables', () => {
  const webSupabase = fs.readFileSync(path.resolve('src/lib/supabase.ts'), 'utf8');
  const androidGateway = fs.readFileSync(
    path.resolve('android/core/database/src/main/java/br/com/planoteologico2027/core/database/sync/CloudSyncGateway.kt'),
    'utf8',
  );
  const pgV4 = fs.readFileSync(
    path.resolve('supabase/migrations/202612070001_multiuser_pk_and_book_format.sql'),
    'utf8',
  );

  for (const table of ['academic_plans', 'subjects', 'books', 'subject_books', 'custom_lessons', 'custom_assignments']) {
    assert.ok(webSupabase.includes(`from('${table}')`), `Web supabase.ts must sync ${table}`);
    assert.ok(androidGateway.includes(`/rest/v1/${table}?on_conflict=user_id,id`), `Android CloudSyncGateway must sync ${table} with user_id,id`);
    assert.ok(pgV4.includes(`alter table public.${table} add primary key (user_id, id)`), `SQL v4 must set composite PK (user_id, id) on ${table}`);
  }
  assert.ok(webSupabase.includes("onConflict: 'user_id,id'"), 'Web supabase.ts must use composite onConflict user_id,id');
  assert.ok(webSupabase.includes('book_format'), 'Web supabase.ts must sync book_format');
  assert.ok(androidGateway.includes('book_format'), 'Android CloudSyncGateway must sync book_format');
  assert.ok(pgV4.includes('book_format'), 'SQL v4 migration must add book_format column');
});
