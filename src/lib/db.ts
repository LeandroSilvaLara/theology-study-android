import Dexie, { type Table } from 'dexie';
import type { ThemeMode } from '../design-system/tokens';
import { resolveHistoricalOutboxErrorMetadata } from './bookSyncNormalizer';

export type EntityType = 'lesson' | 'devotional' | 'assignment' | 'book';

export type SyncEntityType =
  | 'academic_plan'
  | 'subject'
  | 'book'
  | 'subject_book'
  | 'custom_lesson'
  | 'custom_assignment'
  | 'lesson_progress'
  | 'devotional_progress'
  | 'assignment_progress'
  | 'book_progress'
  | 'study_session'
  | 'flashcard'
  | 'note'
  | 'devotional_journal'
  | 'favorite'
  | 'preferences';

export type ProgressPayload = {
  status?: string;
  readingStatus?: string;
  completed?: boolean;
  note?: string;
  grade?: number | null;
  observations?: string;
  progressPercent?: number;
  rescheduledDate?: string | null;
};

export type ProgressRecord = {
  key: string;
  scope: string;
  academicPlanId?: string;
  entityType: EntityType;
  entityId: string;
  payload: ProgressPayload;
  version?: number;
  deletedAt?: string | null;
  updatedAt: string;
  syncedAt?: string | null;
};

export type AcademicPlanOrigin = 'official_2027' | 'empty' | 'template_official' | 'duplicated';
export type AcademicPlanStatus = 'active' | 'archived';

export type AcademicPlanRecord = {
  id: string;
  scope: string;
  year: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  weeklyHoursGoal: number;
  weeklyLessonsGoal: number;
  origin: AcademicPlanOrigin;
  sourcePlanId?: string | null;
  status: AcademicPlanStatus;
  includeOfficialDevotionals: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
};

export type SubjectIconKey =
  | 'scale'
  | 'book'
  | 'shield'
  | 'landmark'
  | 'languages'
  | 'scroll'
  | 'mic'
  | 'heart'
  | 'compass'
  | 'sparkles';

export type SubjectRecord = {
  id: string;
  scope: string;
  academicPlanId: string;
  name: string;
  description: string;
  knowledgeArea: string;
  plannedHours: number | null;
  learningObjectives: string;
  color: string;
  iconKey: SubjectIconKey;
  sortOrder: number;
  origin: 'official' | 'custom';
  officialDisciplineKey?: string | null;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
};

export type BookReadingStatus = 'Não iniciado' | 'Em andamento' | 'Concluído' | 'Pausado' | 'Lista de desejos';
export type BookFormat = 'Físico' | 'Digital' | 'Kindle';
export type BookLibraryFormat = 'kindle' | 'physical';

export type BookReadingHistoryEntry = {
  date: string;
  pagesRead: number | null;
  chaptersCompleted: number;
  note: string;
};

export type BookRecord = {
  id: string;
  scope: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  publicationYear: number | null;
  isbn: string;
  totalPages: number | null;
  language: string;
  category: string;
  description: string;
  coverUrl: string;
  referenceUrl: string;
  notes: string;
  technicalMetadata?: Record<string, string>;
  format?: BookFormat;
  formats?: BookLibraryFormat[];
  kindleStatus?: 'Adquirido' | 'Emprestado' | '';
  physicalNote?: string;
  chapters: string[];
  readingStatus: BookReadingStatus;
  pagesRead: number | null;
  chaptersCompleted: number;
  startedAt?: string | null;
  completedAt?: string | null;
  readingHistory: BookReadingHistoryEntry[];
  favorite: boolean;
  archived: boolean;
  origin: 'official_override' | 'custom';
  officialBookId?: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
};

export type SubjectBookPriority = 'alta' | 'media' | 'baixa';
export type SubjectBookReadingType = 'obrigatoria' | 'complementar';

export type SubjectBookCrossRef = {
  id: string;
  scope: string;
  academicPlanId: string;
  subjectId: string;
  bookId: string;
  readingOrder: number;
  priority: SubjectBookPriority;
  readingType: SubjectBookReadingType;
  prescribedChapters: string;
  prescribedPages: string;
  dueDate: string;
  academicNotes: string;
  readingGoal: string;
  prescribedCompleted: boolean;
  prescribedProgressPercent: number;
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
};

export type CustomLessonRecord = {
  id: string;
  scope: string;
  academicPlanId: string;
  subjectId: string;
  disciplineName: string;
  title: string;
  date: string;
  timeSlot: string;
  durationMinutes: number;
  lessonType: 'Aula' | 'Revisão' | 'Seminário' | 'Prática';
  description: string;
  objectives: string;
  scriptureRef: string;
  linkedBookIds: string[];
  prescribedReading: string;
  activities: string;
  exercises: string;
  guidingQuestion: string;
  archived: boolean;
  origin: 'official_copy' | 'custom';
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
};

export type CustomAssignmentRecord = {
  id: string;
  scope: string;
  academicPlanId: string;
  subjectId: string;
  disciplineName: string;
  title: string;
  date: string;
  weight: string;
  description: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
};

export type SyncOutboxItem = {
  id: string; // scope:entityType:entityId
  scope: string;
  entityType: SyncEntityType;
  entityId: string;
  academicPlanId?: string | null;
  payload: Record<string, unknown>;
  version: number;
  deletedAt: string | null;
  isPrivateContent: boolean;
  retryCount: number;
  nextRetryAt: string | null;
  lastError: string | null;
  lastErrorCode?: string | null;
  lastErrorStatus?: number | null;
  lastErrorCategory?: string | null;
  lastErrorTable?: string | null;
  lastErrorPermanent?: boolean;
  updatedAt: string;
  syncedAt: string | null;
};

