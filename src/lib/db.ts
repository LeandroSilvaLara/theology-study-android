import Dexie, { type Table } from 'dexie';
import type { ThemeMode } from '../design-system/tokens';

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

class StudyDatabase extends Dexie {
  records!: Table<ProgressRecord, string>;
  meta!: Table<{ key: string; value: string }, string>;
  notes!: Table<TheologicalNote, string>;
  journal!: Table<DevotionalJournalEntry, string>;
  studySessions!: Table<StudySessionRecord, string>;
  flashcards!: Table<FlashcardRecord, string>;
  quizAttempts!: Table<QuizAttemptRecord, string>;
  favorites!: Table<FavoriteItem, string>;
  highlights!: Table<TextHighlight, string>;
  preferences!: Table<UserWebPreferences, string>;

  // Version 3: Multi-year plans, dynamic subjects, dynamic library, M:N links, custom lessons/assignments, sync outbox
  academicPlans!: Table<AcademicPlanRecord, string>;
  subjects!: Table<SubjectRecord, string>;
  customBooks!: Table<BookRecord, string>;
  subjectBooks!: Table<SubjectBookCrossRef, string>;
  customLessons!: Table<CustomLessonRecord, string>;
  customAssignments!: Table<CustomAssignmentRecord, string>;
  syncOutbox!: Table<SyncOutboxItem, string>;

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
        // Non-destructive upgrade: tag legacy v1/v2 personal records with the initial 2027 plan ID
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
    updatedAt: nowIso,
    syncedAt: null,
  });
}

export async function getPendingOutboxCount(scope: string): Promise<number> {
  const all = await db.syncOutbox.where('scope').equals(scope).toArray();
  return all.filter(item => !item.syncedAt).length;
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
