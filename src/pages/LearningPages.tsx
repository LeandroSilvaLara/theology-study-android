import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BookOpenCheck,
  CheckCircle2,
  Heart as HeartIcon,
  LayoutGrid,
  LibraryBig,
  List,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  TheologyAssignmentCard,
  TheologyBadge,
  TheologyBookCard,
  TheologyBookProgressCard,
  TheologyButton,
  TheologyCard,
  TheologyDialog,
  TheologyDivider,
  TheologyEmptyState,
  TheologyFilterChip,
  TheologyIconButton,
  TheologyMetricCard,
  TheologyOutlinedButton,
  TheologyProgressCard,
  TheologySearchBar,
  TheologySectionHeader,
  TheologyTabs,
  TheologyTextField,
} from '../design-system/components';
import { getDisciplineVisual } from '../design-system/tokens';
import {
  acquisitions,
  assignments,
  books,
  disciplines,
  formatDate,
  indexes,
  lessons,
  modelSections,
  todayISO,
  type Row,
} from '../lib/plan';
import type {
  AcademicPlanRecord,
  EntityType,
  FavoriteItem,
  FlashcardRecord,
  ProgressPayload,
  ProgressRecord,
  QuizAttemptRecord,
  StudySessionRecord,
} from '../lib/db';
import type { UnifiedAssignmentItem } from '../lib/planEngine';
import { buildOfficialCurriculumQuiz, calculateSm2Review, type Sm2Quality } from '../lib/studyEngines';

