# Relatório de Testes e Verificação — Plano Teológico 2027

## 1. Aviso Obrigatório de Transparência (`BLOCKED_BY_ENVIRONMENT`)
> **Status geral de validação Android: `BLOCKED_BY_ENVIRONMENT`.**
>
> A compilação Android nativa e a execução de testes Gradle/JUnit/Room/Lint/Compose UI permanecem **bloqueadas neste ambiente** porque o contêiner Linux não possui **JDK 17 (`java`/`javac`)**, **Gradle** nem **Android SDK (`adb`/`sdkmanager`)**.
>
> Os testes estruturais, verificações de integridade do JSON e o build TypeScript/Vite do web app legado **NÃO** constituem evidência de compilação, execução de testes ou aprovação do aplicativo Android nativo. Consulte `docs/REQUIREMENTS_TRACEABILITY.md` e `docs/RELEASE_READINESS.md`.

---

## 2. Verificações Executadas Neste Ambiente

### 2.1 Suíte Automatizada de Auditoria Estrutural e Aceitação (`scripts/verify-android-project.test.ts`)
Executada via `npx --yes tsx --test scripts/verify-android-project.test.ts`:
- **Integridade oficial de `planData.json`**:
  - Comparação byte a byte entre a fonte oficial e `/android/app/src/main/assets/planData.json`.
  - Contagens exatas confirmadas: **261 encontros** (**241** `Aula` + **20** `Revisão`), **365 devocionais**, **109 livros**, **225 unidades de índices**, **38 entregas**.
  - Exclusão verificada das abas pessoais `Biblioteca Kindle` e `Livros físicos`.
  - Conversão de datas Excel com origem `1899-12-30`.
- **Integridade Gradle e DAG Modular**:
  - Presença dos **17 módulos** declarados em `settings.gradle.kts`, cada um com `build.gradle.kts`, incluindo `ksp(libs.androidx.hilt.compiler)` em `:app`.
  - Validação de todos os aliases `libs.*` e `libs.plugins.*` contra `gradle/libs.versions.toml`.
  - Detecção de ciclos (DFS/ordenação topológica): **0 dependências circulares**.
- **Análise Estática de Código Kotlin, Completude e Segurança**:
  - Correspondência `package` ↔ diretório e balanceamento sintático de chaves em todos os arquivos `.kt`.
  - **0 ocorrências** de `TODO`, `FIXME`, `NotImplementedError`, `UnsupportedOperationException` ou `android.util.Log` no código de produção em `/android/`.
  - **0 ocorrências** de `android.webkit.WebView` e `fallbackToDestructiveMigration` em `/android/`.
  - **0 chaves JWT / `service_role`** embutidas no código-fonte.
  - `setRandomizedEncryptionRequired(true)` e zeragem de buffers (`fill(0)`) em `EncryptedSessionStore.kt`; reset de Outbox/cursor na troca de conta e validação `row.userId == expectedUserId` em `CloudSyncGateway.kt`.
  - `android:usesCleartextTraffic="false"` e registro de `PlanoStudyWidgetReceiver` confirmados no `AndroidManifest.xml`; ausência de CORS wildcard `'*'` em `supabase/functions/delete-account/index.ts`.
- **Alinhamento Room v2, Design System 2.0, Previews e CI**:
  - Todas as novas colunas de `personal_notes` e `sync_queue` em `MIGRATION_1_2` conferidas 1-para-1 com `PlanoEntities.kt`; `version = 2` e `exportSchema = true`.
  - Todos os **18 componentes `Theology*`** e tokens oficiais de cor verificados.
  - Cobertura de `@Preview` em `PlanoScreenPreviews.kt` para todas as **13 telas principais** (Light, Dark, Sépia, Fonte Grande `1.3f`, Telefone e Tablet `1280dp`).
  - Workflow `.github/workflows/android-ci.yml` e documentos `docs/REQUIREMENTS_TRACEABILITY.md` / `docs/RELEASE_READINESS.md` verificados.

### 2.2 Verificação do Web App Legado (Separado do Android Nativo)
- `npm run build` (`compile_applet`) e `npm run lint` (`tsc --noEmit`) executados apenas para garantir que o legado web do workspace permanece íntegro sem regressões. **Não representa build Android.**

