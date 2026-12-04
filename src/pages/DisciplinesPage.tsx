import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Edit3,
  GraduationCap,
  LibraryBig,
  Link2,
  NotebookPen,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  TheologyBadge,
  TheologyBookForm,
  TheologyBookSelector,
  TheologyButton,
  TheologyCard,
  TheologyChartTooltip,
  TheologyConfirmationDialog,
  TheologyEmptyState,
  TheologyLessonCard,
  TheologyMetricCard,
  TheologyOutlinedButton,
  TheologyReadingPlanner,
  TheologySearchBar,
  TheologySectionHeader,
  TheologySubjectCard,
  TheologySubjectForm,
  type BookFormSubmitValues,
  type ReadingPlanFormValues,
  type SubjectFormValues,
} from '../design-system/components';
import { SemanticIconBox, SubjectIconByKey } from '../design-system/icons';
import { getDisciplineVisual } from '../design-system/tokens';
import { formatDate } from '../lib/plan';
import type {
  AcademicPlanRecord,
  CustomLessonRecord,
  ProgressRecord,
  StudySessionRecord,
  SubjectBookCrossRef,
  SubjectBookPriority,
  SubjectBookReadingType,
  SubjectRecord,
  TheologicalNote,
} from '../lib/db';
import {
  buildDisciplineBreakdown,
  matchesDiscipline,
} from '../lib/studyEngines';
import type {
  UnifiedAssignmentItem,
  UnifiedBookItem,
  UnifiedLessonItem,
} from '../lib/planEngine';
import {
  CustomAssignmentModal,
  CustomLessonModal,
  type CustomAssignmentFormValues,
  type CustomLessonFormValues,
} from '../components/CustomLessonModal';

