# Arquitetura de Sincronização Bidirecional Offline-First (Web ↔ Android v4.2)

## 1. Princípios Fundamentais

1. **Offline-First Real:** Toda ação do estudante grava imediatamente no banco local (Dexie/IndexedDB na Web e Room v4 no Android) e funciona 100% sem conexão ou servidor configurado.
2. **Honestidade de Estado:** Nunca há login simulado nem sincronização falsa. Sem variáveis públicas configuradas, `TheologySyncStatus` reporta explicitamente `Configuração do servidor pendente` / `Modo local`.
3. **Consentimento Opt-In de Privacidade:** Notas pessoais (`note`) e diário devocional (`devotional_journal`) só entram no sync em nuvem quando o usuário ativa expressamente os respectivos toggles em `TheologySyncDialog` / Configurações.
4. **Isolamento Multiusuário Estrito:** Todas as tabelas possuem chave primária composta `(user_id, id)` e `FORCE ROW LEVEL SECURITY` no PostgreSQL, permitindo que múltiplos usuários utilizem o `plan-official-2027` e registros personalizados sem colisão de chaves nem vazamento entre contas.

---

## 2. Paridade Completa Web ↔ Android (Contrato v4)

Ambas as plataformas (`src/lib/supabase.ts` na Web e `CloudSyncGateway.kt` no Android) sincronizam exatamente o mesmo conjunto de tabelas e campos:

| Tabela Supabase | Chave de Conflito (`on_conflict`) | Conteúdo Sincronizado |
|---|---|---|
| `public.academic_plans` | `user_id,id` | Planos anuais (`2027`, `2028+`), ativo, arquivado, datas, estratégia |
| `public.subjects` | `user_id,id` | Disciplinas personalizadas/oficiais, cor, ícone, carga horária, ordem |
| `public.books` | `user_id,id` | Biblioteca pessoal + overrides, `book_format` (`Físico`/`Digital`/`Kindle`), páginas, status (inclui `Lista de desejos`), ISBN, URL |
| `public.subject_books` | `user_id,id` | Associação M:N disciplina ↔ livro + plano de leitura prescrito |
| `public.custom_lessons` | `user_id,id` | Aulas personalizadas, conclusão, duração, notas |
| `public.custom_assignments` | `user_id,id` | Avaliações personalizadas, entrega, nota, peso |
| `public.user_progress` | `user_id,entity_type,entity_id` | `lesson`, `devotional`, `assignment`, `study_session`, `flashcard`, `favorite`, e opt-in `note` / `devotional_journal` |

---

## 3. Máquina de Estados de `TheologySyncStatus`

| Estado | Significado | Ação Principal |
|---|---|---|
| `unconfigured` | Build/ambiente sem `SUPABASE_URL` / `SUPABASE_ANON_KEY`. | Modo 100% local offline-first. |
| `local` | Servidor pronto, usuário ainda não conectou conta Google. | Botão real **Entrar com Google**. |
| `connected` | Sessão Google ativa, fila Outbox vazia. | **Sincronizar agora**, auto-sync, privacidade e **Sair**. |
| `offline` | Sem conectividade de rede. | Retoma automaticamente quando online. |
| `pending` | Há mutações locais pendentes no Outbox. | Exibe contagem exata e permite **Sincronizar agora**. |
| `syncing` | Push/Pull incremental em execução. | Indicador de progresso em andamento. |
| `synced` | Último ciclo concluído com sucesso e timestamp real. | Resumo de enviados/recebidos. |
| `error` | Falha de rede, sessão expirada ou erro HTTP real. | Causa legível em pt-BR + **Tentar novamente**. |

---

## 4. Outbox Pattern, Retry, Backoff e Resolução de Conflitos

- **Enfileiramento (`enqueueSyncOutbox` / `SyncQueueEntity`):** Toda mutação registra `entityType`, `entityId`, `operation` (`upsert`/`delete`), `payload`, `version`, `retryCount` e `nextRetryAt`.
- **Hidratação Autoritativa no Push:** Antes de enviar, o cliente re-lê o registro mais recente do banco local (garantindo consistência mesmo quando múltiplos campos foram editados em sequência offline).
- **Backoff Exponencial (`computeBackoffMs`):** `5s -> 10s -> 20s -> 40s ...` com teto de 30 minutos (`1.800.000ms`).
- **Tombstones (`deleted_at`):** Exclusões marcam timestamp de remoção lógica para propagação segura entre dispositivos.
- **Resolução Determinística de Conflitos (`resolveSyncConflict` / `TimestampConflictResolver`):**
  1. Maior `version` monotônica vence.
  2. Em empate de versão, maior `updated_at` UTC vence.
- **Troca de Conta / Migração Visitante → Conta Google:**
  - Na Web, ao conectar uma conta pela primeira vez com dados locais no escopo `'local'`, o usuário escolhe explicitamente entre mesclar os dados locais à conta ou manter apenas os dados remotos.
  - No Android, `shouldResetSyncStateForAccountSwitch` limpa a fila pendente ao trocar de usuário e `row.userId != expectedUserId` rejeita qualquer registro fora do usuário autenticado.

---

## 5. Segurança da Sessão

- **Web:** OAuth PKCE via `@supabase/supabase-js` com escopos mínimos `openid email profile` e tratamento explícito de erros de retorno OAuth (`consumeOAuthRedirectError`).
- **Android:** `GoogleCredentialAuthHelper` (Credential Manager + nonce SHA-256 + `clearCredentialState` no logout) + troca `POST /auth/v1/token?grant_type=id_token` + `EncryptedSessionStore` cifrado com **Android Keystore AES-256-GCM**, IV randomizado e zeragem de buffers sensíveis em memória.
