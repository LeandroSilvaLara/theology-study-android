# Auditoria de integridade do conteúdo

Fonte: `Plano_Teologico_2027_Interativo_Atualizado.xlsx`.

O conteúdo do aplicativo foi extraído das seguintes abas e comparado célula a célula com a planilha-fonte: `Aulas 2027`, `Devocional 2027`, `Matérias e livros`, `Entregas`, `Índices dos livros`, `Grade semanal`, `Livros a adquirir`, `Modelos` e `Método e fontes`. A comparação não identificou diferenças nos valores exportados.

| Conteúdo | Registros importados |
|---|---:|
| Encontros totais | 261 |
| Aulas regulares | 241 |
| Revisões | 20 |
| Devocionais | 365 |
| Bibliografia curricular | 109 |
| Unidades de índices | 225 |
| Entregas e avaliações | 38 |

O validador `npm run validate:data` confirma datas, quantidade dos registros e exclusão das abas pessoais de inventário.

As abas `Biblioteca Kindle` e `Livros físicos` não integram o conjunto público. Não foram usadas para substituir ou apagar livros da bibliografia curricular.
