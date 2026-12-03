# Auditoria Técnica Profunda — Plano Teológico 2027 (Android Nativo)

## 1. Escopo e Metodologia
Esta auditoria técnica avaliou integralmente o projeto nativo Android em `/android/` (17 módulos Gradle, Kotlin 2.0.21, Jetpack Compose, Material Design 3, Room, DataStore, Hilt, Navigation Compose, WorkManager e Jetpack Glance) bem como o backend opcional em `/supabase/`, preservando integralmente os dados oficiais de `planData.json` (261 encontros: 241 aulas + 20 revisões, 365 devocionais, 109 referências bibliográficas, 225 unidades de índices, 38 entregas e ausência de abas pessoais).

> **Transparência de ambiente:** O contêiner Linux atual não dispõe de JDK (`java`/`javac`), Gradle ou Android SDK (`adb`/`sdkmanager`). Todas as verificações estáticas, estruturais, de integridade de dados e de segurança foram executadas; a compilação Gradle (`./gradlew :app:assembleDebug`, `testDebugUnitTest`, `lintDebug`, `connectedDebugAndroidTest`) permanece pendente em estação com JDK 17 e Android SDK 35.

---

## 2. Achados Classificados por Severidade

### Critical (Críticos)
| ID | Achado Original | Risco | Correção Aplicada |
|---|---|---|---|
| **CRIT-01** | `SupabaseCloudSyncGateway` era apenas um stub sem transporte HTTP real, sem persistência segura de sessão e sem controle de consentimento para notas/diário privado. | Perda de confiança na sincronização, exposição potencial de conteúdo privado ou erro de sincronização sem retry. | Implementado transporte real via OkHttp HTTPS contra Supabase Auth (`/auth/v1/*`) e PostgREST (`/rest/v1/user_progress`), armazenamento de tokens criptografados com AES-256-GCM via Android Keystore (`EncryptedSessionStore.kt`), Outbox com backoff exponencial até 30 min, tombstones de exclusão (`deleted_at`), resolução determinística de conflitos (`TimestampConflictResolver`) e opt-in explícito (`allowPrivateNotesSync`, `allowDevotionalJournalSync` = `false` por padrão). |
| **CRIT-02** | `PlanoDatabase` estava na v1 com `exportSchema = false`, sem esquema versionado (`room.schemaLocation`) e sem testes de migração não-destrutiva. | Risco de corrupção ou perda de dados pessoais ao evoluir o banco de dados em produção. | Elevado para `version = 2` com `exportSchema = true`, configurado `ksp { arg("room.schemaLocation", "$projectDir/schemas") }`, criada migração explícita e não-destrutiva `PlanoMigrations.MIGRATION_1_2` registrada em `DatabaseModule` (sem `fallbackToDestructiveMigration`) e adicionado teste instrumentado `PlanoDatabaseMigrationTest.kt`. |
| **CRIT-03** | `supabase/functions/delete-account/index.ts` retornava `Access-Control-Allow-Origin: '*'` em rota autenticada destrutiva. | Exposição CORS permissiva para exclusão de contas remotas. | Substituído wildcard `'*'` por allowlist dinâmica via variável de ambiente `ALLOWED_ORIGINS` com resposta segura para `OPTIONS` e validação de origem. |

### High (Altos)
| ID | Achado Original | Risco | Correção Aplicada |
|---|---|---|---|
| **HIGH-01** | Ausência de scripts `gradlew` / `gradlew.bat` e dependência de geração do `gradle-wrapper.jar` não documentada. | Impossibilidade de executar build reprodutível direto via CLI/CI. | Criados `/android/gradlew` (executável) e `/android/gradlew.bat` apontando para Gradle 8.10.2 com diagnóstico claro caso `gradle-wrapper.jar` precise ser baixado/gerado no ambiente local com Gradle/Android Studio (`docs/ANDROID_BUILD_GUIDE.md`). |
| **HIGH-02** | Restauração de backup JSON executava escrita sem validação pré-voo completa de esquema, notas (0–10), datas ISO e integridade antes da transação. | Backup corrompido ou adulterado poderia deixar estado parcial ou inconsistente no banco. | Criado `BackupPreflightValidator` em `:core:common`, executado integralmente antes de abrir `database.withTransaction` em `PlanoRepository.restoreBackupJson`, garantindo atomicidade e zero perda de dados em caso de falha. |
| **HIGH-03** | `AndroidManifest.xml` não restringia tráfego em texto claro (`usesCleartextTraffic`), não declarava regras explícitas de backup excluindo sessão criptografada e não incluía permissão `INTERNET`/`ACCESS_NETWORK_STATE` para sync opcional. | Risco de tráfego HTTP inseguro e vazamento de chaves de sessão em backup na nuvem do Android. | Configurado `android:usesCleartextTraffic="false"`, adicionados `res/xml/backup_rules.xml` e `res/xml/data_extraction_rules.xml` excluindo `plano_secure_session.xml`, e declaradas permissões mínimas necessárias. |
| **HIGH-04** | Ausência de `coreLibraryDesugaring` em `:core:ui` e configuração de estabilidade Compose para `java.time.LocalDate`. | Crash em runtime em dispositivos API 24–25 e recomposições desnecessárias em listas longas (261 aulas / 365 devocionais). | Adicionado `coreLibraryDesugaring` em `:core:ui/build.gradle.kts`, criado `/android/compose-stability.conf` com `java.time.*` e conectado globalmente via `subprojects` em `/android/build.gradle.kts`. |
| **HIGH-05** | `HomeViewModel` e `SettingsScreen` tiveram assinaturas alteradas na evolução EdTech, criando risco de incompatibilidade em `HomeViewModelTest`, `SettingsScreen` (`onAction` vs `onActionClick`) e `PlanoStudyGlanceWidget` (`LessonStatus.CONCLUIDA`). | Falha de compilação Kotlin em módulos de feature e testes unitários. | Corrigidos todos os pontos: `onActionClick` em `SettingsScreen.kt`, `LessonStatus.CONCLUIDA` em `PlanoStudyGlanceWidget.kt`, construtor interno de teste em `HomeViewModel.kt` e atualização de `PlanoNavigationUiTest.kt`. |

