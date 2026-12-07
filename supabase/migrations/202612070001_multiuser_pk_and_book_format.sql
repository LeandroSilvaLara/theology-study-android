-- Plano Teológico — Migração v4 (Chaves primárias compostas multiusuário (user_id, id), formato de livro e lista de desejos)
-- Migração 100% não-destrutiva: preserva todos os dados existentes e evita colisão de IDs determinísticos
-- (ex.: 'plan-official-2027') entre diferentes usuários autenticados.

-- 1. Expandir entity_type em public.user_progress para suportar favoritos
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
      'preferences'
    )
  );

-- 2. Adicionar book_format e status 'Lista de desejos' em public.books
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
  check (reading_status in ('Não iniciado', 'Em andamento', 'Concluído', 'Pausado', 'Lista de desejos'));

-- 3. Converter chaves primárias das 6 tabelas v3 de (id) para (user_id, id) sem perda de dados
-- Permite que múltiplos usuários sincronizem IDs determinísticos como 'plan-official-2027' com isolamento total por RLS.
alter table public.academic_plans drop constraint if exists academic_plans_pkey cascade;
alter table public.academic_plans add primary key (user_id, id);

alter table public.subjects drop constraint if exists subjects_pkey cascade;
alter table public.subjects add primary key (user_id, id);

alter table public.books drop constraint if exists books_pkey cascade;
alter table public.books add primary key (user_id, id);

alter table public.subject_books drop constraint if exists subject_books_pkey cascade;
alter table public.subject_books add primary key (user_id, id);

alter table public.custom_lessons drop constraint if exists custom_lessons_pkey cascade;
alter table public.custom_lessons add primary key (user_id, id);

alter table public.custom_assignments drop constraint if exists custom_assignments_pkey cascade;
alter table public.custom_assignments add primary key (user_id, id);

-- 4. Reconfirmar chaves estrangeiras compostas com propriedade por usuário
alter table public.subjects
  drop constraint if exists subjects_plan_owner_fk,
  add constraint subjects_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade;

alter table public.subject_books
  drop constraint if exists subject_books_plan_owner_fk,
  add constraint subject_books_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade;

alter table public.subject_books
  drop constraint if exists subject_books_subject_owner_fk,
  add constraint subject_books_subject_owner_fk
    foreign key (user_id, subject_id)
    references public.subjects (user_id, id)
    on delete cascade;

alter table public.custom_lessons
  drop constraint if exists custom_lessons_plan_owner_fk,
  add constraint custom_lessons_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade;

alter table public.custom_lessons
  drop constraint if exists custom_lessons_subject_owner_fk,
  add constraint custom_lessons_subject_owner_fk
    foreign key (user_id, subject_id)
    references public.subjects (user_id, id)
    on delete cascade;

alter table public.custom_assignments
  drop constraint if exists custom_assignments_plan_owner_fk,
  add constraint custom_assignments_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade;

alter table public.custom_assignments
  drop constraint if exists custom_assignments_subject_owner_fk,
  add constraint custom_assignments_subject_owner_fk
    foreign key (user_id, subject_id)
    references public.subjects (user_id, id)
    on delete cascade;
