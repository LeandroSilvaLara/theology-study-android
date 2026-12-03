# Catálogo Oficial de Componentes — Design System 3.0

Todos os **38 componentes `Theology*`** estão implementados em paridade nas duas plataformas:
- **Web (React + TypeScript):** `src/design-system/components.tsx` (e galeria interativa somente em desenvolvimento em `src/design-system/ComponentGallery.tsx`).
- **Android Nativo (Jetpack Compose + Material 3):** `android/core/ui/src/main/java/br/com/planoteologico2027/core/ui/TheologyComponents.kt` (e previews em `TheologyPreviews.kt`).

| # | Componente | Categoria | Uso Principal |
|---|---|---|---|
| 1 | `TheologyButton` | Ações | Botão primário, secundário, tonal, outlined ou destrutivo |
| 2 | `TheologyIconButton` | Ações | Ação compacta com ícone e alvo tátil mínimo acessível |
| 3 | `TheologyOutlinedButton` | Ações | Ação secundária de baixa ênfase visual |
| 4 | `TheologyTextField` | Entrada | Campo de texto com rótulo, placeholder e validação |
| 5 | `TheologySearchBar` | Entrada | Campo de busca rápida com botão de limpeza |
| 6 | `TheologyCard` | Superfícies | Contêiner editorial padrão (com opção `highlighted`) |
| 7 | `TheologyLessonCard` | Domínio | Cartão de encontro acadêmico com disciplina, data, status e Escritura |
| 8 | `TheologyDevotionalCard` | Domínio | Cartão de leitura bíblica e devocional diário |
| 9 | `TheologyBookCard` | Domínio | Cartão bibliográfico com ordem, autor, editora e uso no plano |
| 10 | `TheologyAssignmentCard` | Domínio | Cartão de entrega/avaliação com status e indicador de atraso |
| 11 | `TheologyStatCard` | Métricas | KPI compacto com rótulo, valor tabular e legenda de apoio |
| 12 | `TheologyProgressCard` | Métricas | Cartão de progresso linear com contexto descritivo |
| 13 | `TheologyTopAppBar` | Navegação | Barra superior com título, subtítulo/breadcrumbs, busca e ações |
| 14 | `TheologyNavigationBar` | Navegação | Navegação inferior compacta para dispositivos móveis |
| 15 | `TheologyNavigationRail` | Navegação | Trilho lateral para tablets em modo médio |
| 16 | `TheologySidebar` | Navegação | Barra lateral agrupada e recolhível para desktop/telas largas |
| 17 | `TheologyBottomSheet` | Overlays | Folha modal inferior para filtros, leitura e ações contextuais |
| 18 | `TheologyDialog` | Overlays | Diálogo modal acessível (confirmações, busca global, detalhes) |
| 19 | `TheologySnackbar` | Feedback | Mensagem transitória com ação opcional |
| 20 | `TheologyTooltip` | Feedback | Dica contextual discreta para controles de ícone |
| 21 | `TheologyBadge` | Indicadores | Rótulo de status tonal (`neutral`, `primary`, `gold`, `success`, `warning`, `error`) |
| 22 | `TheologyChip` | Seleção | Chip auxiliar de ação ou tag de caderno |
| 23 | `TheologyFilterChip` | Seleção | Chip de filtro selecionável com `aria-pressed`/estado selecionado |
| 24 | `TheologyTabs` | Navegação | Abas horizontais roláveis com contador opcional |
| 25 | `TheologyCalendar` | Agenda | Grade mensal de 2027 com marcadores de aula, devocional e entregas |
| 26 | `TheologyTimeline` | Agenda | Linha do tempo cronológica de marcos e avaliações |
| 27 | `TheologyProgressIndicator` | Progresso | Indicador de progresso linear ou circular configurável |
| 28 | `TheologyCircularProgress` | Progresso | Anel de progresso percentual anual/disciplina |
| 29 | `TheologyChart` | Dados | Gráfico de barras editorial mensal para acompanhamento real |
| 30 | `TheologySkeleton` | Estados | Esqueleto animado de carregamento |
| 31 | `TheologyEmptyState` | Estados | Estado vazio educativo com CTA opcional |
| 32 | `TheologyErrorState` | Estados | Estado de erro recuperável com ação de nova tentativa |
| 33 | `TheologyLoadingState` | Estados | Estado de carregamento centralizado com mensagem |
| 34 | `TheologySectionHeader` | Estrutura | Cabeçalho editorial com eyebrow dourado, título e ação |
| 35 | `TheologyDivider` | Estrutura | Divisor hairline sem ruído visual |
| 36 | `TheologyAvatar` | Identidade | Iniciais do estudante em círculo tonal |
| 37 | `TheologyReadingToolbar` | Leitura | Controles de tema (Claro/Sépia/Escuro), fonte e marcador |
| 38 | `TheologyThemeSelector` | Preferências | Seletor de tema (Claro, Escuro, Sistema e Sépia na Web) |

