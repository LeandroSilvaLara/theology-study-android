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
  // Also verify 7th & 8th tables: user_progress + user_profiles on both Web and Android
  assert.ok(webSupabase.includes("from('user_progress')"), 'Web supabase.ts must sync user_progress');
  assert.ok(webSupabase.includes("from('user_profiles')"), 'Web supabase.ts must sync user_profiles');
  assert.ok(androidGateway.includes('/rest/v1/user_progress?on_conflict=user_id,entity_type,entity_id'), 'Android must sync user_progress');
  assert.ok(androidGateway.includes('/rest/v1/user_profiles?on_conflict=user_id'), 'Android must sync user_profiles');
  assert.ok(webSupabase.includes("onConflict: 'user_id,id'"), 'Web supabase.ts must use composite onConflict user_id,id');
  assert.ok(webSupabase.includes('book_format'), 'Web supabase.ts must sync book_format');
  assert.ok(androidGateway.includes('book_format'), 'Android CloudSyncGateway must sync book_format');
  assert.ok(pgV4.includes('book_format'), 'SQL v4 migration must add book_format column');

  // Verify sb_secret_ and service_role rejection on Android Gradle, DataStore, and Gateway
  const androidGradle = fs.readFileSync(path.resolve('android/core/database/build.gradle.kts'), 'utf8');
  const androidPrefs = fs.readFileSync(
    path.resolve('android/core/database/src/main/java/br/com/planoteologico2027/core/database/preferences/UserPreferencesDataStore.kt'),
    'utf8',
  );
  assert.ok(androidGradle.includes('sb_secret_'), 'Android build.gradle.kts must block sb_secret_');
  assert.ok(androidPrefs.includes('sb_secret_'), 'Android UserPreferencesDataStore must block sb_secret_');
  assert.ok(androidPrefs.includes('sb_publishable_'), 'Android UserPreferencesDataStore must accept sb_publishable_');
  assert.ok(androidGateway.includes('isForbiddenSupabaseKey'), 'Android CloudSyncGateway must enforce secret key guard');

  // Verify safe PWA cache versioning without deleting IndexedDB
  const viteConfig = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert.ok(
    viteConfig.includes("cacheId: 'plano-teologico-v4-5-2-sync-recovery'"),
    'vite.config.ts must version Workbox cacheId to 4.5.2-sync-recovery',
  );
  assert.ok(viteConfig.includes('cleanupOutdatedCaches: true'), 'vite.config.ts must clean up outdated static caches');
  assert.ok(viteConfig.includes('navigateFallbackDenylist'), 'vite.config.ts must exclude auth/api routes from SW fallback');
});

