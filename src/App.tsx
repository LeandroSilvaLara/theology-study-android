import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  CalendarDays,
  Compass,
  Database,
  FileText,
  FolderKanban,
  GraduationCap,
  Heart,
  HelpCircle,
  Home,
  Layers,
  LibraryBig,
  ListChecks,
  NotebookPen,
  Search,
  Settings,
  SlidersHorizontal,
  Timer,
  TrendingUp,
} from 'lucide-react';
import {
  TheologyAcademicPlanSelector,
  TheologyAuthWelcomeModal,
  TheologyAvatar,
  TheologyBookForm,
  TheologyDialog,
  TheologyLoadingState,
  TheologySearchBar,
  TheologySidebar,
  TheologySnackbar,
  TheologySubjectForm,
  TheologySyncDialog,
  TheologySyncStatus,
  TheologyThemeSelector,
  TheologyTopAppBar,
  type BookFormSubmitValues,
  type ReadingPlanFormValues,
  type SidebarGroup,
  type SubjectFormValues,
} from './design-system/components';
import { applyDocumentTheme } from './design-system/tokens';
import {
  assignments as officialAssignments,
  books as officialBooks,
  devotionals as officialDevotionals,
  disciplines as officialDisciplines,
  formatDate,
  indexes,
  lessons as officialLessons,
  todayISO,
} from './lib/plan';
import {
  allRecords,
  db,
  DEFAULT_PREFERENCES,
  deleteScopeRecords,
  enqueueSyncOutbox,
  enqueueSyncOutboxBulk,
  favoriteKey,
  inspectOutboxAudit,
  loadPreferences,
  OFFICIAL_PLAN_2027_ID,
  recordKey,
  savePreferences,
  saveRecord,
  scopedKey,
  type AcademicPlanRecord,
  type BookReadingStatus,
  type BookRecord,
  type CustomAssignmentRecord,
  type CustomLessonRecord,
  type DevotionalJournalEntry,
  type EntityType,
  type FavoriteItem,
  type FlashcardRecord,
  type OutboxAuditSummary,
  type ProgressPayload,
  type ProgressRecord,
  type QuizAttemptRecord,
  type StudySessionRecord,
  type SubjectBookCrossRef,
  type SubjectBookPriority,
  type SubjectBookReadingType,
  type SubjectRecord,
  type TextHighlight,
  type TheologicalNote,
  type UserWebPreferences,
} from './lib/db';
import {
  buildDuplicatedPlanBundle,
  buildOfficial2027Subjects,
  buildUnifiedLibraryCatalog,
  createOfficial2027Plan,
  generateUuid,
  resolvePlanScopedRecords,
  resolvePlanScopedSessions,
  shiftIsoDateToYear,
  type UnifiedAssignmentItem,
  type UnifiedBookItem,
  type UnifiedLessonItem,
} from './lib/planEngine';
import {
  calculateSm2Review,
  computeRealAnalytics,
  formatCsvReport,
  formatMarkdownSummary,
  matchesDiscipline,
  validateBackupEnvelope,
  type Sm2Quality,
} from './lib/studyEngines';
import {
  buildNormalizedSeedBookRecord,
  type LibraryImportSeedItem,
} from './lib/bookSyncNormalizer';
import {
  cloudConfigured,
  consumeExternalAuthIntent,
  initializeAuthSessionOnce,
  inspectGuestMigrationNeed,
  isEmbeddedInIframe,
  mapSupabaseUser,
  migrateGuestDataToAccount,
  signInWithGoogle,
  signOutAccount,
  supabase,
  syncProgress,
  type AuthenticatedGoogleUser,
  type CloudSyncVisualState,
  type GuestMigrationSummary,
  type SyncBatchProgressEvent,
  type SyncExecutionResult,
} from './lib/supabase';
import { SyncCoordinator, type SyncCoordinatorRunOutcome } from './lib/syncCoordinator';
import { DashboardPage, type AppPage } from './pages/DashboardPage';
import { PlansPage, type CreateOrDuplicatePlanInput } from './pages/PlansPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DisciplinesPage } from './pages/DisciplinesPage';
import { CalendarPage, DevotionalPage, LessonsPage } from './pages/AcademicPages';
import { DynamicLibraryPage } from './pages/DynamicLibraryPage';
import {
  DeliveriesPage,
  FlashcardsPage,
  IndexesPage,
  PomodoroPage,
  QuizzesPage,
} from './pages/LearningPages';
import {
  AchievementsPage,
  BackupPage,
  FavoritesPage,
  JournalPage,
  MethodPage,
  NotesPage,
  PreferencesPage,
  ProgressPage,
  SyncSettingsPage,
} from './pages/PersonalAndSettingsPages';
import { ReadingModeModal, type ReadingModeItem } from './components/ReadingModeModal';
import {
  CustomAssignmentModal,
  CustomLessonModal,
  type CustomAssignmentFormValues,
  type CustomLessonFormValues,
} from './components/CustomLessonModal';
import libraryImportSeed from './data/libraryImportSeed.json';

const DevComponentGallery = lazy(() => import('./design-system/ComponentGallery'));

function normalizeLibraryTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const PAGE_META: Record<AppPage, { group: string; title: string }> = {
  dashboard: { group: 'Minha jornada', title: 'Visão geral' },
  plans: { group: 'Minha jornada', title: 'Planos acadêmicos' },
  analytics: { group: 'Minha jornada', title: 'Minha evolução' },
  disciplines: { group: 'Aprendizagem', title: 'Minhas disciplinas' },
  calendar: { group: 'Minha jornada', title: 'Calendário' },
  lessons: { group: 'Minha jornada', title: 'Aulas' },
  devotional: { group: 'Minha jornada', title: 'Devocionais' },
  library: { group: 'Aprendizagem', title: 'Biblioteca' },
  indexes: { group: 'Aprendizagem', title: 'Índices bibliográficos' },
  deliveries: { group: 'Aprendizagem', title: 'Avaliações' },
  flashcards: { group: 'Aprendizagem', title: 'Flashcards' },
  quizzes: { group: 'Aprendizagem', title: 'Simulados' },
  pomodoro: { group: 'Aprendizagem', title: 'Sessões de estudo' },
  notes: { group: 'Espaço pessoal', title: 'Caderno teológico' },
  journal: { group: 'Espaço pessoal', title: 'Diário devocional' },
  favorites: { group: 'Espaço pessoal', title: 'Favoritos' },
  progress: { group: 'Espaço pessoal', title: 'Metas e progresso' },
  achievements: { group: 'Espaço pessoal', title: 'Conquistas' },
  preferences: { group: 'Configurações', title: 'Preferências' },
  method: { group: 'Configurações', title: 'Método e fontes' },
  backup: { group: 'Configurações', title: 'Backup' },
  settings: { group: 'Configurações', title: 'Dados e sincronização' },
  gallery: { group: 'Design System 4.1', title: 'Galeria de componentes' },
};

