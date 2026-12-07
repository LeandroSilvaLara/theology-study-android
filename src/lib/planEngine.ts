/**
 * Pure domain engines for RF02–RF07:
 * - Multi-year academic plan creation, duplication, and date shifting (RF03)
 * - Customizable subjects CRUD & official subject seeding (RF04)
 * - Dynamic bibliography validation, duplicate detection, and honest reading % calculation (RF05)
 * - M:N subject-book association logic & prescribed reading metrics (RF06)
 * - Dynamic workspace resolver scoped to active academic plan (RF03–RF07)
 * - Deterministic outbox exponential backoff & local/remote conflict merge (RF02)
 */

import {
  OFFICIAL_PLAN_2027_ID,
  type AcademicPlanRecord,
  type BookFormat,
  type BookRecord,
  type CustomAssignmentRecord,
  type CustomLessonRecord,
  type ProgressRecord,
  type StudySessionRecord,
  type SubjectBookCrossRef,
  type SubjectIconKey,
  type SubjectRecord,
} from './db';
import { getDisciplineVisual } from '../design-system/tokens';
import { matchesDiscipline } from './studyEngines';

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const tpl = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';
  return tpl.replace(/[xy]/g, ch => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function validateSafeHttpUrl(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, normalized: '' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalized: trimmed,
        error: 'Informe uma URL segura iniciando com https:// ou http://.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: trimmed,
      error: 'URL inválida. Use o formato https://exemplo.com.',
    };
  }
}

export function normalizeTextKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeIsbn(isbn: string): string {
  return isbn.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export interface BookValidationInput {
  title: string;
  author: string;
  publicationYear?: number | string | null;
  totalPages?: number | string | null;
  pagesRead?: number | string | null;
  isbn?: string;
  coverUrl?: string;
  referenceUrl?: string;
}

export function validateBookFormInput(input: BookValidationInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input.title.trim()) errors.push('O título da obra é obrigatório.');
  if (!input.author.trim()) errors.push('O autor da obra é obrigatório.');

  if (input.publicationYear !== undefined && input.publicationYear !== null && String(input.publicationYear).trim() !== '') {
    const yr = Number(input.publicationYear);
    if (!Number.isInteger(yr) || yr < 1400 || yr > 2100) {
      errors.push('Ano de publicação inválido (use um ano entre 1400 e 2100).');
    }
  }

  let parsedTotalPages: number | null = null;
  if (input.totalPages !== undefined && input.totalPages !== null && String(input.totalPages).trim() !== '') {
    const pages = Number(input.totalPages);
    if (!Number.isInteger(pages) || pages <= 0 || pages > 25000) {
      errors.push('Quantidade de páginas deve ser um número inteiro positivo.');
    } else {
      parsedTotalPages = pages;
    }
  }

  if (input.pagesRead !== undefined && input.pagesRead !== null && String(input.pagesRead).trim() !== '') {
    const read = Number(input.pagesRead);
    if (!Number.isInteger(read) || read < 0) {
      errors.push('Páginas lidas deve ser um número inteiro maior ou igual a zero.');
    } else if (parsedTotalPages !== null && read > parsedTotalPages) {
      errors.push('Páginas lidas não pode ultrapassar o total de páginas da obra.');
    }
  }

  if (input.isbn && input.isbn.trim()) {
    const clean = normalizeIsbn(input.isbn);
    if (clean.length !== 10 && clean.length !== 13) {
      errors.push('ISBN inválido (deve conter 10 ou 13 dígitos).');
    }
  }

  if (input.coverUrl) {
    const check = validateSafeHttpUrl(input.coverUrl);
    if (!check.valid && check.error) errors.push(`Capa: ${check.error}`);
  }

  if (input.referenceUrl) {
    const check = validateSafeHttpUrl(input.referenceUrl);
    if (!check.valid && check.error) errors.push(`Link de referência: ${check.error}`);
  }

  return { valid: errors.length === 0, errors };
}

export interface DuplicateBookCandidate {
  id: string;
  title: string;
  author: string;
  isbn?: string;
  edition?: string;
  origin: 'official' | 'custom';
  reason: 'isbn' | 'title_author';
}

