# Gerar lançamento Android assinado

O projeto usa Capacitor 8. A documentação oficial exige Node.js 22+, Android Studio 2025.2.1+ e Android SDK. O JDK 21 é o alvo recomendado pelo toolchain Gradle/Capacitor 8. O projeto deve usar `minSdkVersion = 24`, `compileSdkVersion = 36` e `targetSdkVersion = 36`.

## 1. Preparar ambiente

1. Instale Node.js 22 ou superior.
2. Instale Android Studio 2025.2.1 ou superior.
3. Pelo SDK Manager, instale Android 16 / API 36, Android SDK Build Tools e Platform Tools.
4. Configure `ANDROID_SDK_ROOT` para a pasta do SDK.
5. Abra `File > Settings > Build, Execution, Deployment > Build Tools > Gradle` e use o JDK 21.

## 2. Configurar Supabase para sincronização pública

1. Crie seu projeto no Supabase.
2. Execute `supabase/migrations/202612010001_user_progress.sql` no SQL Editor.
3. Publique a função de exclusão de conta:

```powershell
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npx supabase functions deploy delete-account
```

A função usa o JWT do usuário e a chave administrativa apenas no ambiente seguro do Supabase. Nunca inclua `service_role` ou `secret key` no aplicativo, no `.env` do frontend ou no Git.

4. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou a chave pública equivalente permitida pelo projeto). A chave pública é projetada para uso no cliente, protegida por RLS.
5. Configure o Supabase Auth: confirmação de e-mail, URLs permitidas e recuperação de senha.

Sem Supabase, o APK funciona em modo local/offline, mas criação de conta e sincronização não estarão operacionais. Não distribua como versão com nuvem habilitada até testar essas etapas.

## 3. Criar chave de lançamento (uma única vez)

Execute:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\create-release-keystore-windows.ps1
```

O `keytool` pedirá as senhas. Guarde `private-signing/plano-teologico-release.jks`, alias e senhas em locais seguros. Perder a chave pode impedir atualizações compatíveis da versão distribuída. Não a inclua em repositório público, ZIP público nem no próprio APK.

## 4. Gerar APK assinado

```powershell
.\scripts\build-release-windows.ps1 -ReleaseType APK
```

O script instala dependências quando necessário, valida os dados curriculares, constrói o frontend, cria/sincroniza a plataforma Android, verifica API 36 e compila o APK assinado. O artefato esperado fica em:

`android/app/build/outputs/apk/release/`

## 5. Gerar AAB para Google Play

```powershell
.\scripts\build-release-windows.ps1 -ReleaseType AAB
```

O artefato esperado fica em:

`android/app/build/outputs/bundle/release/`

## 6. Testes antes da distribuição

Instale o APK em pelo menos dois aparelhos. Teste cadastro, login, marcação de aulas, anotações, modo offline, sincronização, backup/restauração, exclusão de conta e atualização por cima de uma instalação anterior.

O APK assinado pode ser distribuído diretamente, sujeito à legislação aplicável e aos requisitos de privacidade. Para a Google Play, use o AAB e conclua os dados de loja, política de privacidade, formulário de segurança de dados, classificação etária, teste e revisão.

## Segurança

- `.env`, `private-signing/`, `*.jks` e `*.keystore` estão no `.gitignore`.
- Não compartilhe keystore ou senhas.
- Faça backup offline e criptografado da chave de lançamento.
- O script limpa as variáveis de ambiente com as senhas após a compilação.

## Alternativa: compilar no GitHub Actions

O projeto inclui `.github/workflows/android-release.yml`. Depois de criar um repositório privado ou público e enviar o código-fonte, cadastre estes itens em **Settings > Secrets and variables > Actions**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `ANDROID_KEYSTORE_BASE64` (conteúdo Base64 do arquivo JKS)
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

No PowerShell, para gerar o valor Base64 do JKS:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('.\\private-signing\\plano-teologico-release.jks')) | Set-Clipboard
```

Depois vá a **Actions > Android release > Run workflow**, selecione APK ou AAB e faça o download do artefato ao final. Nunca torne públicos os secrets ou o arquivo JKS. O workflow não publica automaticamente o app na loja; somente gera o artefato assinado.

## Observação sobre o npm

O `package.json` ainda não tem um `package-lock.json` gerado nesta cópia. A primeira execução do script faz `npm install`, que gera o lockfile. Guarde esse arquivo no repositório e use `npm ci` nas compilações seguintes para reproduzir as versões instaladas. Se estiver usando npm 12 com Capacitor CLI 8.6+, consulte a nota oficial sobre scripts de instalação bloqueados e rode `npx cap doctor`/`npm rebuild` quando aplicável.
