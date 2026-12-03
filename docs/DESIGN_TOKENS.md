# Design Tokens — Design System 3.0

Todos os tokens são organizados em **16 categorias** consistentes entre Web (`src/design-system/tokens.ts` + CSS Custom Properties em `src/styles.css`) e Android Nativo (`android/core/designsystem/.../Color.kt`, `Type.kt`, `Tokens.kt`, `Theme.kt`).

## 1. Categorias de Tokens (16)

1. **Cores Primárias e Marca:** `MidnightNavy (#0F2034)`, `DeepOcean (#234B63)`, `PremiumGold (#C5A572)`.
2. **Cores de Superfície e Fundo:** Light (`#F8F6F0`, `#FFFFFF`, `#F1EEE6`), Dark (`#101820`, `#192630`, `#223340`), Sepia (`#F4ECD8`, `#FAF4E6`, `#ECE2CA`).
3. **Cores de Texto:** `TextPrimary (#172635)`, `TextSecondary (#64748B)`, variantes Dark (`#F1F5F9`, `#94A3B8`) e Sepia (`#3B2F23`, `#6D5B47`).
4. **Cores Semânticas:** `Success (#25805C)`, `Warning (#B98532)`, `Error (#BC4545)`, `Info (#234B63)` e seus containers tonais.
5. **Tipografia (Famílias e 15 Níveis):** `EditorialSerif` / `Source Serif 4`, `CleanSans` / `Plus Jakarta Sans`, `MonoTabular` / `JetBrains Mono`.
6. **Escala de Espaçamento Oficial:** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64` (`px` na Web / `dp` no Android).
7. **Dimensionamento (Sizing):** alvo de toque mínimo (`44px` Web / `48dp` Android), largura máxima de leitura (`680px` / `680dp`), barra superior (`64px` / `64dp`), sidebar (`264px` / `264dp`), rail (`80dp`).
8. **Raios de Borda (Shapes / Radius):** `extraSmall (6)`, `small (10)`, `medium (14)`, `large (18)`, `extraLarge (24)`, `full (9999)`.
9. **Bordas:** `hairline (1)`, `focus (2)`, `accentRail (3)`.
10. **Elevação e Sombras:** `flat (0)`, `subtle (1)`, `raised (3)`, `modal (6)` — sombras sutis com foco em separação tonal e hairlines.
11. **Motion e Easing:** `fast (140ms)`, `standard (220ms)`, `emphasized (360ms)`, curva padrão `cubic-bezier(0.2, 0, 0, 1)`, curva enfatizada `cubic-bezier(0.05, 0.7, 0.1, 1)` com suporte a `prefers-reduced-motion`.
12. **Opacidade e Estados (State Alphas):** `disabledContainer (0.12)`, `disabledContent (0.38)`, `pressedOverlay (0.10)`, `hoverOverlay (0.06)`, `scrimOverlay (0.45)`.
13. **Ícones:** `sm (16)`, `md (20)`, `lg (24)`, `xl (32)`.
14. **Breakpoints Responsivos:** Mobile (`360–600`), Tablet/Medium (`600–840`), Desktop/Expanded (`840–1920`).
15. **Acessibilidade:** contraste mínimo `4.5:1` (texto normal), `3.0:1` (texto grande/UI), foco visível `2px/2dp`, alvos táteis `>= 44px/48dp`.
16. **Tokens de Componentes:** padding de cartão (`16`), raio de chip (`8`), raio de badge (`6`), altura da trilha de progresso (`6`), cores de destaque editorial (Ouro, Céu, Rosa, Sálvia).

## 2. Mapeamento Direto Web ↔ Android

| Conceito | Web (`src/styles.css` / `tokens.ts`) | Android (`core:designsystem`) |
|---|---|---|
| Primária | `--color-primary: #0F2034` | `PlanoColors.MidnightNavy` |
| Secundária | `--color-secondary: #234B63` | `PlanoColors.DeepOcean` |
| Acento Ouro | `--color-gold: #C5A572` | `PlanoColors.PremiumGold` |
| Fundo Claro | `--bg-canvas: #F8F6F0` | `PlanoColors.Ivory` |
| Superfície Clara | `--bg-surface: #FFFFFF` | `PlanoColors.PureWhite` |
| Fundo Escuro | `--bg-canvas: #101820` | `PlanoColors.DarkBackground` |
| Superfície Escura | `--bg-surface: #192630` | `PlanoColors.DarkSurface` |
| Espaçamento 16 | `--space-16: 16px` | `PlanoSpacing.space16` (`md`) |
| Espaçamento 24 | `--space-24: 24px` | `PlanoSpacing.space24` (`xl`) |
| Espaçamento 64 | `--space-64: 64px` | `PlanoSpacing.space64` |