### Medium (Médios)
| ID | Achado Original | Risco | Correção Aplicada |
|---|---|---|---|
| **MED-01** | Tela Home exibia hero extenso antes das ações diárias e faltavam recursos EdTech nativos (Pomodoro com `SavedStateHandle`, Flashcards SM-2, Simulados, Planejador Adaptativo, Modo Leitura Sépia, Caderno com tags e Analytics com gráfico semanal). | Baixa densidade de valor imediato e ausência de ferramentas ativas de retenção. | Redesenhada a Home orientada a atividade imediata ("Continuar de onde parou"), criado Design System 2.0 com 18 componentes `Theology*` + `@Preview` Light/Dark, layout adaptativo Master-Detail em tablets e implementadas todas as 11 funcionalidades EdTech 100% offline-first. |
| **MED-02** | Exportação restrita apenas a JSON simples, sem suporte a PDF, CSV ou Markdown via SAF. | Limitação na portabilidade de estudos e relatórios acadêmicos. | Implementados `ExportDataFormatter` (CSV/Markdown/linhas PDF) e `PdfReportExporter` nativo (`android.graphics.pdf.PdfDocument` A4 multipágina) integrados via Storage Access Framework em `SettingsScreen.kt`. |
| **MED-03** | Ausência de widget nativo de tela inicial e risco de expor anotações privadas caso implementado sem isolamento. | Falta de atalho diário ou vazamento visual na tela inicial. | Implementado `PlanoStudyGlanceWidget` (Jetpack Glance) consumindo apenas próxima aula, referência bíblica do dia e progresso agregado — jamais carrega notas privadas, diário ou orações. |

### Low (Baixos)
| ID | Achado Original | Risco | Correção Aplicada |
|---|---|---|---|
| **LOW-01** | Schema SQL remoto `user_progress` não possuía colunas `version` e `deleted_at` nem índice composto `(user_id, updated_at DESC)` ou teste automatizado de isolamento RLS. | Sincronização incremental menos eficiente e sem verificação formal de isolamento entre usuários. | Criados `/supabase/migrations/202612020001_sync_v2_tombstones_rls.sql` e `/supabase/tests/rls_isolation_test.sql`. |
| **LOW-02** | Cobertura de testes estruturais não validava DAG acíclico, ausência de WebView, alinhamento de colunas da migração Room nem os 18 componentes `Theology*`. | Regressões silenciosas poderiam entrar sem aviso em ambientes sem JDK. | Expandido `/scripts/verify-android-project.test.ts` com validação de DAG (ordenação topológica), banimento de WebView e `fallbackToDestructiveMigration`, conferência de colunas de `MIGRATION_1_2` e verificação de segurança. |

---

## 3. Verificação dos 17 Módulos e Grafo de Dependências
- **17 módulos confirmados** (`:app`, 7 `:core:*`, 9 `:feature:*`) sem criação de módulos desnecessários.
- **Zero dependências circulares** (validado por busca em profundidade/ordenação topológica).
- **100% Jetpack Compose nativo** (zero ocorrências de `android.webkit.WebView` em todo `/android/`).
- **Compatibilidade minSdk 24**: `isCoreLibraryDesugaringEnabled = true` habilitado em todos os módulos Android que utilizam `java.time`.
- **Integridade do currículo**: `/android/app/src/main/assets/planData.json` é idêntico byte a byte à fonte oficial (`261` encontros, `241` aulas, `20` revisões, `365` devocionais, `109` livros, `225` unidades de índices, `38` entregas).