export type TheologicalNote = {
  id: string;
  scope: string;
  academicPlanId?: string;
  title: string;
  content: string;
  discipline: string;
  scriptureRef: string;
  tags: string[];
  linkedEntityId?: string;
  favorite: boolean;
  updatedAt: string;
};

export type DevotionalJournalEntry = {
  id: string;
  scope: string;
  academicPlanId?: string;
  date: string;
  scripture: string;
  reflection: string;
  prayer: string;
  gratitude: string;
  privateOnly: boolean;
  updatedAt: string;
};

export type StudySessionRecord = {
  id: string;
  scope: string;
  academicPlanId?: string;
  date: string;
  durationMinutes: number;
  mode: 'pomodoro' | 'livre' | 'revisao';
  discipline: string;
  lessonId?: string;
  completedAt: string;
};

export type FlashcardRecord = {
  id: string;
  scope: string;
  academicPlanId?: string;
  front: string;
  back: string;
  discipline: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueDate: string; // YYYY-MM-DD
  updatedAt: string;
};

export type QuizAttemptRecord = {
  id: string;
  scope: string;
  academicPlanId?: string;
  discipline: string;
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
  completedAt: string;
};

export type FavoriteItem = {
  key: string; // scope:kind:targetId
  scope: string;
  kind: 'lesson' | 'devotional' | 'book' | 'note';
  targetId: string;
  title: string;
  subtitle: string;
  createdAt: string;
};

export type TextHighlight = {
  id: string;
  scope: string;
  targetType: 'lesson' | 'devotional';
  targetId: string;
  excerpt: string;
  color: 'gold' | 'ocean' | 'green' | 'rose';
  note: string;
  createdAt: string;
};

export type UserWebPreferences = {
  key: string; // scope
  displayName: string;
  activePlanId: string;
  themeMode: ThemeMode;
  readingFontScale: number;
  readingLineHeight: number;
  weeklyHoursGoal: number;
  weeklyLessonsGoal: number;
  onboardingCompleted: boolean;
  authPromptDismissed?: boolean;
  sidebarCollapsed: boolean;
  autoSync: boolean;
  allowPrivateNotesSync: boolean;
  allowJournalSync: boolean;
  lastSyncedAt?: string | null;
  lastSyncError?: string | null;
  lastReadType?: 'lesson' | 'devotional';
  lastReadId?: string;
  updatedAt: string;
};

export const OFFICIAL_PLAN_2027_ID = 'plan-official-2027';

export const DEFAULT_PREFERENCES = (scope = 'guest'): UserWebPreferences => ({
  key: scope,
  displayName: '',
  activePlanId: OFFICIAL_PLAN_2027_ID,
  themeMode: 'light',
  readingFontScale: 1.0,
  readingLineHeight: 1.65,
  weeklyHoursGoal: 7.5,
  weeklyLessonsGoal: 5,
  onboardingCompleted: true,
  sidebarCollapsed: false,
  autoSync: true,
  allowPrivateNotesSync: false,
  allowJournalSync: false,
  lastSyncedAt: null,
  lastSyncError: null,
  updatedAt: new Date().toISOString(),
});

const SCOPED_TABLES_TO_MIGRATE = [
  'notes',
  'journal',
  'studySessions',
  'flashcards',
  'quizAttempts',
  'highlights',
  'academicPlans',
  'subjects',
  'customBooks',
  'subjectBooks',
  'customLessons',
  'customAssignments',
] as const;

class StudyDatabase extends Dexie {
  records!: Table<ProgressRecord, string>;
  meta!: Table<{ key: string; value: string }, string>;
  notes!: Table<TheologicalNote, [string, string]>;
  journal!: Table<DevotionalJournalEntry, [string, string]>;
  studySessions!: Table<StudySessionRecord, [string, string]>;
  flashcards!: Table<FlashcardRecord, [string, string]>;
  quizAttempts!: Table<QuizAttemptRecord, [string, string]>;
  highlights!: Table<TextHighlight, [string, string]>;
  favorites!: Table<FavoriteItem, string>;
  preferences!: Table<UserWebPreferences, string>;

  // Version 3 -> 6: Composite [scope+id] primary keys prevent multi-user collisions on deterministic IDs (e.g. plan-official-2027)
  academicPlans!: Table<AcademicPlanRecord, [string, string]>;
  subjects!: Table<SubjectRecord, [string, string]>;
  customBooks!: Table<BookRecord, [string, string]>;
  subjectBooks!: Table<SubjectBookCrossRef, [string, string]>;
  customLessons!: Table<CustomLessonRecord, [string, string]>;
  customAssignments!: Table<CustomAssignmentRecord, [string, string]>;
  syncOutbox!: Table<SyncOutboxItem, string>;
  _migrationBackup!: Table<{ tableName: string; rows: Array<Record<string, unknown>> }, string>;