test('validateSupabasePublicConfig accepts sb_publishable_ and anon JWT while blocking sb_secret_, service_role JWT, HTTP, and placeholders', async () => {
  const {
    validateSupabasePublicConfig,
    isForbiddenSupabaseSecretKey,
    isValidGoogleWebClientId,
  } = await import('./supabaseConfig');

  // 1. Valid new sb_publishable_ key format
  const publishableRes = validateSupabasePublicConfig(
    'https://dvyuduiruutymafxnpxx.supabase.co',
    'sb_publishable_KVj4ER8h9yk0arOzv6njVg_ywt8OOzM',
  );
  assert.equal(publishableRes.configured, true);
  assert.equal(publishableRes.keyFormat, 'publishable');
  assert.equal(publishableRes.rejectionReason, null);

  // 2. Valid legacy anon JWT format
  const anonHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const anonPayload = Buffer.from(JSON.stringify({ role: 'anon', iss: 'supabase' })).toString('base64url');
  const anonJwt = `${anonHeader}.${anonPayload}.signature1234567890`;
  const anonRes = validateSupabasePublicConfig('https://dvyuduiruutymafxnpxx.supabase.co/', anonJwt);
  assert.equal(anonRes.configured, true);
  assert.equal(anonRes.keyFormat, 'anon_jwt');
  assert.equal(anonRes.url, 'https://dvyuduiruutymafxnpxx.supabase.co');

  // 3. Reject sb_secret_ key
  assert.equal(isForbiddenSupabaseSecretKey('sb_secret_1234567890abcdef1234567890'), true);
  const secretRes = validateSupabasePublicConfig(
    'https://dvyuduiruutymafxnpxx.supabase.co',
    'sb_secret_1234567890abcdef1234567890',
  );
  assert.equal(secretRes.configured, false);
  assert.ok(secretRes.rejectionReason?.includes('sb_secret_'));

  // 4. Reject JWT with service_role claim (even without literal string in token)
  const svcPayload = Buffer.from(JSON.stringify({ role: 'service_role', iss: 'supabase' })).toString('base64url');
  const svcJwt = `${anonHeader}.${svcPayload}.signature1234567890`;
  assert.equal(isForbiddenSupabaseSecretKey(svcJwt), true);
  const svcRes = validateSupabasePublicConfig('https://dvyuduiruutymafxnpxx.supabase.co', svcJwt);
  assert.equal(svcRes.configured, false);

  // 5. Reject HTTP URL and placeholders
  assert.equal(
    validateSupabasePublicConfig('http://dvyuduiruutymafxnpxx.supabase.co', 'sb_publishable_KVj4ER8h9yk0arOzv6njVg_ywt8OOzM').configured,
    false,
  );
  assert.equal(
    validateSupabasePublicConfig('https://seu-projeto.supabase.co', 'sb_publishable_sua_chave_publica_aqui').configured,
    false,
  );

  // 6. Reject Google placeholder Client ID and accept real Google Web Client ID format
  assert.equal(isValidGoogleWebClientId('COLE_SEU_CLIENT_ID_AQUI'), false);
  assert.equal(isValidGoogleWebClientId('1234567890-abcdef.apps.googleusercontent.com'), true);
});

test('External-browser PKCE handoff builds clean top-level URLs and translates OAuth callback errors', async () => {
  const {
    buildExternalGoogleAuthUrl,
    consumeExternalAuthIntent,
    hasOAuthCallbackCode,
    translateOAuthCallbackError,
  } = await import('./supabase');

  const devUrl = buildExternalGoogleAuthUrl({
    currentHref: 'https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?code=stale&error=access_denied#frag',
  });
  assert.equal(
    devUrl,
    'https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?auth_action=google_signin',
  );
  assert.equal(consumeExternalAuthIntent(devUrl), 'signin');

  const switchUrl = buildExternalGoogleAuthUrl({
    switchAccount: true,
    currentHref: 'https://ais-pre-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/',
  });
  assert.equal(
    switchUrl,
    'https://ais-pre-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?auth_action=google_switch',
  );
  assert.equal(consumeExternalAuthIntent(switchUrl), 'switch');
  assert.equal(consumeExternalAuthIntent('http://localhost:3000/'), null);

  assert.equal(hasOAuthCallbackCode('?code=abc-123'), true);
  assert.equal(hasOAuthCallbackCode('?auth_action=google_signin'), false);
  assert.ok(translateOAuthCallbackError('PKCE code verifier not found in storage').includes('PKCE'));
  assert.ok(translateOAuthCallbackError('flow_state_not_found').includes('PKCE'));
  assert.ok(translateOAuthCallbackError('invalid_grant: expired').includes('expirou'));
  assert.ok(translateOAuthCallbackError('access_denied').includes('cancelado'));
});

