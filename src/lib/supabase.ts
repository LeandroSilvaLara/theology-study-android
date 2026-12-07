import { createClient, type SupabaseClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  allRecords,
  db,
  enqueueSyncOutbox,
  favoriteKey,
  OFFICIAL_PLAN_2027_ID,
  recordKey,
  type AcademicPlanRecord,
  type BookFormat,
  type BookRecord,
  type CustomAssignmentRecord,
  type CustomLessonRecord,
  type DevotionalJournalEntry,
  type EntityType,
  type FavoriteItem,
  type FlashcardRecord,
  type ProgressPayload,
  type ProgressRecord,
  type StudySessionRecord,
  type SubjectBookCrossRef,
  type SubjectRecord,
  type SyncEntityType,
  type TheologicalNote,
  type UserWebPreferences,
} from './db';
import { computeBackoffMs, resolveSyncConflict } from './planEngine';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cloudConfigured = Boolean(
  url &&
    anonKey &&
    url.startsWith('https://') &&
    !anonKey.toLowerCase().includes('service_role'),
);

export const supabase: SupabaseClient | null = cloudConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

export interface AuthenticatedGoogleUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  provider: string;
}

export type CloudSyncVisualState =
  | 'unconfigured'
  | 'local'
  | 'connected'
  | 'offline'
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'error';

export function mapSupabaseUser(user: SupabaseAuthUser | null | undefined): AuthenticatedGoogleUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawAvatar =
    typeof meta.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta.picture === 'string'
        ? meta.picture
        : null;
  const safeAvatar = rawAvatar && /^https:\/\//i.test(rawAvatar) ? rawAvatar : null;
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (user.email ? user.email.split('@')[0] : 'Conta conectada');
  const provider =
    (user.app_metadata && typeof user.app_metadata.provider === 'string' ? user.app_metadata.provider : null) ||
    'google';

  return {
    id: user.id,
    email: user.email ?? '',
    fullName,
    avatarUrl: safeAvatar,
    provider,
  };
}

/**
 * Traduz erros de callback OAuth na URL (ex.: cancelamento pelo usuário) para mensagem amigável em pt-BR
 * e limpa os parâmetros sensíveis da barra de endereço sem recarregar a página.
 */
export function consumeOAuthRedirectError(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  const errorCode = searchParams.get('error') || hashParams.get('error');
  const errorDesc = searchParams.get('error_description') || hashParams.get('error_description') || '';
  if (!errorCode) return null;

  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('error');
    cleanUrl.searchParams.delete('error_code');
    cleanUrl.searchParams.delete('error_description');
    if (cleanUrl.hash.includes('error=')) {
      cleanUrl.hash = '';
    }
    window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  } catch {
    // Ignore history replace errors in restricted sandboxes
  }

  if (errorCode === 'access_denied' || errorDesc.toLowerCase().includes('cancel')) {
    return 'Login com Google cancelado. Você pode continuar no modo offline ou tentar novamente quando quiser.';
  }
  return errorDesc
    ? `Não foi possível concluir o login com Google: ${errorDesc}`
    : 'Não foi possível concluir a autenticação com Google. Tente novamente.';
}

/**
 * RF01: Inicia fluxo real de autenticação Google via Supabase Auth (PKCE).
 * Solicita exclusivamente escopos básicos de identidade (openid email profile) — jamais Gmail ou Drive.
 */
export async function signInWithGoogle(options?: { switchAccount?: boolean }): Promise<void> {
  if (!supabase) {
    throw new Error(
      'A sincronização em nuvem ainda não está ativada nesta compilação. Você pode continuar usando todos os recursos no modo local offline.',
    );
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      scopes: 'openid email profile',
      queryParams: {
        prompt: options?.switchAccount ? 'select_account' : 'select_account',
      },
    },
  });
  if (error) {
    throw new Error(error.message || 'Falha ao iniciar autenticação com Google.');
  }
}

export async function signOutAccount(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message || 'Erro ao encerrar sessão.');
}

export interface GuestMigrationSummary {
  hasLocalGuestData: boolean;
  localItemsCount: number;
  hasRemoteData: boolean;
  remoteItemsCount: number;
}