## Design System 4.0 — Visualização de Dados (`TheologyCharts`) e Bento Learning (20 Novos Componentes)

Implementados em paridade na Web (`src/design-system/charts.tsx` e `src/design-system/componentsV4.tsx`) e no Android Nativo (`TheologyCharts.kt` em Compose Canvas puro + `TheologyComponentsV4.kt`, sem WebView):

| # | Componente | Categoria | Uso Principal |
|---|---|---|---|
| 39 | `TheologySparkline` | Charts | Mini curva de tendência baseada exclusivamente em dados reais |
| 40 | `TheologyRadialProgress` | Charts | Anel radial individual com percentual e valor central |
| 41 | `TheologyMultiRingChart` | Charts | Anéis concêntricos (Encontros, Devocionais, Avaliações) |
| 42 | `TheologyBarChart` | Charts | Gráfico de barras agrupadas por período (7d / 30d / Trimestre / Ano) |
| 43 | `TheologyLineChart` | Charts | Evolução de notas reais em avaliações e simulados |
| 44 | `TheologyAreaChart` | Charts | Curva acumulada Planejado vs. Realizado ao longo de 2027 |
| 45 | `TheologyHeatmap` | Charts | Mapa de calor anual de constância (365 dias) |
| 46 | `TheologyEmptyChart` | Charts | Estado vazio honesto para séries sem registros |
| 47 | `TheologyChartTooltip` | Charts | Tooltip editorial acessível com valores reais |
| 48 | `TheologyChartLegend` | Charts | Legenda interativa com cores semânticas |
| 49 | `TheologyPeriodSelector` | Charts | Seletor segmentado de janela temporal |
| 50 | `TheologyMetricCard` | Bento KPI | Cartão clicável de KPI com ícone semântico, valor tabular e sparkline |
| 51 | `TheologyTrendIndicator` | Bento KPI | Indicador sutil de direção (subida, queda ou estável) |
| 52 | `TheologySubjectCard` | Disciplinas | Cartão interativo de disciplina com progresso, obras e entregas |
| 53 | `TheologyBookProgressCard` | Biblioteca | Cartão editorial com capa tipográfica e progresso de leitura persistido |
| 54 | `TheologyActivityTimeline` | Agenda | Linha do tempo compacta de entregas e atividades |
| 55 | `TheologyAchievementCard` | Conquistas | Cartão de conquista com emblema vetorial SVG e progresso real |
| 56 | `TheologyWeeklyGoal` | Metas | Cartão de meta semanal de foco com ação direta para Pomodoro |
| 57 | `TheologyBentoGrid` | Layout | Grade Bento responsiva de 12 colunas (6 tablet / 1 mobile) |
| 58 | `TheologyDashboardHeader` | Navegação | Cabeçalho compacto personalizado sem banner gigante |

> **Regra de Produção:** A `ComponentGallery` da Web (`?gallery=1`) é carregada sob `import.meta.env.DEV` e nunca aparece para usuários finais em produção.

