# Análise de Feedback do Cliente — Plano Teológico (Evolução 4.1)

## 1. Resumo Executivo

Após a apresentação da versão anterior (Design System 4.0) ao cliente, foram identificadas sete lacunas estruturais críticas que impediam o uso contínuo da plataforma em múltiplos anos letivos e entre dispositivos pessoais. Esta entrega corrige essas limitações sem recriar o aplicativo do zero e preservando integralmente o Design System 4.0 e o currículo oficial de 2027.

## 2. Problemas Relatados vs. Soluções Implementadas

| Código | Problema Relatado | Solução Arquitetural Entregue |
|---|---|---|
| **RF01** | O aplicativo pedia apenas um nome digitado localmente, sem autenticação real. | Autenticação real via **Google OAuth (PKCE, escopos mínimos `openid email profile`)** na Web via Supabase Auth e **Android Credential Manager (Google ID Token + nonce SHA-256)** no Android nativo. Separação entre identidade Google e nome de exibição personalizável. Fluxo de migração segura de dados locais (visitante -> conta autenticada). Zero login simulado. |
| **RF02** | O ícone de nuvem no cabeçalho era estático/inativo e não explicava o estado real da sincronização. | Componente interativo `TheologySyncStatus` com 8 estados reais (`unconfigured`, `local`, `connected`, `offline`, `pending`, `syncing`, `synced`, `error`) abrindo `TheologySyncDialog` com conta conectada, contador do Outbox, sincronização manual, auto-sync, opt-in explícito de privacidade (notas/diário) e desconexão. |
| **RF03** | O aplicativo estava acoplado exclusivamente ao ano 2027, impedindo criar planos para 2028+. | Módulo completo **Planos acadêmicos** (`PlansPage` Web + `AcademicPlansScreen` Android) com criação em branco, modelo oficial 2027, duplicação seletiva (sem jamais copiar progresso/notas/sessões e com 3 estratégias explícitas de redistribuição de datas), ativação, arquivamento e exclusão de planos personalizados. Seletor permanente no cabeçalho (`TheologyAcademicPlanSelector`). |
| **RF04** | Disciplinas eram fixas do currículo oficial, sem CRUD ou personalização. | Módulo **Minhas disciplinas** com criação, edição, cor/ícone personalizados, reordenação, arquivamento, exclusão segura (com aviso de vínculos e alternativa de arquivamento) e tela de detalhes com livros vinculados, aulas, planos de leitura, horas e avaliações. |
| **RF05** | Biblioteca limitada às 109 obras oficiais, sem cadastro manual de livros pessoais. | **Biblioteca Dinâmica** preservando as 109 obras oficiais intactas + cadastro manual completo (`TheologyBookForm`), validação rigorosa (ISBN 10/13, páginas, URLs `https://`/`http://`), detecção de duplicidade com permissão para outra edição, 7 abas de filtro e cálculo **honesto** de percentual de leitura (jamais inventa páginas ou %). |
| **RF06** | Não havia vínculo flexível M:N entre disciplinas e livros. | Tabela associativa `subject_books` (IndexedDB v3, Room v3, PostgreSQL v3) permitindo associar o mesmo livro a múltiplas disciplinas sem duplicar a obra, além de `TheologyReadingPlanner` com capítulos/páginas prescritas, prazo, prioridade, tipo (obrigatória/complementar) e progresso prescrito separado do progresso geral do livro. |
| **RF07** | Planos personalizados ficavam sem aulas/avaliações próprias no Calendário e Analytics. | Modais `CustomLessonModal` e `CustomAssignmentModal` integrados em Disciplinas, Aulas e Entregas, atualizando dinamicamente Dashboard, Calendário, Analytics e Gráficos com denominadores 100% dinâmicos (zero `261/365/109/38` fixos em planos personalizados). |

## 3. Integridade Curricular Preservada

Os arquivos oficiais `src/data/planData.json` e `android/app/src/main/assets/planData.json` permaneceram **100% inalterados**:
- `261` encontros oficiais (`241` aulas + `20` revisões)
- `365` devocionais diários
- `109` obras bibliográficas oficiais
- `225` unidades de índice verificadas
- `38` entregas/avaliações oficiais
