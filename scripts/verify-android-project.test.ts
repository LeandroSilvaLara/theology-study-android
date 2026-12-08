import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ANDROID_ROOT = path.resolve('android');

function walkFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some(ext => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

test('bundled Android assets/planData.json matches official source and exact integrity counts', () => {
  const officialCandidates = [
    path.resolve('public/assets/aistudio/planData_4d88ef27.json'),
    path.resolve('src/data/planData.json')
  ];
  const officialPath = officialCandidates.find(p => fs.existsSync(p));
  assert.ok(officialPath, 'Official planData.json source must exist');
  const official = fs.readFileSync(officialPath, 'utf8');
  const bundled = fs.readFileSync(path.join(ANDROID_ROOT, 'app/src/main/assets/planData.json'), 'utf8');
  assert.equal(bundled, official, 'Bundled Android asset planData.json must be byte-for-byte identical to official source');

  const data = JSON.parse(bundled);
  const sheets = data.sheets;
  assert.equal('Biblioteca Kindle' in sheets, false);
  assert.equal('Livros físicos' in sheets, false);

  const excelDate = (v: unknown): string | null => {
    if (typeof v === 'number') {
      return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)).toISOString().slice(0, 10);
    }
    return null;
  };
  const nonEmpty = (rows: unknown[][]) => rows.filter(r => r?.some(v => v !== null && v !== undefined && v !== ''));

  const lessons = nonEmpty(sheets['Aulas 2027']).slice(1).filter(r => excelDate(r[0]));
  const regular = lessons.filter(r => r[5] === 'Aula');
  const reviews = lessons.filter(r => r[5] === 'Revisão');
  const devotionals = nonEmpty(sheets['Devocional 2027']).slice(1).filter(r => excelDate(r[0]));
  const books = nonEmpty(sheets['Matérias e livros']).slice(1);
  const assignments = nonEmpty(sheets['Entregas']).slice(1).filter(r => excelDate(r[0]));

  let headerFound = false;
  let indexUnits = 0;
  for (const r of sheets['Índices dos livros']) {
    if (r?.[0] === 'Disciplina' && r?.[1] === 'Livro / autor') {
      headerFound = true;
      continue;
    }
    if (headerFound && r?.[0] && r?.[1]) indexUnits++;
  }

  assert.equal(lessons.length, 261);
  assert.equal(regular.length, 241);
  assert.equal(reviews.length, 20);
  assert.equal(devotionals.length, 365);
  assert.equal(books.length, 109);
  assert.equal(indexUnits, 225);
  assert.equal(assignments.length, 38);
});

test('17 modules form an acyclic DAG with valid Version Catalog aliases and desugaring', () => {
  const settings = fs.readFileSync(path.join(ANDROID_ROOT, 'settings.gradle.kts'), 'utf8');
  const modules = [...settings.matchAll(/include\("([^"]+)"\)/g)].map(m => m[1]);
  assert.equal(modules.length, 17, `Expected 17 modules, found ${modules.length}`);

  const toml = fs.readFileSync(path.join(ANDROID_ROOT, 'gradle/libs.versions.toml'), 'utf8');
  const libAliases = new Set<string>();
  const pluginAliases = new Set<string>();
  let section = '';
  for (const rawLine of toml.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('[')) {
      section = line;
      continue;
    }
    const match = line.match(/^([a-zA-Z0-9_-]+)\s*=/);
    if (!match) continue;
    const dotAlias = match[1].replace(/-/g, '.');
    if (section === '[libraries]') libAliases.add(dotAlias);
    if (section === '[plugins]') pluginAliases.add(dotAlias);
  }

  const graph = new Map<string, string[]>();
  const gradleFiles = [path.join(ANDROID_ROOT, 'build.gradle.kts')];

  for (const mod of modules) {
    const modDir = path.join(ANDROID_ROOT, ...mod.slice(1).split(':'));
    const buildFile = path.join(modDir, 'build.gradle.kts');
    assert.equal(fs.existsSync(buildFile), true, `Missing build.gradle.kts for ${mod}`);
    gradleFiles.push(buildFile);
    const content = fs.readFileSync(buildFile, 'utf8');
    const deps = [...content.matchAll(/project\("([^"]+)"\)/g)].map(m => m[1]);
    graph.set(mod, deps);
    for (const d of deps) {
      assert.ok(modules.includes(d), `Unknown project dependency ${d} in ${mod}`);
    }
  }

  // Topological / DFS cycle detection across all 17 modules
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function dfs(node: string) {
    if (visiting.has(node)) throw new Error(`Circular dependency detected involving ${node}`);
    if (visited.has(node)) return;
    visiting.add(node);
    for (const dep of graph.get(node) ?? []) dfs(dep);
    visiting.delete(node);
    visited.add(node);
  }
  for (const mod of modules) dfs(mod);
  assert.equal(visited.size, 17);

  for (const file of gradleFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const m of content.matchAll(/libs\.plugins\.([a-zA-Z0-9.]+)/g)) {
      assert.equal(pluginAliases.has(m[1]), true, `Unknown plugin alias libs.plugins.${m[1]} in ${file}`);
    }
    for (const m of content.matchAll(/libs\.(?!plugins\.)([a-zA-Z0-9.]+)/g)) {
      assert.equal(libAliases.has(m[1]), true, `Unknown library alias libs.${m[1]} in ${file}`);
    }
  }
});