export function detectDuplicateBooks(
  candidate: { title: string; author: string; isbn?: string; excludeId?: string },
  catalog: Array<{ id: string; title: string; author: string; isbn?: string; edition?: string; origin: 'official' | 'custom' }>,
): DuplicateBookCandidate[] {
  const targetTitle = normalizeTextKey(candidate.title);
  const targetAuthor = normalizeTextKey(candidate.author);
  const targetIsbn = candidate.isbn ? normalizeIsbn(candidate.isbn) : '';

  const matches: DuplicateBookCandidate[] = [];
  for (const item of catalog) {
    if (candidate.excludeId && item.id === candidate.excludeId) continue;
    const itemIsbn = item.isbn ? normalizeIsbn(item.isbn) : '';
    if (targetIsbn && itemIsbn && targetIsbn === itemIsbn) {
      matches.push({ ...item, reason: 'isbn' });
      continue;
    }
    const itemTitle = normalizeTextKey(item.title);
    const itemAuthor = normalizeTextKey(item.author);
    if (targetTitle && itemTitle === targetTitle && (!targetAuthor || !itemAuthor || itemAuthor === targetAuthor)) {
      matches.push({ ...item, reason: 'title_author' });
    }
  }
  return matches;
}

/**
 * Calcula percentual de leitura SOMENTE quando os dados existem (jamais inventa páginas ou percentuais).
 */
export function computeBookReadingPercent(book: {
  readingStatus: string;
  pagesRead?: number | null;
  totalPages?: number | null;
  chaptersCompleted?: number;
  chapters?: string[];
  explicitProgressPercent?: number | null;
}): number | null {
  if (book.readingStatus === 'Concluído') return 100;
  if (book.readingStatus === 'Lista de desejos') return 0;
  if (
    book.totalPages !== null &&
    book.totalPages !== undefined &&
    book.totalPages > 0 &&
    book.pagesRead !== null &&
    book.pagesRead !== undefined &&
    book.pagesRead >= 0
  ) {
    return Math.min(100, Math.round((book.pagesRead / book.totalPages) * 100));
  }
  if (book.chapters && book.chapters.length > 0 && (book.chaptersCompleted ?? 0) > 0) {
    return Math.min(100, Math.round(((book.chaptersCompleted ?? 0) / book.chapters.length) * 100));
  }
  if (
    book.explicitProgressPercent !== null &&
    book.explicitProgressPercent !== undefined &&
    Number.isFinite(book.explicitProgressPercent) &&
    book.explicitProgressPercent > 0
  ) {
    return Math.min(100, Math.max(0, Math.round(book.explicitProgressPercent)));
  }
  if (book.readingStatus === 'Não iniciado') return 0;
  return null;
}

export type DateRedistributionStrategy = 'keep_month_day' | 'preserve_weekdays' | 'clear_dates';