export function DisciplinesPage({
  plans,
  activePlan,
  subjects,
  allSubjects,
  planLessons,
  planAssignments,
  catalogBooks,
  subjectBooks,
  customLessons,
  notes,
  selectedDiscipline,
  onSelectDiscipline,
  records,
  studySessions,
  onOpenLessonReader,
  onToggleLessonStatus,
  onNavigateLibrary,
  onNavigateDeliveries,
  onCreateSubject,
  onUpdateSubject,
  onReorderSubject,
  onToggleArchiveSubject,
  onDeleteSubject,
  onLinkBookToSubject,
  onUnlinkBookFromSubject,
  onUpdateReadingPlan,
  onCreateBookAndLink,
  onCreateCustomLesson,
  onUpdateCustomLesson,
  onDuplicateCustomLesson,
  onArchiveCustomLesson,
  onCreateCustomAssignment,
}: {
  plans: AcademicPlanRecord[];
  activePlan: AcademicPlanRecord;
  subjects: SubjectRecord[];
  allSubjects: SubjectRecord[];
  planLessons: UnifiedLessonItem[];
  planAssignments: UnifiedAssignmentItem[];
  catalogBooks: UnifiedBookItem[];
  subjectBooks: SubjectBookCrossRef[];
  customLessons: CustomLessonRecord[];
  notes: TheologicalNote[];
  selectedDiscipline: string | null;
  onSelectDiscipline: (disciplineIdOrName: string | null) => void;
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  onOpenLessonReader: (lessonId: string) => void;
  onToggleLessonStatus: (lessonId: string, done: boolean) => Promise<void>;
  onNavigateLibrary: () => void;
  onNavigateDeliveries: () => void;
  onCreateSubject: (values: SubjectFormValues) => Promise<string>;
  onUpdateSubject: (subjectId: string, values: SubjectFormValues) => Promise<void>;
  onReorderSubject: (subjectId: string, direction: 'up' | 'down') => Promise<void>;
  onToggleArchiveSubject: (subjectId: string) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
  onLinkBookToSubject: (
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
  ) => Promise<void>;
  onUnlinkBookFromSubject: (crossRefId: string) => Promise<void>;
  onUpdateReadingPlan: (crossRefId: string, values: ReadingPlanFormValues) => Promise<void>;
  onCreateBookAndLink: (subjectId: string, values: BookFormSubmitValues) => Promise<void>;
  onCreateCustomLesson: (values: CustomLessonFormValues) => Promise<void>;
  onUpdateCustomLesson: (lessonId: string, values: CustomLessonFormValues) => Promise<void>;
  onDuplicateCustomLesson: (lesson: CustomLessonRecord) => Promise<void>;
  onArchiveCustomLesson: (lessonId: string) => Promise<void>;
  onCreateCustomAssignment: (values: CustomAssignmentFormValues) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>(activePlan.id);
  const [showArchived, setShowArchived] = useState(false);

  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<SubjectRecord | null>(null);

  const [bookSelectorOpen, setBookSelectorOpen] = useState(false);
  const [newBookModalOpen, setNewBookModalOpen] = useState(false);
  const [planningRef, setPlanningRef] = useState<SubjectBookCrossRef | null>(null);

  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingCustomLesson, setEditingCustomLesson] = useState<CustomLessonRecord | null>(null);
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);

  // Sync planFilter when activePlan switches from topbar selector
  useEffect(() => {
    setPlanFilter(activePlan.id);
  }, [activePlan.id]);

  const displayedSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const source = planFilter === activePlan.id ? subjects : allSubjects.filter(s => s.academicPlanId === planFilter);
    return source
      .filter(s => !s.deletedAt && (showArchived || s.status !== 'archived'))
      .filter(s => !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.knowledgeArea.toLowerCase().includes(q))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [subjects, allSubjects, planFilter, activePlan.id, showArchived, search]);

  const bookById = useMemo(() => new Map(catalogBooks.map(b => [b.id, b])), [catalogBooks]);

  const activeSubject = useMemo(() => {
    if (!selectedDiscipline) return null;
    return (
      allSubjects.find(
        s =>
          !s.deletedAt &&
          (s.id === selectedDiscipline ||
            (s.academicPlanId === activePlan.id &&
              (s.name === selectedDiscipline || s.officialDisciplineKey === selectedDiscipline))),
      ) ?? null
    );
  }, [selectedDiscipline, allSubjects, activePlan.id]);

  const computeSubjectStats = (subj: SubjectRecord) => {
    const sLessons = planLessons.filter(
      l => l.subjectId === subj.id || matchesDiscipline(l.discipline, subj.name) || (subj.officialDisciplineKey && matchesDiscipline(l.discipline, subj.officialDisciplineKey)),
    );
    const sAssignments = planAssignments.filter(
      a => a.subjectId === subj.id || matchesDiscipline(a.discipline, subj.name) || (subj.officialDisciplineKey && matchesDiscipline(a.discipline, subj.officialDisciplineKey)),
    );
    const explicitLinks = subjectBooks.filter(sb => !sb.deletedAt && sb.subjectId === subj.id);
    const officialBookIds =
      subj.origin === 'official' && subj.officialDisciplineKey
        ? catalogBooks
            .filter(b => b.isOfficial && matchesDiscipline(b.disciplineLabel, subj.officialDisciplineKey!))
            .map(b => b.id)
        : [];
    const totalBookIds = new Set([...explicitLinks.map(l => l.bookId), ...officialBookIds]);

    const minimalLessons = sLessons.map(l => ({
      id: l.id,
      date: l.date,
      discipline: subj.name,
      type: l.type,
      topic: l.topic,
    }));
    const minimalBooks = [...totalBookIds].map(id => ({ id, discipline: subj.name }));
    const minimalAssignments = sAssignments.map(a => ({ id: a.id, date: a.date, discipline: subj.name, title: a.title }));
    const [b] = buildDisciplineBreakdown({
      disciplines: [subj.name],
      lessons: minimalLessons,
      books: minimalBooks,
      assignments: minimalAssignments,
      records,
      studySessions,
    });
    return { breakdown: b, sLessons, sAssignments, explicitLinks, officialBookIds };
  };

  if (activeSubject) {
    const visual = getDisciplineVisual(activeSubject.officialDisciplineKey || activeSubject.name);
    const { breakdown, sLessons, sAssignments, explicitLinks, officialBookIds } = computeSubjectStats(activeSubject);

    const explicitBookIdSet = new Set(explicitLinks.map(l => l.bookId));
    const officialFallbackBooks = officialBookIds
      .filter(id => !explicitBookIdSet.has(id))
      .map(id => bookById.get(id))
      .filter(Boolean) as UnifiedBookItem[];

    const subjectNotes = notes.filter(n => matchesDiscipline(n.discipline, activeSubject.name));
    const sortedLinks = [...explicitLinks].sort((a, b) => a.readingOrder - b.readingOrder);

    return (
      <div className="th-stack-lg" data-testid="discipline-detail-v4">
        {/* Header & Primary Actions */}
        <div className="th-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="th-row" style={{ gap: 12 }}>
            <TheologyButton
              size="sm"
              variant="outlined"
              icon={<ArrowLeft size={14} />}
              onClick={() => onSelectDiscipline(null)}
            >
              Minhas disciplinas
            </TheologyButton>
            <span
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: `${activeSubject.color}20`,
                color: activeSubject.color,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SubjectIconByKey iconKey={activeSubject.iconKey} size={22} />
            </span>
            <div>
              <div className="th-row-wrap" style={{ gap: 6 }}>
                <span className="th-eyebrow">
                  {activeSubject.origin === 'official' ? 'DISCIPLINA OFICIAL DO PLANO' : 'DISCIPLINA PERSONALIZADA'} · {activePlan.year}
                </span>
                {activeSubject.knowledgeArea && <TheologyBadge tone="neutral">{activeSubject.knowledgeArea}</TheologyBadge>}
                {activeSubject.status === 'archived' && <TheologyBadge tone="warning">Arquivada</TheologyBadge>}
              </div>
              <h1 className="t-headline-md">{activeSubject.name}</h1>
              {activeSubject.description && (
                <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                  {activeSubject.description}
                </p>
              )}
            </div>
          </div>

          <div className="th-row-wrap" style={{ gap: 8 }}>
            <TheologyButton
              size="sm"
              icon={<Plus size={14} />}
              data-testid="subject-add-new-book-btn"
              onClick={() => setNewBookModalOpen(true)}
            >
              Adicionar livro
            </TheologyButton>
            <TheologyOutlinedButton
              size="sm"
              icon={<Link2 size={14} />}
              data-testid="subject-link-existing-book-btn"
              onClick={() => setBookSelectorOpen(true)}
            >
              Associar existente
            </TheologyOutlinedButton>
            <TheologyOutlinedButton
              size="sm"
              icon={<CalendarDays size={14} />}
              data-testid="subject-add-lesson-btn"
              onClick={() => {
                setEditingCustomLesson(null);
                setLessonModalOpen(true);
              }}
            >
              Adicionar aula
            </TheologyOutlinedButton>
            <TheologyOutlinedButton
              size="sm"
              icon={<Edit3 size={14} />}
              onClick={() => {
                setEditingSubject(activeSubject);
                setSubjectFormOpen(true);
              }}
            >
              Editar
            </TheologyOutlinedButton>
            <TheologyOutlinedButton
              size="sm"
              icon={<Archive size={14} />}
              onClick={() => void onToggleArchiveSubject(activeSubject.id)}
            >
              {activeSubject.status === 'archived' ? 'Reativar' : 'Arquivar'}
            </TheologyOutlinedButton>
            {activeSubject.origin !== 'official' && (
              <TheologyOutlinedButton
                size="sm"
                icon={<Trash2 size={14} />}
                onClick={() => setDeletingSubject(activeSubject)}
              >
                Excluir
              </TheologyOutlinedButton>
            )}
          </div>
        </div>

        {/* Discipline KPI Row */}
        <div className="ds-grid-4">
          <TheologyMetricCard
            label="Encontros concluídos"
            value={`${breakdown.completedLessons}/${breakdown.totalLessons}`}
            sublabel={`${breakdown.pendingLessons} pendente(s) · ${breakdown.percent}%`}
            icon={<GraduationCap size={18} />}
            tone={visual.tone}
            percent={breakdown.percent}
          />
          <TheologyMetricCard
            label="Obras associadas"
            value={`${sortedLinks.length + officialFallbackBooks.length}`}
            sublabel={`${sortedLinks.filter(l => l.prescribedCompleted).length}/${sortedLinks.length} leituras planejadas concluídas`}
            icon={<LibraryBig size={18} />}
            tone="purple"
          />
          <TheologyMetricCard
            label="Horas focadas"
            value={`${(breakdown.studyMinutes / 60).toFixed(1)}h`}
            sublabel={
              activeSubject.plannedHours
                ? `Carga prevista: ${activeSubject.plannedHours}h`
                : `${breakdown.studyMinutes} minutos registrados`
            }
            icon={<Clock size={18} />}
            tone="amber"
          />
          <TheologyMetricCard
            label="Avaliações"
            value={`${breakdown.completedAssignments}/${breakdown.totalAssignments}`}
            sublabel="Entregas e avaliações da matéria"
            icon={<ClipboardCheck size={18} />}
            tone="green"
            onClick={onNavigateDeliveries}
          />
        </div>

        {activeSubject.learningObjectives && (
          <TheologyCard compact>
            <span className="th-eyebrow">OBJETIVOS DE APRENDIZAGEM</span>
            <p className="t-body-sm" style={{ marginTop: 4, color: 'var(--ds-text-secondary)' }}>
              {activeSubject.learningObjectives}
            </p>
          </TheologyCard>
        )}

        {/* Monthly Distribution Chart */}
        <div className="th-chart-card">
          <div className="th-chart-header">
            <div>
              <h3 className="t-title-md">Cronograma Mensal — {activeSubject.name}</h3>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                Encontros planejados versus concluídos em {activePlan.year}
              </p>
            </div>
            <TheologyBadge tone="neutral">{breakdown.totalLessons} encontro(s) no plano</TheologyBadge>
          </div>
          {breakdown.totalLessons === 0 ? (
            <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)', padding: '16px 0' }}>
              Nenhuma aula cadastrada ainda nesta disciplina. Clique em <strong>Adicionar aula</strong> acima para montar seu cronograma.
            </p>
          ) : (
            <div style={{ width: '100%', height: 210 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdown.monthlyEvolution} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--ds-border-subtle)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--ds-text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--ds-text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<TheologyChartTooltip />} />
                  <Bar dataKey="planned" name="Planejadas" fill="var(--ds-border)" radius={[6, 6, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="completed" name="Concluídas" fill={activeSubject.color} radius={[6, 6, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Linked Books & Reading Planner (RF06) + Lessons (RF07) */}
        <div className="ds-grid-2" style={{ alignItems: 'start' }}>
          {/* Books & Prescribed Readings */}
          <TheologyCard>
            <div className="th-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <span className="th-eyebrow">PLANEJAMENTO DE LEITURA · M:N</span>
                <h3 className="t-title-md">Obras vinculadas ({sortedLinks.length + officialFallbackBooks.length})</h3>
              </div>
              <div className="th-row" style={{ gap: 6 }}>
                <TheologyOutlinedButton size="sm" icon={<Link2 size={13} />} onClick={() => setBookSelectorOpen(true)}>
                  Associar
                </TheologyOutlinedButton>
                <TheologyButton size="sm" icon={<Plus size={13} />} onClick={() => setNewBookModalOpen(true)}>
                  Novo livro
                </TheologyButton>
              </div>
            </div>

            {sortedLinks.length === 0 && officialFallbackBooks.length === 0 ? (
              <TheologyEmptyState
                title="Nenhuma obra associada ainda"
                description="Associe livros já existentes na biblioteca ou cadastre uma nova obra diretamente nesta disciplina."
              />
            ) : (
              <div className="th-stack-sm">
                {sortedLinks.map(ref => {
                  const book = bookById.get(ref.bookId);
                  if (!book) return null;
                  return (
                    <div
                      key={ref.id}
                      data-testid="linked-book-card"
                      style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: 'var(--ds-canvas)',
                        border: '1px solid var(--ds-border-subtle)',
                      }}
                      className="th-stack-xs"
                    >
                      <div className="th-between" style={{ gap: 8 }}>
                        <div>
                          <div className="th-row-wrap" style={{ gap: 6, marginBottom: 2 }}>
                            <TheologyBadge tone="neutral">#{ref.readingOrder}</TheologyBadge>
                            <TheologyBadge tone={ref.readingType === 'obrigatoria' ? 'info' : 'neutral'}>
                              {ref.readingType === 'obrigatoria' ? 'Obrigatória' : 'Complementar'}
                            </TheologyBadge>
                            <TheologyBadge tone={ref.priority === 'alta' ? 'warning' : 'neutral'}>
                              Prioridade {ref.priority}
                            </TheologyBadge>
                          </div>
                          <strong className="t-title-sm" style={{ display: 'block' }}>{book.title}</strong>
                          <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{book.author}</span>
                        </div>
                        <div className="th-row" style={{ gap: 4 }}>
                          <TheologyOutlinedButton
                            size="sm"
                            icon={<SlidersHorizontal size={13} />}
                            onClick={() => setPlanningRef(ref)}
                          >
                            Planejar
                          </TheologyOutlinedButton>
                          <button
                            type="button"
                            className="th-icon-btn"
                            title="Remover associação da disciplina (mantém livro na biblioteca)"
                            aria-label="Remover associação da disciplina"
                            onClick={() => void onUnlinkBookFromSubject(ref.id)}
                          >
                            <Unlink size={14} />
                          </button>
                        </div>
                      </div>

                      {(ref.prescribedChapters || ref.prescribedPages || ref.dueDate || ref.readingGoal) && (
                        <div className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                          {ref.prescribedChapters && <span>Capítulos: <strong>{ref.prescribedChapters}</strong> · </span>}
                          {ref.prescribedPages && <span>Páginas: <strong>{ref.prescribedPages}</strong> · </span>}
                          {ref.dueDate && <span>Prazo: <strong>{formatDate(ref.dueDate)}</strong> · </span>}
                          {ref.readingGoal && <span>Meta: {ref.readingGoal}</span>}
                        </div>
                      )}

                      <div className="ds-grid-2" style={{ gap: 8, paddingTop: 4 }}>
                        <div>
                          <div className="th-between t-label-sm">
                            <span>Prescrito na disciplina</span>
                            <span className="tabular-nums">{ref.prescribedCompleted ? 100 : ref.prescribedProgressPercent}%</span>
                          </div>
                          <div className="th-progress-track" style={{ height: 5, marginTop: 4 }}>
                            <div
                              style={{
                                width: `${ref.prescribedCompleted ? 100 : ref.prescribedProgressPercent}%`,
                                height: '100%',
                                background: activeSubject.color,
                                borderRadius: 99,
                              }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="th-between t-label-sm">
                            <span>Obra geral</span>
                            <span className="tabular-nums">
                              {book.readingPercent !== null ? `${book.readingPercent}%` : book.readingStatus}
                            </span>
                          </div>
                          <div className="th-progress-track" style={{ height: 5, marginTop: 4 }}>
                            <div
                              style={{
                                width: `${book.readingPercent ?? 0}%`,
                                height: '100%',
                                background: 'var(--ds-library)',
                                borderRadius: 99,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {officialFallbackBooks.map(book => (
                  <div
                    key={book.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--ds-canvas)',
                      border: '1px solid var(--ds-border-subtle)',
                    }}
                  >
                    <div className="th-between" style={{ gap: 8 }}>
                      <div>
                        <strong className="t-label-lg" style={{ display: 'block' }}>{book.title}</strong>
                        <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                          {book.author} · Bibliografia oficial 2027
                        </span>
                      </div>
                      <TheologyOutlinedButton
                        size="sm"
                        onClick={() =>
                          void onLinkBookToSubject(activeSubject.id, book.id, {
                            readingType: 'obrigatoria',
                            priority: 'media',
                            prescribedChapters: '',
                            prescribedPages: '',
                            dueDate: '',
                            readingGoal: '',
                          })
                        }
                      >
                        Planejar
                      </TheologyOutlinedButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TheologyCard>

          {/* Lessons + Assignments + Notes */}
          <div className="th-stack-md">
            <TheologyCard>
              <div className="th-between" style={{ marginBottom: 12 }}>
                <div>
                  <span className="th-eyebrow">CRONOGRAMA DA DISCIPLINA · RF07</span>
                  <h3 className="t-title-md">Aulas planejadas ({sLessons.length})</h3>
                </div>
                <TheologyButton
                  size="sm"
                  icon={<Plus size={13} />}
                  onClick={() => {
                    setEditingCustomLesson(null);
                    setLessonModalOpen(true);
                  }}
                >
                  Nova aula
                </TheologyButton>
              </div>
              {sLessons.length === 0 ? (
                <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                  Nenhuma aula cadastrada ainda. Crie sua primeira aula personalizada com data, leituras e referências bíblicas.
                </p>
              ) : (
                <div className="th-stack-sm">
                  {sLessons.slice(0, 25).map(lesson => {
                    const done = records[`lesson:${lesson.id}`]?.payload.status === 'Sim';
                    const customObj = !lesson.isOfficial
                      ? customLessons.find(cl => cl.id === lesson.id)
                      : undefined;
                    return (
                      <div key={lesson.id} className="th-stack-xs">
                        <TheologyLessonCard
                          dateLabel={formatDate(lesson.date)}
                          discipline={lesson.discipline}
                          typeLabel={lesson.type}
                          topic={lesson.topic}
                          scripture={lesson.scripture}
                          schedule={lesson.timeSlot}
                          status={done ? 'Sim' : 'Não'}
                          onOpen={() => onOpenLessonReader(lesson.id)}
                        />
                        <div className="th-row-wrap" style={{ gap: 6, paddingLeft: 4 }}>
                          <button
                            type="button"
                            className="th-chip"
                            onClick={() => void onToggleLessonStatus(lesson.id, !done)}
                          >
                            <CheckCircle2 size={13} />
                            <span>{done ? 'Concluída (desmarcar)' : 'Marcar concluída'}</span>
                          </button>
                          {customObj && (
                            <>
                              <button
                                type="button"
                                className="th-chip"
                                onClick={() => {
                                  setEditingCustomLesson(customObj);
                                  setLessonModalOpen(true);
                                }}
                              >
                                <Edit3 size={12} /> Editar
                              </button>
                              <button
                                type="button"
                                className="th-chip"
                                onClick={() => void onDuplicateCustomLesson(customObj)}
                              >
                                <Copy size={12} /> Duplicar
                              </button>
                              <button
                                type="button"
                                className="th-chip"
                                onClick={() => void onArchiveCustomLesson(customObj.id)}
                              >
                                <Archive size={12} /> Arquivar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TheologyCard>

            <TheologyCard>
              <div className="th-between" style={{ marginBottom: 10 }}>
                <h3 className="t-title-md">Avaliações ({sAssignments.length})</h3>
                <TheologyOutlinedButton size="sm" icon={<Plus size={13} />} onClick={() => setAssignmentModalOpen(true)}>
                  Nova avaliação
                </TheologyOutlinedButton>
              </div>
              {sAssignments.length === 0 ? (
                <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>Nenhuma avaliação registrada nesta disciplina.</p>
              ) : (
                <div className="th-stack-xs">
                  {sAssignments.map(a => {
                    const done = records[`assignment:${a.id}`]?.payload.status === 'Sim';
                    return (
                      <div key={a.id} className="th-between" style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-canvas)' }}>
                        <div>
                          <strong className="t-label-lg" style={{ display: 'block' }}>{a.title}</strong>
                          <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{formatDate(a.date)}</span>
                        </div>
                        <TheologyBadge tone={done ? 'success' : 'neutral'}>{done ? 'Concluída' : 'Pendente'}</TheologyBadge>
                      </div>
                    );
                  })}
                </div>
              )}
            </TheologyCard>

            <TheologyCard>
              <div className="th-row" style={{ gap: 8, marginBottom: 8 }}>
                <NotebookPen size={16} style={{ color: 'var(--ds-academic)' }} />
                <h3 className="t-title-md">Anotações associadas ({subjectNotes.length})</h3>
              </div>
              {subjectNotes.length === 0 ? (
                <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                  Nenhuma anotação vinculada a esta disciplina no Caderno Teológico ainda.
                </p>
              ) : (
                <div className="th-stack-xs">
                  {subjectNotes.slice(0, 5).map(n => (
                    <div key={n.id} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-canvas)' }}>
                      <strong className="t-label-lg">{n.title}</strong>
                      <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{n.content.slice(0, 120)}</p>
                    </div>
                  ))}
                </div>
              )}
            </TheologyCard>
          </div>
        </div>

        {/* Modals inside Subject Detail */}
        <TheologyBookSelector
          open={bookSelectorOpen}
          onClose={() => setBookSelectorOpen(false)}
          subjectName={activeSubject.name}
          catalog={catalogBooks}
          alreadyLinkedBookIds={explicitBookIdSet}
          onSelectBook={(bookId, cfg) => {
            void onLinkBookToSubject(activeSubject.id, bookId, cfg).then(() => setBookSelectorOpen(false));
          }}
          onCreateNewBook={() => {
            setBookSelectorOpen(false);
            setNewBookModalOpen(true);
          }}
        />

        <TheologyBookForm
          open={newBookModalOpen}
          onClose={() => setNewBookModalOpen(false)}
          existingCatalog={catalogBooks}
          subjects={[activeSubject]}
          defaultSubjectId={activeSubject.id}
          onSubmit={values => {
            void onCreateBookAndLink(activeSubject.id, values).then(() => setNewBookModalOpen(false));
          }}
        />

        <TheologyReadingPlanner
          open={Boolean(planningRef)}
          onClose={() => setPlanningRef(null)}
          bookTitle={planningRef ? bookById.get(planningRef.bookId)?.title ?? 'Obra' : ''}
          subjectName={activeSubject.name}
          initial={planningRef}
          onSave={values => {
            if (!planningRef) return;
            void onUpdateReadingPlan(planningRef.id, values).then(() => setPlanningRef(null));
          }}
        />

        <CustomLessonModal
          open={lessonModalOpen}
          onClose={() => {
            setLessonModalOpen(false);
            setEditingCustomLesson(null);
          }}
          initial={editingCustomLesson}
          subjects={subjects}
          defaultSubjectId={activeSubject.id}
          defaultYear={activePlan.year}
          availableBooks={sortedLinks.map(l => bookById.get(l.bookId)).filter(Boolean) as UnifiedBookItem[]}
          onSubmit={values => {
            if (editingCustomLesson) {
              void onUpdateCustomLesson(editingCustomLesson.id, values).then(() => {
                setLessonModalOpen(false);
                setEditingCustomLesson(null);
              });
            } else {
              void onCreateCustomLesson(values).then(() => setLessonModalOpen(false));
            }
          }}
        />

        <CustomAssignmentModal
          open={assignmentModalOpen}
          onClose={() => setAssignmentModalOpen(false)}
          subjects={subjects}
          defaultSubjectId={activeSubject.id}
          defaultYear={activePlan.year}
          onSubmit={values => {
            void onCreateCustomAssignment(values).then(() => setAssignmentModalOpen(false));
          }}
        />

        <TheologySubjectForm
          open={subjectFormOpen}
          onClose={() => {
            setSubjectFormOpen(false);
            setEditingSubject(null);
          }}
          initial={editingSubject}
          plans={plans}
          defaultPlanId={activePlan.id}
          onSubmit={values => {
            if (editingSubject) {
              void onUpdateSubject(editingSubject.id, values).then(() => {
                setSubjectFormOpen(false);
                setEditingSubject(null);
              });
            }
          }}
        />

        <TheologyConfirmationDialog
          open={Boolean(deletingSubject)}
          onClose={() => setDeletingSubject(null)}
          title={`Excluir disciplina "${deletingSubject?.name ?? ''}"?`}
          message="Os livros vinculados permanecerão intactos na sua biblioteca (apenas a associação será removida)."
          associatedSummary={`${sortedLinks.length} livro(s) associado(s), ${sLessons.length} aula(s) e ${sAssignments.length} avaliação(ões).`}
          archiveLabel="Arquivar disciplina"
          onArchiveInstead={() => {
            if (deletingSubject) void onToggleArchiveSubject(deletingSubject.id);
            setDeletingSubject(null);
          }}
          onConfirm={() => {
            if (deletingSubject) {
              void onDeleteSubject(deletingSubject.id);
              onSelectDiscipline(null);
            }
            setDeletingSubject(null);
          }}
        />
      </div>
    );
  }

  // Overview Grid of Subjects (Minhas Disciplinas)
  return (
    <div className="th-stack-lg" data-testid="disciplines-overview-v4">
      <TheologySectionHeader
        eyebrow={`MINHAS DISCIPLINAS · PLANO ${activePlan.year} · RF04`}
        title="Minhas disciplinas"
        description="Crie novas disciplinas personalizadas, edite matérias existentes, associe livros e planeje suas aulas por ano acadêmico."
        action={
          <div className="th-row-wrap" style={{ gap: 8 }}>
            <TheologyOutlinedButton size="sm" onClick={onNavigateLibrary}>
              Biblioteca
            </TheologyOutlinedButton>
            <TheologyButton
              size="sm"
              icon={<Plus size={15} />}
              data-testid="new-subject-btn"
              onClick={() => {
                setEditingSubject(null);
                setSubjectFormOpen(true);
              }}
            >
              Nova disciplina
            </TheologyButton>
          </div>
        }
      />

      {/* Search & Plan Filter */}
      <div className="ds-filter-bar">
        <TheologySearchBar value={search} onChange={setSearch} placeholder="Pesquisar disciplinas por nome ou área…" />
        <select
          className="th-select"
          aria-label="Filtrar disciplinas por plano acadêmico"
          value={planFilter}
          onChange={e => setPlanFilter(e.target.value)}
        >
          {plans.filter(p => !p.deletedAt).map(p => (
            <option key={p.id} value={p.id}>
              {p.year} — {p.title}
            </option>
          ))}
        </select>
        <label className="th-row" style={{ gap: 6, fontSize: '0.84rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />
          <span>Mostrar arquivadas</span>
        </label>
      </div>

      {displayedSubjects.length === 0 ? (
        <TheologyEmptyState
          title={`Nenhuma disciplina cadastrada em ${plans.find(p => p.id === planFilter)?.title ?? activePlan.title}`}
          description="Clique em Nova disciplina para adicionar sua primeira matéria (ex.: Psicologia Pastoral) e vincular obras bibliográficas."
          action={
            <TheologyButton
              size="sm"
              icon={<Plus size={15} />}
              onClick={() => {
                setEditingSubject(null);
                setSubjectFormOpen(true);
              }}
            >
              Nova disciplina
            </TheologyButton>
          }
        />
      ) : (
        <div className="ds-grid-2">
          {displayedSubjects.map((subj, idx) => {
            const { breakdown, explicitLinks, officialBookIds } = computeSubjectStats(subj);
            const booksCount = new Set([...explicitLinks.map(l => l.bookId), ...officialBookIds]).size;
            return (
              <div key={subj.id} className="th-stack-xs">
                <TheologySubjectCard
                  item={breakdown}
                  onSelect={() => onSelectDiscipline(subj.id)}
                />
                <div className="th-between" style={{ padding: '0 4px' }}>
                  <div className="th-row" style={{ gap: 6 }}>
                    <TheologyBadge tone={subj.origin === 'official' ? 'accent' : 'info'}>
                      {subj.origin === 'official' ? 'Oficial' : 'Personalizada'}
                    </TheologyBadge>
                    {subj.status === 'archived' && <TheologyBadge tone="warning">Arquivada</TheologyBadge>}
                  </div>
                  <div className="th-row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="th-icon-btn"
                      aria-label="Mover disciplina para cima"
                      disabled={idx === 0}
                      onClick={() => void onReorderSubject(subj.id, 'up')}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="th-icon-btn"
                      aria-label="Mover disciplina para baixo"
                      disabled={idx === displayedSubjects.length - 1}
                      onClick={() => void onReorderSubject(subj.id, 'down')}
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      className="th-icon-btn"
                      aria-label="Editar disciplina"
                      onClick={() => {
                        setEditingSubject(subj);
                        setSubjectFormOpen(true);
                      }}
                    >
                      <Edit3 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TheologySubjectForm
        open={subjectFormOpen}
        onClose={() => {
          setSubjectFormOpen(false);
          setEditingSubject(null);
        }}
        initial={editingSubject}
        plans={plans}
        defaultPlanId={planFilter}
        onSubmit={values => {
          if (editingSubject) {
            void onUpdateSubject(editingSubject.id, values).then(() => {
              setSubjectFormOpen(false);
              setEditingSubject(null);
            });
          } else {
            void onCreateSubject(values).then(() => {
              setSubjectFormOpen(false);
            });
          }
        }}
      />
    </div>
  );
}

export { BookOpen, Play, SemanticIconBox };