test('all Kotlin source files have matching packages, balanced braces, zero WebView, zero destructive migration, and zero secrets', () => {
  const ktFiles = walkFiles(ANDROID_ROOT, ['.kt']);
  assert.ok(ktFiles.length >= 45, `Expected at least 45 Kotlin files, found ${ktFiles.length}`);

  for (const file of ktFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const pkgMatch = content.match(/^package\s+([a-zA-Z0-9_.]+)/m);
    assert.ok(pkgMatch, `Missing package declaration in ${file}`);
    const expectedSubPath = pkgMatch[1].replace(/\./g, path.sep);
    assert.ok(
      path.dirname(file).endsWith(expectedSubPath),
      `Package ${pkgMatch[1]} does not match file path ${file}`
    );

    const stripped = content
      .replace(/"""[\s\S]*?"""/g, '""')
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*/g, '');
    const opens = (stripped.match(/\{/g) || []).length;
    const closes = (stripped.match(/\}/g) || []).length;
    assert.equal(opens, closes, `Unbalanced braces in ${file}: {=${opens}, }=${closes}`);

    // Pure Compose: no Android WebView
    assert.equal(/\bandroid\.webkit\.WebView\b|\bWebView\(/.test(content), false, `Forbidden WebView usage in ${file}`);
    // Non-destructive persistence: never call fallbackToDestructiveMigration
    assert.equal(/fallbackToDestructiveMigration/.test(content), false, `Forbidden destructive migration in ${file}`);
    // Security: never embed service_role JWT
    assert.equal(/eyJhbGciOiJIUzI1NiIs/.test(content), false, `Hardcoded JWT found in ${file}`);
  }
});

