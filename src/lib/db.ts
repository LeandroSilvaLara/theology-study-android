import Dexie, { type Table } from 'dexie';
import type { ThemeMode } from '../design-system/tokens';

export type EntityType = 'lesson' | 'devotional' | 'assignment' | 'book';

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
  entityType: EntityType;
  entityId: string;
  payload: ProgressPayload;
  updatedAt: string;
  syncedAt?: string | null;
};

export type TheologicalNote = {
  id: string;
  scope: string;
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
  themeMode: ThemeMode;
  readingFontScale: number;
  readingLineHeight: number;
  weeklyHoursGoal: number;
  weeklyLessonsGoal: number;
  onboardingCompleted: boolean;
  sidebarCollapsed: boolean;
  allowPrivateNotesSync: boolean;
  allowJournalSync: boolean;
  lastReadType?: 'lesson' | 'devotional';
  lastReadId?: string;
  updatedAt: string;
};

export const DEFAULT_PREFERENCES = (scope = 'guest'): UserWebPreferences => ({
  key: scope,
  displayName: '',
  themeMode: 'light',
  readingFontScale: 1.0,
  readingLineHeight: 1.65,
  weeklyHoursGoal: 7.5,
  weeklyLessonsGoal: 5,
  onboardingCompleted: true,
  sidebarCollapsed: false,
  allowPrivateNotesSync: false,
  allowJournalSync: false,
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
  }
}

export const db = new StudyDatabase();
export const recordKey = (type: EntityType, id: string, scope = 'guest') => `${scope}:${type}:${id}`;
export const favoriteKey = (kind: FavoriteItem['kind'], targetId: string, scope = 'guest') => `${scope}:${kind}:${targetId}`;

export async function getRecord(type: EntityType, id: string, scope = 'guest'): Promise<ProgressRecord | undefined> {
  return db.records.get(recordKey(type, id, scope));
}

export async function saveRecord(type: EntityType, id: string, payload: ProgressPayload, scope = 'guest'): Promise<void> {
  const key = recordKey(type, id, scope);
  const existing = await db.records.get(key);
  await db.records.put({
    key,
    scope,
    entityType: type,
    entityId: id,
    payload: { ...(existing?.payload ?? {}), ...payload },
    updatedAt: new Date().toISOString(),
    syncedAt: null,
  });
}

export async function allRecords(scope?: string): Promise<ProgressRecord[]> {
  return scope ? db.records.where('scope').equals(scope).toArray() : db.records.toArray();
}

export async function deleteScopeRecords(scope: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.records, db.notes, db.journal, db.studySessions, db.flashcards, db.quizAttempts, db.favorites, db.highlights, db.preferences],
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
