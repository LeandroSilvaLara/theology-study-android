-- Plano Teológico — Migração v3 (Multi-ano, Disciplinas Personalizadas, Biblioteca Dinâmica, M:N Livros-Disciplinas, Aulas/Entregas Personalizadas e RLS Estrito)
-- Migração 100% não-destrutiva: preserva todos os registros existentes em public.user_progress.

-- 1. Evolução não-destrutiva de public.user_progress
alter table public.user_progress
  add column if not exists academic_plan_id text not null default 'plan-official-2027';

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
      'preferences'
    )
  );

create index if not exists user_progress_user_plan_idx
  on public.user_progress (user_id, academic_plan_id, updated_at desc);

-- 2. Perfil do usuário (identidade Google separada do nome de exibição escolhido)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  google_email text not null default '',
  google_name text not null default '',
  avatar_url text null,
  active_plan_id text not null default 'plan-official-2027',
  auto_sync boolean not null default true,
  allow_private_notes_sync boolean not null default false,
  allow_journal_sync boolean not null default false,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Planos acadêmicos multi-anuais (RF03)
create table if not exists public.academic_plans (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null check (year >= 2000 and year <= 2150),
  title text not null,
  description text not null default '',
  start_date date not null,
  end_date date not null,
  weekly_hours_goal numeric(5,2) not null default 7.5 check (weekly_hours_goal >= 0),
  weekly_lessons_goal integer not null default 5 check (weekly_lessons_goal >= 0),
  origin text not null default 'empty' check (origin in ('official_2027', 'empty', 'template_official', 'duplicated')),
  source_plan_id text null,
  status text not null default 'active' check (status in ('active', 'archived')),
  include_official_devotionals boolean not null default false,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, id)
);

create index if not exists academic_plans_user_year_idx
  on public.academic_plans (user_id, year desc, updated_at desc);

-- 4. Disciplinas por plano acadêmico (RF04)
create table if not exists public.subjects (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  academic_plan_id text not null,
  name text not null,
  description text not null default '',
  knowledge_area text not null default '',
  planned_hours integer null check (planned_hours is null or planned_hours >= 0),
  learning_objectives text not null default '',
  color text not null default '#5275C8',
  icon_key text not null default 'book',
  sort_order integer not null default 0,
  origin text not null default 'custom' check (origin in ('official', 'custom')),
  official_discipline_key text null,
  status text not null default 'active' check (status in ('active', 'archived')),
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, id),
  constraint subjects_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade
);

create index if not exists subjects_user_plan_idx
  on public.subjects (user_id, academic_plan_id, sort_order asc);

-- 5. Obras bibliográficas pessoais e personalizações de obras oficiais (RF05)
create table if not exists public.books (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text not null,
  publisher text not null default '',
  edition text not null default '',
  publication_year integer null check (publication_year is null or (publication_year >= 1400 and publication_year <= 2100)),
  isbn text not null default '',
  total_pages integer null check (total_pages is null or total_pages > 0),
  language text not null default 'Português',
  category text not null default '',
  description text not null default '',
  cover_url text not null default '',
  reference_url text not null default '',
  notes text not null default '',
  chapters jsonb not null default '[]'::jsonb,
  reading_status text not null default 'Não iniciado' check (reading_status in ('Não iniciado', 'Em andamento', 'Concluído', 'Pausado')),
  pages_read integer null check (pages_read is null or pages_read >= 0),
  chapters_completed integer not null default 0 check (chapters_completed >= 0),
  started_at timestamptz null,
  completed_at timestamptz null,
  reading_history jsonb not null default '[]'::jsonb,
  favorite boolean not null default false,
  archived boolean not null default false,
  origin text not null default 'custom' check (origin in ('official_override', 'custom')),
  official_book_id text null,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, id)
);

create index if not exists books_user_status_idx
  on public.books (user_id, reading_status, updated_at desc);

