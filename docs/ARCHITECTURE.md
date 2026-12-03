# Arquitetura de Software — Plano Teológico 2027 (Android Nativo)

## 1. Visão Geral
O **Plano Teológico 2027** é um aplicativo Android nativo offline-first construído com **Kotlin 2.0.21**, **Jetpack Compose**, **Material Design 3**, **Clean Architecture**, **MVVM + Unidirectional Data Flow (UDF)**, **Room Database (v2)**, **Preferences DataStore**, **Hilt**, **Navigation Compose (rotas tipadas)**, **WorkManager** e **Jetpack Glance**.

> O aplicativo web legado na raiz (`src/`, Vite/React) é mantido de forma totalmente isolada do projeto Android nativo em `/android/`. Nenhuma tela Android utiliza WebView, HTML, React ou Capacitor.

---

## 2. Topologia Modular (17 Módulos — DAG Acíclico)

```
:app (MainActivity, NavHost tipado, Glance Widget, PdfReportExporter, WorkManager)
 ├── :core:navigation     (PlanoRoutes tipadas com @Serializable)
 ├── :core:designsystem   (Design System 2.0: Light, Dark, Sepia, Tokens, Typography, Haptics)
 ├── :core:ui             (18 componentes Theology*, EditorialComponents, AdaptiveMasterDetailPane, Previews)
 ├── :core:model          (Modelos de domínio imutáveis, UiState, EdTechModels, BackupEnvelope)
 ├── :core:common         (ExcelDateConverter 1899-12-30, CurriculumJsonParser, Calculators, EdTechEngines)
 ├── :core:database       (Room v2, MIGRATION_1_2, DAOs, DataStore, EncryptedSessionStore, CloudSyncGateway, UseCases)
 ├── :core:testing        (FakePlanoRepository, MainDispatcherRule)
 └── :feature:* (9 módulos independentes entre si)
      ├── :feature:home         (Dashboard compacto orientado a atividade imediata)
      ├── :feature:lessons      (Aulas 2027 + Master-Detail + StudyMode Pomodoro + Flashcards SM-2 + Simulados)
      ├── :feature:devotional   (Leitor Editorial Light/Dark/Sepia + Grifos/Favoritos + Diário Privado)
      ├── :feature:calendar     (Calendário 2027 + Planejador Adaptativo de Recuperação)
      ├── :feature:library      (Bibliografia oficial 109 obras + 225 índices + Aquisições)
      ├── :feature:assignments  (38 Entregas/Avaliações + Modelos Acadêmicos e Rubricas)
      ├── :feature:notes        (Caderno Teológico Avançado com tags, referências bíblicas e 1-toque para Flashcard)
      ├── :feature:progress     (Learning Analytics, gráfico semanal, streaks, marcos e declaração pessoal não oficial)
      └── :feature:settings     (Onboarding personalizado, Aparência/Leitura, Lembretes, Exportação SAF, Sync Supabase)
```

---

## 3. Separação de Camadas e Unidirectional Data Flow (UDF)
1. **Domain (`:core:model`, `:core:common`, `usecase`)**:
   - Regras puras de negócio sem dependência de Android: `ExcelDateConverter`, `CurriculumJsonParser`, `AcademicProgressCalculator`, `SpacedRepetitionEngine` (SM-2), `AdaptivePlannerEngine`, `LearningAnalyticsEngine`, `BackupPreflightValidator`, `ExportDataFormatter`.
   - UseCases dedicados (`ObserveLearningAnalyticsUseCase`, `GenerateRecoveryPlanUseCase`, `ReviewFlashcardUseCase`, `RecordStudySessionUseCase`, `ConvertNoteToFlashcardUseCase`, `ExportStudyDataUseCase`).
2. **Data (`:core:database`)**:
   - **Separação estrita entre currículo oficial e dados pessoais**: 11 tabelas somente-leitura do currículo (importação transacional idempotente em `replaceCurriculumOnly`) e 12 tabelas pessoais independentes (`lesson_progress`, `devotional_progress`, `assignment_progress`, `personal_notes`, `sync_queue`, `study_sessions`, `personal_reschedules`, `flashcards`, `quiz_questions`, `quiz_attempts`, `reading_highlights`, `devotional_journal`).
   - **Migração Room v1 → v2**: `PlanoMigrations.MIGRATION_1_2` evolui tabelas existentes com `ALTER TABLE` e cria as 7 tabelas EdTech com índices dedicados sem apagar nenhum dado pessoal. `exportSchema = true` exporta esquemas JSON via KSP para `core/database/schemas`.
   - **Backup & Restore Seguro**: `BackupPreflightValidator` valida versão de schema, notas (0–10), IDs e datas ISO antes de iniciar `database.withTransaction`.
