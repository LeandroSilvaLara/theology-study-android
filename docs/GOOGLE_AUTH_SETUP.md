# Guia de Configuração — Autenticação Real com Google + Supabase

Este guia descreve o passo a passo oficial para ativar **Login Real com Google (RF01)** e **Sincronização Multi-Dispositivo (RF02)** na aplicação Web (React/Vite) e no aplicativo Android nativo (Kotlin/Jetpack Compose).

> **Segurança:** Jamais inclua `service_role` key, client secrets do Google ou arquivos `.env` reais no código-fonte ou no repositório GitHub.

---

## 1. Pré-requisitos

- Conta no [Google Cloud Console](https://console.cloud.google.com/)
- Projeto no [Supabase](https://supabase.com/dashboard)
- Chave de assinatura Android (Debug e/ou Release) para gerar o certificado SHA-1

---

## 2. Configurar OAuth no Google Cloud Console

1. Acesse **APIs & Services -> OAuth consent screen**:
   - Tipo de usuário: **External** (ou Internal para organização Workspace).
   - Nome do app: `Plano Teológico`.
   - Escopos obrigatórios (princípio do menor privilégio — **NÃO** solicitar Gmail nem Drive):
     - `openid`
     - `email`
     - `profile`
2. Acesse **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:

### 2.1 Credencial Web (usada pelo Supabase Auth e pela aplicação Web)
- Application type: **Web application**
- Authorized JavaScript origins:
  - `http://localhost:3000` (desenvolvimento)
  - `https://SEU-DOMINIO-WEB` (produção)
- Authorized redirect URIs:
  - `https://<SEU-PROJECT-REF>.supabase.co/auth/v1/callback`
- Copie o **Client ID** (`*.apps.googleusercontent.com`) e o **Client Secret** (inseridos exclusivamente no painel do Supabase).

### 2.2 Credencial Android (usada pelo Android Credential Manager)
1. Obtenha a assinatura SHA-1 do keystore Android:
   ```bash
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
   ```
   *(Para produção/Play Store, utilize o SHA-1 da chave de App Signing no Google Play Console.)*
2. Crie um OAuth Client ID do tipo **Android**:
   - Package name: `br.com.planoteologico2027`
   - SHA-1 certificate fingerprint: cole o SHA-1 obtido acima.
3. No aplicativo Android, informe o **Web Client ID** (da etapa 2.1) no campo `Google Web Client ID (*.apps.googleusercontent.com)` para que o Credential Manager emita um ID Token aceito pelo Supabase Auth.

---

## 3. Configurar Provider Google no Supabase

1. No painel do Supabase, acesse **Authentication -> Providers -> Google**:
   - Ative **Enable Sign in with Google**.
   - Cole o **Web Client ID** e o **Client Secret** criados na etapa 2.1.
   - Em **Authorized Client IDs** (para Android Credential Manager), inclua também o Web Client ID e, se aplicável, o Android Client ID.
2. Em **Authentication -> URL Configuration**:
   - **Site URL**: `https://SEU-DOMINIO-WEB` (ou `http://localhost:3000` em dev).
   - **Redirect URLs**: adicione `http://localhost:3000` e a URL de produção.

---

## 4. Aplicar Migrações PostgreSQL + RLS

Execute no **SQL Editor** do Supabase (ou via Supabase CLI `supabase db push`) em ordem:

1. `supabase/migrations/202612020001_sync_v2_tombstones_rls.sql`
2. `supabase/migrations/202612030001_multi_year_plans_subjects_books_rls.sql`

Valide o isolamento multiusuário executando em ambiente de testes:
```sql
-- Arquivo: supabase/tests/rls_isolation_test.sql
```
O script executa em transação (`BEGIN ... ROLLBACK`) e comprova que o Usuário A não lê, não altera, não exclui e não cria associações `subject_books` usando registros do Usuário B.

---

## 5. Configurar Variáveis Públicas na Web

Crie um arquivo `.env` local (ignorado pelo `.gitignore`) baseado em `.env.example`:

```bash
VITE_SUPABASE_URL="https://<SEU-PROJECT-REF>.supabase.co"
VITE_SUPABASE_ANON_KEY="<SUA-CHAVE-PUBLICA-ANON-KEY>"
```

Sem essas variáveis, a aplicação exibe honestamente o estado **"Configuração do servidor pendente"** na Central de Sincronização e opera integralmente em modo **100% offline-first** com persistência local no IndexedDB.

---

## 6. Checklist de Homologação

- [ ] Login Google na Web conclui PKCE e exibe nome, e-mail e avatar Google no `TheologyAccountCard`.
- [ ] Ao entrar pela primeira vez com dados locais no aparelho, o diálogo de migração pergunta explicitamente se o usuário deseja mesclar dados locais à conta.
- [ ] Criar **Plano Teológico 2028**, disciplina e livro no dispositivo A e acionar **Sincronizar agora** reflete no dispositivo B após login na mesma conta Google.
- [ ] Usuário B autenticado em outra conta Google vê **0 registros** do Usuário A (RLS ativo e forçado).
- [ ] Desconectar conta encerra sessão sem apagar dados locais.