  constructor() {
    super('plano-teologico-2027');
    this.version(1).stores({
      records: '&key, scope, entityType, entityId, updatedAt, syncedAt',
      meta: '&key',
    });
    this.version(2).stores({
      records: '&key, scope, entityType, entityId, updatedAt, syncedAt',
      meta: '&key',
      notes: '&id, scope, discipline, favorite, updatedAt',
      journal: '&id, scope, date, updatedAt',
      studySessions: '&id, scope, date, discipline, completedAt',
      flashcards: '&id, scope, discipline, dueDate, updatedAt',
      quizAttempts: '&id, scope, discipline, completedAt',
      favorites: '&key, scope, kind, targetId, createdAt',
      highlights: '&id, scope, targetType, targetId, createdAt',
      preferences: '&key',
    });
    this.version(3)
      .stores({
        records: '&key, scope, academicPlanId, entityType, entityId, updatedAt, syncedAt',
        meta: '&key',
        notes: '&id, scope, academicPlanId, discipline, favorite, updatedAt',
        journal: '&id, scope, academicPlanId, date, updatedAt',
        studySessions: '&id, scope, academicPlanId, date, discipline, completedAt',
        flashcards: '&id, scope, academicPlanId, discipline, dueDate, updatedAt',
        quizAttempts: '&id, scope, academicPlanId, discipline, completedAt',
        favorites: '&key, scope, kind, targetId, createdAt',
        highlights: '&id, scope, targetType, targetId, createdAt',
        preferences: '&key',
        academicPlans: '&id, scope, year, status, updatedAt, deletedAt',
        subjects: '&id, scope, academicPlanId, status, sortOrder, updatedAt, deletedAt',
        customBooks: '&id, scope, origin, officialBookId, readingStatus, archived, updatedAt, deletedAt',
        subjectBooks: '&id, scope, academicPlanId, subjectId, bookId, [scope+subjectId+bookId], updatedAt, deletedAt',
        customLessons: '&id, scope, academicPlanId, subjectId, date, archived, updatedAt, deletedAt',
        customAssignments: '&id, scope, academicPlanId, subjectId, date, archived, updatedAt, deletedAt',
        syncOutbox: '&id, scope, entityType, entityId, syncedAt, nextRetryAt, updatedAt',
      })
      .upgrade(async tx => {
        await tx
          .table('records')
          .toCollection()
          .modify((row: ProgressRecord) => {
            if (!row.academicPlanId) row.academicPlanId = OFFICIAL_PLAN_2027_ID;
            if (!row.version) row.version = 1;
          });
        await tx
          .table('preferences')
          .toCollection()
          .modify((row: UserWebPreferences) => {
            if (!row.activePlanId) row.activePlanId = OFFICIAL_PLAN_2027_ID;
            if (row.autoSync === undefined) row.autoSync = true;
          });
      });

    // Version 4 (Stage 1/3): Non-destructive snapshot of all 12 single-PK tables before composite PK migration
    this.version(4)
      .stores({
        _migrationBackup: '&tableName',
      })
      .upgrade(async tx => {
        const snapshot: Record<string, Array<Record<string, unknown>>> = {};
        for (const tableName of SCOPED_TABLES_TO_MIGRATE) {
          const rows = (await tx.table(tableName).toArray()) as Array<Record<string, unknown>>;
          const normalized = rows.map(row => ({
            ...row,
            scope: typeof row.scope === 'string' && row.scope.trim() ? row.scope : 'guest',
          }));
          snapshot[tableName] = normalized;
          await tx.table('_migrationBackup').put({ tableName, rows: normalized });
        }
        await tx.table('meta').put({
          key: 'pre-v45-composite-pk-snapshot',
          value: JSON.stringify({
            capturedAt: new Date().toISOString(),
            schemaFrom: 3,
            schemaTo: 6,
            counts: Object.fromEntries(Object.entries(snapshot).map(([k, v]) => [k, v.length])),
          }),
        });
      });

    // Version 5 (Stage 2/3): Drop legacy &id object stores so IndexedDB allows keyPath change to [scope+id]
    this.version(5).stores({
      notes: null,
      journal: null,
      studySessions: null,
      flashcards: null,
      quizAttempts: null,
      highlights: null,
      academicPlans: null,
      subjects: null,
      customBooks: null,
      subjectBooks: null,
      customLessons: null,
      customAssignments: null,
    });

    // Version 6 (Stage 3/3): Recreate all 12 stores with composite [scope+id] primary keys and restore every row intact
    this.version(6)
      .stores({
        records: '&key, scope, academicPlanId, entityType, entityId, updatedAt, syncedAt',
        meta: '&key',
        notes: '[scope+id], id, scope, academicPlanId, discipline, favorite, updatedAt',
        journal: '[scope+id], id, scope, academicPlanId, date, updatedAt',
        studySessions: '[scope+id], id, scope, academicPlanId, date, discipline, completedAt',
        flashcards: '[scope+id], id, scope, academicPlanId, discipline, dueDate, updatedAt',
        quizAttempts: '[scope+id], id, scope, academicPlanId, discipline, completedAt',
        favorites: '&key, scope, kind, targetId, createdAt',
        highlights: '[scope+id], id, scope, targetType, targetId, createdAt',
        preferences: '&key',
        academicPlans: '[scope+id], id, scope, year, status, updatedAt, deletedAt',
        subjects: '[scope+id], id, scope, academicPlanId, status, sortOrder, updatedAt, deletedAt',
        customBooks: '[scope+id], id, scope, origin, officialBookId, readingStatus, archived, updatedAt, deletedAt',
        subjectBooks: '[scope+id], id, scope, academicPlanId, subjectId, bookId, [scope+subjectId+bookId], updatedAt, deletedAt',
        customLessons: '[scope+id], id, scope, academicPlanId, subjectId, date, archived, updatedAt, deletedAt',
        customAssignments: '[scope+id], id, scope, academicPlanId, subjectId, date, archived, updatedAt, deletedAt',
        syncOutbox: '&id, scope, entityType, entityId, syncedAt, nextRetryAt, updatedAt',
        _migrationBackup: '&tableName',
      })
      .upgrade(async tx => {
        for (const tableName of SCOPED_TABLES_TO_MIGRATE) {
          const entry = (await tx.table('_migrationBackup').get(tableName)) as
            | { tableName: string; rows: Array<Record<string, unknown>> }
            | undefined;
          if (!entry?.rows?.length) continue;
          const validRows = entry.rows.filter(
            row => typeof row.id === 'string' && row.id.length > 0 && typeof row.scope === 'string' && row.scope.length > 0,
          );
          if (validRows.length > 0) {
            await tx.table(tableName).bulkPut(validRows);
          }
        }
        await tx.table('_migrationBackup').clear();
      });
  }
}