test('Design System 3.0 exposes exact palette, 15-level typography, all 38 Theology* components (Android + Web), .gitignore safety, and 8 docs', () => {
  const colorFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/designsystem/src/main/java/br/com/planoteologico2027/core/designsystem/Color.kt'),
    'utf8'
  );
  const webTokensFile = fs.readFileSync(path.resolve('src/design-system/tokens.ts'), 'utf8');

  const ds3HexPairs: Array<[string, string]> = [
    ['0xFF0F2034', '#0F2034'],
    ['0xFF234B63', '#234B63'],
    ['0xFFC5A572', '#C5A572'],
    ['0xFFF8F6F0', '#F8F6F0'],
    ['0xFFFFFFFF', '#FFFFFF'],
    ['0xFF101820', '#101820'],
    ['0xFF192630', '#192630'],
    ['0xFF172635', '#172635'],
    ['0xFF64748B', '#64748B'],
    ['0xFF25805C', '#25805C'],
    ['0xFFB98532', '#B98532'],
    ['0xFFBC4545', '#BC4545'],
    ['0xFFF4ECD8', '#F4ECD8']
  ];
  for (const [androidHex, webHex] of ds3HexPairs) {
    assert.ok(colorFile.includes(androidHex), `Missing Design System 3.0 color ${androidHex} in Android Color.kt`);
    assert.ok(webTokensFile.toUpperCase().includes(webHex), `Missing Design System 3.0 color ${webHex} in Web tokens.ts`);
  }

  const typeFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/designsystem/src/main/java/br/com/planoteologico2027/core/designsystem/Type.kt'),
    'utf8'
  );
  for (const level of [
    'displayLarge', 'displayMedium', 'displaySmall',
    'headlineLarge', 'headlineMedium', 'headlineSmall',
    'titleLarge', 'titleMedium', 'titleSmall',
    'bodyLarge', 'bodyMedium', 'bodySmall',
    'labelLarge', 'labelMedium', 'labelSmall'
  ]) {
    assert.ok(typeFile.includes(`${level} =`), `Missing Typography level ${level} in Android Type.kt`);
  }

  const theologyAndroidFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/ui/src/main/java/br/com/planoteologico2027/core/ui/TheologyComponents.kt'),
    'utf8'
  );
  const theologyWebFile = fs.readFileSync(path.resolve('src/design-system/components.tsx'), 'utf8');

  const requiredComponents = [
    'TheologyButton', 'TheologyIconButton', 'TheologyOutlinedButton', 'TheologyTextField',
    'TheologySearchBar', 'TheologyCard', 'TheologyLessonCard', 'TheologyDevotionalCard',
    'TheologyBookCard', 'TheologyAssignmentCard', 'TheologyStatCard', 'TheologyProgressCard',
    'TheologyTopAppBar', 'TheologyNavigationBar', 'TheologyNavigationRail', 'TheologySidebar',
    'TheologyBottomSheet', 'TheologyDialog', 'TheologySnackbar', 'TheologyTooltip',
    'TheologyBadge', 'TheologyChip', 'TheologyFilterChip', 'TheologyTabs',
    'TheologyCalendar', 'TheologyTimeline', 'TheologyProgressIndicator', 'TheologyCircularProgress',
    'TheologyChart', 'TheologySkeleton', 'TheologyEmptyState', 'TheologyErrorState',
    'TheologyLoadingState', 'TheologySectionHeader', 'TheologyDivider', 'TheologyAvatar',
    'TheologyReadingToolbar', 'TheologyThemeSelector'
  ];
  assert.equal(requiredComponents.length, 38);
  for (const comp of requiredComponents) {
    assert.ok(theologyAndroidFile.includes(`fun ${comp}(`), `Missing Design System 3.0 Android component ${comp}`);
    assert.ok(
      theologyWebFile.includes(`export function ${comp}`) || theologyWebFile.includes(`export const ${comp}`),
      `Missing Design System 3.0 Web component ${comp}`
    );
  }

  // Verify HomeScreen.kt compatibility fixes on Android
  assert.ok(theologyAndroidFile.includes('highlighted: Boolean = false'), 'TheologyCard must support highlighted parameter');
  assert.ok(theologyAndroidFile.includes('supportingText: String? = null'), 'TheologyStatCard must support supportingText parameter');

  // Verify .gitignore allows tracking /android/ while ignoring build artifacts and secrets
  const gitignore = fs.readFileSync(path.resolve('.gitignore'), 'utf8');
  const gitignoreLines = gitignore.split(/\r?\n/).map(l => l.trim());
  assert.equal(gitignoreLines.includes('android/'), false, '.gitignore must NOT ignore android/ wholesale');
  assert.ok(gitignoreLines.includes('android/local.properties'), '.gitignore must ignore android/local.properties');
  assert.ok(gitignoreLines.includes('*.keystore'), '.gitignore must ignore *.keystore');
  assert.ok(gitignoreLines.includes('.env'), '.gitignore must ignore .env');

  // Verify all 8 Design System 3.0 & Release docs exist
  for (const doc of [
    'docs/DESIGN_SYSTEM.md',
    'docs/DESIGN_TOKENS.md',
    'docs/COMPONENT_CATALOG.md',
    'docs/UX_GUIDELINES.md',
    'docs/ACCESSIBILITY.md',
    'docs/VISUAL_AUDIT.md',
    'docs/CHANGELOG.md',
    'docs/RELEASE_READINESS.md'
  ]) {
    assert.equal(fs.existsSync(path.resolve(doc)), true, `Missing Design System 3.0 doc: ${doc}`);
  }
});

