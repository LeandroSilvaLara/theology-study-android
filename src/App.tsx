import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Activity, AlarmClock, ArrowDownToLine, ArrowLeft, ArrowUpRight, BookMarked, BookOpen,
  CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, Cloud, CloudOff,
  Database, Download, FileText, GraduationCap, Heart, Home, LibraryBig, ListChecks,
  LoaderCircle, LogIn, LogOut, Menu, NotebookPen, RefreshCw, Search, Settings,
  ShieldCheck, SlidersHorizontal, Smartphone, Upload, X,
} from 'lucide-react';
import {
  acquisitions, assignments, books, devotionals, disciplines, formatDate, indexes,
  lessonCount, lessons, monthLabel, sourceInfo, todayISO, weeklyGrid, methodSources, modelSections,
} from './lib/plan';
import { allRecords, deleteScopeRecords, getRecord, recordKey, saveRecord, type EntityType, type ProgressPayload, type ProgressRecord } from './lib/db';
import { cloudConfigured, supabase, syncProgress } from './lib/supabase';

type Page = 'dashboard' | 'lessons' | 'devotional' | 'library' | 'indexes' | 'deliveries' | 'method' | 'settings';
type User = { id: string; email?: string } | null;
const navItems: Array<{ id: Page; label: string; icon: typeof Home }> = [
  { id: 'dashboard', label: 'Visão geral', icon: Home },
  { id: 'lessons', label: 'Aulas 2027', icon: CalendarDays },
  { id: 'devotional', label: 'Devocionais', icon: Heart },
  { id: 'library', label: 'Bibliografia', icon: LibraryBig },
  { id: 'indexes', label: 'Índices dos livros', icon: BookMarked },
  { id: 'deliveries', label: 'Entregas e avaliações', icon: ListChecks },
  { id: 'method', label: 'Método e fontes', icon: FileText },
  { id: 'settings', label: 'Dados e sincronização', icon: Settings },
];
const monthNames = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const dateInput = (d: string) => d || todayISO();