export const db = new StudyDatabase();

export const recordKey = (type: EntityType, id: string, scope = 'guest', academicPlanId = OFFICIAL_PLAN_2027_ID) =>
  academicPlanId === OFFICIAL_PLAN_2027_ID
    ? `${scope}:${type}:${id}`
    : `${scope}:${academicPlanId}:${type}:${id}`;

export const favoriteKey = (kind: FavoriteItem['kind'], targetId: string, scope = 'guest') =>
  `${scope}:${kind}:${targetId}`;

export const outboxKey = (scope: string, entityType: SyncEntityType, entityId: string) =>
  `${scope}:${entityType}:${entityId}`;

export const scopedKey = (scope: string, id: string): [string, string] => [scope, id];

export async function enqueueSyncOutbox(params: {
  scope: string;
  entityType: SyncEntityType;
  entityId: string;
  academicPlanId?: string | null;
  payload: Record<string, unknown>;
  version?: number;
  deletedAt?: string | null;
  isPrivateContent?: boolean;
}): Promise<void>;
export async function enqueueSyncOutbox(
  scope: string,
  entityType: SyncEntityType,
  entityId: string,
  operation: 'upsert' | 'delete',
  academicPlanId?: string | null,
): Promise<void>;
export async function enqueueSyncOutbox(
  paramsOrScope:
    | {
        scope: string;
        entityType: SyncEntityType;
        entityId: string;
        academicPlanId?: string | null;
        payload: Record<string, unknown>;
        version?: number;
        deletedAt?: string | null;
        isPrivateContent?: boolean;
      }
    | string,
  entityTypeArg?: SyncEntityType,
  entityIdArg?: string,
  operationArg?: 'upsert' | 'delete',
  academicPlanIdArg?: string | null,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const params =
    typeof paramsOrScope === 'string'
      ? {
          scope: paramsOrScope,
          entityType: entityTypeArg!,
          entityId: entityIdArg!,
          academicPlanId: academicPlanIdArg ?? null,
          payload: { operation: operationArg ?? 'upsert' },
          deletedAt: operationArg === 'delete' ? nowIso : null,
          isPrivateContent: entityTypeArg === 'note' || entityTypeArg === 'devotional_journal',
        }
      : paramsOrScope;

  const id = outboxKey(params.scope, params.entityType, params.entityId);
  const existing = await db.syncOutbox.get(id);
  const nextVersion = Math.max((existing?.version ?? 0) + 1, params.version ?? 1);
  await db.syncOutbox.put({
    id,
    scope: params.scope,
    entityType: params.entityType,
    entityId: params.entityId,
    academicPlanId: params.academicPlanId ?? null,
    payload: params.payload,
    version: nextVersion,
    deletedAt: params.deletedAt ?? null,
    isPrivateContent: Boolean(params.isPrivateContent),
    retryCount: 0,
    nextRetryAt: null,
    lastError: null,
    lastErrorCode: null,
    lastErrorStatus: null,
    lastErrorCategory: null,
    lastErrorTable: null,
    lastErrorPermanent: false,
    updatedAt: nowIso,
    syncedAt: null,
  });
}

export async function enqueueSyncOutboxBulk(
  entries: Array<{
    scope: string;
    entityType: SyncEntityType;
    entityId: string;
    academicPlanId?: string | null;
    payload: Record<string, unknown>;
    version?: number;
    deletedAt?: string | null;
    isPrivateContent?: boolean;
  }>,
): Promise<void> {
  if (entries.length === 0) return;
  const nowIso = new Date().toISOString();
  const keys = entries.map(entry => outboxKey(entry.scope, entry.entityType, entry.entityId));
  const existingRows = await db.syncOutbox.bulkGet(keys);
  const rowsToPut: SyncOutboxItem[] = entries.map((entry, idx) => {
    const existing = existingRows[idx];
    const nextVersion = Math.max((existing?.version ?? 0) + 1, entry.version ?? 1);
    return {
      id: keys[idx],
      scope: entry.scope,
      entityType: entry.entityType,
      entityId: entry.entityId,
      academicPlanId: entry.academicPlanId ?? null,
      payload: entry.payload,
      version: nextVersion,
      deletedAt: entry.deletedAt ?? null,
      isPrivateContent: Boolean(entry.isPrivateContent),
      retryCount: 0,
      nextRetryAt: null,
      lastError: null,
      lastErrorCode: null,
      lastErrorStatus: null,
      lastErrorCategory: null,
      lastErrorTable: null,
      lastErrorPermanent: false,
      updatedAt: nowIso,
      syncedAt: null,
    };
  });
  await db.syncOutbox.bulkPut(rowsToPut);
}

