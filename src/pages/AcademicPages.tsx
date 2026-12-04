import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Heart,
  Lock,
  NotebookPen,
  Plus,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  TheologyBadge,
  TheologyButton,
  TheologyCalendar,
  TheologyCard,
  TheologyChartLegend,
  TheologyDevotionalCard,
  TheologyDivider,
  TheologyEmptyState,
  TheologyFilterChip,
  TheologyIconButton,
  TheologyLessonCard,
  TheologyMetricCard,
  TheologyOutlinedButton,
  TheologyProgressCard,
  TheologySearchBar,
  TheologySectionHeader,
  TheologyTabs,
  TheologyTextField,
  TheologyTimeline,
  type CalendarMarker,
} from '../design-system/components';
import { SemanticIconBox } from '../design-system/icons';
import {
  formatDate,
  weeklyGrid,
  type Row,
} from '../lib/plan';
import type {
  AcademicPlanRecord,
  EntityType,
  FavoriteItem,
  ProgressPayload,
  ProgressRecord,
  StudySessionRecord,
  SubjectRecord,
} from '../lib/db';
import type {
  UnifiedAssignmentItem,
  UnifiedLessonItem,
} from '../lib/planEngine';
import { addDaysIso } from '../lib/studyEngines';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function CalendarPage({
  activePlan,
  planLessons,
  planAssignments,
  planDevotionals,
  records,
  studySessions = [],
  update,
  onOpenLessonReader,
  onOpenDevotionalReader,
}: {
  activePlan: AcademicPlanRecord;
  planLessons: UnifiedLessonItem[];
  planAssignments: UnifiedAssignmentItem[];
  planDevotionals: Array<Row & { id: string; date: string }>;
  records: Record<string, ProgressRecord>;
  studySessions?: StudySessionRecord[];
  update?: (type: EntityType, id: string, payload: ProgressPayload) => Promise<void>;
  onOpenLessonReader: (lessonId: string) => void;
  onOpenDevotionalReader: (devId: string) => void;
}) {
  const [monthIdx, setMonthIdx] = useState(0);
  const [selectedDate, setSelectedDate] = useState(`${activePlan.year}-01-01`);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'timeline'>('month');

  useEffect(() => {
    const firstLessonDate = planLessons[0]?.date;
    const defaultDate =
      firstLessonDate && firstLessonDate.startsWith(String(activePlan.year))
        ? firstLessonDate
        : `${activePlan.year}-01-01`;
    const m = Math.max(0, Math.min(11, Number(defaultDate.slice(5, 7)) - 1 || 0));
    setMonthIdx(m);
    setSelectedDate(defaultDate);
  }, [activePlan.id, activePlan.year]);

  const markers = useMemo(() => {
    const map: Record<string, CalendarMarker> = {};
    planLessons.forEach(l => {
      const rec = records[`lesson:${l.id}`]?.payload;
      const done = rec?.status === 'Sim';
      const targetDate = rec?.rescheduledDate || l.date;
      if (targetDate) {
        map[targetDate] = { ...(map[targetDate] ?? {}), hasLesson: true, isCompleted: done };
      }
    });
    planAssignments.forEach(a => {
      if (a.date) {
        map[a.date] = { ...(map[a.date] ?? {}), hasAssignment: true };
      }
    });
    return map;
  }, [planLessons, planAssignments, records]);

  const dayLessons = planLessons.filter(l => {
    const resched = records[`lesson:${l.id}`]?.payload.rescheduledDate;
    return resched ? resched === selectedDate : l.date === selectedDate;
  });
  const dayDevotional = planDevotionals.find(d => d.date === selectedDate);
  const dayAssignments = planAssignments.filter(a => a.date === selectedDate);
  const daySessions = studySessions.filter(s => s.date.slice(0, 10) === selectedDate);

  const weekDates = useMemo(() => {
    const dt = new Date(`${selectedDate}T12:00:00Z`);
    const dow = dt.getUTCDay();
    const sunday = addDaysIso(selectedDate, -dow);
    return Array.from({ length: 7 }, (_, i) => addDaysIso(sunday, i));
  }, [selectedDate]);

  const timelineItems = useMemo(() => {
    const list: Array<{ id: string; time: string; title: string; subtitle?: string; done?: boolean }> = [];
    if (dayDevotional) {
      list.push({
        id: dayDevotional.id,
        time: '07:00 · Devocional',
        title: String(dayDevotional['Leitura bíblica anual (ordem canônica)'] ?? ''),
        subtitle: String(dayDevotional['Leitura devocional'] ?? ''),
        done: Boolean(records[`devotional:${dayDevotional.id}`]?.payload.completed),
      });
    }
    dayLessons.forEach(l => {
      const rec = records[`lesson:${l.id}`]?.payload;
      const isRescheduled = Boolean(rec?.rescheduledDate && rec.rescheduledDate !== l.date);
      list.push({
        id: l.id,
        time: `${l.timeSlot || '19:30–21:00'} · ${l.type}`,
        title: l.topic,
        subtitle: `${l.discipline}${isRescheduled ? ` · Reagendada (data prevista: ${formatDate(l.date)})` : ''}`,
        done: rec?.status === 'Sim',
      });
    });
    dayAssignments.forEach(a => {
      list.push({
        id: a.id,
        time: 'Entrega prevista',
        title: a.title,
        subtitle: `${a.discipline}${a.description ? ` · ${a.description}` : ''}`,
        done: records[`assignment:${a.id}`]?.payload.status === 'Sim',
      });
    });
    daySessions.forEach(s => {
      list.push({
        id: s.id,
        time: `Sessão ${s.mode}`,
        title: `${s.durationMinutes} min de foco — ${s.discipline}`,
        done: true,
      });
    });
    return list;
  }, [dayDevotional, dayLessons, dayAssignments, daySessions, records]);

  return (
    <div className="th-stack-lg" data-testid="calendar-page-v4">
      <TheologySectionHeader
        eyebrow={`CALENDÁRIO INTERATIVO ${activePlan.year}`}
        title={`Calendário — ${activePlan.title}`}
        description="Alterne entre visualização mensal, semanal e linha do tempo diária. Todas as aulas e avaliações do plano ativo aparecem sincronizadas automaticamente."
        action={
          <TheologyTabs
            active={viewMode}
            onChange={setViewMode}
            tabs={[
              { id: 'month', label: 'Mensal' },
              { id: 'week', label: 'Semanal' },
              { id: 'timeline', label: 'Timeline diária' },
            ]}
          />
        }
      />

      <TheologyCard compact>
        <TheologyChartLegend
          items={[
            { label: 'Aula pendente', color: 'var(--ds-academic)' },
            { label: 'Concluída', color: 'var(--ds-devotional)' },
            { label: 'Revisão / Entrega', color: 'var(--ds-assessment)' },
            { label: 'Reagendamento pessoal', color: 'var(--ds-library)' },
          ]}
        />
      </TheologyCard>

      {viewMode === 'week' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          {weekDates.map(iso => {
            const wLessons = planLessons.filter(l => (records[`lesson:${l.id}`]?.payload.rescheduledDate || l.date) === iso);
            const wAssign = planAssignments.filter(a => a.date === iso);
            const selected = iso === selectedDate;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className="th-card th-card-compact"
                style={{
                  textAlign: 'left',
                  borderColor: selected ? 'var(--ds-academic)' : undefined,
                  background: selected ? 'var(--ds-academic-subtle)' : undefined,
                }}
              >
                <div className="t-label-md tabular-nums" style={{ color: 'var(--ds-academic)' }}>
                  {formatDate(iso)}
                </div>
                <div className="th-stack-xs" style={{ marginTop: 8, gap: 4 }}>
                  {wLessons.length === 0 && wAssign.length === 0 ? (
                    <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>Livre</span>
                  ) : (
                    <>
                      {wLessons.map(l => (
                        <span key={l.id} className="t-body-sm" style={{ fontWeight: 600 }}>
                          {l.topic}
                        </span>
                      ))}
                      {wAssign.map(a => (
                        <span key={a.id} className="t-label-sm" style={{ color: 'var(--ds-assessment)' }}>
                          Entrega: {a.title}
                        </span>
                      ))}
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="ds-grid-calendar">
        {viewMode !== 'timeline' && (
          <TheologyCard>
            <div className="th-between" style={{ marginBottom: 14 }}>
              <h3 className="t-headline-sm">
                {MONTH_NAMES[monthIdx]} {activePlan.year}
              </h3>
              <div className="th-row" style={{ gap: 6 }}>
                <TheologyIconButton
                  label="Mês anterior"
                  bordered
                  disabled={monthIdx === 0}
                  onClick={() => {
                    const next = Math.max(0, monthIdx - 1);
                    setMonthIdx(next);
                    setSelectedDate(`${activePlan.year}-${String(next + 1).padStart(2, '0')}-01`);
                  }}
                >
                  <ChevronLeft size={16} />
                </TheologyIconButton>
                <TheologyIconButton
                  label="Próximo mês"
                  bordered
                  disabled={monthIdx === 11}
                  onClick={() => {
                    const next = Math.min(11, monthIdx + 1);
                    setMonthIdx(next);
                    setSelectedDate(`${activePlan.year}-${String(next + 1).padStart(2, '0')}-01`);
                  }}
                >
                  <ChevronRight size={16} />
                </TheologyIconButton>
              </div>
            </div>

            <TheologyCalendar
              year={activePlan.year}
              monthIndex={monthIdx}
              selectedDate={selectedDate}
              markers={markers}
              onSelectDate={setSelectedDate}
            />
          </TheologyCard>
        )}

        <div className="th-stack-md" style={{ gridColumn: viewMode === 'timeline' ? '1 / -1' : undefined }}>
          <TheologyCard>
            <div className="th-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
              <div>
                <span className="th-eyebrow">ATIVIDADES DO DIA</span>
                <h3 className="t-headline-sm tabular-nums">{formatDate(selectedDate)}</h3>
              </div>
              <TheologyBadge tone="primary">
                {dayLessons.length} aula(s) · {dayAssignments.length} entrega(s)
              </TheologyBadge>
            </div>

            {viewMode === 'timeline' ? (
              timelineItems.length > 0 ? (
                <TheologyTimeline items={timelineItems} />
              ) : (
                <TheologyEmptyState
                  title="Dia livre de encontros regulares"
                  description="Selecione outra data ou aproveite para leitura bibliográfica e revisões."
                />
              )
            ) : (
              <>
                {dayLessons.map(l => {
                  const rec = records[`lesson:${l.id}`]?.payload;
                  const rescheduled = rec?.rescheduledDate;
                  return (
                    <div key={l.id} style={{ marginBottom: 12 }} className="th-stack-xs">
                      <TheologyLessonCard
                        dateLabel={
                          rescheduled && rescheduled !== l.date
                            ? `Reagendada: ${formatDate(rescheduled)} (prevista: ${formatDate(l.date)})`
                            : formatDate(l.date)
                        }
                        discipline={l.discipline}
                        typeLabel={l.type}
                        schedule={l.timeSlot}
                        topic={l.topic}
                        scripture={l.scripture}
                        status={rec?.status ?? 'Não'}
                        onOpen={() => onOpenLessonReader(l.id)}
                      />
                      {update && (
                        <div className="th-row" style={{ gap: 8, paddingLeft: 4 }}>
                          <label className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>
                            Reagendamento pessoal (preserva data original):
                          </label>
                          <input
                            type="date"
                            className="th-input"
                            style={{ width: 'auto', minHeight: 32, padding: '2px 8px', fontSize: '0.78rem' }}
                            value={rescheduled || l.date}
                            onChange={e => {
                              const val = e.target.value;
                              void update('lesson', l.id, {
                                rescheduledDate: val && val !== l.date ? val : null,
                              });
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}

                {dayDevotional && (
                  <div style={{ marginBottom: 12 }}>
                    <TheologyDevotionalCard
                      dateLabel={formatDate(dayDevotional.date)}
                      themeBlock={String(dayDevotional['Bloco do mês'] ?? '')}
                      scripture={String(dayDevotional['Leitura bíblica anual (ordem canônica)'] ?? '')}
                      reading={String(dayDevotional['Leitura devocional'] ?? '')}
                      completed={Boolean(records[`devotional:${dayDevotional.id}`]?.payload.completed)}
                      onRead={() => onOpenDevotionalReader(dayDevotional.id)}
                    />
                  </div>
                )}

                {dayAssignments.map(a => (
                  <TheologyCard key={a.id} compact warning>
                    <span className="t-label-md" style={{ color: 'var(--ds-warning-text)' }}>
                      Entrega prevista · {a.discipline}
                    </span>
                    <strong className="t-title-sm" style={{ display: 'block', marginTop: 4 }}>
                      {a.title}
                    </strong>
                    {a.description && <p className="t-body-sm" style={{ marginTop: 4 }}>{a.description}</p>}
                  </TheologyCard>
                ))}

                {dayLessons.length === 0 && !dayDevotional && dayAssignments.length === 0 && (
                  <TheologyEmptyState
                    title="Sem aula regular neste dia"
                    description="Use fins de semana para revisão, leitura atrasada ou aprofundamento devocional."
                  />
                )}
              </>
            )}
          </TheologyCard>

          {activePlan.origin === 'official_2027' && (
            <TheologyCard compact>
              <h4 className="t-title-sm" style={{ marginBottom: 10 }}>Grade semanal oficial</h4>
              <div className="th-stack-xs">
                {weeklyGrid
                  .filter(w => String(w['Matéria'] ?? '').trim().length > 0)
                  .map((w, i) => (
                    <div key={i} className="th-between" style={{ padding: '4px 0' }}>
                      <span className="t-body-sm">
                        <strong>{String(w['Dia'] ?? '')}</strong> · {String(w['Matéria'] ?? '')}
                      </span>
                      <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)' }}>
                        {String(w['Horário'] ?? '')}
                      </span>
                    </div>
                  ))}
              </div>
            </TheologyCard>
          )}
        </div>
      </div>
    </div>
  );
}

export function LessonsPage({
  activePlan,
  planSubjects,
  planLessons,
  records,
  favorites,
  update,
  onToggleFavorite,
  onOpenReader,
  onStartPomodoroForLesson,
  onCreateNoteForLesson,
  onOpenNewLessonModal,
}: {
  activePlan: AcademicPlanRecord;
  planSubjects: SubjectRecord[];
  planLessons: UnifiedLessonItem[];
  records: Record<string, ProgressRecord>;
  favorites: FavoriteItem[];
  update: (type: EntityType, id: string, payload: ProgressPayload) => Promise<void>;
  onToggleFavorite: (item: Omit<FavoriteItem, 'key' | 'scope' | 'createdAt'>) => void;
  onOpenReader: (lessonId: string) => void;
  onStartPomodoroForLesson: (discipline: string, lessonId: string) => void;
  onCreateNoteForLesson: (discipline: string, title: string, scripture: string) => void;
  onOpenNewLessonModal?: () => void;
}) {
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [typeFilter, setTypeFilter] = useState<'Todos' | 'Aula' | 'Revisão'>('Todos');
  const [selectedId, setSelectedId] = useState<string | null>(planLessons[0]?.id ?? null);
  const [visibleCount, setVisibleCount] = useState(24);

  const disciplineNames = useMemo(
    () =>
      planSubjects
        .filter(s => !s.deletedAt && s.status !== 'archived')
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(s => s.name),
    [planSubjects],
  );

  const activeDiscFilter =
    disciplineFilter !== 'Todas' && !disciplineNames.includes(disciplineFilter) ? 'Todas' : disciplineFilter;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return planLessons.filter(l => {
      const text = [l.topic, l.scripture, l.prescribedReading, l.exercises, l.discipline, l.description]
        .join(' ')
        .toLowerCase();
      const status = records[`lesson:${l.id}`]?.payload.status ?? 'Não';
      return (
        (!q || text.includes(q)) &&
        (activeDiscFilter === 'Todas' || l.discipline === activeDiscFilter) &&
        (statusFilter === 'Todos' || status === statusFilter) &&
        (typeFilter === 'Todos' || l.type === typeFilter)
      );
    });
  }, [planLessons, search, activeDiscFilter, statusFilter, typeFilter, records]);

  const doneCount = planLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
  const pct = planLessons.length > 0 ? Math.round((doneCount / planLessons.length) * 100) : 0;
  const selectedLesson = filtered.find(l => l.id === selectedId) ?? filtered[0] ?? null;
  const selectedRec = selectedLesson ? records[`lesson:${selectedLesson.id}`] : undefined;
  const isFav = selectedLesson
    ? favorites.some(f => f.kind === 'lesson' && f.targetId === selectedLesson.id)
    : false;

  return (
    <div className="th-stack-lg">
      <div className="ds-grid-split" style={{ alignItems: 'end' }}>
        <TheologySectionHeader
          eyebrow={`PROGRAMA ANUAL ${activePlan.year} · ${activePlan.title.toUpperCase()}`}
          title="Aulas e revisões"
          description={
            activePlan.origin === 'official_2027'
              ? `${planLessons.length} encontros (241 aulas regulares + 20 revisões oficiais + personalizadas) com roteiro, leituras prescritas e exercícios.`
              : `${planLessons.length} encontro(s) planejado(s) em ${activePlan.title}. Crie novas aulas personalizadas quando desejar.`
          }
          action={
            onOpenNewLessonModal && (
              <TheologyButton size="sm" icon={<Plus size={15} />} onClick={onOpenNewLessonModal}>
                Nova aula
              </TheologyButton>
            )
          }
        />
        <TheologyProgressCard
          title="Progresso dos encontros"
          valueLabel={`${doneCount}/${planLessons.length}`}
          percent={pct}
        />
      </div>

      <div className="ds-filter-bar">
        <TheologySearchBar
          value={search}
          onChange={v => { setSearch(v); setVisibleCount(24); }}
          placeholder="Buscar tópico, texto bíblico, leitura ou exercício…"
        />
        <select
          className="th-select"
          aria-label="Filtrar por disciplina"
          value={activeDiscFilter}
          onChange={e => { setDisciplineFilter(e.target.value); setVisibleCount(24); }}
        >
          <option value="Todas">Todas as disciplinas</option>
          {disciplineNames.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select
          className="th-select"
          aria-label="Filtrar por status"
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setVisibleCount(24); }}
        >
          <option value="Todos">Todos os status</option>
          <option value="Não">Pendente</option>
          <option value="Parcial">Parcial</option>
          <option value="Sim">Concluída</option>
        </select>
        <div className="th-row" style={{ gap: 6 }}>
          {(['Todos', 'Aula', 'Revisão'] as const).map(t => (
            <TheologyFilterChip key={t} label={t} selected={typeFilter === t} onClick={() => setTypeFilter(t)} />
          ))}
        </div>
        <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)', marginLeft: 'auto' }}>
          {filtered.length} encontro(s)
        </span>
      </div>

      {filtered.length === 0 ? (
        <TheologyEmptyState
          title={planLessons.length === 0 ? `Nenhuma aula cadastrada em ${activePlan.year}` : 'Nenhum encontro encontrado'}
          description={
            planLessons.length === 0
              ? 'Crie a primeira aula deste plano acadêmico ou cadastre disciplinas em Minhas disciplinas.'
              : `Ajuste a busca ou limpe os filtros para visualizar os encontros de ${activePlan.year}.`
          }
          actionLabel={planLessons.length === 0 && onOpenNewLessonModal ? 'Nova aula' : 'Limpar filtros'}
          onAction={() => {
            if (planLessons.length === 0 && onOpenNewLessonModal) {
              onOpenNewLessonModal();
            } else {
              setSearch('');
              setDisciplineFilter('Todas');
              setStatusFilter('Todos');
              setTypeFilter('Todos');
            }
          }}
        />
      ) : (
        <div className="ds-grid-split" style={{ alignItems: 'start' }}>
          {/* Master List */}
          <div className="th-stack-sm">
            {filtered.slice(0, visibleCount).map(l => {
              const status = records[`lesson:${l.id}`]?.payload.status ?? 'Não';
              const isSelected = selectedLesson?.id === l.id;
              return (
                <div
                  key={l.id}
                  style={{
                    borderRadius: 12,
                    outline: isSelected ? '2px solid var(--ds-gold)' : 'none',
                    outlineOffset: 2,
                  }}
                >
                  <TheologyLessonCard
                    dateLabel={formatDate(l.date)}
                    discipline={l.discipline}
                    typeLabel={l.type}
                    schedule={l.timeSlot}
                    topic={l.topic}
                    scripture={l.scripture}
                    status={status}
                    onOpen={() => setSelectedId(l.id)}
                  />
                </div>
              );
            })}
            {visibleCount < filtered.length && (
              <TheologyOutlinedButton fullWidth onClick={() => setVisibleCount(c => Math.min(filtered.length, c + 24))}>
                Carregar mais {Math.min(24, filtered.length - visibleCount)} encontros
              </TheologyOutlinedButton>
            )}
          </div>

          {/* Detail Pane */}
          {selectedLesson && (
            <TheologyCard className="th-stack-md" highlighted>
              <div className="th-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="th-stack-xs" style={{ flex: 1 }}>
                  <span className="th-eyebrow">
                    {formatDate(selectedLesson.date)} · {selectedLesson.discipline} · {selectedLesson.type}
                    {!selectedLesson.isOfficial ? ' · Personalizada' : ''}
                  </span>
                  <h3 className="t-headline-md">{selectedLesson.topic}</h3>
                  <div className="th-meta-line" style={{ color: 'var(--ds-ocean)' }}>
                    <BookOpen size={14} />
                    <span>{selectedLesson.scripture || '—'}</span>
                  </div>
                </div>
                <div className="th-row" style={{ gap: 6 }}>
                  <TheologyIconButton
                    label={isFav ? 'Remover dos favoritos' : 'Favoritar aula'}
                    bordered
                    active={isFav}
                    onClick={() =>
                      onToggleFavorite({
                        kind: 'lesson',
                        targetId: selectedLesson.id,
                        title: selectedLesson.topic,
                        subtitle: `${formatDate(selectedLesson.date)} · ${selectedLesson.discipline}`,
                      })
                    }
                  >
                    {isFav ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                  </TheologyIconButton>
                  <TheologyButton size="sm" icon={<Eye size={14} />} onClick={() => onOpenReader(selectedLesson.id)}>
                    Modo leitura
                  </TheologyButton>
                </div>
              </div>

              <div className="th-row-wrap" style={{ gap: 8 }}>
                <select
                  className="th-select"
                  style={{ width: 'auto', minWidth: 168 }}
                  aria-label="Status da aula selecionada"
                  value={selectedRec?.payload.status ?? 'Não'}
                  onChange={e => void update('lesson', selectedLesson.id, { status: e.target.value })}
                >
                  <option value="Não">Status: Pendente</option>
                  <option value="Parcial">Status: Parcial</option>
                  <option value="Sim">Status: Concluída</option>
                </select>
                <select
                  className="th-select"
                  style={{ width: 'auto', minWidth: 196 }}
                  aria-label="Status da leitura prescrita"
                  value={selectedRec?.payload.readingStatus ?? 'Não iniciado'}
                  onChange={e => void update('lesson', selectedLesson.id, { readingStatus: e.target.value })}
                >
                  <option value="Não iniciado">Leitura: Não iniciada</option>
                  <option value="Em andamento">Leitura: Em andamento</option>
                  <option value="Concluído">Leitura: Concluída</option>
                </select>
                <TheologyOutlinedButton
                  size="sm"
                  icon={<Timer size={14} />}
                  onClick={() => onStartPomodoroForLesson(selectedLesson.discipline, selectedLesson.id)}
                >
                  Pomodoro
                </TheologyOutlinedButton>
                <TheologyOutlinedButton
                  size="sm"
                  icon={<NotebookPen size={14} />}
                  onClick={() =>
                    onCreateNoteForLesson(selectedLesson.discipline, selectedLesson.topic, selectedLesson.scripture)
                  }
                >
                  Enviar ao caderno
                </TheologyOutlinedButton>
              </div>

              <TheologyDivider />

              <div className="th-stack-sm">
                {[
                  ['Pergunta-guia', selectedLesson.guidingQuestion],
                  ['Descrição / ementa', selectedLesson.description],
                  ['Objetivos', selectedLesson.objectives],
                  ['Leitura preparatória', selectedLesson.raw?.['Leitura preparatória (livros que você tem)']],
                  ['Leitura prescrita', selectedLesson.prescribedReading],
                  ['Atividades / roteiro', selectedLesson.activities],
                  ['Exercício de treinamento', selectedLesson.exercises],
                  ['Evidência de aprendizagem', selectedLesson.raw?.['Evidência de aprendizagem']],
                ]
                  .filter(([, val]) => String(val ?? '').trim().length > 0)
                  .map(([label, val]) => (
                    <div key={String(label)} className="th-stack-xs" style={{ gap: 2 }}>
                      <strong className="t-label-md" style={{ color: 'var(--ds-gold-text)' }}>{String(label)}</strong>
                      <p className="t-body-sm" style={{ color: 'var(--ds-text-primary)', whiteSpace: 'pre-wrap' }}>
                        {String(val ?? '—')}
                      </p>
                    </div>
                  ))}
              </div>

              <TheologyDivider />

              <TheologyTextField
                label="Anotação rápida desta aula"
                value={selectedRec?.payload.note ?? ''}
                onChange={v => void update('lesson', selectedLesson.id, { note: v })}
                multiline
                rows={3}
                placeholder="Registre observações, aplicações pastorais e pontos de revisão…"
              />
            </TheologyCard>
          )}
        </div>
      )}
    </div>
  );
}

export function DevotionalPage({
  activePlan,
  planDevotionals,
  records,
  streakDays = 0,
  update,
  onOpenReader,
  onOpenJournal,
  onEnableDevotionalsForPlan,
}: {
  activePlan: AcademicPlanRecord;
  planDevotionals: Array<Row & { id: string; date: string }>;
  records: Record<string, ProgressRecord>;
  streakDays?: number;
  update: (type: EntityType, id: string, payload: ProgressPayload) => Promise<void>;
  onOpenReader: (devId: string) => void;
  onOpenJournal?: () => void;
  onEnableDevotionalsForPlan?: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('01');
  const [visibleCount, setVisibleCount] = useState(31);

  const featured =
    planDevotionals.find(d => !records[`devotional:${d.id}`]?.payload.completed) ?? planDevotionals[0];
  const featuredDone = featured ? Boolean(records[`devotional:${featured.id}`]?.payload.completed) : false;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return planDevotionals.filter(d => {
      const text = [
        d['Leitura bíblica anual (ordem canônica)'],
        d['Leitura devocional'],
        d['Para meditar e orar'],
        d['Bloco do mês'],
      ]
        .join(' ')
        .toLowerCase();
      return (!q || text.includes(q)) && (monthFilter === 'Todos' || d.date.slice(5, 7) === monthFilter);
    });
  }, [planDevotionals, search, monthFilter]);

  const totalDevs = planDevotionals.length;
  const doneCount = planDevotionals.filter(d => records[`devotional:${d.id}`]?.payload.completed).length;
  const totalPct = totalDevs > 0 ? Math.round((doneCount / totalDevs) * 100) : 0;
  const activeMonthCode = monthFilter === 'Todos' ? '01' : monthFilter;
  const monthItems = planDevotionals.filter(d => d.date.slice(5, 7) === activeMonthCode);
  const monthDone = monthItems.filter(d => records[`devotional:${d.id}`]?.payload.completed).length;
  const monthPct = monthItems.length > 0 ? Math.round((monthDone / monthItems.length) * 100) : 0;

  if (totalDevs === 0) {
    return (
      <div className="th-stack-lg" data-testid="devotional-page-v4">
        <TheologySectionHeader
          eyebrow={`EXPERIÊNCIA EDITORIAL · ${activePlan.title.toUpperCase()}`}
          title={`Devocional diário ${activePlan.year}`}
          description="Este plano personalizado foi criado sem a trilha anual de 365 devocionais."
          action={
            onOpenJournal && (
              <TheologyOutlinedButton size="sm" icon={<Lock size={14} />} onClick={onOpenJournal}>
                Diário privado de oração
              </TheologyOutlinedButton>
            )
          }
        />
        <TheologyEmptyState
          title={`Trilha devocional não ativada em ${activePlan.title}`}
          description="Você pode ativar a trilha canônica de 365 leituras bíblicas adaptada para este ano acadêmico a qualquer momento, mantendo o progresso independente do plano 2027."
          actionLabel={onEnableDevotionalsForPlan ? `Ativar 365 devocionais para ${activePlan.year}` : undefined}
          onAction={onEnableDevotionalsForPlan ? () => void onEnableDevotionalsForPlan() : undefined}
        />
      </div>
    );
  }

  return (
    <div className="th-stack-lg" data-testid="devotional-page-v4">
      <TheologySectionHeader
        eyebrow="EXPERIÊNCIA EDITORIAL DE LEITURA BÍBLICA"
        title={`Devocional diário ${activePlan.year}`}
        description={`${totalDevs} dias de leitura canônica das Escrituras, meditação espiritual e modo de leitura imersivo em papel sépia.`}
        action={
          onOpenJournal && (
            <TheologyOutlinedButton size="sm" icon={<Lock size={14} />} onClick={onOpenJournal}>
              Diário privado de oração
            </TheologyOutlinedButton>
          )
        }
      />

      {/* Editorial Spotlight + Metrics */}
      <div className="ds-grid-split" style={{ alignItems: 'stretch' }}>
        {featured && (
          <section
            className="th-chart-card"
            style={{
              background: 'linear-gradient(145deg, var(--ds-devotional-subtle) 0%, var(--ds-surface) 72%)',
              borderColor: 'color-mix(in srgb, var(--ds-devotional) 28%, var(--ds-border))',
            }}
          >
            <div className="th-between" style={{ flexWrap: 'wrap' }}>
              <div className="th-row" style={{ gap: 10 }}>
                <SemanticIconBox tone="green" size="md">
                  <Sparkles size={18} />
                </SemanticIconBox>
                <div>
                  <span className="t-label-sm" style={{ color: 'var(--ds-devotional)' }}>
                    LEITURA EM DESTAQUE · {formatDate(featured.date)}
                  </span>
                  <div className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                    {String(featured['Bloco do mês'] ?? '')}
                  </div>
                </div>
              </div>
              <TheologyBadge tone={featuredDone ? 'success' : 'gold'}>
                {featuredDone ? 'Concluído' : 'Próxima leitura'}
              </TheologyBadge>
            </div>

            <h2 className="t-display-sm font-serif" style={{ marginTop: 4 }}>
              {String(featured['Leitura bíblica anual (ordem canônica)'] ?? '')}
            </h2>
            <p className="t-body-lg font-serif" style={{ color: 'var(--ds-text-secondary)' }}>
              {String(featured['Leitura devocional'] ?? '')}
            </p>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'var(--ds-surface)',
                border: '1px solid var(--ds-border-subtle)',
              }}
            >
              <span className="t-label-sm" style={{ color: 'var(--ds-gold-text)', display: 'block', marginBottom: 4 }}>
                PARA MEDITAR E ORAR
              </span>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-primary)' }}>
                {String(featured['Para meditar e orar'] ?? '')}
              </p>
            </div>

            <div className="th-row-wrap" style={{ gap: 10, marginTop: 'auto' }}>
              <TheologyButton icon={<Eye size={15} />} onClick={() => onOpenReader(featured.id)}>
                Abrir modo leitura imersivo
              </TheologyButton>
              <TheologyOutlinedButton
                icon={featuredDone ? <CheckCircle2 size={15} /> : <Heart size={15} />}
                onClick={() => void update('devotional', featured.id, { completed: !featuredDone })}
              >
                {featuredDone ? 'Lido' : 'Marcar como lido'}
              </TheologyOutlinedButton>
            </div>
          </section>
        )}

        <div className="th-stack-md">
          <div className="ds-grid-2">
            <TheologyMetricCard
              compact
              label="Progresso anual"
              value={`${doneCount}/${totalDevs}`}
              sublabel={`${totalPct}% do plano canônico`}
              icon={<BookOpen size={16} />}
              tone="green"
              percent={totalPct}
            />
            <TheologyMetricCard
              compact
              label="Ritmo devocional"
              value={`${streakDays} dia(s)`}
              sublabel={`Mês atual: ${monthDone}/${monthItems.length} (${monthPct}%)`}
              icon={<Flame size={16} />}
              tone="orange"
              percent={monthPct}
            />
          </div>

          {/* Mini Devotional Month Matrix */}
          <section className="th-chart-card">
            <div className="th-between">
              <div className="th-row" style={{ gap: 8 }}>
                <CalendarDays size={16} style={{ color: 'var(--ds-devotional)' }} />
                <strong className="t-title-sm">
                  Calendário devocional — {MONTH_NAMES[Number(activeMonthCode) - 1] ?? 'Janeiro'} {activePlan.year}
                </strong>
              </div>
              <span className="t-label-sm tabular-nums" style={{ color: 'var(--ds-devotional)' }}>
                {monthDone}/{monthItems.length}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
              {monthItems.map(d => {
                const done = Boolean(records[`devotional:${d.id}`]?.payload.completed);
                const dayNum = d.date.slice(8, 10);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onOpenReader(d.id)}
                    title={`${formatDate(d.date)} · ${String(d['Leitura bíblica anual (ordem canônica)'] ?? '')}`}
                    style={{
                      height: 32,
                      borderRadius: 7,
                      border: `1px solid ${done ? 'var(--ds-devotional)' : 'var(--ds-border-subtle)'}`,
                      background: done ? 'var(--ds-devotional)' : 'var(--ds-canvas)',
                      color: done ? '#FFFFFF' : 'var(--ds-text-primary)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <div className="ds-filter-bar">
        <TheologySearchBar
          value={search}
          onChange={v => { setSearch(v); setVisibleCount(31); }}
          placeholder="Buscar passagem bíblica, bloco temático ou meditação…"
        />
        <select
          className="th-select"
          aria-label="Filtrar por mês"
          value={monthFilter}
          onChange={e => { setMonthFilter(e.target.value); setVisibleCount(31); }}
        >
          <option value="Todos">Todos os meses ({totalDevs} dias)</option>
          {MONTH_NAMES.map((m, i) => (
            <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>
          ))}
        </select>
        <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)', marginLeft: 'auto' }}>
          {filtered.length} dia(s)
        </span>
      </div>

      {filtered.length === 0 ? (
        <TheologyEmptyState
          title="Nenhum devocional encontrado"
          description="Tente buscar por outro livro bíblico ou altere o filtro mensal."
          actionLabel="Limpar filtros"
          onAction={() => { setSearch(''); setMonthFilter('Todos'); }}
        />
      ) : (
        <div className="th-stack-sm">
          {filtered.slice(0, visibleCount).map(d => {
            const completed = Boolean(records[`devotional:${d.id}`]?.payload.completed);
            return (
              <TheologyDevotionalCard
                key={d.id}
                dateLabel={formatDate(d.date)}
                themeBlock={`${String(d['Dia'] ?? '')} · ${String(d['Bloco do mês'] ?? '')}`}
                scripture={String(d['Leitura bíblica anual (ordem canônica)'] ?? '')}
                reading={String(d['Leitura devocional'] ?? '')}
                completed={completed}
                onToggle={() => void update('devotional', d.id, { completed: !completed })}
                onRead={() => onOpenReader(d.id)}
              />
            );
          })}
          {visibleCount < filtered.length && (
            <TheologyOutlinedButton fullWidth onClick={() => setVisibleCount(c => Math.min(filtered.length, c + 31))}>
              Carregar mais {Math.min(31, filtered.length - visibleCount)} devocionais
            </TheologyOutlinedButton>
          )}
        </div>
      )}
    </div>
  );
}

export { Heart };
