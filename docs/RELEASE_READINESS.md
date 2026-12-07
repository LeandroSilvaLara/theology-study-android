# Prontidão para Release — Plano Teológico (v4.2)

## 1. Matriz Honesta de Prontidão (QA Final)

| Área | Classificação | Observações Factuais |
|---|---|---|
| **Web App (React/Vite/Dexie v3 + DS 4.1)** | **Aprovado** | Build de produção, TypeScript, lint, 4 suítes automatizadas (`validate-plan-data`, `studyEngines`, `planEngine`, `syncContract`, `verify-android-project`) e E2E Playwright (desktop 1440×900 e mobile 390×844) aprovados. |
| **Integridade do Currículo 2027** | **Aprovado** | `planData.json` (Web e Android) idênticos byte a byte (`261` encontros, `365` devocionais, `109` obras, `225` índices, `38` entregas). |
| **UX Mobile & Atalhos Rápidos (Web)** | **Aprovado** | Modal de boas-vindas, atalhos rápidos na Home, Biblioteca com `Físico`/`Digital`/`Kindle` + `Lista de desejos`, zero overflow horizontal em 390×844 verificados no navegador real. |
| **Autenticação Google & Sync Remoto Ao Vivo** | **Parcialmente implementado / Não testado ao vivo** | Fluxos reais implementados (PKCE Web, Credential Manager + SHA-256 nonce + `BuildConfig` no Android, contrato bidirecional v4 com PKs compostas `(user_id, id)` e `FORCE RLS`), mas a homologação ao vivo requer credenciais reais no Google Cloud Console + projeto Supabase provisionado. |
| **Migrações PostgreSQL v4 + Teste RLS** | **Não testado (SQL remoto)** | Scripts `202612020001`, `202612030001`, `202612070001` e `supabase/tests/rls_isolation_test.sql` auditados e prontos; aguardam execução no Supabase SQL Editor / CLI. |
| **Android Nativo (Room v4 + Compose + APK/AAB)** | **BLOCKED_BY_ENVIRONMENT (Não testado em build/device)** | 17 módulos Kotlin/Compose/Room v4 auditados estaticamente (zero WebView, zero Capacitor, zero `TODO`/`FIXME`/`Log`, chaves e chaves compostas verificadas); compilação Gradle (`assembleDebug`, `assembleRelease`, `bundleRelease`, `testDebugUnitTest`, `lintDebug`, `connectedDebugAndroidTest`) não pode rodar neste container por ausência de JDK 17, Android SDK e emulador — executar via GitHub Actions (`.github/workflows/android-ci.yml` / `android-release.yml`) ou máquina local com Android Studio. |

## 2. Pré-Requisitos para Publicação em Produção

1. Aplicar as 3 migrações SQL no Supabase e validar com `supabase/tests/rls_isolation_test.sql`.
2. Configurar OAuth Google (Web + Android SHA-1 Debug/Release) e o provider Google no Supabase conforme [`docs/GOOGLE_AUTH_SETUP.md`](GOOGLE_AUTH_SETUP.md).
3. Definir as variáveis públicas `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_GOOGLE_WEB_CLIENT_ID` na hospedagem Web, e os GitHub Secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GOOGLE_WEB_CLIENT_ID` + secrets de keystore para release assinado).
4. Criar uma tag `v4.2.0` (ou acionar `android-release.yml` manualmente no GitHub Actions) para publicar automaticamente os artefatos APK/AAB e `SHA256SUMS.txt` na aba **Releases**.
5. Realizar teste de homologação em aparelho Android físico (login Google real, sincronização Web ↔ Android e troca de conta).

## 3. Segurança Pré-Push

- Nenhum arquivo `.env`, token, chave `service_role`, Client Secret ou keystore `.jks` está versionado no repositório (todos cobertos por `.gitignore` e verificados automaticamente).
