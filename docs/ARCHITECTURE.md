# Arquitetura da Plataforma — Plano Teológico (v4.1 Multi-Ano, Offline-First & Multiusuário)

## 1. Visão Geral

O **Plano Teológico** adota arquitetura **Offline-First + Clean Modular Architecture** compartilhando o mesmo modelo conceitual, regras de domínio e **Design System 4.0 / 4.1** em duas entregas nativas de primeira classe:

1. **Web App (React 19 + TypeScript + Vite + Tailwind CSS + Dexie/IndexedDB v3)**
2. **Android Nativo (Kotlin + Jetpack Compose + Material 3 + Hilt + Room v3 + WorkManager + Glance — zero WebView)**
3. **Nuvem Opcional (Supabase Auth Google OAuth + PostgreSQL v3 + FORCE Row Level Security)**

---

## 2. Separação de Camadas

### 2.1 Camada Curricular Oficial (Imutável)
- `src/data/planData.json` e `android/app/src/main/assets/planData.json` atuam como fonte oficial somente-leitura para o **Plano Teológico 2027** (`261` encontros, `365` devocionais, `109` obras, `225` índices, `38` entregas).
- Alterações do usuário em planos personalizados, disciplinas ou metadados pessoais de livros jamais modificam os arquivos oficiais.

### 2.2 Camada de Domínio Multi-Ano (`src/lib/planEngine.ts` / `:core:model`)
- **Planos Acadêmicos (`AcademicPlanRecord` / `AcademicPlanEntity`)**: Isola todo progresso, sessões, aulas e entregas pelo `academicPlanId`.
- **Disciplinas (`SubjectRecord` / `SubjectEntity`)**: Vinculadas a um `academicPlanId` com cor, ícone, carga horária, ordenação e arquivamento seguro.
- **Biblioteca Unificada (`BookRecord` / `CustomBookEntity`)**: Mescla as 109 obras oficiais + overrides pessoais + obras manuais do usuário, com percentual honesto de leitura (`computeBookReadingPercent`).
- **Relação M:N (`SubjectBookCrossRef` / `SubjectBookCrossRefEntity`)**: Permite associar um mesmo livro a múltiplas disciplinas sem duplicação, mantendo progresso prescrito independente do progresso geral da obra.
- **Planejamento Dinâmico (`CustomLessonRecord`, `CustomAssignmentRecord`)**: Alimenta Dashboard, Calendário, Aulas, Entregas e os 8 gráficos de Analytics com denominadores 100% dinâmicos (`src/lib/studyEngines.ts`).

### 2.3 Camada de Autenticação e Sincronização (`src/lib/supabase.ts` / `CloudSyncGateway.kt`)
- **Web**: PKCE Google OAuth (`openid email profile`) via `@supabase/supabase-js`, inspeção/migração explícita de dados de visitante (`inspectGuestMigrationNeed` / `migrateGuestDataToAccount`) e fila `syncOutbox` com backoff exponencial.
- **Android**: `GoogleCredentialAuthHelper` (Android Credential Manager + nonce SHA-256) trocando ID Token em `/auth/v1/token?grant_type=id_token` e cifrando a sessão via `EncryptedSessionStore` (Android Keystore AES-256-GCM).

### 2.4 Design System 4.0 + 4.1
- **DS 4.0**: Paleta editorial refinada (`#142438`, `#5275C8`, `#238C77`, `#9272CB`, `#C5913D`), Bento Grid, 8 visualizações analíticas nativas (SVG na Web / Compose Canvas no Android).
- **DS 4.1**: 11 novos componentes paritários Web + Android (`TheologyGoogleSignInButton`, `TheologyAccountCard`, `TheologySyncStatus`, `TheologySyncDialog`, `TheologyAcademicPlanSelector`, `TheologyAcademicPlanCard`, `TheologySubjectForm`, `TheologyBookForm`, `TheologyBookSelector`, `TheologyReadingPlanner`, `TheologyConfirmationDialog`).