export function LibraryPage({
  records,
  favorites,
  update,
  onToggleFavorite,
}: {
  records: Record<string, ProgressRecord>;
  favorites: FavoriteItem[];
  update: (type: EntityType, id: string, payload: ProgressPayload) => Promise<void>;
  onToggleFavorite: (item: Omit<FavoriteItem, 'key' | 'scope' | 'createdAt'>) => void;
}) {
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Em andamento' | 'Concluído' | 'Não iniciado' | 'Favoritos'>('Todos');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [tab, setTab] = useState<'books' | 'acquisitions'>('books');
  const [selectedBook, setSelectedBook] = useState<(Row & { id: string }) | null>(null);

  const getBookState = (bookId: string) => {
    const payload = records[`book:${bookId}`]?.payload;
    const pct = Math.min(100, Math.max(0, Number(payload?.progressPercent ?? 0)));
    const status: 'Não iniciado' | 'Em andamento' | 'Concluído' =
      payload?.status === 'Concluído' || pct >= 100
        ? 'Concluído'
        : payload?.status === 'Em andamento' || pct > 0
          ? 'Em andamento'
          : 'Não iniciado';
    return { status, pct };
  };

  const libraryStats = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    const byDisc = new Map<string, { total: number; done: number }>();
    books.forEach(b => {
      const disc = String(b['Matéria'] ?? 'Geral');
      const cur = byDisc.get(disc) ?? { total: 0, done: 0 };
      cur.total += 1;
      const st = getBookState(b.id);
      if (st.status === 'Concluído') {
        completed += 1;
        cur.done += 1;
      } else if (st.status === 'Em andamento') {
        inProgress += 1;
      }
      byDisc.set(disc, cur);
    });
    return {
      completed,
      inProgress,
      pending: Math.max(0, books.length - completed - inProgress),
      byDiscipline: [...byDisc.entries()].map(([discipline, v]) => ({ discipline, ...v })),
    };
  }, [records]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter(b => {
      const text = [b['Livro'], b['Autor(es)'], b['Editora (edição localizada)'], b['Uso no plano']]
        .join(' ')
        .toLowerCase();
      const { status } = getBookState(b.id);
      const isFav = favorites.some(f => f.kind === 'book' && f.targetId === b.id);
      const statusMatch =
        statusFilter === 'Todos' ||
        (statusFilter === 'Favoritos' ? isFav : status === statusFilter);
      return (
        (!q || text.includes(q)) &&
        (disciplineFilter === 'Todas' || b['Matéria'] === disciplineFilter) &&
        statusMatch
      );
    });
  }, [search, disciplineFilter, statusFilter, records, favorites]);

  const isSelectedFav = selectedBook
    ? favorites.some(f => f.kind === 'book' && f.targetId === selectedBook.id)
    : false;

  return (
    <div className="th-stack-lg" data-testid="library-page-v4">
      <TheologySectionHeader
        eyebrow="MINHA ESTANTE DE ESTUDOS · BIBLIOGRAFIA OFICIAL"
        title="Biblioteca teológica"
        description={`${books.length} obras oficiais organizadas por disciplina com acompanhamento real de leitura, capas tipográficas editoriais e ${acquisitions.length} sugestões de ampliação.`}
        action={
          <TheologyTabs
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'books', label: 'Minha estante', count: books.length },
              { id: 'acquisitions', label: 'Aquisições', count: acquisitions.length },
            ]}
          />
        }
      />

      {tab === 'books' ? (
        <>
          {/* Real Reading Shelf KPIs */}
          <div className="ds-grid-4">
            <TheologyMetricCard
              compact
              label="Acervo oficial"
              value={books.length}
              sublabel="Referências bibliográficas"
              icon={<LibraryBig size={16} />}
              tone="purple"
            />
            <TheologyMetricCard
              compact
              label="Obras concluídas"
              value={`${libraryStats.completed}/${books.length}`}
              sublabel={`${Math.round((libraryStats.completed / Math.max(1, books.length)) * 100)}% do acervo`}
              icon={<BookOpenCheck size={16} />}
              tone="green"
              percent={Math.round((libraryStats.completed / Math.max(1, books.length)) * 100)}
            />
            <TheologyMetricCard
              compact
              label="Em andamento"
              value={libraryStats.inProgress}
              sublabel={`${libraryStats.pending} ainda não iniciada(s)`}
              icon={<Bookmark size={16} />}
              tone="blue"
            />
            <TheologyMetricCard
              compact
              label="Favoritos na estante"
              value={favorites.filter(f => f.kind === 'book').length}
              sublabel="Obras marcadas"
              icon={<HeartIcon size={16} />}
              tone="gold"
            />
          </div>

          {/* Distribution of books by discipline */}
          <section className="th-chart-card">
            <div className="th-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <h3 className="t-title-md">Distribuição do Acervo por Disciplina</h3>
                <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                  Clique em uma disciplina para filtrar instantaneamente sua estante
                </p>
              </div>
              <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-library)' }}>
                {libraryStats.completed} concluída(s) · {libraryStats.inProgress} em leitura
              </span>
            </div>
            <div className="ds-grid-3" style={{ gap: 10 }}>
              {libraryStats.byDiscipline.map(item => {
                const visual = getDisciplineVisual(item.discipline);
                const pct = item.total > 0 ? Math.round((item.done / item.total) * 100) : 0;
                const active = disciplineFilter === item.discipline;
                return (
                  <button
                    key={item.discipline}
                    type="button"
                    onClick={() => setDisciplineFilter(active ? 'Todas' : item.discipline)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: `1px solid ${active ? visual.colorVar : 'var(--ds-border-subtle)'}`,
                      background: active ? visual.tintVar : 'var(--ds-canvas)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div className="th-between" style={{ gap: 8 }}>
                      <strong
                        className="t-label-lg"
                        style={{
                          color: 'var(--ds-text-primary)',
                          minWidth: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={item.discipline}
                      >
                        {visual.shortLabel}
                      </strong>
                      <span
                        className="t-label-sm tabular-nums"
                        style={{ color: 'var(--ds-text-secondary)', flexShrink: 0 }}
                      >
                        {item.done}/{item.total} obras
                      </span>
                    </div>
                    <div className="th-progress-track" style={{ height: 5 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: visual.colorVar, borderRadius: 99 }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Filter & View Mode Toolbar */}
          <div className="ds-filter-bar">
            <TheologySearchBar value={search} onChange={setSearch} placeholder="Buscar título, autor ou editora…" />
            <select
              className="th-select"
              aria-label="Filtrar livros por disciplina"
              value={disciplineFilter}
              onChange={e => setDisciplineFilter(e.target.value)}
            >
              <option value="Todas">Todas as disciplinas</option>
              {disciplines.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <div className="th-row-wrap" style={{ gap: 6 }}>
              {(['Todos', 'Em andamento', 'Concluído', 'Não iniciado', 'Favoritos'] as const).map(st => (
                <TheologyFilterChip key={st} label={st} selected={statusFilter === st} onClick={() => setStatusFilter(st)} />
              ))}
            </div>
            <div className="th-row" style={{ gap: 4, marginLeft: 'auto' }}>
              <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)', marginRight: 6 }}>
                {filteredBooks.length} obra(s)
              </span>
              <TheologyIconButton
                label="Visualização em grade"
                bordered
                active={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={15} />
              </TheologyIconButton>
              <TheologyIconButton
                label="Visualização em lista"
                bordered
                active={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                <List size={15} />
              </TheologyIconButton>
            </div>
          </div>

          {filteredBooks.length === 0 ? (
            <TheologyEmptyState
              title="Nenhuma obra encontrada"
              description="Altere o termo de pesquisa ou limpe os filtros de disciplina e status."
              actionLabel="Mostrar todas"
              onAction={() => { setSearch(''); setDisciplineFilter('Todas'); setStatusFilter('Todos'); }}
            />
          ) : viewMode === 'grid' ? (
            <div className="th-book-grid">
              {filteredBooks.map(b => {
                const { status, pct } = getBookState(b.id);
                const isFav = favorites.some(f => f.kind === 'book' && f.targetId === b.id);
                return (
                  <TheologyBookProgressCard
                    key={b.id}
                    title={String(b['Livro'] ?? '')}
                    author={String(b['Autor(es)'] ?? '')}
                    discipline={String(b['Matéria'] ?? '')}
                    publisher={String(b['Editora (edição localizada)'] ?? '')}
                    location={String(b['Onde está'] ?? '')}
                    usage={String(b['Uso no plano'] ?? '')}
                    status={status}
                    progressPercent={pct}
                    favorite={isFav}
                    onProgressChange={(nextPct, nextStatus) =>
                      void update('book', b.id, { progressPercent: nextPct, status: nextStatus })
                    }
                    onToggleFavorite={() =>
                      onToggleFavorite({
                        kind: 'book',
                        targetId: b.id,
                        title: String(b['Livro'] ?? ''),
                        subtitle: `${String(b['Autor(es)'] ?? '')} · ${String(b['Matéria'] ?? '')}`,
                      })
                    }
                    onOpenDetail={() => setSelectedBook(b)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="ds-grid-2">
              {filteredBooks.map(b => (
                <TheologyBookCard
                  key={b.id}
                  discipline={String(b['Matéria'] ?? '')}
                  title={String(b['Livro'] ?? '')}
                  author={String(b['Autor(es)'] ?? '')}
                  publisher={String(b['Editora (edição localizada)'] ?? 'Editora não confirmada')}
                  location={String(b['Onde está'] ?? '')}
                  usage={String(b['Uso no plano'] ?? '')}
                  onSelect={() => setSelectedBook(b)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="th-stack-sm">
          {acquisitions.map((a, idx) => (
            <TheologyCard key={idx} compact>
              <div className="th-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="th-stack-xs" style={{ flex: 1, minWidth: 220 }}>
                  <span className="t-label-md" style={{ color: 'var(--ds-gold-text)' }}>
                    {String(a['Prioridade'] ?? 'Sugestão')}
                  </span>
                  <h3 className="t-title-lg">{String(a['Livro'] ?? '')}</h3>
                  <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                    {String(a['Autor(es)'] ?? '')} · {String(a['Editora'] ?? '')}
                  </p>
                  <p className="t-body-sm">{String(a['Por que indicado'] ?? '')}</p>
                </div>
                <div className="th-stack-xs" style={{ textAlign: 'right' }}>
                  <strong className="t-title-sm tabular-nums">{String(a['Faixa observada'] ?? '—')}</strong>
                  {a['Onde foi consultado'] && (
                    <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                      {String(a['Onde foi consultado'])}
                    </span>
                  )}
                </div>
              </div>
            </TheologyCard>
          ))}
        </div>
      )}

      <TheologyCard compact>
        <div className="th-row" style={{ alignItems: 'flex-start' }}>
          <ShieldCheck size={18} style={{ color: 'var(--ds-academic)', flexShrink: 0, marginTop: 2 }} />
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
            As capas exibidas são composições tipográficas editoriais originais do Plano Teológico 2027. Títulos, autores, editoras e observações preservam integralmente a fonte oficial, sem inventar capas comerciais, número de páginas ou distribuir textos protegidos.
          </p>
        </div>
      </TheologyCard>

      <TheologyDialog
        open={Boolean(selectedBook)}
        title={String(selectedBook?.['Livro'] ?? '')}
        description={String(selectedBook?.['Autor(es)'] ?? '')}
        onClose={() => setSelectedBook(null)}
        actions={
          selectedBook && (
            <>
              <TheologyOutlinedButton
                icon={isSelectedFav ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                onClick={() =>
                  onToggleFavorite({
                    kind: 'book',
                    targetId: selectedBook.id,
                    title: String(selectedBook['Livro'] ?? ''),
                    subtitle: `${String(selectedBook['Autor(es)'] ?? '')} · ${String(selectedBook['Matéria'] ?? '')}`,
                  })
                }
              >
                {isSelectedFav ? 'Nos favoritos' : 'Salvar favorito'}
              </TheologyOutlinedButton>
              <TheologyButton onClick={() => setSelectedBook(null)}>Fechar</TheologyButton>
            </>
          )
        }
      >
        {selectedBook && (
          <div className="th-stack-sm">
            {[
              ['Disciplina', selectedBook['Matéria']],
              ['Editora (edição localizada)', selectedBook['Editora (edição localizada)']],
              ['Localização', selectedBook['Onde está']],
              ['Uso no plano', selectedBook['Uso no plano']],
              ['Nível / etapa', selectedBook['Nível / etapa']],
              ['Função no percurso', selectedBook['Função no percurso']],
              ['Observações', selectedBook['Fonte de confirmação / observação']],
            ].map(([label, val]) => (
              <div key={String(label)}>
                <span className="t-label-md" style={{ color: 'var(--ds-gold-text)', display: 'block' }}>{String(label)}</span>
                {String(val ?? '').startsWith('http') ? (
                  <a href={String(val)} target="_blank" rel="noreferrer" className="t-body-sm" style={{ color: 'var(--ds-academic)' }}>
                    Consultar fonte pública <ArrowUpRight size={12} />
                  </a>
                ) : (
                  <span className="t-body-sm">{String(val ?? '—')}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </TheologyDialog>
    </div>
  );
}

export function IndexesPage() {
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('Todas');
  const [visibleCount, setVisibleCount] = useState(30);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return indexes.filter(i => {
      const text = [
        i['Disciplina'],
        i['Livro / autor'],
        i['Unidade'],
        i['Título ou conteúdo da unidade'] ?? i['Título / conteúdo da unidade'],
        i['Status do índice'],
      ]
        .join(' ')
        .toLowerCase();
      return (!q || text.includes(q)) && (disciplineFilter === 'Todas' || i['Disciplina'] === disciplineFilter);
    });
  }, [search, disciplineFilter]);

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Localização de leituras"
        title="Índices bibliográficos"
        description={`${indexes.length} unidades oficiais mapeadas por obra, capítulo, seção e página inicial de referência.`}
      />

      <div className="ds-filter-bar">
        <TheologySearchBar
          value={search}
          onChange={v => { setSearch(v); setVisibleCount(30); }}
          placeholder="Buscar livro, capítulo, unidade ou status…"
        />
        <select
          className="th-select"
          aria-label="Filtrar índices por disciplina"
          value={disciplineFilter}
          onChange={e => { setDisciplineFilter(e.target.value); setVisibleCount(30); }}
        >
          <option value="Todas">Todas as disciplinas</option>
          {disciplines.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)', marginLeft: 'auto' }}>
          {filtered.length} unidade(s)
        </span>
      </div>

      {filtered.length === 0 ? (
        <TheologyEmptyState
          title="Nenhuma unidade encontrada"
          description="Tente limpar os filtros para visualizar todas as 225 unidades indexadas."
          actionLabel="Limpar filtros"
          onAction={() => { setSearch(''); setDisciplineFilter('Todas'); }}
        />
      ) : (
        <div className="th-stack-sm">
          {filtered.slice(0, visibleCount).map(item => (
            <TheologyCard key={String(item.id)} compact>
              <div className="th-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="th-stack-xs" style={{ flex: 1, minWidth: 220 }}>
                  <div className="th-meta-line">
                    <span style={{ color: 'var(--ds-gold-text)', fontWeight: 600 }}>{String(item['Disciplina'] ?? '')}</span>
                    <span className="th-meta-sep" aria-hidden="true">·</span>
                    <span className="tabular-nums">Unidade {String(item['Unidade'] ?? '—')}</span>
                    {item['Página inicial*'] && (
                      <>
                        <span className="th-meta-sep" aria-hidden="true">·</span>
                        <span className="tabular-nums">p. {String(item['Página inicial*'])}</span>
                      </>
                    )}
                  </div>
                  <h3 className="t-title-md">
                    {String(item['Título ou conteúdo da unidade'] ?? item['Título / conteúdo da unidade'] ?? '')}
                  </h3>
                  <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{String(item['Livro / autor'] ?? '')}</p>
                  {item['Edição / observação'] && (
                    <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                      {String(item['Edição / observação'])}
                    </span>
                  )}
                </div>
                <div className="th-stack-xs" style={{ alignItems: 'flex-end' }}>
                  <TheologyBadge tone="success">{String(item['Status do índice'] ?? 'Verificado')}</TheologyBadge>
                  {item['Fonte pública'] && (
                    <a
                      href={String(item['Fonte pública'])}
                      target="_blank"
                      rel="noreferrer"
                      className="t-body-sm"
                      style={{ color: 'var(--ds-ocean)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      Fonte <ArrowUpRight size={12} />
                    </a>
                  )}
                </div>
              </div>
            </TheologyCard>
          ))}
          {visibleCount < filtered.length && (
            <TheologyOutlinedButton fullWidth onClick={() => setVisibleCount(c => Math.min(filtered.length, c + 30))}>
              Carregar mais unidades
            </TheologyOutlinedButton>
          )}
        </div>
      )}
    </div>
  );
}

export function DeliveriesPage({
  activePlan,
  planAssignments,
  records,
  update,
  onOpenNewAssignmentModal,
}: {
  activePlan: AcademicPlanRecord;
  planAssignments: UnifiedAssignmentItem[];
  records: Record<string, ProgressRecord>;
  update: (type: EntityType, id: string, payload: ProgressPayload) => Promise<void>;
  onOpenNewAssignmentModal?: () => void;
}) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'assignments' | 'models'>('assignments');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return planAssignments.filter(a =>
      !q || [a.discipline, a.title, a.description, a.weight].join(' ').toLowerCase().includes(q),
    );
  }, [planAssignments, search]);

  const doneCount = planAssignments.filter(a => records[`assignment:${a.id}`]?.payload.status === 'Sim').length;
  const pct = planAssignments.length > 0 ? Math.round((doneCount / planAssignments.length) * 100) : 0;

  return (
    <div className="th-stack-lg">
      <div className="ds-grid-split" style={{ alignItems: 'end' }}>
        <TheologySectionHeader
          eyebrow={`PRODUÇÃO ACADÊMICA · ${activePlan.title.toUpperCase()}`}
          title="Entregas, avaliações e modelos"
          description={
            activePlan.origin === 'official_2027'
              ? `${planAssignments.length} entregas com rubricas, notas pessoais (0–10) e modelos de trabalho.`
              : `${planAssignments.length} avaliação(ões) cadastrada(s) em ${activePlan.title}.`
          }
          action={
            onOpenNewAssignmentModal && (
              <TheologyButton size="sm" icon={<Plus size={15} />} onClick={onOpenNewAssignmentModal}>
                Nova avaliação
              </TheologyButton>
            )
          }
        />
        <TheologyProgressCard
          title="Entregas concluídas"
          valueLabel={`${doneCount}/${planAssignments.length}`}
          percent={pct}
          tone="success"
        />
      </div>

      <TheologyTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'assignments', label: 'Entregas e notas', count: planAssignments.length },
          { id: 'models', label: 'Modelos e rubricas', count: modelSections.length },
        ]}
      />

      {tab === 'assignments' ? (
        <>
          <div className="ds-filter-bar">
            <TheologySearchBar value={search} onChange={setSearch} placeholder="Buscar entrega, critério ou disciplina…" />
            <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)', marginLeft: 'auto' }}>
              {filtered.length} entrega(s)
            </span>
          </div>
          {filtered.length === 0 ? (
            <TheologyEmptyState
              title={planAssignments.length === 0 ? `Nenhuma avaliação cadastrada em ${activePlan.year}` : 'Nenhuma avaliação encontrada'}
              description={
                planAssignments.length === 0
                  ? 'Crie avaliações personalizadas vinculadas às disciplinas deste plano.'
                  : 'Limpe o campo de busca para visualizar todas as avaliações.'
              }
              actionLabel={planAssignments.length === 0 && onOpenNewAssignmentModal ? 'Nova avaliação' : 'Limpar busca'}
              onAction={() => {
                if (planAssignments.length === 0 && onOpenNewAssignmentModal) {
                  onOpenNewAssignmentModal();
                } else {
                  setSearch('');
                }
              }}
            />
          ) : (
            <div className="th-stack-sm">
              {filtered.map(a => {
                const r = records[`assignment:${a.id}`];
                return (
                  <TheologyAssignmentCard
                    key={a.id}
                    dateLabel={formatDate(a.date)}
                    discipline={a.discipline}
                    title={a.title}
                    criteria={a.description || 'Avaliação acadêmica'}
                    model={a.weight || '—'}
                    status={r?.payload.status ?? 'Não'}
                    grade={r?.payload.grade ?? null}
                    onStatusChange={status => void update('assignment', a.id, { status })}
                    onGradeChange={grade => {
                      if (grade === null || (grade >= 0 && grade <= 10)) {
                        void update('assignment', a.id, { grade });
                      }
                    }}
                  />
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="ds-grid-2">
          {modelSections.map((sec, idx) => (
            <TheologyCard key={idx}>
              <h3 className="t-title-lg" style={{ marginBottom: 12 }}>{sec.title}</h3>
              <div className="th-stack-sm">
                {sec.rows.map((row, j) => (
                  <div key={j} style={{ borderTop: j > 0 ? '1px solid var(--ds-border-subtle)' : 'none', paddingTop: j > 0 ? 10 : 0 }}>
                    <strong className="t-title-sm">{row.label}</strong>
                    {row.description && (
                      <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginTop: 4 }}>
                        {row.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </TheologyCard>
          ))}
        </div>
      )}
    </div>
  );
}

export function FlashcardsPage({
  flashcards,
  availableDisciplines = disciplines,
  onCreate,
  onReview,
  onDelete,
}: {
  flashcards: FlashcardRecord[];
  availableDisciplines?: string[];
  onCreate: (front: string, back: string, discipline: string) => Promise<void>;
  onReview: (card: FlashcardRecord, quality: Sm2Quality) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const discList = availableDisciplines.length > 0 ? availableDisciplines : ['Geral'];
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [discipline, setDiscipline] = useState(discList[0] ?? 'Geral');
  const [showAnswer, setShowAnswer] = useState(false);

  const today = todayISO();
  const dueCards = flashcards.filter(f => f.dueDate <= today);
  const activeCard = dueCards[0] ?? null;

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Repetição espaçada SM-2"
        title="Flashcards teológicos"
        description="Crie cartões a partir das aulas ou do caderno teológico e revise no intervalo ideal calculado pelo algoritmo SM-2."
      />

      <div className="ds-grid-split" style={{ alignItems: 'start' }}>
        {/* Review Deck */}
        <TheologyCard highlighted>
          <div className="th-between" style={{ marginBottom: 14 }}>
            <h3 className="t-headline-sm">Sessão de revisão</h3>
            <TheologyBadge tone={dueCards.length > 0 ? 'gold' : 'success'}>
              {dueCards.length} pendente(s) hoje
            </TheologyBadge>
          </div>

          {activeCard ? (
            <div className="th-stack-md">
              <span className="t-label-md" style={{ color: 'var(--ds-gold-text)' }}>{activeCard.discipline}</span>
              <div
                style={{
                  padding: '24px 20px',
                  borderRadius: 12,
                  background: 'var(--ds-canvas)',
                  border: '1px solid var(--ds-border)',
                  minHeight: 140,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 12,
                }}
              >
                <p className="t-title-lg font-serif" style={{ margin: 0 }}>{activeCard.front}</p>
                {showAnswer && (
                  <>
                    <TheologyDivider />
                    <p className="t-body-md" style={{ margin: 0, color: 'var(--ds-text-secondary)', whiteSpace: 'pre-wrap' }}>
                      {activeCard.back}
                    </p>
                  </>
                )}
              </div>

              {!showAnswer ? (
                <TheologyButton fullWidth onClick={() => setShowAnswer(true)}>Mostrar resposta</TheologyButton>
              ) : (
                <div className="th-stack-xs">
                  <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>Como foi sua recordação?</span>
                  <div className="ds-grid-4">
                    {(
                      [
                        [1, 'Rever', 'danger'],
                        [3, 'Difícil', 'outlined'],
                        [4, 'Bom', 'secondary'],
                        [5, 'Fácil', 'primary'],
                      ] as const
                    ).map(([q, label, variant]) => (
                      <TheologyButton
                        key={q}
                        size="sm"
                        variant={variant}
                        onClick={async () => {
                          await onReview(activeCard, q);
                          setShowAnswer(false);
                        }}
                      >
                        {label}
                      </TheologyButton>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <TheologyEmptyState
              title="Revisões de hoje em dia"
              description={
                flashcards.length === 0
                  ? 'Crie seu primeiro flashcard ao lado ou converta uma anotação do Caderno Teológico.'
                  : `Todos os ${flashcards.length} flashcards já foram revisados até hoje.`
              }
            />
          )}
        </TheologyCard>

        {/* Create New Card */}
        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 14 }}>Novo flashcard</h3>
          <div className="th-stack-sm">
            <div className="th-field">
              <label className="th-field-label" htmlFor="fc-disc">Disciplina</label>
              <select id="fc-disc" className="th-select" value={discipline} onChange={e => setDiscipline(e.target.value)}>
                {discList.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <TheologyTextField
              label="Frente (pergunta ou conceito)"
              value={front}
              onChange={setFront}
              placeholder="Ex.: O que caracteriza o método histórico-gramatical?"
              multiline
              rows={2}
            />
            <TheologyTextField
              label="Verso (resposta e referência)"
              value={back}
              onChange={setBack}
              placeholder="Resposta objetiva fundamentada na aula ou leitura…"
              multiline
              rows={3}
            />
            <TheologyButton
              icon={<Plus size={15} />}
              disabled={!front.trim() || !back.trim()}
              onClick={async () => {
                await onCreate(front.trim(), back.trim(), discipline);
                setFront('');
                setBack('');
              }}
            >
              Adicionar flashcard
            </TheologyButton>
          </div>
        </TheologyCard>
      </div>

      {flashcards.length > 0 && (
        <TheologyCard>
          <h3 className="t-title-lg" style={{ marginBottom: 12 }}>Baralho completo ({flashcards.length})</h3>
          <div className="th-stack-xs">
            {flashcards.map(c => (
              <div
                key={c.id}
                className="th-between"
                style={{ padding: '10px 0', borderBottom: '1px solid var(--ds-border-subtle)' }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong className="t-title-sm" style={{ display: 'block' }}>{c.front}</strong>
                  <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)' }}>
                    {c.discipline} · Próxima revisão: {formatDate(c.dueDate)} · Fator {c.easeFactor.toFixed(2)}
                  </span>
                </div>
                <TheologyIconButton label={`Excluir flashcard ${c.front}`} onClick={() => void onDelete(c.id)}>
                  <Trash2 size={15} />
                </TheologyIconButton>
              </div>
            ))}
          </div>
        </TheologyCard>
      )}
    </div>
  );
}

export function QuizzesPage({
  attempts,
  onSaveAttempt,
}: {
  attempts: QuizAttemptRecord[];
  onSaveAttempt: (discipline: string, total: number, correct: number) => Promise<void>;
}) {
  const [discipline, setDiscipline] = useState('Todas');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const questions = useMemo(
    () =>
      buildOfficialCurriculumQuiz(
        lessons.map(l => ({
          id: l.id,
          discipline: String(l['Matéria'] ?? ''),
          topic: String(l['Tópico'] ?? ''),
          scripture: String(l['Texto bíblico-base'] ?? ''),
          guidingQuestion: String(l['Pergunta-guia'] ?? ''),
        })),
        discipline,
        5,
      ),
    [discipline],
  );

  const correctCount = questions.filter(q => answers[q.id] === q.correctIndex).length;

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Verificação de domínio"
        title="Simulados curriculares"
        description="Questões geradas diretamente a partir das associações oficiais entre tópicos e textos bíblicos do Plano 2027."
      />

      <div className="th-row-wrap">
        <TheologyFilterChip
          label="Todas"
          selected={discipline === 'Todas'}
          onClick={() => { setDiscipline('Todas'); setAnswers({}); setSubmitted(false); }}
        />
        {disciplines.map(d => (
          <TheologyFilterChip
            key={d}
            label={d}
            selected={discipline === d}
            onClick={() => { setDiscipline(d); setAnswers({}); setSubmitted(false); }}
          />
        ))}
      </div>

      <div className="ds-grid-split" style={{ alignItems: 'start' }}>
        <div className="th-stack-md">
          {questions.map((q, idx) => (
            <TheologyCard key={q.id} compact>
              <span className="t-label-md" style={{ color: 'var(--ds-gold-text)' }}>
                Questão {idx + 1} de {questions.length} · {q.discipline}
              </span>
              <h3 className="t-title-md" style={{ margin: '6px 0 12px' }}>{q.prompt}</h3>
              <div className="th-stack-xs">
                {q.options.map((opt, optIdx) => {
                  const chosen = answers[q.id] === optIdx;
                  const isCorrect = submitted && optIdx === q.correctIndex;
                  const isWrong = submitted && chosen && optIdx !== q.correctIndex;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers(prev => ({ ...prev, [q.id]: optIdx }))}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: `1px solid ${isCorrect ? 'var(--ds-success)' : isWrong ? 'var(--ds-error)' : chosen ? 'var(--ds-primary)' : 'var(--ds-border)'}`,
                        background: isCorrect
                          ? 'var(--ds-success-subtle)'
                          : isWrong
                            ? 'var(--ds-error-subtle)'
                            : chosen
                              ? 'var(--ds-primary-subtle)'
                              : 'var(--ds-surface)',
                        fontSize: '0.875rem',
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <p className="t-body-sm" style={{ marginTop: 10, color: 'var(--ds-text-secondary)' }}>
                  {q.explanation}
                </p>
              )}
            </TheologyCard>
          ))}

          <div className="th-row">
            {!submitted ? (
              <TheologyButton
                disabled={Object.keys(answers).length < questions.length}
                icon={<CheckCircle2 size={15} />}
                onClick={async () => {
                  setSubmitted(true);
                  await onSaveAttempt(discipline, questions.length, correctCount);
                }}
              >
                Finalizar simulado ({Object.keys(answers).length}/{questions.length})
              </TheologyButton>
            ) : (
              <TheologyOutlinedButton
                icon={<RotateCcw size={15} />}
                onClick={() => { setAnswers({}); setSubmitted(false); }}
              >
                Refazer simulado
              </TheologyOutlinedButton>
            )}
            {submitted && (
              <TheologyBadge tone={correctCount >= 4 ? 'success' : 'warning'}>
                Resultado: {correctCount}/{questions.length} ({Math.round((correctCount / questions.length) * 100)}%)
              </TheologyBadge>
            )}
          </div>
        </div>

        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 12 }}>Histórico real de tentativas</h3>
          {attempts.length === 0 ? (
            <TheologyEmptyState
              title="Nenhuma tentativa registrada"
              description="Conclua seu primeiro simulado para acompanhar seu desempenho por disciplina."
            />
          ) : (
            <div className="th-stack-xs">
              {attempts.slice(0, 10).map(a => (
                <div key={a.id} className="th-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--ds-border-subtle)' }}>
                  <div>
                    <strong className="t-title-sm" style={{ display: 'block' }}>{a.discipline}</strong>
                    <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)' }}>
                      {formatDate(a.completedAt.slice(0, 10))} · {a.correctAnswers}/{a.totalQuestions} acertos
                    </span>
                  </div>
                  <TheologyBadge tone={a.scorePercent >= 70 ? 'success' : 'warning'}>{a.scorePercent}%</TheologyBadge>
                </div>
              ))}
            </div>
          )}
        </TheologyCard>
      </div>
    </div>
  );
}

export function PomodoroPage({
  sessions,
  availableDisciplines = disciplines,
  initialDiscipline,
  onLogSession,
}: {
  sessions: StudySessionRecord[];
  availableDisciplines?: string[];
  initialDiscipline?: string;
  onLogSession: (minutes: number, discipline: string, mode: StudySessionRecord['mode']) => Promise<void>;
}) {
  const discList = availableDisciplines.length > 0 ? availableDisciplines : ['Geral'];
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [discipline, setDiscipline] = useState(initialDiscipline || discList[0] || 'Geral');

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setRunning(false);
          void onLogSession(presetMinutes, discipline, 'pomodoro');
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMinutes, discipline, onLogSession]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Disciplina de foco"
        title="Sessões de estudo e Pomodoro"
        description="Cronometre blocos de leitura, exegese ou revisão de 90 minutos e alimente automaticamente seus indicadores reais."
      />

      <div className="ds-grid-split" style={{ alignItems: 'start' }}>
        <TheologyCard highlighted>
          <div className="th-stack-md" style={{ alignItems: 'center', textAlign: 'center', padding: '12px 0' }}>
            <div className="th-row-wrap" style={{ justifyContent: 'center' }}>
              {[25, 50, 90].map(m => (
                <TheologyFilterChip
                  key={m}
                  label={`${m} min`}
                  selected={presetMinutes === m}
                  onClick={() => { setRunning(false); setPresetMinutes(m); setSecondsLeft(m * 60); }}
                />
              ))}
            </div>

            <div className="font-mono" style={{ fontSize: 'clamp(3rem, 7vw, 4.5rem)', fontWeight: 600, letterSpacing: '-0.03em' }}>
              {mins}:{secs}
            </div>

            <div style={{ width: '100%', maxWidth: 320 }}>
              <select
                className="th-select"
                aria-label="Disciplina da sessão"
                value={discipline}
                onChange={e => setDiscipline(e.target.value)}
              >
                {discList.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div className="th-row-wrap" style={{ justifyContent: 'center', gap: 10 }}>
              <TheologyButton
                size="lg"
                icon={running ? <Pause size={16} /> : <Play size={16} />}
                onClick={() => setRunning(r => !r)}
              >
                {running ? 'Pausar' : 'Iniciar sessão'}
              </TheologyButton>
              <TheologyOutlinedButton
                size="lg"
                icon={<RotateCcw size={16} />}
                onClick={() => { setRunning(false); setSecondsLeft(presetMinutes * 60); }}
              >
                Reiniciar
              </TheologyOutlinedButton>
              <TheologyButton
                size="lg"
                variant="secondary"
                icon={<CheckCircle2 size={16} />}
                onClick={async () => {
                  const elapsedMins = Math.max(1, Math.round((presetMinutes * 60 - secondsLeft) / 60) || presetMinutes);
                  setRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                  await onLogSession(elapsedMins, discipline, 'pomodoro');
                }}
              >
                Registrar bloco
              </TheologyButton>
            </div>
          </div>
        </TheologyCard>

        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 12 }}>Sessões registradas ({sessions.length})</h3>
          {sessions.length === 0 ? (
            <TheologyEmptyState
              title="Nenhuma sessão registrada"
              description="Conclua ou registre um bloco Pomodoro para contabilizar seu tempo real de estudo."
            />
          ) : (
            <div className="th-stack-xs">
              {sessions.slice(0, 12).map(s => (
                <div key={s.id} className="th-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--ds-border-subtle)' }}>
                  <div>
                    <strong className="t-title-sm" style={{ display: 'block' }}>{s.discipline}</strong>
                    <span className="t-body-sm tabular-nums" style={{ color: 'var(--ds-text-muted)' }}>
                      {formatDate(s.date)} · {s.mode}
                    </span>
                  </div>
                  <TheologyBadge tone="success">{s.durationMinutes} min</TheologyBadge>
                </div>
              ))}
            </div>
          )}
        </TheologyCard>
      </div>
    </div>
  );
}

export { calculateSm2Review };