/**
 * Optimistic Outbox commit guard (Plano Teológico 4.5):
 * Nunca marca como sincronizada uma versão antiga se o usuário tiver editado a mesma entidade
 * enquanto a requisição HTTP estava em andamento.
 */
export async function commitOutboxItemSynced(
  id: string,
  expectedVersion: number,
  expectedUpdatedAt: string,
  syncedAtIso: string,
): Promise<boolean> {
  return db.transaction('rw', db.syncOutbox, async () => {
    const latest = await db.syncOutbox.get(id);
    if (!latest) return false;
    if (latest.version !== expectedVersion || latest.updatedAt !== expectedUpdatedAt) {
      return false;
    }
    await db.syncOutbox.put({
      ...latest,
      syncedAt: syncedAtIso,
      lastError: null,
      lastErrorCode: null,
      lastErrorStatus: null,
      lastErrorCategory: null,
      lastErrorTable: null,
      lastErrorPermanent: false,
      nextRetryAt: null,
    });
    return true;
  });
}

export interface OutboxFailureDetails {
  code?: string | null;
  httpStatus?: number | null;
  category?: string | null;
  table?: string | null;
  isPermanent?: boolean;
}

export async function recordOutboxItemFailure(
  id: string,
  expectedVersion: number,
  expectedUpdatedAt: string,
  errorMessage: string,
  nextRetryAtIso: string | null,
  details?: OutboxFailureDetails,
): Promise<boolean> {
  return db.transaction('rw', db.syncOutbox, async () => {
    const latest = await db.syncOutbox.get(id);
    if (!latest) return false;
    if (latest.version !== expectedVersion || latest.updatedAt !== expectedUpdatedAt) {
      return false;
    }
    const isPermanent = Boolean(details?.isPermanent);
    await db.syncOutbox.put({
      ...latest,
      retryCount: latest.retryCount + 1,
      // Erros permanentes (schema/coluna/constraint/RLS) interrompem loop automático, mantendo item preservado para retry manual
      nextRetryAt: isPermanent ? null : nextRetryAtIso,
      lastError: errorMessage,
      lastErrorCode: details?.code ?? null,
      lastErrorStatus: details?.httpStatus ?? null,
      lastErrorCategory: details?.category ?? null,
      lastErrorTable: details?.table ?? null,
      lastErrorPermanent: isPermanent,
    });
    return true;
  });
}

export interface OutboxErrorGroup {
  key: string;
  table: string;
  entityType: SyncEntityType;
  code: string | null;
  httpStatus: number | null;
  category: string;
  message: string;
  count: number;
  sampleEntityId: string;
  maxRetryCount: number;
  earliestNextRetryAt: string | null;
  isPermanent: boolean;
}

export interface OutboxAuditSummary {
  totalUnsynced: number;
  eligibleNowCount: number;
  awaitingRetryCount: number;
  erroredCount: number;
  permanentErrorCount: number;
  privateLocalOnlyCount: number;
  seedImportedCount: number;
  userPersonalCount: number;
  booksPendingCount: number;
  booksSyncedCount: number;
  booksErroredCount: number;
  earliestNextRetryAt: string | null;
  byEntityType: Partial<Record<SyncEntityType, number>>;
  errorGroups: OutboxErrorGroup[];
  sampleErrors: Array<{
    entityType: SyncEntityType;
    entityId: string;
    lastError: string;
    retryCount: number;
    code?: string | null;
    httpStatus?: number | null;
    category?: string | null;
    table?: string | null;
    isPermanent?: boolean;
  }>;
}

export function resolvePostgresTableForSyncEntity(entityType: SyncEntityType): string {
  switch (entityType) {
    case 'academic_plan':
      return 'academic_plans';
    case 'subject':
      return 'subjects';
    case 'book':
      return 'books';
    case 'subject_book':
      return 'subject_books';
    case 'custom_lesson':
      return 'custom_lessons';
    case 'custom_assignment':
      return 'custom_assignments';
    case 'preferences':
      return 'user_profiles';
    default:
      return 'user_progress';
  }
}

export function isOutboxItemBlockedByPrivacy(
  item: Pick<SyncOutboxItem, 'entityType' | 'isPrivateContent'>,
  privacy?: { allowPrivateNotesSync?: boolean; allowJournalSync?: boolean },
): boolean {
  if (!item.isPrivateContent) return false;
  if (item.entityType === 'note') return !privacy?.allowPrivateNotesSync;
  if (item.entityType === 'devotional_journal') return !privacy?.allowJournalSync;
  return true;
}