-- 6. Relacionamento muitos-para-muitos entre disciplinas e livros (RF06)
create table if not exists public.subject_books (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  academic_plan_id text not null,
  subject_id text not null,
  book_id text not null,
  reading_order integer not null default 1,
  priority text not null default 'media' check (priority in ('alta', 'media', 'baixa')),
  reading_type text not null default 'obrigatoria' check (reading_type in ('obrigatoria', 'complementar')),
  prescribed_chapters text not null default '',
  prescribed_pages text not null default '',
  due_date date null,
  academic_notes text not null default '',
  reading_goal text not null default '',
  prescribed_completed boolean not null default false,
  prescribed_progress_percent integer not null default 0 check (prescribed_progress_percent >= 0 and prescribed_progress_percent <= 100),
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, subject_id, book_id),
  constraint subject_books_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade,
  constraint subject_books_subject_owner_fk
    foreign key (user_id, subject_id)
    references public.subjects (user_id, id)
    on delete cascade
);

create index if not exists subject_books_user_subject_idx
  on public.subject_books (user_id, academic_plan_id, subject_id, reading_order asc);

-- 7. Aulas personalizadas por plano e disciplina (RF07)
create table if not exists public.custom_lessons (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  academic_plan_id text not null,
  subject_id text not null,
  discipline_name text not null,
  title text not null,
  lesson_date date null,
  time_slot text not null default '19:30–21:00',
  duration_minutes integer not null default 90 check (duration_minutes >= 5 and duration_minutes <= 600),
  lesson_type text not null default 'Aula' check (lesson_type in ('Aula', 'Revisão', 'Seminário', 'Prática')),
  description text not null default '',
  objectives text not null default '',
  scripture_ref text not null default '',
  linked_book_ids jsonb not null default '[]'::jsonb,
  prescribed_reading text not null default '',
  activities text not null default '',
  exercises text not null default '',
  guiding_question text not null default '',
  archived boolean not null default false,
  origin text not null default 'custom' check (origin in ('official_copy', 'custom')),
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id),
  constraint custom_lessons_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade,
  constraint custom_lessons_subject_owner_fk
    foreign key (user_id, subject_id)
    references public.subjects (user_id, id)
    on delete cascade
);

create index if not exists custom_lessons_user_plan_date_idx
  on public.custom_lessons (user_id, academic_plan_id, lesson_date asc);

-- 8. Avaliações e entregas personalizadas por plano (RF07)
create table if not exists public.custom_assignments (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  academic_plan_id text not null,
  subject_id text not null,
  discipline_name text not null,
  title text not null,
  due_date date null,
  weight text not null default '',
  description text not null default '',
  archived boolean not null default false,
  version integer not null default 1 check (version >= 1),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id),
  constraint custom_assignments_plan_owner_fk
    foreign key (user_id, academic_plan_id)
    references public.academic_plans (user_id, id)
    on delete cascade,
  constraint custom_assignments_subject_owner_fk
    foreign key (user_id, subject_id)
    references public.subjects (user_id, id)
    on delete cascade
);

create index if not exists custom_assignments_user_plan_date_idx
  on public.custom_assignments (user_id, academic_plan_id, due_date asc);

-- 9. Row Level Security (RLS) obrigatório e estrito em TODAS as tabelas pessoais
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_profiles',
    'academic_plans',
    'subjects',
    'books',
    'subject_books',
    'custom_lessons',
    'custom_assignments'
  ]
  loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('alter table public.%I force row level security', tbl);
    execute format('revoke all on public.%I from anon', tbl);
    execute format('revoke all on public.%I from public', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);

    execute format('drop policy if exists "owner_select" on public.%I', tbl);
    execute format('create policy "owner_select" on public.%I for select using (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "owner_insert" on public.%I', tbl);
    execute format('create policy "owner_insert" on public.%I for insert with check (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "owner_update" on public.%I', tbl);
    execute format('create policy "owner_update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl);

    execute format('drop policy if exists "owner_delete" on public.%I', tbl);
    execute format('create policy "owner_delete" on public.%I for delete using (auth.uid() = user_id)', tbl);
  end loop;
end;
$$;

-- Validação adicional de propriedade de livros personalizados em subject_books
drop policy if exists "owner_insert" on public.subject_books;
create policy "owner_insert" on public.subject_books
  for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subjects s
      where s.id = subject_id and s.user_id = auth.uid() and s.academic_plan_id = academic_plan_id
    )
    and (
      book_id like 'book-%'
      or exists (
        select 1 from public.books b
        where b.id = book_id and b.user_id = auth.uid()
      )
    )
  );