test('Upsert row builders bind authenticated user_id and isolate distinct accounts across plans, subjects, and books', async () => {
  const { buildPlanUpsertRow, buildSubjectUpsertRow, buildBookUpsertRow, outboxDependencyRank } = await import('./supabase');

  const userA = '11111111-1111-4111-8111-111111111111';
  const userB = '22222222-2222-4222-8222-222222222222';

  const planA = buildPlanUpsertRow(
    {
      id: 'plan-2028',
      scope: userA,
      year: 2028,
      title: 'Mestrado Teologia 2028',
      description: 'Plano anual personalizado',
      startDate: '2028-01-10',
      endDate: '2028-12-15',
      weeklyHoursGoal: 10,
      weeklyLessonsGoal: 5,
      origin: 'empty',
      sourcePlanId: null,
      status: 'active',
      includeOfficialDevotionals: true,
      createdAt: '2026-12-07T12:00:00.000Z',
      updatedAt: '2026-12-07T12:00:00.000Z',
      version: 1,
      deletedAt: null,
    },
    userA,
  );
  const planB = buildPlanUpsertRow(
    {
      id: 'plan-2028',
      scope: userB,
      year: 2028,
      title: 'Outro Plano 2028',
      description: '',
      startDate: '2028-02-01',
      endDate: '2028-11-30',
      weeklyHoursGoal: 6,
      weeklyLessonsGoal: 3,
      origin: 'empty',
      sourcePlanId: null,
      status: 'active',
      includeOfficialDevotionals: false,
      createdAt: '2026-12-07T12:00:00.000Z',
      updatedAt: '2026-12-07T12:00:00.000Z',
      version: 1,
      deletedAt: null,
    },
    userB,
  );

  assert.equal(planA.user_id, userA);
  assert.equal(planB.user_id, userB);
  assert.notEqual(planA.user_id, planB.user_id);

  const subjA = buildSubjectUpsertRow(
    {
      id: 'subj-exegese-1',
      scope: userA,
      academicPlanId: 'plan-2028',
      name: 'Exegese do NT',
      description: 'Epístolas Paulinas',
      knowledgeArea: 'Bíblica',
      plannedHours: 60,
      learningObjectives: 'Tradução e análise sintática',
      color: '#5275C8',
      iconKey: 'scale',
      sortOrder: 1,
      origin: 'custom',
      officialDisciplineKey: null,
      status: 'active',
      createdAt: '2026-12-07T12:00:00.000Z',
      updatedAt: '2026-12-07T12:00:00.000Z',
      version: 1,
      deletedAt: null,
    },
    userA,
  );
  assert.equal(subjA.user_id, userA);
  assert.equal(subjA.academic_plan_id, 'plan-2028');

  const bookA = buildBookUpsertRow(
    {
      id: 'book-inst-1',
      scope: userA,
      title: 'Institutas da Religião Cristã',
      author: 'João Calvino',
      publisher: 'Cultura Cristã',
      edition: '1ª',
      publicationYear: 2006,
      isbn: '978-85-7622-100-0',
      totalPages: 480,
      language: 'Português',
      category: 'Teologia Sistemática',
      format: 'Kindle',
      description: 'Vol. 1',
      coverUrl: '',
      referenceUrl: '',
      notes: '',
      chapters: ['Livro I'],
      readingStatus: 'Em andamento',
      pagesRead: 120,
      chaptersCompleted: 1,
      startedAt: '2026-12-01',
      completedAt: null,
      readingHistory: [],
      favorite: true,
      archived: false,
      origin: 'custom',
      officialBookId: null,
      createdAt: '2026-12-07T12:00:00.000Z',
      updatedAt: '2026-12-07T12:00:00.000Z',
      version: 2,
      deletedAt: null,
    },
    userA,
  );
  assert.equal(bookA.user_id, userA);
  assert.equal(bookA.book_format, 'Kindle');
  assert.equal(bookA.reading_status, 'Em andamento');

  // Verify topological FK sync ordering: academic_plan < subject < book < subject_book < custom_lesson
  assert.ok(outboxDependencyRank('academic_plan') < outboxDependencyRank('subject'));
  assert.ok(outboxDependencyRank('subject') < outboxDependencyRank('book'));
  assert.ok(outboxDependencyRank('book') < outboxDependencyRank('subject_book'));
  assert.ok(outboxDependencyRank('subject_book') < outboxDependencyRank('custom_lesson'));
});

