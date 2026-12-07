# Plano Teológico — Aplicativo Android Nativo (v4.2)

Aplicativo Android 100% nativo desenvolvido em **Kotlin**, **Jetpack Compose**, **Material Design 3**, **Clean Architecture (17 módulos)**, **MVVM**, **Room Database v4**, **Preferences DataStore**, **Hilt**, **WorkManager**, **Glance Widget** e **Android Credential Manager** (**zero WebView / zero Capacitor**).

## Estrutura Modular (17 módulos)

- `:app` — Shell principal (`MainActivity`), navegação responsiva (`NavigationBar` em celulares e `NavigationRail` em tablets), `PlanoTeologicoApplication`, notificações locais (`WorkManager`), widget Glance, exportador PDF e empacotamento de `assets/planData.json`.
- `:core:model` — Modelos imutáveis de domínio, planos multi-ano, `CustomBook` com `bookFormat` (`Físico`/`Digital`/`Kindle`) e status `Lista de desejos`, relatórios acadêmicos e `UiState`.
- `:core:common` — Conversor de datas seriais do Excel (`1899-12-30`), parser oficial `CurriculumJsonParser` com validação de integridade, `ProgressCalculator`, `GradeValidator`, `TimestampConflictResolver` e motores de filtro.
- `:core:designsystem` — Design System 4.0 / 4.1 (Light/Dark/Sepia, tipografia 15 níveis, tokens de espaçamento e contraste).
- `:core:ui` — 38 componentes DS 3.0 + 20 componentes/gráficos Canvas DS 4.0 + 11 componentes DS 4.1 (`TheologyGoogleSignInButton`, `TheologyAccountCard`, `TheologySyncStatus`, `TheologySyncDialog`, `TheologyBookForm`, etc.).
- `:core:database` — Room Database v4 com migrações não-destrutivas (`MIGRATION_1_2`, `MIGRATION_2_3`, `MIGRATION_3_4`), `EncryptedSessionStore` (Android Keystore AES-256-GCM), `GoogleCredentialAuthHelper`, `CloudSyncGateway` (paridade completa Web ↔ Android nas 6 tabelas normalizadas + `user_progress`) e injeção em tempo de build via `BuildConfig` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GOOGLE_WEB_CLIENT_ID`).
- `:core:navigation`, `:core:testing`, `:feature:home`, `:feature:lessons`, `:feature:devotional`, `:feature:calendar`, `:feature:library`, `:feature:assignments`, `:feature:notes`, `:feature:progress`, `:feature:settings`.

## Configuração de Build-Time (Google Login & Supabase)

Para que o usuário final entre com Google em 1 toque sem configurar URLs ou Client IDs, forneça as chaves públicas via variáveis de ambiente ou `~/.gradle/gradle.properties` (nunca versione segredos):

```properties
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA_ANON
GOOGLE_WEB_CLIENT_ID=SEU_WEB_CLIENT_ID.apps.googleusercontent.com
```

> O `core/database/build.gradle.kts` valida e recusa automaticamente chaves `service_role`.

## Como Compilar e Testar (JDK 17 + Android SDK 35)

```bash
# Testes unitários JVM
./gradlew :core:common:test :feature:home:testDebugUnitTest :app:testDebugUnitTest

# Lint Android
./gradlew :app:lintDebug

# APK de depuração
./gradlew :app:assembleDebug

# APK e AAB de release (assinados via env vars ANDROID_KEYSTORE_PATH / PASSWORD / KEY_ALIAS / KEY_PASSWORD)
./gradlew :app:assembleRelease :app:bundleRelease

# Testes instrumentados (emulador ou dispositivo conectado)
./gradlew :core:database:connectedDebugAndroidTest :app:connectedDebugAndroidTest
```

Consulte [`../docs/GOOGLE_AUTH_SETUP.md`](../docs/GOOGLE_AUTH_SETUP.md) para detalhes de SHA-1 Debug/Release no Google Cloud Console e [`../docs/ANDROID_BUILD_GUIDE.md`](../docs/ANDROID_BUILD_GUIDE.md) para build em Windows e CI/CD.