export function classifyOutboxItems(
  items: SyncOutboxItem[],
  privacy?: { allowPrivateNotesSync?: boolean; allowJournalSync?: boolean },
  nowMs = Date.now(),
  totalActiveBooksCount?: number,
): OutboxAuditSummary {
  const unsynced = items.filter(item => !item.syncedAt);
  let eligibleNowCount = 0;
  let awaitingRetryCount = 0;
  let erroredCount = 0;
  let permanentErrorCount = 0;
  let privateLocalOnlyCount = 0;
  let seedImportedCount = 0;
  let userPersonalCount = 0;
  let booksPendingCount = 0;
  let booksErroredCount = 0;
  let earliestRetryMs: number | null = null;
  const byEntityType: Partial<Record<SyncEntityType, number>> = {};
  const sampleErrors: OutboxAuditSummary['sampleErrors'] = [];
  const errorGroupMap = new Map<string, OutboxErrorGroup>();

  for (const item of unsynced) {
    byEntityType[item.entityType] = (byEntityType[item.entityType] ?? 0) + 1;

    const isSeed = item.payload?.source === 'library_import_seed';
    if (isSeed) {
      seedImportedCount++;
    } else {
      userPersonalCount++;
    }

    if (isOutboxItemBlockedByPrivacy(item, privacy)) {
      privateLocalOnlyCount++;
      continue;
    }

    if (item.entityType === 'book') {
      booksPendingCount++;
    }

    let effectiveIsPermanent = Boolean(item.lastErrorPermanent);

    if (item.lastError) {
      erroredCount++;
      if (item.entityType === 'book') {
        booksErroredCount++;
      }

      const resolvedErr = resolveHistoricalOutboxErrorMetadata(item);
      effectiveIsPermanent = resolvedErr.isPermanent;
      if (effectiveIsPermanent) {
        permanentErrorCount++;
      }

      const table = item.lastErrorTable || resolvePostgresTableForSyncEntity(item.entityType);
      const code = resolvedErr.code;
      const httpStatus = resolvedErr.httpStatus;
      const category = resolvedErr.category;
      // Agrupa erros históricos e novos de mesma coluna/schema sob o mesmo grupo missing_column + código
      const groupKey =
        category === 'missing_column'
          ? `${table}|${item.entityType}|${code ?? 'PGRST204'}|${category}`
          : `${table}|${item.entityType}|${code ?? ''}|${httpStatus ?? ''}|${category}|${item.lastError}`;
      const existingGroup = errorGroupMap.get(groupKey);
      if (existingGroup) {
        existingGroup.count += 1;
        existingGroup.maxRetryCount = Math.max(existingGroup.maxRetryCount, item.retryCount);
        existingGroup.isPermanent = existingGroup.isPermanent || effectiveIsPermanent;
        if (
          item.nextRetryAt &&
          (!existingGroup.earliestNextRetryAt || item.nextRetryAt < existingGroup.earliestNextRetryAt)
        ) {
          existingGroup.earliestNextRetryAt = item.nextRetryAt;
        }
      } else {
        errorGroupMap.set(groupKey, {
          key: groupKey,
          table,
          entityType: item.entityType,
          code,
          httpStatus,
          category,
          message: item.lastError,
          count: 1,
          sampleEntityId: item.entityId,
          maxRetryCount: item.retryCount,
          earliestNextRetryAt: item.nextRetryAt ?? null,
          isPermanent: effectiveIsPermanent,
        });
      }

      if (sampleErrors.length < 10) {
        sampleErrors.push({
          entityType: item.entityType,
          entityId: item.entityId,
          lastError: item.lastError,
          retryCount: item.retryCount,
          code,
          httpStatus,
          category,
          table,
          isPermanent: effectiveIsPermanent,
        });
      }
    }

    if (effectiveIsPermanent) {
      // Itens com erro permanente aguardam validação/retry manual explícito (não ficam em loop infinito automático)
      awaitingRetryCount++;
      continue;
    }

    const retryMs = item.nextRetryAt ? Date.parse(item.nextRetryAt) : Number.NaN;
    if (Number.isFinite(retryMs) && retryMs > nowMs) {
      awaitingRetryCount++;
      if (earliestRetryMs === null || retryMs < earliestRetryMs) {
        earliestRetryMs = retryMs;
      }
    } else {
      eligibleNowCount++;
    }
  }

  const syncedBookOutboxCount = items.filter(item => item.entityType === 'book' && Boolean(item.syncedAt)).length;
  const booksSyncedCount =
    typeof totalActiveBooksCount === 'number'
      ? Math.max(0, totalActiveBooksCount - booksPendingCount)
      : syncedBookOutboxCount;

  const errorGroups = Array.from(errorGroupMap.values()).sort((a, b) => b.count - a.count);

  return {
    totalUnsynced: unsynced.length,
    eligibleNowCount,
    awaitingRetryCount,
    erroredCount,
    permanentErrorCount,
    privateLocalOnlyCount,
    seedImportedCount,
    userPersonalCount,
    booksPendingCount,
    booksSyncedCount,
    booksErroredCount,
    earliestNextRetryAt: earliestRetryMs !== null ? new Date(earliestRetryMs).toISOString() : null,
    byEntityType,
    errorGroups,
    sampleErrors,
  };
}

export async function inspectOutboxAudit(
  scope: string,
  privacy?: { allowPrivateNotesSync?: boolean; allowJournalSync?: boolean },
): Promise<OutboxAuditSummary> {
  const [items, totalSyncableActiveBooks] = await Promise.all([
    db.syncOutbox.where('scope').equals(scope).toArray(),
    scope === 'guest'
      ? Promise.resolve(0)
      : db.customBooks
          .where('scope')
          .equals(scope)
          .filter(b => !b.deletedAt && b.origin !== 'official_override')
          .count(),
  ]);
  return classifyOutboxItems(items, privacy, Date.now(), totalSyncableActiveBooks);
}

