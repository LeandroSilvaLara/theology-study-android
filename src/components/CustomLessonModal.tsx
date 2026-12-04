import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import {
  TheologyButton,
  TheologyDialog,
  TheologyOutlinedButton,
} from '../design-system/components';
import type { CustomAssignmentRecord, CustomLessonRecord, SubjectRecord } from '../lib/db';
import type { UnifiedBookItem } from '../lib/planEngine';

export interface CustomLessonFormValues {
  subjectId: string;
  title: string;
  date: string;
  timeSlot: string;
  durationMinutes: number;
  lessonType: 'Aula' | 'Revisão' | 'Seminário' | 'Prática';
  description: string;
  objectives: string;
  scriptureRef: string;
  linkedBookIds: string[];
  prescribedReading: string;
  activities: string;
  exercises: string;
  guidingQuestion: string;
}

export function CustomLessonModal({
  open,
  onClose,
  initial,
  subjects,
  defaultSubjectId,
  defaultYear,
  availableBooks,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CustomLessonRecord | null;
  subjects: SubjectRecord[];
  defaultSubjectId?: string;
  defaultYear: number;
  availableBooks: UnifiedBookItem[];
  onSubmit: (values: CustomLessonFormValues) => void;
}) {
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(`${defaultYear}-02-01`);
  const [timeSlot, setTimeSlot] = useState('19:30–21:00');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [lessonType, setLessonType] = useState<'Aula' | 'Revisão' | 'Seminário' | 'Prática'>('Aula');
  const [description, setDescription] = useState('');
  const [objectives, setObjectives] = useState('');
  const [scriptureRef, setScriptureRef] = useState('');
  const [linkedBookIds, setLinkedBookIds] = useState<string[]>([]);
  const [prescribedReading, setPrescribedReading] = useState('');
  const [activities, setActivities] = useState('');
  const [exercises, setExercises] = useState('');
  const [guidingQuestion, setGuidingQuestion] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSubjectId(initial?.subjectId ?? defaultSubjectId ?? subjects[0]?.id ?? '');
    setTitle(initial?.title ?? '');
    setDate(initial?.date ?? `${defaultYear}-02-01`);
    setTimeSlot(initial?.timeSlot ?? '19:30–21:00');
    setDurationMinutes(String(initial?.durationMinutes ?? 90));
    setLessonType(initial?.lessonType ?? 'Aula');
    setDescription(initial?.description ?? '');
    setObjectives(initial?.objectives ?? '');
    setScriptureRef(initial?.scriptureRef ?? '');
    setLinkedBookIds(initial?.linkedBookIds ?? []);
    setPrescribedReading(initial?.prescribedReading ?? '');
    setActivities(initial?.activities ?? '');
    setExercises(initial?.exercises ?? '');
    setGuidingQuestion(initial?.guidingQuestion ?? '');
    setError('');
  }, [open, initial, defaultSubjectId, defaultYear, subjects]);

  const toggleBook = (id: string) => {
    setLinkedBookIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe o título da aula.');
      return;
    }
    if (!subjectId) {
      setError('Selecione uma disciplina para esta aula.');
      return;
    }
    if (!date) {
      setError('Informe a data prevista da aula.');
      return;
    }
    onSubmit({
      subjectId,
      title: title.trim(),
      date,
      timeSlot: timeSlot.trim() || '19:30–21:00',
      durationMinutes: Math.max(10, Math.min(600, Number(durationMinutes) || 90)),
      lessonType,
      description: description.trim(),
      objectives: objectives.trim(),
      scriptureRef: scriptureRef.trim(),
      linkedBookIds,
      prescribedReading: prescribedReading.trim(),
      activities: activities.trim(),
      exercises: exercises.trim(),
      guidingQuestion: guidingQuestion.trim(),
    });
  };

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title={initial ? 'Editar aula personalizada' : 'Nova aula no planejamento'}
      width={660}
    >
      <form className="th-stack-md" onSubmit={handleSubmit} data-testid="custom-lesson-form">
        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="cl-title" className="t-label-md">Título da aula *</label>
            <input
              id="cl-title"
              className="th-input"
              required
              placeholder="Ex.: Fundamentos Bíblicos da Psicologia Pastoral"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-subject" className="t-label-md">Disciplina *</label>
            <select id="cl-subject" className="th-select" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
              {subjects.filter(s => !s.deletedAt && s.status !== 'archived').map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ds-grid-4">
          <div className="th-stack-xs">
            <label htmlFor="cl-date" className="t-label-md">Data *</label>
            <input id="cl-date" type="date" required className="th-input" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-time" className="t-label-md">Horário</label>
            <input id="cl-time" className="th-input" value={timeSlot} onChange={e => setTimeSlot(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-dur" className="t-label-md">Duração (min)</label>
            <input id="cl-dur" type="number" min={10} max={600} className="th-input" value={durationMinutes} onChange={e => setDurationMinutes(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-type" className="t-label-md">Tipo</label>
            <select id="cl-type" className="th-select" value={lessonType} onChange={e => setLessonType(e.target.value as CustomLessonFormValues['lessonType'])}>
              <option value="Aula">Aula</option>
              <option value="Revisão">Revisão</option>
              <option value="Seminário">Seminário</option>
              <option value="Prática">Prática</option>
            </select>
          </div>
        </div>

        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="cl-scripture" className="t-label-md">Referências bíblicas</label>
            <input id="cl-scripture" className="th-input" placeholder="Ex.: Sl 42; 2Co 1.3-7" value={scriptureRef} onChange={e => setScriptureRef(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-reading" className="t-label-md">Capítulos / páginas prescritas</label>
            <input id="cl-reading" className="th-input" placeholder="Ex.: Caps. 1–2 (p. 15–64)" value={prescribedReading} onChange={e => setPrescribedReading(e.target.value)} />
          </div>
        </div>

        {availableBooks.length > 0 && (
          <div className="th-stack-xs">
            <span className="t-label-md">Livros associados a esta aula</span>
            <div className="th-row-wrap" style={{ gap: 6, maxHeight: 110, overflowY: 'auto' }}>
              {availableBooks.slice(0, 20).map(b => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => toggleBook(b.id)}
                  className={`th-chip ${linkedBookIds.includes(b.id) ? 'selected' : ''}`}
                >
                  {b.title}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="cl-desc" className="t-label-md">Descrição</label>
            <textarea id="cl-desc" className="th-textarea" rows={2} value={description} onChange={e => setDescription(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-obj" className="t-label-md">Objetivos</label>
            <textarea id="cl-obj" className="th-textarea" rows={2} value={objectives} onChange={e => setObjectives(e.target.value)} />
          </div>
        </div>

        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label htmlFor="cl-act" className="t-label-md">Atividades e exercícios</label>
            <textarea id="cl-act" className="th-textarea" rows={2} value={exercises} onChange={e => setExercises(e.target.value)} />
          </div>
          <div className="th-stack-xs">
            <label htmlFor="cl-q" className="t-label-md">Pergunta-guia</label>
            <textarea id="cl-q" className="th-textarea" rows={2} value={guidingQuestion} onChange={e => setGuidingQuestion(e.target.value)} />
          </div>
        </div>

        {error && (
          <p role="alert" className="t-body-sm" style={{ color: 'var(--ds-error)' }}>
            {error}
          </p>
        )}

        <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>
            Cancelar
          </TheologyOutlinedButton>
          <TheologyButton type="submit" icon={<Check size={15} />}>
            {initial ? 'Salvar aula' : 'Cadastrar aula'}
          </TheologyButton>
        </div>
      </form>
    </TheologyDialog>
  );
}

export interface CustomAssignmentFormValues {
  subjectId: string;
  title: string;
  date: string;
  weight: string;
  description: string;
}

export function CustomAssignmentModal({
  open,
  onClose,
  initial,
  subjects,
  defaultSubjectId,
  defaultYear,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CustomAssignmentRecord | null;
  subjects: SubjectRecord[];
  defaultSubjectId?: string;
  defaultYear: number;
  onSubmit: (values: CustomAssignmentFormValues) => void;
}) {
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(`${defaultYear}-03-15`);
  const [weight, setWeight] = useState('Resenha / Ficha');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) return;
    setSubjectId(initial?.subjectId ?? defaultSubjectId ?? subjects[0]?.id ?? '');
    setTitle(initial?.title ?? '');
    setDate(initial?.date ?? `${defaultYear}-03-15`);
    setWeight(initial?.weight ?? 'Resenha / Ficha');
    setDescription(initial?.description ?? '');
  }, [open, initial, defaultSubjectId, defaultYear, subjects]);

  return (
    <TheologyDialog
      open={open}
      onClose={onClose}
      title={initial ? 'Editar avaliação personalizada' : 'Nova avaliação / entrega'}
      width={540}
    >
      <form
        className="th-stack-md"
        onSubmit={e => {
          e.preventDefault();
          if (!title.trim() || !subjectId || !date) return;
          onSubmit({
            subjectId,
            title: title.trim(),
            date,
            weight: weight.trim(),
            description: description.trim(),
          });
        }}
      >
        <div className="th-stack-xs">
          <label className="t-label-md">Título da entrega ou avaliação *</label>
          <input className="th-input" required placeholder="Ex.: Resenha crítica — Aconselhamento Bíblico" value={title} onChange={e => setTitle(e.target.value)} />
        </div>
        <div className="ds-grid-2">
          <div className="th-stack-xs">
            <label className="t-label-md">Disciplina *</label>
            <select className="th-select" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
              {subjects.filter(s => !s.deletedAt && s.status !== 'archived').map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="th-stack-xs">
            <label className="t-label-md">Data de entrega *</label>
            <input type="date" required className="th-input" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        <div className="th-stack-xs">
          <label className="t-label-md">Modelo / Peso</label>
          <input className="th-input" value={weight} onChange={e => setWeight(e.target.value)} />
        </div>
        <div className="th-stack-xs">
          <label className="t-label-md">Instruções / Critérios</label>
          <textarea className="th-textarea" rows={2} value={description} onChange={e => setDescription(e.target.value)} />
        </div>
        <div className="th-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <TheologyOutlinedButton type="button" onClick={onClose}>Cancelar</TheologyOutlinedButton>
          <TheologyButton type="submit" icon={<Check size={15} />}>Salvar avaliação</TheologyButton>
        </div>
      </form>
    </TheologyDialog>
  );
}