---

## 3. Suíte Android Implementada (Execução Bloqueada Neste Ambiente — Requer JDK 17 + Android SDK 35)

| Tipo de Teste | Arquivo | Escopo Coberto | Status Neste Ambiente |
|---|---|---|---|
| Unitário JVM (Domínio/Currículo) | `android/core/common/src/test/.../CurriculumAndCalculatorsTest.kt` | Conversão Excel `1899-12-30`, parsing oficial 261/365/109/225/38, notas 0–10 e cálculos de progresso. | **`BLOCKED_BY_ENVIRONMENT`** (requer JDK 17 + Gradle) |
| Unitário JVM (Motores EdTech) | `android/core/common/src/test/.../EdTechEnginesTest.kt` | Algoritmo SM-2 (intervalos e piso 1.3), Planejador Adaptativo preservando datas oficiais 2027, Streaks e disclaimer de projeção, `BackupPreflightValidator` (incluindo datas ISO de `studySessions` e `devotionalJournal`), exportadores CSV/Markdown/PDF (alinhado às assinaturas atuais). | **`BLOCKED_BY_ENVIRONMENT`** (requer JDK 17 + Gradle) |
| Unitário JVM (Sincronização/Privacidade) | `android/core/database/src/test/.../CloudSyncLogicTest.kt` | Resolução determinística de conflitos por versão/timestamp, backoff exponencial limitado a 30 min, gate de consentimento explícito para notas/diário privado e detecção de troca de conta (`accountSwitchDetectionTriggersResetOnlyWhenUserChanges`). | **`BLOCKED_BY_ENVIRONMENT`** (requer JDK 17 + Gradle) |
| Unitário JVM (ViewModels) | `android/feature/home/src/test/.../HomeViewModelTest.kt` e `android/feature/lessons/src/test/.../LessonsViewModelTest.kt` | Métricas reais na Home, round-trip de backup e filtragem dos 261 encontros por tipo e disciplina. | **`BLOCKED_BY_ENVIRONMENT`** (requer JDK 17 + Gradle) |
| Instrumentado Room (Persistência) | `android/core/database/src/androidTest/.../PlanoDatabasePersistenceTest.kt` | Reimportação curricular preservando integralmente progresso e notas pessoais. | **`BLOCKED_BY_ENVIRONMENT`** (requer Emulador/Dispositivo) |
| Instrumentado Room (Migração v1→v2) | `android/core/database/src/androidTest/.../PlanoDatabaseMigrationTest.kt` | Criação de banco SQLite v1 alinhado ao schema real e migração via `PlanoMigrations.MIGRATION_1_2` verificando zero perda de dados e criação das 7 tabelas EdTech. | **`BLOCKED_BY_ENVIRONMENT`** (requer Emulador/Dispositivo) |
| Instrumentado Compose UI | `android/app/src/androidTest/.../PlanoNavigationUiTest.kt` | Fluxo opcional de Onboarding (`"Pular"`) e navegação pelas 5 abas principais (`Início`, `Estudos`, `Devocional`, `Biblioteca`, `Perfil`). | **`BLOCKED_BY_ENVIRONMENT`** (requer Emulador/Dispositivo) |
| SQL/PostgreSQL RLS | `supabase/tests/rls_isolation_test.sql` | Isolamento estrito entre `user_a` e `user_b` em `SELECT`, `INSERT`, `UPDATE` e `DELETE` com `ROW LEVEL SECURITY` ativo. | **`BLOCKED_BY_ENVIRONMENT`** (requer instância Supabase/PostgreSQL) |

---

## 4. Comandos Obrigatórios para Validação Final Local ou via GitHub Actions CI
O pipeline `.github/workflows/android-ci.yml` executa automaticamente as etapas abaixo em runners com JDK 17 e Android SDK 35 (incluindo emulador API 34 para testes instrumentados):

```bash
cd android
./gradlew :app:assembleDebug
./gradlew testDebugUnitTest
./gradlew :app:lintDebug
./gradlew :app:connectedDebugAndroidTest
```
Consulte `docs/ANDROID_BUILD_GUIDE.md` e `docs/RELEASE_READINESS.md` para pré-requisitos completos e bootstrap do `gradle-wrapper.jar`.

