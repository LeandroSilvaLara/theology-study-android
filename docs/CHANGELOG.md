# Changelog — Plano Teológico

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
