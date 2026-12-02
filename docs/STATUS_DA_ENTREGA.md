# Estado verificável da entrega

Data da revisão: 01/12/2026

## O que foi efetivamente validado nesta revisão

- O validador de dados foi executado novamente nesta revisão: resultado aprovado.
- A sintaxe de 7 arquivos TypeScript/TSX e configuração foi transpilada com sucesso. Isso não substitui o typecheck completo nem o build com dependências instaladas.

- O validador do conteúdo curricular executou com sucesso: 261 encontros, 365 devocionais, 109 referências bibliográficas, 225 unidades de índice e 38 entregas.
- A importação pública continua sem as abas pessoais `Biblioteca Kindle` e `Livros físicos`.
- A sintaxe dos 8 arquivos TypeScript/TSX foi verificada pelo compilador TypeScript em modo de transpilação.
- Foi corrigida a chave de consulta do progresso para que os cartões, gráficos e telas consultem os registros que são efetivamente gravados no banco local.
- Foram incluídos o fluxo de exclusão de conta, a Edge Function Supabase, páginas de privacidade/exclusão, scripts de assinatura/compilação e workflow opcional no GitHub Actions.

## O que não foi executado/concluído

- **Não existe APK ou AAB compilado nesta entrega.** O ZIP é um pacote de código-fonte e preparação de lançamento, não um instalador.

- `npm install` não concluiu neste ambiente porque o DNS não conseguiu resolver `registry.npmjs.org` (erro de rede `Could not resolve host`).
- Não há Android SDK instalado neste ambiente (`android-36/android.jar` ausente), nem projeto Gradle Android gerado.
- Não houve build Vite/TypeScript completo com todas as dependências, build Gradle, assinatura APK/AAB nem teste em aparelho.
- Não foi criado um projeto Supabase do responsável, nem as credenciais foram fornecidas; portanto, a sincronização real e a função remota de exclusão ainda precisam ser implantadas e testadas.
- O JKS de lançamento não foi criado: deve ser gerado e guardado pelo responsável, para que o controle da chave privada e as futuras atualizações permaneçam com ele.
- Nome/entidade do responsável, e-mail de suporte e páginas públicas HTTPS ainda precisam ser definidos. Os HTMLs de privacidade e solicitação de exclusão são modelos com campos pendentes.

## Conclusão

Este pacote contém o código-fonte revisado e os scripts de preparação do lançamento. Ele **não contém um APK compilado e não deve ser anunciado como pronto para distribuição pública** até que as etapas pendentes sejam executadas e testadas.


## Revisão complementar (01/12/2026): build web executado

- `npm install` concluído (450 pacotes) e `package-lock.json` incluído para compilações reproduzíveis.
- O `npm run build` falhava no `tsc -b` (30 erros de tipo). Corrigido em `src/lib/plan.ts` (tipo `Row` com índice por texto e tipos de `books` e `assignments`) e em `tsconfig.node.json` (opção incompatível com `composite`).
- Resultado após as correções: validador de dados, `tsc -b` e `vite build` concluídos sem erro; geradas `dist/` e a PWA (`sw.js`).
- Continua pendente: Android SDK, Gradle, assinatura, APK/AAB e teste em aparelho. Essas etapas não puderam ser executadas neste ambiente, que não alcança `dl.google.com` nem os repositórios Maven e Gradle.

## Melhorias de usabilidade e desempenho (01/12/2026)

### Alterações aplicadas

- A tipografia CSS foi elevada para um mínimo de 12 px; campos de formulário e textos principais de interação usam 14 px.
- Botões, seletores de estado, controles de expansão e caixas de marcação receberam áreas de toque de pelo menos 48 px (ou 44 px nos controles de texto estilizados como link).
- O layout de 360 px foi refinado: cartões de indicadores, filtros, cartões de aula, botões de ação e cartões devocionais agora usam colunas flexíveis com `min-width: 0`, quebra de texto e controles em linhas próprias quando necessário.
- A sombra da barra lateral foi removida quando o menu móvel está fechado; ela aparece apenas quando o menu está aberto.
- A lista de aulas passou a renderizar 24 itens por vez, com botão para carregar mais; a lista de devocionais renderiza 30 por vez. Busca e filtros continuam aplicados ao conjunto completo de dados. Nenhuma aula ou devocional foi removido.
- Foi configurado o `SystemBars` integrado ao Capacitor 8 com `insetsHandling: 'css'` e `initialViewportFitValueHint: 'cover'`, além de regras CSS para safe areas superior, inferior e laterais. O estilo das barras foi definido para conteúdo escuro sobre superfícies claras.
- Foram adicionados contornos de foco visíveis e respeito à preferência `prefers-reduced-motion`.

### Validações executadas nesta revisão

- `node scripts/validate-plan-data.mjs`: aprovado; 261 encontros (241 regulares + 20 revisões), 365 devocionais, 109 livros, 225 unidades de índice e 38 entregas.
- Transpilação/sintaxe TypeScript de `src/App.tsx`, `capacitor.config.ts` e `src/lib/plan.ts` com o compilador TypeScript disponível no ambiente: sem diagnósticos de sintaxe.
- Análise CSS com `tinycss2`: 317 regras/estruturas lidas e zero erros de sintaxe.
- Auditoria de tamanhos CSS: nenhum `font-size` explícito abaixo de 12 px.
- Não houve alteração nos arquivos de conteúdo `src/data/planData.json` nem no importador `src/lib/plan.ts`.

### Limitações desta revisão

- O `npm ci` foi tentado, mas excedeu o limite de execução do ambiente; o modo offline também não foi possível porque o pacote `yauzl@2.10.0` não estava no cache local. Portanto, **o `tsc -b` completo e o `vite build` não foram reexecutados após estas alterações de interface**. A transpilação de sintaxe não substitui o typecheck completo.
- Não foi possível gerar uma captura de tela real em 360 px ou testar em um telefone Android neste ambiente. A responsividade e os safe areas precisam de validação visual em navegador/aparelho real.
- A configuração de safe areas está preparada no código; o resultado final de recortes, câmera e barras do sistema só pode ser confirmado no APK, especialmente em Android 15/16.
- Nenhum APK/AAB foi produzido nesta revisão.

### Próxima validação no Windows do responsável

Na pasta do projeto, executar:

```powershell
npm ci
npm run build
```

Depois de gerar/sincronizar a pasta Android, compilar e testar o APK em pelo menos um aparelho com largura lógica de 360 dp e Android 15 ou superior. Verificar: tela inicial, barra superior, menu lateral fechado/aberto, filtros, seleção de status, carregar mais, notas e safe area superior/inferior.
