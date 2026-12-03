# Prontidão para Release (Release Readiness) — Plano Teológico 2027 (Android Nativo)

## Decisão Atual de Release

| Critério Global | Status |
|---|---|
| **Status Geral de Aceitação e Release** | **`BLOCKED_BY_ENVIRONMENT`** |
| **Pronto para Publicação em Produção / Play Store?** | **NÃO (Aguardando compilação e testes reais em ambiente Android)** |

> **Motivo objetivo do bloqueio:** Este ambiente de contêiner Linux não dispõe de **JDK 17 (`java`/`javac`)**, **Gradle**, **Android SDK (`sdkmanager`/`adb`)** nem **Emulador Android**. Consequentemente, nenhum binário APK/AAB foi compilado aqui e nenhum teste JVM (`testDebugUnitTest`), Android Lint (`lintDebug`) ou teste instrumentado (`connectedDebugAndroidTest`) pôde ser executado.
>
> Verificações estáticas em Node/TypeScript e o build do web app legado **não substituem** a compilação e validação nativa Android.

---

## Checklist Objetivo dos Critérios de Aceitação

| # | Critério Obrigatório de Aceitação | Estado Atual | Evidência / Bloqueio |
|---|---|---|---|
| **1** | Compilação real do projeto Android (`./gradlew :app:assembleDebug` e `:app:bundleRelease`) | `BLOCKED_BY_ENVIRONMENT` | Código-fonte, 17 módulos, DAG acíclico e `libs.versions.toml` auditados estaticamente; **requer JDK 17 + Android SDK 35 + `gradle-wrapper.jar`**. |
| **2** | Execução real dos testes unitários (`./gradlew testDebugUnitTest`) | `BLOCKED_BY_ENVIRONMENT` | 5 suítes JUnit implementadas e alinhadas às assinaturas reais de produção; **requer execução em JDK 17**. |
| **3** | Execução real do Android Lint (`./gradlew :app:lintDebug`) | `BLOCKED_BY_ENVIRONMENT` | `coreLibraryDesugaring` habilitado, `usesCleartextTraffic="false"`, `backup_rules.xml`, zero `WebView`, zero `Log.*`; **requer execução real do Lint**. |
| **4** | Execução real dos testes instrumentados (`connectedDebugAndroidTest`) | `BLOCKED_BY_ENVIRONMENT` | `PlanoDatabasePersistenceTest`, `PlanoDatabaseMigrationTest` (v1→v2) e `PlanoNavigationUiTest` auditados e alinhados; **requer emulador/dispositivo Android**. |
| **5** | Validação da integridade curricular oficial (`planData.json`) | **VERIFICADO (Estático / Node)** | `261` encontros (`241` Aula + `20` Revisão), `365` devocionais, `109` livros, `225` unidades de índices, `38` entregas, zero abas pessoais, datas Excel `1899-12-30` e paridade byte a byte com `android/app/src/main/assets/planData.json`. *(Revalidação em Room JVM/Android ainda pendente.)* |
| **6** | Ausência de implementações incompletas ou fictícias em produção | **VERIFICADO (Estático)** | Zero `TODO`, `FIXME`, `NotImplementedError`, `UnsupportedOperationException`, repositórios mock em produção, callbacks vazios ou métricas hardcoded. |
| **7** | Segurança, privacidade e sincronização opcional (Supabase + RLS) | `BLOCKED_BY_ENVIRONMENT` | Código auditado e endurecido (AES-256-GCM com Keystore + IV aleatório obrigatório, zeroização de buffers, troca de conta limpando Outbox/cursor, verificação `row.userId`, opt-in privado = `false`, CORS allowlist em `delete-account`, RLS em `user_progress`). **Requer teste ao vivo contra instância Supabase + execução de `supabase/tests/rls_isolation_test.sql`.** |
| **8** | Validação visual exclusiva Android (Compose Previews + emulador/dispositivo) | `BLOCKED_BY_ENVIRONMENT` | Jetpack Compose `@Preview` atualizados para o **Design System 3.0** (`TheologyPreviews.kt` e `PlanoScreenPreviews.kt`: Light, Dark, Sépia, fonte `1.3x`, smartphone e tablet). **Requer inspeção visual renderizada no Android Studio / emulador.** |
| **9** | Design System 4.0 (Paleta DS 4.0, 58 Componentes `Theology*`, `TheologyCharts` Recharts + Compose Canvas) | **VERIFICADO (Estático + Web)** | Todos os 38 componentes DS 3.0 + 20 componentes DS 4.0 (`TheologyCharts`, Bento Grid, 14 KPIs reais, 8 gráficos analíticos, zero WebView no Android) validados por testes unitários, TypeScript e verificação em navegador real (Web). |
| **10** | Sincronização com GitHub (`LeandroSilvaLara/theology-study-android`, branch `main`) | **PENDENTE DE AÇÃO MANUAL** | `.gitignore` corrigido para versionar `android/` (mantendo build/caches/keystores/`.env` ignorados). O contêiner AI Studio não possui diretório `.git` nem credenciais de push; sincronize pela interface GitHub do AI Studio ou localmente preservando o histórico da `main` (sem force push). |

