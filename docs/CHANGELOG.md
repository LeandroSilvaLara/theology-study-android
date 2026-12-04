# Changelog — Plano Teológico

## [4.1.0] — Multi-Ano, Autenticação Google Real, Sync Interativo, Disciplinas e Biblioteca Dinâmica

### Adicionado
- **RF01 — Autenticação Real com Google**:
  - Web: Google OAuth PKCE via Supabase Auth (`openid email profile` apenas), separação de identidade Google e nome de exibição, fluxo seguro de migração visitante -> conta autenticada.
  - Android: `GoogleCredentialAuthHelper` (Android Credential Manager + nonce SHA-256) trocando ID Token em `/auth/v1/token?grant_type=id_token` com persistência cifrada AES-256-GCM no Android Keystore.
- **RF02 — Central Interativa de Sincronização**:
  - `TheologySyncStatus` interativo (8 estados reais) + `TheologySyncDialog` (Web e Android), fila `syncOutbox` com backoff exponencial, tombstones, resolução determinística de conflitos e consentimento opt-in de privacidade.
- **RF03 — Planos Acadêmicos Multi-Ano**:
  - Remoção do acoplamento rígido a 2027; tela **Planos acadêmicos** (`PlansPage` Web / `AcademicPlansScreen` Android) com criação em branco, modelo oficial 2027, duplicação seletiva sem copiar progresso/notas e 3 estratégias de redistribuição de datas; seletor permanente `TheologyAcademicPlanSelector`.
- **RF04 — Minhas Disciplinas**:
  - CRUD completo, cor/ícone personalizados, ordenação, arquivamento, exclusão segura com aviso de vínculos e detalhe integrado da disciplina.
- **RF05 — Biblioteca Dinâmica**:
  - 109 obras oficiais intactas + cadastro manual (`TheologyBookForm`), validação numérica/ISBN/URL segura, detecção de duplicidade, 7 abas de filtro e percentual honesto de leitura.
- **RF06 — Associação M:N Disciplina <-> Livro**:
  - Tabela associativa `subject_books` (Dexie v3, Room v3, PostgreSQL v3), `TheologyBookSelector` e `TheologyReadingPlanner` com progresso prescrito separado do progresso geral do livro.
- **RF07 — Aulas e Avaliações Personalizadas + Gráficos Dinâmicos**:
  - `CustomLessonModal` e `CustomAssignmentModal` integrados ao Dashboard, Calendário, Aulas, Entregas e Analytics com denominadores 100% dinâmicos (zero `NaN` e zero `261/365/109/38` fixos em planos customizados).
- **Migrações Não-Destrutivas v3 & Documentação**:
  - IndexedDB Dexie v3, Room `MIGRATION_2_3`, PostgreSQL `202612030001_multi_year_plans_subjects_books_rls.sql` + `rls_isolation_test.sql`, e 9 documentos técnicos atualizados.

## [4.0.0] — Premium Learning Experience & Design System 4.0
- Redesign completo do Dashboard (Bento Grid), 8 visualizações analíticas nativas (SVG Web + Compose Canvas Android), 20 novos componentes DS 4.0 e página dedicada de Analytics.

## [3.0.0] — Design System 3.0 & Auditoria Independente
- Consolidação de 38 componentes DS 3.0 paritários Web/Android, endurecimento de segurança (`EncryptedSessionStore`, `delete-account` CORS restrito) e matriz de rastreabilidade.
