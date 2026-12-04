import { createClient, type SupabaseClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  allRecords,
  db,
  enqueueSyncOutbox,
  OFFICIAL_PLAN_2027_ID,
  recordKey,
  type AcademicPlanRecord,
  type BookRecord,
  type CustomAssignmentRecord,
  type CustomLessonRecord,
  type EntityType,
  type ProgressPayload,
  type ProgressRecord,
  type SubjectBookCrossRef,
  type SubjectRecord,
  type UserWebPreferences,
} from './db';
import { computeBackoffMs } from './planEngine';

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
  const rawAvatar = typeof meta.avatar_url === 'string' ? meta.avatar_url : typeof meta.picture === 'string' ? meta.picture : null;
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
 * RF01: Inicia fluxo real de autenticação Google via Supabase Auth (PKCE).
 * Solicita exclusivamente escopos básicos de identidade (openid email profile) — jamais Gmail ou Drive.
 */
export async function signInWithGoogle(options?: { switchAccount?: boolean }): Promise<void> {
  if (!supabase) {
    throw new Error(
      'Configuração do servidor Supabase indisponível neste ambiente. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (consulte docs/GOOGLE_AUTH_SETUP.md).',
    );
  }
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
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
  const [guestRecs, guestPlans, guestSubjects, guestBooks, guestLinks, guestLessons, guestAssignments, guestNotes, guestSessions] =
    await Promise.all([
      db.records.where('scope').equals('guest').count(),
      db.academicPlans.where('scope').equals('guest').filter(p => p.id !== OFFICIAL_PLAN_2027_ID && !p.deletedAt).count(),
      db.subjects.where('scope').equals('guest').filter(s => s.origin === 'custom' && !s.deletedAt).count(),
      db.customBooks.where('scope').equals('guest').filter(b => !b.deletedAt).count(),
      db.subjectBooks.where('scope').equals('guest').filter(sb => !sb.deletedAt).count(),
      db.customLessons.where('scope').equals('guest').filter(l => !l.deletedAt).count(),
      db.customAssignments.where('scope').equals('guest').filter(a => !a.deletedAt).count(),
      db.notes.where('scope').equals('guest').count(),
      db.studySessions.where('scope').equals('guest').count(),
    ]);

  const localItemsCount =
    guestRecs + guestPlans + guestSubjects + guestBooks + guestLinks + guestLessons + guestAssignments + guestNotes + guestSessions;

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
 * Migra dados locais do modo offline (`scope = 'guest'`) para a conta autenticada sem perda de dados.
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
      await db.records.put({
        ...rec,
        key: newKey,
        scope: userId,
        academicPlanId: planId,
        syncedAt: null,
      });
      migratedCount++;
    }
  }

  for (const note of guestNotes) {
    await db.notes.put({ ...note, scope: userId });
    migratedCount++;
  }
  for (const j of guestJournal) {
    await db.journal.put({ ...j, scope: userId });
    migratedCount++;
  }
  for (const s of guestSessions) {
    await db.studySessions.put({ ...s, scope: userId });
    migratedCount++;
  }
  for (const f of guestFlashcards) {
    await db.flashcards.put({ ...f, scope: userId });
    migratedCount++;
  }
  for (const q of guestQuizzes) {
    await db.quizAttempts.put({ ...q, scope: userId });
  }
  for (const fav of guestFavorites) {
    await db.favorites.put({ ...fav, key: `${userId}:${fav.kind}:${fav.targetId}`, scope: userId });
  }
  for (const hl of guestHighlights) {
    await db.highlights.put({ ...hl, scope: userId });
  }

  return { migratedCount };
}

type RemoteProgress = {
  entity_type: EntityType;
  entity_id: string;
  academic_plan_id?: string | null;
  payload: ProgressPayload;
  version?: number;
  deleted_at?: string | null;
  updated_at: string;
};

/**
 * RF02: Sincronização completa bidirecional com Outbox (retry + backoff exponencial + tombstones + RLS).
 */
