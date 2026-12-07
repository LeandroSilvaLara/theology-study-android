# Relatório de Testes e Verificação — Plano Teológico (v4.2)

## 1. Suítes Executadas Neste Ambiente (100% Aprovadas)

| Suíte / Ferramenta | Comando / Método | Escopo Verificado | Resultado |
|---|---|---|---|
| **Integridade Curricular Oficial** | `node scripts/validate-plan-data.mjs` | Contagens oficiais (`261` encontros = `241` aulas + `20` revisões, `365` devocionais, `109` obras, `225` índices, `38` entregas), dias da semana e exclusão de abas pessoais. | **APROVADO** |
| **Testes Unitários EdTech & Analytics** | `npx --yes tsx --test src/lib/studyEngines.test.ts` | SM-2 flashcards, Pomodoro, streaks, métricas reais sem dados fabricados, gráficos, preflight de backup e exportadores. | **APROVADO (6/6)** |
| **Testes Unitários Multi-Ano & Biblioteca** | `npx --yes tsx --test src/lib/planEngine.test.ts` | Duplicação sem copiar progresso, redistribuição de datas (3 estratégias), denominadores dinâmicos sem `NaN`, isolamento 2027 vs 2028, validação de livros/ISBN/URLs seguras, duplicidade, percentual honesto de leitura, Outbox backoff e conflitos. | **APROVADO (9/9)** |
| **Contrato de Sincronização Web ↔ Android v4** | `npx --yes tsx --test src/lib/syncContract.test.ts` | `computeBookReadingPercent` com `'Lista de desejos'`, `buildUnifiedLibraryCatalog` com `Kindle`/`Físico`/`Digital`, `resolveSyncConflict` determinístico, `computeBackoffMs` e paridade de tabelas/PK composta `(user_id, id)`/`book_format` entre Web, Android e PostgreSQL v4. | **APROVADO (5/5)** |
| **Auditoria Estrutural Android + DS 4.0/4.1 + CI/CD** | `npx --yes tsx --test scripts/verify-android-project.test.ts` | Paridade byte a byte `planData.json`, DAG de 17 módulos Gradle, balanceamento de chaves Kotlin, zero `WebView`/`TODO`/`FIXME`/`Log`/migração destrutiva/JWT hardcoded, Room v4 `MIGRATION_3_4`, `BuildConfig` zero-config, PostgreSQL v4 PK composta + `FORCE RLS`, `.github/workflows/android-release.yml` 100% Gradle nativo (zero Capacitor) e documentação completa incluindo `docs/GUIA_DO_USUARIO.md`. | **APROVADO (12/12)** |
| **Build de Produção Web + TypeScript + Lint** | `npm run build` (`tsc -b` + Vite) + `npm run lint` | Compilação TypeScript estrita, bundle Vite de produção e verificação de lint sem erros. | **APROVADO** |
| **Teste E2E em Navegador Real (Playwright Chromium)** | Headless Chromium em `http://localhost:3000` (1440×900 e 390×844) | Modal de boas-vindas (`Entrar com Google` + `Continuar sem conta`), supressão após reload, atalhos rápidos na Home (`Novo livro`, `Nova disciplina`, `Nova aula`, `Nova avaliação`), cadastro de livro pessoal formato **Kindle** (400 págs / 100 lidas = 25%) com persistência no IndexedDB após reload, enfileiramento Outbox (`Alterações pendentes: 1`) no modal de Sincronização com toggles privados desativados por padrão, layout mobile 390×844 com zero overflow horizontal (`scrollWidth=390`, `innerWidth=390`) e **0 erros de console / página**. | **APROVADO** |

> **Total de testes automatizados executados:** **32/32 aprovados** (0 falhas, 0 ignorados).

---

## 2. Verificações Não Executáveis Neste Ambiente (`BLOCKED_BY_ENVIRONMENT`)

| Verificação | Classificação | Motivo | Como Executar Externamente |
|---|---|---|---|
| **Build Android Gradle, APK/AAB, Testes JVM & Instrumentados** (`./gradlew :app:assembleDebug :app:assembleRelease :app:bundleRelease :app:testDebugUnitTest :app:lintDebug connectedDebugAndroidTest`) | **Não testado** (`BLOCKED_BY_ENVIRONMENT`) | Este container Linux não possui JDK 17, Android SDK nem emulador Android. | Executar localmente com Android Studio / JDK 17 (`.\scripts\build-apk-windows.ps1` ou `./gradlew`) ou via GitHub Actions (`.github/workflows/android-ci.yml` e `.github/workflows/android-release.yml`). |
| **Login Google OAuth (Web) & Credential Manager (Android) + Sync Ao Vivo** | **Não testado ao vivo** (`BLOCKED_BY_ENVIRONMENT`) | Credenciais reais do Google Cloud Console e instância Supabase não estão provisionadas neste ambiente. | Configurar conforme `docs/GOOGLE_AUTH_SETUP.md` e homologar em navegador + dispositivo Android físico com conta Gmail real. |
| **Execução SQL RLS em PostgreSQL Real** (`supabase/tests/rls_isolation_test.sql`) | **Não testado ao vivo** (`BLOCKED_BY_ENVIRONMENT`) | Sem conexão a banco PostgreSQL/Supabase remoto neste ambiente. | Executar as 3 migrações em ordem no Supabase SQL Editor e rodar `supabase/tests/rls_isolation_test.sql`. |