export default function App() {
  const initialPage: AppPage =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('gallery') === '1'
      ? 'gallery'
      : 'dashboard';

  const [page, setPage] = useState<AppPage>(initialPage);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [authUser, setAuthUser] = useState<AuthenticatedGoogleUser | null>(null);
  const scope = authUser?.id ?? 'guest';

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [prefs, setPrefs] = useState<UserWebPreferences>(() => DEFAULT_PREFERENCES('guest'));

  // Dynamic multi-year, subjects, books, M:N, custom lessons/assignments state (Dexie v3)
  const [plans, setPlans] = useState<AcademicPlanRecord[]>(() => [createOfficial2027Plan('guest')]);
  const [allSubjects, setAllSubjects] = useState<SubjectRecord[]>(() =>
    buildOfficial2027Subjects('guest', officialDisciplines),
  );
  const [customBooks, setCustomBooks] = useState<BookRecord[]>([]);
  const [subjectBooks, setSubjectBooks] = useState<SubjectBookCrossRef[]>([]);
  const [customLessons, setCustomLessons] = useState<CustomLessonRecord[]>([]);
  const [customAssignments, setCustomAssignments] = useState<CustomAssignmentRecord[]>([]);
  const [allUserRecords, setAllUserRecords] = useState<ProgressRecord[]>([]);
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(0);

  // Personal learning state
  const [notes, setNotes] = useState<TheologicalNote[]>([]);
  const [journal, setJournal] = useState<DevotionalJournalEntry[]>([]);
  const [allStudySessions, setAllStudySessions] = useState<StudySessionRecord[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [highlights, setHighlights] = useState<TextHighlight[]>([]);

  // Auth, sync dialog & UI modals state
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncStatusOverride, setSyncStatusOverride] = useState<'idle' | 'syncing' | 'synced' | 'partial' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState('');
  const [lastSyncReport, setLastSyncReport] = useState<SyncExecutionResult | null>(null);
  const [syncProgressInfo, setSyncProgressInfo] = useState<SyncBatchProgressEvent | null>(null);
  const [outboxAudit, setOutboxAudit] = useState<OutboxAuditSummary | null>(null);
  const [guestMigration, setGuestMigration] = useState<GuestMigrationSummary | null>(null);
  const [toast, setToast] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [readerTarget, setReaderTarget] = useState<{ type: 'lesson' | 'devotional'; id: string } | null>(null);
  const [pomodoroDiscipline, setPomodoroDiscipline] = useState<string | undefined>(undefined);
  const [noteDraft, setNoteDraft] = useState<{ discipline: string; title: string; scripture: string } | null>(null);
  const [selectedDiscipline, setSelectedDiscipline] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [newLessonModalOpen, setNewLessonModalOpen] = useState(false);
  const [newAssignmentModalOpen, setNewAssignmentModalOpen] = useState(false);
  const [quickBookModalOpen, setQuickBookModalOpen] = useState(false);
  const [quickSubjectModalOpen, setQuickSubjectModalOpen] = useState(false);
  const [prefsHydrated, setPrefsHydrated] = useState(false);
  const [oauthErrorNotice, setOauthErrorNotice] = useState('');

  const syncCoordinatorRef = useRef<SyncCoordinator<SyncCoordinatorRunOutcome> | null>(null);
  const initialSyncedUserRef = useRef<string | null>(null);
  const prevOnlineRef = useRef<boolean>(typeof navigator === 'undefined' ? true : navigator.onLine);

  // Load all persisted Dexie v3 data for current scope (and idempotently seed official 2027 plan & subjects)
  const refreshAllData = useCallback(async () => {
    let existingPlans = await db.academicPlans.where('scope').equals(scope).toArray();
    const hasOfficial = existingPlans.some(p => p.id === OFFICIAL_PLAN_2027_ID && !p.deletedAt);
    if (!hasOfficial) {
      const seededPlan = createOfficial2027Plan(scope);
      await db.academicPlans.put(seededPlan);
      existingPlans = await db.academicPlans.where('scope').equals(scope).toArray();
    }

    let existingSubjects = await db.subjects.where('scope').equals(scope).toArray();
    const hasOfficialSubjects = existingSubjects.some(
      s => s.academicPlanId === OFFICIAL_PLAN_2027_ID && !s.deletedAt,
    );
    if (!hasOfficialSubjects) {
      const seededSubs = buildOfficial2027Subjects(scope, officialDisciplines);
      await db.subjects.bulkPut(seededSubs);
      existingSubjects = await db.subjects.where('scope').equals(scope).toArray();
    }

    const [
      recList,
      loadedPrefs,
      bookList,
      crossRefList,
      customLessonList,
      customAssignList,
      noteList,
      journalList,
      sessList,
      cardList,
      attemptList,
      favList,
      hlList,
    ] = await Promise.all([
      allRecords(scope),
      loadPreferences(scope),
      db.customBooks.where('scope').equals(scope).toArray(),
      db.subjectBooks.where('scope').equals(scope).toArray(),
      db.customLessons.where('scope').equals(scope).toArray(),
      db.customAssignments.where('scope').equals(scope).toArray(),
      db.notes.where('scope').equals(scope).reverse().sortBy('updatedAt'),
      db.journal.where('scope').equals(scope).reverse().sortBy('date'),
      db.studySessions.where('scope').equals(scope).reverse().sortBy('completedAt'),
      db.flashcards.where('scope').equals(scope).sortBy('dueDate'),
      db.quizAttempts.where('scope').equals(scope).reverse().sortBy('completedAt'),
      db.favorites.where('scope').equals(scope).reverse().sortBy('createdAt'),
      db.highlights.where('scope').equals(scope).reverse().sortBy('createdAt'),
    ]);

    const audit = await inspectOutboxAudit(scope, {
      allowPrivateNotesSync: loadedPrefs.allowPrivateNotesSync,
      allowJournalSync: loadedPrefs.allowJournalSync,
    });

    setPlans(existingPlans.filter(p => !p.deletedAt).sort((a, b) => a.year - b.year || a.title.localeCompare(b.title)));
    setAllSubjects(existingSubjects.filter(s => !s.deletedAt));
    setCustomBooks(bookList.filter(b => !b.deletedAt));
    setSubjectBooks(crossRefList.filter(sb => !sb.deletedAt));
    setCustomLessons(customLessonList.filter(l => !l.deletedAt));
    setCustomAssignments(customAssignList.filter(a => !a.deletedAt));
    setAllUserRecords(recList);
    setPrefs(loadedPrefs);
    setNotes(noteList);
    setJournal(journalList);
    setAllStudySessions(sessList);
    setFlashcards(cardList);
    setQuizAttempts(attemptList);
    setFavorites(favList);
    setHighlights(hlList);
    setOutboxAudit(audit);
    setPendingOutboxCount(audit.eligibleNowCount + audit.awaitingRetryCount);
    setPrefsHydrated(true);
  }, [scope]);

  useEffect(() => {
    void refreshAllData();
  }, [refreshAllData]);

  useEffect(() => {
    let cancelled = false;
    const importKindleLibrary = async () => {
      // Se há migração pendente de dados locais (guest -> conta Google), aguarda a decisão do usuário
      // para evitar duplicar o seed de 347 livros antes da mesclagem segura.
      if (scope !== 'guest' && guestMigration?.hasLocalGuestData) return;

      const markerKey = `library-kindle-import-v2:${scope}`;
      const marker = await db.meta.get(markerKey);
      if (marker || cancelled) return;

      // Nunca apaga obras existentes do usuário: faz mesclagem estritamente idempotente por título normalizado
      // e usa IDs determinísticos (`seed-lib-...`) para que múltiplos dispositivos nunca dupliquem o catálogo inicial.
      const existing = await db.customBooks.where('scope').equals(scope).toArray();
      const now = new Date().toISOString();
      let added = 0;
      let merged = 0;
      const existingByTitle = new Map(
        existing
          .filter(item => !item.deletedAt)
          .map(item => [normalizeLibraryTitle(item.title), item]),
      );
      const officialByTitle = new Map(
        officialBooks.map(item => [normalizeLibraryTitle(String(item.Livro ?? item.title ?? '')), item]),
      );

      const booksToPut: BookRecord[] = [];
      const outboxEntries: Array<{
        scope: string;
        entityType: 'book';
        entityId: string;
        payload: Record<string, unknown>;
        version: number;
      }> = [];

      for (const [seedIndex, item] of (libraryImportSeed as LibraryImportSeedItem[]).entries()) {
        const key = normalizeLibraryTitle(item.title);
        const current = existingByTitle.get(key);
        if (current) {
          const formats = Array.from(new Set([...(current.formats ?? []), ...item.formats]));
          const changed =
            formats.length !== (current.formats?.length ?? 0) ||
            (!current.kindleStatus && Boolean(item.kindleStatus)) ||
            (!current.physicalNote && Boolean(item.physicalNote));
          if (changed) {
            booksToPut.push({
              ...current,
              formats,
              kindleStatus: current.kindleStatus || item.kindleStatus || '',
              physicalNote: current.physicalNote || item.physicalNote || '',
              updatedAt: now,
              version: (current.version ?? 1) + 1,
            });
            merged += 1;
          }
          continue;
        }

        const official = officialByTitle.get(key);
        if (official) {
          const officialId = String(official.id ?? official.Livro ?? key);
          const recordId = `ov-${scope}-${officialId}`;
          const normalizedOfficial = buildNormalizedSeedBookRecord(item, seedIndex, scope, now);
          booksToPut.push({
            ...normalizedOfficial,
            id: recordId,
            origin: 'official_override',
            officialBookId: officialId,
          });
          merged += 1;
          continue;
        }

        const createdRecord = buildNormalizedSeedBookRecord(item, seedIndex, scope, now);
        booksToPut.push(createdRecord);
        existingByTitle.set(key, createdRecord);
        // Tag transparente no Outbox para distinguir catálogo inicial (347 obras) de alterações pessoais
        outboxEntries.push({
          scope,
          entityType: 'book',
          entityId: createdRecord.id,
          payload: { operation: 'upsert', source: 'library_import_seed' },
          version: 1,
        });
        added += 1;
      }

      if (cancelled) return;
      await db.transaction('rw', db.customBooks, db.syncOutbox, db.meta, async () => {
        if (booksToPut.length > 0) {
          await db.customBooks.bulkPut(booksToPut);
        }
        if (outboxEntries.length > 0) {
          await enqueueSyncOutboxBulk(outboxEntries);
        }
        await db.meta.put({ key: markerKey, value: JSON.stringify({ added, merged, at: now }) });
      });
      await refreshAllData();
      if (added > 0 || merged > 0) {
        setToast(`Biblioteca importada: ${added} obra(s) nova(s), ${merged} mesclada(s).`);
      }
    };
    void importKindleLibrary();
    return () => { cancelled = true; };
  }, [scope, guestMigration?.hasLocalGuestData, refreshAllData]);

  // Apply theme & reading typography tokens to documentElement
  useEffect(() => {
    applyDocumentTheme(prefs.themeMode, prefs.readingFontScale, prefs.readingLineHeight);
    if (prefs.themeMode !== 'system' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyDocumentTheme('system', prefs.readingFontScale, prefs.readingLineHeight);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [prefs.themeMode, prefs.readingFontScale, prefs.readingLineHeight]);

  // Online / offline network state listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+K for global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Real Supabase Google OAuth session listener — single-strategy PKCE via detectSessionInUrl (v4.5)
  useEffect(() => {
    let alive = true;

    const handleSessionUser = async (mapped: AuthenticatedGoogleUser | null) => {
      if (!alive) return;
      setAuthUser(mapped);
      if (mapped) {
        setOauthErrorNotice('');
        const migration = await inspectGuestMigrationNeed(mapped.id);
        if (alive) {
          setGuestMigration(migration.hasLocalGuestData ? migration : null);
          if (migration.hasLocalGuestData) {
            setSyncDialogOpen(true);
          }
        }
      } else {
        initialSyncedUserRef.current = null;
        setGuestMigration(null);
        setLastSyncReport(null);
      }
    };

    const bootstrapAuth = async () => {
      const initResult = await initializeAuthSessionOnce();
      if (!alive) return;

      if (initResult.callbackError) {
        setOauthErrorNotice(initResult.callbackError);
        setSyncStatusOverride('error');
        setSyncMessage(initResult.callbackError);
        setToast(initResult.callbackError);
      }

      await handleSessionUser(initResult.user);

      // Se aberto em aba top-level via ?auth_action=google_signin|google_switch,
      // inicia PKCE diretamente aqui no storage não particionado.
      if (!isEmbeddedInIframe() && supabase) {
        const externalIntent = consumeExternalAuthIntent();
        if (externalIntent && (!initResult.user || externalIntent === 'switch')) {
          setAuthLoading(true);
          try {
            await signInWithGoogle({ switchAccount: externalIntent === 'switch' });
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Não foi possível iniciar o login com Google.';
            if (alive) {
              setOauthErrorNotice(message);
              setSyncStatusOverride('error');
              setSyncMessage(message);
              setAuthLoading(false);
            }
          }
        }
      }
    };

    void bootstrapAuth();

    if (!supabase) {
      return () => {
        alive = false;
      };
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void handleSessionUser(mapSupabaseUser(session?.user));
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const updatePrefs = useCallback(
    async (patch: Partial<UserWebPreferences>) => {
      setPrefs(prev => ({ ...prev, ...patch, updatedAt: new Date().toISOString() }));
      try {
        const next = await savePreferences(scope, patch);
        setPrefs(next);
      } catch {
        // Keep optimistic in-memory preferences if browser storage is restricted
      }
    },
    [scope],
  );

  // Derived active academic plan (RF03)
  const activePlan = useMemo<AcademicPlanRecord>(() => {
    const targetId = prefs.activePlanId || OFFICIAL_PLAN_2027_ID;
    return (
      plans.find(p => p.id === targetId && !p.deletedAt) ??
      plans.find(p => !p.deletedAt && p.status !== 'archived') ??
      plans[0] ??
      createOfficial2027Plan(scope)
    );
  }, [plans, prefs.activePlanId, scope]);

  // Active plan subjects (RF04)
  const planSubjects = useMemo(
    () =>
      allSubjects
        .filter(s => !s.deletedAt && s.academicPlanId === activePlan.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allSubjects, activePlan.id],
  );

  const activeDisciplineNames = useMemo(
    () => planSubjects.filter(s => s.status !== 'archived').map(s => s.name),
    [planSubjects],
  );

  // Plan-scoped progress records & study sessions (Strict multi-year isolation!)
  const records = useMemo(
    () => resolvePlanScopedRecords(allUserRecords, activePlan.id),
    [allUserRecords, activePlan.id],
  );

  const studySessions = useMemo(
    () => resolvePlanScopedSessions(allStudySessions, activePlan.id),
    [allStudySessions, activePlan.id],
  );

  // Unified Library Catalog (109 official + personal books + overrides)
  const favoriteBookIds = useMemo(
    () => new Set(favorites.filter(f => f.kind === 'book').map(f => f.targetId)),
    [favorites],
  );

  const catalogBooks = useMemo(
    () =>
      buildUnifiedLibraryCatalog({
        officialBooks,
        customBooks,
        records,
        favoriteBookIds,
      }),
    [customBooks, records, favoriteBookIds],
  );

  // Active plan lessons: official 2027 + custom for official_2027, strictly custom for other plans
  const planLessons = useMemo<UnifiedLessonItem[]>(() => {
    const subjectById = new Map(planSubjects.map(s => [s.id, s]));
    const customList: UnifiedLessonItem[] = customLessons
      .filter(l => !l.deletedAt && !l.archived && l.academicPlanId === activePlan.id)
      .map(l => ({
        id: l.id,
        date: l.date,
        discipline: subjectById.get(l.subjectId)?.name ?? l.disciplineName,
        subjectId: l.subjectId,
        type: l.lessonType,
        timeSlot: l.timeSlot,
        durationMinutes: l.durationMinutes,
        topic: l.title,
        description: l.description,
        objectives: l.objectives,
        scripture: l.scriptureRef,
        prescribedReading: l.prescribedReading,
        activities: l.activities,
        exercises: l.exercises,
        guidingQuestion: l.guidingQuestion,
        linkedBookIds: l.linkedBookIds,
        isOfficial: false,
      }));

    if (activePlan.origin === 'official_2027') {
      const officialMapped: UnifiedLessonItem[] = officialLessons.map(l => {
        const disc = String(l['Matéria'] ?? '');
        const matchedSubj = planSubjects.find(
          s => s.officialDisciplineKey === disc || matchesDiscipline(disc, s.name),
        );
        return {
          id: l.id,
          date: l.date,
          discipline: matchedSubj?.name ?? disc,
          subjectId: matchedSubj?.id ?? '',
          type: String(l['Tipo'] ?? 'Aula'),
          timeSlot: String(l['Horário'] ?? '19:30–21:00'),
          durationMinutes: 90,
          topic: String(l['Tópico'] ?? ''),
          description: '',
          objectives: '',
          scripture: String(l['Texto bíblico-base'] ?? ''),
          prescribedReading: String(l['Leitura prescrita (índice / seção)'] ?? ''),
          activities: String(l['Roteiro da aula (90 min)'] ?? ''),
          exercises: String(l['Exercício de treinamento baseado na leitura'] ?? ''),
          guidingQuestion: String(l['Pergunta-guia'] ?? ''),
          linkedBookIds: [],
          isOfficial: true,
          raw: l,
        };
      });
      return [...officialMapped, ...customList].sort((a, b) => a.date.localeCompare(b.date));
    }

    return customList.sort((a, b) => a.date.localeCompare(b.date));
  }, [activePlan.id, activePlan.origin, customLessons, planSubjects]);

  // Active plan assignments
  const planAssignments = useMemo<UnifiedAssignmentItem[]>(() => {
    const subjectById = new Map(planSubjects.map(s => [s.id, s]));
    const customList: UnifiedAssignmentItem[] = customAssignments
      .filter(a => !a.deletedAt && !a.archived && a.academicPlanId === activePlan.id)
      .map(a => ({
        id: a.id,
        date: a.date,
        discipline: subjectById.get(a.subjectId)?.name ?? a.disciplineName,
        subjectId: a.subjectId,
        title: a.title,
        weight: a.weight,
        description: a.description,
        isOfficial: false,
      }));

    if (activePlan.origin === 'official_2027') {
      const officialMapped: UnifiedAssignmentItem[] = officialAssignments.map(a => {
        const disc = String(a['Matéria'] ?? '');
        const matchedSubj = planSubjects.find(
          s => s.officialDisciplineKey === disc || matchesDiscipline(disc, s.name),
        );
        return {
          id: a.id,
          date: a.date,
          discipline: matchedSubj?.name ?? disc,
          subjectId: matchedSubj?.id ?? '',
          title: String(a['Entrega ou avaliação'] ?? ''),
          weight: String(a['Modelo (aba Modelos)'] ?? ''),
          description: String(a['Critério'] ?? ''),
          isOfficial: true,
        };
      });
      return [...officialMapped, ...customList].sort((a, b) => a.date.localeCompare(b.date));
    }

    return customList.sort((a, b) => a.date.localeCompare(b.date));
  }, [activePlan.id, activePlan.origin, customAssignments, planSubjects]);

  // Active plan devotionals (365 official when enabled on plan, 0 otherwise)
  const planDevotionals = useMemo<typeof officialDevotionals>(() => {
    if (!activePlan.includeOfficialDevotionals) return [];
    if (activePlan.year === 2027) return officialDevotionals;
    return officialDevotionals.map(d => ({
      ...d,
      date: shiftIsoDateToYear(d.date, activePlan.year, 'keep_month_day') || d.date,
    }));
  }, [activePlan.includeOfficialDevotionals, activePlan.year]);

  // Active plan books for analytics denominators
  const planBooksForAnalytics = useMemo(() => {
    const linkedIds = new Set(
      subjectBooks
        .filter(sb => !sb.deletedAt && sb.academicPlanId === activePlan.id)
        .map(sb => sb.bookId),
    );
    if (activePlan.origin === 'official_2027') {
      return catalogBooks
        .filter(b => !b.archived && (b.isOfficial || linkedIds.has(b.id)))
        .map(b => ({ id: b.id, discipline: b.disciplineLabel }));
    }
    return catalogBooks
      .filter(b => !b.archived && linkedIds.has(b.id))
      .map(b => ({ id: b.id, discipline: b.disciplineLabel }));
  }, [activePlan.id, activePlan.origin, catalogBooks, subjectBooks]);

  // Real dynamic analytics for the active plan (Zero hardcoded 261/365/109/38!)
  const analytics = useMemo(
    () =>
      computeRealAnalytics({
        lessons: planLessons.map(l => ({
          id: l.id,
          date: l.date,
          discipline: l.discipline,
          type: l.type,
        })),
        totalDevotionals: planDevotionals.length,
        devotionalIds: planDevotionals.map(d => d.id),
        assignments: planAssignments.map(a => ({ id: a.id, date: a.date })),
        books: planBooksForAnalytics,
        records,
        studySessions,
        flashcards,
        quizAttempts,
        notes,
        todayIso: todayISO(),
        weeklyGoalMinutes: Math.max(60, Math.round((activePlan.weeklyHoursGoal || prefs.weeklyHoursGoal) * 60)),
        planStartDate: activePlan.startDate,
      }),
    [
      planLessons,
      planDevotionals,
      planAssignments,
      planBooksForAnalytics,
      records,
      studySessions,
      flashcards,
      quizAttempts,
      notes,
      activePlan.weeklyHoursGoal,
      activePlan.startDate,
      prefs.weeklyHoursGoal,
    ],
  );

  const nextLesson = useMemo(
    () => planLessons.find(l => l.date >= todayISO()) ?? planLessons[0],
    [planLessons],
  );
  const todayDevotional = useMemo(
    () =>
      planDevotionals.find(d => d.date === todayISO()) ??
      planDevotionals.find(d => d.date >= todayISO()) ??
      planDevotionals[0],
    [planDevotionals],
  );

  // Derive 9-state visual CloudSyncVisualState (RF02 / v4.5 — sem falso positivo de sincronizado!)
  const syncVisualState: CloudSyncVisualState = useMemo(() => {
    if (!cloudConfigured) return 'unconfigured';
    if (!authUser) return 'local';
    if (syncStatusOverride === 'syncing') return 'syncing';
    if (!isOnline) return 'offline';
    if (syncStatusOverride === 'error') return 'error';
    if (syncStatusOverride === 'partial') return 'partial';
    if ((outboxAudit?.erroredCount ?? 0) > 0 && pendingOutboxCount > 0) return 'partial';
    if (pendingOutboxCount > 0) return 'pending';
    if (syncStatusOverride === 'synced' || prefs.lastSyncedAt) return 'synced';
    return 'connected';
  }, [authUser, isOnline, outboxAudit?.erroredCount, pendingOutboxCount, prefs.lastSyncedAt, syncStatusOverride]);

  const latestSyncDepsRef = useRef({
    authUser,
    isOnline,
    prefs,
    refreshAllData,
    updatePrefs,
  });
  latestSyncDepsRef.current = { authUser, isOnline, prefs, refreshAllData, updatePrefs };

  // Instancia único SyncCoordinator com mutex single-flight, backoff exato, epoch de conta e BroadcastChannel
  useEffect(() => {
    const coordinator = new SyncCoordinator<SyncCoordinatorRunOutcome>(
      async ({ userId, reason, resetBackoff, isCancelled }) => {
        const { authUser: activeUser, isOnline: onlineNow, prefs: curPrefs, refreshAllData: reload, updatePrefs: patchPrefs } =
          latestSyncDepsRef.current;

        if (!activeUser || activeUser.id !== userId || !supabase) {
          return { status: 'cancelled', nextRetryAt: null };
        }
        if (!onlineNow) {
          setSyncMessage('Sem conexão com a internet. Suas alterações estão salvas na fila offline.');
          return { status: 'offline', nextRetryAt: null };
        }

        setSyncBusy(true);
        setSyncProgressInfo(null);
        setSyncStatusOverride('syncing');
        setSyncMessage('Sincronizando planos, disciplinas, biblioteca e progresso com a nuvem…');

        try {
          const result = await syncProgress(
            userId,
            {
              displayName: curPrefs.displayName,
              activePlanId: curPrefs.activePlanId,
              autoSync: curPrefs.autoSync,
              allowPrivateNotesSync: curPrefs.allowPrivateNotesSync,
              allowJournalSync: curPrefs.allowJournalSync,
              updatedAt: curPrefs.updatedAt,
            },
            activeUser,
            {
              resetBackoff,
              isManual: reason === 'manual',
              isCancelled,
              onProgress: (event) => {
                if (!isCancelled()) {
                  setSyncProgressInfo(event);
                  setSyncMessage(event.message);
                }
              },
            },
          );

          if (isCancelled() || result.status === 'cancelled') {
            return { status: 'cancelled', nextRetryAt: null };
          }

          setLastSyncReport(result);
          setOutboxAudit(result.outboxAudit);
          setPendingOutboxCount(result.pendingRemaining);

          // SÓ atualiza `lastSyncedAt` e exibe mensagem final de sucesso quando 100% da sincronização foi concluída sem pendências ou erros!
          if (result.completedFullSync) {
            await patchPrefs({
              ...(result.profilePatch ?? {}),
              lastSyncedAt: result.completedAt,
              lastSyncError: null,
            });
            await reload();
            setSyncStatusOverride('synced');
            setSyncMessage(
              'Seus dados estão sincronizados. Você pode continuar seus estudos em outro dispositivo utilizando a mesma conta Google.',
            );
            setToast(
              result.recoveredCount > 0
                ? `${result.recoveredCount} registro(s) recuperado(s) e sincronizado(s) com sucesso.`
                : 'Seus dados estão sincronizados.',
            );
          } else if (result.status === 'partial') {
            if (result.profilePatch) {
              await patchPrefs({
                ...result.profilePatch,
                lastSyncError: result.errors[0]?.message ?? null,
              });
            }
            await reload();
            setSyncStatusOverride('partial');
            const schemaAlert =
              result.schemaProbe && !result.schemaProbe.available
                ? ` Verificação de schema: ${result.schemaProbe.message}`
                : '';
            setSyncMessage(
              `Sincronização parcial: ${result.pushed} enviado(s), ${result.pulled} recebido(s), ${result.pendingRemaining} pendente(s) e ${result.failedCount} erro(s).${schemaAlert} Abra "Detalhes dos erros" para ver a causa exata.`,
            );
          } else {
            await patchPrefs({
              lastSyncError: result.errors[0]?.message ?? 'Falha na sincronização com a nuvem.',
            });
            await reload();
            setSyncStatusOverride('error');
            setSyncMessage(
              result.errors[0]?.message || 'Não foi possível concluir a sincronização agora.',
            );
          }

          return {
            status: result.status,
            nextRetryAt: result.earliestNextRetryAt,
          };
        } catch (e) {
          if (isCancelled()) {
            return { status: 'cancelled', nextRetryAt: null };
          }
          const msg = e instanceof Error ? e.message : 'Não foi possível sincronizar agora.';
          setSyncStatusOverride('error');
          setSyncMessage(msg);
          return { status: 'error', nextRetryAt: null };
        } finally {
          if (!isCancelled()) {
            setSyncBusy(false);
            setSyncProgressInfo(null);
          }
        }
      },
      {
        debounceMs: 2000,
        onCrossTabSynced: () => {
          void latestSyncDepsRef.current.refreshAllData();
        },
      },
    );

    syncCoordinatorRef.current = coordinator;
    return () => {
      coordinator.dispose();
      syncCoordinatorRef.current = null;
    };
  }, []);

  // Sincroniza usuário ativo no coordinator (cancela execuções antigas imediatamente ao sair ou trocar conta)
  useEffect(() => {
    syncCoordinatorRef.current?.setActiveUser(authUser?.id ?? null);
  }, [authUser?.id]);

  // Cloud sync execution (RF02 / v4.5 — single-flight via SyncCoordinator)
  const performSync = useCallback(
    async (options?: { resetBackoff?: boolean }) => {
      if (!authUser || !supabase) {
        setSyncDialogOpen(true);
        return;
      }
      if (!isOnline) {
        setSyncMessage('Sem conexão com a internet. Suas alterações estão salvas na fila offline.');
        return;
      }
      syncCoordinatorRef.current?.setActiveUser(authUser.id);
      await syncCoordinatorRef.current?.trigger(authUser.id, 'manual', {
        resetBackoff: Boolean(options?.resetBackoff),
      });
    },
    [authUser, isOnline],
  );

  // Automatic initial pull/push once per authenticated user when no guest migration choice is pending
  useEffect(() => {
    if (!authUser || !supabase || !isOnline || !prefsHydrated || guestMigration) return;
    if (initialSyncedUserRef.current === authUser.id) return;
    initialSyncedUserRef.current = authUser.id;
    syncCoordinatorRef.current?.setActiveUser(authUser.id);
    void syncCoordinatorRef.current?.trigger(authUser.id, 'initial_login');
  }, [authUser, isOnline, prefsHydrated, guestMigration]);

  // Auto-sync ONLY on real offline -> online transition (eliminando o loop infinito de retry!)
  useEffect(() => {
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = isOnline;
    if (!wasOnline && isOnline && authUser && supabase && prefs.autoSync) {
      syncCoordinatorRef.current?.setActiveUser(authUser.id);
      void syncCoordinatorRef.current?.trigger(authUser.id, 'reconnect');
    }
  }, [isOnline, authUser, prefs.autoSync]);

  const scheduleAutoSync = useCallback(() => {
    if (!authUser || !supabase || !prefs.autoSync || !isOnline) return;
    syncCoordinatorRef.current?.setActiveUser(authUser.id);
    syncCoordinatorRef.current?.scheduleMutationSync(authUser.id);
  }, [authUser, prefs.autoSync, isOnline]);

  // Save plan-scoped progress record + enqueue Outbox
  const update = useCallback(
    async (type: EntityType, id: string, payload: ProgressPayload) => {
      const targetPlanId = type === 'book' ? OFFICIAL_PLAN_2027_ID : activePlan.id;
      await saveRecord(type, id, payload, scope, targetPlanId);
      await refreshAllData();
      setToast('Progresso salvo localmente.');
      scheduleAutoSync();
    },
    [activePlan.id, scope, refreshAllData, scheduleAutoSync],
  );

  // ============================================================================
  // RF01 & RF02 — Google Auth & Guest Migration Handlers
  // ============================================================================
  const handleSignInGoogle = useCallback(async (switchAccount = false) => {
    setAuthLoading(true);
    setOauthErrorNotice('');
    setSyncMessage('Conectando à sua conta Google...');
    setToast('Conectando à sua conta Google...');
    try {
      await signInWithGoogle({ switchAccount });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Não foi possível conectar com o Google.';
      setOauthErrorNotice(message);
      setSyncStatusOverride('error');
      setSyncMessage(message);
      setToast(message);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOutAccount();
      setAuthUser(null);
      setGuestMigration(null);
      setSyncStatusOverride('idle');
      setSyncMessage('Conta desconectada. Seus dados locais permanecem preservados neste dispositivo.');
      setToast('Sessão encerrada com segurança.');
    } catch (e) {
      setSyncStatusOverride('error');
      setSyncMessage(e instanceof Error ? e.message : 'Falha ao desconectar conta.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleMigrateGuest = useCallback(
    async (strategy: 'merge' | 'keep_remote_only') => {
      if (!authUser) return;
      setSyncBusy(true);
      try {
        const res = await migrateGuestDataToAccount(authUser.id, strategy);
        setGuestMigration(null);
        await refreshAllData();
        if (strategy === 'merge') {
          setToast(
            res.alreadyMigrated
              ? 'Os dados locais já haviam sido mesclados com sua conta.'
              : `${res.migratedCount} registro(s) mesclados${res.skippedDuplicates > 0 ? ` (${res.skippedDuplicates} duplicata(s) evitada(s))` : ''}.`,
          );
        } else {
          setToast('Mantendo os dados da conta na nuvem.');
        }
        if (isOnline) {
          await performSync({ resetBackoff: true });
        }
      } catch (e) {
        setSyncStatusOverride('error');
        setSyncMessage(e instanceof Error ? e.message : 'Erro ao migrar dados locais.');
      } finally {
        setSyncBusy(false);
      }
    },
    [authUser, isOnline, performSync, refreshAllData],
  );

  const deleteAccount = useCallback(async () => {
    if (!authUser || !supabase) return;
    setSyncBusy(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: true } });
      if (error) throw error;
      await deleteScopeRecords(authUser.id);
      await supabase.auth.signOut();
      setAuthUser(null);
      setSyncStatusOverride('idle');
      setToast('Conta e registros sincronizados excluídos.');
    } catch (e) {
      setSyncStatusOverride('error');
      setSyncMessage(e instanceof Error ? e.message : 'Não foi possível excluir a conta.');
    } finally {
      setSyncBusy(false);
    }
  }, [authUser]);

  // ============================================================================
  // RF03 — Multi-Year Academic Plan CRUD
  // ============================================================================
  const handleActivatePlan = useCallback(
    async (planId: string) => {
      setSelectedDiscipline(null);
      await updatePrefs({ activePlanId: planId });
      const target = plans.find(p => p.id === planId);
      if (target) setToast(`Plano ativo alterado para ${target.title} (${target.year}).`);
    },
    [plans, updatePrefs],
  );

  const handleCreatePlan = useCallback(
    async (input: CreateOrDuplicatePlanInput) => {
      const now = new Date().toISOString();
      if (input.mode === 'empty') {
        const newPlan: AcademicPlanRecord = {
          id: generateUuid(),
          scope,
          year: input.year,
          title: input.title,
          description: input.description,
          startDate: input.startDate,
          endDate: input.endDate,
          weeklyHoursGoal: input.weeklyHoursGoal,
          weeklyLessonsGoal: input.weeklyLessonsGoal,
          origin: 'empty',
          sourcePlanId: null,
          status: 'active',
          includeOfficialDevotionals: input.copyDevotionals,
          createdAt: now,
          updatedAt: now,
          version: 1,
          deletedAt: null,
        };
        await db.academicPlans.put(newPlan);
        await enqueueSyncOutbox(scope, 'academic_plan', newPlan.id, 'upsert');
        await updatePrefs({ activePlanId: newPlan.id });
        await refreshAllData();
        setToast(`Plano "${newPlan.title}" criado e ativado!`);
        scheduleAutoSync();
        return;
      }

      // Template official or duplicate existing plan (NEVER copies progress, grades, or sessions!)
      const sourceId =
        input.mode === 'template_official'
          ? OFFICIAL_PLAN_2027_ID
          : input.sourcePlanId || OFFICIAL_PLAN_2027_ID;
      const sourcePlan = plans.find(p => p.id === sourceId) ?? createOfficial2027Plan(scope);
      const sourceSubjects = allSubjects.filter(s => !s.deletedAt && s.academicPlanId === sourceId);
      const sourceCrossRefs = subjectBooks.filter(sb => !sb.deletedAt && sb.academicPlanId === sourceId);

      // Build source lessons list (including official 2027 if duplicating from official_2027)
      let sourceLessonList: CustomLessonRecord[] = customLessons.filter(
        l => !l.deletedAt && !l.archived && l.academicPlanId === sourceId,
      );
      if (sourcePlan.origin === 'official_2027' && input.copyLessons) {
        const officialConverted: CustomLessonRecord[] = officialLessons.map(l => {
          const disc = String(l['Matéria'] ?? '');
          const matchedSubj = sourceSubjects.find(
            s => s.officialDisciplineKey === disc || matchesDiscipline(disc, s.name),
          );
          return {
            id: l.id,
            scope,
            academicPlanId: sourceId,
            subjectId: matchedSubj?.id ?? sourceSubjects[0]?.id ?? '',
            disciplineName: matchedSubj?.name ?? disc,
            title: String(l['Tópico'] ?? ''),
            date: l.date,
            timeSlot: String(l['Horário'] ?? '19:30–21:00'),
            durationMinutes: 90,
            lessonType: String(l['Tipo'] ?? 'Aula') === 'Revisão' ? 'Revisão' : 'Aula',
            description: '',
            objectives: '',
            scriptureRef: String(l['Texto bíblico-base'] ?? ''),
            linkedBookIds: [],
            prescribedReading: String(l['Leitura prescrita (índice / seção)'] ?? ''),
            activities: String(l['Roteiro da aula (90 min)'] ?? ''),
            exercises: String(l['Exercício de treinamento baseado na leitura'] ?? ''),
            guidingQuestion: String(l['Pergunta-guia'] ?? ''),
            archived: false,
            origin: 'official_copy',
            createdAt: now,
            updatedAt: now,
            version: 1,
            deletedAt: null,
          };
        });
        sourceLessonList = [...officialConverted, ...sourceLessonList];
      }

      let sourceAssignmentList: CustomAssignmentRecord[] = customAssignments.filter(
        a => !a.deletedAt && !a.archived && a.academicPlanId === sourceId,
      );
      if (sourcePlan.origin === 'official_2027' && input.copyAssignments) {
        const officialAssignConverted: CustomAssignmentRecord[] = officialAssignments.map(a => {
          const disc = String(a['Matéria'] ?? '');
          const matchedSubj = sourceSubjects.find(
            s => s.officialDisciplineKey === disc || matchesDiscipline(disc, s.name),
          );
          return {
            id: a.id,
            scope,
            academicPlanId: sourceId,
            subjectId: matchedSubj?.id ?? sourceSubjects[0]?.id ?? '',
            disciplineName: matchedSubj?.name ?? disc,
            title: String(a['Entrega ou avaliação'] ?? ''),
            date: a.date,
            weight: String(a['Modelo (aba Modelos)'] ?? ''),
            description: String(a['Critério'] ?? ''),
            archived: false,
            createdAt: now,
            updatedAt: now,
            version: 1,
            deletedAt: null,
          };
        });
        sourceAssignmentList = [...officialAssignConverted, ...sourceAssignmentList];
      }

      // Also include official books mapped to official subjects when copying bibliography from official_2027
      let effectiveSourceCrossRefs = sourceCrossRefs;
      if (sourcePlan.origin === 'official_2027' && input.copyBibliography) {
        const officialRefs: SubjectBookCrossRef[] = [];
        for (const s of sourceSubjects) {
          if (!s.officialDisciplineKey) continue;
          const matched = officialBooks.filter(b =>
            matchesDiscipline(String(b['Matéria'] ?? ''), s.officialDisciplineKey!),
          );
          matched.forEach((b, idx) => {
            officialRefs.push({
              id: `seed-ref-${s.id}-${b.id}`,
              scope,
              academicPlanId: sourceId,
              subjectId: s.id,
              bookId: b.id,
              readingOrder: idx + 1,
              priority: 'media',
              readingType: 'obrigatoria',
              prescribedChapters: '',
              prescribedPages: '',
              dueDate: '',
              academicNotes: String(b['Uso no plano'] ?? ''),
              readingGoal: '',
              prescribedCompleted: false,
              prescribedProgressPercent: 0,
              createdAt: now,
              updatedAt: now,
              version: 1,
              deletedAt: null,
            });
          });
        }
        effectiveSourceCrossRefs = [...officialRefs, ...sourceCrossRefs];
      }

      const bundle = buildDuplicatedPlanBundle({
        scope,
        sourcePlanId: sourcePlan.id,
        sourceSubjects,
        sourceSubjectBooks: effectiveSourceCrossRefs,
        sourceLessons: sourceLessonList,
        sourceAssignments: sourceAssignmentList,
        year: input.year,
        title: input.title,
        description: input.description,
        startDate: input.startDate,
        endDate: input.endDate,
        weeklyHoursGoal: input.weeklyHoursGoal,
        weeklyLessonsGoal: input.weeklyLessonsGoal,
        origin: input.mode === 'template_official' ? 'template_official' : 'duplicated',
        copySubjects: input.copySubjects,
        copyBibliography: input.copyBibliography,
        copyLessons: input.copyLessons,
        copyAssignments: input.copyAssignments,
        copyDevotionals: input.copyDevotionals,
        copyGoals: input.copyGoals,
        dateStrategy: input.dateStrategy,
      });

      await db.transaction(
        'rw',
        [db.academicPlans, db.subjects, db.subjectBooks, db.customLessons, db.customAssignments],
        async () => {
          await db.academicPlans.put(bundle.plan);
          if (bundle.subjects.length > 0) await db.subjects.bulkPut(bundle.subjects);
          if (bundle.subjectBooks.length > 0) await db.subjectBooks.bulkPut(bundle.subjectBooks);
          if (bundle.lessons.length > 0) await db.customLessons.bulkPut(bundle.lessons);
          if (bundle.assignments.length > 0) await db.customAssignments.bulkPut(bundle.assignments);
        },
      );

      await enqueueSyncOutbox(scope, 'academic_plan', bundle.plan.id, 'upsert');
      for (const s of bundle.subjects) await enqueueSyncOutbox(scope, 'subject', s.id, 'upsert');
      for (const sb of bundle.subjectBooks) await enqueueSyncOutbox(scope, 'subject_book', sb.id, 'upsert');
      for (const l of bundle.lessons) await enqueueSyncOutbox(scope, 'custom_lesson', l.id, 'upsert');
      for (const a of bundle.assignments) await enqueueSyncOutbox(scope, 'custom_assignment', a.id, 'upsert');

      await updatePrefs({ activePlanId: bundle.plan.id });
      await refreshAllData();
      setToast(`Plano "${bundle.plan.title}" criado com progresso zerado e ativado!`);
      scheduleAutoSync();
    },
    [
      scope,
      plans,
      allSubjects,
      subjectBooks,
      customLessons,
      customAssignments,
      updatePrefs,
      refreshAllData,
      scheduleAutoSync,
    ],
  );

  const handleUpdatePlan = useCallback(
    async (planId: string, patch: Partial<AcademicPlanRecord>) => {
      const existing = await db.academicPlans.get(scopedKey(scope, planId));
      if (!existing) return;
      const updated: AcademicPlanRecord = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
        version: (existing.version ?? 1) + 1,
      };
      await db.academicPlans.put(updated);
      await enqueueSyncOutbox(scope, 'academic_plan', planId, 'upsert');
      await refreshAllData();
      setToast('Plano acadêmico atualizado.');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleToggleArchivePlan = useCallback(
    async (planId: string) => {
      const existing = await db.academicPlans.get(scopedKey(scope, planId));
      if (!existing) return;
      const nextStatus = existing.status === 'archived' ? 'active' : 'archived';
      await handleUpdatePlan(planId, { status: nextStatus });
      if (nextStatus === 'archived' && activePlan.id === planId) {
        await updatePrefs({ activePlanId: OFFICIAL_PLAN_2027_ID });
      }
    },
    [activePlan.id, scope, handleUpdatePlan, updatePrefs],
  );

  const handleDeletePlan = useCallback(
    async (planId: string) => {
      if (planId === OFFICIAL_PLAN_2027_ID) return;
      const existing = await db.academicPlans.get(scopedKey(scope, planId));
      if (!existing) return;
      const now = new Date().toISOString();
      await db.academicPlans.put({
        ...existing,
        deletedAt: now,
        updatedAt: now,
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'academic_plan', planId, 'delete');
      if (activePlan.id === planId) {
        await updatePrefs({ activePlanId: OFFICIAL_PLAN_2027_ID });
      }
      await refreshAllData();
      setToast('Plano acadêmico excluído.');
      scheduleAutoSync();
    },
    [activePlan.id, scope, updatePrefs, refreshAllData, scheduleAutoSync],
  );

  // ============================================================================
  // RF04 — Customizable Subjects CRUD
  // ============================================================================
  const handleCreateSubject = useCallback(
    async (values: SubjectFormValues): Promise<string> => {
      const now = new Date().toISOString();
      const id = generateUuid();
      const targetPlanId = values.academicPlanId || activePlan.id;
      const maxOrder = allSubjects
        .filter(s => s.academicPlanId === targetPlanId && !s.deletedAt)
        .reduce((acc, s) => Math.max(acc, s.sortOrder), 0);

      const created: SubjectRecord = {
        id,
        scope,
        academicPlanId: targetPlanId,
        name: values.name,
        description: values.description,
        knowledgeArea: values.knowledgeArea,
        plannedHours: values.plannedHours,
        learningObjectives: values.learningObjectives,
        color: values.color,
        iconKey: values.iconKey,
        sortOrder: maxOrder + 1,
        origin: 'custom',
        officialDisciplineKey: null,
        status: 'active',
        createdAt: now,
        updatedAt: now,
        version: 1,
        deletedAt: null,
      };
      await db.subjects.put(created);
      await enqueueSyncOutbox(scope, 'subject', id, 'upsert');
      await refreshAllData();
      setToast(`Disciplina "${values.name}" criada.`);
      scheduleAutoSync();
      return id;
    },
    [activePlan.id, allSubjects, scope, refreshAllData, scheduleAutoSync],
  );

  const handleUpdateSubject = useCallback(
    async (subjectId: string, values: SubjectFormValues) => {
      const existing = await db.subjects.get(scopedKey(scope, subjectId));
      if (!existing) return;
      await db.subjects.put({
        ...existing,
        name: values.name,
        description: values.description,
        knowledgeArea: values.knowledgeArea,
        plannedHours: values.plannedHours,
        learningObjectives: values.learningObjectives,
        color: values.color,
        iconKey: values.iconKey,
        updatedAt: new Date().toISOString(),
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'subject', subjectId, 'upsert');
      await refreshAllData();
      setToast('Disciplina atualizada.');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleReorderSubject = useCallback(
    async (subjectId: string, direction: 'up' | 'down') => {
      const sorted = [...planSubjects].filter(s => !s.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sorted.findIndex(s => s.id === subjectId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
      const a = sorted[idx];
      const b = sorted[swapIdx];
      const now = new Date().toISOString();
      await db.subjects.bulkPut([
        { ...a, sortOrder: b.sortOrder, updatedAt: now, version: (a.version ?? 1) + 1 },
        { ...b, sortOrder: a.sortOrder, updatedAt: now, version: (b.version ?? 1) + 1 },
      ]);
      await enqueueSyncOutbox(scope, 'subject', a.id, 'upsert');
      await enqueueSyncOutbox(scope, 'subject', b.id, 'upsert');
      await refreshAllData();
      scheduleAutoSync();
    },
    [planSubjects, scope, refreshAllData, scheduleAutoSync],
  );

  const handleToggleArchiveSubject = useCallback(
    async (subjectId: string) => {
      const existing = await db.subjects.get(scopedKey(scope, subjectId));
      if (!existing) return;
      const nextStatus = existing.status === 'archived' ? 'active' : 'archived';
      await db.subjects.put({
        ...existing,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'subject', subjectId, 'upsert');
      await refreshAllData();
      setToast(nextStatus === 'archived' ? 'Disciplina arquivada.' : 'Disciplina reativada.');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleDeleteSubject = useCallback(
    async (subjectId: string) => {
      const existing = await db.subjects.get(scopedKey(scope, subjectId));
      if (!existing) return;
      const now = new Date().toISOString();
      await db.subjects.put({
        ...existing,
        deletedAt: now,
        updatedAt: now,
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'subject', subjectId, 'delete');
      // Soft-delete M:N links only (NEVER deletes books from the library!)
      const linked = subjectBooks.filter(sb => sb.subjectId === subjectId && !sb.deletedAt);
      for (const ref of linked) {
        await db.subjectBooks.put({
          ...ref,
          deletedAt: now,
          updatedAt: now,
          version: (ref.version ?? 1) + 1,
        });
        await enqueueSyncOutbox(scope, 'subject_book', ref.id, 'delete');
      }
      if (selectedDiscipline === subjectId || selectedDiscipline === existing.name) {
        setSelectedDiscipline(null);
      }
      await refreshAllData();
      setToast('Disciplina excluída. Os livros permanecem preservados na biblioteca.');
      scheduleAutoSync();
    },
    [subjectBooks, selectedDiscipline, scope, refreshAllData, scheduleAutoSync],
  );

  // ============================================================================
  // RF05 & RF06 — Dynamic Library CRUD & M:N Subject-Book Associations
  // ============================================================================
  const handleLinkBookToSubject = useCallback(
    async (
      subjectId: string,
      bookId: string,
      config: {
        readingType: SubjectBookReadingType;
        priority: SubjectBookPriority;
        prescribedChapters: string;
        prescribedPages: string;
        dueDate: string;
        readingGoal: string;
      },
    ) => {
      const subj = allSubjects.find(s => s.id === subjectId);
      const targetPlanId = subj?.academicPlanId ?? activePlan.id;
      const existing = subjectBooks.find(
        sb => !sb.deletedAt && sb.subjectId === subjectId && sb.bookId === bookId,
      );
      if (existing) {
        setToast('Este livro já está associado a esta disciplina.');
        return;
      }
      const now = new Date().toISOString();
      const id = generateUuid();
      const currentCount = subjectBooks.filter(sb => !sb.deletedAt && sb.subjectId === subjectId).length;
      const crossRef: SubjectBookCrossRef = {
        id,
        scope,
        academicPlanId: targetPlanId,
        subjectId,
        bookId,
        readingOrder: currentCount + 1,
        priority: config.priority,
        readingType: config.readingType,
        prescribedChapters: config.prescribedChapters,
        prescribedPages: config.prescribedPages,
        dueDate: config.dueDate,
        academicNotes: '',
        readingGoal: config.readingGoal,
        prescribedCompleted: false,
        prescribedProgressPercent: 0,
        createdAt: now,
        updatedAt: now,
        version: 1,
        deletedAt: null,
      };
      await db.subjectBooks.put(crossRef);
      await enqueueSyncOutbox(scope, 'subject_book', id, 'upsert');
      await refreshAllData();
      setToast('Livro associado à disciplina.');
      scheduleAutoSync();
    },
    [activePlan.id, allSubjects, subjectBooks, scope, refreshAllData, scheduleAutoSync],
  );

  const handleUnlinkBookFromSubject = useCallback(
    async (crossRefId: string) => {
      const existing = await db.subjectBooks.get(scopedKey(scope, crossRefId));
      if (!existing) return;
      const now = new Date().toISOString();
      await db.subjectBooks.put({
        ...existing,
        deletedAt: now,
        updatedAt: now,
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'subject_book', crossRefId, 'delete');
      await refreshAllData();
      setToast('Livro desvinculado da disciplina (preservado na biblioteca).');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleUpdateReadingPlan = useCallback(
    async (crossRefId: string, values: ReadingPlanFormValues) => {
      const existing = await db.subjectBooks.get(scopedKey(scope, crossRefId));
      if (!existing) return;
      await db.subjectBooks.put({
        ...existing,
        readingOrder: values.readingOrder,
        priority: values.priority,
        readingType: values.readingType,
        prescribedChapters: values.prescribedChapters,
        prescribedPages: values.prescribedPages,
        dueDate: values.dueDate,
        academicNotes: values.academicNotes,
        readingGoal: values.readingGoal,
        prescribedCompleted: values.prescribedCompleted,
        prescribedProgressPercent: values.prescribedProgressPercent,
        updatedAt: new Date().toISOString(),
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'subject_book', crossRefId, 'upsert');
      await refreshAllData();
      setToast('Planejamento de leitura atualizado.');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleCreateBook = useCallback(
    async (values: BookFormSubmitValues): Promise<string> => {
      const now = new Date().toISOString();
      const id = generateUuid();
      const newBook: BookRecord = {
        id,
        scope,
        title: values.title,
        author: values.author,
        publisher: values.publisher,
        edition: values.edition,
        publicationYear: values.publicationYear,
        isbn: values.isbn,
        totalPages: values.totalPages,
        language: values.language,
        category: values.category,
        format: values.format ?? 'Físico',
        description: values.description,
        coverUrl: values.coverUrl,
        referenceUrl: values.referenceUrl,
        notes: values.notes,
        technicalMetadata: values.technicalMetadata ?? {},
        formats: [],
        kindleStatus: '',
        physicalNote: '',
        chapters: values.chapters,
        readingStatus: values.readingStatus ?? 'Não iniciado',
        pagesRead: values.pagesRead ?? null,
        chaptersCompleted: values.chaptersCompleted ?? 0,
        startedAt:
          values.readingStatus === 'Em andamento' || values.readingStatus === 'Concluído' ? todayISO() : null,
        completedAt: values.readingStatus === 'Concluído' ? todayISO() : null,
        readingHistory: [],
        favorite: false,
        archived: false,
        origin: 'custom',
        officialBookId: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
        deletedAt: null,
      };
      await db.customBooks.put(newBook);
      await enqueueSyncOutbox(scope, 'book', id, 'upsert');

      if (values.associateSubjectId) {
        const subj = allSubjects.find(s => s.id === values.associateSubjectId);
        const refId = generateUuid();
        await db.subjectBooks.put({
          id: refId,
          scope,
          academicPlanId: subj?.academicPlanId ?? activePlan.id,
          subjectId: values.associateSubjectId,
          bookId: id,
          readingOrder: 1,
          priority: 'media',
          readingType: 'obrigatoria',
          prescribedChapters: '',
          prescribedPages: '',
          dueDate: '',
          academicNotes: '',
          readingGoal: '',
          prescribedCompleted: false,
          prescribedProgressPercent: 0,
          createdAt: now,
          updatedAt: now,
          version: 1,
          deletedAt: null,
        });
        await enqueueSyncOutbox(scope, 'subject_book', refId, 'upsert');
      }

      await refreshAllData();
      setToast(`Livro "${values.title}" adicionado à biblioteca.`);
      scheduleAutoSync();
      return id;
    },
    [activePlan.id, allSubjects, scope, refreshAllData, scheduleAutoSync],
  );

  const handleCreateBookAndLink = useCallback(
    async (subjectId: string, values: BookFormSubmitValues) => {
      await handleCreateBook({ ...values, associateSubjectId: subjectId });
    },
    [handleCreateBook],
  );

  const handleUpdateBook = useCallback(
    async (book: UnifiedBookItem, values: BookFormSubmitValues) => {
      const now = new Date().toISOString();
      const existing = book.isOfficial
        ? customBooks.find(b => b.origin === 'official_override' && b.officialBookId === book.id)
        : await db.customBooks.get(scopedKey(scope, book.id));

      const recordId = existing?.id ?? (book.isOfficial ? `ov-${scope}-${book.id}` : book.id);
      const updated: BookRecord = {
        id: recordId,
        scope,
        title: values.title,
        author: values.author,
        publisher: values.publisher,
        edition: values.edition,
        publicationYear: values.publicationYear,
        isbn: values.isbn,
        totalPages: values.totalPages,
        language: values.language,
        category: values.category,
        format: values.format ?? existing?.format ?? book.format ?? 'Físico',
        description: values.description,
        coverUrl: values.coverUrl,
        referenceUrl: values.referenceUrl,
        notes: values.notes,
        technicalMetadata: values.technicalMetadata ?? existing?.technicalMetadata ?? {},
        formats: existing?.formats ?? book.formats ?? [],
        kindleStatus: existing?.kindleStatus ?? book.kindleStatus ?? '',
        physicalNote: existing?.physicalNote ?? book.physicalNote ?? '',
        chapters: values.chapters,
        readingStatus: values.readingStatus ?? existing?.readingStatus ?? book.readingStatus,
        pagesRead: values.pagesRead !== undefined ? values.pagesRead : (existing?.pagesRead ?? book.pagesRead),
        chaptersCompleted:
          values.chaptersCompleted !== undefined
            ? values.chaptersCompleted
            : (existing?.chaptersCompleted ?? book.chaptersCompleted),
        startedAt:
          existing?.startedAt ??
          book.startedAt ??
          (values.readingStatus === 'Em andamento' || values.readingStatus === 'Concluído' ? todayISO() : null),
        completedAt:
          values.readingStatus === 'Concluído' ? (existing?.completedAt ?? todayISO()) : (existing?.completedAt ?? book.completedAt),
        readingHistory: existing?.readingHistory ?? book.readingHistory,
        favorite: existing?.favorite ?? book.favorite,
        archived: existing?.archived ?? book.archived,
        origin: book.isOfficial ? 'official_override' : 'custom',
        officialBookId: book.isOfficial ? book.id : null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        version: (existing?.version ?? 0) + 1,
        deletedAt: null,
      };
      await db.customBooks.put(updated);
      await enqueueSyncOutbox(scope, 'book', recordId, 'upsert');
      await refreshAllData();
      setToast('Dados do livro atualizados.');
      scheduleAutoSync();
    },
    [customBooks, scope, refreshAllData, scheduleAutoSync],
  );

  const handleUpdateBookProgress = useCallback(
    async (
      book: UnifiedBookItem,
      patch: {
        readingStatus: BookReadingStatus;
        pagesRead: number | null;
        chaptersCompleted: number;
        note?: string;
      },
    ) => {
      const now = new Date().toISOString();
      const existing = book.isOfficial
        ? customBooks.find(b => b.origin === 'official_override' && b.officialBookId === book.id)
        : await db.customBooks.get(scopedKey(scope, book.id));
      const recordId = existing?.id ?? (book.isOfficial ? `ov-${scope}-${book.id}` : book.id);

      const historyEntry = {
        date: todayISO(),
        pagesRead: patch.pagesRead,
        chaptersCompleted: patch.chaptersCompleted,
        note: patch.note?.trim() || `Status: ${patch.readingStatus}`,
      };

      const nextRecord: BookRecord = {
        id: recordId,
        scope,
        title: existing?.title ?? book.title,
        author: existing?.author ?? book.author,
        publisher: existing?.publisher ?? book.publisher,
        edition: existing?.edition ?? book.edition,
        publicationYear: existing?.publicationYear ?? book.publicationYear,
        isbn: existing?.isbn ?? book.isbn,
        totalPages: existing?.totalPages ?? book.totalPages,
        language: existing?.language ?? book.language,
        category: existing?.category ?? book.category,
        format: existing?.format ?? book.format ?? 'Físico',
        description: existing?.description ?? book.description,
        coverUrl: existing?.coverUrl ?? book.coverUrl,
        referenceUrl: existing?.referenceUrl ?? book.referenceUrl,
        notes: existing?.notes ?? book.notes,
        chapters: existing?.chapters ?? book.chapters,
        readingStatus: patch.readingStatus,
        pagesRead: patch.pagesRead,
        chaptersCompleted: patch.chaptersCompleted,
        startedAt:
          existing?.startedAt ??
          (patch.readingStatus === 'Em andamento' || patch.readingStatus === 'Concluído' ? todayISO() : null),
        completedAt: patch.readingStatus === 'Concluído' ? todayISO() : null,
        readingHistory: [historyEntry, ...(existing?.readingHistory ?? book.readingHistory)].slice(0, 30),
        favorite: existing?.favorite ?? book.favorite,
        archived: existing?.archived ?? book.archived,
        origin: book.isOfficial ? 'official_override' : 'custom',
        officialBookId: book.isOfficial ? book.id : null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        version: (existing?.version ?? 0) + 1,
        deletedAt: null,
      };
      await db.customBooks.put(nextRecord);
      await enqueueSyncOutbox(scope, 'book', recordId, 'upsert');
      // Also mirror status into records for analytics consistency
      await saveRecord(
        'book',
        book.id,
        {
          status: patch.readingStatus,
          progressPercent:
            patch.readingStatus === 'Concluído'
              ? 100
              : patch.pagesRead !== null && book.totalPages
                ? Math.min(100, Math.round((patch.pagesRead / book.totalPages) * 100))
                : undefined,
        },
        scope,
        OFFICIAL_PLAN_2027_ID,
      );
      await refreshAllData();
      setToast('Progresso de leitura registrado.');
      scheduleAutoSync();
    },
    [customBooks, scope, refreshAllData, scheduleAutoSync],
  );

  const handleToggleFavoriteBook = useCallback(
    async (book: UnifiedBookItem) => {
      const key = favoriteKey('book', book.id, scope);
      const existingFav = await db.favorites.get(key);
      if (existingFav) {
        await db.favorites.delete(key);
      } else {
        await db.favorites.put({
          key,
          scope,
          kind: 'book',
          targetId: book.id,
          title: book.title,
          subtitle: `${book.author} · ${book.disciplineLabel}`,
          createdAt: new Date().toISOString(),
        });
      }
      const existingCustom = book.isOfficial
        ? customBooks.find(b => b.origin === 'official_override' && b.officialBookId === book.id)
        : await db.customBooks.get(scopedKey(scope, book.id));
      if (existingCustom) {
        await db.customBooks.put({
          ...existingCustom,
          favorite: !book.favorite,
          updatedAt: new Date().toISOString(),
          version: (existingCustom.version ?? 1) + 1,
        });
        await enqueueSyncOutbox(scope, 'book', existingCustom.id, 'upsert');
      }
      await refreshAllData();
      setToast(book.favorite ? 'Removido dos favoritos.' : 'Livro favoritado.');
      scheduleAutoSync();
    },
    [customBooks, scope, refreshAllData, scheduleAutoSync],
  );

  const handleToggleArchiveBook = useCallback(
    async (book: UnifiedBookItem) => {
      const now = new Date().toISOString();
      const existing = book.isOfficial
        ? customBooks.find(b => b.origin === 'official_override' && b.officialBookId === book.id)
        : await db.customBooks.get(scopedKey(scope, book.id));
      const recordId = existing?.id ?? (book.isOfficial ? `ov-${scope}-${book.id}` : book.id);
      await db.customBooks.put({
        id: recordId,
        scope,
        title: existing?.title ?? book.title,
        author: existing?.author ?? book.author,
        publisher: existing?.publisher ?? book.publisher,
        edition: existing?.edition ?? book.edition,
        publicationYear: existing?.publicationYear ?? book.publicationYear,
        isbn: existing?.isbn ?? book.isbn,
        totalPages: existing?.totalPages ?? book.totalPages,
        language: existing?.language ?? book.language,
        category: existing?.category ?? book.category,
        format: existing?.format ?? book.format ?? 'Físico',
        description: existing?.description ?? book.description,
        coverUrl: existing?.coverUrl ?? book.coverUrl,
        referenceUrl: existing?.referenceUrl ?? book.referenceUrl,
        notes: existing?.notes ?? book.notes,
        chapters: existing?.chapters ?? book.chapters,
        readingStatus: existing?.readingStatus ?? book.readingStatus,
        pagesRead: existing?.pagesRead ?? book.pagesRead,
        chaptersCompleted: existing?.chaptersCompleted ?? book.chaptersCompleted,
        startedAt: existing?.startedAt ?? book.startedAt,
        completedAt: existing?.completedAt ?? book.completedAt,
        readingHistory: existing?.readingHistory ?? book.readingHistory,
        favorite: existing?.favorite ?? book.favorite,
        archived: !book.archived,
        origin: book.isOfficial ? 'official_override' : 'custom',
        officialBookId: book.isOfficial ? book.id : null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        version: (existing?.version ?? 0) + 1,
        deletedAt: null,
      });
      await enqueueSyncOutbox(scope, 'book', recordId, 'upsert');
      await refreshAllData();
      setToast(book.archived ? 'Livro restaurado.' : 'Livro arquivado.');
      scheduleAutoSync();
    },
    [customBooks, scope, refreshAllData, scheduleAutoSync],
  );

  const handleDeleteCustomBook = useCallback(
    async (bookId: string) => {
      const existing = await db.customBooks.get(scopedKey(scope, bookId));
      if (!existing || existing.origin !== 'custom') return;
      const now = new Date().toISOString();
      await db.customBooks.put({
        ...existing,
        deletedAt: now,
        updatedAt: now,
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'book', bookId, 'delete');
      for (const ref of subjectBooks.filter(sb => sb.bookId === bookId && !sb.deletedAt)) {
        await db.subjectBooks.put({
          ...ref,
          deletedAt: now,
          updatedAt: now,
          version: (ref.version ?? 1) + 1,
        });
        await enqueueSyncOutbox(scope, 'subject_book', ref.id, 'delete');
      }
      await refreshAllData();
      setToast('Livro pessoal excluído.');
      scheduleAutoSync();
    },
    [subjectBooks, scope, refreshAllData, scheduleAutoSync],
  );

  const handleToggleBookSubjectLink = useCallback(
    async (bookId: string, subjectId: string, academicPlanId: string) => {
      const existing = subjectBooks.find(
        sb => !sb.deletedAt && sb.bookId === bookId && sb.subjectId === subjectId,
      );
      if (existing) {
        await handleUnlinkBookFromSubject(existing.id);
      } else {
        const now = new Date().toISOString();
        const id = generateUuid();
        await db.subjectBooks.put({
          id,
          scope,
          academicPlanId,
          subjectId,
          bookId,
          readingOrder: 1,
          priority: 'media',
          readingType: 'obrigatoria',
          prescribedChapters: '',
          prescribedPages: '',
          dueDate: '',
          academicNotes: '',
          readingGoal: '',
          prescribedCompleted: false,
          prescribedProgressPercent: 0,
          createdAt: now,
          updatedAt: now,
          version: 1,
          deletedAt: null,
        });
        await enqueueSyncOutbox(scope, 'subject_book', id, 'upsert');
        await refreshAllData();
        setToast('Associação livro ↔ disciplina atualizada.');
        scheduleAutoSync();
      }
    },
    [subjectBooks, handleUnlinkBookFromSubject, scope, refreshAllData, scheduleAutoSync],
  );

  // ============================================================================
  // RF07 — Dynamic Academic Planning (Custom Lessons & Assignments)
  // ============================================================================
  const handleCreateCustomLesson = useCallback(
    async (values: CustomLessonFormValues) => {
      const subj = allSubjects.find(s => s.id === values.subjectId);
      const now = new Date().toISOString();
      const id = generateUuid();
      const lessonRec: CustomLessonRecord = {
        id,
        scope,
        academicPlanId: subj?.academicPlanId ?? activePlan.id,
        subjectId: values.subjectId,
        disciplineName: subj?.name ?? 'Geral',
        title: values.title,
        date: values.date,
        timeSlot: values.timeSlot,
        durationMinutes: values.durationMinutes,
        lessonType: values.lessonType,
        description: values.description,
        objectives: values.objectives,
        scriptureRef: values.scriptureRef,
        linkedBookIds: values.linkedBookIds,
        prescribedReading: values.prescribedReading,
        activities: values.activities,
        exercises: values.exercises,
        guidingQuestion: values.guidingQuestion,
        archived: false,
        origin: 'custom',
        createdAt: now,
        updatedAt: now,
        version: 1,
        deletedAt: null,
      };
      await db.customLessons.put(lessonRec);
      await enqueueSyncOutbox(scope, 'custom_lesson', id, 'upsert');
      await refreshAllData();
      setToast(`Aula "${values.title}" criada.`);
      scheduleAutoSync();
    },
    [activePlan.id, allSubjects, scope, refreshAllData, scheduleAutoSync],
  );

  const handleUpdateCustomLesson = useCallback(
    async (lessonId: string, values: CustomLessonFormValues) => {
      const existing = await db.customLessons.get(scopedKey(scope, lessonId));
      if (!existing) return;
      const subj = allSubjects.find(s => s.id === values.subjectId);
      await db.customLessons.put({
        ...existing,
        subjectId: values.subjectId,
        disciplineName: subj?.name ?? existing.disciplineName,
        title: values.title,
        date: values.date,
        timeSlot: values.timeSlot,
        durationMinutes: values.durationMinutes,
        lessonType: values.lessonType,
        description: values.description,
        objectives: values.objectives,
        scriptureRef: values.scriptureRef,
        linkedBookIds: values.linkedBookIds,
        prescribedReading: values.prescribedReading,
        activities: values.activities,
        exercises: values.exercises,
        guidingQuestion: values.guidingQuestion,
        updatedAt: new Date().toISOString(),
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'custom_lesson', lessonId, 'upsert');
      await refreshAllData();
      setToast('Aula atualizada.');
      scheduleAutoSync();
    },
    [allSubjects, scope, refreshAllData, scheduleAutoSync],
  );

  const handleDuplicateCustomLesson = useCallback(
    async (lesson: CustomLessonRecord) => {
      const now = new Date().toISOString();
      const id = generateUuid();
      await db.customLessons.put({
        ...lesson,
        id,
        title: `${lesson.title} (cópia)`,
        createdAt: now,
        updatedAt: now,
        version: 1,
        deletedAt: null,
      });
      await enqueueSyncOutbox(scope, 'custom_lesson', id, 'upsert');
      await refreshAllData();
      setToast('Aula duplicada.');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleArchiveCustomLesson = useCallback(
    async (lessonId: string) => {
      const existing = await db.customLessons.get(scopedKey(scope, lessonId));
      if (!existing) return;
      await db.customLessons.put({
        ...existing,
        archived: true,
        updatedAt: new Date().toISOString(),
        version: (existing.version ?? 1) + 1,
      });
      await enqueueSyncOutbox(scope, 'custom_lesson', lessonId, 'upsert');
      await refreshAllData();
      setToast('Aula arquivada.');
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  const handleCreateCustomAssignment = useCallback(
    async (values: CustomAssignmentFormValues) => {
      const subj = allSubjects.find(s => s.id === values.subjectId);
      const now = new Date().toISOString();
      const id = generateUuid();
      await db.customAssignments.put({
        id,
        scope,
        academicPlanId: subj?.academicPlanId ?? activePlan.id,
        subjectId: values.subjectId,
        disciplineName: subj?.name ?? 'Geral',
        title: values.title,
        date: values.date,
        weight: values.weight,
        description: values.description,
        archived: false,
        createdAt: now,
        updatedAt: now,
        version: 1,
        deletedAt: null,
      });
      await enqueueSyncOutbox(scope, 'custom_assignment', id, 'upsert');
      await refreshAllData();
      setToast(`Avaliação "${values.title}" criada.`);
      scheduleAutoSync();
    },
    [activePlan.id, allSubjects, scope, refreshAllData, scheduleAutoSync],
  );

  // Toggle favorite
  const toggleFavorite = useCallback(
    async (item: Omit<FavoriteItem, 'key' | 'scope' | 'createdAt'>) => {
      const key = favoriteKey(item.kind, item.targetId, scope);
      const existing = await db.favorites.get(key);
      if (existing) {
        await db.favorites.delete(key);
        await enqueueSyncOutbox(scope, 'favorite', `${item.kind}:${item.targetId}`, 'delete');
        setToast('Removido dos favoritos.');
      } else {
        const nextFav: FavoriteItem = { ...item, key, scope, createdAt: new Date().toISOString() };
        await db.favorites.put(nextFav);
        await enqueueSyncOutbox({
          scope,
          entityType: 'favorite',
          entityId: `${item.kind}:${item.targetId}`,
          payload: nextFav as unknown as Record<string, unknown>,
        });
        setToast('Adicionado aos favoritos.');
      }
      await refreshAllData();
      scheduleAutoSync();
    },
    [scope, refreshAllData, scheduleAutoSync],
  );

  // Open Reading Mode (supports BOTH official 2027 lessons AND custom multi-year lessons!)
  const openReader = useCallback(
    (type: 'lesson' | 'devotional', id: string) => {
      setReaderTarget({ type, id });
      void updatePrefs({ lastReadType: type, lastReadId: id });
    },
    [updatePrefs],
  );

  const readerItem: ReadingModeItem | null = useMemo(() => {
    if (!readerTarget) return null;
    if (readerTarget.type === 'lesson') {
      const l = planLessons.find(x => x.id === readerTarget.id);
      if (!l) return null;
      const rec = records[`lesson:${l.id}`];
      const linkedTitles = l.linkedBookIds
        .map(bid => catalogBooks.find(b => b.id === bid)?.title)
        .filter(Boolean)
        .join('; ');
      return {
        type: 'lesson',
        id: l.id,
        dateLabel: formatDate(l.date),
        eyebrow: `${l.discipline} · ${l.type}`,
        title: l.topic,
        scripture: l.scripture,
        completed: rec?.payload.status === 'Sim',
        note: rec?.payload.note ?? '',
        sections: [
          { label: 'Pergunta-guia', body: l.guidingQuestion },
          { label: 'Descrição / ementa', body: l.description },
          { label: 'Objetivos de aprendizagem', body: l.objectives },
          {
            label: 'Leitura preparatória',
            body: String(l.raw?.['Leitura preparatória (livros que você tem)'] ?? linkedTitles),
          },
          { label: 'Leitura prescrita', body: l.prescribedReading },
          { label: 'Exercício de treinamento', body: l.exercises },
          { label: 'Roteiro / atividades', body: l.activities },
          { label: 'Evidência de aprendizagem', body: String(l.raw?.['Evidência de aprendizagem'] ?? '') },
        ],
      };
    }
    const d = planDevotionals.find(x => x.id === readerTarget.id);
    if (!d) return null;
    const rec = records[`devotional:${d.id}`];
    return {
      type: 'devotional',
      id: d.id,
      dateLabel: formatDate(d.date),
      eyebrow: `Devocional · ${String(d['Bloco do mês'] ?? '')}`,
      title: String(d['Leitura bíblica anual (ordem canônica)'] ?? ''),
      scripture: String(d['Dia'] ?? ''),
      completed: Boolean(rec?.payload.completed),
      note: rec?.payload.note ?? '',
      sections: [
        { label: 'Leitura devocional', body: String(d['Leitura devocional'] ?? '') },
        { label: 'Para meditar e orar', body: String(d['Para meditar e orar'] ?? '') },
      ],
    };
  }, [readerTarget, planLessons, planDevotionals, catalogBooks, records]);

  const readerIndexInfo = useMemo(() => {
    if (!readerTarget) return { hasPrev: false, hasNext: false, prevId: '', nextId: '' };
    const list = readerTarget.type === 'lesson' ? planLessons : planDevotionals;
    const idx = list.findIndex(x => x.id === readerTarget.id);
    return {
      hasPrev: idx > 0,
      hasNext: idx >= 0 && idx < list.length - 1,
      prevId: idx > 0 ? list[idx - 1].id : '',
      nextId: idx >= 0 && idx < list.length - 1 ? list[idx + 1].id : '',
    };
  }, [readerTarget, planLessons, planDevotionals]);

  // Global search across active plan lessons, devotionals, dynamic catalog books, and subjects
  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const out: Array<{ id: string; kind: string; title: string; subtitle: string; onSelect: () => void }> = [];
    planSubjects.forEach(s => {
      if (out.length < 6 && [s.name, s.knowledgeArea, s.description].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: s.id,
          kind: 'Disciplina',
          title: s.name,
          subtitle: `${activePlan.title} · ${s.knowledgeArea || 'Personalizada'}`,
          onSelect: () => {
            setGlobalSearchOpen(false);
            setSelectedDiscipline(s.id);
            setPage('disciplines');
          },
        });
      }
    });
    planLessons.forEach(l => {
      if (out.length < 18 && [l.topic, l.discipline, l.scripture].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: l.id,
          kind: 'Aula',
          title: l.topic,
          subtitle: `${formatDate(l.date)} · ${l.discipline}`,
          onSelect: () => {
            setGlobalSearchOpen(false);
            openReader('lesson', l.id);
          },
        });
      }
    });
    planDevotionals.forEach(d => {
      if (out.length < 22 && [d['Leitura bíblica anual (ordem canônica)'], d['Leitura devocional']].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: d.id,
          kind: 'Devocional',
          title: String(d['Leitura bíblica anual (ordem canônica)'] ?? ''),
          subtitle: formatDate(d.date),
          onSelect: () => {
            setGlobalSearchOpen(false);
            openReader('devotional', d.id);
          },
        });
      }
    });
    catalogBooks.forEach(b => {
      if (out.length < 28 && [b.title, b.author, b.isbn].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: b.id,
          kind: b.isOfficial ? 'Livro oficial' : 'Meu livro',
          title: b.title,
          subtitle: b.author,
          onSelect: () => {
            setGlobalSearchOpen(false);
            setPage('library');
          },
        });
      }
    });
    return out;
  }, [globalQuery, planSubjects, activePlan.title, planLessons, planDevotionals, catalogBooks, openReader]);

  // Export & Backup handlers (now exporting v3 entities too!)
  const downloadBlob = (content: string, filename: string, mime: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportBackupJson = async () => {
    const allRecs = await allRecords(scope);
    const envelope = {
      format: 'plano-teologico-backup',
      version: 3,
      exportedAt: new Date().toISOString(),
      academicPlans: plans,
      subjects: allSubjects,
      customBooks,
      subjectBooks,
      customLessons,
      customAssignments,
      records: allRecs,
      notes,
      journal,
      studySessions: allStudySessions,
      flashcards,
      quizAttempts,
      favorites,
      highlights,
      preferences: prefs,
    };
    downloadBlob(JSON.stringify(envelope, null, 2), `plano-teologico-backup-${todayISO()}.json`, 'application/json');
    setToast('Backup JSON completo (v3) exportado.');
  };

  const exportCsv = () => {
    const csv = formatCsvReport(
      planLessons.map(l => {
        const rec = records[`lesson:${l.id}`];
        return {
          date: l.date,
          discipline: l.discipline,
          topic: l.topic,
          status: rec?.payload.status ?? 'Não',
          readingStatus: rec?.payload.readingStatus ?? 'Não iniciado',
        };
      }),
    );
    downloadBlob(csv, `plano-teologico-aulas-${activePlan.year}-${todayISO()}.csv`, 'text/csv;charset=utf-8');
    setToast('Planilha CSV exportada.');
  };

  const exportMarkdown = () => {
    const md = formatMarkdownSummary({
      displayName: prefs.displayName,
      analytics,
      notes,
      exportedAtIso: todayISO(),
    });
    downloadBlob(md, `plano-teologico-relatorio-${activePlan.year}-${todayISO()}.md`, 'text/markdown;charset=utf-8');
    setToast('Relatório Markdown exportado.');
  };

  const restoreBackupJson = async (file?: File) => {
    if (!file) return;
    setRestoreError('');
    try {
      const parsed = JSON.parse(await file.text());
      const check = validateBackupEnvelope(parsed);
      if (!check.valid) {
        setRestoreError(check.errors.join(' '));
        return;
      }
      await db.transaction(
        'rw',
        [
          db.records,
          db.notes,
          db.journal,
          db.studySessions,
          db.flashcards,
          db.academicPlans,
          db.subjects,
          db.customBooks,
          db.subjectBooks,
          db.customLessons,
          db.customAssignments,
        ],
        async () => {
          for (const p of (parsed.academicPlans ?? []) as AcademicPlanRecord[]) {
            if (p?.id && p.title) await db.academicPlans.put({ ...p, scope });
          }
          for (const s of (parsed.subjects ?? []) as SubjectRecord[]) {
            if (s?.id && s.name) await db.subjects.put({ ...s, scope });
          }
          for (const b of (parsed.customBooks ?? []) as BookRecord[]) {
            if (b?.id && b.title) await db.customBooks.put({ ...b, scope });
          }
          for (const sb of (parsed.subjectBooks ?? []) as SubjectBookCrossRef[]) {
            if (sb?.id && sb.subjectId && sb.bookId) await db.subjectBooks.put({ ...sb, scope });
          }
          for (const l of (parsed.customLessons ?? []) as CustomLessonRecord[]) {
            if (l?.id && l.title) await db.customLessons.put({ ...l, scope });
          }
          for (const a of (parsed.customAssignments ?? []) as CustomAssignmentRecord[]) {
            if (a?.id && a.title) await db.customAssignments.put({ ...a, scope });
          }
          for (const r of (parsed.records ?? []) as ProgressRecord[]) {
            if (r?.entityType && r.entityId && r.updatedAt) {
              const planId = r.academicPlanId || OFFICIAL_PLAN_2027_ID;
              const key = recordKey(r.entityType, r.entityId, scope, planId);
              const existing = await db.records.get(key);
              if (!existing || new Date(r.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
                await db.records.put({ ...r, key, scope, academicPlanId: planId, syncedAt: null });
              }
            }
          }
          for (const n of (parsed.notes ?? []) as TheologicalNote[]) {
            if (n?.id && n.title) await db.notes.put({ ...n, scope });
          }
          for (const j of (parsed.journal ?? []) as DevotionalJournalEntry[]) {
            if (j?.id && j.date) await db.journal.put({ ...j, scope });
          }
          for (const s of (parsed.studySessions ?? []) as StudySessionRecord[]) {
            if (s?.id && s.date) await db.studySessions.put({ ...s, scope });
          }
          for (const c of (parsed.flashcards ?? []) as FlashcardRecord[]) {
            if (c?.id && c.front) await db.flashcards.put({ ...c, scope });
          }
        },
      );
      await refreshAllData();
      setToast(`Backup validado e restaurado (${check.recordCount} registros).`);
    } catch (e) {
      setRestoreError(e instanceof Error ? e.message : 'Não foi possível ler o arquivo JSON.');
    }
  };

  // Grouped Sidebar Navigation with Dynamic Multi-Year Plan counts
  const sidebarGroups: SidebarGroup[] = useMemo(
    () => [
      {
        title: 'MINHA JORNADA',
        items: [
          { id: 'dashboard', label: 'Visão geral', icon: <Home size={17} /> },
          { id: 'plans', label: 'Planos acadêmicos', icon: <FolderKanban size={17} />, badge: plans.filter(p => p.status !== 'archived').length },
          { id: 'analytics', label: 'Minha evolução', icon: <TrendingUp size={17} /> },
          { id: 'calendar', label: 'Calendário', icon: <CalendarDays size={17} /> },
          { id: 'lessons', label: 'Aulas', icon: <GraduationCap size={17} />, badge: planLessons.length },
          { id: 'devotional', label: 'Devocionais', icon: <Heart size={17} />, badge: planDevotionals.length },
        ],
      },
      {
        title: 'APRENDIZAGEM',
        items: [
          { id: 'disciplines', label: 'Minhas disciplinas', icon: <Compass size={17} />, badge: activeDisciplineNames.length },
          { id: 'library', label: 'Biblioteca', icon: <LibraryBig size={17} />, badge: catalogBooks.filter(b => !b.archived).length },
          { id: 'indexes', label: 'Índices bibliográficos', icon: <BookMarked size={17} />, badge: indexes.length },
          { id: 'deliveries', label: 'Avaliações', icon: <ListChecks size={17} />, badge: planAssignments.length },
          { id: 'flashcards', label: 'Flashcards', icon: <Layers size={17} />, badge: analytics.dueFlashcardsCount || undefined },
          { id: 'quizzes', label: 'Simulados', icon: <HelpCircle size={17} /> },
          { id: 'pomodoro', label: 'Sessões de estudo', icon: <Timer size={17} /> },
        ],
      },
      {
        title: 'ESPAÇO PESSOAL',
        items: [
          { id: 'notes', label: 'Caderno teológico', icon: <NotebookPen size={17} />, badge: notes.length || undefined },
          { id: 'journal', label: 'Diário devocional', icon: <BookOpen size={17} /> },
          { id: 'favorites', label: 'Favoritos', icon: <Bookmark size={17} />, badge: favorites.length || undefined },
          { id: 'progress', label: 'Metas e progresso', icon: <BarChart3 size={17} /> },
          { id: 'achievements', label: 'Conquistas', icon: <Award size={17} /> },
        ],
      },
      {
        title: 'CONFIGURAÇÕES',
        items: [
          { id: 'preferences', label: 'Preferências', icon: <SlidersHorizontal size={17} /> },
          { id: 'method', label: 'Método e fontes', icon: <FileText size={17} /> },
          { id: 'backup', label: 'Backup', icon: <Database size={17} /> },
          { id: 'settings', label: 'Dados e sincronização', icon: <Settings size={17} /> },
        ],
      },
    ],
    [
      plans,
      planLessons.length,
      planDevotionals.length,
      activeDisciplineNames.length,
      catalogBooks,
      planAssignments.length,
      analytics.dueFlashcardsCount,
      notes.length,
      favorites.length,
    ],
  );

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; onClick: () => void }> = [];
    if (analytics.isPreStart) {
      items.push({
        id: 'pre-start',
        title: `Faltam ${analytics.daysUntilStart} dia(s) para ${activePlan.title}`,
        subtitle: `Início em ${formatDate(analytics.startDateIso)} — explore disciplinas e livros para se preparar.`,
        onClick: () => { setNotifOpen(false); setPage('calendar'); },
      });
    }
    if (analytics.overdueLessonsCount > 0) {
      items.push({
        id: 'overdue',
        title: `${analytics.overdueLessonsCount} encontro(s) pendente(s)`,
        subtitle: 'Retome sua agenda ou reagende encontros no calendário.',
        onClick: () => { setNotifOpen(false); setPage('lessons'); },
      });
    }
    if (analytics.dueFlashcardsCount > 0) {
      items.push({
        id: 'flashcards',
        title: `${analytics.dueFlashcardsCount} flashcard(s) para revisão`,
        subtitle: 'Revisão espaçada SM-2 pronta para hoje.',
        onClick: () => { setNotifOpen(false); setPage('flashcards'); },
      });
    }
    if (nextLesson) {
      items.push({
        id: 'next-lesson',
        title: `Próximo encontro: ${nextLesson.topic}`,
        subtitle: `${formatDate(nextLesson.date)} · ${nextLesson.discipline}`,
        onClick: () => { setNotifOpen(false); openReader('lesson', nextLesson.id); },
      });
    }
    return items;
  }, [
    analytics.isPreStart,
    analytics.daysUntilStart,
    analytics.startDateIso,
    analytics.overdueLessonsCount,
    analytics.dueFlashcardsCount,
    activePlan.title,
    nextLesson,
    openReader,
  ]);

  const meta = PAGE_META[page];

  return (
    <div className="ds-shell">
      <TheologySidebar
        groups={sidebarGroups}
        activeId={page}
        collapsed={prefs.sidebarCollapsed}
        mobileOpen={mobileMenu}
        onSelect={id => setPage(id as AppPage)}
        onToggleCollapse={() => void updatePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })}
        onCloseMobile={() => setMobileMenu(false)}
        brandSubtitle={`Formação ${activePlan.year}`}
      />

      <div className={`ds-main ${prefs.sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <TheologyTopAppBar
          groupLabel={meta.group}
          pageTitle={meta.title}
          onOpenMobileMenu={() => setMobileMenu(true)}
          rightContent={
            <>
              {/* RF03: Always-visible Academic Plan Selector */}
              <TheologyAcademicPlanSelector
                plans={plans}
                activePlanId={activePlan.id}
                onSelectPlan={planId => void handleActivatePlan(planId)}
                onManagePlans={() => setPage('plans')}
              />

              <button
                type="button"
                className="ds-search-trigger"
                onClick={() => setGlobalSearchOpen(true)}
                aria-label="Abrir busca global (Ctrl+K)"
              >
                <Search size={14} aria-hidden="true" />
                <span className="ds-desktop-only">Buscar…</span>
                <kbd className="ds-kbd ds-desktop-only">Ctrl K</kbd>
              </button>

              <div className="ds-desktop-only">
                <TheologyThemeSelector
                  value={prefs.themeMode}
                  onChange={themeMode => void updatePrefs({ themeMode })}
                  compact
                />
              </div>

              {/* RF02: Interactive Cloud Sync Status Indicator */}
              <TheologySyncStatus
                state={syncVisualState}
                pendingCount={pendingOutboxCount}
                onClick={() => setSyncDialogOpen(true)}
              />

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="th-icon-btn"
                  aria-label="Notificações e alertas"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen(o => !o)}
                  style={{ position: 'relative' }}
                >
                  <Bell size={16} />
                  {notifications.length > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: 'var(--ds-gold)',
                      }}
                    />
                  )}
                </button>
                {notifOpen && (
                  <div className="th-notif-popover" role="region" aria-label="Notificações do plano">
                    <div className="th-between" style={{ marginBottom: 8 }}>
                      <strong className="t-title-sm">Alertas — {activePlan.year}</strong>
                      <button
                        type="button"
                        className="t-label-md"
                        style={{ border: 0, background: 'transparent', color: 'var(--ds-text-muted)', cursor: 'pointer' }}
                        onClick={() => setNotifOpen(false)}
                      >
                        Fechar
                      </button>
                    </div>
                    <div className="th-stack-xs">
                      {notifications.length === 0 ? (
                        <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>Nenhum alerta pendente.</p>
                      ) : (
                        notifications.map(n => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={n.onClick}
                            style={{
                              textAlign: 'left',
                              padding: '10px 12px',
                              borderRadius: 10,
                              border: '1px solid var(--ds-border-subtle)',
                              background: 'var(--ds-canvas)',
                              cursor: 'pointer',
                            }}
                          >
                            <strong className="t-label-lg" style={{ display: 'block', color: 'var(--ds-text-primary)' }}>{n.title}</strong>
                            <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{n.subtitle}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPage('preferences')}
                aria-label="Conta Google e preferências"
                style={{ border: 0, background: 'transparent', padding: 0 }}
              >
                {authUser?.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={authUser.fullName}
                    referrerPolicy="no-referrer"
                    style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--ds-border)' }}
                  />
                ) : (
                  <TheologyAvatar initials={prefs.displayName || authUser?.fullName || 'PT'} size={34} />
                )}
              </button>
            </>
          }
        />

        <main className="ds-page">
          {page === 'dashboard' && (
            <DashboardPage
              activePlan={activePlan}
              planSubjects={planSubjects}
              planLessons={planLessons}
              planAssignments={planAssignments}
              catalogBooks={catalogBooks}
              subjectBooks={subjectBooks}
              prefs={prefs}
              analytics={analytics}
              records={records}
              studySessions={studySessions}
              nextLesson={nextLesson}
              todayDevotional={todayDevotional}
              onNavigate={setPage}
              onOpenDiscipline={disc => {
                setSelectedDiscipline(disc);
                setPage('disciplines');
              }}
              onOpenLessonReader={id => openReader('lesson', id)}
              onOpenDevotionalReader={id => openReader('devotional', id)}
              onToggleDevotional={(id, completed) => void update('devotional', id, { completed })}
              onQuickNewBook={() => setQuickBookModalOpen(true)}
              onQuickNewSubject={() => setQuickSubjectModalOpen(true)}
              onQuickNewLesson={() => setNewLessonModalOpen(true)}
              onQuickNewAssignment={() => setNewAssignmentModalOpen(true)}
            />
          )}

          {page === 'plans' && (
            <PlansPage
              plans={plans}
              activePlanId={activePlan.id}
              subjects={allSubjects}
              customLessons={customLessons}
              subjectBooks={subjectBooks}
              allUserRecords={allUserRecords}
              onActivatePlan={handleActivatePlan}
              onCreatePlan={handleCreatePlan}
              onUpdatePlan={handleUpdatePlan}
              onToggleArchivePlan={handleToggleArchivePlan}
              onDeletePlan={handleDeletePlan}
            />
          )}

          {page === 'analytics' && (
            <AnalyticsPage
              activePlan={activePlan}
              planSubjects={planSubjects}
              planLessons={planLessons}
              planAssignments={planAssignments}
              planDevotionals={planDevotionals}
              catalogBooks={catalogBooks}
              subjectBooks={subjectBooks}
              analytics={analytics}
              records={records}
              studySessions={studySessions}
              flashcards={flashcards}
              onSelectDiscipline={disc => {
                setSelectedDiscipline(disc);
                setPage('disciplines');
              }}
              onOpenFocus={() => setPage('pomodoro')}
              onExportJson={() => void exportBackupJson()}
              onExportCsv={exportCsv}
              onExportMarkdown={exportMarkdown}
            />
          )}

          {page === 'disciplines' && (
            <DisciplinesPage
              plans={plans}
              activePlan={activePlan}
              subjects={planSubjects}
              allSubjects={allSubjects}
              planLessons={planLessons}
              planAssignments={planAssignments}
              catalogBooks={catalogBooks}
              subjectBooks={subjectBooks}
              customLessons={customLessons}
              notes={notes}
              selectedDiscipline={selectedDiscipline}
              onSelectDiscipline={setSelectedDiscipline}
              records={records}
              studySessions={studySessions}
              onOpenLessonReader={id => openReader('lesson', id)}
              onToggleLessonStatus={async (lessonId, done) => {
                await update('lesson', lessonId, { status: done ? 'Sim' : 'Não' });
              }}
              onNavigateLibrary={() => setPage('library')}
              onNavigateDeliveries={() => setPage('deliveries')}
              onCreateSubject={handleCreateSubject}
              onUpdateSubject={handleUpdateSubject}
              onReorderSubject={handleReorderSubject}
              onToggleArchiveSubject={handleToggleArchiveSubject}
              onDeleteSubject={handleDeleteSubject}
              onLinkBookToSubject={handleLinkBookToSubject}
              onUnlinkBookFromSubject={handleUnlinkBookFromSubject}
              onUpdateReadingPlan={handleUpdateReadingPlan}
              onCreateBookAndLink={handleCreateBookAndLink}
              onCreateCustomLesson={handleCreateCustomLesson}
              onUpdateCustomLesson={handleUpdateCustomLesson}
              onDuplicateCustomLesson={handleDuplicateCustomLesson}
              onArchiveCustomLesson={handleArchiveCustomLesson}
              onCreateCustomAssignment={handleCreateCustomAssignment}
            />
          )}

          {page === 'calendar' && (
            <CalendarPage
              activePlan={activePlan}
              planLessons={planLessons}
              planAssignments={planAssignments}
              planDevotionals={planDevotionals}
              records={records}
              studySessions={studySessions}
              update={update}
              onOpenLessonReader={id => openReader('lesson', id)}
              onOpenDevotionalReader={id => openReader('devotional', id)}
            />
          )}

          {page === 'lessons' && (
            <LessonsPage
              activePlan={activePlan}
              planSubjects={planSubjects}
              planLessons={planLessons}
              records={records}
              favorites={favorites}
              update={update}
              onToggleFavorite={item => void toggleFavorite(item)}
              onOpenReader={id => openReader('lesson', id)}
              onStartPomodoroForLesson={disc => {
                setPomodoroDiscipline(disc);
                setPage('pomodoro');
              }}
              onCreateNoteForLesson={(disc, title, scripture) => {
                setNoteDraft({ discipline: disc, title, scripture });
                setPage('notes');
              }}
              onOpenNewLessonModal={() => setNewLessonModalOpen(true)}
            />
          )}

          {page === 'devotional' && (
            <DevotionalPage
              activePlan={activePlan}
              planDevotionals={planDevotionals}
              records={records}
              streakDays={analytics.studyStreakDays}
              update={update}
              onOpenReader={id => openReader('devotional', id)}
              onOpenJournal={() => setPage('journal')}
              onEnableDevotionalsForPlan={async () => {
                await handleUpdatePlan(activePlan.id, { includeOfficialDevotionals: true });
              }}
            />
          )}

          {page === 'library' && (
            <DynamicLibraryPage
              catalog={catalogBooks}
              plans={plans}
              activePlanId={activePlan.id}
              subjects={allSubjects}
              subjectBooks={subjectBooks}
              onCreateBook={handleCreateBook}
              onUpdateBook={handleUpdateBook}
              onUpdateBookProgress={handleUpdateBookProgress}
              onToggleFavoriteBook={handleToggleFavoriteBook}
              onToggleArchiveBook={handleToggleArchiveBook}
              onDeleteCustomBook={handleDeleteCustomBook}
              onToggleBookSubjectLink={handleToggleBookSubjectLink}
            />
          )}

          {page === 'indexes' && <IndexesPage />}

          {page === 'deliveries' && (
            <DeliveriesPage
              activePlan={activePlan}
              planAssignments={planAssignments}
              records={records}
              update={update}
              onOpenNewAssignmentModal={() => setNewAssignmentModalOpen(true)}
            />
          )}

          {page === 'flashcards' && (
            <FlashcardsPage
              flashcards={flashcards}
              availableDisciplines={activeDisciplineNames}
              onCreate={async (front, back, discipline) => {
                const id = `fc-${Date.now()}`;
                const card: FlashcardRecord = {
                  id,
                  scope,
                  academicPlanId: activePlan.id,
                  front,
                  back,
                  discipline,
                  repetitions: 0,
                  intervalDays: 0,
                  easeFactor: 2.5,
                  dueDate: todayISO(),
                  updatedAt: new Date().toISOString(),
                };
                await db.flashcards.put(card);
                await enqueueSyncOutbox(scope, 'flashcard', id, 'upsert', activePlan.id);
                await refreshAllData();
                setToast('Flashcard criado.');
                scheduleAutoSync();
              }}
              onReview={async (card, quality: Sm2Quality) => {
                const next = calculateSm2Review(card, quality, todayISO());
                await db.flashcards.put({
                  ...card,
                  ...next,
                  updatedAt: new Date().toISOString(),
                });
                await enqueueSyncOutbox(scope, 'flashcard', card.id, 'upsert', card.academicPlanId ?? activePlan.id);
                await refreshAllData();
                setToast(`Próxima revisão agendada para ${formatDate(next.dueDate)}.`);
                scheduleAutoSync();
              }}
              onDelete={async id => {
                await db.flashcards.delete(scopedKey(scope, id));
                await enqueueSyncOutbox(scope, 'flashcard', id, 'delete', activePlan.id);
                await refreshAllData();
                setToast('Flashcard excluído.');
                scheduleAutoSync();
              }}
            />
          )}

          {page === 'quizzes' && (
            <QuizzesPage
              attempts={quizAttempts}
              onSaveAttempt={async (discipline, total, correct) => {
                await db.quizAttempts.put({
                  id: `quiz-${Date.now()}`,
                  scope,
                  discipline,
                  totalQuestions: total,
                  correctAnswers: correct,
                  scorePercent: Math.round((correct / Math.max(1, total)) * 100),
                  completedAt: new Date().toISOString(),
                });
                await refreshAllData();
                setToast('Resultado do simulado salvo.');
              }}
            />
          )}

          {page === 'pomodoro' && (
            <PomodoroPage
              sessions={studySessions}
              availableDisciplines={activeDisciplineNames}
              initialDiscipline={pomodoroDiscipline}
              onLogSession={async (minutes, discipline, mode) => {
                const id = `sess-${Date.now()}`;
                await db.studySessions.put({
                  id,
                  scope,
                  academicPlanId: activePlan.id,
                  date: todayISO(),
                  durationMinutes: minutes,
                  mode,
                  discipline,
                  completedAt: new Date().toISOString(),
                });
                await enqueueSyncOutbox(scope, 'study_session', id, 'upsert', activePlan.id);
                await refreshAllData();
                setToast(`Sessão de ${minutes} min registrada em ${activePlan.title}.`);
                scheduleAutoSync();
              }}
            />
          )}

          {page === 'notes' && (
            <NotesPage
              notes={notes}
              availableDisciplines={activeDisciplineNames}
              initialDraft={noteDraft}
              onSaveNote={async (payload, existingId) => {
                const id = existingId ?? `note-${Date.now()}`;
                await db.notes.put({
                  ...payload,
                  id,
                  scope,
                  academicPlanId: activePlan.id,
                  updatedAt: new Date().toISOString(),
                });
                await enqueueSyncOutbox(scope, 'note', id, 'upsert', activePlan.id);
                setNoteDraft(null);
                await refreshAllData();
                setToast('Anotação salva no Caderno Teológico.');
                scheduleAutoSync();
              }}
              onDeleteNote={async id => {
                await db.notes.delete(scopedKey(scope, id));
                await enqueueSyncOutbox(scope, 'note', id, 'delete', activePlan.id);
                await refreshAllData();
                setToast('Anotação excluída.');
                scheduleAutoSync();
              }}
              onConvertToFlashcard={async note => {
                const id = `fc-${Date.now()}`;
                await db.flashcards.put({
                  id,
                  scope,
                  academicPlanId: activePlan.id,
                  front: `${note.title}${note.scriptureRef ? ` (${note.scriptureRef})` : ''}`,
                  back: note.content,
                  discipline: note.discipline,
                  repetitions: 0,
                  intervalDays: 0,
                  easeFactor: 2.5,
                  dueDate: todayISO(),
                  updatedAt: new Date().toISOString(),
                });
                await enqueueSyncOutbox(scope, 'flashcard', id, 'upsert', activePlan.id);
                await refreshAllData();
                setToast('Flashcard criado a partir da anotação.');
                scheduleAutoSync();
              }}
            />
          )}

          {page === 'journal' && (
            <JournalPage
              entries={journal}
              onSaveEntry={async entry => {
                const id = `journal-${Date.now()}`;
                await db.journal.put({
                  ...entry,
                  id,
                  scope,
                  academicPlanId: activePlan.id,
                  updatedAt: new Date().toISOString(),
                });
                await enqueueSyncOutbox(scope, 'devotional_journal', id, 'upsert', activePlan.id);
                await refreshAllData();
                setToast('Registro salvo no Diário Devocional.');
                scheduleAutoSync();
              }}
              onDeleteEntry={async id => {
                await db.journal.delete(scopedKey(scope, id));
                await enqueueSyncOutbox(scope, 'devotional_journal', id, 'delete', activePlan.id);
                await refreshAllData();
                setToast('Registro removido.');
                scheduleAutoSync();
              }}
            />
          )}

          {page === 'favorites' && (
            <FavoritesPage
              favorites={favorites}
              highlights={highlights}
              onRemoveFavorite={f => void toggleFavorite(f)}
              onRemoveHighlight={async id => {
                await db.highlights.delete(scopedKey(scope, id));
                await refreshAllData();
                setToast('Destaque removido.');
              }}
              onOpenLessonReader={id => openReader('lesson', id)}
              onOpenDevotionalReader={id => openReader('devotional', id)}
            />
          )}

          {page === 'progress' && (
            <ProgressPage
              activePlan={activePlan}
              planLessons={planLessons}
              analytics={analytics}
              prefs={prefs}
              records={records}
              onUpdateGoal={async (weeklyHoursGoal, weeklyLessonsGoal) => {
                await updatePrefs({ weeklyHoursGoal, weeklyLessonsGoal });
                await handleUpdatePlan(activePlan.id, { weeklyHoursGoal, weeklyLessonsGoal });
                setToast('Metas semanais atualizadas.');
              }}
            />
          )}

          {page === 'achievements' && <AchievementsPage analytics={analytics} />}

          {page === 'preferences' && (
            <PreferencesPage
              prefs={prefs}
              authUser={authUser}
              authLoading={authLoading}
              authError={oauthErrorNotice || (syncVisualState === 'error' ? syncMessage : '')}
              onSignInGoogle={() => void handleSignInGoogle(false)}
              onSwitchGoogleAccount={() => void handleSignInGoogle(true)}
              onSignOutGoogle={() => void handleSignOutGoogle()}
              onSavePrefs={async patch => {
                await updatePrefs(patch);
                setToast('Preferências atualizadas.');
              }}
              onOpenGallery={import.meta.env.DEV ? () => setPage('gallery') : undefined}
            />
          )}

          {page === 'method' && <MethodPage />}

          {page === 'backup' && (
            <BackupPage
              onExportJson={exportBackupJson}
              onExportCsv={exportCsv}
              onExportMarkdown={exportMarkdown}
              onRestoreJson={restoreBackupJson}
              restoreError={restoreError}
            />
          )}

          {page === 'settings' && (
            <SyncSettingsPage
              authUser={authUser}
              authError={oauthErrorNotice || (syncVisualState === 'error' ? syncMessage : '')}
              syncState={syncVisualState}
              syncMessage={syncMessage}
              syncProgressInfo={syncProgressInfo}
              pendingOutboxCount={pendingOutboxCount}
              lastSyncReport={lastSyncReport}
              outboxAudit={outboxAudit}
              busy={syncBusy || authLoading}
              prefs={prefs}
              onSignInGoogle={() => void handleSignInGoogle(false)}
              onSwitchGoogleAccount={() => void handleSignInGoogle(true)}
              onSignOutGoogle={() => void handleSignOutGoogle()}
              onOpenSyncDialog={() => setSyncDialogOpen(true)}
              performSync={() => performSync({ resetBackoff: false })}
              onRetrySync={() => performSync({ resetBackoff: true })}
              onExportBackup={() => void exportBackupJson()}
              onRestoreBackup={file => void restoreBackupJson(file)}
              deleteAccount={deleteAccount}
              onSavePrefs={async patch => {
                await updatePrefs(patch);
                setToast('Configuração de privacidade salva.');
              }}
            />
          )}

          {import.meta.env.DEV && page === 'gallery' && (
            <Suspense fallback={<TheologyLoadingState label="Carregando galeria…" />}>
              <DevComponentGallery
                themeMode={prefs.themeMode}
                onThemeChange={themeMode => void updatePrefs({ themeMode })}
                onExit={() => setPage('dashboard')}
              />
            </Suspense>
          )}
        </main>

        <footer className="ds-footer">
          <span>
            {activePlan.title.includes(String(activePlan.year))
              ? activePlan.title
              : `${activePlan.title} (${activePlan.year})`} · Plataforma Teológica Offline-First
          </span>
          <div className="ds-footer-links">
            <a href="/politica-de-privacidade.html" target="_blank" rel="noreferrer">Privacidade</a>
            <a href="/solicitar-exclusao.html" target="_blank" rel="noreferrer">Excluir conta</a>
            <a href="https://www.bibliaonline.com.br/" target="_blank" rel="noreferrer">Bíblia online</a>
          </div>
        </footer>
      </div>

      {/* Adaptive Mobile Bottom Navigation Bar */}
      <nav className="ds-mobile-bottom-nav" aria-label="Navegação rápida mobile">
        {[
          { id: 'dashboard' as AppPage, label: 'Início', icon: <Home size={18} /> },
          { id: 'disciplines' as AppPage, label: 'Disciplinas', icon: <Compass size={18} /> },
          { id: 'lessons' as AppPage, label: 'Aulas', icon: <GraduationCap size={18} /> },
          { id: 'library' as AppPage, label: 'Biblioteca', icon: <LibraryBig size={18} /> },
          { id: 'plans' as AppPage, label: 'Planos', icon: <FolderKanban size={18} /> },
        ].map(item => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`ds-mobile-nav-item ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setPage(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* RF01: Welcome & Google Sign-In Modal for first-visit unauthenticated users */}
      <TheologyAuthWelcomeModal
        open={
          prefsHydrated &&
          !authUser &&
          !prefs.authPromptDismissed &&
          page !== 'gallery' &&
          !(typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1')
        }
        cloudConfigured={cloudConfigured}
        authLoading={authLoading}
        authError={oauthErrorNotice}
        onSignInGoogle={() => void handleSignInGoogle(false)}
        onContinueOffline={() => {
          setOauthErrorNotice('');
          void updatePrefs({ authPromptDismissed: true });
        }}
      />

      {/* RF02 / v4.5: Central de Sincronização & Conta Google */}
      <TheologySyncDialog
        open={syncDialogOpen}
        onClose={() => setSyncDialogOpen(false)}
        state={syncVisualState}
        user={authUser}
        cloudConfigured={cloudConfigured}
        isOnline={isOnline}
        pendingCount={pendingOutboxCount}
        lastSyncedAt={prefs.lastSyncedAt}
        authError={oauthErrorNotice}
        syncError={syncVisualState === 'error' ? syncMessage : ''}
        syncMessage={syncMessage}
        syncProgressInfo={syncProgressInfo}
        lastSyncReport={lastSyncReport}
        outboxAudit={outboxAudit}
        prefs={prefs}
        authLoading={authLoading}
        guestMigration={guestMigration}
        onSignInGoogle={() => void handleSignInGoogle(false)}
        onSwitchAccount={() => void handleSignInGoogle(true)}
        onSignOut={() => void handleSignOutGoogle()}
        onSyncNow={() => void performSync({ resetBackoff: false })}
        onRetryNow={() => void performSync({ resetBackoff: true })}
        onExportBackup={() => void exportBackupJson()}
        onRestoreBackup={file => void restoreBackupJson(file)}
        onMigrateGuest={strategy => void handleMigrateGuest(strategy)}
        onUpdatePrefs={patch => void updatePrefs(patch)}
      />

      {/* RF04/RF05: Global Quick Modals for New Book & New Subject from Home Shortcuts */}
      <TheologyBookForm
        open={quickBookModalOpen}
        onClose={() => setQuickBookModalOpen(false)}
        initial={null}
        existingCatalog={catalogBooks}
        subjects={planSubjects.filter(s => s.status !== 'archived')}
        onSubmit={values => {
          void handleCreateBook(values).then(() => setQuickBookModalOpen(false));
        }}
      />

      <TheologySubjectForm
        open={quickSubjectModalOpen}
        onClose={() => setQuickSubjectModalOpen(false)}
        initial={null}
        plans={plans}
        defaultPlanId={activePlan.id}
        onSubmit={values => {
          void handleCreateSubject(values).then(() => setQuickSubjectModalOpen(false));
        }}
      />

      {/* RF07: Global Quick Modals for New Lesson & New Assignment */}
      <CustomLessonModal
        open={newLessonModalOpen}
        onClose={() => setNewLessonModalOpen(false)}
        subjects={planSubjects.filter(s => s.status !== 'archived')}
        defaultYear={activePlan.year}
        availableBooks={catalogBooks.filter(b => !b.archived)}
        onSubmit={values => {
          setNewLessonModalOpen(false);
          void handleCreateCustomLesson(values);
        }}
      />

      <CustomAssignmentModal
        open={newAssignmentModalOpen}
        onClose={() => setNewAssignmentModalOpen(false)}
        subjects={planSubjects.filter(s => s.status !== 'archived')}
        defaultYear={activePlan.year}
        onSubmit={values => {
          setNewAssignmentModalOpen(false);
          void handleCreateCustomAssignment(values);
        }}
      />

      {/* Global Search Modal (Ctrl+K) */}
      <TheologyDialog
        open={globalSearchOpen}
        title="Busca global"
        description={`Pesquise em disciplinas, aulas de ${activePlan.year}, devocionais e na biblioteca dinâmica.`}
        onClose={() => setGlobalSearchOpen(false)}
      >
        <div className="th-stack-sm">
          <TheologySearchBar
            value={globalQuery}
            onChange={setGlobalQuery}
            placeholder="Digite pelo menos 2 caracteres (ex.: Romanos, Psicologia, ISBN)…"
            ariaLabel="Campo de busca global"
          />
          {globalQuery.trim().length >= 2 && globalResults.length === 0 && (
            <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>Nenhum resultado encontrado.</p>
          )}
          <div className="th-stack-xs" style={{ maxHeight: 320, overflowY: 'auto' }}>
            {globalResults.map(res => (
              <button
                key={`${res.kind}-${res.id}`}
                type="button"
                onClick={res.onSelect}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--ds-border-subtle)',
                  background: 'var(--ds-canvas)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  alignItems: 'center',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong className="t-title-sm" style={{ display: 'block' }}>{res.title}</strong>
                  <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{res.subtitle}</span>
                </div>
                <span className="t-label-md" style={{ color: 'var(--ds-gold-text)', flexShrink: 0 }}>{res.kind}</span>
              </button>
            ))}
          </div>
        </div>
      </TheologyDialog>

      {/* Immersive Editorial Reading Mode */}
      <ReadingModeModal
        item={readerItem}
        themeMode={prefs.themeMode}
        fontScale={prefs.readingFontScale}
        lineHeight={prefs.readingLineHeight}
        isFavorite={
          readerTarget
            ? favorites.some(f => f.kind === readerTarget.type && f.targetId === readerTarget.id)
            : false
        }
        highlights={
          readerTarget
            ? highlights.filter(h => h.targetType === readerTarget.type && h.targetId === readerTarget.id)
            : []
        }
        hasPrev={readerIndexInfo.hasPrev}
        hasNext={readerIndexInfo.hasNext}
        onClose={() => setReaderTarget(null)}
        onPrev={() => readerTarget && readerIndexInfo.hasPrev && openReader(readerTarget.type, readerIndexInfo.prevId)}
        onNext={() => readerTarget && readerIndexInfo.hasNext && openReader(readerTarget.type, readerIndexInfo.nextId)}
        onThemeChange={themeMode => void updatePrefs({ themeMode })}
        onFontScaleChange={readingFontScale => void updatePrefs({ readingFontScale })}
        onLineHeightChange={readingLineHeight => void updatePrefs({ readingLineHeight })}
        onToggleComplete={() => {
          if (!readerItem) return;
          if (readerItem.type === 'lesson') {
            void update('lesson', readerItem.id, { status: readerItem.completed ? 'Não' : 'Sim' });
          } else {
            void update('devotional', readerItem.id, { completed: !readerItem.completed });
          }
        }}
        onToggleFavorite={() => {
          if (!readerItem) return;
          void toggleFavorite({
            kind: readerItem.type,
            targetId: readerItem.id,
            title: readerItem.title,
            subtitle: `${readerItem.dateLabel} · ${readerItem.eyebrow}`,
          });
        }}
        onSaveNote={note => {
          if (!readerItem) return;
          void update(readerItem.type, readerItem.id, { note });
        }}
        onAddHighlight={async (excerpt, color, note) => {
          if (!readerTarget) return;
          await db.highlights.put({
            id: `hl-${Date.now()}`,
            scope,
            targetType: readerTarget.type,
            targetId: readerTarget.id,
            excerpt,
            color,
            note,
            createdAt: new Date().toISOString(),
          });
          await refreshAllData();
          setToast('Destaque salvo.');
        }}
        onRemoveHighlight={async id => {
          await db.highlights.delete(scopedKey(scope, id));
          await refreshAllData();
          setToast('Destaque removido.');
        }}
      />

      <TheologySnackbar message={toast} onDismiss={() => setToast('')} />
    </div>
  );
}