/**
 * Reclassifica em memória (sem alterar id, scope, payload, version ou updatedAt) itens legados da Outbox
 * cujas mensagens de erro indicam `missing_column` (ex.: "Could not find the column in the schema cache")
 * mas que foram persistidos anteriormente sem código `PGRST204` ou com categoria `unknown`.
 */
export function buildReclassifiedLegacyOutboxItems(items: SyncOutboxItem[]): SyncOutboxItem[] {
  const toUpdate: SyncOutboxItem[] = [];
  for (const item of items) {
    if (item.syncedAt || !item.lastError) continue;
    const resolved = resolveHistoricalOutboxErrorMetadata(item);
    if (!resolved.wasReclassifiedFromLegacy) continue;
    toUpdate.push({
      ...item,
      lastErrorCode: resolved.code,
      lastErrorStatus: resolved.httpStatus,
      lastErrorCategory: resolved.category,
      lastErrorTable: item.lastErrorTable || resolvePostgresTableForSyncEntity(item.entityType),
      lastErrorPermanent: resolved.isPermanent,
      nextRetryAt: resolved.isPermanent ? null : item.nextRetryAt,
    });
  }
  return toUpdate;
}

export async function reclassifyLegacyOutboxErrors(scope: string): Promise<number> {
  return db.transaction('rw', db.syncOutbox, async () => {
    const items = await db.syncOutbox.where('scope').equals(scope).toArray();
    const toUpdate = buildReclassifiedLegacyOutboxItems(items);
    if (toUpdate.length > 0) {
      await db.syncOutbox.bulkPut(toUpdate);
    }
    return toUpdate.length;
  });
}

export interface OutboxRecoveryReactivationPlan {
  toUpdate: SyncOutboxItem[];
  recoveredCount: number;
  recoveredBookCount: number;
}

/**
 * Reativa registros existentes da Outbox para reprocessamento controlado SEM recriar, duplicar
 * ou alterar `id`, `scope`, `entityType`, `entityId`, `academicPlanId`, `payload`, `version`,
 * `deletedAt`, `isPrivateContent`, `updatedAt` ou `syncedAt`.
 */
export function buildReactivatedOutboxItems(
  items: SyncOutboxItem[],
  options?: { onlyEntityTypes?: SyncEntityType[]; includePermanent?: boolean },
): OutboxRecoveryReactivationPlan {
  const allowedTypes = options?.onlyEntityTypes ? new Set(options.onlyEntityTypes) : null;
  const includePermanent = options?.includePermanent ?? true;
  const toUpdate: SyncOutboxItem[] = [];
  let recoveredBookCount = 0;

  for (const item of items) {
    if (item.syncedAt) continue;
    if (allowedTypes && !allowedTypes.has(item.entityType)) continue;

    const resolvedErr = item.lastError ? resolveHistoricalOutboxErrorMetadata(item) : null;
    const isPermanent = Boolean(item.lastErrorPermanent) || Boolean(resolvedErr?.isPermanent);
    if (isPermanent && !includePermanent) continue;

    const needsRecovery = Boolean(
      item.nextRetryAt ||
        item.lastErrorPermanent ||
        item.lastError ||
        item.lastErrorCode ||
        item.lastErrorCategory,
    );
    if (!needsRecovery) continue;

    toUpdate.push({
      ...item,
      nextRetryAt: null,
      lastError: null,
      lastErrorCode: null,
      lastErrorStatus: null,
      lastErrorCategory: null,
      lastErrorTable: null,
      lastErrorPermanent: false,
    });
    if (item.entityType === 'book') {
      recoveredBookCount++;
    }
  }

  return {
    toUpdate,
    recoveredCount: toUpdate.length,
    recoveredBookCount,
  };
}

export async function reactivateOutboxForRecovery(
  scope: string,
  options?: { onlyEntityTypes?: SyncEntityType[]; includePermanent?: boolean },
): Promise<{ recoveredCount: number; recoveredBookCount: number }> {
  return db.transaction('rw', db.syncOutbox, async () => {
    const items = await db.syncOutbox.where('scope').equals(scope).toArray();
    const plan = buildReactivatedOutboxItems(items, options);
    if (plan.toUpdate.length > 0) {
      await db.syncOutbox.bulkPut(plan.toUpdate);
    }
    return {
      recoveredCount: plan.recoveredCount,
      recoveredBookCount: plan.recoveredBookCount,
    };
  });
}

export async function resetOutboxRetryBackoff(scope: string): Promise<number> {
  const result = await reactivateOutboxForRecovery(scope, { includePermanent: true });
  return result.recoveredCount;
}

export async function getPendingOutboxCount(
  scope: string,
  privacy?: { allowPrivateNotesSync?: boolean; allowJournalSync?: boolean },
): Promise<number> {
  const audit = await inspectOutboxAudit(scope, privacy);
  return audit.eligibleNowCount + audit.awaitingRetryCount;
}

export async function getSyncCursor(userId: string): Promise<string | null> {
  const row = await db.meta.get(`sync-cursor:${userId}`);
  return row?.value?.trim() ? row.value.trim() : null;
}

export async function setSyncCursor(userId: string, cursorIso: string | null): Promise<void> {
  const key = `sync-cursor:${userId}`;
  if (!cursorIso) {
    await db.meta.delete(key);
    return;
  }
  await db.meta.put({ key, value: cursorIso });
}

export async function getRecord(
  type: EntityType,
  id: string,
  scope = 'guest',
  academicPlanId = OFFICIAL_PLAN_2027_ID,
): Promise<ProgressRecord | undefined> {
  return db.records.get(recordKey(type, id, scope, academicPlanId));
}

