# Acessibilidade (WCAG 2.1 AA) — Plano Teológico 2027

## 1. Contraste de Cores (Design System 3.0)

Todas as combinações de texto e superfície do Design System 3.0 foram calibradas para atender ou exceder **WCAG 2.1 AA** (`>= 4.5:1` texto normal; `>= 3.0:1` texto grande e componentes de UI):

| Combinação | Tema | Contraste Aproximado | Status |
|---|---|---|---|
| `#172635` sobre `#F8F6F0` (Ivory) | Claro | `13.9:1` | AAA |
| `#172635` sobre `#FFFFFF` (Pure White) | Claro | `15.1:1` | AAA |
| `#FFFFFF` sobre `#0F2034` (Midnight Navy) | Claro | `16.4:1` | AAA |
| `#FFFFFF` sobre `#234B63` (Deep Ocean) | Claro | `9.2:1` | AAA |
| `#64748B` sobre `#FFFFFF` (Texto secundário) | Claro | `4.76:1` | AA |
| `#F1F5F9` sobre `#101820` (Dark Background) | Escuro | `16.2:1` | AAA |
| `#F1F5F9` sobre `#192630` (Dark Surface) | Escuro | `13.5:1` | AAA |
| `#94A3B8` sobre `#192630` (Secundário escuro) | Escuro | `6.1:1` | AA+ |
| `#3B2F23` sobre `#F4ECD8` (Sepia) | Sépia | `11.1:1` | AAA |
| `#6D5B47` sobre `#FAF4E6` (Secundário sépia) | Sépia | `5.8:1` | AA+ |

## 2. Alvos Táteis e Interação

- **Web:** botões, links de navegação, chips e controles de barra usam altura mínima `>= 40–44px` e espaçamento sem sobreposição em telas de `360px` a `1920px`.
- **Android:** todos os `TheologyButton`, `TheologyIconButton`, `TheologyFilterChip`, `TheologyChip`, `TheologySearchBar` e itens de `TheologySidebar` respeitam `PlanoSpacing.minTouchTarget = 48.dp`.

## 3. Navegação por Teclado, Foco e Leitores de Tela

- **Web:**
  - Estados `:focus-visible` explícitos com anel de `2px` em cor de alto contraste.
  - Atalho global `Ctrl+K` / `Cmd+K` para busca rápida e `Escape` para fechar modais (`TheologyDialog`, `ReadingModeModal`, gaveta mobile).
  - Atributos semânticos `role="dialog"`, `aria-modal="true"`, `aria-current="page"`, `aria-pressed`, `role="tablist"`, `role="tab"`, `aria-selected`, `role="progressbar"` e `aria-live="polite"`.
  - Suporte integral a `@media (prefers-reduced-motion: reduce)`.
- **Android (TalkBack / Semantics):**
  - `contentDescription` em todos os ícones acionáveis (`TheologyIconButton`, `TheologyTopAppBar`, `TheologySearchBar`, `TheologyNavigationBar`, `TheologyNavigationRail`).
  - `semantics(mergeDescendants = true)` nos anéis de progresso (`ProgressRing` / `TheologyCircularProgress`) e células do calendário (`TheologyCalendar`).
  - Suporte dinâmico a `readingFontScale` (`0.85x–1.35x`) e `lineHeightMultiplier` (`0.95x–1.45x`), validado nos Compose Previews com `fontScale = 1.3f`.
