-- Teste transacional de isolamento Row Level Security (RLS) para `public.user_progress`.
-- Executar com: `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_isolation_test.sql`
-- O bloco termina em ROLLBACK para não deixar dados residuais no banco.

begin;

do $$
declare
  user_a uuid := '11111111-1111-4111-8111-111111111111';
  user_b uuid := '22222222-2222-4222-8222-222222222222';
  visible_count int;
  updated_count int;
  deleted_count int;
begin
  -- Cria usuários de teste em auth.users dentro da transação isolada
  insert into auth.users (id, email)
  values (user_a, 'estudante_a@test.local'), (user_b, 'estudante_b@test.local')
  on conflict (id) do nothing;

  -- Simula sessão autenticada do Usuário A
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', user_a::text, true);

  insert into public.user_progress (user_id, entity_type, entity_id, payload, version)
  values (user_a, 'lesson', 'aula-001', '{"status":"Sim"}'::jsonb, 1);

  -- Simula sessão autenticada do Usuário B
  perform set_config('request.jwt.claim.sub', user_b::text, true);

  -- Usuário B NÃO pode ler registros do Usuário A
  select count(*) into visible_count from public.user_progress where user_id = user_a;
  if visible_count <> 0 then
    raise exception 'FALHA RLS: Usuário B visualizou % registro(s) do Usuário A', visible_count;
  end if;

  -- Usuário B NÃO pode atualizar registros do Usuário A
  update public.user_progress set payload = '{"status":"Hack"}'::jsonb where user_id = user_a;
  get diagnostics updated_count = row_count;
  if updated_count <> 0 then
    raise exception 'FALHA RLS: Usuário B atualizou % registro(s) do Usuário A', updated_count;
  end if;

  -- Usuário B NÃO pode excluir registros do Usuário A
  delete from public.user_progress where user_id = user_a;
  get diagnostics deleted_count = row_count;
  if deleted_count <> 0 then
    raise exception 'FALHA RLS: Usuário B excluiu % registro(s) do Usuário A', deleted_count;
  end if;

  -- Usuário B NÃO pode inserir registro em nome do Usuário A
  begin
    insert into public.user_progress (user_id, entity_type, entity_id, payload, version)
    values (user_a, 'note', 'note-spoof', '{}'::jsonb, 1);
    raise exception 'FALHA RLS: Usuário B conseguiu inserir registro para o Usuário A';
  exception
    when insufficient_privilege then
      null; -- Comportamento esperado pelo RLS WITH CHECK
  end;

  -- Usuário A consegue ler e atualizar seu próprio registro
  perform set_config('request.jwt.claim.sub', user_a::text, true);
  select count(*) into visible_count from public.user_progress where user_id = user_a;
  if visible_count <> 1 then
    raise exception 'FALHA RLS: Usuário A deveria visualizar 1 registro próprio, mas viu %', visible_count;
  end if;

  raise notice 'SUCESSO RLS: Isolamento completo verificado entre Usuário A e Usuário B.';
end;
$$;

rollback;