test('Room v2 MIGRATION_1_2 aligns with entity columns and DatabaseModule registers MIGRATION_1_2', () => {
  const migrationFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/PlanoMigrations.kt'),
    'utf8'
  );
  const entitiesFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/entity/PlanoEntities.kt'),
    'utf8'
  );
  const dbModuleFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/di/DatabaseModule.kt'),
    'utf8'
  );
  const dbFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/PlanoDatabase.kt'),
    'utf8'
  );

  for (const col of ['discipline', 'tagsJson', 'scriptureReference', 'bookReference', 'isFavorite', 'isDeleted']) {
    assert.ok(migrationFile.includes(`ALTER TABLE personal_notes ADD COLUMN ${col}`), `Missing personal_notes column ${col} in MIGRATION_1_2`);
    assert.ok(entitiesFile.includes(`val ${col}:`), `Missing personal_notes field ${col} in PlanoEntities.kt`);
  }
  for (const col of ['recordVersion', 'isDeleted', 'retryCount', 'nextRetryAtEpochMillis', 'isPrivateContent']) {
    assert.ok(migrationFile.includes(`ALTER TABLE sync_queue ADD COLUMN ${col}`), `Missing sync_queue column ${col} in MIGRATION_1_2`);
    assert.ok(entitiesFile.includes(`val ${col}:`), `Missing sync_queue field ${col} in PlanoEntities.kt`);
  }
  assert.ok(dbFile.includes('version = 5'), 'PlanoDatabase must be at version 5');
  assert.ok(dbFile.includes('exportSchema = true'), 'PlanoDatabase must enable exportSchema = true');
  assert.ok(dbModuleFile.includes('PlanoMigrations.MIGRATION_1_2'), 'DatabaseModule must register MIGRATION_1_2');
  assert.ok(dbModuleFile.includes('PlanoMigrations.MIGRATION_2_3'), 'DatabaseModule must register MIGRATION_2_3');
  assert.ok(dbModuleFile.includes('PlanoMigrations.MIGRATION_3_4'), 'DatabaseModule must register MIGRATION_3_4');
  assert.ok(dbModuleFile.includes('PlanoMigrations.MIGRATION_4_5'), 'DatabaseModule must register MIGRATION_4_5');
  assert.ok(
    migrationFile.includes('ALTER TABLE custom_books ADD COLUMN bookFormat'),
    'MIGRATION_3_4 must add bookFormat column to custom_books non-destructively'
  );
  assert.ok(
    migrationFile.includes('index_academic_plans_ownerUserId'),
    'MIGRATION_4_5 must add multi-user ownerUserId indexes non-destructively'
  );
});

test('Security hardening, Supabase v2 SQL + RLS tests, Glance widget, Gradle scripts, and 4 audit docs exist', () => {
  const manifest = fs.readFileSync(path.join(ANDROID_ROOT, 'app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('android:usesCleartextTraffic="false"'), 'Manifest must disable cleartext traffic');
  assert.ok(manifest.includes('PlanoStudyWidgetReceiver'), 'Manifest must register Glance widget receiver');

  const deleteFn = fs.readFileSync(path.resolve('supabase/functions/delete-account/index.ts'), 'utf8');
  assert.equal(deleteFn.includes("'Access-Control-Allow-Origin': '*'"), false, 'delete-account Edge Function must not use wildcard CORS');

  const requiredFiles = [
    'android/gradlew',
    'android/gradlew.bat',
    'android/compose-stability.conf',
    'android/app/src/main/res/xml/backup_rules.xml',
    'android/app/src/main/res/xml/data_extraction_rules.xml',
    'android/app/src/main/res/xml/plano_widget_info.xml',
    'android/app/src/main/java/br/com/planoteologico2027/widget/PlanoStudyGlanceWidget.kt',
    'android/app/src/main/java/br/com/planoteologico2027/export/PdfReportExporter.kt',
    'android/core/database/src/main/java/br/com/planoteologico2027/core/database/sync/EncryptedSessionStore.kt',
    'supabase/migrations/202612020001_sync_v2_tombstones_rls.sql',
    'supabase/tests/rls_isolation_test.sql',
    'docs/TECHNICAL_AUDIT.md',
    'docs/ARCHITECTURE.md',
    'docs/TEST_REPORT.md',
    'docs/ANDROID_BUILD_GUIDE.md',
    'docs/REQUIREMENTS_TRACEABILITY.md',
    'docs/RELEASE_READINESS.md',
    '.github/workflows/android-ci.yml'
  ];
  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.resolve(rel)), true, `Required deliverable missing: ${rel}`);
  }
});

