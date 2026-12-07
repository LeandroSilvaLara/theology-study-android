# Análise de Feedback do Cliente — Plano Teológico (Evolução 4.1 → 4.2)

## 1. Resumo Executivo

Após a entrega da base multi-ano (v4.1), a auditoria de prontidão para produção (v4.2) fechou todas as lacunas restantes para que o estudante utilize sua conta Gmail pessoal no celular Android e no computador sem qualquer configuração técnica manual, com sincronização real bidirecional e geração de APK/AAB 100% nativa.

## 2. Problemas Relatados vs. Soluções Implementadas

| Código | Problema Relatado | Solução Arquitetural Entregue |
|---|---|---|
| **RF01** | O aplicativo pedia apenas nome local ou expunha campos técnicos (URL/chave/Client ID) ao usuário. | Autenticação real via **Google OAuth PKCE** (Web) e **Android Credential Manager (ID Token + nonce SHA-256)** com injeção de credenciais públicas em build-time (`VITE_*` / `BuildConfig`), tela moderna de boas-vindas (**Entrar com Google** / **Continuar sem conta**) e ocultação automática de campos técnicos para o usuário final. |
| **RF02** | Sincronização precisava de paridade total Web ↔ Android sem colisões multiusuário no plano 2027. | Migração PostgreSQL v4 com chaves primárias compostas `(user_id, id)` + `FORCE ROW LEVEL SECURITY`, paridade bidirecional nas 6 tabelas normalizadas + `user_progress` (`CloudSyncGateway.kt` + `supabase.ts`), Outbox com backoff exponencial, tombstones e opt-in de privacidade para notas/diário. |
| **RF03** | Acoplamento exclusivo ao ano 2027. | Módulo completo **Planos acadêmicos** (`PlansPage` Web + `AcademicPlansScreen` Android) com criação em branco, modelo oficial 2027, duplicação seletiva sem copiar progresso/notas e 3 estratégias de redistribuição de datas. |
| **RF04** | Disciplinas eram fixas do currículo oficial. | Módulo **Minhas disciplinas** com CRUD completo, cor/ícone personalizados, reordenação, arquivamento, exclusão segura e atalho rápido na Home. |
| **RF05** | Biblioteca limitada às 109 obras oficiais e sem formato físico/digital/Kindle ou lista de desejos. | **Biblioteca Dinâmica** preservando as 109 obras oficiais + CRUD manual na Web e no Android (`Meus livros`), formato **Físico / Digital / Kindle**, status **Lista de desejos**, validação rigorosa (ISBN/páginas/URLs) e percentual honesto de leitura. |
| **RF06** | Falta de vínculo flexível M:N entre disciplinas e livros. | Tabela associativa `subject_books` (IndexedDB v3, Room v4, PostgreSQL v4) + `TheologyReadingPlanner` com progresso prescrito separado do progresso geral do livro. |
| **RF07** | Planos personalizados sem aulas/avaliações próprias e acesso pouco direto na tela inicial. | Modais `CustomLessonModal` e `CustomAssignmentModal` + barra de atalhos rápidos na Home (**Novo livro**, **Nova disciplina**, **Nova aula**, **Nova avaliação**) na Web e no Android com denominadores 100% dinâmicos. |
| **REL-APK** | Pipeline de release Android ainda referenciava Capacitor em vez do projeto nativo `/android`. | Pipeline `.github/workflows/android-release.yml` e scripts PowerShell reescritos para **100% Gradle nativo** (JDK 17, API 35, APK Debug/Release + AAB assinado + `SHA256SUMS.txt` + `docs/GUIA_DO_USUARIO.md`). |

## 3. Integridade Curricular Preservada

Os arquivos oficiais `src/data/planData.json` e `android/app/src/main/assets/planData.json` permaneceram **100% inalterados**:
- `261` encontros oficiais (`241` aulas + `20` revisões)
- `365` devocionais diários
- `109` obras bibliográficas oficiais
- `225` unidades de índice verificadas
- `38` entregas/avaliações oficiais
