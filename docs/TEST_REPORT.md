# Relatório de Testes e Verificação — Plano Teológico (v4.1)

## 1. Suítes Executadas Neste Ambiente

| Suíte / Ferramenta | Comando / Método | Escopo Verificado | Status |
|---|---|---|---|
| **Integridade Curricular Oficial** | `node scripts/validate-plan-data.mjs` | Contagens oficiais (`261` encontros, `365` devocionais, `109` obras, `225` índices, `38` entregas) e paridade Web <-> Android `planData.json`. | **VALIDADO** |
| **Testes Unitários EdTech & Analytics** | `npx --yes tsx --test src/lib/studyEngines.test.ts` | SM-2 flashcards, Pomodoro, streaks, métricas reais sem dados fabricados, analytics multi-ano. | **VALIDADO** |
| **Testes Unitários Multi-Ano & Biblioteca (RF02–RF07)** | `npx --yes tsx --test src/lib/planEngine.test.ts` | Duplicação de planos sem copiar progresso, shift de datas (3 estratégias), denominadores dinâmicos sem `NaN`, isolamento 2027 vs 2028, validação de livros/ISBN/XSS URLs, detecção de duplicidade, percentual honesto de leitura, Outbox backoff e resolução de conflitos. | **VALIDADO** |
| **Auditoria Estrutural Android + DS 4.0/4.1 + RLS** | `npx --yes tsx --test scripts/verify-android-project.test.ts` | 17 módulos Android, zero `WebView`, zero `TODO`/`FIXME`/`Log`, Room v3 `MIGRATION_2_3`, Credential Manager, paridade DS 3.0/4.0/4.1 Web+Android, PostgreSQL v3 `FORCE RLS`, 9 docs obrigatórios. | **VALIDADO** |
| **Build de Produção Web + Lint/Typecheck** | `npm run build` + `npm run lint` | Compilação TypeScript estrita + bundle Vite sem erros. | **VALIDADO** |
| **Teste E2E em Navegador Real (Playwright)** | Headless Chromium em `http://localhost:3000` (1440x900 e 390x844) | Diálogo interativo de Sync, criação do **Plano Teológico 2028**, criação da disciplina **Psicologia Pastoral**, cadastro de 2 livros + associação M:N + plano de leitura, aula personalizada marcada como concluída, verificação da Biblioteca (`111` obras = 109 + 2), Dashboard 2028 (`1/1 = 100%`), reload com persistência IndexedDB e retorno ao Plano 2027 (`0/261` intacto). | **VALIDADO** |

## 2. Verificações Bloqueadas pelo Ambiente (`BLOCKED_BY_ENVIRONMENT`)

| Verificação | Motivo | Como Executar Externamente |
|---|---|---|
| **Android Gradle Build & Testes Instrumentados** (`./gradlew assembleDebug testDebugUnitTest lintDebug`) | Container Linux não possui JDK 17, Android SDK nem emulador Android. | Executar localmente com Android Studio / JDK 17 ou via GitHub Actions (`.github/workflows/android-ci.yml`). |
| **Login Google OAuth / Credential Manager + Sync Remoto Ao Vivo** | Credenciais reais do Google Cloud Console e instância Supabase não estão provisionadas neste ambiente. | Seguir `docs/GOOGLE_AUTH_SETUP.md` e executar `supabase/tests/rls_isolation_test.sql` no PostgreSQL/Supabase. |