export async function inspectGuestMigrationNeed(userId: string): Promise<GuestMigrationSummary> {
  const [
    guestRecs,
    guestPlans,
    guestSubjects,
    guestBooks,
    guestLinks,
    guestLessons,
    guestAssignments,
    guestNotes,
    guestJournal,
    guestSessions,
    guestFlashcards,
    guestFavorites,
  ] = await Promise.all([
    db.records.where('scope').equals('guest').count(),
    db.academicPlans
      .where('scope')
      .equals('guest')
      .filter(p => p.id !== OFFICIAL_PLAN_2027_ID && !p.deletedAt)
      .count(),
    db.subjects
      .where('scope')
      .equals('guest')
      .filter(s => s.origin === 'custom' && !s.deletedAt)
      .count(),
    db.customBooks.where('scope').equals('guest').filter(b => !b.deletedAt).count(),
    db.subjectBooks.where('scope').equals('guest').filter(sb => !sb.deletedAt).count(),
    db.customLessons.where('scope').equals('guest').filter(l => !l.deletedAt).count(),
    db.customAssignments.where('scope').equals('guest').filter(a => !a.deletedAt).count(),
    db.notes.where('scope').equals('guest').count(),
    db.journal.where('scope').equals('guest').count(),
    db.studySessions.where('scope').equals('guest').count(),
    db.flashcards.where('scope').equals('guest').count(),
    db.favorites.where('scope').equals('guest').count(),
  ]);

  const localItemsCount =
    guestRecs +
    guestPlans +
    guestSubjects +
    guestBooks +
    guestLinks +
    guestLessons +
    guestAssignments +
    guestNotes +
    guestJournal +
    guestSessions +
    guestFlashcards +
    guestFavorites;

  let remoteItemsCount = 0;
  if (supabase) {
    const [rProg, rPlans, rBooks] = await Promise.all([
      supabase.from('user_progress').select('entity_id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('academic_plans').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('books').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    ]);
    remoteItemsCount = (rProg.count ?? 0) + (rPlans.count ?? 0) + (rBooks.count ?? 0);
  }

  return {
    hasLocalGuestData: localItemsCount > 0,
    localItemsCount,
    hasRemoteData: remoteItemsCount > 0,
    remoteItemsCount,
  };
}

/**
 * Migra dados locais do modo offline (`scope = 'guest'`) para a conta autenticada sem perda de dados
 * e enfileira todas as entidades na fila Outbox para envio seguro à nuvem.
 */
export async function migrateGuestDataToAccount(
  userId: string,
  strategy: 'merge' | 'keep_remote_only',
): Promise<{ migratedCount: number }> {
  if (strategy === 'keep_remote_only') {
    return { migratedCount: 0 };
  }

  let migratedCount = 0;

  const [
    guestPlans,
    guestSubjects,
    guestBooks,
    guestLinks,
    guestLessons,
    guestAssignments,
    guestRecords,
    guestNotes,
    guestJournal,
    guestSessions,
    guestFlashcards,
    guestQuizzes,
    guestFavorites,
    guestHighlights,
  ] = await Promise.all([
    db.academicPlans.where('scope').equals('guest').toArray(),
    db.subjects.where('scope').equals('guest').toArray(),
    db.customBooks.where('scope').equals('guest').toArray(),
    db.subjectBooks.where('scope').equals('guest').toArray(),
    db.customLessons.where('scope').equals('guest').toArray(),
    db.customAssignments.where('scope').equals('guest').toArray(),
    db.records.where('scope').equals('guest').toArray(),
    db.notes.where('scope').equals('guest').toArray(),
    db.journal.where('scope').equals('guest').toArray(),
    db.studySessions.where('scope').equals('guest').toArray(),
    db.flashcards.where('scope').equals('guest').toArray(),
    db.quizAttempts.where('scope').equals('guest').toArray(),
    db.favorites.where('scope').equals('guest').toArray(),
    db.highlights.where('scope').equals('guest').toArray(),
  ]);

  for (const plan of guestPlans) {
    if (plan.deletedAt) continue;
    const existing = await db.academicPlans.get(plan.id);
    if (!existing || existing.scope !== userId) {
      const cloned: AcademicPlanRecord = { ...plan, scope: userId };
      await db.academicPlans.put(cloned);
      await enqueueSyncOutbox({
        scope: userId,
        entityType: 'academic_plan',
        entityId: cloned.id,
        academicPlanId: cloned.id,
        payload: cloned as unknown as Record<string, unknown>,
        version: cloned.version,
      });
      migratedCount++;
    }
  }

  for (const subj of guestSubjects) {
    if (subj.deletedAt) continue;
    const cloned: SubjectRecord = { ...subj, scope: userId };
    await db.subjects.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'subject',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId,
      payload: cloned as unknown as Record<string, unknown>,
      version: cloned.version,
    });
    migratedCount++;
  }

  for (const book of guestBooks) {
    if (book.deletedAt) continue;
    const cloned: BookRecord = { ...book, scope: userId };
    await db.customBooks.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'book',
      entityId: cloned.id,
      payload: cloned as unknown as Record<string, unknown>,
      version: cloned.version,
    });
    migratedCount++;
  }

  for (const link of guestLinks) {
    if (link.deletedAt) continue;
    const cloned: SubjectBookCrossRef = { ...link, scope: userId };
    await db.subjectBooks.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'subject_book',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId,
      payload: cloned as unknown as Record<string, unknown>,
      version: cloned.version,
    });
    migratedCount++;
  }

  for (const lesson of guestLessons) {
    if (lesson.deletedAt) continue;
    const cloned: CustomLessonRecord = { ...lesson, scope: userId };
    await db.customLessons.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'custom_lesson',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId,
      payload: cloned as unknown as Record<string, unknown>,
      version: cloned.version,
    });
    migratedCount++;
  }

  for (const assignment of guestAssignments) {
    if (assignment.deletedAt) continue;
    const cloned: CustomAssignmentRecord = { ...assignment, scope: userId };
    await db.customAssignments.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'custom_assignment',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId,
      payload: cloned as unknown as Record<string, unknown>,
      version: cloned.version,
    });
    migratedCount++;
  }

  for (const rec of guestRecords) {
    const planId = rec.academicPlanId || OFFICIAL_PLAN_2027_ID;
    const newKey = recordKey(rec.entityType, rec.entityId, userId, planId);
    const existing = await db.records.get(newKey);
    if (!existing || Date.parse(rec.updatedAt) > Date.parse(existing.updatedAt)) {
      const migrated: ProgressRecord = {
        ...rec,
        key: newKey,
        scope: userId,
        academicPlanId: planId,
        version: Math.max(rec.version ?? 1, (existing?.version ?? 0) + 1),
        syncedAt: null,
      };
      await db.records.put(migrated);
      const syncType: SyncEntityType =
        rec.entityType === 'lesson'
          ? 'lesson_progress'
          : rec.entityType === 'devotional'
            ? 'devotional_progress'
            : rec.entityType === 'assignment'
              ? 'assignment_progress'
              : 'book_progress';
      await enqueueSyncOutbox({
        scope: userId,
        entityType: syncType,
        entityId: planId === OFFICIAL_PLAN_2027_ID ? rec.entityId : `${planId}:${rec.entityId}`,
        academicPlanId: planId,
        payload: {
          entityType: rec.entityType,
          entityId: rec.entityId,
          academicPlanId: planId,
          ...rec.payload,
        },
        version: migrated.version,
      });
      migratedCount++;
    }
  }

  for (const note of guestNotes) {
    const cloned: TheologicalNote = { ...note, scope: userId };
    await db.notes.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'note',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
      payload: cloned as unknown as Record<string, unknown>,
      isPrivateContent: true,
    });
    migratedCount++;
  }
  for (const j of guestJournal) {
    const cloned: DevotionalJournalEntry = { ...j, scope: userId };
    await db.journal.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'devotional_journal',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
      payload: cloned as unknown as Record<string, unknown>,
      isPrivateContent: true,
    });
    migratedCount++;
  }
  for (const s of guestSessions) {
    const cloned: StudySessionRecord = { ...s, scope: userId };
    await db.studySessions.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'study_session',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
      payload: cloned as unknown as Record<string, unknown>,
    });
    migratedCount++;
  }
  for (const f of guestFlashcards) {
    const cloned: FlashcardRecord = { ...f, scope: userId };
    await db.flashcards.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'flashcard',
      entityId: cloned.id,
      academicPlanId: cloned.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
      payload: cloned as unknown as Record<string, unknown>,
    });
    migratedCount++;
  }
  for (const q of guestQuizzes) {
    await db.quizAttempts.put({ ...q, scope: userId });
  }
  for (const fav of guestFavorites) {
    const cloned: FavoriteItem = { ...fav, key: favoriteKey(fav.kind, fav.targetId, userId), scope: userId };
    await db.favorites.put(cloned);
    await enqueueSyncOutbox({
      scope: userId,
      entityType: 'favorite',
      entityId: `${fav.kind}:${fav.targetId}`,
      payload: cloned as unknown as Record<string, unknown>,
    });
    migratedCount++;
  }
  for (const hl of guestHighlights) {
    await db.highlights.put({ ...hl, scope: userId });
  }

  return { migratedCount };
}

