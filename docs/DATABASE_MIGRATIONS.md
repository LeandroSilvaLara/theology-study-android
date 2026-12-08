# Migrações de Banco de Dados — IndexedDB (Dexie v6), Android Room v5 e PostgreSQL v5

Todas as evoluções de schema até a versão **4.5** são estritamente **versionadas e não-destrutivas**, preservando 100% dos registros locais existentes do estudante (livros, planos, notas, flashcards, sessões) e mantendo intacto o currículo oficial de 2027.

---

## 1. Web — IndexedDB / Dexie (`src/lib/db.ts`)

| Versão | Alterações | Estratégia de Preservação |
|---|---|---|
| **v1** | Tabelas base (`records`, `notes`, `preferences`, `favorites`, `meta`). | Schema inicial offline-first. |
| **v2** | EdTech (`studySessions`, `flashcards`, `quizAttempts`, `reschedules`, `highlights`, `devotionalJournal`). | Adição puramente incremental. |
| **v3** | Tabelas multi-ano e Outbox (`academicPlans`, `subjects`, `customBooks`, `subjectBooks`, `customLessons`, `customAssignments`, `syncOutbox`). | `version(3).upgrade` preserva registros legados vinculando-os a `plan-official-2027`. |
| **v4** | Tabela temporária `_migrationBackup` + snapshot completo gravado em `meta['pre-v45-composite-pk-snapshot']`. | Captura 100% dos registros das 12 tabelas antes de alterar chaves primárias (Dexie/IndexedDB exige recriação de object store para mudar PK). |
| **v5** | Remoção das stores legadas com PK simples (`&id`), mantendo `_migrationBackup` e `meta` intactos. | Etapa intermediária segura suportada nativamente pelo Dexie. |
| **v6 (atual)** | Recriação das 12 tabelas com **chave primária composta `[scope+id]`** (`records`, `notes`, `favorites`, `studySessions`, `flashcards`, `quizAttempts`, `reschedules`, `highlights`, `devotionalJournal`, `academicPlans`, `subjects`, `customBooks`, `subjectBooks`, `customLessons`, `customAssignments`, `syncOutbox` com escopo isolado) e restauração integral de todos os registros do snapshot. | Zero perda de dados; permite coexistência de `plan-official-2027` e registros homônimos entre múltiplos usuários (`local`, `user-a`, `user-b`) no mesmo navegador. |

---

## 2. Android Nativo — Room (`PlanoDatabase.kt` / `PlanoMigrations.kt`)

| Versão | Migração | Estratégia de Preservação |
|---|---|---|
| **v1 -> v2** | `PlanoMigrations.MIGRATION_1_2` | Evolução de `personal_notes`, `sync_queue` e criação das tabelas EdTech. |
| **v2 -> v3** | `PlanoMigrations.MIGRATION_2_3` | Criação das 6 tabelas dinâmicas multi-ano com `ON DELETE CASCADE` e `INSERT OR IGNORE` de `'plan-official-2027'`. |
| **v3 -> v4** | `PlanoMigrations.MIGRATION_3_4` | `ALTER TABLE custom_books ADD COLUMN bookFormat TEXT NOT NULL DEFAULT 'Físico'`. |
| **v4 -> v5 (atual)** | `PlanoMigrations.MIGRATION_4_5` | Criação não-destrutiva dos índices `index_<table>_ownerUserId` nas 6 tabelas dinâmicas (`academic_plans`, `subjects`, `custom_books`, `subject_books`, `custom_lessons`, `custom_assignments`), espelhando `@Entity(indices = [...])` em `DynamicPlanEntities.kt`. |

**Garantia de segurança:** `fallbackToDestructiveMigration()` permanece proibido em todo o projeto e validado automaticamente por `scripts/verify-android-project.test.ts`.

---

## 3. Nuvem — PostgreSQL / Supabase (8 Tabelas + FORCE RLS)

| Ordem | Arquivo | Escopo |
|---|---|---|
| 1 | `supabase/migrations/202612020001_sync_v2_tombstones_rls.sql` | `user_progress` + `user_profiles` com `version`, `deleted_at` e `FORCE ROW LEVEL SECURITY`. |
| 2 | `supabase/migrations/202612030001_multi_year_plans_subjects_books_rls.sql` | Tabelas `academic_plans`, `subjects`, `books`, `subject_books`, `custom_lessons`, `custom_assignments` + `FORCE RLS`. |
| 3 | `supabase/migrations/202612070001_multiuser_pk_and_book_format.sql` | Chaves primárias compostas `(user_id, id)`, FKs compostas, `book_format`, status `'Lista de desejos'` e entidade `'favorite'`. |
| 4 | `supabase/migrations/202612070002_sync_v45_rls_and_entities.sql` (**v5 — Plano 4.5**) | Expande `user_progress.entity_type` (`quiz_attempt`, `highlight`), endurece política RLS `owner_update` em `subject_books` com verificação cruzada de plano/disciplina/livro, e cria índices `(user_id, updated_at asc)` para pull incremental paginado. |

### Teste de Isolamento Multi-Usuário
`supabase/tests/rls_isolation_test.sql` valida em transação isolada (`BEGIN ... ROLLBACK`) o isolamento completo entre `user_a` e `user_b` em todas as tabelas sincronizáveis.
