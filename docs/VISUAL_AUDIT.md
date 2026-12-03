# Auditoria Visual e Evolução — Design System 2.0 → 3.0

## 1. Diagnóstico Inicial (Pré-Evolução)

Durante a auditoria visual e estrutural das interfaces Web (`src/`) e Android Nativo (`android/`), foram identificados os seguintes desvios:

1. **Divergência de Paleta Web vs. Android:** a Web utilizava acentos azul-petróleo isolados com vários estilos inline/hardcoded em `styles.css`, enquanto o Android usava Verde Floresta (`#12382D`) como primária — quebrando a unidade de marca entre plataformas.
2. **Tipografia Incompleta:** o Android definia apenas 12 dos 15 estilos da escala Material 3 (ausentes `displayLarge`, `displayMedium` e `headlineLarge`); a Web não carregava explicitamente a família editorial serifada (`Source Serif 4`) nem `JetBrains Mono` para dados tabulares.
3. **Catálogo Parcial de Componentes:** existiam 18 componentes `Theology*` no Android e nenhum pacote centralizado de 38 componentes `Theology*` na Web, gerando duplicação de marcação de cards, filtros, cabeçalhos e diálogos.
4. **4 Incompatibilidades de Assinatura Kotlin em `HomeScreen.kt`:** `HomeScreen.kt` invocava `TheologyCard(highlighted = true)`, `TheologyStatCard(supportingText = ...)` e sobrecargas leves de `TheologyLessonCard` e `TheologyDevotionalCard` que não existiam em `TheologyComponents.kt` (impediriam a compilação do módulo `:feature:home`).
5. **Navegação Web Plana e Superfícies Pesadas:** navegação sem agrupamento semântico, ausência de breadcrumbs, ausência de busca global `Ctrl+K`, ausência de Modo Leitura dedicado na Web e ausência de ferramentas EdTech completas (Flashcards SM-2, Simulados, Pomodoro, Diário Espiritual, Favoritos/Destaques) na camada Web.
6. **Bloqueio de Sincronização GitHub em `.gitignore`:** a linha `android/` no `.gitignore` raiz (herdada do template Capacitor) ignorava todo o projeto Android nativo de 17 módulos, impedindo que o código Kotlin/Compose fosse versionado no repositório.

## 2. Correções Aplicadas no Design System 3.0

- **Unificação Total da Paleta:** Midnight Navy (`#0F2034`), Deep Ocean (`#234B63`), Premium Gold (`#C5A572`), Ivory (`#F8F6F0`), Pure White (`#FFFFFF`), Dark Background (`#101820`), Dark Surface (`#192630`), Text Primary (`#172635`), Text Secondary (`#64748B`), Success (`#25805C`), Warning (`#B98532`), Error (`#BC4545`) aplicados simultaneamente em Web e Android (com aliases retrocompatíveis em `Color.kt` para preservar os 17 módulos).
- **16 Categorias de Tokens + Escala `4, 8, 12, 16, 20, 24, 32, 40, 48, 64` + 15 Níveis Tipográficos** implementados em ambas as plataformas.
- **38 Componentes `Theology*` Completos** em `src/design-system/components.tsx` (Web) e `android/core/ui/.../TheologyComponents.kt` (Android), corrigindo todas as 4 assinaturas de `HomeScreen.kt`.
- **Redesign Editorial da Web (18 telas + Modo Leitura):** Dashboard compacto sem banner gigante e sem métricas falsas, Sidebar agrupada em 4 domínios, Breadcrumbs, Busca Global `Ctrl+K`, Modo Leitura (Claro/Sépia/Escuro), Flashcards SM-2, Simulados do currículo oficial, Pomodoro, Caderno, Diário Espiritual privado por padrão e Galeria de Componentes restrita a `import.meta.env.DEV`.
- **Android Shell Refinado:** `MainActivity.kt` migrado para `TheologyNavigationBar`, `TheologyNavigationRail`, `TheologySkeleton`, `TheologyErrorState`, transições suaves com `PlanoMotion` e Predictive Back (`android:enableOnBackInvokedCallback="true"`).
- **Correção do `.gitignore`:** `android/` removido do ignore amplo, preservando o bloqueio estrito de artefatos de build (`android/build/`, `android/**/build/`, `android/.gradle/`), `android/local.properties`, keystores (`*.keystore`, `*.jks`) e variáveis secretas (`.env`).