---

## Pré-requisitos Exatos para Desbloqueio (Go-Live Checklist)

Execute exatamente na ordem abaixo em uma estação de desenvolvimento com **JDK 17 + Android Studio Ladybug+ (SDK 35)** ou via GitHub Actions (`.github/workflows/android-ci.yml`):

1. **Sincronizar alterações com o repositório GitHub existente (`main`, sem `--force`):**
   - Pelo Google AI Studio: clique no ícone do **GitHub** (barra superior direita do editor) → **Save to GitHub / Commit & Push**, confirme o repositório `LeandroSilvaLara/theology-study-android`, branch `main`, com a mensagem:
     `feat: redesign premium learning dashboard with advanced analytics and design system v4`
   - Ou via terminal local após baixar/copiar os arquivos sobre o clone local da `main`:
     ```bash
     git pull --rebase origin main
     git status
     git add -A
     git commit -m "feat: redesign premium learning dashboard with advanced analytics and design system v4"
     git push origin main
     ```
2. **Gerar o wrapper oficial do Gradle 8.10.2 (sem binários fictícios):**
   ```bash
   cd android
   gradle wrapper --gradle-version 8.10.2
   chmod +x gradlew
   ```
   Faça commit do arquivo oficial `android/gradle/wrapper/gradle-wrapper.jar` gerado pelo Gradle.
3. **Validar integridade curricular, testes Web/Node e compilação Android Debug:**
   ```bash
   node scripts/validate-plan-data.mjs
   npx --yes tsx --test src/lib/studyEngines.test.ts
   npx --yes tsx --test scripts/verify-android-project.test.ts
   npm run build
   cd android
   ./gradlew :app:assembleDebug --stacktrace
   ```
4. **Executar testes unitários JVM e Android Lint:**
   ```bash
   ./gradlew testDebugUnitTest --stacktrace
   ./gradlew :app:lintDebug --stacktrace
   ```
5. **Versionar o schema Room v2 gerado pelo KSP:**
   Verifique e commite `android/core/database/schemas/br.com.planoteologico2027.core.database.PlanoDatabase/2.json`.
6. **Executar testes instrumentados em emulador Android (API 34/35) e dispositivo físico (API 24+):**
   ```bash
   ./gradlew :core:database:connectedDebugAndroidTest :app:connectedDebugAndroidTest --stacktrace
   ```
7. **Validar visualmente os `@Preview`s no Android Studio** (`TheologyPreviews.kt` e `PlanoScreenPreviews.kt`) em Light, Dark, Sépia, fonte `1.3x`, smartphone e tablet, além da renderização real do `PlanoStudyGlanceWidget`.
8. **Validar backend opcional Supabase (quando habilitado):**
   - Aplicar `supabase/migrations/202612010001_user_progress.sql` e `supabase/migrations/202612020001_sync_v2_tombstones_rls.sql`;
   - Executar `supabase/tests/rls_isolation_test.sql`;
   - Definir `ALLOWED_ORIGINS` e fazer deploy da Edge Function `delete-account`.
9. **Gerar AAB assinado de release (`./gradlew :app:bundleRelease`)** com keystore privada fora do repositório e validar em faixa de teste interno do Google Play Console.
