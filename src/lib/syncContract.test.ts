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
  assert.ok(viteConfig.includes("cacheId: 'plano-teologico-v4-3-homolog'"), 'vite.config.ts must version Workbox cacheId');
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
