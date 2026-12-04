import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Copy, Plus } from 'lucide-react';
import {
  TheologyAcademicPlanCard,
  TheologyButton,
  TheologyCard,
  TheologyConfirmationDialog,
  TheologyDialog,
  TheologyOutlinedButton,
  TheologySectionHeader,
  TheologyTabs,
} from '../design-system/components';
import type {
  AcademicPlanRecord,
  CustomLessonRecord,
  ProgressRecord,
  SubjectBookCrossRef,
  SubjectRecord,
} from '../lib/db';
import { OFFICIAL_PLAN_2027_ID } from '../lib/db';
import type { DateRedistributionStrategy } from '../lib/planEngine';
import { books as officialBooks, disciplines as officialDisciplines, lessons as officialLessons } from '../lib/plan';

export interface CreateOrDuplicatePlanInput {
  mode: 'empty' | 'template_official' | 'duplicated';
  sourcePlanId?: string;
  year: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  weeklyHoursGoal: number;
  weeklyLessonsGoal: number;
  copySubjects: boolean;
  copyBibliography: boolean;
  copyLessons: boolean;
  copyAssignments: boolean;
  copyDevotionals: boolean;
  copyGoals: boolean;
  dateStrategy: DateRedistributionStrategy;
}

export function PlansPage({
  plans,
  activePlanId,
  subjects,
  customLessons,
  subjectBooks,
  allUserRecords,
  onActivatePlan,
  onCreatePlan,
  onUpdatePlan,
  onToggleArchivePlan,
  onDeletePlan,
}: {
  plans: AcademicPlanRecord[];
  activePlanId: string;
  subjects: SubjectRecord[];
  customLessons: CustomLessonRecord[];
  subjectBooks: SubjectBookCrossRef[];
  allUserRecords: ProgressRecord[];
  onActivatePlan: (planId: string) => Promise<void>;
  onCreatePlan: (input: CreateOrDuplicatePlanInput) => Promise<void>;
  onUpdatePlan: (planId: string, patch: Partial<AcademicPlanRecord>) => Promise<void>;
  onToggleArchivePlan: (planId: string) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
}) {
  const [filterTab, setFilterTab] = useState<'active' | 'archived' | 'all'>('active');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<AcademicPlanRecord | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<AcademicPlanRecord | null>(null);

  // Create / Duplicate form state
  const [mode, setMode] = useState<'empty' | 'template_official' | 'duplicated'>('empty');
  const [sourcePlanId, setSourcePlanId] = useState<string>(OFFICIAL_PLAN_2027_ID);
  const [year, setYear] = useState<string>('2028');
  const [title, setTitle] = useState('Plano Teológico 2028');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('2028-01-01');
  const [endDate, setEndDate] = useState('2028-12-31');
  const [weeklyHoursGoal, setWeeklyHoursGoal] = useState('6');
  const [weeklyLessonsGoal, setWeeklyLessonsGoal] = useState('4');
  const [copySubjects, setCopySubjects] = useState(true);
  const [copyBibliography, setCopyBibliography] = useState(true);
  const [copyLessons, setCopyLessons] = useState(false);
  const [copyAssignments, setCopyAssignments] = useState(false);
  const [copyDevotionals, setCopyDevotionals] = useState(false);
  const [copyGoals, setCopyGoals] = useState(true);
  const [dateStrategy, setDateStrategy] = useState<DateRedistributionStrategy>('preserve_weekdays');
  const [formError, setFormError] = useState('');

  const visiblePlans = useMemo(() => {
    const clean = plans.filter(p => !p.deletedAt);
    if (filterTab === 'active') return clean.filter(p => p.status !== 'archived');
    if (filterTab === 'archived') return clean.filter(p => p.status === 'archived');
    return clean;
  }, [plans, filterTab]);

  const computePlanStats = (plan: AcademicPlanRecord) => {
    const pSubjects = subjects.filter(s => !s.deletedAt && s.academicPlanId === plan.id && s.status !== 'archived');
    const pCustomLessons = customLessons.filter(l => !l.deletedAt && !l.archived && l.academicPlanId === plan.id);
    const totalLessons =
      plan.origin === 'official_2027' ? officialLessons.length + pCustomLessons.length : pCustomLessons.length;
    const completedLessons = allUserRecords.filter(
      r =>
        !r.deletedAt &&
        r.entityType === 'lesson' &&
        (r.academicPlanId || OFFICIAL_PLAN_2027_ID) === plan.id &&
        r.payload.status === 'Sim',
    ).length;
    const pLinks = subjectBooks.filter(sb => !sb.deletedAt && sb.academicPlanId === plan.id);
    const booksLinked =
      plan.origin === 'official_2027'
        ? new Set([...officialBooks.map(b => b.id), ...pLinks.map(l => l.bookId)]).size
        : new Set(pLinks.map(l => l.bookId)).size;

    return {
      subjectsCount:
        plan.origin === 'official_2027' && pSubjects.length === 0 ? officialDisciplines.length : pSubjects.length,
      lessonsCount: totalLessons,
      completedLessons,
      booksLinked,
    };
  };

  const openCreateModal = (presetMode: 'empty' | 'template_official' | 'duplicated' = 'empty', dupSourceId?: string) => {
    const existingYears = plans.filter(p => !p.deletedAt).map(p => p.year);
    const nextYear = existingYears.includes(2028) ? Math.max(...existingYears) + 1 : 2028;
    setMode(presetMode);
    setSourcePlanId(dupSourceId ?? OFFICIAL_PLAN_2027_ID);
    setYear(String(nextYear));
    setTitle(`Plano Teológico ${nextYear}`);
    setDescription(
      presetMode === 'empty'
        ? `Planejamento personalizado de estudos teológicos para ${nextYear}.`
        : `Estrutura acadêmica baseada em modelo anterior adaptada para ${nextYear}.`,
    );
    setStartDate(`${nextYear}-01-01`);
    setEndDate(`${nextYear}-12-31`);
    setWeeklyHoursGoal('6');
    setWeeklyLessonsGoal('4');
    setCopySubjects(true);
    setCopyBibliography(true);
    setCopyLessons(presetMode === 'template_official');
    setCopyAssignments(false);
    setCopyDevotionals(false);
    setCopyGoals(true);
    setDateStrategy('preserve_weekdays');
    setFormError('');
    setEditingPlan(null);
    setCreateOpen(true);
  };

  const openEditModal = (plan: AcademicPlanRecord) => {
    setEditingPlan(plan);
    setYear(String(plan.year));
    setTitle(plan.title);
    setDescription(plan.description);
    setStartDate(plan.startDate);
    setEndDate(plan.endDate);
    setWeeklyHoursGoal(String(plan.weeklyHoursGoal));
    setWeeklyLessonsGoal(String(plan.weeklyLessonsGoal));
    setFormError('');
    setCreateOpen(true);
  };

  const handleYearChange = (val: string) => {
    setYear(val);
    const parsed = Number(val);
    if (!editingPlan && Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2150) {
      if (/^Plano Teológico \d{4}$/.test(title)) {
        setTitle(`Plano Teológico ${parsed}`);
      }
      setStartDate(`${parsed}-01-01`);
      setEndDate(`${parsed}-12-31`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const yr = Number(year);
    if (!Number.isInteger(yr) || yr < 2000 || yr > 2150) {
      setFormError('Informe um ano acadêmico válido (ex.: 2026, 2027, 2028).');
      return;
    }
    if (!title.trim()) {
      setFormError('Informe o nome do plano acadêmico.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setFormError('A data final deve ser igual ou posterior à data inicial.');
      return;
    }

    if (editingPlan) {
      await onUpdatePlan(editingPlan.id, {
        year: yr,
        title: title.trim(),
        description: description.trim(),
        startDate,
        endDate,
        weeklyHoursGoal: Math.max(0, Number(weeklyHoursGoal) || 0),
        weeklyLessonsGoal: Math.max(0, Number(weeklyLessonsGoal) || 0),
      });
    } else {
      await onCreatePlan({
        mode,
        sourcePlanId: mode === 'template_official' ? OFFICIAL_PLAN_2027_ID : sourcePlanId,
        year: yr,
        title: title.trim(),
        description: description.trim(),
        startDate,
        endDate,
        weeklyHoursGoal: Math.max(0, Number(weeklyHoursGoal) || 0),
        weeklyLessonsGoal: Math.max(0, Number(weeklyLessonsGoal) || 0),
        copySubjects,
        copyBibliography,
        copyLessons,
        copyAssignments,
        copyDevotionals,
        copyGoals,
        dateStrategy,
      });
    }
    setCreateOpen(false);
  };

  return (
    <div className="th-stack-lg" data-testid="plans-page">
      <TheologySectionHeader
        eyebrow="PLANEJAMENTO MULTI-ANUAL · RF03"
        title="Meus planos acadêmicos"
        description="Crie e alterne entre planos anuais independentes (2026, 2027, 2028 ou futuros). O currículo oficial de 2027 permanece sempre preservado."
        action={
          <div className="th-row-wrap" style={{ gap: 8 }}>
            <TheologyOutlinedButton
              size="sm"
              icon={<Copy size={14} />}
              onClick={() => openCreateModal('template_official', OFFICIAL_PLAN_2027_ID)}
            >
              Usar modelo 2027
            </TheologyOutlinedButton>
            <TheologyButton
              size="sm"
              icon={<Plus size={15} />}
              onClick={() => openCreateModal('empty')}
              data-testid="new-plan-btn"
            >
              Novo plano
            </TheologyButton>
          </div>
        }
      />

      <TheologyTabs
        active={filterTab}
        onChange={setFilterTab}
        tabs={[
          { id: 'active', label: 'Ativos', count: plans.filter(p => !p.deletedAt && p.status !== 'archived').length },
          { id: 'archived', label: 'Arquivados', count: plans.filter(p => !p.deletedAt && p.status === 'archived').length },
          { id: 'all', label: 'Todos', count: plans.filter(p => !p.deletedAt).length },
        ]}
      />

      <div className="ds-grid-2">
        {visiblePlans.map(plan => (
          <TheologyAcademicPlanCard
            key={plan.id}
            plan={plan}
            isActive={plan.id === activePlanId}
            stats={computePlanStats(plan)}
            onActivate={() => void onActivatePlan(plan.id)}
            onEdit={() => openEditModal(plan)}
            onDuplicate={() => openCreateModal('duplicated', plan.id)}
            onToggleArchive={() => void onToggleArchivePlan(plan.id)}
            onDelete={plan.origin !== 'official_2027' ? () => setDeletingPlan(plan) : undefined}
          />
        ))}
      </div>

      {/* Create / Edit Plan Dialog */}
      <TheologyDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editingPlan ? `Editar plano: ${editingPlan.title}` : 'Novo plano acadêmico'}
        width={640}
      >
        <form className="th-stack-md" onSubmit={e => void handleSubmit(e)} data-testid="plan-form">
          {!editingPlan && (
            <div className="th-stack-xs">
              <span className="t-label-md">Origem do plano</span>
              <div className="ds-grid-3" style={{ gap: 8 }}>
                {(
                  [
                    { id: 'empty', title: 'Plano vazio', sub: 'Comece do zero com suas próprias disciplinas' },
                    { id: 'template_official', title: 'Modelo oficial 2027', sub: 'Reaproveite a estrutura oficial sem progresso' },
                    { id: 'duplicated', title: 'Duplicar plano', sub: 'Copie a estrutura de outro plano existente' },
                  ] as const
                ).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: `1.5px solid ${mode === opt.id ? 'var(--ds-academic)' : 'var(--ds-border)'}`,
                      background: mode === opt.id ? 'var(--ds-academic-subtle)' : 'var(--ds-canvas)',
                      cursor: 'pointer',
                    }}
                  >
                    <strong className="t-label-lg" style={{ display: 'block' }}>{opt.title}</strong>
                    <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!editingPlan && mode === 'duplicated' && (
            <div className="th-stack-xs">
              <label htmlFor="plan-source" className="t-label-md">Plano de origem</label>
              <select
                id="plan-source"
                className="th-select"
                value={sourcePlanId}
                onChange={e => setSourcePlanId(e.target.value)}
              >
                {plans.filter(p => !p.deletedAt).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.year} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="ds-grid-2">
            <div className="th-stack-xs">
              <label htmlFor="plan-year" className="t-label-md">Ano acadêmico *</label>
              <input
                id="plan-year"
                type="number"
                min={2000}
                max={2150}
                required
                className="th-input"
                value={year}
                onChange={e => handleYearChange(e.target.value)}
              />
            </div>
            <div className="th-stack-xs">
              <label htmlFor="plan-title" className="t-label-md">Nome do plano *</label>
              <input
                id="plan-title"
                required
                className="th-input"
                placeholder="Ex.: Plano Teológico 2028"
                value={title}
                onChange={e => setTitle(e.target.value)}
              />
            </div>
          </div>

          <div className="th-stack-xs">
            <label htmlFor="plan-desc" className="t-label-md">Descrição</label>
            <textarea
              id="plan-desc"
              className="th-textarea"
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div className="ds-grid-2">
            <div className="th-stack-xs">
              <label htmlFor="plan-start" className="t-label-md">Data inicial</label>
              <input id="plan-start" type="date" className="th-input" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="th-stack-xs">
              <label htmlFor="plan-end" className="t-label-md">Data final</label>
              <input id="plan-end" type="date" className="th-input" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
          </div>

          <div className="ds-grid-2">
            <div className="th-stack-xs">
              <label htmlFor="plan-hrs" className="t-label-md">Meta semanal de estudo (horas)</label>
              <input id="plan-hrs" type="number" step="0.5" min={0} className="th-input" value={weeklyHoursGoal} onChange={e => setWeeklyHoursGoal(e.target.value)} />
            </div>
            <div className="th-stack-xs">
              <label htmlFor="plan-lgoal" className="t-label-md">Meta semanal de aulas</label>
              <input id="plan-lgoal" type="number" min={0} className="th-input" value={weeklyLessonsGoal} onChange={e => setWeeklyLessonsGoal(e.target.value)} />
            </div>
          </div>

          {!editingPlan && mode !== 'empty' && (
            <TheologyCard compact>
              <div className="th-stack-sm">
                <span className="th-eyebrow">ELEMENTOS A COPIAR (PROGRESSO E NOTAS NUNCA SÃO COPIADOS)</span>
                <div className="ds-grid-2" style={{ gap: 8 }}>
                  <label className="th-row" style={{ gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={copySubjects} onChange={e => setCopySubjects(e.target.checked)} />
                    <span>Disciplinas</span>
                  </label>
                  <label className="th-row" style={{ gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={copyBibliography} onChange={e => setCopyBibliography(e.target.checked)} />
                    <span>Associações bibliográficas</span>
                  </label>
                  <label className="th-row" style={{ gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={copyLessons} onChange={e => setCopyLessons(e.target.checked)} />
                    <span>Planejamento de aulas</span>
                  </label>
                  <label className="th-row" style={{ gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={copyAssignments} onChange={e => setCopyAssignments(e.target.checked)} />
                    <span>Avaliações e entregas</span>
                  </label>
                  <label className="th-row" style={{ gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={copyDevotionals} onChange={e => setCopyDevotionals(e.target.checked)} />
                    <span>Roteiro devocional anual</span>
                  </label>
                  <label className="th-row" style={{ gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={copyGoals} onChange={e => setCopyGoals(e.target.checked)} />
                    <span>Metas semanais</span>
                  </label>
                </div>

                {(copyLessons || copyAssignments) && (
                  <div className="th-stack-xs" style={{ marginTop: 6 }}>
                    <label htmlFor="date-strategy" className="t-label-md">
                      Confirmação de redistribuição de datas para {year}
                    </label>
                    <select
                      id="date-strategy"
                      className="th-select"
                      value={dateStrategy}
                      onChange={e => setDateStrategy(e.target.value as DateRedistributionStrategy)}
                    >
                      <option value="preserve_weekdays">Preservar dias da semana no novo ano (recomendado)</option>
                      <option value="keep_month_day">Manter o mesmo dia e mês em {year}</option>
                      <option value="clear_dates">Limpar datas para agendar manualmente depois</option>
                    </select>
                  </div>
                )}
              </div>
            </TheologyCard>
          )}

          {formError && (
            <p role="alert" className="t-body-sm" style={{ color: 'var(--ds-error)' }}>
              {formError}
            </p>
          )}

          <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
            <TheologyOutlinedButton type="button" onClick={() => setCreateOpen(false)}>
              Cancelar
            </TheologyOutlinedButton>
            <TheologyButton type="submit" icon={<Check size={15} />}>
              {editingPlan ? 'Salvar plano' : 'Criar e ativar plano'}
            </TheologyButton>
          </div>
        </form>
      </TheologyDialog>

      <TheologyConfirmationDialog
        open={Boolean(deletingPlan)}
        onClose={() => setDeletingPlan(null)}
        title={`Excluir plano "${deletingPlan?.title ?? ''}"?`}
        message="A exclusão removerá este plano personalizado e suas aulas/disciplinas exclusivas. O currículo oficial de 2027 e as obras da sua biblioteca não serão apagados."
        archiveLabel="Arquivar em vez de excluir"
        onArchiveInstead={() => {
          if (deletingPlan) void onToggleArchivePlan(deletingPlan.id);
          setDeletingPlan(null);
        }}
        onConfirm={() => {
          if (deletingPlan) void onDeletePlan(deletingPlan.id);
          setDeletingPlan(null);
        }}
      />
    </div>
  );
}

export { CalendarDays };