function ProgressBar({ value, color = 'blue' }: { value: number; color?: string }) {
  return <div className="progress-track"><div className={`progress-fill ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }}/></div>;
}
function StatCard({ label, value, sub, icon: Icon, color }: { label: string; value: string | number; sub: string; icon: typeof Activity; color: string }) {
  return <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={19}/></div><div className="stat-copy"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div></div>;
}
function Empty({ text }: { text: string }) { return <div className="empty-state"><BookOpen size={27}/><p>{text}</p></div>; }

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [records, setRecords] = useState<Record<string, ProgressRecord>>({});
  const [user, setUser] = useState<User>(null);
  const [syncState, setSyncState] = useState<'local'|'ready'|'syncing'|'synced'|'error'>('local');
  const [syncMessage, setSyncMessage] = useState('');
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [monthFilter, setMonthFilter] = useState('Todos');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login'|'signup'>('login');
  const [busy, setBusy] = useState(false);
  const syncTimer = useRef<number | null>(null);

  const refreshRecords = useCallback(async () => {
    const all = await allRecords(user?.id ?? 'guest');
    const map: Record<string, ProgressRecord> = {};
    all.forEach(r => { map[`${r.entityType}:${r.entityId}`] = r; });
    setRecords(map);
  }, [user]);
  useEffect(() => { void refreshRecords(); }, [refreshRecords]);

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
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const update = useCallback(async (type: EntityType, id: string, payload: ProgressPayload) => {
    const scope = user?.id ?? 'guest';
    await saveRecord(type, id, payload, scope);
    const r = await getRecord(type, id, scope);
    if (r) setRecords(prev => ({ ...prev, [`${r.entityType}:${r.entityId}`]: r }));
    setToast('Progresso salvo neste aparelho.');
    if (user && supabase) {
      setSyncState('ready');
      setSyncMessage('Alteração local pendente; sincronização automática em andamento.');
      if (syncTimer.current !== null) window.clearTimeout(syncTimer.current);
      const userId = user.id;
      syncTimer.current = window.setTimeout(async () => {
        setSyncState('syncing');
        try {
          const result = await syncProgress(userId);
          await refreshRecords();
          setSyncState('synced');
          setSyncMessage(`Sincronização concluída: ${result.pulled} recebidos e ${result.pushed} enviados.`);
        } catch (e) {
          setSyncState('error');
          setSyncMessage(e instanceof Error ? e.message : 'Falha na sincronização automática.');
        }
      }, 1800);
    }
  }, [user, refreshRecords]);

  const counts = useMemo(() => {
    const values = Object.values(records);
    return {
      lessons: values.filter(r => r.entityType === 'lesson' && r.payload.status === 'Sim').length,
      readings: values.filter(r => r.entityType === 'lesson' && r.payload.readingStatus === 'Concluído').length,
      devotionals: values.filter(r => r.entityType === 'devotional' && r.payload.completed).length,
      assignments: values.filter(r => r.entityType === 'assignment' && r.payload.status === 'Sim').length,
    };
  }, [records]);

  const nextLesson = useMemo(() => lessons.find(l => l.date >= todayISO()) ?? lessons[lessons.length - 1], []);
  const todayDevotional = useMemo(() => devotionals.find(d => d.date === todayISO()) ?? devotionals.find(d => d.date >= todayISO()) ?? devotionals[devotionals.length - 1], []);
  const progressPct = Math.round(counts.lessons / lessonCount * 100);
  const devPct = Math.round(counts.devotionals / devotionals.length * 100);

  const performSync = useCallback(async () => {
    if (!user || !supabase) { setPage('settings'); return; }
    setBusy(true); setSyncState('syncing'); setSyncMessage('Sincronizando seus registros locais com a nuvem…');
    try {
      const result = await syncProgress(user.id);
      await refreshRecords();
      setSyncState('synced');
      setSyncMessage(`Sincronização concluída: ${result.pulled} registros recebidos e ${result.pushed} enviados.`);
    } catch (e) {
      setSyncState('error');
      setSyncMessage(e instanceof Error ? e.message : 'Não foi possível sincronizar.');
    } finally { setBusy(false); }
  }, [user, refreshRecords]);

  useEffect(() => {
    if (!user || !supabase) return;
    void performSync();
    const onOnline = () => { void performSync(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [user, performSync]);

  const authSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    try {
      const result = authMode === 'signup'
        ? await supabase.auth.signUp({ email: authEmail, password: authPassword })
        : await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
      if (result.error) throw result.error;
      setToast(authMode === 'signup' ? 'Cadastro enviado. Verifique seu e-mail se a confirmação estiver ativada.' : 'Sessão iniciada.');
      setAuthPassword('');
      if (result.data.session?.user) {
        setUser({ id: result.data.session.user.id, email: result.data.session.user.email });
        setSyncMessage('Entre na conta em cada dispositivo para compartilhar seu progresso.');
      } else if (authMode === 'signup') {
        setSyncMessage('Cadastro recebido. Confirme seu e-mail e depois entre para habilitar a sincronização.');
      }
    } catch (e) { setSyncMessage(e instanceof Error ? e.message : 'Falha na autenticação.'); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null); setSyncState('local'); setSyncMessage('Sessão encerrada. Seus dados locais permanecem neste aparelho.');
  };

  const deleteAccount = async () => {
    if (!user || !supabase) return;
    const confirmed = window.confirm('Excluir sua conta e todos os registros sincronizados? Esta ação não pode ser desfeita. O progresso local deste aparelho também será apagado.');
    if (!confirmed) return;
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: true } });
      if (error) throw error;
      await deleteScopeRecords(user.id);
      await supabase.auth.signOut();
      setUser(null);
      setSyncState('local');
      setSyncMessage('Conta e dados sincronizados excluídos.');
      const guests = await allRecords('guest');
      const map: Record<string, ProgressRecord> = {};
      guests.forEach(r => { map[`${r.entityType}:${r.entityId}`] = r; });
      setRecords(map);
      setToast('Conta excluída.');
    } catch (e) {
      setSyncState('error');
      setSyncMessage(e instanceof Error ? e.message : 'Não foi possível excluir a conta.');
    } finally { setBusy(false); }
  };

  const backup = async () => {
    const all = await allRecords(user?.id ?? 'guest');
    const data = { format: 'plano-teologico-backup', version: 1, exportedAt: new Date().toISOString(), records: all };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `plano-teologico-backup-${todayISO()}.json`; a.click(); URL.revokeObjectURL(url);
    setToast('Backup exportado. Guarde o arquivo em local seguro.');
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.format !== 'plano-teologico-backup' || !Array.isArray(data.records)) throw new Error('Arquivo de backup inválido.');
      const scope = user?.id ?? 'guest';
      for (const r of data.records as ProgressRecord[]) {
        if (r?.entityType && r.entityId && r.updatedAt) {
          const key = recordKey(r.entityType, r.entityId, scope);
          const existing = await getRecord(r.entityType, r.entityId, scope);
          if (!existing || new Date(r.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
            const { db } = await import('./lib/db');
            await db.records.put({ ...r, key, scope, syncedAt: null });
          }
        }
      }
      await refreshRecords();
      if (user && supabase) {
        setSyncState('syncing');
        const result = await syncProgress(user.id);
        await refreshRecords();
        setSyncState('synced');
        setSyncMessage(`Backup mesclado e sincronizado: ${result.pushed} registros enviados.`);
      }
      setToast('Backup importado sem apagar os dados mais recentes.');
    } catch (e) { setToast(e instanceof Error ? e.message : 'Não foi possível importar o backup.'); }
  };

  const pageTitle = navItems.find(n => n.id === page)?.label ?? 'Visão geral';
  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><BookOpen size={21}/></div><div><b>Plano Teológico</b><span>Programa de estudos · 2027</span></div><button className="icon-button mobile-close" onClick={() => setMobileMenu(false)} aria-label="Fechar menu"><X size={18}/></button></div>
      <div className="sidebar-label">ESPAÇO DE ESTUDO</div>
      <nav>{navItems.map(item => <button key={item.id} className={`nav-link ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setMobileMenu(false); }}><item.icon size={18}/><span>{item.label}</span>{item.id === 'devotional' && <i className="nav-count">365</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="year-card"><div className="year-card-icon"><GraduationCap size={18}/></div><div><b>Jornada 2027</b><span>01 jan — 31 dez</span></div></div><span className="sidebar-version">Conteúdo-base v1.0 · Plano anual</span></div>
    </aside>
    {mobileMenu && <button className="scrim" onClick={() => setMobileMenu(false)} aria-label="Fechar menu"/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Abrir menu"><Menu size={20}/></button><div><span className="eyebrow">PLANO DE FORMAÇÃO</span><h1>{pageTitle}</h1></div></div><div className="topbar-right"><div className={`sync-pill ${syncState}`}><span/>{syncState === 'syncing' ? 'Sincronizando' : syncState === 'synced' ? 'Sincronizado' : syncState === 'error' ? 'Falha na sincronização' : user ? 'Conectado' : 'Modo local'}</div><button className="avatar-button" onClick={() => setPage('settings')} title={user?.email ?? 'Configurações'}>{user?.email?.slice(0,1).toUpperCase() ?? 'W'}</button></div></header>
      <div className="page-content">
        {page === 'dashboard' && <Dashboard counts={counts} progressPct={progressPct} devPct={devPct} nextLesson={nextLesson} todayDevotional={todayDevotional} records={records} onNavigate={setPage} />}
        {page === 'lessons' && <LessonsPage records={records} update={update} search={search} setSearch={setSearch} disciplineFilter={disciplineFilter} setDisciplineFilter={setDisciplineFilter} statusFilter={statusFilter} setStatusFilter={setStatusFilter} expanded={expanded} setExpanded={setExpanded}/>}
        {page === 'devotional' && <DevotionalPage records={records} update={update} search={search} setSearch={setSearch} monthFilter={monthFilter} setMonthFilter={setMonthFilter} expanded={expanded} setExpanded={setExpanded}/>}
        {page === 'library' && <LibraryPage search={search} setSearch={setSearch} disciplineFilter={disciplineFilter} setDisciplineFilter={setDisciplineFilter}/>}
        {page === 'indexes' && <IndexesPage search={search} setSearch={setSearch} disciplineFilter={disciplineFilter} setDisciplineFilter={setDisciplineFilter}/>}
        {page === 'deliveries' && <DeliveriesPage records={records} update={update} search={search} setSearch={setSearch}/>}
        {page === 'method' && <MethodPage/>}
        {page === 'settings' && <SettingsPage user={user} syncState={syncState} syncMessage={syncMessage} busy={busy} authEmail={authEmail} setAuthEmail={setAuthEmail} authPassword={authPassword} setAuthPassword={setAuthPassword} authMode={authMode} setAuthMode={setAuthMode} authSubmit={authSubmit} logout={logout} performSync={performSync} deleteAccount={deleteAccount} backup={backup} restore={restore}/>}
      </div>
      <footer className="footer"><span>Plano Teológico 2027</span><span><a href="/politica-de-privacidade.html" target="_blank" rel="noreferrer">Privacidade</a> · <a href="/solicitar-exclusao.html" target="_blank" rel="noreferrer">Excluir conta</a> · <a href="https://www.bibliaonline.com.br/" target="_blank" rel="noreferrer">Bíblia online</a></span></footer>
    </main>
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function Dashboard({ counts, progressPct, devPct, nextLesson, todayDevotional, records, onNavigate }: any) {
  const recent = lessons.filter(l => l.date <= todayISO()).slice(-5).reverse();
  const upcoming = nextLesson;
  const subjectProgress = disciplines.map(name => {
    const all = lessons.filter(l => l['Matéria'] === name);
    const done = all.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
    return { name, done, total: all.length, pct: Math.round(done / all.length * 100) };
  });
  const monthly = monthNames.map((name, i) => {
    const m = String(i + 1).padStart(2, '0');
    const monthLessons = lessons.filter(l => l.date.slice(5,7) === m);
    const done = monthLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
    return { name: name.slice(0,3), total: monthLessons.length, done };
  });
  const maxMonth = Math.max(1, ...monthly.map(m => m.total));
  return <div className="stack-lg">
    <section className="welcome-banner"><div className="welcome-copy"><span className="banner-kicker">DISCIPLINA · CONHECIMENTO · DEVOÇÃO</span><h2>Uma jornada de formação<br/><em>para a glória de Deus.</em></h2><p>Organize suas aulas, acompanhe suas leituras e registre o crescimento ao longo do ano.</p><button className="button button-light" onClick={() => onNavigate('lessons')}>Abrir calendário <ChevronRight size={16}/></button></div><div className="banner-emblem"><div className="emblem-circle"><BookOpen size={44}/><span>2027</span></div><div className="emblem-ring ring-one"/><div className="emblem-ring ring-two"/></div></section>
    <section className="stats-grid"><StatCard label="Encontros concluídos" value={`${counts.lessons}/${lessonCount}`} sub={`${progressPct}% do calendário anual`} icon={GraduationCap} color="blue"/><StatCard label="Devocionais realizados" value={`${counts.devotionals}/365`} sub={`${devPct}% da leitura diária`} icon={Heart} color="rose"/><StatCard label="Leituras concluídas" value={counts.readings} sub="Unidades prescritas nas aulas" icon={BookMarked} color="amber"/><StatCard label="Entregas realizadas" value={`${counts.assignments}/${assignments.length}`} sub="Trabalhos e avaliações" icon={ListChecks} color="green"/></section>
    <section className="dashboard-grid"><div className="panel next-panel"><div className="panel-heading"><div><span className="eyebrow">PRÓXIMO ENCONTRO</span><h3>{upcoming?.['Matéria'] ?? 'Calendário de aulas'}</h3></div><span className="date-badge"><CalendarDays size={14}/>{formatDate(upcoming?.date ?? '')}</span></div>{upcoming && <><div className="next-class-title">{String(upcoming['Tópico'] ?? '')}</div><div className="meta-row"><span><AlarmClock size={14}/>{String(upcoming['Horário'] ?? '19:30–21:00')}</span><span><BookOpen size={14}/>{String(upcoming['Texto bíblico-base'] ?? '')}</span></div><p className="muted">{String(upcoming['Pergunta-guia'] ?? '')}</p><button className="text-button" onClick={() => onNavigate('lessons')}>Ver conteúdo da aula <ArrowUpRight size={15}/></button></>}</div>
    <div className="panel devotional-panel"><div className="panel-heading"><div><span className="eyebrow">{todayDevotional?.date === todayISO() ? 'DEVOCIONAL DO DIA' : 'PRÓXIMO DEVOCIONAL'}</span><h3>{todayDevotional ? formatDate(todayDevotional.date) : 'Leitura diária'}</h3></div><div className="round-icon rose"><Heart size={18}/></div></div><div className="scripture-title">{String(todayDevotional?.['Leitura bíblica anual (ordem canônica)'] ?? 'Gênesis 1–3')}</div><p className="muted">{String(todayDevotional?.['Leitura devocional'] ?? '')}</p><div className="devotional-verse">{String(todayDevotional?.['Para meditar e orar'] ?? '')}</div><button className="text-button" onClick={() => onNavigate('devotional')}>Abrir devocional <ArrowUpRight size={15}/></button></div></section>
    <section className="dashboard-grid lower-grid"><div className="panel"><div className="panel-heading"><div><span className="eyebrow">ACOMPANHAMENTO</span><h3>Progresso por disciplina</h3></div><span className="subtle-tag">Ano 2027</span></div><div className="subject-progress">{subjectProgress.map(s => <div className="subject-row" key={s.name}><div className="subject-line"><span>{s.name}</span><b>{s.done}/{s.total}</b></div><ProgressBar value={s.pct}/></div>)}</div></div><div className="panel"><div className="panel-heading"><div><span className="eyebrow">VISÃO ANUAL</span><h3>Distribuição mensal das aulas</h3></div></div><div className="monthly-chart">{monthly.map(m => <div className="month-bar" key={m.name}><div className="bar-stack"><div className="bar-done" style={{height:`${m.done/maxMonth*100}%`}}/><div className="bar-total" style={{height:`${Math.max(5,(m.total-m.done)/maxMonth*100)}%`}}/></div><span>{m.name}</span></div>)}</div><div className="chart-legend"><span><i className="legend-done"/>Concluídas</span><span><i className="legend-total"/>Previstas</span></div></div></section>
    <section className="panel quick-panel"><div className="panel-heading"><div><span className="eyebrow">ACESSO RÁPIDO</span><h3>Continue de onde parou</h3></div></div><div className="quick-grid"><button onClick={() => onNavigate('lessons')}><CalendarDays/><span><b>Calendário completo</b><small>261 encontros programados</small></span><ChevronRight/></button><button onClick={() => onNavigate('library')}><LibraryBig/><span><b>Bibliografia</b><small>{books.length} referências de estudo</small></span><ChevronRight/></button><button onClick={() => onNavigate('indexes')}><BookMarked/><span><b>Índices dos livros</b><small>Capítulos e unidades de leitura</small></span><ChevronRight/></button><button onClick={() => onNavigate('deliveries')}><ListChecks/><span><b>Trabalhos e avaliações</b><small>{assignments.length} entregas planejadas</small></span><ChevronRight/></button></div></section>
  </div>;
}

function LessonsPage({ records, update, search, setSearch, disciplineFilter, setDisciplineFilter, statusFilter, setStatusFilter, expanded, setExpanded }: any) {
  const [visibleCount, setVisibleCount] = useState(24);
  useEffect(() => { setVisibleCount(24); }, [search, disciplineFilter, statusFilter]);
  const filtered = lessons.filter(l => {
    const q = search.toLowerCase();
    const text = [l['Tópico'],l['Texto bíblico-base'],l['Leitura prescrita (índice / seção)'],l['Exercício de treinamento baseado na leitura'],l['Matéria']].join(' ').toLowerCase();
    const status = records[`lesson:${l.id}`]?.payload.status ?? 'Não';
    return (!q || text.includes(q)) && (disciplineFilter === 'Todas' || l['Matéria'] === disciplineFilter) && (statusFilter === 'Todos' || status === statusFilter);
  });
  const done = lessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
  const visibleLessons = filtered.slice(0, visibleCount);
  return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">PROGRAMA ANUAL</span><h2>Calendário de aulas</h2><p>261 encontros de segunda a sexta, inclusive feriados. Cada aula inclui leitura, exercício e roteiro de 90 minutos.</p></div><div className="intro-metric"><b>{done}/{lessonCount}</b><span>encontros concluídos</span><ProgressBar value={done/lessonCount*100}/></div></div>
    <div className="filter-bar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar assunto, texto bíblico ou leitura…"/></div><select value={disciplineFilter} onChange={e=>setDisciplineFilter(e.target.value)}><option>Todas</option>{disciplines.map(d=><option key={d}>{d}</option>)}</select><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>Todos</option><option>Não</option><option>Parcial</option><option>Sim</option></select><span className="result-count">{filtered.length} encontros</span></div>
    <div className="lesson-list">{visibleLessons.map(l=>{ const rec=records[`lesson:${l.id}`]; const isOpen=expanded===l.id; const status=rec?.payload.status??'Não'; return <article className={`lesson-card ${status==='Sim'?'is-done':''}`} key={l.id}><div className="lesson-main"><div className="lesson-date"><b>{l.date.slice(8,10)}</b><span>{monthLabel(l.date)}</span><small>{String(l['Dia']??'')}</small></div><div className="lesson-info"><div className="lesson-tags"><span className="discipline-tag">{String(l['Matéria']??'')}</span><span className={`type-tag ${l['Tipo']==='Revisão'?'review':''}`}>{String(l['Tipo']??'Aula')}</span><span className="class-time">{String(l['Horário']??'')}</span></div><h3>{String(l['Tópico']??'')}</h3><div className="lesson-scripture"><BookOpen size={14}/>{String(l['Texto bíblico-base']??'')}</div><p>{String(l['Pergunta-guia']??'')}</p></div><div className="lesson-actions"><select className={`status-select ${status==='Sim'?'done':status==='Parcial'?'partial':''}`} aria-label="Status da aula" value={status} onChange={e=>update('lesson',l.id,{status:e.target.value})}><option>Não</option><option>Parcial</option><option>Sim</option></select><button className="icon-button" onClick={()=>setExpanded(isOpen?null:l.id)} aria-label="Expandir aula">{isOpen?<ChevronDown/>:<ChevronRight/>}</button></div></div>{isOpen&&<div className="lesson-detail"><div className="detail-grid"><Detail label="Leitura preparatória" value={l['Leitura preparatória (livros que você tem)']}/><Detail label="Leitura prescrita no índice" value={l['Leitura prescrita (índice / seção)']}/><Detail label="Exercício da aula" value={l['Exercício de treinamento baseado na leitura']}/><Detail label="Roteiro de 90 minutos" value={l['Roteiro da aula (90 min)']}/><Detail label="Evidência de aprendizagem" value={l['Evidência de aprendizagem']}/><Detail label="Fonte / edição" value={l['Fonte do índice / observação de edição']}/></div><div className="lesson-detail-controls"><label>Status da leitura<select value={rec?.payload.readingStatus??'Não iniciado'} onChange={e=>update('lesson',l.id,{readingStatus:e.target.value})}><option>Não iniciado</option><option>Em andamento</option><option>Concluído</option></select></label><label className="notes-field">Minhas anotações<textarea value={rec?.payload.note??''} onChange={e=>update('lesson',l.id,{note:e.target.value})} placeholder="Registre observações, dúvidas e aplicações…" rows={3}/></label></div></div>}</article>})}{!filtered.length&&<Empty text="Nenhuma aula corresponde aos filtros selecionados."/>}</div>
    {filtered.length > 0 && <div className="list-footer"><span>Exibindo {visibleLessons.length} de {filtered.length} encontros</span>{visibleLessons.length < filtered.length && <button className="load-more-button" onClick={() => setVisibleCount(current => Math.min(current + 24, filtered.length))}>Carregar mais {Math.min(24, filtered.length - visibleLessons.length)} encontros</button>}</div>}
  </div>;
}
function Detail({label,value}: {label:string;value:unknown}) { return <div className="detail-block"><b>{label}</b><p>{String(value??'—')}</p></div>; }

function DevotionalPage({ records, update, search, setSearch, monthFilter, setMonthFilter, expanded, setExpanded }: any) {
  const [visibleCount, setVisibleCount] = useState(30);
  useEffect(() => { setVisibleCount(30); }, [search, monthFilter]);
  const filtered=devotionals.filter(d=>{const q=search.toLowerCase();const text=[d['Leitura bíblica anual (ordem canônica)'],d['Leitura devocional'],d['Para meditar e orar'],d['Bloco do mês']].join(' ').toLowerCase();const month=d.date.slice(5,7);return (!q||text.includes(q))&&(monthFilter==='Todos'||month===monthFilter);});
  const done=devotionals.filter(d=>records[`devotional:${d.id}`]?.payload.completed).length;
  const visibleDevotionals=filtered.slice(0,visibleCount);
  return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">LEITURA E ORAÇÃO</span><h2>Devocional diário</h2><p>365 dias de leitura bíblica em ordem canônica, meditação e acompanhamento pessoal.</p></div><div className="intro-metric"><b>{done}/365</b><span>dias realizados</span><ProgressBar value={done/365*100} color="rose"/></div></div><div className="filter-bar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar passagem, livro ou tema…"/></div><select value={monthFilter} onChange={e=>setMonthFilter(e.target.value)}><option value="Todos">Todos os meses</option>{monthNames.map((m,i)=><option value={String(i+1).padStart(2,'0')} key={m}>{m}</option>)}</select><span className="result-count">{filtered.length} dias</span></div><div className="devotional-list">{visibleDevotionals.map(d=>{const rec=records[`devotional:${d.id}`];const open=expanded===d.id;const complete=!!rec?.payload.completed;return <article className={`devotional-card ${complete?'completed':''}`} key={d.id}><div className="devotional-card-top"><div className="dev-date"><b>{d.date.slice(8,10)}</b><span>{monthLabel(d.date)}</span></div><div className="dev-main"><span className="eyebrow">{String(d['Dia']??'')} · {String(d['Bloco do mês']??'')}</span><h3>{String(d['Leitura bíblica anual (ordem canônica)']??'')}</h3><p>{String(d['Leitura devocional']??'')}</p></div><label className="check-toggle"><input type="checkbox" checked={complete} onChange={e=>update('devotional',d.id,{completed:e.target.checked})}/><span><Check size={15}/></span></label><button className="icon-button" onClick={()=>setExpanded(open?null:d.id)} aria-label="Abrir meditação">{open?<ChevronDown/>:<ChevronRight/>}</button></div>{open&&<div className="devotional-detail"><div className="meditation-box"><span>PARA MEDITAR E ORAR</span><p>{String(d['Para meditar e orar']??'')}</p></div><label className="notes-field">Registro pessoal / oração respondida<textarea rows={4} value={rec?.payload.note??''} onChange={e=>update('devotional',d.id,{note:e.target.value})} placeholder="Escreva sua meditação, oração ou registro…"/></label></div>}</article>})}{!filtered.length&&<Empty text="Nenhum devocional encontrado para esta busca."/>}</div>{filtered.length > 0 && <div className="list-footer"><span>Exibindo {visibleDevotionals.length} de {filtered.length} devocionais</span>{visibleDevotionals.length < filtered.length && <button className="load-more-button" onClick={() => setVisibleCount(current => Math.min(current + 30, filtered.length))}>Carregar mais {Math.min(30, filtered.length - visibleDevotionals.length)} devocionais</button>}</div>}</div>;
}

function LibraryPage({ search,setSearch,disciplineFilter,setDisciplineFilter }: any) {
  const filtered=books.filter(b=>{const q=search.toLowerCase();const text=[b['Livro'],b['Autor(es)'],b['Editora (edição localizada)'],b['Uso no plano']].join(' ').toLowerCase();return (!q||text.includes(q))&&(disciplineFilter==='Todas'||b['Matéria']===disciplineFilter);});
  return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">BIBLIOGRAFIA PRESERVADA</span><h2>Livros do programa</h2><p>Obras, autores, editoras, localização e função no percurso conforme a planilha-base.</p></div><div className="intro-metric"><b>{books.length}</b><span>registros bibliográficos</span></div></div><div className="filter-bar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar livro, autor ou editora…"/></div><select value={disciplineFilter} onChange={e=>setDisciplineFilter(e.target.value)}><option>Todas</option>{disciplines.map(d=><option key={d}>{d}</option>)}</select><span className="result-count">{filtered.length} obras</span></div><div className="book-list">{filtered.map(b=><article className="book-card" key={b.id}><div className="book-icon"><BookMarked size={19}/></div><div className="book-body"><span className="eyebrow">{String(b['Matéria']??'')}</span><h3>{String(b['Livro']??'')}</h3><p className="book-author">{String(b['Autor(es)']??'')}</p><div className="book-meta"><span><LibraryBig size={13}/>{String(b['Editora (edição localizada)']??'Editora não confirmada')}</span><span><BookOpen size={13}/>{String(b['Onde está']??'')}</span></div><div className="book-use"><b>{String(b['Uso no plano']??'')}</b><span>{String(b['Nível / etapa']??'')} · {String(b['Função no percurso']??'')}</span></div>{b['Fonte de confirmação / observação']&&<p className="book-source">{String(b['Fonte de confirmação / observação']).startsWith('http')?<a href={String(b['Fonte de confirmação / observação'])} target="_blank" rel="noreferrer">Consultar edição / fonte <ArrowUpRight size={12}/></a>:String(b['Fonte de confirmação / observação'])}</p>}</div></article>)}</div><section className="panel"><div className="panel-heading"><div><span className="eyebrow">AQUISIÇÕES OPCIONAIS</span><h3>Obras recomendadas para ampliar o acervo</h3></div><span className="subtle-tag">{acquisitions.length} sugestões</span></div><div className="acquisition-list">{acquisitions.map((a,i)=><div className="acquisition-row" key={i}><div><b>{String(a['Livro']??'')}</b><span>{String(a['Autor(es)']??'')} · {String(a['Editora']??'')}</span><small>{String(a['Por que indicado']??'')}</small></div><div className="acquisition-price"><strong>{String(a['Faixa observada']??'Preço não informado')}</strong><small>{String(a['Prioridade']??'')}</small>{a['Onde foi consultado']&&<span>{String(a['Onde foi consultado'])}</span>}</div></div>)}</div></section><div className="notice"><ShieldCheck size={17}/><p>O aplicativo apresenta a bibliografia fornecida na planilha. Não substitui títulos, autores ou editoras. Diferenças entre edições continuam registradas nas observações.</p></div></div>;
}

function IndexesPage({search,setSearch,disciplineFilter,setDisciplineFilter}:any) {
 const filtered=indexes.filter(i=>{const q=search.toLowerCase();const text=[i['Disciplina'],i['Livro / autor'],i['Unidade'],i['Título ou conteúdo da unidade']??i['Título / conteúdo da unidade'],i['Status do índice']].join(' ').toLowerCase();return (!q||text.includes(q))&&(disciplineFilter==='Todas'||i['Disciplina']===disciplineFilter);});
 return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">LOCALIZAÇÃO DE LEITURAS</span><h2>Índices dos livros</h2><p>Consulte capítulos, lições, seções, páginas localizadas e notas sobre a edição correspondente.</p></div><div className="intro-metric"><b>{indexes.length}</b><span>unidades indexadas</span></div></div><div className="filter-bar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar obra, capítulo ou seção…"/></div><select value={disciplineFilter} onChange={e=>setDisciplineFilter(e.target.value)}><option>Todas</option>{disciplines.map(d=><option key={d}>{d}</option>)}</select><span className="result-count">{filtered.length} unidades</span></div><div className="index-list">{filtered.map(i=><article className="index-card" key={String(i.id)}><div className="index-unit"><span>UNIDADE</span><b>{String(i['Unidade']??'—')}</b>{i['Página inicial*']&&<small>p. {String(i['Página inicial*'])}</small>}</div><div className="index-main"><span className="eyebrow">{String(i['Disciplina']??'')}</span><h3>{String(i['Título ou conteúdo da unidade']??i['Título / conteúdo da unidade']??'')}</h3><p>{String(i['Livro / autor']??'')}</p><div className="index-status">{String(i['Status do índice']??'')}</div>{i['Edição / observação']&&<small>{String(i['Edição / observação'])}</small>}{i['Fonte pública']&&<a href={String(i['Fonte pública'])} target="_blank" rel="noreferrer">Fonte do índice <ArrowUpRight size={12}/></a>}</div></article>)}</div></div>;
}

function DeliveriesPage({records,update,search,setSearch}:any) {
 const filtered=assignments.filter(a=>[a['Matéria'],a['Entrega ou avaliação'],a['Critério']].join(' ').toLowerCase().includes(search.toLowerCase()));
 const complete=assignments.filter(a=>records[`assignment:${a.id}`]?.payload.status==='Sim').length;
 return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">AVALIAÇÕES E PRODUÇÕES</span><h2>Entregas e avaliações</h2><p>Organize fichas exegéticas, provas, revisões e sermões previstos no programa.</p></div><div className="intro-metric"><b>{complete}/{assignments.length}</b><span>entregas realizadas</span><ProgressBar value={complete/assignments.length*100} color="green"/></div></div><div className="filter-bar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar avaliação ou disciplina…"/></div><span className="result-count">{filtered.length} entregas</span></div><div className="delivery-list">{filtered.map(a=>{const r=records[`assignment:${a.id}`];const st=r?.payload.status??'Não';return <article className="delivery-card" key={a.id}><div className="delivery-date"><CalendarDays size={15}/>{formatDate(a.date)}</div><div className="delivery-content"><span className="eyebrow">{String(a['Matéria']??'')}</span><h3>{String(a['Entrega ou avaliação']??'')}</h3><p>{String(a['Critério']??'')}</p><small>Modelo: {String(a['Modelo (aba Modelos)']??'—')}</small><label className="notes-field">Observações<textarea rows={2} value={r?.payload.observations??''} onChange={e=>update('assignment',a.id,{observations:e.target.value})} placeholder="Observações, comentários e correções…"/></label></div><div className="delivery-status"><select className={`status-select ${st==='Sim'?'done':st==='Parcial'?'partial':''}`} value={st} onChange={e=>update('assignment',a.id,{status:e.target.value})}><option>Não</option><option>Parcial</option><option>Sim</option></select><label>Nota<input type="number" min="0" max="10" step="0.1" value={r?.payload.grade??''} onChange={e=>update('assignment',a.id,{grade:e.target.value===''?null:Number(e.target.value)})} placeholder="—"/></label></div></article>})}{!filtered.length&&<Empty text="Nenhuma entrega encontrada."/>}</div></div>;
}

function MethodPage() {
 return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">DIRETRIZES PEDAGÓGICAS</span><h2>Método e fontes</h2><p>Princípios curriculares e referências que fundamentam a sequência do programa.</p></div></div><div className="method-grid">{methodSources.map((m,i)=><article className="method-card" key={i}><span className="method-number">{String(i+1).padStart(2,'0')}</span><span className="eyebrow">{String(m['Bloco']??'')}</span><h3>{String(m['Princípio ou sequência']??'')}</h3><p>{String(m['Aplicação no plano 2027']??'')}</p>{m['Fonte / URL']&&<a href={String(m['Fonte / URL'])} target="_blank" rel="noreferrer">Consultar referência <ArrowUpRight size={13}/></a>}</article>)}</div><div className="panel"><div className="panel-heading"><div><span className="eyebrow">ROTINA SEMANAL</span><h3>Distribuição das disciplinas</h3></div></div><div className="weekly-grid">{weeklyGrid.map((w,i)=><div key={i} className="weekly-item"><span>{String(w['Dia']??'')}</span><div><b>{String(w['Matéria']??'')}</b><small>{String(w['Horário']??'')} · {String(w['Período']??'')}</small></div><strong>{String(w['Aulas no ano']??'')}</strong></div>)}</div></div><section className="panel"><div className="panel-heading"><div><span className="eyebrow">FERRAMENTAS DE TRABALHO</span><h3>Modelos e rubricas de treinamento</h3></div><NotebookPen size={20}/></div><div className="model-grid">{modelSections.map((section,i)=><article className="model-card" key={i}><h4>{section.title}</h4>{section.rows.map((r,j)=><div className="model-line" key={j}><b>{r.label}</b>{r.description&&<p>{r.description}</p>}</div>)}</article>)}</div></section><div className="notice"><ShieldCheck size={17}/><p>Os exercícios e conteúdos pedagógicos são os registrados na planilha-fonte. Este aplicativo organiza a execução e o acompanhamento; não reescreve nem substitui a bibliografia.</p></div></div>;
}

function SettingsPage({user,syncState,syncMessage,busy,authEmail,setAuthEmail,authPassword,setAuthPassword,authMode,setAuthMode,authSubmit,logout,performSync,deleteAccount,backup,restore}:any) {
 return <div className="stack-lg"><div className="page-intro"><div><span className="eyebrow">CONTA · BACKUP · PRIVACIDADE</span><h2>Dados e sincronização</h2><p>Seu progresso é salvo localmente e pode ser sincronizado entre dispositivos com a mesma conta.</p></div></div><div className="settings-grid"><section className="panel settings-panel"><div className="settings-heading"><div className="round-icon blue"><Database size={19}/></div><div><h3>Armazenamento local</h3><p>O progresso é mantido neste aparelho mesmo sem internet.</p></div><span className="settings-state">Ativo</span></div><div className="settings-features"><div><CheckCircle2/>Aulas, leituras e status</div><div><CheckCircle2/>Notas pessoais e devocionais</div><div><CheckCircle2/>Backup manual em JSON</div></div><button className="button button-secondary full" onClick={backup}><Download size={16}/> Exportar backup</button><label className="button button-ghost full file-button"><Upload size={16}/> Restaurar backup<input type="file" accept="application/json" onChange={e=>restore(e.target.files?.[0])}/></label></section>
 <section className="panel settings-panel"><div className="settings-heading"><div className="round-icon green"><Cloud size={19}/></div><div><h3>Sincronização em nuvem</h3><p>Compartilha seu progresso entre celular e computador.</p></div><span className={`settings-state ${cloudConfigured?'':'warning'}`}>{cloudConfigured?'Configurável':'Pendente'}</span></div>{!cloudConfigured?<div className="config-warning"><CloudOff size={19}/><div><b>Projeto Supabase ainda não conectado</b><p>Para ativar autenticação e nuvem, configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env. O modo offline continua funcionando.</p></div></div>:user?<><div className="account-chip"><div className="account-avatar">{user.email?.slice(0,1).toUpperCase()}</div><div><b>{user.email}</b><small>Conta conectada</small></div></div><button className="button button-primary full" onClick={performSync} disabled={busy}><RefreshCw size={16} className={busy?'spin':''}/> Sincronizar agora</button><button className="button button-ghost full" onClick={logout}><LogOut size={16}/> Sair da conta</button><button className="button button-danger full" onClick={deleteAccount} disabled={busy}><X size={16}/> Excluir minha conta e dados</button></>:<form className="auth-form" onSubmit={authSubmit}><div className="auth-tabs"><button type="button" className={authMode==='login'?'selected':''} onClick={()=>setAuthMode('login')}>Entrar</button><button type="button" className={authMode==='signup'?'selected':''} onClick={()=>setAuthMode('signup')}>Criar conta</button></div><label>E-mail<input type="email" required value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="seu@email.com"/></label><label>Senha<input type="password" minLength={8} required value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Mínimo de 8 caracteres"/></label><button className="button button-primary full" disabled={busy}><LogIn size={16}/>{busy?'Aguarde…':authMode==='login'?'Entrar e sincronizar':'Criar conta'}</button></form>}{syncMessage&&<p className={`sync-message ${syncState==='error'?'error':''}`}>{syncMessage}</p>}<p className="guest-handoff-note">Dica para trocar do modo convidado para uma conta: exporte o backup antes de entrar; depois do login, importe o arquivo nesta mesma tela para associar seu progresso à conta e sincronizá-lo.</p></section></div>
 <section className="panel privacy-panel"><div className="panel-heading"><div><span className="eyebrow">PRIVACIDADE E PUBLICAÇÃO</span><h3>O que é compartilhado?</h3></div><ShieldCheck size={21}/></div><div className="privacy-grid"><div><b>Conteúdo público do programa</b><p>Aulas, devocionais, bibliografia curricular, editoras, índices, exercícios, modelos e fontes compõem o material distribuído a todos.</p></div><div><b>Progresso privado</b><p>O status das aulas, notas, respostas, registros devocionais e avaliações pertencem ao perfil local ou à conta individual e não ficam visíveis a outros usuários. Perfis diferentes no mesmo aparelho ficam separados.</p></div><div><b>Inventário pessoal</b><p>As abas completas de biblioteca Kindle e livros físicos da planilha original não são incluídas no pacote público.</p></div></div><div className="privacy-links"><a href="/politica-de-privacidade.html" target="_blank" rel="noreferrer">Política de privacidade <ArrowUpRight size={13}/></a><a href="/solicitar-exclusao.html" target="_blank" rel="noreferrer">Solicitar exclusão de conta <ArrowUpRight size={13}/></a></div></section>
 <section className="panel technical-panel"><div className="panel-heading"><div><span className="eyebrow">INFORMAÇÕES DO PROJETO</span><h3>Versão e origem dos dados</h3></div><Smartphone size={20}/></div><div className="technical-grid"><div><small>Arquivo-base</small><b>{sourceInfo.file}</b></div><div><small>Versão</small><b>{sourceInfo.version}</b></div><div><small>Encontros importados</small><b>{lessonCount}</b></div><div><small>Devocionais importados</small><b>{devotionals.length}</b></div><div><small>Bibliografia curricular</small><b>{books.length} títulos</b></div><div><small>Índices</small><b>{indexes.length} unidades</b></div></div></section>
 </div>;
}
