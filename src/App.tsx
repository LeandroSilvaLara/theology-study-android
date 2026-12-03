import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  CalendarDays,
  Cloud,
  CloudOff,
  Compass,
  Database,
  FileText,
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
  TheologyAvatar,
  TheologyDialog,
  TheologyLoadingState,
  TheologySearchBar,
  TheologySidebar,
  TheologySnackbar,
  TheologyThemeSelector,
  TheologyTopAppBar,
  type SidebarGroup,
} from './design-system/components';
import { applyDocumentTheme } from './design-system/tokens';
import {
  assignments,
  books,
  devotionals,
  disciplines,
  formatDate,
  indexes,
  lessons,
  todayISO,
} from './lib/plan';
import {
  allRecords,
  db,
  DEFAULT_PREFERENCES,
  deleteScopeRecords,
  favoriteKey,
  getRecord,
  loadPreferences,
  recordKey,
  savePreferences,
  saveRecord,
  type DevotionalJournalEntry,
  type EntityType,
  type FavoriteItem,
  type FlashcardRecord,
  type ProgressPayload,
  type ProgressRecord,
  type QuizAttemptRecord,
  type StudySessionRecord,
  type TextHighlight,
  type TheologicalNote,
  type UserWebPreferences,
} from './lib/db';
import {
  calculateSm2Review,
  computeRealAnalytics,
  formatCsvReport,
  formatMarkdownSummary,
  validateBackupEnvelope,
  type Sm2Quality,
} from './lib/studyEngines';
import { supabase, syncProgress } from './lib/supabase';
import { DashboardPage, type AppPage } from './pages/DashboardPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DisciplinesPage } from './pages/DisciplinesPage';
import { CalendarPage, DevotionalPage, LessonsPage } from './pages/AcademicPages';
import {
  DeliveriesPage,
  FlashcardsPage,
  IndexesPage,
  LibraryPage,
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

const DevComponentGallery = lazy(() => import('./design-system/ComponentGallery'));

type User = { id: string; email?: string } | null;

const PAGE_META: Record<AppPage, { group: string; title: string }> = {
  dashboard: { group: 'Minha jornada', title: 'Visão geral' },
  analytics: { group: 'Minha jornada', title: 'Minha evolução' },
  disciplines: { group: 'Aprendizagem', title: 'Disciplinas' },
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
  gallery: { group: 'Design System 4.0', title: 'Galeria de componentes' },
};

export default function App() {
  const initialPage: AppPage =
    import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('gallery') === '1'
      ? 'gallery'
      : 'dashboard';

  const [page, setPage] = useState<AppPage>(initialPage);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [user, setUser] = useState<User>(null);
  const scope = user?.id ?? 'guest';

  const [prefs, setPrefs] = useState<UserWebPreferences>(() => DEFAULT_PREFERENCES('guest'));
  const [records, setRecords] = useState<Record<string, ProgressRecord>>({});
  const [notes, setNotes] = useState<TheologicalNote[]>([]);
  const [journal, setJournal] = useState<DevotionalJournalEntry[]>([]);
  const [studySessions, setStudySessions] = useState<StudySessionRecord[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [highlights, setHighlights] = useState<TextHighlight[]>([]);

  const [syncState, setSyncState] = useState<'local' | 'ready' | 'syncing' | 'synced' | 'error'>('local');
  const [syncMessage, setSyncMessage] = useState('');
  const [toast, setToast] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [readerTarget, setReaderTarget] = useState<{ type: 'lesson' | 'devotional'; id: string } | null>(null);
  const [pomodoroDiscipline, setPomodoroDiscipline] = useState<string | undefined>(undefined);
  const [noteDraft, setNoteDraft] = useState<{ discipline: string; title: string; scripture: string } | null>(null);
  const [selectedDiscipline, setSelectedDiscipline] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [busy, setBusy] = useState(false);
  const syncTimer = useRef<number | null>(null);

  // Load all persisted data for current scope
  const refreshAllData = useCallback(async () => {
    const [recList, loadedPrefs, noteList, journalList, sessList, cardList, attemptList, favList, hlList] =
      await Promise.all([
        allRecords(scope),
        loadPreferences(scope),
        db.notes.where('scope').equals(scope).reverse().sortBy('updatedAt'),
        db.journal.where('scope').equals(scope).reverse().sortBy('date'),
        db.studySessions.where('scope').equals(scope).reverse().sortBy('completedAt'),
        db.flashcards.where('scope').equals(scope).sortBy('dueDate'),
        db.quizAttempts.where('scope').equals(scope).reverse().sortBy('completedAt'),
        db.favorites.where('scope').equals(scope).reverse().sortBy('createdAt'),
        db.highlights.where('scope').equals(scope).reverse().sortBy('createdAt'),
      ]);
    const map: Record<string, ProgressRecord> = {};
    recList.forEach(r => { map[`${r.entityType}:${r.entityId}`] = r; });
    setRecords(map);
    setPrefs(loadedPrefs);
    setNotes(noteList);
    setJournal(journalList);
    setStudySessions(sessList);
    setFlashcards(cardList);
    setQuizAttempts(attemptList);
    setFavorites(favList);
    setHighlights(hlList);
  }, [scope]);

  useEffect(() => {
    void refreshAllData();
  }, [refreshAllData]);

  // Apply theme & reading typography tokens to documentElement
  useEffect(() => {
    applyDocumentTheme(prefs.themeMode, prefs.readingFontScale, prefs.readingLineHeight);
    if (prefs.themeMode !== 'system' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyDocumentTheme('system', prefs.readingFontScale, prefs.readingLineHeight);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [prefs.themeMode, prefs.readingFontScale, prefs.readingLineHeight]);

  // Keyboard shortcuts: Ctrl/Cmd+K for global search, Escape to close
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

  // Supabase auth session listener
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setUser(data.session?.user ? { id: data.session.user.id, email: data.session.user.email } : null);
      setSyncState(data.session?.user ? 'ready' : 'local');
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ? { id: session.user.id, email: session.user.email } : null);
      setSyncState(session?.user ? 'ready' : 'local');
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3000);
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

  const performSync = useCallback(async () => {
    if (!user || !supabase) {
      setPage('settings');
      return;
    }
    setBusy(true);
    setSyncState('syncing');
    setSyncMessage('Sincronizando seus registros locais com a nuvem…');
    try {
      const result = await syncProgress(user.id);
      await refreshAllData();
      setSyncState('synced');
      setSyncMessage(`Sincronização concluída: ${result.pulled} recebidos e ${result.pushed} enviados.`);
    } catch (e) {
      setSyncState('error');
      setSyncMessage(e instanceof Error ? e.message : 'Não foi possível sincronizar.');
    } finally {
      setBusy(false);
    }
  }, [user, refreshAllData]);

  const update = useCallback(
    async (type: EntityType, id: string, payload: ProgressPayload) => {
      await saveRecord(type, id, payload, scope);
      const r = await getRecord(type, id, scope);
      if (r) setRecords(prev => ({ ...prev, [`${r.entityType}:${r.entityId}`]: r }));
      setToast('Progresso salvo localmente.');
      if (user && supabase) {
        setSyncState('ready');
        if (syncTimer.current !== null) window.clearTimeout(syncTimer.current);
        syncTimer.current = window.setTimeout(() => {
          void performSync();
        }, 1800);
      }
    },
    [scope, user, performSync],
  );

  // Real analytics computed exclusively from persisted student records
  const analytics = useMemo(
    () =>
      computeRealAnalytics({
        lessons: lessons.map(l => ({
          id: l.id,
          date: l.date,
          discipline: String(l['Matéria'] ?? ''),
          type: String(l['Tipo'] ?? 'Aula'),
        })),
        totalDevotionals: devotionals.length,
        assignments: assignments.map(a => ({ id: a.id, date: a.date })),
        books: books.map(b => ({ id: b.id, discipline: String(b['Matéria'] ?? '') })),
        records,
        studySessions,
        flashcards,
        quizAttempts,
        notes,
        todayIso: todayISO(),
        weeklyGoalMinutes: Math.max(60, Math.round(prefs.weeklyHoursGoal * 60)),
      }),
    [records, studySessions, flashcards, quizAttempts, notes, prefs.weeklyHoursGoal],
  );

  const nextLesson = useMemo(
    () => lessons.find(l => l.date >= todayISO()) ?? lessons[0],
    [],
  );
  const todayDevotional = useMemo(
    () => devotionals.find(d => d.date === todayISO()) ?? devotionals.find(d => d.date >= todayISO()) ?? devotionals[0],
    [],
  );

  // Toggle favorite
  const toggleFavorite = useCallback(
    async (item: Omit<FavoriteItem, 'key' | 'scope' | 'createdAt'>) => {
      const key = favoriteKey(item.kind, item.targetId, scope);
      const existing = await db.favorites.get(key);
      if (existing) {
        await db.favorites.delete(key);
        setToast('Removido dos favoritos.');
      } else {
        await db.favorites.put({ ...item, key, scope, createdAt: new Date().toISOString() });
        setToast('Adicionado aos favoritos.');
      }
      await refreshAllData();
    },
    [scope, refreshAllData],
  );

  // Open Reading Mode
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
      const l = lessons.find(x => x.id === readerTarget.id);
      if (!l) return null;
      const rec = records[`lesson:${l.id}`];
      return {
        type: 'lesson',
        id: l.id,
        dateLabel: formatDate(l.date),
        eyebrow: `${String(l['Matéria'] ?? '')} · ${String(l['Tipo'] ?? 'Aula')}`,
        title: String(l['Tópico'] ?? ''),
        scripture: String(l['Texto bíblico-base'] ?? ''),
        completed: rec?.payload.status === 'Sim',
        note: rec?.payload.note ?? '',
        sections: [
          { label: 'Pergunta-guia', body: String(l['Pergunta-guia'] ?? '') },
          { label: 'Leitura preparatória', body: String(l['Leitura preparatória (livros que você tem)'] ?? '') },
          { label: 'Leitura prescrita no índice', body: String(l['Leitura prescrita (índice / seção)'] ?? '') },
          { label: 'Exercício de treinamento', body: String(l['Exercício de treinamento baseado na leitura'] ?? '') },
          { label: 'Roteiro da aula (90 min)', body: String(l['Roteiro da aula (90 min)'] ?? '') },
          { label: 'Evidência de aprendizagem', body: String(l['Evidência de aprendizagem'] ?? '') },
        ],
      };
    }
    const d = devotionals.find(x => x.id === readerTarget.id);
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
  }, [readerTarget, records]);

  const readerIndexInfo = useMemo(() => {
    if (!readerTarget) return { hasPrev: false, hasNext: false, prevId: '', nextId: '' };
    const list = readerTarget.type === 'lesson' ? lessons : devotionals;
    const idx = list.findIndex(x => x.id === readerTarget.id);
    return {
      hasPrev: idx > 0,
      hasNext: idx >= 0 && idx < list.length - 1,
      prevId: idx > 0 ? list[idx - 1].id : '',
      nextId: idx >= 0 && idx < list.length - 1 ? list[idx + 1].id : '',
    };
  }, [readerTarget]);

  // Global search results across lessons, devotionals, books, indexes, notes
  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const out: Array<{ id: string; kind: string; title: string; subtitle: string; onSelect: () => void }> = [];
    lessons.forEach(l => {
      if (out.length < 18 && [l['Tópico'], l['Matéria'], l['Texto bíblico-base']].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: l.id,
          kind: 'Aula',
          title: String(l['Tópico'] ?? ''),
          subtitle: `${formatDate(l.date)} · ${String(l['Matéria'] ?? '')}`,
          onSelect: () => { setGlobalSearchOpen(false); openReader('lesson', l.id); },
        });
      }
    });
    devotionals.forEach(d => {
      if (out.length < 22 && [d['Leitura bíblica anual (ordem canônica)'], d['Leitura devocional']].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: d.id,
          kind: 'Devocional',
          title: String(d['Leitura bíblica anual (ordem canônica)'] ?? ''),
          subtitle: formatDate(d.date),
          onSelect: () => { setGlobalSearchOpen(false); openReader('devotional', d.id); },
        });
      }
    });
    books.forEach(b => {
      if (out.length < 26 && [b['Livro'], b['Autor(es)']].join(' ').toLowerCase().includes(q)) {
        out.push({
          id: b.id,
          kind: 'Livro',
          title: String(b['Livro'] ?? ''),
          subtitle: String(b['Autor(es)'] ?? ''),
          onSelect: () => { setGlobalSearchOpen(false); setPage('library'); },
        });
      }
    });
    return out;
  }, [globalQuery, openReader]);

  // Auth & Backup handlers
  const authSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    try {
      const result =
        authMode === 'signup'
          ? await supabase.auth.signUp({ email: authEmail, password: authPassword })
          : await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
      if (result.error) throw result.error;
      setAuthPassword('');
      if (result.data.session?.user) {
        setUser({ id: result.data.session.user.id, email: result.data.session.user.email });
        setToast('Sessão conectada.');
      } else {
        setSyncMessage('Cadastro enviado. Verifique seu e-mail para confirmar a conta.');
      }
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : 'Falha na autenticação.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setSyncState('local');
    setSyncMessage('Sessão encerrada. Seus dados locais permanecem preservados.');
  };

  const deleteAccount = async () => {
    if (!user || !supabase) return;
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: true } });
      if (error) throw error;
      await deleteScopeRecords(user.id);
      await supabase.auth.signOut();
      setUser(null);
      setSyncState('local');
      setToast('Conta e registros sincronizados excluídos.');
    } catch (e) {
      setSyncState('error');
      setSyncMessage(e instanceof Error ? e.message : 'Não foi possível excluir a conta.');
    } finally {
      setBusy(false);
    }
  };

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
      version: 2,
      exportedAt: new Date().toISOString(),
      records: allRecs,
      notes,
      journal,
      studySessions,
      flashcards,
      quizAttempts,
      favorites,
      highlights,
      preferences: prefs,
    };
    downloadBlob(JSON.stringify(envelope, null, 2), `plano-teologico-backup-${todayISO()}.json`, 'application/json');
    setToast('Backup JSON exportado.');
  };

  const exportCsv = () => {
    const csv = formatCsvReport(
      lessons.map(l => {
        const rec = records[`lesson:${l.id}`];
        return {
          date: l.date,
          discipline: String(l['Matéria'] ?? ''),
          topic: String(l['Tópico'] ?? ''),
          status: rec?.payload.status ?? 'Não',
          readingStatus: rec?.payload.readingStatus ?? 'Não iniciado',
        };
      }),
    );
    downloadBlob(csv, `plano-teologico-aulas-${todayISO()}.csv`, 'text/csv;charset=utf-8');
    setToast('Planilha CSV exportada.');
  };

  const exportMarkdown = () => {
    const md = formatMarkdownSummary({
      displayName: prefs.displayName,
      analytics,
      notes,
      exportedAtIso: todayISO(),
    });
    downloadBlob(md, `plano-teologico-relatorio-${todayISO()}.md`, 'text/markdown;charset=utf-8');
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
        [db.records, db.notes, db.journal, db.studySessions, db.flashcards],
        async () => {
          for (const r of (parsed.records ?? []) as ProgressRecord[]) {
            if (r?.entityType && r.entityId && r.updatedAt) {
              const key = recordKey(r.entityType, r.entityId, scope);
              const existing = await db.records.get(key);
              if (!existing || new Date(r.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
                await db.records.put({ ...r, key, scope, syncedAt: null });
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

  // Grouped Sidebar Navigation (4 clear groups with DS 4.0 Analytics, Disciplines & Achievements)
  const sidebarGroups: SidebarGroup[] = useMemo(
    () => [
      {
        title: 'MINHA JORNADA',
        items: [
          { id: 'dashboard', label: 'Visão geral', icon: <Home size={17} /> },
          { id: 'analytics', label: 'Minha evolução', icon: <TrendingUp size={17} /> },
          { id: 'calendar', label: 'Calendário', icon: <CalendarDays size={17} /> },
          { id: 'lessons', label: 'Aulas', icon: <GraduationCap size={17} />, badge: lessons.length },
          { id: 'devotional', label: 'Devocionais', icon: <Heart size={17} />, badge: devotionals.length },
        ],
      },
      {
        title: 'APRENDIZAGEM',
        items: [
          { id: 'disciplines', label: 'Disciplinas', icon: <Compass size={17} />, badge: disciplines.length },
          { id: 'library', label: 'Biblioteca', icon: <LibraryBig size={17} />, badge: books.length },
          { id: 'indexes', label: 'Índices bibliográficos', icon: <BookMarked size={17} />, badge: indexes.length },
          { id: 'deliveries', label: 'Avaliações', icon: <ListChecks size={17} />, badge: assignments.length },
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
    [analytics.dueFlashcardsCount, notes.length, favorites.length],
  );

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; onClick: () => void }> = [];
    if (analytics.isPreStart) {
      items.push({
        id: 'pre-start',
        title: `Faltam ${analytics.daysUntilStart} dia(s) para o ciclo 2027`,
        subtitle: 'Início oficial em 01/01/2027 — explore disciplinas e obras para se preparar.',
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
        title: `Próximo encontro: ${String(nextLesson['Tópico'] ?? '')}`,
        subtitle: `${formatDate(nextLesson.date)} · ${String(nextLesson['Matéria'] ?? '')}`,
        onClick: () => { setNotifOpen(false); openReader('lesson', nextLesson.id); },
      });
    }
    return items;
  }, [analytics.isPreStart, analytics.daysUntilStart, analytics.overdueLessonsCount, analytics.dueFlashcardsCount, nextLesson, openReader]);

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
      />

      <div className={`ds-main ${prefs.sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <TheologyTopAppBar
          groupLabel={meta.group}
          pageTitle={meta.title}
          onOpenMobileMenu={() => setMobileMenu(true)}
          rightContent={
            <>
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

              <button
                type="button"
                className="ds-sync-indicator ds-desktop-only"
                onClick={() => setPage('settings')}
                title={syncMessage || 'Status de armazenamento e sincronização'}
              >
                {syncState === 'synced' || syncState === 'ready' ? (
                  <Cloud size={15} style={{ color: 'var(--ds-success)' }} />
                ) : (
                  <CloudOff size={15} style={{ color: 'var(--ds-text-muted)' }} />
                )}
                <span>
                  {syncState === 'syncing'
                    ? 'Sincronizando'
                    : syncState === 'synced'
                      ? 'Sincronizado'
                      : user
                        ? 'Conectado'
                        : 'Offline local'}
                </span>
              </button>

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
                      <strong className="t-title-sm">Alertas do plano</strong>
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
                      {notifications.map(n => (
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
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPage('preferences')}
                aria-label="Perfil e preferências"
                style={{ border: 0, background: 'transparent', padding: 0 }}
              >
                <TheologyAvatar initials={prefs.displayName || user?.email || 'PT'} size={34} />
              </button>
            </>
          }
        />

        <main className="ds-page">
          {page === 'dashboard' && (
            <DashboardPage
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
            />
          )}

          {page === 'analytics' && (
            <AnalyticsPage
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
              selectedDiscipline={selectedDiscipline}
              onSelectDiscipline={setSelectedDiscipline}
              records={records}
              studySessions={studySessions}
              onOpenLessonReader={id => openReader('lesson', id)}
              onNavigateLibrary={() => setPage('library')}
              onNavigateDeliveries={() => setPage('deliveries')}
            />
          )}

          {page === 'calendar' && (
            <CalendarPage
              records={records}
              studySessions={studySessions}
              update={update}
              onOpenLessonReader={id => openReader('lesson', id)}
              onOpenDevotionalReader={id => openReader('devotional', id)}
            />
          )}

          {page === 'lessons' && (
            <LessonsPage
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
            />
          )}

          {page === 'devotional' && (
            <DevotionalPage
              records={records}
              streakDays={analytics.studyStreakDays}
              update={update}
              onOpenReader={id => openReader('devotional', id)}
              onOpenJournal={() => setPage('journal')}
            />
          )}

          {page === 'library' && (
            <LibraryPage
              records={records}
              favorites={favorites}
              update={update}
              onToggleFavorite={item => void toggleFavorite(item)}
            />
          )}

          {page === 'indexes' && <IndexesPage />}

          {page === 'deliveries' && <DeliveriesPage records={records} update={update} />}

          {page === 'flashcards' && (
            <FlashcardsPage
              flashcards={flashcards}
              onCreate={async (front, back, discipline) => {
                await db.flashcards.put({
                  id: `fc-${Date.now()}`,
                  scope,
                  front,
                  back,
                  discipline,
                  repetitions: 0,
                  intervalDays: 0,
                  easeFactor: 2.5,
                  dueDate: todayISO(),
                  updatedAt: new Date().toISOString(),
                });
                await refreshAllData();
                setToast('Flashcard criado.');
              }}
              onReview={async (card, quality: Sm2Quality) => {
                const next = calculateSm2Review(card, quality, todayISO());
                await db.flashcards.put({
                  ...card,
                  ...next,
                  updatedAt: new Date().toISOString(),
                });
                await refreshAllData();
                setToast(`Próxima revisão agendada para ${formatDate(next.dueDate)}.`);
              }}
              onDelete={async id => {
                await db.flashcards.delete(id);
                await refreshAllData();
                setToast('Flashcard excluído.');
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
              initialDiscipline={pomodoroDiscipline}
              onLogSession={async (minutes, discipline, mode) => {
                await db.studySessions.put({
                  id: `sess-${Date.now()}`,
                  scope,
                  date: todayISO(),
                  durationMinutes: minutes,
                  mode,
                  discipline,
                  completedAt: new Date().toISOString(),
                });
                await refreshAllData();
                setToast(`Sessão de ${minutes} min registrada.`);
              }}
            />
          )}

          {page === 'notes' && (
            <NotesPage
              notes={notes}
              initialDraft={noteDraft}
              onSaveNote={async (payload, existingId) => {
                await db.notes.put({
                  ...payload,
                  id: existingId ?? `note-${Date.now()}`,
                  scope,
                  updatedAt: new Date().toISOString(),
                });
                setNoteDraft(null);
                await refreshAllData();
                setToast('Anotação salva no Caderno Teológico.');
              }}
              onDeleteNote={async id => {
                await db.notes.delete(id);
                await refreshAllData();
                setToast('Anotação excluída.');
              }}
              onConvertToFlashcard={async note => {
                await db.flashcards.put({
                  id: `fc-${Date.now()}`,
                  scope,
                  front: `${note.title}${note.scriptureRef ? ` (${note.scriptureRef})` : ''}`,
                  back: note.content,
                  discipline: note.discipline,
                  repetitions: 0,
                  intervalDays: 0,
                  easeFactor: 2.5,
                  dueDate: todayISO(),
                  updatedAt: new Date().toISOString(),
                });
                await refreshAllData();
                setToast('Flashcard criado a partir da anotação.');
              }}
            />
          )}

          {page === 'journal' && (
            <JournalPage
              entries={journal}
              onSaveEntry={async entry => {
                await db.journal.put({
                  ...entry,
                  id: `journal-${Date.now()}`,
                  scope,
                  updatedAt: new Date().toISOString(),
                });
                await refreshAllData();
                setToast('Registro salvo no Diário Devocional.');
              }}
              onDeleteEntry={async id => {
                await db.journal.delete(id);
                await refreshAllData();
                setToast('Registro removido.');
              }}
            />
          )}

          {page === 'favorites' && (
            <FavoritesPage
              favorites={favorites}
              highlights={highlights}
              onRemoveFavorite={f => void toggleFavorite(f)}
              onRemoveHighlight={async id => {
                await db.highlights.delete(id);
                await refreshAllData();
                setToast('Destaque removido.');
              }}
              onOpenLessonReader={id => openReader('lesson', id)}
              onOpenDevotionalReader={id => openReader('devotional', id)}
            />
          )}

          {page === 'progress' && (
            <ProgressPage
              analytics={analytics}
              prefs={prefs}
              records={records}
              onUpdateGoal={async (weeklyHoursGoal, weeklyLessonsGoal) => {
                await updatePrefs({ weeklyHoursGoal, weeklyLessonsGoal });
                setToast('Metas semanais atualizadas.');
              }}
            />
          )}

          {page === 'achievements' && <AchievementsPage analytics={analytics} />}

          {page === 'preferences' && (
            <PreferencesPage
              prefs={prefs}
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
              user={user}
              syncState={syncState}
              syncMessage={syncMessage}
              busy={busy}
              prefs={prefs}
              authEmail={authEmail}
              setAuthEmail={setAuthEmail}
              authPassword={authPassword}
              setAuthPassword={setAuthPassword}
              authMode={authMode}
              setAuthMode={setAuthMode}
              authSubmit={authSubmit}
              logout={logout}
              performSync={performSync}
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
          <span>Plano Teológico 2027 · Formação anual offline-first</span>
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
          { id: 'lessons' as AppPage, label: 'Aulas', icon: <GraduationCap size={18} /> },
          { id: 'devotional' as AppPage, label: 'Devocional', icon: <Heart size={18} /> },
          { id: 'library' as AppPage, label: 'Biblioteca', icon: <LibraryBig size={18} /> },
          { id: 'analytics' as AppPage, label: 'Evolução', icon: <TrendingUp size={18} /> },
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

      {/* Global Search Modal (Ctrl+K) */}
      <TheologyDialog
        open={globalSearchOpen}
        title="Busca global"
        description="Pesquise em aulas, textos bíblicos, devocionais e referências bibliográficas."
        onClose={() => setGlobalSearchOpen(false)}
      >
        <div className="th-stack-sm">
          <TheologySearchBar
            value={globalQuery}
            onChange={setGlobalQuery}
            placeholder="Digite pelo menos 2 caracteres (ex.: Romanos, Hermenêutica, Gênesis)…"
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
          await db.highlights.delete(id);
          await refreshAllData();
          setToast('Destaque removido.');
        }}
      />

      <TheologySnackbar message={toast} onDismiss={() => setToast('')} />
    </div>
  );
}
