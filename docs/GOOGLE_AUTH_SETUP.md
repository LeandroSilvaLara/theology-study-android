# Guia de Configuração — Autenticação Real com Google + Supabase (Web & Android)

Este guia descreve a configuração oficial de **Login Real com Google** e **Sincronização Bidirecional Web ↔ Android**. Com as variáveis públicas injetadas em tempo de build, o usuário final nunca precisa digitar URLs, chaves ou Client IDs — basta tocar em **Entrar com Google**.

> **Segurança:** Jamais inclua `service_role` key, Client Secrets do Google, keystores `.jks` ou arquivos `.env` reais no código-fonte ou no repositório GitHub.

---

## 1. Pré-requisitos

- Conta no [Google Cloud Console](https://console.cloud.google.com/)
- Projeto no [Supabase](https://supabase.com/dashboard)
- Certificado SHA-1 da chave Android (Debug para testes locais e Release/Play App Signing para produção)

---

## 2. Configurar OAuth no Google Cloud Console

1. Acesse **APIs & Services -> OAuth consent screen**:
   - Tipo de usuário: **External** (ou Internal para Workspace).
   - Nome do app: `Plano Teológico`.
   - Escopos mínimos obrigatórios (**NÃO** solicitar Gmail nem Drive):
     - `openid`
     - `email`
     - `profile`
2. Acesse **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:

### 2.1 Credencial Web (Supabase Auth + Web App + Android `serverClientId`)
- Application type: **Web application**
- Authorized JavaScript origins:
  - `http://localhost:3000` (desenvolvimento local)
  - `https://SEU-DOMINIO-WEB` (produção)
- Authorized redirect URIs:
  - `https://<SEU-PROJECT-REF>.supabase.co/auth/v1/callback`
- Copie o **Web Client ID** (`*.apps.googleusercontent.com`) e o **Client Secret** (usado apenas no painel do Supabase).

### 2.2 Credencial Android (Debug e Release)
1. Obtenha o fingerprint SHA-1 do keystore:
   ```bash
   # Debug keystore
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android

   # Release keystore
   keytool -list -v -keystore release.jks -alias SEU_ALIAS
   ```
2. Crie um OAuth Client ID do tipo **Android** para cada ambiente (Debug e Release):
   - Package name: `br.com.planoteologico2027`
   - SHA-1 certificate fingerprint: cole o SHA-1 correspondente.
   - *(No Android Credential Manager, o app envia o **Web Client ID** da etapa 2.1 como `serverClientId`, enquanto o Google Play Services valida automaticamente o `packageName` + `SHA-1` da credencial Android.)*

---

## 3. Configurar Provider Google no Supabase

1. Em **Authentication -> Providers -> Google**:
   - Ative **Enable Sign in with Google**.
   - Preencha **Client ID** (Web Client ID da etapa 2.1) e **Client Secret**.
   - Em **Authorized Client IDs**, inclua o **Web Client ID** (e opcionalmente os Android Client IDs) para aceitar ID Tokens gerados pelo Android Credential Manager.
2. Em **Authentication -> URL Configuration**:
   - **Site URL**: `https://SEU-DOMINIO-WEB` (ou `http://localhost:3000` em dev).
   - **Redirect URLs**: adicione `http://localhost:3000` e todas as URLs de produção/preview.

---

## 4. Aplicar Migrações PostgreSQL + RLS (em ordem)

Execute no **SQL Editor** do Supabase (ou `supabase db push`):

1. `supabase/migrations/202612020001_sync_v2_tombstones_rls.sql`
2. `supabase/migrations/202612030001_multi_year_plans_subjects_books_rls.sql`
3. `supabase/migrations/202612070001_multiuser_pk_and_book_format.sql` *(converte PKs para `(user_id, id)` multiusuário, adiciona `book_format`, `'Lista de desejos'` e `'favorite'`)*

Valide o isolamento multiusuário em transação reversível (`BEGIN ... ROLLBACK`):
```sql
-- Arquivo: supabase/tests/rls_isolation_test.sql
```

---

## 5. Injetar Configuração Pública em Build-Time (Zero Config para o Usuário)

> Aceita tanto a chave pública moderna (`sb_publishable_...`) quanto a chave pública `anon` JWT legada. Chaves privadas (`sb_secret_...` ou `service_role`) são rejeitadas automaticamente no Web e no Android.

### 5.1 Web (`.env` local ou variáveis de ambiente da hospedagem)
```bash
VITE_SUPABASE_URL="https://<SEU-PROJECT-REF>.supabase.co"
VITE_SUPABASE_ANON_KEY="sb_publishable_<SUA-CHAVE-PUBLICA>"
# Opcional na Web (obrigatório apenas para Android Credential Manager)
VITE_GOOGLE_WEB_CLIENT_ID="<SEU-WEB-CLIENT-ID>.apps.googleusercontent.com"
```

### 5.2 Android Local (`~/.gradle/gradle.properties` ou variáveis de ambiente)
```properties
SUPABASE_URL=https://<SEU-PROJECT-REF>.supabase.co
SUPABASE_ANON_KEY=sb_publishable_<SUA-CHAVE-PUBLICA>
GOOGLE_WEB_CLIENT_ID=<SEU-WEB-CLIENT-ID>.apps.googleusercontent.com
```

### 5.3 GitHub Actions Secrets (`.github/workflows/android-release.yml`)
Configure em **Settings -> Secrets and variables -> Actions**:
- Públicos de integração (injetados no `BuildConfig`):
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `GOOGLE_WEB_CLIENT_ID`
- Assinatura Android Release (opcional — sem eles, o workflow gera o APK Debug automaticamente):
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`

Quando `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `GOOGLE_WEB_CLIENT_ID` estão presentes no build, o app Android oculta todos os campos técnicos na tela de Configurações e exibe apenas **Entrar com Google** e o status da conta.

---

## 6. Checklist de Homologação

- [ ] **Web:** Tela de boas-vindas e Configurações iniciam PKCE Google OAuth e exibem nome, e-mail e avatar Google.
- [ ] **Android:** Botão **Entrar com Google** abre Android Credential Manager, gera nonce SHA-256 e conclui troca `/auth/v1/token?grant_type=id_token` sem pedir URL/chave ao usuário.
- [ ] **Mesmo Usuário Web ↔ Android:** A mesma conta Google autentica com o mesmo `user_id` no Supabase e sincroniza planos, disciplinas, livros (`Físico`/`Digital`/`Kindle`), aulas, avaliações e progresso.
- [ ] **Isolamento Multiusuário:** Dois usuários diferentes podem coexistir no `plan-official-2027` (PK composta `(user_id, id)`) com isolamento total via `FORCE ROW LEVEL SECURITY`.
- [ ] **Troca de Conta / Logout:** Desconectar limpa a sessão criptografada e o estado do Credential Manager sem apagar dados locais.