type RemoteProgress = {
  entity_type: string;
  entity_id: string;
  academic_plan_id?: string | null;
  payload: Record<string, unknown>;
  version?: number;
  deleted_at?: string | null;
  updated_at: string;
};

function sanitizeBookFormat(value: unknown): BookFormat {
  if (value === 'Digital' || value === 'Kindle' || value === 'Físico') return value;
  return 'Físico';
}

/**
 * Resolve o registro completo autoritativo do Dexie antes de enviar ao Supabase,
 * evitando payloads incompletos quando o outbox foi enfileirado apenas com `{ operation }`.
 */
async function hydratePlanForPush(id: string, fallback: Record<string, unknown>): Promise<AcademicPlanRecord | null> {
  const local = await db.academicPlans.get(id);
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.year === 'number') {
    return fallback as unknown as AcademicPlanRecord;
  }
  return null;
}

async function hydrateSubjectForPush(id: string, fallback: Record<string, unknown>): Promise<SubjectRecord | null> {
  const local = await db.subjects.get(id);
  if (local) return local;
  if (typeof fallback.name === 'string' && typeof fallback.academicPlanId === 'string') {
    return fallback as unknown as SubjectRecord;
  }
  return null;
}

async function hydrateBookForPush(id: string, fallback: Record<string, unknown>): Promise<BookRecord | null> {
  const local = await db.customBooks.get(id);
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.author === 'string') {
    return fallback as unknown as BookRecord;
  }
  return null;
}

async function hydrateSubjectBookForPush(
  id: string,
  fallback: Record<string, unknown>,
): Promise<SubjectBookCrossRef | null> {
  const local = await db.subjectBooks.get(id);
  if (local) return local;
  if (typeof fallback.subjectId === 'string' && typeof fallback.bookId === 'string') {
    return fallback as unknown as SubjectBookCrossRef;
  }
  return null;
}

