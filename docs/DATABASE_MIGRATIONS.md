# Migrações de Banco de Dados — IndexedDB (Dexie), Android Room e PostgreSQL (Supabase)

Todas as evoluções de schema na versão **4.1** são estritamente **versionadas e não-destrutivas**, preservando 100% dos registros locais existentes do estudante e mantendo intacto o currículo oficial de 2027.

---

## 1. Web — IndexedDB / Dexie (`src/lib/db.ts`)

| Versão | Alterações | Estratégia de Preservação |
|---|---|---|
| **v1** | Tabelas base (`records`, `notes`, `preferences`, `favorites`, `meta`). | Schema inicial offline-first. |
| **v2** | EdTech (`studySessions`, `flashcards`, `quizAttempts`, `reschedules`, `highlights`, `devotionalJournal`). | Adição puramente incremental. |
| **v3 (atual)** | Novas tabelas multi-ano e Outbox: `academicPlans`, `subjects`, `customBooks`, `subjectBooks`, `customLessons`, `customAssignments`, `syncOutbox`; índice `academicPlanId` adicionado em `records`, `notes` e `studySessions`. | `version(3).upgrade(tx => ...)` atribui `academicPlanId = 'plan-official-2027'` aos registros legados e garante o plano oficial 2027 sem apagar nenhum dado anterior. |

---

## 2. Android Nativo — Room (`PlanoDatabase.kt` / `PlanoMigrations.kt`)

| Versão | Migração | Estratégia de Preservação |
|---|---|---|
| **v1 -> v2** | `PlanoMigrations.MIGRATION_1_2` | Evolução de `personal_notes`, `sync_queue` e criação das tabelas EdTech. |
| **v2 -> v3 (atual)** | `PlanoMigrations.MIGRATION_2_3` | Criação das tabelas `academic_plans`, `subjects`, `custom_books`, `subject_books`, `custom_lessons` e `custom_assignments`, com chaves estrangeiras `ON DELETE CASCADE`, índices únicos (`subjectId, bookId`) e `INSERT OR IGNORE` do registro oficial `'plan-official-2027'`. |

**Garantia de segurança:** `fallbackToDestructiveMigration()` é proibido no projeto e verificado automaticamente por `scripts/verify-android-project.test.ts`.

---

## 3. Nuvem — PostgreSQL / Supabase

| Arquivo | Escopo | Segurança RLS |
|---|---|---|
| `supabase/migrations/202612020001_sync_v2_tombstones_rls.sql` | Tabela `user_progress` com `version`, `deleted_at` (tombstones) e índice composto. | `ENABLE` + `FORCE ROW LEVEL SECURITY` por `auth.uid() = user_id`. |
| `supabase/migrations/202612030001_multi_year_plans_subjects_books_rls.sql` | Tabelas `academic_plans`, `subjects`, `books`, `subject_books`, `custom_lessons`, `custom_assignments`, coluna `academic_plan_id` em `user_progress` e trigger `set_updated_at_v3`. | Chaves estrangeiras compostas `(owner_user_id, ...)` + `FORCE ROW LEVEL SECURITY` + política `WITH CHECK` cruzada em `subject_books` impedindo vínculo entre registros de usuários distintos. |

### Teste de Isolamento Multi-Usuário
`supabase/tests/rls_isolation_test.sql` valida em transação isolada (`BEGIN ... ROLLBACK`) o isolamento completo entre `user_a` e `user_b` em todas as 7 tabelas sincronizáveis.
