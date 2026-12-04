# Prontidão para Release — Plano Teológico (v4.1)

## 1. Status Geral de Prontidão

| Área | Status | Observações |
|---|---|---|
| **Web App (React/Vite/Dexie v3)** | **PRONTO PARA HOMOLOGAÇÃO** | Build, TypeScript, lint, testes unitários (`studyEngines.test.ts`, `planEngine.test.ts`, `verify-android-project.test.ts`) e fluxo completo Playwright E2E validados. |
| **Integridade do Currículo 2027** | **APROVADO** | `planData.json` (Web e Android) 100% preservado (`261` encontros, `365` devocionais, `109` obras, `225` índices, `38` entregas). |
| **Migrações & Segurança RLS** | **PRONTO PARA DEPLOY NO SUPABASE** | Migração v3 não-destrutiva + `FORCE ROW LEVEL SECURITY` + `rls_isolation_test.sql` criados; aplicar no projeto Supabase conforme `docs/GOOGLE_AUTH_SETUP.md`. |
| **Autenticação Google & Sync Ao Vivo** | **AGUARDANDO CREDENCIAIS EXTERNAS** | Código real PKCE (Web) e Credential Manager (Android) implementado sem simulações; ativar Client IDs no Google Cloud Console + Supabase. |
| **Android Nativo (Room v3 + Compose)** | **BLOCKED_BY_ENVIRONMENT** | Código Kotlin/Compose/Room v3 implementado e validado por auditoria automatizada (zero WebView, zero TODO/FIXME/Log); compilação Gradle (`assembleDebug`, `testDebugUnitTest`, `connectedDebugAndroidTest`) deve ser executada em ambiente com JDK 17 + Android SDK ou via `.github/workflows/android-ci.yml`. |

## 2. Sincronização com GitHub

- Repositório alvo: `https://github.com/LeandroSilvaLara/theology-study-android`
- Branch: `main`
- Mensagem de commit recomendada:
  `feat: add Google authentication, cloud sync, multi-year plans and customizable subjects and library`
- Verificação de segurança pré-push: nenhum arquivo `.env`, token, chave `service_role` ou keystore incluído (todos cobertos por `.gitignore`).
