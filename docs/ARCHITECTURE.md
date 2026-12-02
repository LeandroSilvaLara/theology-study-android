# Arquitetura do Plano Teológico 2027

```mermaid
flowchart TD
    U[Usuário Android / Web] --> UI[React + TypeScript + Vite]
    UI --> CONTENT[Conteúdo curricular estático e somente leitura]
    UI --> LOCAL[Dexie / IndexedDB no aparelho]
    LOCAL --> OUTBOX[Fila local de registros alterados]
    OUTBOX -->|quando houver internet e conta autenticada| AUTH[Supabase Auth]
    AUTH --> API[Supabase Data API]
    API --> DB[(PostgreSQL: user_progress)]
    DB --> RLS[Row Level Security: registros do próprio usuário]
    UI --> CAP[Capacitor 8]
    CAP --> APK[Aplicativo Android / APK]
    UI --> PWA[PWA instalável]
```

## Camadas

### 1. Conteúdo curricular

Importado dos dados publicados da planilha e empacotado no aplicativo. É compartilhado e somente leitura. O conteúdo não depende da conta do usuário nem de internet.

### 2. Dados pessoais locais

Dexie grava os status, notas, respostas e registros de oração em IndexedDB. A aplicação pode ser usada offline. O backup JSON exporta esse conjunto de dados.

### 3. Sincronização

Com Supabase configurado e usuário autenticado, o aplicativo mescla registros por `entity_type + entity_id`, preservando a versão com `updated_at` mais recente. Alterações locais são sincronizadas automaticamente após uma breve janela de debounce e quando a conexão retorna; também existe comando manual.

### 4. Segurança

O Supabase armazena apenas dados pessoais de progresso. As políticas RLS limitam leitura e escrita à identidade autenticada (`auth.uid()`). Nenhuma chave `service_role` deve ser incluída no app.

### 5. Distribuição

- Android: Capacitor gera o projeto nativo e o APK é compilado pelo Gradle/Android Studio.
- Web: Vite PWA permite instalação pelo navegador e cache do shell para uso offline.

## Limitações da primeira versão

- A autenticação e o código de sincronização estão implementados, mas dependem da criação/configuração de um projeto Supabase pelo responsável pelo app.
- O APK não está pré-compilado neste pacote; deve ser gerado em ambiente com Android Studio e SDK.
- Atualizações do conteúdo curricular exigem publicar uma nova versão do app. O progresso do usuário fica separado e não é sobrescrito pela atualização do conteúdo.
