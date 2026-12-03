import { useMemo } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  Clock,
  GraduationCap,
  LibraryBig,
  Play,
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
  TheologyButton,
  TheologyCard,
  TheologyChartTooltip,
  TheologyLessonCard,
  TheologyMetricCard,
  TheologySectionHeader,
  TheologySubjectCard,
} from '../design-system/components';
import { DisciplineIcon, SemanticIconBox } from '../design-system/icons';
import { getDisciplineVisual } from '../design-system/tokens';
import { assignments, books, disciplines, formatDate, lessons } from '../lib/plan';
import type { ProgressRecord, StudySessionRecord } from '../lib/db';
import { buildDisciplineBreakdown, matchesDiscipline } from '../lib/studyEngines';

export function DisciplinesPage({
  selectedDiscipline,
  onSelectDiscipline,
  records,
  studySessions,
  onOpenLessonReader,
  onNavigateLibrary,
  onNavigateDeliveries,
}: {
  selectedDiscipline: string | null;
  onSelectDiscipline: (discipline: string | null) => void;
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  onOpenLessonReader: (lessonId: string) => void;
  onNavigateLibrary: () => void;
  onNavigateDeliveries: () => void;
}) {
  const minimalLessons = useMemo(
    () =>
      lessons.map(l => ({
        id: l.id,
        date: l.date,
        discipline: String(l['Matéria'] ?? ''),
        type: String(l['Tipo'] ?? 'Aula'),
        topic: String(l['Tópico'] ?? ''),
      })),
    [],
  );

  const minimalBooks = useMemo(
    () => books.map(b => ({ id: b.id, discipline: String(b['Matéria'] ?? ''), title: String(b['Livro'] ?? '') })),
    [],
  );

  const minimalAssignments = useMemo(
    () =>
      assignments.map(a => ({
        id: a.id,
        date: a.date,
        discipline: String(a['Matéria'] ?? ''),
        title: String(a['Entrega ou avaliação'] ?? ''),
      })),
    [],
  );

  const breakdown = useMemo(
    () =>
      buildDisciplineBreakdown({
        disciplines,
        lessons: minimalLessons,
        books: minimalBooks,
        assignments: minimalAssignments,
        records,
        studySessions,
      }),
    [minimalLessons, minimalBooks, minimalAssignments, records, studySessions],
  );

  const activeItem = selectedDiscipline
    ? breakdown.find(b => b.discipline === selectedDiscipline) ?? null
    : null;

  if (activeItem) {
    const visual = getDisciplineVisual(activeItem.discipline);
    const dLessons = lessons.filter(l => matchesDiscipline(String(l['Matéria'] ?? ''), activeItem.discipline));
    const dBooks = books.filter(b => matchesDiscipline(String(b['Matéria'] ?? ''), activeItem.discipline));
    const dAssignments = assignments.filter(a => matchesDiscipline(String(a['Matéria'] ?? ''), activeItem.discipline));

    return (
      <div className="th-stack-lg" data-testid="discipline-detail-v4">
        <div className="th-between" style={{ flexWrap: 'wrap' }}>
          <div className="th-row" style={{ gap: 14 }}>
            <TheologyButton
              size="sm"
              variant="outlined"
              icon={<ArrowLeft size={14} />}
              onClick={() => onSelectDiscipline(null)}
            >
              Todas as disciplinas
            </TheologyButton>
            <SemanticIconBox tone={visual.tone} size="lg">
              <DisciplineIcon discipline={activeItem.discipline} size={22} />
            </SemanticIconBox>
            <div>
              <span className="th-eyebrow">DISCIPLINA OFICIAL DO PLANO 2027</span>
              <h1 className="t-headline-md">{activeItem.discipline}</h1>
            </div>
          </div>
          {activeItem.nextLesson && (
            <TheologyButton
              size="sm"
              icon={<Play size={14} />}
              onClick={() => onOpenLessonReader(activeItem.nextLesson!.id)}
            >
              Próxima aula ({formatDate(activeItem.nextLesson.date)})
            </TheologyButton>
          )}
        </div>

        {/* Discipline KPI Row */}
        <div className="ds-grid-4">
          <TheologyMetricCard
            label="Encontros concluídos"
            value={`${activeItem.completedLessons}/${activeItem.totalLessons}`}
            sublabel={`${activeItem.pendingLessons} pendente(s) · ${activeItem.percent}%`}
            icon={<GraduationCap size={18} />}
            tone={visual.tone}
            percent={activeItem.percent}
          />
          <TheologyMetricCard
            label="Leituras prescritas"
            value={`${activeItem.completedReadings}/${activeItem.totalLessons}`}
            sublabel="Leituras concluídas da matéria"
            icon={<BookOpen size={18} />}
            tone="purple"
            percent={activeItem.totalLessons > 0 ? Math.round((activeItem.completedReadings / activeItem.totalLessons) * 100) : 0}
          />
          <TheologyMetricCard
            label="Horas focadas"
            value={`${(activeItem.studyMinutes / 60).toFixed(1)}h`}
            sublabel={`${activeItem.studyMinutes} minutos registrados`}
            icon={<Clock size={18} />}
            tone="amber"
          />
          <TheologyMetricCard
            label="Obras & Entregas"
            value={`${activeItem.completedBooks}/${activeItem.totalBooks}`}
            sublabel={`${activeItem.completedAssignments}/${activeItem.totalAssignments} entregas realizadas`}
            icon={<LibraryBig size={18} />}
            tone="green"
          />
        </div>

        {/* Monthly Evolution Chart for this Discipline */}
        <section className="th-chart-card">
          <div className="th-chart-header">
            <div>
              <h3 className="t-title-md">Cronograma Mensal — {activeItem.discipline}</h3>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                Encontros planejados versus concluídos ao longo de 2027
              </p>
            </div>
            <TheologyBadge tone="primary">{activeItem.totalLessons} encontros no ano</TheologyBadge>
          </div>
          <div style={{ width: '100%', height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeItem.monthlyEvolution} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ds-border-subtle)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--ds-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<TheologyChartTooltip />} />
                <Bar dataKey="planned" name="Planejado" fill="var(--ds-surface-hover)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="completed" name="Concluído" fill={visual.color} radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Split: Upcoming Lessons + Books & Assignments */}
        <div className="ds-grid-split" style={{ alignItems: 'start' }}>
          <div className="th-stack-sm">
            <TheologySectionHeader
              eyebrow="AULAS DA DISCIPLINA"
              title={`Encontros programados (${dLessons.length})`}
            />
            {dLessons.slice(0, 8).map(l => (
              <TheologyLessonCard
                key={l.id}
                dateLabel={formatDate(l.date)}
                discipline={String(l['Matéria'] ?? '')}
                typeLabel={String(l['Tipo'] ?? 'Aula')}
                schedule={String(l['Horário'] ?? '')}
                topic={String(l['Tópico'] ?? '')}
                scripture={String(l['Texto bíblico-base'] ?? '')}
                status={records[`lesson:${l.id}`]?.payload.status ?? 'Não'}
                onOpen={() => onOpenLessonReader(l.id)}
              />
            ))}
          </div>

          <div className="th-stack-md">
            <TheologyCard>
              <div className="th-between" style={{ marginBottom: 12 }}>
                <h3 className="t-title-md">Obras vinculadas ({dBooks.length})</h3>
                <TheologyButton size="sm" variant="ghost" onClick={onNavigateLibrary}>
                  Estante completa
                </TheologyButton>
              </div>
              <div className="th-stack-xs">
                {dBooks.slice(0, 6).map(b => {
                  const pct = Number(records[`book:${b.id}`]?.payload.progressPercent ?? 0);
                  return (
                    <div
                      key={b.id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--ds-canvas)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <strong className="t-title-sm" style={{ display: 'block' }}>{String(b['Livro'] ?? '')}</strong>
                        <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{String(b['Autor(es)'] ?? '')}</span>
                      </div>
                      <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-library)', flexShrink: 0 }}>
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </TheologyCard>

            <TheologyCard>
              <div className="th-between" style={{ marginBottom: 12 }}>
                <h3 className="t-title-md">Avaliações da disciplina ({dAssignments.length})</h3>
                <TheologyButton size="sm" variant="ghost" onClick={onNavigateDeliveries}>
                  Gerenciar entregas
                </TheologyButton>
              </div>
              {dAssignments.length === 0 ? (
                <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                  Nenhuma entrega específica registrada para esta matéria.
                </p>
              ) : (
                <div className="th-stack-xs">
                  {dAssignments.map(a => {
                    const done = records[`assignment:${a.id}`]?.payload.status === 'Sim';
                    return (
                      <div
                        key={a.id}
                        className="th-between"
                        style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--ds-canvas)' }}
                      >
                        <div>
                          <span className="t-label-sm tabular-nums" style={{ color: 'var(--ds-assessment)' }}>
                            {formatDate(a.date)}
                          </span>
                          <strong className="t-title-sm" style={{ display: 'block' }}>
                            {String(a['Entrega ou avaliação'] ?? '')}
                          </strong>
                        </div>
                        <TheologyBadge tone={done ? 'success' : 'neutral'} icon={<ClipboardCheck size={12} />}>
                          {done ? 'Entregue' : 'Pendente'}
                        </TheologyBadge>
                      </div>
                    );
                  })}
                </div>
              )}
            </TheologyCard>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="th-stack-lg" data-testid="disciplines-grid-v4">
      <TheologySectionHeader
        eyebrow="ESTRUTURA CURRICULAR OFICIAL"
        title="Disciplinas do Plano Teológico 2027"
        description={`Explore individualmente cada uma das ${breakdown.length} disciplinas oficiais com progresso, leituras, obras vinculadas, entregas e evolução mensal.`}
      />

      <div className="ds-grid-2">
        {breakdown.map(item => (
          <TheologySubjectCard
            key={item.discipline}
            item={item}
            onSelect={() => onSelectDiscipline(item.discipline)}
          />
        ))}
      </div>
    </div>
  );
}