---

## 4. Auditoria Independente de Aceitação (Correções Adicionais)
Durante a auditoria independente ponta a ponta dos 18 fluxos funcionais e dos testes, foram identificados e corrigidos os seguintes defeitos reais:

| ID | Defeito Encontrado | Correção Aplicada |
|---|---|---|
| **ACC-01** | `PlanoStudyGlanceWidget.kt` referenciava `devotional.bibleReference` (propriedade inexistente no modelo `Devotional`). | Corrigido para `devotional.annualBibleReading` e validado `LessonStatus.CONCLUIDA`. |
| **ACC-02** | `ObserveLearningAnalyticsUseCase` não expunha construtor primário aceitando `Flow<UserPreferences>` conforme injeção e assinatura de uso. | Adicionado construtor primário explícito com `Flow<UserPreferences>`. |
| **ACC-03** | `SettingsScreen.kt` mantinha lambda padrão `UnsupportedOperationException` em `onWritePdfReport` e variável local não utilizada `showDeleteAccountDialog` após extração stateless. | Removido stub `UnsupportedOperationException` (callback agora obrigatório) e removida variável morta em `ProfileSettingsRoute`. |
| **ACC-04** | `EncryptedSessionStore.kt` não exigia explicitamente IV randomizado no Keystore, não validava tamanho exato de 12 bytes do IV, não zerava buffers sensíveis em memória e não recuperava graciosamente de `GeneralSecurityException`. | Adicionados `setRandomizedEncryptionRequired(true)`, validação de IV de 12 bytes, zeragem de arrays de bytes (`fill(0)`), recuperação segura em `GeneralSecurityException` e persistência do último `userId` autenticado (`loadLastAuthenticatedUserId`). |
| **ACC-05** | `CloudSyncGateway.kt` não limpava cursor nem fila Outbox ao trocar de conta no mesmo dispositivo, não verificava `row.userId == expectedUserId` no lado do cliente ao aplicar linhas remotas, não protegia contra `refreshToken` vazio e usava `runCatching` (capturando `CancellationException`). | Implementados `handleAccountSwitchIfNeeded` (limpa cursor e `clearSyncQueue()` na troca de conta), validação `row.userId == expectedUserId` com decodificação segura por linha em `applyRemoteRow`, guarda de `refreshToken` em branco em `ensureFreshSession` e `runSuspendCatching` preservando `CancellationException` em `CloudSyncGateway` e `PlanoRepository`. |
| **ACC-06** | `BackupPreflightValidator` não validava datas ISO de `studySessions` e `devotionalJournal`; testes `EdTechEnginesTest`, `PlanoDatabaseMigrationTest` e `PlanoNavigationUiTest` apresentavam desalinhamentos de assinatura/schema/rótulo (`"Pular"`). | Estendido `BackupPreflightValidator`, corrigidos todos os testes e adicionado teste de troca de conta em `CloudSyncLogicTest.kt`. |
| **ACC-07** | Faltavam composables `*Screen` stateless desacoplados em 10 telas, `@Preview` visual para as 13 telas principais e pipeline CI Android no GitHub Actions. | Extraídos composables `*Screen` stateless (UDF) nas 13 telas principais, adicionados `PreviewSampleData.kt` e `PlanoScreenPreviews.kt` (Light, Dark, Sépia, Fonte Grande 1.3x, Telefone e Tablet 1280dp) e criado `.github/workflows/android-ci.yml`. |

---

## 5. Status Geral e Pendências Externas ao Contêiner (`BLOCKED_BY_ENVIRONMENT`)
O status global de aceitação e prontidão de release permanece **`BLOCKED_BY_ENVIRONMENT`** (veja `docs/REQUIREMENTS_TRACEABILITY.md` e `docs/RELEASE_READINESS.md`):

1. Gerar/baixar `android/gradle/wrapper/gradle-wrapper.jar` via `gradle wrapper --gradle-version 8.10.2` ou sincronização inicial no Android Studio (detalhado em `docs/ANDROID_BUILD_GUIDE.md`).
2. Executar a suíte Gradle completa em ambiente com **JDK 17** e **Android SDK 35** (ou via `.github/workflows/android-ci.yml`): `./gradlew :app:assembleDebug`, `./gradlew testDebugUnitTest`, `./gradlew :app:lintDebug` e `./gradlew :app:connectedDebugAndroidTest`.
3. Aplicar as migrations SQL e executar `supabase/tests/rls_isolation_test.sql` no projeto Supabase caso o usuário opte por ativar sincronização em nuvem.

