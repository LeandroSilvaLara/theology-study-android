import Dexie, { type Table } from 'dexie';

export type EntityType = 'lesson' | 'devotional' | 'assignment';
export type ProgressPayload = {
  status?: string;
  readingStatus?: string;
  completed?: boolean;
  note?: string;
  grade?: number | null;
  observations?: string;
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

class StudyDatabase extends Dexie {
  records!: Table<ProgressRecord, string>;
  meta!: Table<{ key: string; value: string }, string>;
  constructor() {
    super('plano-teologico-2027');
    this.version(1).stores({
      records: '&key, scope, entityType, entityId, updatedAt, syncedAt',
      meta: '&key',
    });
  }
}
export const db = new StudyDatabase();
export const recordKey = (type: EntityType, id: string, scope = 'guest') => `${scope}:${type}:${id}`;

export async function getRecord(type: EntityType, id: string, scope = 'guest'): Promise<ProgressRecord | undefined> {
  return db.records.get(recordKey(type, id, scope));
}
export async function saveRecord(type: EntityType, id: string, payload: ProgressPayload, scope = 'guest'): Promise<void> {
  const key = recordKey(type, id, scope);
  const existing = await db.records.get(key);
  await db.records.put({
    key, scope, entityType: type, entityId: id,
    payload: { ...(existing?.payload ?? {}), ...payload },
    updatedAt: new Date().toISOString(),
    syncedAt: null,
  });
}
export async function allRecords(scope?: string): Promise<ProgressRecord[]> {
  return scope ? db.records.where('scope').equals(scope).toArray() : db.records.toArray();
}

export async function deleteScopeRecords(scope: string): Promise<void> {
  await db.records.where('scope').equals(scope).delete();
}
