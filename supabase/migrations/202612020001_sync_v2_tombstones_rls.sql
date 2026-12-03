-- Plano Teológico 2027 — Migração v2 de sincronização offline-first.
-- Evolui `public.user_progress` de forma 100% compatível e não-destrutiva:
-- - Controle de versão monotônico (`version`) para resolução determinística de conflitos.
-- - Soft-delete com tombstone (`deleted_at`) para propagar exclusões entre dispositivos.
-- - Tipos de entidade EdTech mantendo separação estrita do currículo oficial estático.
-- - Row Level Security (RLS) obrigatório + política explícita de DELETE por `auth.uid()`.

alter table public.user_progress
  add column if not exists version integer not null default 1 check (version >= 1);

alter table public.user_progress
  add column if not exists deleted_at timestamptz null;

alter table public.user_progress
  drop constraint if exists user_progress_entity_type_check;

alter table public.user_progress
  add constraint user_progress_entity_type_check
  check (
    entity_type in (
      'lesson',
      'devotional',
      'assignment',
      'note',
      'study_session',
      'flashcard',
      'reschedule',
      'devotional_journal'
    )
  );

alter table public.user_progress enable row level security;
alter table public.user_progress force row level security;

revoke all on public.user_progress from anon;
revoke all on public.user_progress from public;
grant select, insert, update, delete on public.user_progress to authenticated;

drop policy if exists "Users can delete their own progress" on public.user_progress;
create policy "Users can delete their own progress"
  on public.user_progress for delete
  using (auth.uid() = user_id);

-- Índice incremental para pull baseado em cursor `updated_at > :cursor`
create index if not exists user_progress_incremental_sync_idx
  on public.user_progress (user_id, updated_at asc);

-- Garante que `updated_at` nunca retroceda em atualizações concorrentes
create or replace function public.enforce_user_progress_monotonic_version()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.version < old.version then
      new.version := old.version + 1;
    end if;
    if new.updated_at < old.updated_at then
      new.updated_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_user_progress_monotonic on public.user_progress;
create trigger trg_user_progress_monotonic
  before update on public.user_progress
  for each row
  execute function public.enforce_user_progress_monotonic_version();
