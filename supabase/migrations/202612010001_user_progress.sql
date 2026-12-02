-- Plano Teológico 2027 - dados pessoais de progresso.
-- O conteúdo curricular permanece estático no aplicativo; esta tabela guarda apenas dados do usuário.
create table if not exists public.user_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('lesson', 'devotional', 'assignment')),
  entity_id text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, entity_type, entity_id)
);

alter table public.user_progress enable row level security;

drop policy if exists "Users can read their own progress" on public.user_progress;
drop policy if exists "Users can insert their own progress" on public.user_progress;
drop policy if exists "Users can update their own progress" on public.user_progress;

grant select, insert, update on public.user_progress to authenticated;
revoke all on public.user_progress from anon;

create policy "Users can read their own progress"
  on public.user_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert their own progress"
  on public.user_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own progress"
  on public.user_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists user_progress_updated_at_idx
  on public.user_progress (user_id, updated_at desc);
