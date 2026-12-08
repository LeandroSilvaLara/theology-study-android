# Troubleshooting — Google Authentication & Cloud Sync (Plano Teológico 4.5)

Guia prático para diagnosticar e resolver os cenários reais de autenticação Google OAuth (PKCE), sincronização Offline-First com Supabase/PostgreSQL e isolamento multiusuário na Web e no Android.

---

## 1. `invalid_client` / `Unable to exchange external code: 4/0A...`

**Causa:** O *Client Secret* do OAuth Web Client no Google Cloud não coincide com o valor salvo em **Supabase Dashboard → Authentication → Providers → Google**, ou o cliente OAuth foi recriado sem atualizar o Supabase.

**Como resolver:**
1. No Google Cloud Console (*APIs & Services → Credentials*), confirme o **Client ID** (`*.apps.googleusercontent.com`) e gere/copie o **Client Secret** atual.
2. Em **Supabase → Authentication → Providers → Google**, salve exatamente o mesmo par Client ID + Client Secret (sem espaços extras).
3. **Nunca** coloque o *Client Secret* nem `sb_secret_*` / `service_role` no frontend Web ou no aplicativo Android.

---

## 2. Login bloqueado dentro do iframe (`X-Frame-Options: DENY` ou página branca do Google)

**Causa:** O Google bloqueia a tela de autenticação (`accounts.google.com`) dentro de `<iframe>` (como o preview embutido do Google AI Studio) por proteção contra *clickjacking*.

**Como o Plano Teológico 4.5 resolve:**
- Quando executado dentro de um iframe, o aplicativo exibe um link nativo de abertura em nova aba (`target="_blank" rel="noopener noreferrer"`) apontando para a URL *top-level* com `?auth_action=google_signin` (ou `?auth_action=google_switch`).
- O fluxo PKCE S256 (`code_verifier`) é gerado diretamente na aba *top-level* de destino, garantindo que o callback retorne à **mesma origem e mesma aba** onde o `code_verifier` foi salvo.
- URLs oficiais homologadas:
  - Desenvolvimento: `https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?auth_action=google_signin`
  - Compartilhamento/Preview: `https://ais-pre-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/?auth_action=google_signin`
  - Local: `http://localhost:3000/?auth_action=google_signin`

---

## 3. `PKCE code verifier not found` ou `flow_state_not_found`

**Causas mais comuns:**
- O login foi iniciado em uma origem (ex.: `ais-dev-...`) e retornou para outra origem (ex.: `ais-pre-...`) porque o **Site URL** no Supabase apontava para domínio diferente.
- O navegador bloqueou `localStorage` em janela anônima/restrita.
- Dupla tentativa de troca do mesmo `code` (eliminada no Plano 4.5 via estratégia única `detectSessionInUrl: true` + singleton `initializeAuthSessionOnce()`).

**Como resolver:**
1. Em **Supabase → Authentication → URL Configuration**, inclua todas as origens válidas em *Additional Redirect URLs* (`https://ais-dev-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/**`, `https://ais-pre-33ch4hhkytahvwm6cs5oph-472674710792.us-east1.run.app/**`, `http://localhost:3000/**`).
2. Clique novamente em **Entrar com Google** na aba principal para gerar um novo par PKCE S256 limpo.

---

## 4. "347 alterações pendentes" ou sincronização parcial (`Parcial`)

**O que são os 347 itens:**
- O arquivo embutido `src/data/libraryImportSeed.json` contém **347 obras** (Kindle + livros físicos). Quando importado localmente antes da conexão com a nuvem, cada obra gera uma entrada na fila Outbox com marcação `source: 'library_import_seed'` e ID determinístico (`seed-lib-001-...`).
- No Plano Teológico 4.5:
  - A importação é **100% idempotente** e **não-destrutiva** (nunca apaga obras já cadastradas).
  - A **Central de Sincronização** separa claramente na seção **Visualizar detalhes**:
    - **Alterações pessoais** (planos, disciplinas, aulas, notas, livros criados por você)
    - **Acervo importado (seed)** (as 347 obras da biblioteca importada)
    - **Privados locais** (notas/diário mantidos apenas no dispositivo quando o switch de privacidade está desligado — estes **não** contam como erro nem bloqueiam o estado "Sincronizado")
  - Se parte dos itens falhar (rede instável, FK pendente ou backoff), o sistema exibe honestamente **Sincronização parcial** (âmbar) e **nunca** exibe "Tudo atualizado" nem avança `lastSyncedAt` até que 100% dos itens sincronizáveis tenham sido enviados e baixados sem erro.

**Como recuperar:**
- Abra a **Central de Sincronização** (clicando no badge de status no topo) → clique em **Visualizar detalhes** para inspecionar a causa exata → clique em **Tentar novamente** (que redefine o backoff exponencial e reexecuta a fila sob mutex *single-flight*).

---

## 5. Erros PostgreSQL / RLS (`23503`, `42501`, `PGRST301`)

| Código | Categoria | Causa provável | Ação |
| --- | --- | --- | --- |
| `23503` | `dependency_fk` | Filho (`subject`, `subject_book`, `custom_lesson`) enviado antes do pai (`academic_plan`). | O motor 4.5 ordena topologicamente (`academic_plan → subject → book → subject_book → custom_lesson`) e executa auto-ensure não-destrutivo (`ignoreDuplicates: true`). Clique em **Tentar novamente**. |
| `42501` | `rls_permission` | Política RLS bloqueou escrita/leitura (ex.: `subject_books` referenciando disciplina de outro plano ou migração v5 ainda não aplicada). | Execute a migração SQL `supabase/migrations/202612070002_sync_v45_rls_and_entities.sql` no SQL Editor do Supabase. |
| `PGRST301` / `401` | `auth_session` | Token JWT expirado ou revogado. | Saia e entre novamente com sua conta Google. |

---

## 6. Transferência de dados entre origens (`ais-dev` ↔ `ais-pre` ↔ `localhost`)

O IndexedDB do navegador é isolado por **origem** (domínio). Se você cadastrou livros ou notas em uma origem sem estar autenticado no Google:
1. Na origem original, abra **Central de Sincronização** ou **Dados e sincronização** → clique em **Exportar backup JSON**.
2. Na nova origem (ou após conectar sua conta Google), clique em **Restaurar backup JSON** para importar os dados de forma não-destrutiva e sincronizá-los com a nuvem.

---

## 7. Cache antigo do PWA (Service Worker)

- O Vite PWA 4.5 utiliza `cacheId: 'plano-teologico-v4-5-sync'` com `cleanupOutdatedCaches: true` e `navigateFallbackDenylist` protegendo rotas `/auth` e `/api`.
- Se uma aba antiga ainda exibir a versão anterior, feche todas as abas do domínio e recarregue (ou use **Reload** sem apagar dados do site — **nunca** limpe IndexedDB se ainda houver dados locais não sincronizados sem exportar backup JSON antes).