export async function syncProgress(
  userId: string,
  privacy?: Pick<UserWebPreferences, 'allowPrivateNotesSync' | 'allowJournalSync'>,
): Promise<{ pulled: number; pushed: number; pendingRemaining: number }> {
  if (!supabase) {
    throw new Error('Sincronização não configurada. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.');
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
        const p = item.payload as unknown as AcademicPlanRecord;
        const { error } = await supabase.from('academic_plans').upsert(
          {
            id: p.id,
            user_id: userId,
            year: p.year,
            title: p.title,
            description: p.description,
            start_date: p.startDate,
            end_date: p.endDate,
            weekly_hours_goal: p.weeklyHoursGoal,
            weekly_lessons_goal: p.weeklyLessonsGoal,
            origin: p.origin,
            source_plan_id: p.sourcePlanId ?? null,
            status: p.status,
            include_official_devotionals: p.includeOfficialDevotionals,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'subject') {
        const s = item.payload as unknown as SubjectRecord;
        const { error } = await supabase.from('subjects').upsert(
          {
            id: s.id,
            user_id: userId,
            academic_plan_id: s.academicPlanId,
            name: s.name,
            description: s.description,
            knowledge_area: s.knowledgeArea,
            planned_hours: s.plannedHours,
            learning_objectives: s.learningObjectives,
            color: s.color,
            icon_key: s.iconKey,
            sort_order: s.sortOrder,
            origin: s.origin,
            official_discipline_key: s.officialDisciplineKey ?? null,
            status: s.status,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'book') {
        const b = item.payload as unknown as BookRecord;
        const { error } = await supabase.from('books').upsert(
          {
            id: b.id,
            user_id: userId,
            title: b.title,
            author: b.author,
            publisher: b.publisher,
            edition: b.edition,
            publication_year: b.publicationYear,
            isbn: b.isbn,
            total_pages: b.totalPages,
            language: b.language,
            category: b.category,
            description: b.description,
            cover_url: b.coverUrl,
            reference_url: b.referenceUrl,
            notes: b.notes,
            chapters: b.chapters,
            reading_status: b.readingStatus,
            pages_read: b.pagesRead,
            chapters_completed: b.chaptersCompleted,
            started_at: b.startedAt ?? null,
            completed_at: b.completedAt ?? null,
            reading_history: b.readingHistory,
            favorite: b.favorite,
            archived: b.archived,
            origin: b.origin,
            official_book_id: b.officialBookId ?? null,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'subject_book') {
        const sb = item.payload as unknown as SubjectBookCrossRef;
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
            prescribed_chapters: sb.prescribedChapters,
            prescribed_pages: sb.prescribedPages,
            due_date: sb.dueDate || null,
            academic_notes: sb.academicNotes,
            reading_goal: sb.readingGoal,
            prescribed_completed: sb.prescribedCompleted,
            prescribed_progress_percent: sb.prescribedProgressPercent,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'custom_lesson') {
        const l = item.payload as unknown as CustomLessonRecord;
        const { error } = await supabase.from('custom_lessons').upsert(
          {
            id: l.id,
            user_id: userId,
            academic_plan_id: l.academicPlanId,
            subject_id: l.subjectId,
            discipline_name: l.disciplineName,
            title: l.title,
            lesson_date: l.date || null,
            time_slot: l.timeSlot,
            duration_minutes: l.durationMinutes,
            lesson_type: l.lessonType,
            description: l.description,
            objectives: l.objectives,
            scripture_ref: l.scriptureRef,
            linked_book_ids: l.linkedBookIds,
            prescribed_reading: l.prescribedReading,
            activities: l.activities,
            exercises: l.exercises,
            guiding_question: l.guidingQuestion,
            archived: l.archived,
            origin: l.origin,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'id' },
        );
        if (error) throw error;
      } else if (item.entityType === 'custom_assignment') {
        const a = item.payload as unknown as CustomAssignmentRecord;
        const { error } = await supabase.from('custom_assignments').upsert(
          {
            id: a.id,
            user_id: userId,
            academic_plan_id: a.academicPlanId,
            subject_id: a.subjectId,
            discipline_name: a.disciplineName,
            title: a.title,
            due_date: a.date || null,
            weight: a.weight,
            description: a.description,
            archived: a.archived,
            version: item.version,
            deleted_at: item.deletedAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'id' },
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
        const { error } = await supabase.from('user_progress').upsert(
          {
            user_id: userId,
            entity_type: mappedEntityType,
            entity_id: item.entityId,
            academic_plan_id: item.academicPlanId ?? OFFICIAL_PLAN_2027_ID,
            payload: item.payload,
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

  // 2. Pull remote user_progress
  const { data: remoteProgData, error: progErr } = await supabase
    .from('user_progress')
    .select('entity_type,entity_id,academic_plan_id,payload,version,deleted_at,updated_at')
    .eq('user_id', userId);
  if (progErr) throw progErr;

  const remoteRows = (remoteProgData ?? []) as RemoteProgress[];
  const local = await allRecords(userId);
  for (const remote of remoteRows) {
    const planId = remote.academic_plan_id || OFFICIAL_PLAN_2027_ID;
    const key = recordKey(remote.entity_type, remote.entity_id, userId, planId);
    const localRow = local.find(r => r.key === key);
    const remoteVer = remote.version ?? 1;
    const localVer = localRow?.version ?? 0;
    const shouldTakeRemote =
      !localRow ||
      remoteVer > localVer ||
      (remoteVer === localVer && Date.parse(remote.updated_at) > Date.parse(localRow.updatedAt));
    if (shouldTakeRemote) {
      await db.records.put({
        key,
        scope: userId,
        academicPlanId: planId,
        entityType: remote.entity_type,
        entityId: remote.entity_id,
        payload: remote.payload ?? {},
        version: remoteVer,
        deletedAt: remote.deleted_at ?? null,
        updatedAt: remote.updated_at,
        syncedAt: nowIso,
      });
      pulled++;
    }
  }

  // 3. Pull remote plans, subjects, books, subject_books, custom_lessons, custom_assignments (best-effort if v3 tables exist)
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
      if (!existing || (r.version ?? 1) > existing.version || Date.parse(r.updated_at) > Date.parse(existing.updatedAt)) {
        await db.academicPlans.put({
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
        });
        pulled++;
      }
    }
  }

  if (!subjRes.error && subjRes.data) {
    for (const r of subjRes.data) {
      const existing = await db.subjects.get(r.id);
      if (!existing || (r.version ?? 1) > existing.version || Date.parse(r.updated_at) > Date.parse(existing.updatedAt)) {
        await db.subjects.put({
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
        });
        pulled++;
      }
    }
  }

  if (!booksRes.error && booksRes.data) {
    for (const r of booksRes.data) {
      const existing = await db.customBooks.get(r.id);
      if (!existing || (r.version ?? 1) > existing.version || Date.parse(r.updated_at) > Date.parse(existing.updatedAt)) {
        await db.customBooks.put({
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
        });
        pulled++;
      }
    }
  }

  if (!sbRes.error && sbRes.data) {
    for (const r of sbRes.data) {
      const existing = await db.subjectBooks.get(r.id);
      if (!existing || (r.version ?? 1) > existing.version || Date.parse(r.updated_at) > Date.parse(existing.updatedAt)) {
        await db.subjectBooks.put({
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
        });
        pulled++;
      }
    }
  }

  if (!lessonsRes.error && lessonsRes.data) {
    for (const r of lessonsRes.data) {
      const existing = await db.customLessons.get(r.id);
      if (!existing || (r.version ?? 1) > existing.version || Date.parse(r.updated_at) > Date.parse(existing.updatedAt)) {
        await db.customLessons.put({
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
        });
        pulled++;
      }
    }
  }

  if (!assignRes.error && assignRes.data) {
    for (const r of assignRes.data) {
      const existing = await db.customAssignments.get(r.id);
      if (!existing || (r.version ?? 1) > existing.version || Date.parse(r.updated_at) > Date.parse(existing.updatedAt)) {
        await db.customAssignments.put({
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
        });
        pulled++;
      }
    }
  }

  const remaining = (await db.syncOutbox.where('scope').equals(userId).toArray()).filter(i => !i.syncedAt).length;
  return { pulled, pushed, pendingRemaining: remaining };
}
