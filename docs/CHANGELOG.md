# Changelog — Plano Teológico

## [4.5.0] — Definitiva Google Auth PKCE, SyncCoordinator Single-Flight, Dexie v6 Multiusuário & Central de Sincronização Honesta

### Adicionado e Corrigido
- **Autenticação Google OAuth PKCE S256 (Estratégia Única — Web)**:
  - Singleton `initializeAuthSessionOnce()` compatível com React StrictMode usando exclusivamente `detectSessionInUrl: true` (eliminada qualquer chamada duplicada manual a `exchangeCodeForSession`).
  - Handoff confiável para fora de iframes (`?auth_action=google_signin` / `?auth_action=google_switch`) com limpeza automática da URL e mensagens de erro claras em pt-BR.
  - Validação ativa de sessão (`verifyAuthenticatedSessionUser`) antes de gravar em qualquer tabela.
- **Motor de Sincronização Honesto & `SyncCoordinator` (`src/lib/syncCoordinator.ts`)**:
  - Single-flight mutex por usuário, coalescência de disparos concorrentes, debounce de mutações, timer exato de backoff exponencial (`nextRetryAt`, eliminando loop infinito), cancelamento por `epoch` no logout/troca de conta e coordenação entre abas (Web Locks + `BroadcastChannel`).
  - Novo estado **`partial` (`Sincronização parcial`)** na Web e no Android (`CloudSyncState.Partial`): o aplicativo **nunca** exibe "Tudo atualizado" nem avança `lastSyncedAt` / cursor incremental se houver falhas ou itens sincronizáveis pendentes.
  - Pull incremental paginado (`500` registros/página) nas 8 tabelas, auto-ensure não-destrutivo de registros pais (`ignoreDuplicates: true` / `Prefer: resolution=ignore-duplicates`) e guarda otimista do Outbox (`commitOutboxItemSynced` / `markSyncedIfUnchanged`).
- **Isolamento Multiusuário Não-Destrutivo & Auditoria dos 347 Livros Seed**:
  - Migração Dexie em 3 estágios **v3 → v4 (backup) → v5 → v6 (`[scope+id]`)** preservando 100% dos registros locais e permitindo múltiplos usuários no mesmo navegador sem colisão de `plan-official-2027`.
  - Importação da biblioteca seed (`libraryImportSeed.json`, 347 obras) tornada idempotente com IDs determinísticos (`seed-lib-...`) e classificação separada na Central de Sincronização (`Alterações pessoais` vs `Acervo importado` vs `Privados locais`).
  - Nova **Central de Sincronização 4.5** (`TheologySyncDialog` + `SyncSettingsPage`) com métricas reais (Enviados, Recebidos, Pendentes, Erros, Privados locais), painel expansível `Visualizar detalhes`, `Tentar novamente` e **Exportar / Restaurar backup JSON**.
- **PostgreSQL v5, PWA Cache v4.5 & Alinhamento Android Nativo**:
  - Nova migração SQL não-destrutiva `supabase/migrations/202612070002_sync_v45_rls_and_entities.sql` (`quiz_attempt`, `highlight`, política `owner_update` em `subject_books`, índices incrementais).
  - Workbox `cacheId` atualizado para `'plano-teologico-v4-5-sync'`.
  - Android alinhado com Room v5 (`MIGRATION_4_5` — índices `ownerUserId`), `syncMutex.withLock`, pull paginado, `resolution=ignore-duplicates`, `markSyncedIfUnchanged` e `CloudSyncState.Partial` na UI Compose.
  - Novo guia [`docs/CLOUD_SYNC_TROUBLESHOOTING.md`](CLOUD_SYNC_TROUBLESHOOTING.md) e suíte expandida (`src/lib/syncCoordinator.test.ts` + novos testes em `src/lib/syncContract.test.ts`).

## [4.2.0] — Prontidão de Produção: Google Auth Zero-Config, Sync Bidirecional v4, Pipeline Nativo Android & UX Mobile

