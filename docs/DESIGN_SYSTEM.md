# Design System 3.0 — Plano Teológico 2027

## 1. Visão e Identidade Visual

O **Design System 3.0** unifica a experiência da plataforma Web (`src/`) e do aplicativo Android Nativo em Jetpack Compose (`android/`) sob uma linguagem editorial acadêmica sóbria, serena e contemporânea.

**Princípios orientadores:**
- **Clareza Editorial:** hierarquia tipográfica com serifa para títulos e leituras (`Source Serif 4` na Web; `EditorialSerif` no Android) combinada a tipografia operacional sem serifa (`Plus Jakarta Sans` na Web; `CleanSans` no Android) e algarismos tabulares (`JetBrains Mono` / `MonoTabular`).
- **Disciplina de Superfícies:** eliminação de excesso de sombras, bordas espessas e banners desproporcionais; uso de separação tonal limpa entre fundo (`Ivory #F8F6F0` / `Dark Background #101820`) e superfícies elevadas (`Pure White #FFFFFF` / `Dark Surface #192630`).
- **Integridade de Dados:** nenhum componente exibe métricas sintéticas ou decorativas; estados iniciais refletem o progresso real do estudante (ex.: `0/261` encontros).
- **Respeito ao Estudante:** modo leitura focado (Claro, Sépia e Escuro), ritmo visual respirável e acessibilidade WCAG 2.1 AA.

## 2. Paleta Oficial (Sincronizada Web + Android)

| Token Semântico | Hex | Papel |
|---|---|---|
| `Midnight Navy` | `#0F2034` | Cor primária da marca, botões principais, cabeçalhos fortes |
| `Deep Ocean` | `#234B63` | Ação secundária, links contextuais, ênfase acadêmica |
| `Premium Gold` | `#C5A572` | Acento editorial discreto, eyebrows, revisões, destaques |
| `Ivory` | `#F8F6F0` | Fundo principal no tema claro (leitura sem ofuscamento) |
| `Pure White` | `#FFFFFF` | Superfície de cartões, modais e barra superior no tema claro |
| `Dark Background` | `#101820` | Fundo principal no tema escuro (profundo e confortável) |
| `Dark Surface` | `#192630` | Superfície de cartões, painéis e navegação no tema escuro |
| `Text Primary` | `#172635` | Texto principal de alta legibilidade |
| `Text Secondary` | `#64748B` | Metadados, subtítulos e rótulos auxiliares |
| `Success` | `#25805C` | Conclusão de aulas, devocionais lidos, metas atingidas |
| `Warning` | `#B98532` | Progresso parcial, pendências de replanejamento |
| `Error` | `#BC4545` | Atrasos críticos, ações destrutivas, validações com erro |

## 3. Temas Suportados

1. **Claro (`light`)**: Fundo Ivory `#F8F6F0`, superfícies Pure White `#FFFFFF`, tinta `#172635`.
2. **Escuro (`dark`)**: Fundo `#101820`, superfícies `#192630`, texto `#F1F5F9`, primária adaptada `#8AB6D6` para contraste AA.
3. **Sistema (`system`)**: Segue automaticamente `prefers-color-scheme` (Web) e `isSystemInDarkTheme()` (Android).
4. **Leitura Sépia (`sepia`)**: Fundo `#F4ECD8`, papel `#FAF4E6`, tinta `#3B2F23` — otimizado para leituras prolongadas de aulas, devocionais e comentários.

## 4. Hierarquia Tipográfica (15 Níveis)

Definida de forma paralela em `src/design-system/tokens.ts` + `src/styles.css` e `android/core/designsystem/.../Type.kt`:
- **Display:** `Display Large` (40px), `Display Medium` (32px), `Display Small` (28px)
- **Headline:** `Headline Large` (26px), `Headline Medium` (23px), `Headline Small` (20px)
- **Title:** `Title Large` (18px), `Title Medium` (16px), `Title Small` (14px)
- **Body:** `Body Large` (16px), `Body Medium` (14px), `Body Small` (12px)
- **Label:** `Label Large` (14px), `Label Medium` (12px), `Label Small` (11px)

## 5. Paridade Web e Android Nativo (Design System 3.0 + 4.0)

- **Web (`src/design-system/`)**: `tokens.ts`, `icons.tsx`, `charts.tsx` (`TheologyCharts` com Recharts + SVG responsivo), `componentsV4.tsx`, `components.tsx` (38 componentes DS 3.0 + 20 componentes DS 4.0 = 58 componentes), `ComponentGallery.tsx` (`?gallery=1`, somente `import.meta.env.DEV`).
- **Android (`android/core/designsystem/` e `android/core/ui/`)**: `Color.kt`, `Theme.kt`, `Type.kt`, `Tokens.kt`, `TheologyComponents.kt` (38 DS 3.0), `TheologyComponentsV4.kt` + `TheologyCharts.kt` (20 DS 4.0 com Jetpack Compose Canvas puro) e `TheologyPreviews.kt`.
- **Paleta DS 4.0 (Analytics & Visualização):** Slate Navy `#142438`, Academic Blue `#5275C8`, Premium Gold `#C5A572`, Soft Canvas `#F3F5F9`, Dark Canvas `#0D1521`, Dark Card `#172230`, Teal `#238C77`, Purple `#9272CB`, Gold `#C5913D`, Amber `#DC8C38`, Coral `#C94D55`.
- **Zero WebView no Android:** todas as telas e gráficos nativos utilizam exclusivamente Jetpack Compose + Canvas.