export function shiftIsoDateToYear(
  isoDate: string,
  targetYear: number,
  strategy: DateRedistributionStrategy,
): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return `${targetYear}-01-01`;
  if (strategy === 'clear_dates') return '';

  const [srcYearStr, mmStr, ddStr] = isoDate.split('-');
  const srcYear = Number(srcYearStr);
  const mm = Number(mmStr);
  const dd = Number(ddStr);

  if (strategy === 'keep_month_day') {
    const isTargetLeap = (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0;
    const safeDay = mm === 2 && dd === 29 && !isTargetLeap ? 28 : dd;
    return `${targetYear}-${String(mm).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
  }

  // preserve_weekdays: find nearest date in targetYear with the same day of week
  const srcDate = new Date(Date.UTC(srcYear, mm - 1, dd, 12, 0, 0));
  const targetWeekday = srcDate.getUTCDay();
  const baseTarget = new Date(Date.UTC(targetYear, mm - 1, Math.min(dd, 28), 12, 0, 0));
  const diff = (targetWeekday - baseTarget.getUTCDay() + 7) % 7;
  const adjustedDiff = diff > 3 ? diff - 7 : diff;
  baseTarget.setUTCDate(baseTarget.getUTCDate() + adjustedDiff);
  if (baseTarget.getUTCFullYear() < targetYear) {
    baseTarget.setUTCDate(baseTarget.getUTCDate() + 7);
  } else if (baseTarget.getUTCFullYear() > targetYear) {
    baseTarget.setUTCDate(baseTarget.getUTCDate() - 7);
  }
  return baseTarget.toISOString().slice(0, 10);
}

export function createOfficial2027Plan(scope: string): AcademicPlanRecord {
  const now = new Date().toISOString();
  return {
    id: OFFICIAL_PLAN_2027_ID,
    scope,
    year: 2027,
    title: 'Plano Teológico 2027 (Oficial)',
    description: 'Currículo anual oficial com 261 encontros acadêmicos, 365 devocionais, 109 obras bibliográficas e 38 avaliações.',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    weeklyHoursGoal: 7.5,
    weeklyLessonsGoal: 5,
    origin: 'official_2027',
    sourcePlanId: null,
    status: 'active',
    includeOfficialDevotionals: true,
    createdAt: now,
    updatedAt: now,
    version: 1,
    deletedAt: null,
  };
}

export function officialSubjectId(disciplineName: string): string {
  return `official-subj-${normalizeTextKey(disciplineName).replace(/\s+/g, '-')}`;
}

export function buildOfficial2027Subjects(scope: string, officialDisciplines: string[]): SubjectRecord[] {
  const now = new Date().toISOString();
  return officialDisciplines.map((name, idx) => {
    const visual = getDisciplineVisual(name);
    return {
      id: officialSubjectId(name),
      scope,
      academicPlanId: OFFICIAL_PLAN_2027_ID,
      name,
      description: `Disciplina oficial do currículo anual 2027 (${name}).`,
      knowledgeArea: 'Teologia',
      plannedHours: null,
      learningObjectives: '',
      color: visual.color,
      iconKey: visual.iconKey as SubjectIconKey,
      sortOrder: idx,
      origin: 'official',
      officialDisciplineKey: name,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      version: 1,
      deletedAt: null,
    };
  });
}

export interface DuplicatePlanOptions {
  scope: string;
  newPlanId?: string;
  year: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  weeklyHoursGoal: number;
  weeklyLessonsGoal: number;
  sourcePlanId: string;
  origin: 'template_official' | 'duplicated';
  copySubjects: boolean;
  copyBibliography: boolean;
  copyLessons: boolean;
  copyAssignments: boolean;
  copyDevotionals: boolean;
  copyGoals: boolean;
  dateStrategy: DateRedistributionStrategy;
  sourceSubjects: SubjectRecord[];
  sourceSubjectBooks: SubjectBookCrossRef[];
  sourceLessons: Array<{
    subjectId: string;
    disciplineName: string;
    title: string;
    date: string;
    timeSlot: string;
    durationMinutes: number;
    lessonType: 'Aula' | 'Revisão' | 'Seminário' | 'Prática';
    description: string;
    objectives: string;
    scriptureRef: string;
    prescribedReading: string;
    guidingQuestion: string;
  }>;
  sourceAssignments: Array<{
    subjectId: string;
    disciplineName: string;
    title: string;
    date: string;
    weight: string;
    description: string;
  }>;
}

/**
 * Duplica estrutura de um plano existente ou modelo oficial SEM copiar progresso, notas, sessões ou conclusões.
 */
export function buildDuplicatedPlanBundle(opts: DuplicatePlanOptions): {
  plan: AcademicPlanRecord;
  subjects: SubjectRecord[];
  subjectBooks: SubjectBookCrossRef[];
  lessons: CustomLessonRecord[];
  assignments: CustomAssignmentRecord[];
} {
  const now = new Date().toISOString();
  const planId = opts.newPlanId ?? generateUuid();

  const plan: AcademicPlanRecord = {
    id: planId,
    scope: opts.scope,
    year: opts.year,
    title: opts.title.trim() || `Plano Teológico ${opts.year}`,
    description: opts.description.trim(),
    startDate: opts.startDate || `${opts.year}-01-01`,
    endDate: opts.endDate || `${opts.year}-12-31`,
    weeklyHoursGoal: opts.copyGoals ? opts.weeklyHoursGoal : 5,
    weeklyLessonsGoal: opts.copyGoals ? opts.weeklyLessonsGoal : 3,
    origin: opts.origin,
    sourcePlanId: opts.sourcePlanId,
    status: 'active',
    includeOfficialDevotionals: opts.copyDevotionals,
    createdAt: now,
    updatedAt: now,
    version: 1,
    deletedAt: null,
  };

  const subjectIdMap = new Map<string, string>();
  const subjects: SubjectRecord[] = opts.copySubjects
    ? opts.sourceSubjects
        .filter(s => !s.deletedAt && s.status !== 'archived')
        .map((s, idx) => {
          const newId = generateUuid();
          subjectIdMap.set(s.id, newId);
          return {
            ...s,
            id: newId,
            scope: opts.scope,
            academicPlanId: planId,
            origin: 'custom',
            sortOrder: idx,
            createdAt: now,
            updatedAt: now,
            version: 1,
            deletedAt: null,
          };
        })
    : [];

  const subjectBooks: SubjectBookCrossRef[] =
    opts.copySubjects && opts.copyBibliography
      ? opts.sourceSubjectBooks
          .filter(ref => !ref.deletedAt && subjectIdMap.has(ref.subjectId))
          .map(ref => ({
            ...ref,
            id: generateUuid(),
            scope: opts.scope,
            academicPlanId: planId,
            subjectId: subjectIdMap.get(ref.subjectId)!,
            dueDate: ref.dueDate ? shiftIsoDateToYear(ref.dueDate, opts.year, opts.dateStrategy) : '',
            prescribedCompleted: false, // Never copy completion progress!
            prescribedProgressPercent: 0,
            createdAt: now,
            updatedAt: now,
            version: 1,
            deletedAt: null,
          }))
      : [];

  const lessons: CustomLessonRecord[] =
    opts.copyLessons && opts.copySubjects
      ? opts.sourceLessons
          .filter(l => subjectIdMap.has(l.subjectId))
          .map(l => ({
            id: generateUuid(),
            scope: opts.scope,
            academicPlanId: planId,
            subjectId: subjectIdMap.get(l.subjectId)!,
            disciplineName: l.disciplineName,
            title: l.title,
            date: shiftIsoDateToYear(l.date, opts.year, opts.dateStrategy) || `${opts.year}-01-01`,
            timeSlot: l.timeSlot,
            durationMinutes: l.durationMinutes,
            lessonType: l.lessonType,
            description: l.description,
            objectives: l.objectives,
            scriptureRef: l.scriptureRef,
            linkedBookIds: [],
            prescribedReading: l.prescribedReading,
            activities: '',
            exercises: '',
            guidingQuestion: l.guidingQuestion,
            archived: false,
            origin: 'official_copy',
            createdAt: now,
            updatedAt: now,
            version: 1,
            deletedAt: null,
          }))
      : [];

  const assignments: CustomAssignmentRecord[] =
    opts.copyAssignments && opts.copySubjects
      ? opts.sourceAssignments
          .filter(a => subjectIdMap.has(a.subjectId))
          .map(a => ({
            id: generateUuid(),
            scope: opts.scope,
            academicPlanId: planId,
            subjectId: subjectIdMap.get(a.subjectId)!,
            disciplineName: a.disciplineName,
            title: a.title,
            date: shiftIsoDateToYear(a.date, opts.year, opts.dateStrategy) || `${opts.year}-01-01`,
            weight: a.weight,
            description: a.description,
            archived: false,
            createdAt: now,
            updatedAt: now,
            version: 1,
            deletedAt: null,
          }))
      : [];

  return { plan, subjects, subjectBooks, lessons, assignments };
}

/**
 * Uniform view models merging official 2027 data (when active plan is official_2027)
 * with personal plans, subjects, books, M:N associations, lessons, and assignments.
 */
export interface UnifiedBookItem {
  id: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  publicationYear: number | null;
  isbn: string;
  totalPages: number | null;
  language: string;
  category: string;
  format: BookFormat;
  disciplineLabel: string;
  description: string;
  coverUrl: string;
  referenceUrl: string;
  notes: string;
  technicalMetadata: Record<string, string>;
  formats: ('kindle' | 'physical')[];
  kindleStatus: 'Adquirido' | 'Emprestado' | '' | null;
  physicalNote: string;
  chapters: string[];
  readingStatus: BookRecord['readingStatus'];
  pagesRead: number | null;
  chaptersCompleted: number;
  readingPercent: number | null;
  startedAt: string | null;
  completedAt: string | null;
  readingHistory: BookRecord['readingHistory'];
  favorite: boolean;
  archived: boolean;
  isOfficial: boolean;
  hasCustomOverride: boolean;
}

export interface UnifiedLessonItem {
  id: string;
  date: string;
  discipline: string;
  subjectId: string;
  type: string;
  timeSlot: string;
  durationMinutes: number;
  topic: string;
  description: string;
  objectives: string;
  scripture: string;
  prescribedReading: string;
  activities: string;
  exercises: string;
  guidingQuestion: string;
  linkedBookIds: string[];
  isOfficial: boolean;
  raw?: Record<string, unknown>;
}

export interface UnifiedAssignmentItem {
  id: string;
  date: string;
  discipline: string;
  subjectId: string;
  title: string;
  weight: string;
  description: string;
  isOfficial: boolean;
}

export function buildUnifiedLibraryCatalog(params: {
  officialBooks: Array<Record<string, unknown> & { id: string }>;
  customBooks: BookRecord[];
  records: Record<string, ProgressRecord>;
  favoriteBookIds: Set<string>;
}): UnifiedBookItem[] {
  const { officialBooks, customBooks, records, favoriteBookIds } = params;
  const overridesByOfficialId = new Map<string, BookRecord>();
  const standaloneCustom: BookRecord[] = [];

  for (const b of customBooks) {
    if (b.deletedAt) continue;
    if (b.origin === 'official_override' && b.officialBookId) {
      overridesByOfficialId.set(b.officialBookId, b);
    } else {
      standaloneCustom.push(b);
    }
  }

  const unifiedOfficial: UnifiedBookItem[] = officialBooks.map(raw => {
    const ov = overridesByOfficialId.get(raw.id);
    const legacyRec = records[`book:${raw.id}`]?.payload;
    const rawStatus = ov?.readingStatus ?? (legacyRec?.status as BookRecord['readingStatus'] | undefined) ?? 'Não iniciado';
    const readingPercent = computeBookReadingPercent({
      readingStatus: rawStatus,
      pagesRead: ov?.pagesRead ?? null,
      totalPages: ov?.totalPages ?? null,
      chaptersCompleted: ov?.chaptersCompleted ?? 0,
      chapters: ov?.chapters ?? [],
      explicitProgressPercent: legacyRec?.progressPercent ?? null,
    });

    return {
      id: raw.id,
      title: ov?.title || String(raw['Livro'] ?? raw['Título'] ?? 'Obra sem título'),
      author: ov?.author || String(raw['Autor(es)'] ?? raw['Autor'] ?? 'Autor não informado'),
      publisher: ov?.publisher || String(raw['Editora (edição localizada)'] ?? raw['Editora'] ?? ''),
      edition: ov?.edition || '',
      publicationYear: ov?.publicationYear ?? null,
      isbn: ov?.isbn || '',
      totalPages: ov?.totalPages ?? null,
      language: ov?.language || 'Português',
      category: ov?.category || String(raw['Função no percurso'] ?? raw['Categoria'] ?? 'Bibliografia oficial'),
      format: ov?.format ?? 'Físico',
      disciplineLabel: String(raw['Matéria'] ?? ''),
      description:
        ov?.description ||
        [raw['Uso no plano'], raw['Nível / etapa'], raw['Onde está'], raw['Fonte de confirmação / observação']]
          .map(v => String(v ?? '').trim())
          .filter(Boolean)
          .join(' · '),
      coverUrl: ov?.coverUrl || '',
      referenceUrl:
        ov?.referenceUrl ||
        (String(raw['Fonte de confirmação / observação'] ?? '').startsWith('http')
          ? String(raw['Fonte de confirmação / observação'])
          : ''),
      notes: ov?.notes || String(legacyRec?.note ?? ''),
      technicalMetadata: ov?.technicalMetadata ?? {},
      formats: ov?.formats ?? [],
      kindleStatus: ov?.kindleStatus ?? null,
      physicalNote: ov?.physicalNote ?? '',
      chapters: ov?.chapters ?? [],
      readingStatus: rawStatus,
      pagesRead: ov?.pagesRead ?? null,
      chaptersCompleted: ov?.chaptersCompleted ?? 0,
      readingPercent,
      startedAt: ov?.startedAt ?? null,
      completedAt: ov?.completedAt ?? null,
      readingHistory: ov?.readingHistory ?? [],
      favorite: Boolean(ov?.favorite || favoriteBookIds.has(raw.id)),
      archived: Boolean(ov?.archived),
      isOfficial: true,
      hasCustomOverride: Boolean(ov),
    };
  });

  const unifiedCustom: UnifiedBookItem[] = standaloneCustom.map(b => {
    const legacyRec = records[`book:${b.id}`]?.payload;
    const effectiveStatus = b.readingStatus || (legacyRec?.status as BookRecord['readingStatus']) || 'Não iniciado';
    const readingPercent = computeBookReadingPercent({
      readingStatus: effectiveStatus,
      pagesRead: b.pagesRead,
      totalPages: b.totalPages,
      chaptersCompleted: b.chaptersCompleted,
      chapters: b.chapters,
      explicitProgressPercent: legacyRec?.progressPercent ?? null,
    });

    return {
      id: b.id,
      title: b.title,
      author: b.author,
      publisher: b.publisher,
      edition: b.edition,
      publicationYear: b.publicationYear,
      isbn: b.isbn,
      totalPages: b.totalPages,
      language: b.language,
      category: b.category || 'Obra pessoal',
      format: b.format ?? 'Físico',
      disciplineLabel: b.category || 'Biblioteca pessoal',
      description: b.description,
      coverUrl: b.coverUrl,
      referenceUrl: b.referenceUrl,
      notes: b.notes,
      technicalMetadata: b.technicalMetadata ?? {},
      formats: b.formats ?? [],
      kindleStatus: b.kindleStatus ?? null,
      physicalNote: b.physicalNote ?? '',
      chapters: b.chapters,
      readingStatus: effectiveStatus,
      pagesRead: b.pagesRead,
      chaptersCompleted: b.chaptersCompleted,
      readingPercent,
      startedAt: b.startedAt ?? null,
      completedAt: b.completedAt ?? null,
      readingHistory: b.readingHistory ?? [],
      favorite: Boolean(b.favorite || favoriteBookIds.has(b.id)),
      archived: Boolean(b.archived),
      isOfficial: false,
      hasCustomOverride: false,
    };
  });

  return [...unifiedCustom, ...unifiedOfficial];
}

export function resolvePlanScopedRecords(
  allUserRecords: ProgressRecord[],
  activePlanId: string,
): Record<string, ProgressRecord> {
  const map: Record<string, ProgressRecord> = {};
  for (const r of allUserRecords) {
    if (r.deletedAt) continue;
    const recPlanId = r.academicPlanId || OFFICIAL_PLAN_2027_ID;
    // Books have global reading status across plans, while lessons/devotionals/assignments are strictly isolated by plan!
    if (r.entityType === 'book' || recPlanId === activePlanId) {
      map[`${r.entityType}:${r.entityId}`] = r;
    }
  }
  return map;
}

export function resolvePlanScopedSessions(
  sessions: StudySessionRecord[],
  activePlanId: string,
): StudySessionRecord[] {
  return sessions.filter(s => (s.academicPlanId || OFFICIAL_PLAN_2027_ID) === activePlanId);
}

export function getOfficialBookLinksForSubject(
  subject: SubjectRecord,
  officialBooks: Array<Record<string, unknown> & { id: string }>,
): string[] {
  if (subject.origin !== 'official' || !subject.officialDisciplineKey) return [];
  return officialBooks
    .filter(b => matchesDiscipline(String(b['Matéria'] ?? ''), subject.officialDisciplineKey!))
    .map(b => b.id);
}

/**
 * Exponential backoff for Outbox retries (5s -> 10s -> 20s ... capped at 30 min).
 */
export function computeBackoffMs(retryCount: number): number {
  const shift = Math.max(0, Math.min(10, retryCount));
  return Math.min(1_800_000, 5_000 * (1 << shift));
}

export interface VersionedSyncItem {
  id: string;
  version: number;
  updatedAt: string;
  deletedAt?: string | null;
}

export function resolveSyncConflict<T extends VersionedSyncItem>(
  local: T | undefined,
  remote: T | undefined,
  strategy: 'merge_latest' | 'prefer_local' | 'prefer_remote' = 'merge_latest',
): { winner: 'local' | 'remote'; value: T } | null {
  if (!local && !remote) return null;
  if (!local && remote) return { winner: 'remote', value: remote };
  if (local && !remote) return { winner: 'local', value: local };
  if (!local || !remote) return null;

  if (strategy === 'prefer_local') return { winner: 'local', value: local };
  if (strategy === 'prefer_remote') return { winner: 'remote', value: remote };

  if (remote.version > local.version) return { winner: 'remote', value: remote };
  if (local.version > remote.version) return { winner: 'local', value: local };

  const localTs = Date.parse(local.updatedAt) || 0;
  const remoteTs = Date.parse(remote.updatedAt) || 0;
  return remoteTs > localTs ? { winner: 'remote', value: remote } : { winner: 'local', value: local };
}