test('Plano 4.5: classifyOutboxItems separates 347 seed books, user personal items, private local-only, backoff, and errors', async () => {
  const { classifyOutboxItems } = await import('./db');
  const nowIso = '2026-12-07T14:00:00.000Z';
  const futureIso = '2026-12-07T14:15:00.000Z';

  const items = [
    // 347 seed books imported from libraryImportSeed.json
    ...Array.from({ length: 347 }, (_, idx) => ({
      id: `user-1:book:seed-lib-${String(idx + 1).padStart(3, '0')}`,
      scope: 'user-1',
      entityType: 'book' as const,
      entityId: `seed-lib-${String(idx + 1).padStart(3, '0')}`,
      operation: 'upsert' as const,
      payload: { source: 'library_import_seed', title: `Obra ${idx + 1}` },
      version: 1,
      updatedAt: nowIso,
      deletedAt: null,
      retryCount: 0,
      nextRetryAt: null,
      lastError: null,
      isPrivateContent: false,
      syncedAt: null,
    })),
    // 2 user personal edits (1 failed in backoff, 1 ready)
    {
      id: 'user-1:academic_plan:plan-2028',
      scope: 'user-1',
      entityType: 'academic_plan' as const,
      entityId: 'plan-2028',
      operation: 'upsert' as const,
      payload: { title: 'Plano 2028' },
      version: 2,
      updatedAt: nowIso,
      deletedAt: null,
      retryCount: 2,
      nextRetryAt: futureIso,
      lastError: 'Erro transitório de rede',
      isPrivateContent: false,
      syncedAt: null,
    },
    {
      id: 'user-1:lesson_progress:lesson-001',
      scope: 'user-1',
      entityType: 'lesson_progress' as const,
      entityId: 'lesson-001',
      operation: 'upsert' as const,
      payload: { status: 'Concluída' },
      version: 1,
      updatedAt: nowIso,
      deletedAt: null,
      retryCount: 0,
      nextRetryAt: null,
      lastError: null,
      isPrivateContent: false,
      syncedAt: null,
    },
    // 1 private note blocked by privacy switch (should NOT count as syncable eligible!)
    {
      id: 'user-1:note:note-priv-1',
      scope: 'user-1',
      entityType: 'note' as const,
      entityId: 'note-priv-1',
      operation: 'upsert' as const,
      payload: { title: 'Nota privada' },
      version: 1,
      updatedAt: nowIso,
      deletedAt: null,
      retryCount: 0,
      nextRetryAt: null,
      lastError: null,
      isPrivateContent: true,
      syncedAt: null,
    },
  ];

  const audit = classifyOutboxItems(
    items,
    { allowPrivateNotesSync: false, allowJournalSync: false },
    Date.parse(nowIso),
  );

  assert.equal(audit.totalUnsynced, 350);
  assert.equal(audit.privateLocalOnlyCount, 1);
  assert.equal(audit.seedImportedCount, 347);
  assert.equal(audit.userPersonalCount, 3);
  assert.equal(audit.eligibleNowCount, 348);
  assert.equal(audit.awaitingRetryCount, 1);
  assert.equal(audit.erroredCount, 1);
  assert.equal(audit.earliestNextRetryAt, futureIso);
  assert.equal(audit.byEntityType.book, 347);
  assert.equal(audit.byEntityType.academic_plan, 1);
  assert.equal(audit.byEntityType.lesson_progress, 1);
});

test('Plano 4.5: computeSyncExecutionStatus NEVER returns synced when errors or pending items remain', async () => {
  const { computeSyncExecutionStatus, classifySyncErrorCategory } = await import('./supabase');

  // Fully clean sync
  assert.deepEqual(
    computeSyncExecutionStatus({
      pushed: 5,
      pulled: 2,
      pendingEligible: 0,
      awaitingRetry: 0,
      failedCount: 0,
      pullErrorsCount: 0,
    }),
    { status: 'synced', completedFullSync: true },
  );
  // Partial push with some errors -> MUST be 'partial' and completedFullSync: false
  assert.deepEqual(
    computeSyncExecutionStatus({
      pushed: 3,
      pulled: 0,
      pendingEligible: 0,
      awaitingRetry: 2,
      failedCount: 2,
      pullErrorsCount: 0,
    }),
    { status: 'partial', completedFullSync: false },
  );
  // Items still pending in backoff with 0 errors this round -> 'partial'
  assert.deepEqual(
    computeSyncExecutionStatus({
      pushed: 0,
      pulled: 0,
      pendingEligible: 0,
      awaitingRetry: 4,
      failedCount: 0,
      pullErrorsCount: 0,
    }),
    { status: 'partial', completedFullSync: false },
  );
  // Total failure (0 pushed, 0 pulled, errors > 0) -> 'error'
  assert.deepEqual(
    computeSyncExecutionStatus({
      pushed: 0,
      pulled: 0,
      pendingEligible: 0,
      awaitingRetry: 3,
      failedCount: 3,
      pullErrorsCount: 0,
    }),
    { status: 'error', completedFullSync: false },
  );

  // Error classification
  assert.equal(classifySyncErrorCategory({ code: '23503', message: 'violates foreign key constraint' }).category, 'dependency_fk');
  assert.equal(classifySyncErrorCategory({ code: '42501', message: 'row-level security policy violation' }).category, 'rls_permission');
  assert.equal(classifySyncErrorCategory({ code: 'PGRST301', message: 'JWT expired' }).category, 'auth_session');
  assert.equal(classifySyncErrorCategory({ message: 'Failed to fetch' }).category, 'network');
});

