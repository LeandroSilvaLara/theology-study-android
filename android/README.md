# Plano Teológico 2027 — Aplicativo Android Nativo

Aplicativo Android nativo desenvolvido em **Kotlin**, **Jetpack Compose**, **Material Design 3**, **Clean Architecture**, **MVVM**, **Room Database**, **Preferences DataStore**, **Hilt**, **Kotlin Serialization**, **Navigation Compose** e **WorkManager**.

## Estrutura Modular

- `:app` — Shell principal (`MainActivity`), navegação responsiva (`NavigationBar` em celulares e `NavigationRail` em tablets), `PlanoTeologicoApplication`, notificações locais (`WorkManager`) e empacotamento de `assets/planData.json`.
- `:core:model` — Modelos imutáveis de domínio, enums, relatórios acadêmicos, DTOs de backup e `UiState`.
- `:core:common` — Conversor de datas seriais do Excel (origem `1899-12-30` → `LocalDate`), parser oficial `CurriculumJsonParser` com validação de integridade, `ProgressCalculator`, `GradeValidator` e motores de filtro.
- `:core:designsystem` — Identidade editorial (Primary `#12382D`, Secondary `#C4A46C`, Background Light `#F8F5EE`, Surface Light `#FFFFFF`, Background Dark `#101914`, Surface Dark `#1B2921`, Text Primary Light `#242B27`), Light/Dark/System, tipografia editorial e tokens de espaçamento/forma.
- `:core:ui` — Componentes reutilizáveis (`EditorialCard`, `ProgressRing`, `LabeledProgressBar`, `LoadingSkeletonList`, `EmptyStateView`, `ErrorStateView`, `ConfirmDeleteDialog`).
- `:core:database` — Room Database offline-first separando fisicamente tabelas curriculares somente leitura das tabelas pessoais (`lesson_progress`, `devotional_progress`, `assignment_progress`, `personal_notes`, `sync_queue`), `UserPreferencesDataStore` e `CloudSyncGateway` compatível com `public.user_progress` (Supabase RLS).
- `:core:navigation` — Rotas tipadas para os 5 destinos inferiores e rotas secundárias.
- `:core:testing` — `MainDispatcherRule` e `FakePlanoRepository`.
- `:feature:home`, `:feature:lessons`, `:feature:devotional`, `:feature:calendar`, `:feature:library`, `:feature:assignments`, `:feature:notes`, `:feature:progress`, `:feature:settings`.

## Como abrir e compilar no Android Studio

1. Abra a pasta `android/` diretamente no **Android Studio** (Ladybug / Meerkat ou superior, com **JDK 17** e **Android SDK 35**).
2. Aguarde a sincronização do Gradle (`gradle/libs.versions.toml`).
3. Para executar testes unitários JVM (incluindo validação dos 261 encontros, 365 devocionais, 109 referências, 225 índices e 38 avaliações):
   ```bash
   ./gradlew :core:common:test :feature:home:testDebugUnitTest
   ```
4. Para compilar o APK de depuração:
   ```bash
   ./gradlew :app:assembleDebug
   ```
5. Para testes instrumentados (Room e UI Compose) com emulador ou dispositivo conectado:
   ```bash
   ./gradlew :core:database:connectedDebugAndroidTest :app:connectedDebugAndroidTest
   ```