test('production Kotlin sources contain zero TODO/FIXME/NotImplementedError/UnsupportedOperationException/android.util.Log', () => {
  const mainKtFiles = walkFiles(ANDROID_ROOT, ['.kt']).filter(f => f.includes(`${path.sep}src${path.sep}main${path.sep}`));
  assert.ok(mainKtFiles.length >= 40, `Expected at least 40 production Kotlin files, found ${mainKtFiles.length}`);

  for (const file of mainKtFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/\bTODO\b|\bFIXME\b/.test(content), false, `Found TODO/FIXME in ${file}`);
    assert.equal(/\bNotImplementedError\b/.test(content), false, `Found NotImplementedError in ${file}`);
    assert.equal(/\bUnsupportedOperationException\b/.test(content), false, `Found UnsupportedOperationException in ${file}`);
    assert.equal(/\bandroid\.util\.Log\b|\bLog\.[vdiwe]\(/.test(content), false, `Found android.util.Log usage in ${file}`);
  }
});

test('Hilt WorkManager KSP processor, EncryptedSessionStore hardening, and CloudSyncGateway account-switch/userId guards are wired', () => {
  const appBuild = fs.readFileSync(path.join(ANDROID_ROOT, 'app/build.gradle.kts'), 'utf8');
  assert.ok(appBuild.includes('ksp(libs.androidx.hilt.compiler)'), 'app/build.gradle.kts must declare ksp(libs.androidx.hilt.compiler)');

  const sessionStore = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/sync/EncryptedSessionStore.kt'),
    'utf8'
  );
  assert.ok(sessionStore.includes('setRandomizedEncryptionRequired(true)'), 'EncryptedSessionStore must enforce randomized IVs');
  assert.ok(sessionStore.includes('.fill(0)'), 'EncryptedSessionStore must zero sensitive byte buffers');
  assert.ok(sessionStore.includes('GeneralSecurityException'), 'EncryptedSessionStore must recover from GeneralSecurityException');

  const gateway = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/sync/CloudSyncGateway.kt'),
    'utf8'
  );
  assert.ok(gateway.includes('shouldResetSyncStateForAccountSwitch'), 'CloudSyncGateway must check account switches');
  assert.ok(gateway.includes('clearSyncQueue()'), 'CloudSyncGateway must clear sync queue on account switch');
  assert.ok(gateway.includes('row.userId != expectedUserId'), 'CloudSyncGateway must validate remote row userId');
  assert.ok(gateway.includes('CancellationException'), 'CloudSyncGateway must preserve CancellationException');
});

test('Compose Previews cover all 13 main screens across Light, Dark, Sepia, Large Font, Phone, and Tablet', () => {
  const previewsPath = path.join(ANDROID_ROOT, 'app/src/main/java/br/com/planoteologico2027/preview/PlanoScreenPreviews.kt');
  const samplePath = path.join(ANDROID_ROOT, 'app/src/main/java/br/com/planoteologico2027/preview/PreviewSampleData.kt');
  assert.equal(fs.existsSync(previewsPath), true, 'PlanoScreenPreviews.kt must exist');
  assert.equal(fs.existsSync(samplePath), true, 'PreviewSampleData.kt must exist');

  const previews = fs.readFileSync(previewsPath, 'utf8');
  const sample = fs.readFileSync(samplePath, 'utf8');
  assert.ok(sample.includes('internal object PreviewSampleData'), 'PreviewSampleData must be internal object');

  const requiredScreens = [
    'HomeScreen(',
    'OnboardingScreen(',
    'LessonsListScreen(',
    'LessonDetailScreen(',
    'DevotionalScreen(',
    'CalendarScreen(',
    'LibraryScreen(',
    'NotesScreen(',
    'FlashcardsScreen(',
    'QuizzesScreen(',
    'StudyModeScreen(',
    'ProgressReportScreen(',
    'ProfileSettingsScreen('
  ];
  for (const screen of requiredScreens) {
    assert.ok(previews.includes(screen), `Missing Compose Preview for ${screen}`);
  }
  assert.ok(previews.includes('UI_MODE_NIGHT_YES'), 'Previews must include Dark theme');
  assert.ok(previews.includes('ReadingTheme.SEPIA'), 'Previews must include Sepia theme');
  assert.ok(previews.includes('fontScale = 1.3f'), 'Previews must include Large Font 1.3x');
  assert.ok(previews.includes('spec:width=411dp,height=891dp'), 'Previews must include Phone 411dp layout');
  assert.ok(previews.includes('spec:width=1280dp,height=800dp'), 'Previews must include Tablet 1280dp layout');
});

