# Plano Teológico 2027 — aplicativo Android/PWA

Aplicativo de acompanhamento do programa anual, construído a partir da planilha `Plano_Teologico_2027_Interativo_Atualizado.xlsx`.

## Princípios de integridade do conteúdo

- As abas curriculares exportadas de `planData.json` são a fonte de verdade.
- O aplicativo não reescreve títulos, autores, editoras, capítulos, leituras, devocionais, exercícios ou fontes.
- As abas pessoais completas `Biblioteca Kindle` e `Livros físicos` não são empacotadas no aplicativo público.
- Cada usuário mantém progresso, notas e devocionais separadamente.

## Arquitetura

- React + TypeScript + Vite: interface responsiva compartilhada entre web e Android.
- Dexie / IndexedDB: armazenamento local offline no navegador/WebView.
- Supabase Auth + Postgres: autenticação e sincronização opcional entre dispositivos.
- Capacitor 8: empacotamento da aplicação web em projeto Android (APK).
- Vite PWA: cache de aplicação para uso web instalável.

### Conteúdo incluído no pacote público

`Leia-me`, `Grade semanal`, `Aulas 2027`, `Entregas`, `Devocional 2027`, `Matérias e livros`, `Livros a adquirir`, `Modelos`, `Método e fontes` e `Índices dos livros`.

### Conteúdo pessoal não publicado

As abas de inventário integral `Biblioteca Kindle` e `Livros físicos` foram mantidas fora do pacote público. A relação bibliográfica curricular permanece inalterada.

## Requisitos locais

- Node.js 22 ou superior (Capacitor 8) e npm.
- Para compilar APK: Android Studio 2025.2.1 ou superior e Android SDK (API 24 ou superior). O Android Studio instala/gerencia o JDK apropriado.
- Para sincronização na nuvem: projeto Supabase e variáveis `.env`.

## Executar no computador (Windows 11 / PowerShell)

```powershell
npm install
Copy-Item .env.example .env
# Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para habilitar a nuvem.
npm run dev
```

Abra no navegador o endereço local exibido pelo Vite. Para testar o conteúdo sem configurar Supabase, deixe as duas variáveis de nuvem vazias: o modo local/offline continua ativo.

## Gerar APK no Windows 11

Instale Android Studio 2025.2.1 ou superior e, no SDK Manager, instale Android SDK Platform API 24 ou superior, Build Tools e Platform Tools. Depois, abra PowerShell na pasta do projeto e execute:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\build-apk-windows.ps1
```

O script instala as dependências, cria a pasta Android se necessário, sincroniza o conteúdo e executa o Gradle. O arquivo debug será salvo em `android\app\build\outputs\apk\debug\app-debug.apk`.

Sem Supabase configurado, as funções locais e offline continuam disponíveis.

## Lançamento assinado para distribuição

Para criar um APK de lançamento assinado (distribuição direta), configure o Supabase, crie a chave de assinatura uma única vez e execute:

```powershell
.\scripts\create-release-keystore-windows.ps1
.\scripts\build-release-windows.ps1 -ReleaseType APK
```

Para gerar AAB para Google Play:

```powershell
.\scripts\build-release-windows.ps1 -ReleaseType AAB
```

Leia `docs/LANCAMENTO_ANDROID.md` e conclua todos os itens de `docs/PUBLICACAO_CHECKLIST.md` antes de distribuir publicamente. As páginas de privacidade e exclusão ainda contêm campos de identificação/contato que devem ser preenchidos e hospedados em HTTPS.

## Gerar projeto Android / APK

Requisitos conforme o guia oficial do Capacitor 8: Node 22+, Android Studio 2025.2.1+ e Android SDK API 24+. A documentação lista Android 16 / API 36 como a plataforma estável mais recente no momento desta versão.


```bash
npm install
npx cap add android
npm run cap:sync
npx cap open android
```

No Android Studio: aguarde a sincronização Gradle e use **Build > Build Bundle(s) / APK(s) > Build APK(s)**. Para um APK release assinado, configure um keystore e use **Generate Signed Bundle / APK**.

Também é possível compilar em linha de comando, com Android SDK e JDK instalados:

```bash
cd android
./gradlew assembleDebug
```

O APK debug será criado em `android/app/build/outputs/apk/debug/app-debug.apk`.

## Sincronização Supabase

A sincronização é automática após alterações quando existe sessão e conexão; também pode ser iniciada manualmente. Em modo offline, as mudanças permanecem no armazenamento local e são enviadas no próximo ciclo de sincronização.


1. Crie um projeto no Supabase.
2. Execute o SQL de `supabase/migrations/202612010001_user_progress.sql` no SQL Editor.
3. Copie Project URL e anon/public key para `.env`.
4. Reinicie `npm run dev` ou faça novo build Android.
5. Usuário cria uma conta/entra em Configurações e escolhe **Sincronizar agora**.

A tabela `user_progress` usa RLS e cada pessoa só pode ler e alterar seus próprios registros. Nunca coloque a `service_role` key no aplicativo.

## Backup e restauração

A tela **Dados e sincronização** permite exportar o progresso em JSON. A restauração mescla os registros e mantém o registro local mais recente; não apaga a base local.

## Observações de publicação

Consulte `docs/PUBLICACAO_CHECKLIST.md` antes de distribuir ao público. A política de privacidade em `docs/POLITICA_DE_PRIVACIDADE_MODELO.md` é um modelo e exige preenchimento dos dados do responsável.


- Antes da publicação pública, configure política de privacidade, termos de uso, endereço de suporte, ícones finais e dados de contato do responsável.
- O conteúdo bíblico e editorial deve respeitar a licença das traduções e obras citadas. O app armazena referências e conteúdo que constava na planilha, não o texto integral de livros protegidos.
- O conteúdo curricular é distribuído junto ao aplicativo em modo somente leitura. Alterações futuras devem ser versionadas e publicadas deliberadamente.

## Usabilidade em celular (revisão 01/12/2026)

- Tipografia CSS com mínimo de 12 px e campos/ações principais em 14 px.
- Áreas de toque dos principais controles com pelo menos 48 px.
- Ajustes para larguras pequenas (inclusive 360 px), safe areas do Android e menu lateral móvel.
- Listas de aulas (24 por lote) e devocionais (30 por lote) carregadas progressivamente para reduzir o volume inicial de elementos na tela.
- Após atualizar o código, valide no Windows com `npm ci` e `npm run build`; a conferência final de recortes e barras do sistema exige teste em aparelho Android real.
# theology-study-android
# theology-study-android
# theology-study-android
# theology-study-android
