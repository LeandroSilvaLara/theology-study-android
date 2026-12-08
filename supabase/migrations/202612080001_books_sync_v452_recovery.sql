-- Plano Teológico 4.5.2 — Migração SQL incremental v6 (Library Migration & Cloud Sync Recovery).
-- 100% idempotente, transacional, não-destrutiva e compatível com Web + Android.
--
-- Objetivo:
--   1. Garantir que `public.books` (e tabelas multiusuário) possuam chave primária composta `(user_id, id)`
--      sem qualquer resquício de chave primária ou índice único global somente em `(id)`, o que causaria
--      PostgreSQL 23505 (`duplicate key value violates unique constraint "books_pkey"`) quando um segundo
--      usuário sincroniza o catálogo inicial (`seed-lib-001..347`).
--   2. Garantir existência da coluna `book_format` e das constraints de `book_format` e `reading_status`
--      (incluindo `'Lista de desejos'`), evitando erro PostgREST `PGRST204` / `42703` / `23514`.
--   3. Preservar e reforçar Row Level Security (`auth.uid() = user_id`) + grants para `authenticated`.
--   4. Recarregar o cache de schema do PostgREST (`NOTIFY pgrst, 'reload schema'`).

begin;

-- ---------------------------------------------------------------------------
-- 1. Garantir colunas e CHECK constraints de `public.books`
-- ---------------------------------------------------------------------------
alter table public.books
  add column if not exists book_format text not null default 'Físico';

alter table public.books
  drop constraint if exists books_book_format_check;

alter table public.books
  add constraint books_book_format_check
  check (book_format in ('Físico', 'Digital', 'Kindle'));

alter table public.books
  drop constraint if exists books_reading_status_check;

alter table public.books
  add constraint books_reading_status_check
  check (
    reading_status in (
      'Não iniciado',
      'Em andamento',
      'Concluído',
      'Pausado',
      'Lista de desejos'
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Garantir PK composta (user_id, id) e remover qualquer PK/UNIQUE global em (id)
--    nas 6 tabelas multiusuário de dados do usuário
-- ---------------------------------------------------------------------------
do $$
declare
  tbl text;
  pk_cols text[];
  uniq_rec record;
begin
  foreach tbl in array array[
    'academic_plans',
    'subjects',
    'books',
    'subject_books',
    'custom_lessons',
    'custom_assignments'
  ] loop
    -- Verifica colunas atuais da PRIMARY KEY
    select array_agg(a.attname order by u.ord)
      into pk_cols
      from pg_constraint c
      join unnest(c.conkey) with ordinality as u(attnum, ord) on true
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = u.attnum
     where c.conrelid = format('public.%I', tbl)::regclass
       and c.contype = 'p';

    if pk_cols is distinct from array['user_id', 'id'] then
      execute format('alter table public.%I drop constraint if exists %I cascade', tbl, tbl || '_pkey');
      execute format('alter table public.%I add primary key (user_id, id)', tbl);
    end if;

    -- Remove qualquer constraint UNIQUE isolada apenas na coluna `id` (legado single-user)
    for uniq_rec in
      select c.conname
        from pg_constraint c
       where c.conrelid = format('public.%I', tbl)::regclass
         and c.contype = 'u'
         and (
           select array_agg(a.attname order by u.ord)
             from unnest(c.conkey) with ordinality as u(attnum, ord)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = u.attnum
         ) = array['id']
    loop
      execute format('alter table public.%I drop constraint if exists %I cascade', tbl, uniq_rec.conname);
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Recriar FKs compostas caso tenham sido removidas em cascata de PK legada
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.subjects'::regclass
       and conname = 'subjects_user_plan_fkey'
  ) then
    alter table public.subjects
      add constraint subjects_user_plan_fkey
      foreign key (user_id, academic_plan_id)
      references public.academic_plans (user_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.subject_books'::regclass
       and conname = 'subject_books_user_plan_fkey'
  ) then
    alter table public.subject_books
      add constraint subject_books_user_plan_fkey
      foreign key (user_id, academic_plan_id)
      references public.academic_plans (user_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.subject_books'::regclass
       and conname = 'subject_books_user_subject_fkey'
  ) then
    alter table public.subject_books
      add constraint subject_books_user_subject_fkey
      foreign key (user_id, subject_id)
      references public.subjects (user_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.custom_lessons'::regclass
       and conname = 'custom_lessons_user_plan_fkey'
  ) then
    alter table public.custom_lessons
      add constraint custom_lessons_user_plan_fkey
      foreign key (user_id, academic_plan_id)
      references public.academic_plans (user_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.custom_lessons'::regclass
       and conname = 'custom_lessons_user_subject_fkey'
  ) then
    alter table public.custom_lessons
      add constraint custom_lessons_user_subject_fkey
      foreign key (user_id, subject_id)
      references public.subjects (user_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.custom_assignments'::regclass
       and conname = 'custom_assignments_user_plan_fkey'
  ) then
    alter table public.custom_assignments
      add constraint custom_assignments_user_plan_fkey
      foreign key (user_id, academic_plan_id)
      references public.academic_plans (user_id, id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.custom_assignments'::regclass
       and conname = 'custom_assignments_user_subject_fkey'
  ) then
    alter table public.custom_assignments
      add constraint custom_assignments_user_subject_fkey
      foreign key (user_id, subject_id)
      references public.subjects (user_id, id) on delete cascade;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Reforçar RLS e permissões em `public.books` (sem nunca enfraquecer segurança)
-- ---------------------------------------------------------------------------
alter table public.books enable row level security;
alter table public.books force row level security;

revoke all on public.books from anon, public;
grant select, insert, update, delete on public.books to authenticated;

drop policy if exists "owner_select" on public.books;
drop policy if exists "owner_insert" on public.books;
drop policy if exists "owner_update" on public.books;
drop policy if exists "owner_delete" on public.books;

create policy "owner_select" on public.books
  for select using (auth.uid() = user_id);
create policy "owner_insert" on public.books
  for insert with check (auth.uid() = user_id);
create policy "owner_update" on public.books
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owner_delete" on public.books
  for delete using (auth.uid() = user_id);

-- Índice composto para sincronização incremental rápida da biblioteca (347+ obras)
create index if not exists books_user_updated_at_idx
  on public.books (user_id, updated_at asc);

commit;

-- Recarrega imediatamente o cache de schema do PostgREST (evita PGRST204 após migração)
notify pgrst, 'reload schema';
