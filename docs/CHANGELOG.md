# Changelog — Plano Teológico 2027

## [4.0.0] — Premium Learning Experience 4.0 & Advanced Analytics

### Design System 4.0 & `TheologyCharts` (Web + Android Nativo)
- Nova paleta analítica e editorial sincronizada entre Web (`tokens.ts` / `styles.css`) e Android (`Color.kt` / `Theme.kt`): Slate Navy (`#142438`), Academic Blue (`#5275C8`), Premium Gold (`#C5A572`), Soft Canvas (`#F3F5F9`), Dark (`#0D1521` / `#172230`), Teal (`#238C77`), Purple (`#9272CB`), Gold (`#C5913D`), Amber (`#DC8C38`) e Coral (`#C94D55`).
- Adicionados **20 novos componentes DS 4.0** (totalizando 58 componentes `Theology*`), incluindo a biblioteca `TheologyCharts` (Recharts + SVG responsivo na Web; Jetpack Compose Canvas puro em `TheologyCharts.kt` no Android, zero WebView).
- Iconografia padronizada com medalhões semânticos (`src/design-system/icons.tsx`), eliminando emojis na interface.

### Redesign Completo da Experiência de Aprendizagem
- **Dashboard Bento Grid 12 colunas (`DashboardPage.tsx`)**: remoção definitiva de banners gigantes, substituídos por `TheologyDashboardHeader` compacto, `TheologyMultiRingChart`, 14 KPIs reais clicáveis, curva Planejado vs. Realizado, barras por disciplina, atividade por período, heatmap anual de 365 dias e barra inferior mobile fixa.
- **Módulos dedicados:** *Minha evolução* (`AnalyticsPage.tsx` com os 8 gráficos analíticos e exportações), *Disciplinas* (`DisciplinesPage.tsx` com drill-down das 7 disciplinas oficiais), *Biblioteca* ("Minha estante de estudos" com capas editoriais tipográficas e progresso de leitura persistido), *Calendário* (Mensal/Semanal/Timeline com reagendamento pessoal preservando datas oficiais), *Devocionais* (destaque editorial, matriz mensal, modo leitura Sépia e diário estritamente privado) e *Conquistas* (`AchievementsPage` com emblemas vetoriais SVG).
- **Android Nativo:** `HomeScreen.kt` e `ProgressReportScreen.kt` evoluídos com `TheologyDashboardHeader`, `TheologyMultiRingChart`, `TheologyMetricCard`, `TheologyWeeklyGoal`, `TheologyBarChart` e `TheologyAchievementCard`.

---

## [3.0.0] — Design System 3.0 & Experiência Web + Android Nativo

### Design System 3.0 (Web + Android)
- Unificada a identidade visual editorial nas duas plataformas: Midnight Navy (`#0F2034`), Deep Ocean (`#234B63`), Premium Gold (`#C5A572`), Ivory (`#F8F6F0`), Pure White (`#FFFFFF`), Dark (`#101820` / `#192630`) e Sepia Reading (`#F4ECD8` / `#FAF4E6`).
- Consolidada a arquitetura de **16 categorias de Design Tokens** e a escala oficial de espaçamento (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`).
- Completada a escala tipográfica de **15 níveis** (`Display Large` até `Label Small`) com `Source Serif 4`, `Plus Jakarta Sans` e `JetBrains Mono` na Web e `EditorialSerif` / `CleanSans` / `MonoTabular` no Android.
- Implementados todos os **38 componentes `Theology*`** na Web (`src/design-system/components.tsx`) e no Android (`android/core/ui/.../TheologyComponents.kt`), incluindo `ComponentGallery` somente em desenvolvimento (`import.meta.env.DEV`) e `TheologyPreviews` (Light, Dark e Sepia).

### Plataforma Web (Redesign Completo)
- Novo shell com `TheologySidebar` recolhível em 4 grupos (*Minha jornada*, *Aprendizagem*, *Espaço pessoal*, *Configurações*), `TheologyTopAppBar` com breadcrumbs, busca global `Ctrl+K`, seletor de tema (`Claro`, `Escuro`, `Sistema`, `Sépia`) e indicador discreto de sincronização.
- Dashboard editorial compacto com dados 100% reais (sem métricas artificiais), anel de progresso anual, meta semanal, aula e devocional do dia, progresso por disciplina, gráfico mensal, próximas entregas e grade semanal.
- Modo Leitura imersivo (Claro/Sépia/Escuro, escala de fonte, altura de linha, barra de progresso, destaques, marcadores e notas vinculadas).
- Persistência offline Dexie v2 não destrutiva e módulos completos de Flashcards SM-2, Simulados oficiais, Pomodoro, Caderno Teológico, Diário Espiritual (privado por padrão), Favoritos/Destaques, Backup JSON validado, Exportação CSV/Markdown e Sincronização Supabase opcional.

### Android Nativo (Jetpack Compose / 17 Módulos)
- Corrigidas 4 incompatibilidades reais de assinatura entre `HomeScreen.kt` e `TheologyComponents.kt` (`TheologyCard.highlighted`, `TheologyStatCard.supportingText`, sobrecargas leves de `TheologyLessonCard` e `TheologyDevotionalCard`).
- Atualizado `MainActivity.kt` para usar `TheologyNavigationBar`, `TheologyNavigationRail`, `TheologySkeleton`, `TheologyErrorState` e transições sutis `fadeIn`/`fadeOut` (`PlanoMotion`).
- Habilitado Predictive Back (`android:enableOnBackInvokedCallback="true"`) no `AndroidManifest.xml`.
- Removido bloqueio indevido de `android/` no `.gitignore` raiz, mantendo artefatos de build e segredos estritamente ignorados.

### Documentação
- Adicionados/atualizados `docs/DESIGN_SYSTEM.md`, `docs/DESIGN_TOKENS.md`, `docs/COMPONENT_CATALOG.md`, `docs/UX_GUIDELINES.md`, `docs/ACCESSIBILITY.md`, `docs/VISUAL_AUDIT.md`, `docs/CHANGELOG.md` e `docs/RELEASE_READINESS.md`.

### Integridade Curricular Preservada
- Zero alteração em `planData.json`: 261 encontros (241 aulas + 20 revisões), 365 devocionais, 109 obras, 225 unidades de índices, 38 entregas e exclusão permanente das abas pessoais.
