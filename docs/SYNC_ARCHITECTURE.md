# Arquitetura de Sincronização Bidirecional Offline-First (Web ↔ Android v4.5)

## 1. Princípios Fundamentais

1. **Offline-First Real:** Toda ação do estudante grava imediatamente no banco local (Dexie/IndexedDB v6 com chaves compostas `[scope+id]` na Web e Room v5 no Android) e funciona 100% sem conexão ou servidor configurado.
2. **Honestidade de Estado (Zero Falso "Tudo Atualizado"):** O motor só emite `synced` e só atualiza `lastSyncedAt` / cursor incremental quando **zero erros** ocorreram (push e pull) e **zero itens sincronizáveis** restam no Outbox. Se houve progresso com falhas ou itens em backoff, o estado exibido é explicitamente **`partial` (`Sincronização parcial`)**.
3. **Consentimento Opt-In de Privacidade:** Notas pessoais (`note`) e diário devocional (`devotional_journal`) só entram no sync em nuvem quando o usuário ativa os switches correspondentes. Itens mantidos privados localmente são classificados em `privateLocalOnlyCount` e **não** geram falso erro ou bloqueiam `synced`.
4. **Isolamento Multiusuário Estrito:** Chaves compostas `[scope+id]` no IndexedDB Web, índice `ownerUserId` no Room v5 Android e chaves primárias compostas `(user_id, id)` + `FORCE ROW LEVEL SECURITY` nas 8 tabelas do PostgreSQL permitem múltiplos usuários no mesmo dispositivo sem colisão de `plan-official-2027` ou vazamento entre contas.

---

## 2. Paridade Completa Web ↔ Android (8 Tabelas PostgreSQL v5)

Ambas as plataformas (`src/lib/supabase.ts` + `src/lib/syncCoordinator.ts` na Web e `CloudSyncGateway.kt` no Android) sincronizam as 8 tabelas com ordenação topológica FK (`academic_plan → subject → book → subject_book → custom_lesson/custom_assignment → user_progress`), auto-ensure não-destrutivo de pais (`ignoreDuplicates: true` / `Prefer: resolution=ignore-duplicates`) e pull incremental paginado (`500` registros por página):

| Tabela Supabase | Chave de Conflito (`on_conflict`) | Conteúdo Sincronizado |
|---|---|---|
| `public.user_profiles` | `user_id` | Perfil público Google (`display_name`, `google_email`, `avatar_url`), plano ativo e preferências de privacidade |
| `public.academic_plans` | `user_id,id` | Planos anuais (`2027`, `2028+`), ativo, arquivado, datas, estratégia |
| `public.subjects` | `user_id,id` | Disciplinas personalizadas/oficiais, cor, ícone, carga horária, ordem |
| `public.books` | `user_id,id` | Biblioteca pessoal + seed determinístico (`seed-lib-...`), `book_format` (`Físico`/`Digital`/`Kindle`), páginas, status (`Lista de desejos`), ISBN, URL |
| `public.subject_books` | `user_id,id` | Associação M:N disciplina ↔ livro + plano de leitura prescrito (RLS validado em INSERT e UPDATE na migração v5) |
| `public.custom_lessons` | `user_id,id` | Aulas personalizadas, conclusão, duração, notas |
| `public.custom_assignments` | `user_id,id` | Avaliações personalizadas, entrega, nota, peso |
| `public.user_progress` | `user_id,entity_type,entity_id` | `lesson`, `devotional`, `assignment`, `study_session`, `flashcard`, `reschedule`, `favorite`, `quiz_attempt`, `highlight`, e opt-in `note` / `devotional_journal` |

---

## 3. Máquina de Estados (9 Estados Reais — Web & Android)

| Estado Web | Estado Android (`CloudSyncState`) | Significado |
|---|---|---|
| `unconfigured` | `NotConfigured` | Ambiente sem variáveis públicas Supabase. |
| `local` | `LocalOnly` | Backend pronto, usuário em modo local sem conta Google. |
| `connected` | `Ready(pending=0)` | Conta Google conectada, fila sincronizável vazia. |
| `offline` | *(detecção de rede)* | Sem conectividade; mutações acumuladas no Outbox. |
| `pending` | `Ready(pending>0)` | Há alterações sincronizáveis aguardando envio. |
| `syncing` | `Syncing` | Push/Pull sob mutex *single-flight* em execução. |
| `partial` | `Partial(...)` | Parte sincronizada, mas ainda há erros ou itens em backoff/pendentes. |
| `synced` | `Synced(...)` | 100% dos itens sincronizáveis enviados/baixados com 0 erros. |
| `error` | `Error(...)` | Falha sem progresso (rede, sessão expirada, RLS ou FK). |

---

## 4. `SyncCoordinator`, Outbox Otimista e Auditoria dos 347 Itens Seed

- **Single-Flight Mutex & Coalescência (`src/lib/syncCoordinator.ts` e `syncMutex.withLock` no Android):** Impede execuções simultâneas; múltiplos disparos sobrepostos são coalescidos em no máximo 1 rodada subsequente. Na Web, usa Web Locks API + `BroadcastChannel` para coordenação entre abas.
- **Debounce & Timer Exato de Backoff:** Mutações locais passam por debounce (`2s`). Itens com falha recebem `nextRetryAt` exponencial (`5s → 10s → 20s ...` até `30min`) e agendam um único `setTimeout` exato (eliminando qualquer loop infinito).
- **Cancelamento por Epoch:** Logout ou troca de conta incrementa o `epoch` e descarta imediatamente qualquer escrita em voo da conta anterior.
- **Guarda Otimista do Outbox (`commitOutboxItemSynced` / `markSyncedIfUnchanged`):** Só marca um item como sincronizado se `version` e `updatedAt` não tiverem sido alterados localmente durante o envio HTTP.
- **Classificação Transparente (`classifyOutboxItems`):** Separa alterações pessoais do usuário das 347 obras importadas de `libraryImportSeed.json` (`source: 'library_import_seed'`, IDs determinísticos `seed-lib-001-...`), exibindo o detalhamento completo na **Central de Sincronização**.

---

## 5. Autenticação Google OAuth PKCE S256 (Estratégia Única)

- **Web:** `detectSessionInUrl: true` + `flowType: 'pkce'` via singleton `initializeAuthSessionOnce()` (compatível com React StrictMode, **sem** chamada manual duplicada a `exchangeCodeForSession`). Em iframes (Google AI Studio), oferece handoff via link `target="_blank"` para `?auth_action=google_signin` preservando o `code_verifier` PKCE na aba *top-level*. Escopos mínimos estritos: `openid email profile`.
- **Android:** `GoogleCredentialAuthHelper` (Credential Manager + nonce SHA-256 + `clearCredentialState` no logout) + `POST /auth/v1/token?grant_type=id_token` + `EncryptedSessionStore` (AES-256-GCM com IV randomizado).
