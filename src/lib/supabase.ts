import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { allRecords, db, recordKey, type EntityType, type ProgressPayload, type ProgressRecord } from './db';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const cloudConfigured = Boolean(url && anonKey && url.startsWith('https://'));
export const supabase: SupabaseClient | null = cloudConfigured ? createClient(url!, anonKey!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;

type RemoteProgress = { entity_type: EntityType; entity_id: string; payload: ProgressPayload; updated_at: string };

export async function syncProgress(userId: string): Promise<{ pulled: number; pushed: number }> {
  if (!supabase) throw new Error('Sincronização não configurada. Configure as variáveis do Supabase.');
  const { data, error } = await supabase.from('user_progress').select('entity_type,entity_id,payload,updated_at').eq('user_id', userId);
  if (error) throw error;
  const remoteRows = (data ?? []) as RemoteProgress[];

  const local = await allRecords(userId);
  const remoteMap = new Map<string, RemoteProgress>(remoteRows.map(row => [recordKey(row.entity_type, row.entity_id, userId), row] as const));
  let pulled = 0;
  const toPush: Array<Record<string, unknown>> = [];

  for (const remote of remoteRows) {
    const key = recordKey(remote.entity_type, remote.entity_id, userId);
    const localRow = local.find(r => r.key === key);
    if (!localRow || new Date(remote.updated_at).getTime() > new Date(localRow.updatedAt).getTime()) {
      await db.records.put({
        key,
        scope: userId,
        entityType: remote.entity_type,
        entityId: remote.entity_id,
        payload: remote.payload ?? {},
        updatedAt: remote.updated_at,
        syncedAt: new Date().toISOString(),
      } as ProgressRecord);
      pulled++;
    }
  }
  for (const item of local) {
    const remote = remoteMap.get(item.key);
    if (!remote || new Date(item.updatedAt).getTime() > new Date(remote.updated_at).getTime()) {
      toPush.push({
        user_id: userId,
        entity_type: item.entityType,
        entity_id: item.entityId,
        payload: item.payload,
        updated_at: item.updatedAt,
      });
    }
  }
  if (toPush.length) {
    const { error: pushError } = await supabase.from('user_progress').upsert(toPush, {
      onConflict: 'user_id,entity_type,entity_id',
    });
    if (pushError) throw pushError;
    for (const row of toPush) {
      const key = recordKey(row.entity_type as EntityType, row.entity_id as string, userId);
      const existing = await db.records.get(key);
      if (existing) await db.records.put({ ...existing, syncedAt: new Date().toISOString() });
    }
  }
  return { pulled, pushed: toPush.length };
}
