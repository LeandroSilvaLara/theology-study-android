-- Teste transacional completo de isolamento Row Level Security (RLS) para v2 + v3.
-- Executar com: `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_isolation_test.sql`
-- O bloco termina em ROLLBACK para não deixar dados residuais no banco.

begin;

do $$
declare
  user_a uuid := '11111111-1111-4111-8111-111111111111';
  user_b uuid := '22222222-2222-4222-8222-222222222222';
  plan_a text := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  subj_a text := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  book_a text := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  link_a text := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  lesson_a text := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  plan_b text := 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  subj_b text := '99999999-9999-4999-8999-999999999999';
  visible_count int;
  updated_count int;
  deleted_count int;
begin
  -- Cria usuários de teste em auth.users dentro da transação isolada
  insert into auth.users (id, email)
  values (user_a, 'estudante_a@test.local'), (user_b, 'estudante_b@test.local')
  on conflict (id) do nothing;

  -- Sessão autenticada do Usuário A
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', user_a::text, true);

  insert into public.user_progress (user_id, entity_type, entity_id, academic_plan_id, payload, version)
  values (user_a, 'lesson', 'aula-001', plan_a, '{"status":"Sim"}'::jsonb, 1);

  insert into public.academic_plans (id, user_id, year, title, start_date, end_date, origin)
  values (plan_a, user_a, 2028, 'Plano Teológico 2028', '2028-01-01', '2028-12-31', 'empty');

  insert into public.subjects (id, user_id, academic_plan_id, name, color, icon_key)
  values (subj_a, user_a, plan_a, 'Psicologia Pastoral', '#238C77', 'heart');

  insert into public.academic_plans (id, user_id, year, title, start_date, end_date, origin)
  values ('plan-official-2027', user_a, 2027, 'Plano Teológico 2027', '2027-01-01', '2027-12-31', 'official_2027');

  insert into public.books (id, user_id, title, author, total_pages, book_format, reading_status)
  values (book_a, user_a, 'Aconselhamento Bíblico', 'Jay Adams', 320, 'Kindle', 'Lista de desejos');

  insert into public.subject_books (id, user_id, academic_plan_id, subject_id, book_id, reading_type)
  values (link_a, user_a, plan_a, subj_a, book_a, 'obrigatoria');

  insert into public.custom_lessons (id, user_id, academic_plan_id, subject_id, discipline_name, title, lesson_date)
  values (lesson_a, user_a, plan_a, subj_a, 'Psicologia Pastoral', 'Fundamentos do Cuidado Pastoral', '2028-02-10');

  -- Sessão autenticada do Usuário B
  perform set_config('request.jwt.claim.sub', user_b::text, true);

  -- Usuário B pode sincronizar o mesmo ID determinístico 'plan-official-2027' sem colisão de chave primária
  insert into public.academic_plans (id, user_id, year, title, start_date, end_date, origin)
  values ('plan-official-2027', user_b, 2027, 'Plano Teológico 2027', '2027-01-01', '2027-12-31', 'official_2027');

  -- Usuário B NÃO pode ler nenhum registro do Usuário A em nenhuma tabela
  select (
    (select count(*) from public.user_progress where user_id = user_a) +
    (select count(*) from public.academic_plans where user_id = user_a) +
    (select count(*) from public.subjects where user_id = user_a) +
    (select count(*) from public.books where user_id = user_a) +
    (select count(*) from public.subject_books where user_id = user_a) +
    (select count(*) from public.custom_lessons where user_id = user_a)
  ) into visible_count;

  if visible_count <> 0 then
    raise exception 'FALHA RLS: Usuário B visualizou % registro(s) do Usuário A', visible_count;
  end if;

  -- Usuário B NÃO pode atualizar registros do Usuário A
  update public.academic_plans set title = 'Hack' where id = plan_a;
  get diagnostics updated_count = row_count;
  if updated_count <> 0 then
    raise exception 'FALHA RLS: Usuário B atualizou plano do Usuário A';
  end if;

  update public.books set title = 'Hack Book' where id = book_a;
  get diagnostics updated_count = row_count;
  if updated_count <> 0 then
    raise exception 'FALHA RLS: Usuário B atualizou livro do Usuário A';
  end if;

  -- Usuário B NÃO pode excluir registros do Usuário A
  delete from public.subjects where id = subj_a;
  get diagnostics deleted_count = row_count;
  if deleted_count <> 0 then
    raise exception 'FALHA RLS: Usuário B excluiu disciplina do Usuário A';
  end if;

  -- Usuário B cria seu próprio plano/disciplina e TENTA vincular o livro privado do Usuário A
  insert into public.academic_plans (id, user_id, year, title, start_date, end_date, origin)
  values (plan_b, user_b, 2028, 'Plano B', '2028-01-01', '2028-12-31', 'empty');
  insert into public.subjects (id, user_id, academic_plan_id, name)
  values (subj_b, user_b, plan_b, 'Disciplina B');

  begin
    insert into public.subject_books (id, user_id, academic_plan_id, subject_id, book_id)
    values ('12345678-1234-4123-8123-123456789abc', user_b, plan_b, subj_b, book_a);
    raise exception 'FALHA RLS: Usuário B conseguiu vincular livro privado do Usuário A';
  exception
    when insufficient_privilege then
      null; -- Bloqueado corretamente pela política WITH CHECK de subject_books
  end;

  -- Usuário B NÃO pode inserir progresso em nome do Usuário A
  begin
    insert into public.user_progress (user_id, entity_type, entity_id, payload, version)
    values (user_a, 'note', 'note-spoof', '{}'::jsonb, 1);
    raise exception 'FALHA RLS: Usuário B conseguiu inserir registro para o Usuário A';
  exception
    when insufficient_privilege then
      null;
  end;

  -- Usuário A consegue ler seus próprios registros normalmente
  perform set_config('request.jwt.claim.sub', user_a::text, true);
  select count(*) into visible_count from public.subject_books where user_id = user_a;
  if visible_count <> 1 then
    raise exception 'FALHA RLS: Usuário A deveria visualizar 1 associação própria, mas viu %', visible_count;
  end if;

  raise notice 'SUCESSO RLS v4: Isolamento completo e coexistência multiusuário verificados em todas as tabelas entre Usuário A e Usuário B.';
end;
$$;

rollback;
