-- Plano Teológico 4.5 — Migração Incremental v5 (Integridade RLS em UPDATE de subject_books, entidades extras e índices incrementais)
-- Migração 100% não-destrutiva: preserva integralmente todas as 8 tabelas e registros existentes.

-- 1. Expandir entity_type em public.user_progress para suportar quiz_attempt e highlight
alter table public.user_progress
  drop constraint if exists user_progress_entity_type_check;

alter table public.user_progress
  add constraint user_progress_entity_type_check
  check (
    entity_type in (
      'lesson',
      'devotional',
      'assignment',
      'book',
      'note',
      'study_session',
      'flashcard',
      'reschedule',
      'devotional_journal',
      'favorite',
      'quiz_attempt',
      'highlight',
      'preferences'
    )
  );

-- 2. Reforçar integridade de vínculos em public.subject_books também em UPDATE (além de INSERT)
drop policy if exists "owner_update" on public.subject_books;
create policy "owner_update" on public.subject_books
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subjects s
      where s.id = subject_id
        and s.user_id = auth.uid()
        and s.academic_plan_id = academic_plan_id
    )
    and (
      book_id like 'book-%'
      or exists (
        select 1 from public.books b
        where b.id = book_id and b.user_id = auth.uid()
      )
    )
  );

-- 3. Índices de pull incremental paginado (user_id, updated_at asc) nas 6 tabelas normalizadas
create index if not exists academic_plans_incremental_sync_idx
  on public.academic_plans (user_id, updated_at asc);

create index if not exists subjects_incremental_sync_idx
  on public.subjects (user_id, updated_at asc);

create index if not exists books_incremental_sync_idx
  on public.books (user_id, updated_at asc);

create index if not exists subject_books_incremental_sync_idx
  on public.subject_books (user_id, updated_at asc);

create index if not exists custom_lessons_incremental_sync_idx
  on public.custom_lessons (user_id, updated_at asc);

create index if not exists custom_assignments_incremental_sync_idx
  on public.custom_assignments (user_id, updated_at asc);