test('Plano 4.5: verifies single-strategy OAuth PKCE, Dexie composite [scope+id] migration, SQL v5, and Android Mutex/Partial/MIGRATION_4_5', () => {
  const dbTs = fs.readFileSync(path.resolve('src/lib/db.ts'), 'utf8');
  const supabaseTs = fs.readFileSync(path.resolve('src/lib/supabase.ts'), 'utf8');
  const supabaseCodeOnly = supabaseTs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const pgV5 = fs.readFileSync(path.resolve('supabase/migrations/202612070002_sync_v45_rls_and_entities.sql'), 'utf8');
  const androidGateway = fs.readFileSync(
    path.resolve('android/core/database/src/main/java/br/com/planoteologico2027/core/database/sync/CloudSyncGateway.kt'),
    'utf8',
  );
  const androidModels = fs.readFileSync(
    path.resolve('android/core/model/src/main/java/br/com/planoteologico2027/core/model/DomainModels.kt'),
    'utf8',
  );
  const androidMigrations = fs.readFileSync(
    path.resolve('android/core/database/src/main/java/br/com/planoteologico2027/core/database/PlanoMigrations.kt'),
    'utf8',
  );

  // Dexie non-destructive 3-stage composite PK migration v4 -> v5 -> v6
  assert.ok(dbTs.includes('this.version(4)'), 'db.ts must define v4 snapshot backup stage');
  assert.ok(dbTs.includes('this.version(5)'), 'db.ts must define v5 legacy PK drop stage');
  assert.ok(dbTs.includes('this.version(6)'), 'db.ts must define v6 composite [scope+id] stage');
  assert.ok(dbTs.includes('[scope+id]'), 'db.ts must use composite [scope+id] primary keys');
  assert.ok(dbTs.includes('commitOutboxItemSynced'), 'db.ts must expose optimistic Outbox version guard');

  // Single-strategy OAuth PKCE (zero duplicate manual exchangeCodeForSession in executable code)
  assert.ok(supabaseTs.includes('initializeAuthSessionOnce'), 'supabase.ts must expose StrictMode-safe auth bootstrap singleton');
  assert.equal(
    supabaseCodeOnly.includes('exchangeCodeForSession('),
    false,
    'supabase.ts must NOT manually call exchangeCodeForSession when detectSessionInUrl: true is active',
  );
  assert.ok(supabaseTs.includes('ignoreDuplicates: true'), 'Parent auto-ensure must use ignoreDuplicates: true');
  assert.ok(supabaseTs.includes('fetchAllPaginatedRows'), 'Pull engine must paginate >1000 rows');

  // SQL v5 migration
  assert.ok(pgV5.includes("'quiz_attempt'"), 'SQL v5 must allow quiz_attempt in user_progress');
  assert.ok(pgV5.includes("'highlight'"), 'SQL v5 must allow highlight in user_progress');
  assert.ok(pgV5.includes('create policy "owner_update" on public.subject_books'), 'SQL v5 must harden subject_books UPDATE RLS');

  // Android 4.5 alignment
  assert.ok(androidModels.includes('data class Partial('), 'Android CloudSyncState must include Partial');
  assert.ok(androidGateway.includes('syncMutex.withLock'), 'Android CloudSyncGateway must enforce single-flight Mutex');
  assert.ok(androidGateway.includes('resolution=ignore-duplicates'), 'Android ensureParentPlanRemote must use ignore-duplicates');
  assert.ok(androidGateway.includes('executePaginatedGetJson'), 'Android pull must paginate remote rows');
  assert.ok(androidMigrations.includes('val MIGRATION_4_5'), 'Android PlanoMigrations must define non-destructive MIGRATION_4_5');
});