async function hydrateLessonForPush(id: string, fallback: Record<string, unknown>): Promise<CustomLessonRecord | null> {
  const local = await db.customLessons.get(id);
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.academicPlanId === 'string') {
    return fallback as unknown as CustomLessonRecord;
  }
  return null;
}

async function hydrateAssignmentForPush(
  id: string,
  fallback: Record<string, unknown>,
): Promise<CustomAssignmentRecord | null> {
  const local = await db.customAssignments.get(id);
  if (local) return local;
  if (typeof fallback.title === 'string' && typeof fallback.academicPlanId === 'string') {
    return fallback as unknown as CustomAssignmentRecord;
  }
  return null;
}

/**
 * RF02: Sincronização completa bidirecional com Outbox (retry + backoff exponencial + tombstones + RLS).
 * Utiliza chaves compostas `(user_id, id)` nas tabelas normalizadas v3 para garantir isolamento multiusuário total.
 */
export async function syncProgress(
  userId: string,
  privacy?: Pick<UserWebPreferences, 'allowPrivateNotesSync' | 'allowJournalSync'>,
): Promise<{ pulled: number; pushed: number; pendingRemaining: number }> {
  if (!supabase) {
    throw new Error('Sincronização indisponível nesta compilação. Seus estudos continuam salvos localmente.');
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Dispositivo sem conexão com a internet. Suas alterações seguem protegidas localmente.');
  }

  let pushed = 0;
  let pulled = 0;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // 1. Push eligible Outbox mutations across normalized v3 tables + user_progress
  const outboxItems = (await db.syncOutbox.where('scope').equals(userId).toArray()).filter(item => {
    if (item.syncedAt) return false;
    if (item.nextRetryAt && Date.parse(item.nextRetryAt) > nowMs) return false;
    if (item.isPrivateContent) {
      if (item.entityType === 'note' && !privacy?.allowPrivateNotesSync) return false;
      if (item.entityType === 'devotional_journal' && !privacy?.allowJournalSync) return false;
    }
    return true;
  });

  for (const item of outboxItems) {
    try {
      if (item.entityType === 'academic_plan') {
        const p = await hydratePlanForPush(item.entityId, item.payload);
        if (!p) {
          await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
          continue;
        }
        const { error } = await supabase.from('academic_plans').upsert(
          {
            id: p.id,
            user_id: userId,
            year: p.year,
            title: p.title,
            description: p.description ?? '',
            start_date: p.startDate,
            end_date: p.endDate,
            weekly_hours_goal: p.weeklyHoursGoal,
            weekly_lessons_goal: p.weeklyLessonsGoal,
            origin: p.origin,
            source_plan_id: p.sourcePlanId ?? null,
            status: p.status,
            include_official_devotionals: p.includeOfficialDevotionals,
            version: Math.max(item.version, p.version ?? 1),
            deleted_at: item.deletedAt ?? p.deletedAt ?? null,
            updated_at: p.updatedAt || item.updatedAt,
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'subject') {
        const s = await hydrateSubjectForPush(item.entityId, item.payload);
        if (!s) {
          await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
          continue;
        }
        const { error } = await supabase.from('subjects').upsert(
          {
            id: s.id,
            user_id: userId,
            academic_plan_id: s.academicPlanId,
            name: s.name,
            description: s.description ?? '',
            knowledge_area: s.knowledgeArea ?? '',
            planned_hours: s.plannedHours ?? null,
            learning_objectives: s.learningObjectives ?? '',
            color: s.color,
            icon_key: s.iconKey,
            sort_order: s.sortOrder,
            origin: s.origin,
            official_discipline_key: s.officialDisciplineKey ?? null,
            status: s.status,
            version: Math.max(item.version, s.version ?? 1),
            deleted_at: item.deletedAt ?? s.deletedAt ?? null,
            updated_at: s.updatedAt || item.updatedAt,
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'book') {
        const b = await hydrateBookForPush(item.entityId, item.payload);
        if (!b) {
          await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
          continue;
        }
        const { error } = await supabase.from('books').upsert(
          {
            id: b.id,
            user_id: userId,
            title: b.title,
            author: b.author,
            publisher: b.publisher ?? '',
            edition: b.edition ?? '',
            publication_year: b.publicationYear ?? null,
            isbn: b.isbn ?? '',
            total_pages: b.totalPages ?? null,
            language: b.language || 'Português',
            category: b.category ?? '',
            book_format: sanitizeBookFormat(b.format),
            description: b.description ?? '',
            cover_url: b.coverUrl ?? '',
            reference_url: b.referenceUrl ?? '',
            notes: b.notes ?? '',
            chapters: Array.isArray(b.chapters) ? b.chapters : [],
            reading_status: b.readingStatus ?? 'Não iniciado',
            pages_read: b.pagesRead ?? null,
            chapters_completed: b.chaptersCompleted ?? 0,
            started_at: b.startedAt ?? null,
            completed_at: b.completedAt ?? null,
            reading_history: Array.isArray(b.readingHistory) ? b.readingHistory : [],
            favorite: Boolean(b.favorite),
            archived: Boolean(b.archived),
            origin: b.origin,
            official_book_id: b.officialBookId ?? null,
            version: Math.max(item.version, b.version ?? 1),
            deleted_at: item.deletedAt ?? b.deletedAt ?? null,
            updated_at: b.updatedAt || item.updatedAt,
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'subject_book') {
        const sb = await hydrateSubjectBookForPush(item.entityId, item.payload);
        if (!sb) {
          await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
          continue;
        }
        const { error } = await supabase.from('subject_books').upsert(
          {
            id: sb.id,
            user_id: userId,
            academic_plan_id: sb.academicPlanId,
            subject_id: sb.subjectId,
            book_id: sb.bookId,
            reading_order: sb.readingOrder,
            priority: sb.priority,
            reading_type: sb.readingType,
            prescribed_chapters: sb.prescribedChapters ?? '',
            prescribed_pages: sb.prescribedPages ?? '',
            due_date: sb.dueDate || null,
            academic_notes: sb.academicNotes ?? '',
            reading_goal: sb.readingGoal ?? '',
            prescribed_completed: Boolean(sb.prescribedCompleted),
            prescribed_progress_percent: sb.prescribedProgressPercent ?? 0,
            version: Math.max(item.version, sb.version ?? 1),
            deleted_at: item.deletedAt ?? sb.deletedAt ?? null,
            updated_at: sb.updatedAt || item.updatedAt,
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'custom_lesson') {
        const l = await hydrateLessonForPush(item.entityId, item.payload);
        if (!l) {
          await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
          continue;
        }
        const { error } = await supabase.from('custom_lessons').upsert(
          {
            id: l.id,
            user_id: userId,
            academic_plan_id: l.academicPlanId,
            subject_id: l.subjectId,
            discipline_name: l.disciplineName ?? '',
            title: l.title,
            lesson_date: l.date || null,
            time_slot: l.timeSlot ?? '19:30–21:00',
            duration_minutes: l.durationMinutes ?? 90,
            lesson_type: l.lessonType ?? 'Aula',
            description: l.description ?? '',
            objectives: l.objectives ?? '',
            scripture_ref: l.scriptureRef ?? '',
            linked_book_ids: Array.isArray(l.linkedBookIds) ? l.linkedBookIds : [],
            prescribed_reading: l.prescribedReading ?? '',
            activities: l.activities ?? '',
            exercises: l.exercises ?? '',
            guiding_question: l.guidingQuestion ?? '',
            archived: Boolean(l.archived),
            origin: l.origin ?? 'custom',
            version: Math.max(item.version, l.version ?? 1),
            deleted_at: item.deletedAt ?? l.deletedAt ?? null,
            updated_at: l.updatedAt || item.updatedAt,
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'custom_assignment') {
        const a = await hydrateAssignmentForPush(item.entityId, item.payload);
        if (!a) {
          await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
          continue;
        }
        const { error } = await supabase.from('custom_assignments').upsert(
          {
            id: a.id,
            user_id: userId,
            academic_plan_id: a.academicPlanId,
            subject_id: a.subjectId,
            discipline_name: a.disciplineName ?? '',
            title: a.title,
            due_date: a.date || null,
            weight: a.weight ?? '',
            description: a.description ?? '',
            archived: Boolean(a.archived),
            version: Math.max(item.version, a.version ?? 1),
            deleted_at: item.deletedAt ?? a.deletedAt ?? null,
            updated_at: a.updatedAt || item.updatedAt,
          },
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      } else {
        const mappedEntityType =
          item.entityType === 'lesson_progress'
            ? 'lesson'
            : item.entityType === 'devotional_progress'
              ? 'devotional'
              : item.entityType === 'assignment_progress'
                ? 'assignment'
                : item.entityType === 'book_progress'
                  ? 'book'
                  : item.entityType;

        let resolvedPayload = item.payload;
        if (item.entityType === 'study_session') {
          const s = await db.studySessions.get(item.entityId);
          if (s) resolvedPayload = s as unknown as Record<string, unknown>;
        } else if (item.entityType === 'flashcard') {
          const f = await db.flashcards.get(item.entityId);
          if (f) resolvedPayload = f as unknown as Record<string, unknown>;
        } else if (item.entityType === 'note') {
          const n = await db.notes.get(item.entityId);
          if (n) resolvedPayload = n as unknown as Record<string, unknown>;
        } else if (item.entityType === 'devotional_journal') {
          const j = await db.journal.get(item.entityId);
          if (j) resolvedPayload = j as unknown as Record<string, unknown>;
        } else if (item.entityType === 'favorite') {
          const fav = await db.favorites.get(`${userId}:${item.entityId}`);
          if (fav) resolvedPayload = fav as unknown as Record<string, unknown>;
        }

        const { error } = await supabase.from('user_progress').upsert(
          {
            user_id: userId,
            entity_type: mappedEntityType,
            entity_id: item.entityId,
            academic_plan_id: item.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
            payload: resolvedPayload,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'user_id,entity_type,entity_id' },
        );
        if (error) throw error;
      }

      await db.syncOutbox.put({ ...item, syncedAt: nowIso, lastError: null, nextRetryAt: null });
      pushed++;
    } catch (err) {
      const nextRetry = new Date(nowMs + computeBackoffMs(item.retryCount)).toISOString();
      await db.syncOutbox.put({
        ...item,
        retryCount: item.retryCount + 1,
        nextRetryAt: nextRetry,
        lastError: err instanceof Error ? err.message : 'Erro de sincronização',
      });
    }
  }

  // 2. Pull remote user_progress (progress records + sessions + flashcards + favorites + opt-in notes/journal)
  const { data: remoteProgData, error: progErr } = await supabase
    .from('user_progress')
    .select('entity_type,entity_id,academic_plan_id,payload,version,deleted_at,updated_at')
    .eq('user_id', userId);
  if (progErr) throw progErr;

  const remoteRows = (remoteProgData ?? []) as RemoteProgress[];
  const local = await allRecords(userId);
  for (const remote of remoteRows) {
    const planId = remote.academic_plan_id || OFFICIAL_PLAN_2027_ID;
    const remoteVer = remote.version ?? 1;

    if (
      remote.entity_type === 'lesson' ||
      remote.entity_type === 'devotional' ||
      remote.entity_type === 'assignment' ||
      remote.entity_type === 'book'
    ) {
      const entityType = remote.entity_type as EntityType;
      const rawEntityId =
        remote.entity_id.startsWith(`${planId}:`)
          ? remote.entity_id.slice(planId.length + 1)
          : remote.entity_id;
      const key = recordKey(entityType, rawEntityId, userId, planId);
      const localRow = local.find(r => r.key === key);
      const merged = resolveSyncConflict(
        localRow
          ? {
              id: localRow.key,
              version: localRow.version ?? 1,
              updatedAt: localRow.updatedAt,
              deletedAt: localRow.deletedAt,
            }
          : undefined,
        {
          id: key,
          version: remoteVer,
          updatedAt: remote.updated_at,
          deletedAt: remote.deleted_at ?? null,
        },
      );
      if (merged?.winner === 'remote') {
        await db.records.put({
          key,
          scope: userId,
          academicPlanId: planId,
          entityType,
          entityId: rawEntityId,
          payload: (remote.payload ?? {}) as ProgressPayload,
          version: remoteVer,
          deletedAt: remote.deleted_at ?? null,
          updatedAt: remote.updated_at,
          syncedAt: nowIso,
        });
        pulled++;
      }
    } else if (remote.entity_type === 'study_session') {
      const p = remote.payload as Partial<StudySessionRecord>;
      if (remote.deleted_at) {
        await db.studySessions.delete(remote.entity_id);
      } else if (p.date && typeof p.durationMinutes === 'number') {
        await db.studySessions.put({
          id: remote.entity_id,
          scope: userId,
          academicPlanId: p.academicPlanId ?? planId,
          date: p.date,
          durationMinutes: p.durationMinutes,
          mode: p.mode ?? 'pomodoro',
          discipline: p.discipline ?? '',
          lessonId: p.lessonId,
          completedAt: p.completedAt ?? remote.updated_at,
        });
        pulled++;
      }
    } else if (remote.entity_type === 'flashcard') {
      const p = remote.payload as Partial<FlashcardRecord>;
      if (remote.deleted_at) {
        await db.flashcards.delete(remote.entity_id);
      } else if (p.front && p.back) {
        const existing = await db.flashcards.get(remote.entity_id);
        if (!existing || Date.parse(remote.updated_at) > Date.parse(existing.updatedAt)) {
          await db.flashcards.put({
            id: remote.entity_id,
            scope: userId,
            academicPlanId: p.academicPlanId ?? planId,
            front: p.front,
            back: p.back,
            discipline: p.discipline ?? '',
            repetitions: Number(p.repetitions ?? 0),
            intervalDays: Number(p.intervalDays ?? 1),
            easeFactor: Number(p.easeFactor ?? 2.5),
            dueDate: p.dueDate ?? nowIso.slice(0, 10),
            updatedAt: remote.updated_at,
          });
          pulled++;
        }
      }
    } else if (remote.entity_type === 'favorite') {
      const p = remote.payload as Partial<FavoriteItem>;
      const key = `${userId}:${remote.entity_id}`;
      if (remote.deleted_at) {
        await db.favorites.delete(key);
      } else if (p.kind && p.targetId) {
        await db.favorites.put({
          key: favoriteKey(p.kind, p.targetId, userId),
          scope: userId,
          kind: p.kind,
          targetId: p.targetId,
          title: p.title ?? '',
          subtitle: p.subtitle ?? '',
          createdAt: p.createdAt ?? remote.updated_at,
        });
        pulled++;
      }
    } else if (remote.entity_type === 'note' && privacy?.allowPrivateNotesSync) {
      const p = remote.payload as Partial<TheologicalNote>;
      if (remote.deleted_at) {
        await db.notes.delete(remote.entity_id);
      } else if (p.title) {
        const existing = await db.notes.get(remote.entity_id);
        if (!existing || Date.parse(remote.updated_at) > Date.parse(existing.updatedAt)) {
          await db.notes.put({
            id: remote.entity_id,
            scope: userId,
            academicPlanId: p.academicPlanId ?? planId,
            title: p.title,
            content: p.content ?? '',
            discipline: p.discipline ?? '',
            scriptureRef: p.scriptureRef ?? '',
            tags: Array.isArray(p.tags) ? p.tags : [],
            linkedEntityId: p.linkedEntityId,
            favorite: Boolean(p.favorite),
            updatedAt: remote.updated_at,
          });
          pulled++;
        }
      }
    } else if (remote.entity_type === 'devotional_journal' && privacy?.allowJournalSync) {
      const p = remote.payload as Partial<DevotionalJournalEntry>;
      if (remote.deleted_at) {
        await db.journal.delete(remote.entity_id);
      } else if (p.date) {
        const existing = await db.journal.get(remote.entity_id);
        if (!existing || Date.parse(remote.updated_at) > Date.parse(existing.updatedAt)) {
          await db.journal.put({
            id: remote.entity_id,
            scope: userId,
            academicPlanId: p.academicPlanId ?? planId,
            date: p.date,
            scripture: p.scripture ?? '',
            reflection: p.reflection ?? '',
            prayer: p.prayer ?? '',
            gratitude: p.gratitude ?? '',
            privateOnly: Boolean(p.privateOnly),
            updatedAt: remote.updated_at,
          });
          pulled++;
        }
      }
    }
  }

  // 3. Pull normalized v3 tables with deterministic conflict resolution (version first, then UTC updatedAt)
  const [plansRes, subjRes, booksRes, sbRes, lessonsRes, assignRes] = await Promise.all([
    supabase.from('academic_plans').select('*').eq('user_id', userId),
    supabase.from('subjects').select('*').eq('user_id', userId),
    supabase.from('books').select('*').eq('user_id', userId),
    supabase.from('subject_books').select('*').eq('user_id', userId),
    supabase.from('custom_lessons').select('*').eq('user_id', userId),
    supabase.from('custom_assignments').select('*').eq('user_id', userId),
  ]);

  if (!plansRes.error && plansRes.data) {
    for (const r of plansRes.data) {
      const existing = await db.academicPlans.get(r.id);
      const localVersioned = existing && existing.scope === userId ? existing : undefined;
      const remoteCandidate: AcademicPlanRecord = {
        id: r.id,
        scope: userId,
        year: r.year,
        title: r.title,
        description: r.description ?? '',
        startDate: r.start_date,
        endDate: r.end_date,
        weeklyHoursGoal: Number(r.weekly_hours_goal ?? 7.5),
        weeklyLessonsGoal: Number(r.weekly_lessons_goal ?? 5),
        origin: r.origin ?? 'empty',
        sourcePlanId: r.source_plan_id ?? null,
        status: r.status ?? 'active',
        includeOfficialDevotionals: Boolean(r.include_official_devotionals),
        createdAt: r.created_at ?? nowIso,
        updatedAt: r.updated_at ?? nowIso,
        version: Number(r.version ?? 1),
        deletedAt: r.deleted_at ?? null,
      };
      if (resolveSyncConflict(localVersioned, remoteCandidate)?.winner === 'remote') {
        await db.academicPlans.put(remoteCandidate);
        pulled++;
      }
    }
  }

  if (!subjRes.error && subjRes.data) {
    for (const r of subjRes.data) {
      const existing = await db.subjects.get(r.id);
      const localVersioned = existing && existing.scope === userId ? existing : undefined;
      const remoteCandidate: SubjectRecord = {
        id: r.id,
        scope: userId,
        academicPlanId: r.academic_plan_id,
        name: r.name,
        description: r.description ?? '',
        knowledgeArea: r.knowledge_area ?? '',
        plannedHours: r.planned_hours ?? null,
        learningObjectives: r.learning_objectives ?? '',
        color: r.color ?? '#5275C8',
        iconKey: r.icon_key ?? 'book',
        sortOrder: Number(r.sort_order ?? 0),
        origin: r.origin ?? 'custom',
        officialDisciplineKey: r.official_discipline_key ?? null,
        status: r.status ?? 'active',
        createdAt: r.created_at ?? nowIso,
        updatedAt: r.updated_at ?? nowIso,
        version: Number(r.version ?? 1),
        deletedAt: r.deleted_at ?? null,
      };
      if (resolveSyncConflict(localVersioned, remoteCandidate)?.winner === 'remote') {
        await db.subjects.put(remoteCandidate);
        pulled++;
      }
    }
  }

  if (!booksRes.error && booksRes.data) {
    for (const r of booksRes.data) {
      const existing = await db.customBooks.get(r.id);
      const localVersioned = existing && existing.scope === userId ? existing : undefined;
      const remoteCandidate: BookRecord = {
        id: r.id,
        scope: userId,
        title: r.title,
        author: r.author,
        publisher: r.publisher ?? '',
        edition: r.edition ?? '',
        publicationYear: r.publication_year ?? null,
        isbn: r.isbn ?? '',
        totalPages: r.total_pages ?? null,
        language: r.language ?? 'Português',
        category: r.category ?? '',
        format: sanitizeBookFormat(r.book_format),
        description: r.description ?? '',
        coverUrl: r.cover_url ?? '',
        referenceUrl: r.reference_url ?? '',
        notes: r.notes ?? '',
        chapters: Array.isArray(r.chapters) ? r.chapters : [],
        readingStatus: r.reading_status ?? 'Não iniciado',
        pagesRead: r.pages_read ?? null,
        chaptersCompleted: Number(r.chapters_completed ?? 0),
        startedAt: r.started_at ?? null,
        completedAt: r.completed_at ?? null,
        readingHistory: Array.isArray(r.reading_history) ? r.reading_history : [],
        favorite: Boolean(r.favorite),
        archived: Boolean(r.archived),
        origin: r.origin ?? 'custom',
        officialBookId: r.official_book_id ?? null,
        createdAt: r.created_at ?? nowIso,
        updatedAt: r.updated_at ?? nowIso,
        version: Number(r.version ?? 1),
        deletedAt: r.deleted_at ?? null,
      };
      if (resolveSyncConflict(localVersioned, remoteCandidate)?.winner === 'remote') {
        await db.customBooks.put(remoteCandidate);
        pulled++;
      }
    }
  }

  if (!sbRes.error && sbRes.data) {
    for (const r of sbRes.data) {
      const existing = await db.subjectBooks.get(r.id);
      const localVersioned = existing && existing.scope === userId ? existing : undefined;
      const remoteCandidate: SubjectBookCrossRef = {
        id: r.id,
        scope: userId,
        academicPlanId: r.academic_plan_id,
        subjectId: r.subject_id,
        bookId: r.book_id,
        readingOrder: Number(r.reading_order ?? 1),
        priority: r.priority ?? 'media',
        readingType: r.reading_type ?? 'obrigatoria',
        prescribedChapters: r.prescribed_chapters ?? '',
        prescribedPages: r.prescribed_pages ?? '',
        dueDate: r.due_date ?? '',
        academicNotes: r.academic_notes ?? '',
        readingGoal: r.reading_goal ?? '',
        prescribedCompleted: Boolean(r.prescribed_completed),
        prescribedProgressPercent: Number(r.prescribed_progress_percent ?? 0),
        createdAt: r.created_at ?? nowIso,
        updatedAt: r.updated_at ?? nowIso,
        version: Number(r.version ?? 1),
        deletedAt: r.deleted_at ?? null,
      };
      if (resolveSyncConflict(localVersioned, remoteCandidate)?.winner === 'remote') {
        await db.subjectBooks.put(remoteCandidate);
        pulled++;
      }
    }
  }

  if (!lessonsRes.error && lessonsRes.data) {
    for (const r of lessonsRes.data) {
      const existing = await db.customLessons.get(r.id);
      const localVersioned = existing && existing.scope === userId ? existing : undefined;
      const remoteCandidate: CustomLessonRecord = {
        id: r.id,
        scope: userId,
        academicPlanId: r.academic_plan_id,
        subjectId: r.subject_id,
        disciplineName: r.discipline_name ?? '',
        title: r.title,
        date: r.lesson_date ?? '',
        timeSlot: r.time_slot ?? '19:30–21:00',
        durationMinutes: Number(r.duration_minutes ?? 90),
        lessonType: r.lesson_type ?? 'Aula',
        description: r.description ?? '',
        objectives: r.objectives ?? '',
        scriptureRef: r.scripture_ref ?? '',
        linkedBookIds: Array.isArray(r.linked_book_ids) ? r.linked_book_ids : [],
        prescribedReading: r.prescribed_reading ?? '',
        activities: r.activities ?? '',
        exercises: r.exercises ?? '',
        guidingQuestion: r.guiding_question ?? '',
        archived: Boolean(r.archived),
        origin: r.origin ?? 'custom',
        createdAt: r.created_at ?? nowIso,
        updatedAt: r.updated_at ?? nowIso,
        version: Number(r.version ?? 1),
        deletedAt: r.deleted_at ?? null,
      };
      if (resolveSyncConflict(localVersioned, remoteCandidate)?.winner === 'remote') {
        await db.customLessons.put(remoteCandidate);
        pulled++;
      }
    }
  }

  if (!assignRes.error && assignRes.data) {
    for (const r of assignRes.data) {
      const existing = await db.customAssignments.get(r.id);
      const localVersioned = existing && existing.scope === userId ? existing : undefined;
      const remoteCandidate: CustomAssignmentRecord = {
        id: r.id,
        scope: userId,
        academicPlanId: r.academic_plan_id,
        subjectId: r.subject_id,
        disciplineName: r.discipline_name ?? '',
        title: r.title,
        date: r.due_date ?? '',
        weight: r.weight ?? '',
        description: r.description ?? '',
        archived: Boolean(r.archived),
        createdAt: r.created_at ?? nowIso,
        updatedAt: r.updated_at ?? nowIso,
        version: Number(r.version ?? 1),
        deletedAt: r.deleted_at ?? null,
      };
      if (resolveSyncConflict(localVersioned, remoteCandidate)?.winner === 'remote') {
        await db.customAssignments.put(remoteCandidate);
        pulled++;
      }
    }
  }

  const remaining = (await db.syncOutbox.where('scope').equals(userId).toArray()).filter(i => !i.syncedAt).length;
  return { pulled, pushed, pendingRemaining: remaining };
}