export async function saveRecord(
  type: EntityType,
  id: string,
  payload: ProgressPayload,
  scope = 'guest',
  academicPlanId = OFFICIAL_PLAN_2027_ID,
): Promise<void> {
  const key = recordKey(type, id, scope, academicPlanId);
  const existing = await db.records.get(key);
  const mergedPayload = { ...(existing?.payload ?? {}), ...payload };
  const nextVersion = (existing?.version ?? 0) + 1;
  const nowIso = new Date().toISOString();
  await db.records.put({
    key,
    scope,
    academicPlanId,
    entityType: type,
    entityId: id,
    payload: mergedPayload,
    version: nextVersion,
    deletedAt: null,
    updatedAt: nowIso,
    syncedAt: null,
  });

  const syncEntityType: SyncEntityType =
    type === 'lesson'
      ? 'lesson_progress'
      : type === 'devotional'
        ? 'devotional_progress'
        : type === 'assignment'
          ? 'assignment_progress'
          : 'book_progress';

  await enqueueSyncOutbox({
    scope,
    entityType: syncEntityType,
    entityId: academicPlanId === OFFICIAL_PLAN_2027_ID ? id : `${academicPlanId}:${id}`,
    academicPlanId,
    payload: {
      entityType: type,
      entityId: id,
      academicPlanId,
      ...mergedPayload,
    },
    version: nextVersion,
  });
}

export async function allRecords(scope?: string): Promise<ProgressRecord[]> {
  return scope ? db.records.where('scope').equals(scope).toArray() : db.records.toArray();
}

export async function deleteScopeRecords(scope: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.records,
      db.notes,
      db.journal,
      db.studySessions,
      db.flashcards,
      db.quizAttempts,
      db.favorites,
      db.highlights,
      db.preferences,
      db.academicPlans,
      db.subjects,
      db.customBooks,
      db.subjectBooks,
      db.customLessons,
      db.customAssignments,
      db.syncOutbox,
    ],
    async () => {
      await db.records.where('scope').equals(scope).delete();
      await db.notes.where('scope').equals(scope).delete();
      await db.journal.where('scope').equals(scope).delete();
      await db.studySessions.where('scope').equals(scope).delete();
      await db.flashcards.where('scope').equals(scope).delete();
      await db.quizAttempts.where('scope').equals(scope).delete();
      await db.favorites.where('scope').equals(scope).delete();
      await db.highlights.where('scope').equals(scope).delete();
      await db.preferences.delete(scope);
      await db.academicPlans.where('scope').equals(scope).delete();
      await db.subjects.where('scope').equals(scope).delete();
      await db.customBooks.where('scope').equals(scope).delete();
      await db.subjectBooks.where('scope').equals(scope).delete();
      await db.customLessons.where('scope').equals(scope).delete();
      await db.customAssignments.where('scope').equals(scope).delete();
      await db.syncOutbox.where('scope').equals(scope).delete();
    },
  );
  await setSyncCursor(scope, null);
}

export async function loadPreferences(scope = 'guest'): Promise<UserWebPreferences> {
  const stored = await db.preferences.get(scope);
  return stored ? { ...DEFAULT_PREFERENCES(scope), ...stored } : DEFAULT_PREFERENCES(scope);
}

export async function savePreferences(scope: string, patch: Partial<UserWebPreferences>): Promise<UserWebPreferences> {
  const current = await loadPreferences(scope);
  const next: UserWebPreferences = {
    ...current,
    ...patch,
    key: scope,
    updatedAt: new Date().toISOString(),
  };
  await db.preferences.put(next);
  return next;
}

export async function exportFullScopeBackup(scope: string): Promise<Record<string, unknown>> {
  const [
    records,
    preferences,
    academicPlans,
    subjects,
    customBooks,
    subjectBooks,
    customLessons,
    customAssignments,
    notes,
    journal,
    studySessions,
    flashcards,
    quizAttempts,
    favorites,
    highlights,
    syncOutbox,
  ] = await Promise.all([
    db.records.where('scope').equals(scope).toArray(),
    loadPreferences(scope),
    db.academicPlans.where('scope').equals(scope).toArray(),
    db.subjects.where('scope').equals(scope).toArray(),
    db.customBooks.where('scope').equals(scope).toArray(),
    db.subjectBooks.where('scope').equals(scope).toArray(),
    db.customLessons.where('scope').equals(scope).toArray(),
    db.customAssignments.where('scope').equals(scope).toArray(),
    db.notes.where('scope').equals(scope).toArray(),
    db.journal.where('scope').equals(scope).toArray(),
    db.studySessions.where('scope').equals(scope).toArray(),
    db.flashcards.where('scope').equals(scope).toArray(),
    db.quizAttempts.where('scope').equals(scope).toArray(),
    db.favorites.where('scope').equals(scope).toArray(),
    db.highlights.where('scope').equals(scope).toArray(),
    db.syncOutbox.where('scope').equals(scope).toArray(),
  ]);

  return {
    schemaVersion: 4,
    appVersion: '4.5.2',
    exportedAt: new Date().toISOString(),
    scope,
    preferences,
    records,
    academicPlans,
    subjects,
    customBooks,
    subjectBooks,
    customLessons,
    customAssignments,
    notes,
    journal,
    studySessions,
    flashcards,
    quizAttempts,
    favorites,
    highlights,
    syncOutbox,
  };
}
