# Checklist de lançamento público — Plano Teológico 2027

## Situação técnica

- [x] Conteúdo curricular público separado do inventário pessoal Kindle/físico.
- [x] Validador da planilha confirma 261 encontros (241 aulas + 20 revisões), 365 devocionais, 109 registros bibliográficos, 225 unidades de índice e 38 entregas.
- [x] Armazenamento local/offline com Dexie.
- [x] Sincronização com Supabase protegida por Row Level Security (RLS), quando configurada.
- [x] Fluxo de exclusão de conta no aplicativo e função Supabase preparada.
- [x] Link interno para política de privacidade e solicitação externa de exclusão.
- [x] Script para gerar keystore local e script de compilação release assinado.
- [ ] Dependências instaladas e build TypeScript/Vite executado com sucesso em ambiente com acesso ao npm.
- [ ] Plataforma Android criada com Capacitor 8 e confirmada com `targetSdkVersion = 36`.
- [ ] Projeto Supabase real criado e migração SQL aplicada.
- [ ] Função `delete-account` publicada no projeto Supabase.
- [ ] Testes de autenticação, sincronização, conflito de dados e exclusão realizados em dois aparelhos.
- [ ] APK assinado de lançamento gerado, instalado e testado em aparelhos reais.

## Dados do responsável — bloqueadores de publicação

- [ ] Definir nome legal ou entidade responsável pelo aplicativo.
- [ ] Definir e-mail público de suporte e privacidade.
- [ ] Definir endereço HTTPS permanente para a política de privacidade.
- [ ] Definir endereço HTTPS permanente para a página externa de exclusão de conta.
- [ ] Substituir os campos `[ ... ]` em `public/politica-de-privacidade.html` e `public/solicitar-exclusao.html`.
- [ ] Revisar o texto da política com o responsável pelo tratamento de dados, incluindo bases legais, retenção, direitos e contato conforme LGPD.
- [ ] Preencher as declarações de segurança de dados na loja com base no comportamento real do Supabase e do aplicativo.

## Conteúdo e direitos

- [ ] Confirmar que o responsável possui direitos/permissão para distribuir todos os textos autorais, meditações, descrições, modelos e demais materiais incluídos na planilha.
- [ ] Conferir novamente preços, URLs de lojas e informações comerciais antes do lançamento.
- [ ] Manter a biblioteca pessoal completa do proprietário fora do pacote público.

## Assinatura e versões

- [ ] Gerar `private-signing/plano-teologico-release.jks` em equipamento controlado pelo responsável.
- [ ] Guardar o JKS e suas senhas em pelo menos dois locais seguros; não enviar ao GitHub nem distribuir no APK.
- [ ] Incrementar `versionCode` e `versionName` para cada lançamento.
- [ ] Gerar APK assinado para distribuição direta.
- [ ] Gerar AAB assinado para Google Play, caso essa seja a loja escolhida.

## Testes de aceitação

- [ ] Instalação limpa e atualização sobre a versão anterior.
- [ ] Persistência após encerrar e reabrir o aplicativo.
- [ ] Uso offline e reconexão posterior.
- [ ] Backup e restauração em outro dispositivo.
- [ ] Dois usuários diferentes no mesmo aparelho não veem o progresso um do outro.
- [ ] Um usuário sincroniza apenas seus próprios registros.
- [ ] Exclusão de conta apaga a conta Supabase e os registros associados na nuvem.
- [ ] Teste dos links públicos de privacidade e exclusão.
- [ ] Teste de acessibilidade, telas pequenas, diferentes versões Android e WebView.

## Google Play

- Novos aplicativos e atualizações enviados desde 31/08/2026 precisam direcionar Android 16 / API 36 ou superior.
- A Google Play recebe um Android App Bundle (AAB) para novos aplicativos; o APK é útil para instalação direta e testes.
- Para contas pessoais de desenvolvedor criadas após 13/11/2023, é exigido teste fechado com pelo menos 12 participantes inscritos continuamente por 14 dias antes de solicitar acesso à produção.
