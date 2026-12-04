# Arquitetura de Sincronização Offline-First (RF01 & RF02)

## 1. Princípios Fundamentais

1. **Offline-First Real:** Toda ação do estudante (criar plano, disciplina, livro, vínculo M:N, aula, avaliação ou marcar progresso) grava imediatamente no banco local (IndexedDB na Web / Room no Android) e funciona integralmente sem internet ou servidor configurado.
2. **Honestidade de Estado:** O aplicativo nunca simula login bem-sucedido nem sincronização falsa. Sem variáveis públicas do Supabase configuradas, o indicador `TheologySyncStatus` reporta explicitamente `Configuração do servidor pendente` / `Modo local`.
3. **Consentimento Explícito de Privacidade:** Notas pessoais (`notes`) e diário devocional (`devotional_journal`) só entram no envio em nuvem quando o usuário ativa os toggles de consentimento explícito em `TheologySyncDialog`.

---

## 2. Máquina de Estados de `TheologySyncStatus`

| Estado | Significado | Ação Principal no `TheologySyncDialog` |
|---|---|---|
| `unconfigured` | Servidor Supabase não configurado neste ambiente. | Operação 100% local + orientação de configuração. |
| `local` | Servidor configurado, usuário ainda não conectou conta Google. | Botão real **Conectar conta Google**. |
| `connected` | Sessão Google ativa, sem pendências no Outbox. | **Sincronizar agora**, auto-sync, privacidade e **Desconectar**. |
| `offline` | Navegador/dispositivo sem conectividade de rede. | Retoma automaticamente quando a conexão voltar. |
| `pending` | Há mutações locais enfileiradas no `syncOutbox` aguardando envio. | Exibe contagem exata e permite **Sincronizar agora**. |
| `syncing` | Push/Pull incremental em execução. | Indicador animado de progresso. |
| `synced` | Última sincronização concluída com timestamp real. | Exibe data/hora e resumo de enviados/recebidos. |
| `error` | Falha de rede, sessão expirada ou erro HTTP retornado pelo Supabase. | Exibe causa real + botão **Tentar novamente**. |

---

## 3. Padrão Outbox, Retry, Backoff e Conflitos

- **Enfileiramento (`enqueueSyncOutbox`):** Cada mutação grava o item com `entityType`, `entityId`, `operation` (`upsert`/`delete`), `payload`, `version`, `retryCount` e `nextRetryAt`.
- **Backoff Exponencial (`computeBackoffMs`):** `5s -> 10s -> 20s -> 40s ...` limitado a 30 minutos (`1.800.000ms`), evitando loops agressivos em redes instáveis.
- **Tombstones (`deletedAt`):** Exclusões marcam `deletedAt` para propagar remoção de forma determinística entre dispositivos.
- **Resolução Determinística de Conflitos (`resolveSyncConflict` / `TimestampConflictResolver`):**
  1. Maior `version` monotônica vence.
  2. Em empate de versão, maior `updatedAt` UTC vence.
  3. Suporte a estratégia explícita (`merge_latest`, `prefer_local`, `prefer_remote`).
- **Migração Visitante -> Conta Google:** Ao detectar sessão autenticada pela primeira vez com dados no escopo `'local'`, o app oferece explicitamente:
  - Mesclar dados locais à conta Google;
  - Manter apenas dados remotos da conta;
  - Cancelar sem sobrescrever nada.

---

## 4. Segurança da Sessão

- **Web:** Fluxo OAuth PKCE via `@supabase/supabase-js` com escopos mínimos `openid email profile`. Apenas `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (públicos) existem no cliente.
- **Android:** Credential Manager (`GetGoogleIdOption`) gera ID Token com nonce criptográfico SHA-256 -> troca em `POST /auth/v1/token?grant_type=id_token` -> sessão criptografada em `EncryptedSessionStore` usando **Android Keystore AES-256-GCM** com IV randomizado e limpeza de buffer em memória.