test('Hotfix 4.5.1: resolveCloudConfig enforces RUNTIME > ENV > FALLBACK priority, blocks secret keys, and never blocks Web OAuth on missing Google Client ID', async () => {
  const {
    APP_VERSION,
    BUILD_ID,
    PUBLIC_CLOUD_CONFIG,
    detectRuntimeEnvironmentLabel,
    getSanitizedCurrentAppUrl,
    resolveCloudConfig,
  } = await import('../config/cloudConfig');

  assert.equal(APP_VERSION, '4.5.2');
  assert.equal(BUILD_ID, '4.5.2-sync-recovery');

  // 1. Clean build with empty ENV (like AI Studio/Cloud Run without .env) -> resolves via FALLBACK
  const fallbackRes = resolveCloudConfig({ runtime: {}, env: {} });
  assert.equal(fallbackRes.configured, true);
  assert.equal(fallbackRes.source, 'FALLBACK');
  assert.equal(fallbackRes.url, PUBLIC_CLOUD_CONFIG.supabaseUrl);
  assert.equal(fallbackRes.keyFormat, 'publishable');
  assert.equal(fallbackRes.hasUrl, true);
  assert.equal(fallbackRes.hasPublishableKey, true);

  // 2. Placeholder ENV values cleanly fall back to official public project config
  const placeholderEnvRes = resolveCloudConfig({
    runtime: {},
    env: {
      supabaseUrl: 'https://seu-projeto.supabase.co',
      supabaseAnonKey: 'sb_publishable_sua_chave_publica',
      googleWebClientId: 'COLE_SEU_CLIENT_ID_AQUI',
    },
  });
  assert.equal(placeholderEnvRes.configured, true);
  assert.equal(placeholderEnvRes.source, 'FALLBACK');
  assert.equal(placeholderEnvRes.url, 'https://dvyuduiruutymafxnpxx.supabase.co');

  // 3. Valid ENV overrides FALLBACK even when Google Web Client ID is omitted
  const envRes = resolveCloudConfig({
    runtime: {},
    env: {
      supabaseUrl: 'https://custom-valid.supabase.co',
      supabaseAnonKey: 'sb_publishable_ValidCustomKey1234567890abcdef',
      googleWebClientId: '',
    },
  });
  assert.equal(envRes.configured, true);
  assert.equal(envRes.source, 'ENV');
  assert.equal(envRes.url, 'https://custom-valid.supabase.co');

  // 4. Valid RUNTIME overrides ENV and FALLBACK
  const runtimeRes = resolveCloudConfig({
    runtime: {
      supabaseUrl: 'https://runtime-override.supabase.co',
      supabasePublishableKey: 'sb_publishable_RuntimeOverrideKey1234567890',
    },
    env: {
      supabaseUrl: 'https://custom-valid.supabase.co',
      supabaseAnonKey: 'sb_publishable_ValidCustomKey1234567890abcdef',
    },
  });
  assert.equal(runtimeRes.configured, true);
  assert.equal(runtimeRes.source, 'RUNTIME');
  assert.equal(runtimeRes.url, 'https://runtime-override.supabase.co');

  // 5. Forbidden secret key in ENV MUST fail explicitly (NEVER silently fall back!)
  const secretEnvRes = resolveCloudConfig({
    runtime: {},
    env: {
      supabaseUrl: 'https://dvyuduiruutymafxnpxx.supabase.co',
      supabaseAnonKey: 'sb_secret_forbidden_key_1234567890',
    },
  });
  assert.equal(secretEnvRes.configured, false);
  assert.equal(secretEnvRes.source, 'ENV');
  assert.ok(secretEnvRes.rejectionReason?.includes('sb_secret_'));

  // 6. Environment classification and URL sanitization (never leaks ?code= or tokens)
  assert.equal(detectRuntimeEnvironmentLabel('http://localhost:3000/'), 'Local');
  assert.equal(
    detectRuntimeEnvironmentLabel('https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/'),
    'Development (AI Studio)',
  );
  assert.equal(
    detectRuntimeEnvironmentLabel('https://ais-pre-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/'),
    'Preview (AI Studio)',
  );
  assert.equal(
    getSanitizedCurrentAppUrl('https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?code=secret123#access_token=tok'),
    'https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/',
  );
});