### Adicionado e Corrigido
- **Autenticação Google Pronta para o Usuário Final (Web & Android)**:
  - Injeção de configuração pública em build-time (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_WEB_CLIENT_ID` na Web; `BuildConfig` em `:core:database` no Android com rejeição automática de chaves `service_role`).
  - Modal de boas-vindas DS 4.1 (`TheologyAuthWelcomeModal` na Web e Onboarding Step 0 renovado no Android) com **Entrar com Google** e **Continuar sem conta (modo offline)**.
  - Remoção dos campos técnicos brutos da tela principal de Configurações no Android quando o build já inclui credenciais públicas; tratamento explícito em pt-BR para erros/cancelamentos do Credential Manager, troca de conta e `clearCredentialState` no logout.
  - Tratamento de erros de retorno OAuth na Web (`consumeOAuthRedirectError`) e correção de `migrateGuestDataToAccount`.
- **Sincronização Bidirecional Completa Web ↔ Android (PostgreSQL v4 + Room v4)**:
  - Migração PostgreSQL `202612070001_multiuser_pk_and_book_format.sql`: chaves primárias compostas `(user_id, id)` e FKs compostas em todas as 6 tabelas v3/v4, coluna `book_format` (`Físico`/`Digital`/`Kindle`), status `'Lista de desejos'` e entidade `'favorite'` em `user_progress`.
  - Migração Room não-destrutiva `MIGRATION_3_4` (database v4) adicionando `bookFormat` em `custom_books`.
  - `CloudSyncGateway.kt` (Android) e `src/lib/supabase.ts` (Web) alinhados para push/pull completo nas 6 tabelas normalizadas (`on_conflict=user_id,id`) + `user_progress` (`study_session`, `flashcard`, `favorite`, `note`/`devotional_journal` opt-in).
  - Nova suíte `src/lib/syncContract.test.ts` validando contrato Web ↔ Android ↔ PostgreSQL v4.
- **Pipeline Android 100% Nativo (Zero Capacitor)**:
  - `android/app/build.gradle.kts` com `signingConfigs.release` via variáveis de ambiente.
  - `.github/workflows/android-release.yml` reescrito para Gradle nativo (JDK 17, API 35, `assembleDebug`, `assembleRelease`, `bundleRelease`, `SHA256SUMS.txt` e release notes em pt-BR).
  - Scripts Windows (`scripts/build-apk-windows.ps1` e `scripts/build-release-windows.ps1`) atualizados para 100% Gradle nativo.
- **UX Mobile Web & Android + Guia do Usuário**:
  - Atalhos rápidos na Home (**Novo livro**, **Nova disciplina**, **Nova aula**, **Nova avaliação**) na Web e no Android.
  - Biblioteca com suporte a formato (**Físico**, **Digital**, **Kindle**), **Lista de desejos**, barra de progresso e aba **Meus livros** com CRUD completo no Android.
  - Criação de `docs/GUIA_DO_USUARIO.md` em português simples.

## [4.1.0] — Multi-Ano, Autenticação Google Real, Sync Interativo, Disciplinas e Biblioteca Dinâmica
- Implementação inicial de RF01–RF07 (Planos Multi-Ano, Disciplinas, Biblioteca Dinâmica, M:N `subject_books`, Aulas/Avaliações customizadas, DS 4.1, Room v3, PostgreSQL v3 + FORCE RLS).

## [4.0.0] — Premium Learning Experience & Design System 4.0
- Redesign completo do Dashboard (Bento Grid), 8 visualizações analíticas nativas (SVG Web + Compose Canvas Android), 20 novos componentes DS 4.0 e página dedicada de Analytics.

## [3.0.0] — Design System 3.0 & Auditoria Independente
- Consolidação de 38 componentes DS 3.0 paritários Web/Android, endurecimento de segurança (`EncryptedSessionStore`, `delete-account` CORS restrito) e matriz de rastreabilidade.
