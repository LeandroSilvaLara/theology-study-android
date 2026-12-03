# Guia de Build, Testes e Publicação — Plano Teológico 2027 (Android Nativo)

## 1. Pré-requisitos do Ambiente
- **JDK 17** (Temurin / JetBrains Runtime / Corretto 17) configurado em `JAVA_HOME`.
- **Android Studio Ladybug (2024.2+)** ou superior.
- **Android SDK**:
  - `compileSdk = 35`
  - `targetSdk = 35`
  - `minSdk = 24` (com `coreLibraryDesugaring` habilitado para `java.time`)
  - Android SDK Build-Tools 35.x e Platform-Tools (`adb`).
- **Gradle 8.10.2** (compatível com AGP `8.7.3`, Kotlin `2.0.21` e KSP `2.0.21-1.0.28`).

---

## 2. Bootstrap do Gradle Wrapper (`gradle-wrapper.jar`)
Os scripts `/android/gradlew` e `/android/gradlew.bat` e o arquivo `/android/gradle/wrapper/gradle-wrapper.properties` já estão configurados para **Gradle 8.10.2**. Como binários `.jar` não são gerados sem Gradle instalado no contêiner, execute um dos passos abaixo na primeira abertura local:

- **Opção A (Android Studio — recomendada):** abra a pasta `/android` diretamente no Android Studio; a IDE sincroniza o projeto e provisiona automaticamente o Gradle 8.10.2.
- **Opção B (Linha de comando com Gradle instalado):**
  ```bash
  cd android
  gradle wrapper --gradle-version 8.10.2
  chmod +x gradlew
  ```

---

## 3. Comandos de Compilação, Lint e Testes

```bash
cd android

# 1. Compilação APK Debug (valida os 17 módulos, KSP/Room, Hilt e Compose)
./gradlew :app:assembleDebug

# 2. Testes Unitários JVM (Domínio, SM-2, Planner, Analytics, Backup, Sync/Privacidade, ViewModels)
./gradlew testDebugUnitTest

# 3. Android Lint (API minSdk 24, acessibilidade, recursos e segurança)
./gradlew :app:lintDebug

# 4. Testes Instrumentados (Room Persistência, Migração v1->v2 e Compose UI) — requer emulador ou aparelho conectado
./gradlew :app:connectedDebugAndroidTest
```

### Verificação dos Schemas Exportados do Room
Durante a compilação KSP do módulo `:core:database`, o Room exportará automaticamente o arquivo de schema em:
```
android/core/database/schemas/br.com.planoteologico2027.core.database.PlanoDatabase/2.json
```
Versione esse arquivo no Git para garantir auditoria contínua de futuras migrações (`MIGRATION_2_3`, etc.).

---

## 4. Build de Release (AAB / APK Assinado)
1. Gere sua keystore de release fora do repositório (nunca commite arquivos `.jks` ou senhas).
2. Configure a assinatura no `signingConfigs` ou via Android Studio (*Build → Generate Signed App Bundle / APK*).
3. Execute:
   ```bash
   cd android
   ./gradlew :app:bundleRelease
   ```
   O build de release aplica `isMinifyEnabled = true` e `isShrinkResources = true` com `proguard-rules.pro`.

---

## 5. Configuração Opcional do Supabase (Sincronização + RLS)
O aplicativo funciona **100% offline** sem Supabase. Caso deseje habilitar sincronização entre dispositivos:

1. Crie um projeto no Supabase.
2. Aplique as migrations SQL em ordem via Supabase CLI ou SQL Editor:
   - `supabase/migrations/202612010001_user_progress.sql`
   - `supabase/migrations/202612020001_sync_v2_tombstones_rls.sql`
3. Valide o isolamento RLS executando `supabase/tests/rls_isolation_test.sql` no PostgreSQL (a transação realiza `ROLLBACK` ao final sem deixar resíduos).
4. Faça deploy da Edge Function de exclusão de conta definindo a allowlist de origens (sem wildcard `'*'`):
   ```bash
   supabase secrets set ALLOWED_ORIGINS="https://seu-dominio.com"
   supabase functions deploy delete-account
   ```
5. No aplicativo Android (*Perfil → Sincronização opcional*), informe apenas:
   - **URL HTTPS** do projeto (`https://<ref>.supabase.co`)
   - **Chave pública `anon key`** (jamais utilize `service_role`).
6. Por padrão, **Caderno Teológico** e **Diário Devocional/Orações** permanecem 100% locais; ative os interruptores de consentimento explícito apenas se desejar sincronizá-los.

---

## 6. Integração Contínua (GitHub Actions) e Inspeção Visual de Previews

### 6.1 Pipeline Automatizado (`.github/workflows/android-ci.yml`)
O repositório inclui um workflow dedicado de CI/CD Android acionado em `push`, `pull_request` e `workflow_dispatch`:
1. Valida a integridade oficial de `planData.json` (`scripts/validate-plan-data.mjs`) e a suíte estrutural (`scripts/verify-android-project.test.ts`).
2. Verifica o Gradle Wrapper (`gradlew`, `gradlew.bat`, `gradle-wrapper.properties`, presença de `gradle-wrapper.jar` e validação de checksum via `wrapper-validation-action@v3`).
3. Provisiona **JDK 17 (Temurin)**, **Android SDK 35** e cache do Gradle 8.10.2.
4. Executa `./gradlew :app:assembleDebug`, `./gradlew testDebugUnitTest` e `./gradlew :app:lintDebug`, publicando APK de debug e relatórios como artefatos.
5. Executa o job separado `android-instrumented-tests` em `macos-latest` com emulador Android API 34 (`reactivecircus/android-emulator-runner@v2`) rodando `./gradlew :app:connectedDebugAndroidTest`.

> **Atenção:** Antes da primeira execução do CI, gere e versione o binário oficial `android/gradle/wrapper/gradle-wrapper.jar` conforme a Seção 2 acima.

### 6.2 Inspeção Visual via Jetpack Compose Previews
Todas as **13 telas principais** possuem composables stateless `*Screen` e previews dedicados em:
- `android/app/src/main/java/br/com/planoteologico2027/preview/PlanoScreenPreviews.kt`
- `android/app/src/main/java/br/com/planoteologico2027/preview/PreviewSampleData.kt` (isolado em `internal object`, sem uso em produção)

Abra `PlanoScreenPreviews.kt` no **Android Studio (aba Split / Design)** para inspecionar instantaneamente os cenários **Light**, **Dark** (`UI_MODE_NIGHT_YES`), **Sépia** (`ReadingTheme.SEPIA`), **Fonte Grande** (`fontScale = 1.3f`), **Telefone** (`411dp × 891dp`) e **Tablet** (`1280dp × 800dp`) sem necessidade de emulador.

