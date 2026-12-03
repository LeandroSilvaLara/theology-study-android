# Diretrizes de UX e Arquitetura de Informação — Plano Teológico 2027

## 1. Arquitetura de Navegação

### Web (Desktop, Tablet e Mobile)
Navegação agrupada em **4 domínios claros** na `TheologySidebar` recolhível (gaveta acessível em mobile):
1. **Minha jornada:** Dashboard, Calendário 2027, Aulas, Devocional.
2. **Aprendizagem:** Biblioteca, Índices, Entregas, Flashcards (SM-2), Simulados, Modo Estudo (Pomodoro).
3. **Espaço pessoal:** Caderno Teológico, Diário Espiritual, Favoritos e Destaques, Progresso e Analytics.
4. **Configurações:** Preferências, Método e Fontes, Backup e Exportação, Sincronização em Nuvem.

**Atalhos e orientação global:**
- **Breadcrumbs** na `TheologyTopAppBar` indicando grupo e página atual.
- **Busca Global (`Ctrl+K` / `Cmd+K`)** pesquisando instantaneamente nas 261 aulas, 365 devocionais, 109 obras, 38 entregas e anotações pessoais.
- **Indicador discreto de sincronização** sem banners alarmistas ou telemetria técnica.

### Android Nativo (Compact, Medium e Expanded)
- **Compact (`< 600dp`):** `TheologyNavigationBar` com 5 destinos principais (*Início, Estudos, Devocional, Biblioteca, Perfil*).
- **Medium (`600–840dp`):** `TheologyNavigationRail` lateral adaptativa.
- **Expanded (`>= 840dp`):** `TheologyNavigationRail` / `TheologySidebar` + `AdaptiveMasterDetailPane` (lista e detalhe lado a lado em Aulas).
- **Edge-to-Edge e Predictive Back:** `enableEdgeToEdge()`, `WindowInsets.safeDrawing` e `android:enableOnBackInvokedCallback="true"`.

## 2. Dashboard Compacto e Focado em Ação

- **Cabeçalho enxuto:** saudação personalizada, data real e progresso anual em anel (`TheologyCircularProgress`) sem banner gigante que empurre o conteúdo para baixo.
- **Zero métricas fictícias:** estudantes novos visualizam `0/261` aulas, `0/365` devocionais e `0,0 h` reais.
- **Ação imediata acima da dobra:** card "Continuar estudando", aula programada do dia, devocional do dia e atalhos para ferramentas de estudo.

## 3. Modo Leitura Imersivo

Inspirado em Kindle e Apple Books, preservando o texto oficial na íntegra:
- Largura confortável (`max-width: 680px` / `680dp`).
- Alternância imediata entre **Claro**, **Sépia** e **Escuro**.
- Ajuste fino de tamanho de fonte (`85%–135%`) e espaçamento entre linhas (`1.4–2.0`).
- Barra de progresso de leitura no topo, destaques coloridos, favoritos e vínculo direto com o Caderno Teológico.

## 4. Privacidade por Padrão

- O aplicativo funciona **100% offline** (Dexie/IndexedDB na Web; Room SQLite + DataStore no Android).
- **Diário Espiritual** e anotações marcadas como privadas **nunca** são sincronizadas sem opt-in explícito do estudante.
- Backup completo em JSON validado (com pré-verificação de esquema antes de restaurar), além de exportação em CSV e Markdown.
