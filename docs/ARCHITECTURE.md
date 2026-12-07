# Arquitetura da Plataforma — Plano Teológico (v4.2 Produção Web + Android Nativo)

## 1. Visão Geral

O **Plano Teológico** adota arquitetura **Offline-First + Clean Modular Architecture**, compartilhando o mesmo modelo de domínio, contrato de sincronização e **Design System 4.0 / 4.1** em duas entregas nativas de primeira classe:

1. **Web App / PWA**: React 19 + TypeScript + Vite + Tailwind CSS + Dexie (IndexedDB v3).
2. **Android Nativo (`/android`)**: Kotlin + Jetpack Compose + Material 3 + Hilt + Room v4 (17 módulos Gradle, WorkManager, Glance Widget — **zero WebView / zero Capacitor**).
3. **Nuvem Opcional & Multiusuário**: Supabase Auth (Google OAuth PKCE na Web + Google ID Token com nonce SHA-256 no Android) + PostgreSQL v4 com chaves primárias compostas `(user_id, id)` e `FORCE ROW LEVEL SECURITY`.

---

## 2. Separação de Camadas

### 2.1 Camada Curricular Oficial (Imutável)
- `src/data/planData.json` e `android/app/src/main/assets/planData.json` são idênticos byte a byte e funcionam em modo somente-leitura para o **Plano Teológico 2027** (`261` encontros, `365` devocionais, `109` obras, `225` índices, `38` entregas).
- Planos personalizados, disciplinas, livros pessoais e notas jamais alteram o currículo oficial.

### 2.2 Camada de Domínio Multi-Ano (`src/lib/planEngine.ts` / `:core:model`)
- **Planos Acadêmicos (`AcademicPlanRecord` / `AcademicPlanEntity`)**: Isola progresso, sessões, aulas e entregas por `academicPlanId`.
- **Disciplinas (`SubjectRecord` / `SubjectEntity`)**: Cor, ícone, carga horária, ordenação e arquivamento seguro.
- **Biblioteca Unificada (`BookRecord` / `CustomBookEntity`)**: Mescla as 109 obras oficiais + overrides pessoais + obras manuais (`Meus livros` no Android e abas completas na Web), com formato (`Físico`, `Digital`, `Kindle`), status incluindo `Lista de desejos` e percentual honesto de leitura (`computeBookReadingPercent`).
- **Relação M:N (`SubjectBookCrossRef` / `SubjectBookCrossRefEntity`)**: Um livro associado a múltiplas disciplinas sem duplicação, com progresso prescrito separado do progresso geral da obra.
- **Planejamento Dinâmico (`CustomLessonRecord`, `CustomAssignmentRecord`)**: Alimenta Dashboard (com atalhos rápidos na Home), Calendário, Aulas, Entregas e os 8 gráficos analíticos com denominadores 100% dinâmicos (`src/lib/studyEngines.ts`).

### 2.3 Autenticação, Build-Time Config e Sincronização (`src/lib/supabase.ts` / `CloudSyncGateway.kt`)
- **Configuração Zero para o Usuário Final**:
  - Web lê `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_GOOGLE_WEB_CLIENT_ID` em build-time.
  - Android injeta `BuildConfig.SUPABASE_URL`, `BuildConfig.SUPABASE_ANON_KEY` (com bloqueio de `service_role`) e `BuildConfig.GOOGLE_WEB_CLIENT_ID` em `:core:database`.
- **Identidade Unificada Google ↔ Supabase**: Web (PKCE, `openid email profile`) e Android (`GoogleCredentialAuthHelper` + `/auth/v1/token?grant_type=id_token` + `EncryptedSessionStore` Keystore AES-256-GCM) produzem o mesmo `user_id` do Supabase Auth para a mesma conta Google.
- **Contrato Bidirecional Web ↔ Android**: Ambas as plataformas sincronizam integralmente as 6 tabelas normalizadas (`academic_plans`, `subjects`, `books`, `subject_books`, `custom_lessons`, `custom_assignments`) com upsert por `(user_id, id)` + `user_progress` (aulas, devocionais, entregas, sessões, flashcards, favoritos e notas/diário opt-in).

### 2.4 Pipeline Nativo Android CI/CD
- `.github/workflows/android-ci.yml`: JDK 17, API 35, Gradle validation, `assembleDebug`, `testDebugUnitTest`, `lintDebug` e `connectedDebugAndroidTest`.
- `.github/workflows/android-release.yml`: Build nativo `assembleDebug`, `assembleRelease` e `bundleRelease` com assinatura via secrets de ambiente, `SHA256SUMS.txt` e publicação automática no GitHub Releases.
