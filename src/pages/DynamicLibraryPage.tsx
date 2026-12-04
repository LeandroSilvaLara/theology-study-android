import { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Check,
  Edit3,
  ExternalLink,
  Heart,
  LibraryBig,
  Link2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  TheologyBadge,
  TheologyBookForm,
  TheologyBookProgressCard,
  TheologyButton,
  TheologyCard,
  TheologyConfirmationDialog,
  TheologyDialog,
  TheologyEmptyState,
  TheologyMetricCard,
  TheologyOutlinedButton,
  TheologySearchBar,
  TheologySectionHeader,
  TheologyTabs,
  type BookFormSubmitValues,
} from '../design-system/components';
import type {
  AcademicPlanRecord,
  BookReadingStatus,
  SubjectBookCrossRef,
  SubjectRecord,
} from '../lib/db';
import type { UnifiedBookItem } from '../lib/planEngine';
import { formatDate } from '../lib/plan';

type LibrarySectionTab =
  | 'all'
  | 'official'
  | 'custom'
  | 'reading'
  | 'completed'
  | 'favorites'
  | 'archived';

export function DynamicLibraryPage({
  catalog,
  plans,
  activePlanId,
  subjects,
  subjectBooks,
  onCreateBook,
  onUpdateBook,
  onUpdateBookProgress,
  onToggleFavoriteBook,
  onToggleArchiveBook,
  onDeleteCustomBook,
  onToggleBookSubjectLink,
}: {
  catalog: UnifiedBookItem[];
  plans: AcademicPlanRecord[];
  activePlanId: string;
  subjects: SubjectRecord[];
  subjectBooks: SubjectBookCrossRef[];
  onCreateBook: (values: BookFormSubmitValues) => Promise<string>;
  onUpdateBook: (book: UnifiedBookItem, values: BookFormSubmitValues) => Promise<void>;
  onUpdateBookProgress: (
    book: UnifiedBookItem,
    patch: {
      readingStatus: BookReadingStatus;
      pagesRead: number | null;
      chaptersCompleted: number;
      note?: string;
    },
  ) => Promise<void>;
  onToggleFavoriteBook: (book: UnifiedBookItem) => Promise<void>;
  onToggleArchiveBook: (book: UnifiedBookItem) => Promise<void>;
  onDeleteCustomBook: (bookId: string) => Promise<void>;
  onToggleBookSubjectLink: (bookId: string, subjectId: string, academicPlanId: string) => Promise<void>;
}) {
  const [section, setSection] = useState<LibrarySectionTab>('all');
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<UnifiedBookItem | null>(null);
  const [detailBookId, setDetailBookId] = useState<string | null>(null);
  const [deletingBook, setDeletingBook] = useState<UnifiedBookItem | null>(null);
  const [manageSubjectsOpen, setManageSubjectsOpen] = useState(false);

  // Quick reading log state inside detail modal
  const [logPages, setLogPages] = useState('');
  const [logChapters, setLogChapters] = useState('0');
  const [logStatus, setLogStatus] = useState<BookReadingStatus>('Em andamento');
  const [logNote, setLogNote] = useState('');

  const detailBook = useMemo(
    () => (detailBookId ? catalog.find(b => b.id === detailBookId) ?? null : null),
    [catalog, detailBookId],
  );

  const activeLinksByBook = useMemo(() => {
    const map = new Map<string, SubjectBookCrossRef[]>();
    for (const ref of subjectBooks) {
      if (ref.deletedAt) continue;
      const arr = map.get(ref.bookId) ?? [];
      arr.push(ref);
      map.set(ref.bookId, arr);
    }
    return map;
  }, [subjectBooks]);

  const subjectById = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);

  const counts = useMemo(() => {
    const nonArchived = catalog.filter(b => !b.archived);
    return {
      all: nonArchived.length,
      official: nonArchived.filter(b => b.isOfficial).length,
      custom: nonArchived.filter(b => !b.isOfficial).length,
      reading: nonArchived.filter(b => b.readingStatus === 'Em andamento').length,
      completed: nonArchived.filter(b => b.readingStatus === 'Concluído').length,
      favorites: nonArchived.filter(b => b.favorite).length,
      archived: catalog.filter(b => b.archived).length,
    };
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter(b => {
      if (section === 'archived') {
        if (!b.archived) return false;
      } else {
        if (b.archived) return false;
        if (section === 'official' && !b.isOfficial) return false;
        if (section === 'custom' && b.isOfficial) return false;
        if (section === 'reading' && b.readingStatus !== 'Em andamento') return false;
        if (section === 'completed' && b.readingStatus !== 'Concluído') return false;
        if (section === 'favorites' && !b.favorite) return false;
      }

      if (statusFilter !== 'all' && b.readingStatus !== statusFilter) return false;

      if (planFilter !== 'all') {
        const links = activeLinksByBook.get(b.id) ?? [];
        const hasPlanLink = links.some(l => l.academicPlanId === planFilter);
        const isOfficialIn2027 = planFilter === 'plan-official-2027' && b.isOfficial;
        if (!hasPlanLink && !isOfficialIn2027) return false;
      }

      if (subjectFilter !== 'all') {
        const links = activeLinksByBook.get(b.id) ?? [];
        const linked = links.some(l => l.subjectId === subjectFilter);
        const subj = subjectById.get(subjectFilter);
        const officialMatch =
          subj?.origin === 'official' &&
          b.isOfficial &&
          b.disciplineLabel.toLowerCase().includes(subj.name.split(' ')[0].toLowerCase());
        if (!linked && !officialMatch) return false;
      }

      if (q) {
        const hay = `${b.title} ${b.author} ${b.isbn} ${b.publisher} ${b.category} ${b.disciplineLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, section, search, statusFilter, planFilter, subjectFilter, activeLinksByBook, subjectById]);

  const openBookDetail = (book: UnifiedBookItem) => {
    setDetailBookId(book.id);
    setLogPages(book.pagesRead !== null ? String(book.pagesRead) : '');
    setLogChapters(String(book.chaptersCompleted || 0));
    setLogStatus(book.readingStatus);
    setLogNote('');
  };

  const activePlanSubjects = useMemo(
    () => subjects.filter(s => !s.deletedAt && s.status !== 'archived' && s.academicPlanId === activePlanId),
    [subjects, activePlanId],
  );

  return (
    <div className="th-stack-lg" data-testid="dynamic-library-page">
      <TheologySectionHeader
        eyebrow="BIBLIOTECA DINÂMICA · RF05 & RF06"
        title="Biblioteca teológica"
        description={`Preserva as 109 referências oficiais e permite cadastrar suas próprias obras (${counts.custom} cadastrada(s)), acompanhar leitura real e associar a múltiplas disciplinas.`}
        action={
          <TheologyButton
            size="sm"
            icon={<Plus size={15} />}
            data-testid="add-book-btn"
            onClick={() => {
              setEditingBook(null);
              setBookFormOpen(true);
            }}
          >
            Adicionar livro
          </TheologyButton>
        }
      />

      {/* KPI Summary Strip */}
      <div className="ds-grid-4">
        <TheologyMetricCard
          label="Total no acervo"
          value={`${counts.all}`}
          sublabel={`${counts.official} oficiais · ${counts.custom} minhas obras`}
          icon={<LibraryBig size={18} />}
          tone="purple"
        />
        <TheologyMetricCard
          label="Em leitura"
          value={`${counts.reading}`}
          sublabel="Obras em andamento"
          icon={<BookOpen size={18} />}
          tone="blue"
        />
        <TheologyMetricCard
          label="Concluídas"
          value={`${counts.completed}`}
          sublabel={counts.all > 0 ? `${Math.round((counts.completed / counts.all) * 100)}% do acervo` : '0%'}
          icon={<Check size={18} />}
          tone="green"
          percent={counts.all > 0 ? Math.round((counts.completed / counts.all) * 100) : 0}
        />
        <TheologyMetricCard
          label="Favoritos"
          value={`${counts.favorites}`}
          sublabel={`${counts.archived} arquivada(s)`}
          icon={<Heart size={18} />}
          tone="amber"
        />
      </div>

      {/* 7 Library Sections */}
      <TheologyTabs
        active={section}
        onChange={setSection}
        tabs={[
          { id: 'all', label: 'Todas as obras', count: counts.all },
          { id: 'official', label: 'Biblioteca oficial', count: counts.official },
          { id: 'custom', label: 'Minhas obras', count: counts.custom },
          { id: 'reading', label: 'Em leitura', count: counts.reading },
          { id: 'completed', label: 'Concluídas', count: counts.completed },
          { id: 'favorites', label: 'Favoritos', count: counts.favorites },
          { id: 'archived', label: 'Arquivadas', count: counts.archived },
        ]}
      />

      {/* Search & Filters */}
      <div className="ds-filter-bar">
        <TheologySearchBar value={search} onChange={setSearch} placeholder="Buscar por título, autor ou ISBN…" />
        <select
          className="th-select"
          aria-label="Filtrar por plano acadêmico"
          value={planFilter}
          onChange={e => setPlanFilter(e.target.value)}
        >
          <option value="all">Todos os planos</option>
          {plans.filter(p => !p.deletedAt).map(p => (
            <option key={p.id} value={p.id}>{p.year} — {p.title}</option>
          ))}
        </select>
        <select
          className="th-select"
          aria-label="Filtrar por disciplina"
          value={subjectFilter}
          onChange={e => setSubjectFilter(e.target.value)}
        >
          <option value="all">Todas as disciplinas</option>
          {subjects.filter(s => !s.deletedAt && s.status !== 'archived').map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          className="th-select"
          aria-label="Filtrar por status de leitura"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="all">Todos os status</option>
          <option value="Não iniciado">Não iniciado</option>
          <option value="Em andamento">Em andamento</option>
          <option value="Concluído">Concluído</option>
          <option value="Pausado">Pausado</option>
        </select>
      </div>

      {/* Book Grid */}
      {filtered.length === 0 ? (
        <TheologyEmptyState
          title="Nenhuma obra encontrada neste filtro"
          description="Ajuste a busca ou cadastre um novo livro personalizado na sua biblioteca."
          action={
            <TheologyButton
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => {
                setEditingBook(null);
                setBookFormOpen(true);
              }}
            >
              Adicionar livro
            </TheologyButton>
          }
        />
      ) : (
        <div className="ds-grid-3">
          {filtered.map(book => {
            const linkedSubjects = (activeLinksByBook.get(book.id) ?? [])
              .map(l => subjectById.get(l.subjectId)?.name)
              .filter(Boolean) as string[];
            return (
              <div key={book.id} style={{ position: 'relative' }}>
                <TheologyBookProgressCard
                  title={book.title}
                  author={book.author}
                  discipline={linkedSubjects[0] || book.disciplineLabel || book.category}
                  publisher={book.publisher}
                  status={book.readingStatus}
                  progressPercent={book.readingPercent ?? 0}
                  favorite={book.favorite}
                  onToggleFavorite={() => void onToggleFavoriteBook(book)}
                  onOpen={() => openBookDetail(book)}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 10,
                    left: 12,
                    display: 'flex',
                    gap: 4,
                    pointerEvents: 'none',
                  }}
                >
                  <TheologyBadge tone={book.isOfficial ? 'accent' : 'info'}>
                    {book.isOfficial ? 'Oficial' : 'Minha obra'}
                  </TheologyBadge>
                  {linkedSubjects.length > 0 && (
                    <TheologyBadge tone="neutral">{linkedSubjects.length} mat.</TheologyBadge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Book Detail Modal */}
      <TheologyDialog
        open={Boolean(detailBook)}
        onClose={() => {
          setDetailBookId(null);
          setManageSubjectsOpen(false);
        }}
        title={detailBook?.title ?? 'Detalhes da obra'}
        width={680}
      >
        {detailBook && (
          <div className="th-stack-md" data-testid="book-detail-dialog">
            <div className="th-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div className="th-row-wrap" style={{ gap: 6, marginBottom: 4 }}>
                  <TheologyBadge tone={detailBook.isOfficial ? 'accent' : 'info'}>
                    {detailBook.isOfficial ? 'Biblioteca oficial 2027' : 'Minha obra'}
                  </TheologyBadge>
                  <TheologyBadge
                    tone={
                      detailBook.readingStatus === 'Concluído'
                        ? 'success'
                        : detailBook.readingStatus === 'Em andamento'
                          ? 'info'
                          : 'neutral'
                    }
                  >
                    {detailBook.readingStatus}
                  </TheologyBadge>
                  {detailBook.hasCustomOverride && <TheologyBadge tone="neutral">Metadados personalizados</TheologyBadge>}
                </div>
                <p className="t-body-md" style={{ color: 'var(--ds-text-secondary)' }}>
                  <strong>{detailBook.author}</strong>
                  {detailBook.publisher ? ` · ${detailBook.publisher}` : ''}
                  {detailBook.edition ? ` · ${detailBook.edition}` : ''}
                  {detailBook.publicationYear ? ` (${detailBook.publicationYear})` : ''}
                </p>
              </div>
              <div className="th-row-wrap" style={{ gap: 6 }}>
                <TheologyOutlinedButton
                  size="sm"
                  icon={<Edit3 size={13} />}
                  onClick={() => {
                    setEditingBook(detailBook);
                    setBookFormOpen(true);
                  }}
                >
                  {detailBook.isOfficial ? 'Personalizar' : 'Editar'}
                </TheologyOutlinedButton>
                <TheologyOutlinedButton
                  size="sm"
                  icon={<Archive size={13} />}
                  onClick={() => void onToggleArchiveBook(detailBook)}
                >
                  {detailBook.archived ? 'Desarquivar' : 'Arquivar'}
                </TheologyOutlinedButton>
                {!detailBook.isOfficial && (
                  <TheologyOutlinedButton
                    size="sm"
                    icon={<Trash2 size={13} />}
                    onClick={() => setDeletingBook(detailBook)}
                  >
                    Excluir
                  </TheologyOutlinedButton>
                )}
              </div>
            </div>

            {/* Metadata Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--ds-canvas)',
              }}
            >
              <div>
                <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>ISBN</span>
                <strong className="t-body-sm" style={{ display: 'block' }}>{detailBook.isbn || 'Não informado'}</strong>
              </div>
              <div>
                <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Páginas</span>
                <strong className="t-body-sm tabular-nums" style={{ display: 'block' }}>
                  {detailBook.totalPages ? `${detailBook.pagesRead ?? 0}/${detailBook.totalPages} págs.` : 'Não informado'}
                </strong>
              </div>
              <div>
                <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Progresso real</span>
                <strong className="t-body-sm tabular-nums" style={{ display: 'block' }}>
                  {detailBook.readingPercent !== null ? `${detailBook.readingPercent}%` : 'Sem base calculável'}
                </strong>
              </div>
              <div>
                <span className="t-label-sm" style={{ color: 'var(--ds-text-muted)' }}>Idioma</span>
                <strong className="t-body-sm" style={{ display: 'block' }}>{detailBook.language || 'Português'}</strong>
              </div>
            </div>

            {detailBook.referenceUrl && /^https?:\/\//i.test(detailBook.referenceUrl) && (
              <a
                href={detailBook.referenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="t-label-md"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--ds-academic)' }}
              >
                Abrir referência externa <ExternalLink size={13} />
              </a>
            )}

            {/* Honest Reading Progress Update */}
            <TheologyCard compact>
              <div className="th-stack-sm">
                <span className="th-eyebrow">ACOMPANHAMENTO GERAL DA OBRA</span>
                <div className="ds-grid-3">
                  <div className="th-stack-xs">
                    <label className="t-label-sm">Status</label>
                    <select className="th-select" value={logStatus} onChange={e => setLogStatus(e.target.value as BookReadingStatus)}>
                      <option value="Não iniciado">Não iniciado</option>
                      <option value="Em andamento">Em andamento</option>
                      <option value="Concluído">Concluído</option>
                      <option value="Pausado">Pausado</option>
                    </select>
                  </div>
                  <div className="th-stack-xs">
                    <label className="t-label-sm">Páginas lidas</label>
                    <input type="number" min={0} className="th-input" placeholder="Opcional" value={logPages} onChange={e => setLogPages(e.target.value)} />
                  </div>
                  <div className="th-stack-xs">
                    <label className="t-label-sm">Capítulos concluídos</label>
                    <input type="number" min={0} className="th-input" value={logChapters} onChange={e => setLogChapters(e.target.value)} />
                  </div>
                </div>
                <input
                  className="th-input"
                  placeholder="Nota opcional para o histórico de leitura…"
                  value={logNote}
                  onChange={e => setLogNote(e.target.value)}
                />
                <div className="th-between">
                  <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                    {detailBook.startedAt ? `Início: ${formatDate(detailBook.startedAt.slice(0, 10))}` : 'Ainda não iniciado'}
                    {detailBook.completedAt ? ` · Concluído: ${formatDate(detailBook.completedAt.slice(0, 10))}` : ''}
                  </span>
                  <TheologyButton
                    size="sm"
                    onClick={() =>
                      void onUpdateBookProgress(detailBook, {
                        readingStatus: logStatus,
                        pagesRead: logPages.trim() ? Number(logPages) : null,
                        chaptersCompleted: Math.max(0, Number(logChapters) || 0),
                        note: logNote.trim() || undefined,
                      })
                    }
                  >
                    Registrar leitura
                  </TheologyButton>
                </div>
              </div>
            </TheologyCard>

            {/* RF06 — Gerenciar disciplinas associadas (M:N) */}
            <TheologyCard compact>
              <div className="th-stack-sm">
                <div className="th-between">
                  <span className="th-eyebrow">DISCIPLINAS ASSOCIADAS (M:N)</span>
                  <TheologyOutlinedButton
                    size="sm"
                    icon={<Link2 size={13} />}
                    onClick={() => setManageSubjectsOpen(o => !o)}
                  >
                    {manageSubjectsOpen ? 'Ocultar lista' : 'Gerenciar disciplinas associadas'}
                  </TheologyOutlinedButton>
                </div>
                <div className="th-row-wrap" style={{ gap: 6 }}>
                  {(activeLinksByBook.get(detailBook.id) ?? []).length === 0 ? (
                    <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                      Nenhuma associação personalizada ainda. Um livro pode ser vinculado a múltiplas disciplinas sem duplicação.
                    </span>
                  ) : (
                    (activeLinksByBook.get(detailBook.id) ?? []).map(ref => {
                      const subj = subjectById.get(ref.subjectId);
                      return (
                        <TheologyBadge key={ref.id} tone={ref.readingType === 'obrigatoria' ? 'info' : 'neutral'}>
                          {subj?.name ?? ref.subjectId} ({ref.readingType})
                        </TheologyBadge>
                      );
                    })
                  )}
                </div>

                {manageSubjectsOpen && (
                  <div className="th-stack-xs" style={{ marginTop: 6 }}>
                    {activePlanSubjects.length === 0 ? (
                      <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                        Crie disciplinas no plano ativo para associar esta obra.
                      </p>
                    ) : (
                      activePlanSubjects.map(subj => {
                        const isLinked = (activeLinksByBook.get(detailBook.id) ?? []).some(
                          r => r.subjectId === subj.id,
                        );
                        return (
                          <label
                            key={subj.id}
                            className="th-between"
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: 'var(--ds-canvas)',
                              cursor: 'pointer',
                            }}
                          >
                            <span className="t-label-md">{subj.name}</span>
                            <input
                              type="checkbox"
                              checked={isLinked}
                              onChange={() => void onToggleBookSubjectLink(detailBook.id, subj.id, subj.academicPlanId)}
                            />
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </TheologyCard>

            {detailBook.readingHistory.length > 0 && (
              <div className="th-stack-xs">
                <span className="th-eyebrow">HISTÓRICO DE LEITURA</span>
                {detailBook.readingHistory.slice(0, 5).map((h, i) => (
                  <div key={i} className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                    <strong>{formatDate(h.date.slice(0, 10))}</strong> —{' '}
                    {h.pagesRead !== null ? `${h.pagesRead} págs.` : ''}{' '}
                    {h.chaptersCompleted > 0 ? `${h.chaptersCompleted} cap(s).` : ''} {h.note}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </TheologyDialog>

      <TheologyBookForm
        open={bookFormOpen}
        onClose={() => {
          setBookFormOpen(false);
          setEditingBook(null);
        }}
        initial={editingBook}
        existingCatalog={catalog}
        subjects={activePlanSubjects}
        onSubmit={values => {
          if (editingBook) {
            void onUpdateBook(editingBook, values).then(() => {
              setBookFormOpen(false);
              setEditingBook(null);
            });
          } else {
            void onCreateBook(values).then(() => {
              setBookFormOpen(false);
            });
          }
        }}
      />

      <TheologyConfirmationDialog
        open={Boolean(deletingBook)}
        onClose={() => setDeletingBook(null)}
        title={`Excluir obra "${deletingBook?.title ?? ''}"?`}
        message="Esta obra personalizada e suas associações com disciplinas serão removidas."
        archiveLabel="Arquivar obra"
        onArchiveInstead={() => {
          if (deletingBook) void onToggleArchiveBook(deletingBook);
          setDeletingBook(null);
        }}
        onConfirm={() => {
          if (deletingBook) void onDeleteCustomBook(deletingBook.id);
          setDeletingBook(null);
          setDetailBookId(null);
        }}
      />
    </div>
  );
}
