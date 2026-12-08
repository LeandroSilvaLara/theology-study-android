# Prontidão para Release — Plano Teológico (v4.5)

## 1. Matriz Honesta de Prontidão (QA Final)

| Área | Classificação | Observações Factuais |
|---|---|---|
| **Web App (React/Vite/Dexie v6 `[scope+id]` + `SyncCoordinator` + DS 4.1/4.5)** | **Aprovado** | Build de produção, TypeScript (`tsc -b`), lint, 5 suítes automatizadas (`validate-plan-data`, `studyEngines`, `planEngine`, `syncCoordinator`, `syncContract`, `verify-android-project` — **42/42 aprovados**) e E2E Playwright Chromium (migração real Dexie v3→v6, isolamento multiusuário, Central de Sincronização 4.5, limpeza de callback OAuth, 1440×900 e 390×844 com 0 erros de console) aprovados. |
| **Integridade do Currículo 2027** | **Aprovado** | `planData.json` (Web e Android) idênticos byte a byte (`261` encontros, `365` devocionais, `109` obras, `225` índices, `38` entregas). |
| **Infraestrutura Supabase Live Probes** | **Aprovado (Endpoints & RLS)** | Verificado ao vivo contra `https://dvyuduiruutymafxnpxx.supabase.co`: `/auth/v1/settings` retorna `external.google: true`; `/auth/v1/authorize?provider=google` retorna `HTTP 302` para `accounts.google.com` com o `client_id` público configurado; todas as 8 tabelas REST retornam `HTTP 401` (`42501`) para acesso anônimo. |
| **Login Google Interativo & Gravação Autenticada Multi-Dispositivo** | **PENDENTE DE HOMOLOGAÇÃO INTERATIVA** | O fluxo PKCE S256 (estratégia única sem troca duplicada) e a proteção anti-iframe (`?auth_action=google_signin`) estão implementados e testados estruturalmente, mas a autenticação real com senha/2FA da conta Gmail e a confirmação de gravação autenticada nas 8 tabelas exigem execução manual pelo desenvolvedor em aba *top-level* de navegador externo. |
| **Migração SQL Incremental v5 (`202612070002_sync_v45_rls_and_entities.sql`)** | **Pronta para aplicação no Supabase SQL Editor** | Migração 100% não-destrutiva adicionando `quiz_attempt`/`highlight` em `user_progress`, endurecendo `owner_update` em `subject_books` e criando índices `(user_id, updated_at asc)` nas 6 tabelas normalizadas. |
| **Android Nativo (Room v5 `MIGRATION_4_5` + `Mutex` + `Partial` + Compose)** | **BLOCKED_BY_ENVIRONMENT (Não testado em build/device)** | 17 módulos Kotlin/Compose/Room v5 auditados estaticamente (zero WebView, zero Capacitor, zero `TODO`/`FIXME`/`Log`, `syncMutex.withLock`, `CloudSyncState.Partial`, `resolution=ignore-duplicates` e `MIGRATION_4_5` verificados); compilação Gradle (`assembleDebug`, `assembleRelease`, `bundleRelease`, `testDebugUnitTest`, `lintDebug`, `connectedDebugAndroidTest`) não pode rodar neste container por ausência de JDK 17, Android SDK e emulador — executar via GitHub Actions (`.github/workflows/android-ci.yml` / `android-release.yml`) ou Android Studio. |

## 2. Checklist Final de Homologação Interativa (Usuário / Desenvolvedor)

1. Aplicar `supabase/migrations/202612070002_sync_v45_rls_and_entities.sql` no SQL Editor do projeto Supabase (100% não-destrutiva).
2. Abrir a aplicação fora do iframe em uma aba externa:
   - Dev: `https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?auth_action=google_signin`
   - Preview/Share: `https://ais-pre-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?auth_action=google_signin`
3. Concluir o login com a conta Gmail e verificar na **Central de Sincronização** a conta autenticada, o processamento do Outbox (pessoais + 347 obras seed) e o estado honesto (`Tudo atualizado` ou `Sincronização parcial` com detalhes).
4. Recarregar a página e confirmar a persistência da sessão e dos dados em uma segunda aba/dispositivo.
5. Acionar `.github/workflows/android-release.yml` (ou `./gradlew :app:assembleDebug` localmente) para gerar e testar o APK nativo v4.5 em aparelho Android.

## 3. Segurança Pré-Push

- Nenhum arquivo `.env`, token, `Client Secret`, `sb_secret_*`, `service_role` ou keystore `.jks` está versionado no repositório (todos cobertos por `.gitignore` e verificados automaticamente).