test('GitHub Actions Android CI workflow and acceptance docs transparently report BLOCKED_BY_ENVIRONMENT', () => {
  const ci = fs.readFileSync(path.resolve('.github/workflows/android-ci.yml'), 'utf8');
  assert.ok(ci.includes('17'), 'android-ci.yml must configure JDK 17');
  assert.ok(ci.includes('assembleDebug'), 'android-ci.yml must run assembleDebug');
  assert.ok(ci.includes('testDebugUnitTest'), 'android-ci.yml must run testDebugUnitTest');
  assert.ok(ci.includes('lintDebug'), 'android-ci.yml must run lintDebug');
  assert.ok(ci.includes('wrapper-validation-action'), 'android-ci.yml must validate Gradle wrapper');
  assert.ok(ci.includes('connectedDebugAndroidTest'), 'android-ci.yml must run instrumented tests');

  const traceability = fs.readFileSync(path.resolve('docs/REQUIREMENTS_TRACEABILITY.md'), 'utf8');
  const releaseReadiness = fs.readFileSync(path.resolve('docs/RELEASE_READINESS.md'), 'utf8');
  assert.ok(traceability.includes('BLOCKED_BY_ENVIRONMENT'), 'REQUIREMENTS_TRACEABILITY.md must report BLOCKED_BY_ENVIRONMENT');
  assert.ok(releaseReadiness.includes('BLOCKED_BY_ENVIRONMENT'), 'RELEASE_READINESS.md must report BLOCKED_BY_ENVIRONMENT');
});

test('Design System 4.0 exposes unified DS 4.0 palette, TheologyCharts, and all 20 DS 4.0 components on Web and Android (zero WebView)', () => {
  const colorFile = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/designsystem/src/main/java/br/com/planoteologico2027/core/designsystem/Color.kt'),
    'utf8'
  );
  const webTokensFile = fs.readFileSync(path.resolve('src/design-system/tokens.ts'), 'utf8');

  const ds4HexPairs: Array<[string, string]> = [
    ['0xFF142438', '#142438'],
    ['0xFF5275C8', '#5275C8'],
    ['0xFFF3F5F9', '#F3F5F9'],
    ['0xFF0D1521', '#0D1521'],
    ['0xFF172230', '#172230'],
    ['0xFF238C77', '#238C77'],
    ['0xFF9272CB', '#9272CB'],
    ['0xFFC5913D', '#C5913D'],
    ['0xFFDC8C38', '#DC8C38'],
    ['0xFFC94D55', '#C94D55'],
  ];
  for (const [androidHex, webHex] of ds4HexPairs) {
    assert.ok(colorFile.includes(androidHex), `Missing DS 4.0 color ${androidHex} in Android Color.kt`);
    assert.ok(webTokensFile.toUpperCase().includes(webHex), `Missing DS 4.0 color ${webHex} in Web tokens.ts`);
  }

  const androidCharts = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/ui/src/main/java/br/com/planoteologico2027/core/ui/TheologyCharts.kt'),
    'utf8'
  );
  const androidV4 = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/ui/src/main/java/br/com/planoteologico2027/core/ui/TheologyComponentsV4.kt'),
    'utf8'
  );
  const webCharts = fs.readFileSync(path.resolve('src/design-system/charts.tsx'), 'utf8');
  const webV4 = fs.readFileSync(path.resolve('src/design-system/componentsV4.tsx'), 'utf8');

  const ds4Components = [
    'TheologySparkline',
    'TheologyRadialProgress',
    'TheologyMultiRingChart',
    'TheologyBarChart',
    'TheologyLineChart',
    'TheologyAreaChart',
    'TheologyHeatmap',
    'TheologyEmptyChart',
    'TheologyChartTooltip',
    'TheologyChartLegend',
    'TheologyPeriodSelector',
    'TheologyMetricCard',
    'TheologyTrendIndicator',
    'TheologySubjectCard',
    'TheologyBookProgressCard',
    'TheologyActivityTimeline',
    'TheologyAchievementCard',
    'TheologyWeeklyGoal',
    'TheologyBentoGrid',
    'TheologyDashboardHeader',
  ];
  assert.equal(ds4Components.length, 20);
  const androidCombined = `${androidCharts}\n${androidV4}`;
  const webCombined = `${webCharts}\n${webV4}`;
  for (const comp of ds4Components) {
    assert.ok(androidCombined.includes(`fun ${comp}(`), `Missing DS 4.0 Android component ${comp}`);
    assert.ok(
      webCombined.includes(`export function ${comp}`) || webCombined.includes(`export const ${comp}`),
      `Missing DS 4.0 Web component ${comp}`
    );
  }
  assert.equal(/\bandroid\.webkit\.WebView\b|\bWebView\(/.test(androidCharts), false, 'Android TheologyCharts.kt must use pure Compose Canvas with zero WebView');
});