3. **Presentation (`:feature:*`, `:core:designsystem`, `:core:ui`, `:app`)**:
   - ViewModels anotados com `@HiltViewModel` expõem `StateFlow<UiState<T>>` com `SharingStarted.WhileSubscribed(5_000)` coletado de forma lifecycle-aware (`collectAsStateWithLifecycle`).
   - Todas as **13 telas principais** separam estritamente o contêiner stateful `*Route` (integração Hilt/ViewModel) do composable stateless `*Screen` (UDF puro, testável e pré-visualizável). Os previews multi-tema/dispositivo residem em `:app` (`PlanoScreenPreviews.kt` + `internal object PreviewSampleData`, sem referências em produção).
   - `SavedStateHandle` preserva estado ativo do cronômetro de estudo/Pomodoro contra morte de processo.
   - `android/app/build.gradle.kts` declara `ksp(libs.androidx.hilt.compiler)` para geração de código de `@HiltWorker` (`StudyReminderWorker` / `CloudSyncWorker`).
   - `compose-stability.conf` marca `java.time.*` e modelos imutáveis como estáveis para evitar recomposições desnecessárias em listas longas com `key` explícita.

---

## 4. Design System 2.0 e Acessibilidade
- **Paleta Editorial Teológica**: Verde Floresta `#12382D`, Azul Marinho `#172F47`, Dourado Fosco `#C4A46C`, Pergaminho Marfim `#F8F5EE`, Dark `#101914`/`#1B2921`, e Tema Sépia `#F4ECD8`/`#3B2F23` para leitura prolongada.
- **18 Componentes `Theology*`**: `TheologyButton`, `TheologyCard`, `TheologyTopAppBar`, `TheologyNavigationBar`, `TheologyTextField`, `TheologySearchBar`, `TheologyProgressIndicator`, `TheologyBottomSheet`, `TheologyDialog`, `TheologyEmptyState`, `TheologyErrorState`, `TheologySkeleton`, `TheologyCalendar`, `TheologyLessonCard`, `TheologyDevotionalCard`, `TheologyBookCard`, `TheologyStatCard`, `TheologyFilterChip`.
- **Responsividade**: `NavigationBar` em telefones compactos, `NavigationRail` em telas médias/expandidas e `AdaptiveMasterDetailPane` na lista de aulas em tablets.
- **Acessibilidade**: alvos táteis mínimos de `48dp`, escala de fonte configurável (`0.85x–1.35x`), espaçamento entre linhas (`1.0x–1.45x`), feedback tátil opcional (`LocalHapticsEnabled`) e `contentDescription` semântico.

---

## 5. Sincronização Opcional Offline-First (Supabase + RLS)
- **Zero bloqueio offline**: o app opera integralmente sem conta ou internet.
- **Autenticação e Transporte Real**: `SupabaseCloudSyncGateway` usa OkHttp HTTPS contra `/auth/v1/*` e `/rest/v1/user_progress`, com renovação automática de `refresh_token` (protegida contra token vazio), preservação estrita de `CancellationException` em corrotinas (`runSuspendCatching`) e validação defensiva `row.userId == expectedUserId` ao aplicar linhas remotas.
- **Sessão Criptografada**: `EncryptedSessionStore` cifra `access_token` e `refresh_token` com chave AES-256-GCM armazenada no Android Keystore (`AndroidKeyStore`, `setRandomizedEncryptionRequired(true)`, validação de IV de 12 bytes, zeragem de buffers em memória e recuperação segura de `GeneralSecurityException`), excluída do backup em nuvem do Android (`backup_rules.xml` / `data_extraction_rules.xml`).
- **Isolamento na Troca de Conta**: ao detectar mudança de `userId` autenticado (`handleAccountSwitchIfNeeded`), o gateway reinicia o cursor de sincronização e limpa a fila pendente local (`clearSyncQueue()`), impedindo mistura de eventos entre contas diferentes no mesmo aparelho.
- **Outbox Pattern + Tombstones + Backoff**: mutações gravam na fila local `sync_queue` com `recordVersion`, `isDeleted`, `retryCount`, `nextRetryAtEpochMillis` (backoff exponencial limitado a 30 min) e `isPrivateContent`.
- **Consentimento Explícito de Privacidade**: `allowPrivateNotesSync` e `allowDevotionalJournalSync` iniciam como `false`. Sem opt-in explícito, notas privadas e diário/orações nunca saem do aparelho.
- **Isolamento no Servidor**: PostgreSQL com RLS estrito (`auth.uid() = user_id`), índice `(user_id, updated_at DESC)`, suporte a tombstones (`deleted_at`) e Edge Function `delete-account` com CORS restrito por allowlist (`ALLOWED_ORIGINS`).

---

## 6. Widget Jetpack Glance e Privacidade
`PlanoStudyGlanceWidget` (`PlanoStudyWidgetReceiver`) exibe na tela inicial apenas:
1. Próxima aula programada (disciplina, tema e data);
2. Referência bíblica do devocional do dia;
3. Contagem agregada de progresso (`X/261 encontros`);
4. Atalho "Continuar →" abrindo `MainActivity`.

Por design arquitetural, o widget nunca consulta nem renderiza notas pessoais, reflexões do diário devocional ou pedidos de oração.
