# Plano Teológico — Plataforma Web & Android Nativo (v4.5)

Plataforma offline-first de planejamento e acompanhamento teológico multi-ano, preservando integralmente o currículo oficial **Plano Teológico 2027** (`planData.json`) em duas entregas nativas de primeira classe:

- **Web / PWA**: React 19 + TypeScript + Vite + Tailwind CSS + Dexie (IndexedDB v6 com chaves compostas `[scope+id]` multiusuário) + `SyncCoordinator` *single-flight* + Design System 4.1/4.5.
- **Android Nativo (`/android`)**: Kotlin + Jetpack Compose + Material 3 + Clean Architecture (17 módulos Gradle) + Room v5 (migrações não-destrutivas `MIGRATION_1_2` → `MIGRATION_4_5`) + `Mutex` single-flight + `CloudSyncState.Partial` + Hilt + WorkManager + Glance Widget + Android Credential Manager (**zero WebView / zero Capacitor**).
- **Nuvem & Autenticação Real (Opcional)**: Supabase Auth (Google OAuth PKCE S256 estratégia única na Web + Google ID Token com nonce SHA-256 no Android) + PostgreSQL v5 (8 tabelas com chaves compostas `(user_id, id)` e `FORCE ROW LEVEL SECURITY`).

> Para o passo a passo voltado ao estudante (sem termos técnicos), leia [`docs/GUIA_DO_USUARIO.md`](docs/GUIA_DO_USUARIO.md).

---

## Integridade do Currículo Oficial 2027

Os arquivos `src/data/planData.json` e `android/app/src/main/assets/planData.json` são idênticos byte a byte e somente-leitura:

- **261 encontros** (`241` aulas regulares + `20` revisões)
- **365 devocionais diários**
- **109 obras bibliográficas oficiais**
- **225 unidades de índice verificadas**
- **38 entregas/avaliações oficiais**
- Abas pessoais originais (`Biblioteca Kindle` e `Livros físicos`) não são empacotadas no projeto público.

---

## Executar a Aplicação Web Localmente

Requisitos: **Node.js 22+** e `npm`.

```bash
npm install
cp .env.example .env
# Opcional: preencha VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY e VITE_GOOGLE_WEB_CLIENT_ID
npm run dev
```

Sem variáveis de nuvem preenchidas, a aplicação funciona integralmente em modo **100% offline-first** com IndexedDB e exibe o estado real de configuração sem simular login ou sincronização.

### Validação e Testes Web + Auditoria Estrutural

```bash
node scripts/validate-plan-data.mjs
npx --yes tsx --test src/lib/studyEngines.test.ts src/lib/planEngine.test.ts src/lib/syncContract.test.ts src/lib/syncCoordinator.test.ts scripts/verify-android-project.test.ts
npm run lint
npm run build
```

---

## Compilar o Aplicativo Android Nativo (APK / AAB)

Requisitos: **JDK 17** e **Android SDK (API 35)** — via Android Studio (Ladybug/Meerkat+) ou CLI.

### Linux / macOS
```bash
cd android
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

### Windows 11 (PowerShell)
```powershell
# APK Debug (100% Gradle nativo)
.\scripts\build-apk-windows.ps1

# APK ou AAB Release assinado (via variáveis de ambiente de keystore)
.\scripts\build-release-windows.ps1 -ReleaseType APK
.\scripts\build-release-windows.ps1 -ReleaseType AAB
```

Para injetar a configuração pública de nuvem e Google Login no build (de modo que o usuário final nunca precise digitar URLs ou Client IDs), defina as propriedades Gradle ou variáveis de ambiente `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `GOOGLE_WEB_CLIENT_ID` (veja [`docs/GOOGLE_AUTH_SETUP.md`](docs/GOOGLE_AUTH_SETUP.md)).

### CI/CD Automático no GitHub Actions
- **CI contínuo** (`.github/workflows/android-ci.yml`): executa validação Gradle, `:app:assembleDebug`, `testDebugUnitTest`, `lintDebug` e `connectedDebugAndroidTest`.
- **Release oficial** (`.github/workflows/android-release.yml`): gera `app-debug.apk`, `app-release.apk`, `app-release.aab` (assinados quando os secrets de keystore estão configurados), `SHA256SUMS.txt` e publica automaticamente na aba **Releases** em tags `v*` ou execução manual (`workflow_dispatch`).

---

## Documentação

- [`docs/GUIA_DO_USUARIO.md`](docs/GUIA_DO_USUARIO.md) — Guia simples em português para o usuário final
- [`docs/GOOGLE_AUTH_SETUP.md`](docs/GOOGLE_AUTH_SETUP.md) — Configuração oficial de Google OAuth, Android Credential Manager (SHA-1) e build-time secrets
- [`docs/SYNC_ARCHITECTURE.md`](docs/SYNC_ARCHITECTURE.md) — Sincronização bidirecional Web ↔ Android 4.5, `SyncCoordinator`, Outbox, conflitos e privacidade
- [`docs/CLOUD_SYNC_TROUBLESHOOTING.md`](docs/CLOUD_SYNC_TROUBLESHOOTING.md) — Guia de diagnóstico OAuth PKCE, 347 obras seed, sincronização parcial e RLS
- [`docs/DATABASE_MIGRATIONS.md`](docs/DATABASE_MIGRATIONS.md) — Migrações não-destrutivas Dexie v6, Room v5 e PostgreSQL v5
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Arquitetura modular Web + Android + PostgreSQL v5
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — Relatório factual de testes automatizados e E2E
- [`docs/REQUIREMENTS_TRACEABILITY.md`](docs/REQUIREMENTS_TRACEABILITY.md) — Matriz de rastreabilidade
- [`docs/RELEASE_READINESS.md`](docs/RELEASE_READINESS.md) — Prontidão de lançamento e limitações de ambiente
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — Histórico de versões