test('RF01–RF07: Google Auth, interactive Cloud Sync, Room v3, PostgreSQL v3 RLS, DS 4.1 components, and 9 required docs exist', () => {
  // 1. Android Room v3 + Google Credential Manager + DS 4.1 Compose
  const requiredFiles = [
    'android/core/model/src/main/java/br/com/planoteologico2027/core/model/DynamicPlanModels.kt',
    'android/core/database/src/main/java/br/com/planoteologico2027/core/database/entity/DynamicPlanEntities.kt',
    'android/core/database/src/main/java/br/com/planoteologico2027/core/database/dao/DynamicPlanDao.kt',
    'android/core/database/src/main/java/br/com/planoteologico2027/core/database/repository/DynamicPlanRepository.kt',
    'android/core/database/src/main/java/br/com/planoteologico2027/core/database/sync/GoogleCredentialAuthHelper.kt',
    'android/core/ui/src/main/java/br/com/planoteologico2027/core/ui/TheologyComponentsV41.kt',
    'android/feature/settings/src/main/java/br/com/planoteologico2027/feature/settings/AcademicPlansScreen.kt',
    'src/lib/planEngine.ts',
    'src/lib/planEngine.test.ts',
    'src/design-system/componentsV41.tsx',
    'src/pages/PlansPage.tsx',
    'src/pages/DynamicLibraryPage.tsx',
    'src/components/CustomLessonModal.tsx',
    'supabase/migrations/202612030001_multi_year_plans_subjects_books_rls.sql',
    'supabase/tests/rls_isolation_test.sql',
    'docs/CLIENT_FEEDBACK_ANALYSIS.md',
    'docs/REQUIREMENTS_TRACEABILITY.md',
    'docs/ARCHITECTURE.md',
    'docs/GOOGLE_AUTH_SETUP.md',
    'docs/DATABASE_MIGRATIONS.md',
    'docs/SYNC_ARCHITECTURE.md',
    'docs/TEST_REPORT.md',
    'docs/CHANGELOG.md',
    'docs/RELEASE_READINESS.md',
  ];
  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.resolve(rel)), true, `Missing RF01–RF07 deliverable: ${rel}`);
  }

  // 2. Verify real Google ID Token exchange on Android + PKCE Google OAuth on Web (minimal scopes only)
  const androidGateway = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/database/src/main/java/br/com/planoteologico2027/core/database/sync/CloudSyncGateway.kt'),
    'utf8'
  );
  assert.ok(androidGateway.includes('signInWithGoogleIdToken'), 'Android CloudSyncGateway must expose signInWithGoogleIdToken');
  assert.ok(androidGateway.includes('grant_type=id_token'), 'Android CloudSyncGateway must exchange Google ID token via Supabase');

  const webSupabase = fs.readFileSync(path.resolve('src/lib/supabase.ts'), 'utf8');
  const webSupabaseNoComments = webSupabase.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(webSupabaseNoComments.includes("provider: 'google'"), 'Web supabase.ts must use real Google OAuth provider');
  assert.ok(webSupabaseNoComments.includes('openid email profile'), 'Web Google OAuth must request minimal scopes only');
  assert.equal(/gmail|drive\.file|googleapis\.com\/auth\/drive/i.test(webSupabaseNoComments), false, 'Must never request Gmail or Drive scopes');

  // 3. Verify all 11 Design System 4.1 components exist on BOTH Web and Android
  const ds41Components = [
    'TheologyGoogleSignInButton',
    'TheologyAccountCard',
    'TheologySyncStatus',
    'TheologySyncDialog',
    'TheologyAcademicPlanSelector',
    'TheologyAcademicPlanCard',
    'TheologySubjectForm',
    'TheologyBookForm',
    'TheologyBookSelector',
    'TheologyReadingPlanner',
    'TheologyConfirmationDialog',
  ];
  const webV41 = fs.readFileSync(path.resolve('src/design-system/componentsV41.tsx'), 'utf8');
  const androidV41 = fs.readFileSync(
    path.join(ANDROID_ROOT, 'core/ui/src/main/java/br/com/planoteologico2027/core/ui/TheologyComponentsV41.kt'),
    'utf8'
  );
  for (const comp of ds41Components) {
    assert.ok(webV41.includes(`export function ${comp}`), `Missing DS 4.1 Web component ${comp}`);
    assert.ok(androidV41.includes(`fun ${comp}(`), `Missing DS 4.1 Android component ${comp}`);
  }

  // 4. Verify PostgreSQL v3 + v4 migrations enforce FORCE ROW LEVEL SECURITY, composite PKs, and book_format
  const pgV3 = fs.readFileSync(path.resolve('supabase/migrations/202612030001_multi_year_plans_subjects_books_rls.sql'), 'utf8').toLowerCase();
  assert.ok(pgV3.includes('enable row level security'), 'PostgreSQL v3 migration must enable row level security');
  assert.ok(pgV3.includes('force row level security'), 'PostgreSQL v3 migration must enforce FORCE ROW LEVEL SECURITY');
  for (const table of ['academic_plans', 'subjects', 'books', 'subject_books', 'custom_lessons', 'custom_assignments']) {
    assert.ok(pgV3.includes(`create table if not exists public.${table}`), `Missing PostgreSQL v3 table ${table}`);
    assert.ok(
      pgV3.includes(`'${table}'`) || pgV3.includes(`alter table public.${table} force row level security`),
      `Missing FORCE RLS coverage for ${table}`,
    );
  }

  const pgV4Path = path.resolve('supabase/migrations/202612070001_multiuser_pk_and_book_format.sql');
  assert.equal(fs.existsSync(pgV4Path), true, 'Missing PostgreSQL v4 composite PK & book_format migration');
  const pgV4 = fs.readFileSync(pgV4Path, 'utf8').toLowerCase();
  assert.ok(pgV4.includes('primary key (user_id, id)'), 'PostgreSQL v4 migration must enforce composite PK (user_id, id)');
  assert.ok(pgV4.includes('book_format'), 'PostgreSQL v4 migration must add book_format column');
  assert.ok(pgV4.includes('lista de desejos'), 'PostgreSQL v4 migration must support Lista de desejos status');
  assert.ok(pgV4.includes("'favorite'"), 'PostgreSQL v4 migration must allow favorite entity_type in user_progress');

  // 5. Verify build-time Android BuildConfig public config injection (zero hardcoded secrets)
  const dbGradle = fs.readFileSync(path.join(ANDROID_ROOT, 'core/database/build.gradle.kts'), 'utf8');
  assert.ok(dbGradle.includes('buildConfig = true'), 'core/database must enable BuildConfig');
  assert.ok(dbGradle.includes('buildConfigField("String", "SUPABASE_URL"'), 'core/database must inject SUPABASE_URL via BuildConfig');
  assert.ok(dbGradle.includes('buildConfigField("String", "SUPABASE_ANON_KEY"'), 'core/database must inject SUPABASE_ANON_KEY via BuildConfig');
  assert.ok(dbGradle.includes('buildConfigField("String", "GOOGLE_WEB_CLIENT_ID"'), 'core/database must inject GOOGLE_WEB_CLIENT_ID via BuildConfig');

  // 6. Verify 100% native Gradle Android Release CI/CD workflow (zero Capacitor) + User Guide
  const releaseWorkflow = fs.readFileSync(path.resolve('.github/workflows/android-release.yml'), 'utf8');
  assert.ok(releaseWorkflow.includes(':app:assembleRelease') || releaseWorkflow.includes('assembleRelease'), 'android-release.yml must build native release APK');
  assert.ok(releaseWorkflow.includes(':app:bundleRelease') || releaseWorkflow.includes('bundleRelease'), 'android-release.yml must build native release AAB');
  assert.equal(releaseWorkflow.includes('npx cap'), false, 'android-release.yml must NOT use Capacitor');
  assert.equal(fs.existsSync(path.resolve('docs/GUIA_DO_USUARIO.md')), true, 'docs/GUIA_DO_USUARIO.md must exist');
});




