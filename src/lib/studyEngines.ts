import type {
  DevotionalJournalEntry,
  FlashcardRecord,
  ProgressRecord,
  QuizAttemptRecord,
  StudySessionRecord,
  TheologicalNote,
} from './db';

export type Sm2Quality = 1 | 2 | 3 | 4 | 5;

export interface Sm2Result {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueDate: string;
}

export type ChartPeriod = '7d' | '30d' | 'quarter' | 'year';

export function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T12:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

/**
 * Algoritmo SM-2 de repetição espaçada (idêntico à regra de domínio Android).
 */
export function calculateSm2Review(
  current: Pick<FlashcardRecord, 'repetitions' | 'intervalDays' | 'easeFactor'>,
  quality: Sm2Quality,
  todayIso: string,
): Sm2Result {
  const q = Math.max(0, Math.min(5, quality));
  let repetitions = current.repetitions;
  let intervalDays = current.intervalDays;
  let easeFactor = current.easeFactor;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
    repetitions += 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;
  easeFactor = Math.round(easeFactor * 100) / 100;

  return {
    repetitions,
    intervalDays,
    easeFactor,
    dueDate: addDaysIso(todayIso, intervalDays),
  };
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
  progressPercent: number;
  category: 'academic' | 'devotional' | 'library' | 'consistency';
  iconKey: 'lesson' | 'week' | 'devotional' | 'assignment' | 'book' | 'hours' | 'goal' | 'annual';
}

export interface AnalyticsSnapshot {
  completedLessons: number;
  totalLessons: number;
  completedRegularLessons: number;
  totalRegularLessons: number;
  completedReviews: number;
  totalReviews: number;
  completedReadings: number;
  completedDevotionals: number;
  totalDevotionals: number;
  biblicalReadingPercent: number;
  completedBooks: number;
  inProgressBooks: number;
  totalBooks: number;
  completedAssignments: number;
  totalAssignments: number;
  annualPercent: number;
  devotionalPercent: number;
  totalStudyMinutes: number;
  totalStudyHours: number;
  weeklyStudyMinutes: number;
  weeklyGoalMinutes: number;
  weeklyGoalPercent: number;
  studyStreakDays: number;
  longestStreakDays: number;
  overdueLessonsCount: number;
  overdueAssignmentsCount: number;
  dueFlashcardsCount: number;
  averageAssignmentGrade: number | null;
  gradedAssignmentsCount: number;
  averageQuizScore: number | null;
  isPreStart: boolean;
  daysUntilStart: number;
  startDateIso: string;
  achievements: AchievementItem[];
}

export interface MinimalCurriculumLesson {
  id: string;
  date: string;
  discipline: string;
  type?: string;
  topic?: string;
}

export interface MinimalCurriculumAssignment {
  id: string;
  date: string;
  discipline?: string;
  title?: string;
}

export interface MinimalCurriculumBook {
  id: string;
  discipline: string;
  title?: string;
}

export interface MinimalCurriculumDevotional {
  id: string;
  date: string;
  bibleReading: string;
}

function computeLongestStreak(sortedUniqueIsoDates: string[]): number {
  if (sortedUniqueIsoDates.length === 0) return 0;
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sortedUniqueIsoDates.length; i += 1) {
    if (diffDaysIso(sortedUniqueIsoDates[i - 1], sortedUniqueIsoDates[i]) === 1) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }
  return longest;
}

/**
 * Calcula os 14 indicadores reais a partir dos registros salvos pelo estudante (zero valores fictícios).
 */
export function computeRealAnalytics(params: {
  lessons: MinimalCurriculumLesson[];
  totalDevotionals: number;
  devotionalIds?: string[];
  assignments: MinimalCurriculumAssignment[];
  books?: MinimalCurriculumBook[];
  weeklyGoalMinutes?: number;
  planYear?: number;
  planStartDate?: string;
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  flashcards: FlashcardRecord[];
  quizAttempts: QuizAttemptRecord[];
  notes: TheologicalNote[];
  todayIso: string;
}): AnalyticsSnapshot {
  const {
    lessons,
    totalDevotionals,
    devotionalIds,
    assignments,
    books = [],
    weeklyGoalMinutes = 300,
    planYear = 2027,
    planStartDate,
    records,
    studySessions,
    flashcards,
    quizAttempts,
    todayIso,
  } = params;

  const isReview = (l: MinimalCurriculumLesson) =>
    String(l.type ?? '').toLowerCase().includes('revis');

  const regularLessons = lessons.filter(l => !isReview(l));
  const reviewLessons = lessons.filter(l => isReview(l));

  const completedLessons = lessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
  const completedRegularLessons = regularLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
  const completedReviews = reviewLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
  const completedReadings = lessons.filter(l => records[`lesson:${l.id}`]?.payload.readingStatus === 'Concluído').length;

  const devotionalIdSet = devotionalIds ? new Set(devotionalIds) : null;
  const completedDevotionals =
    totalDevotionals === 0
      ? 0
      : Object.values(records).filter(
          r =>
            r.entityType === 'devotional' &&
            Boolean(r.payload.completed) &&
            (!devotionalIdSet || devotionalIdSet.has(r.entityId)),
        ).length;
  const completedAssignments = assignments.filter(
    a => records[`assignment:${a.id}`]?.payload.status === 'Sim',
  ).length;

  // Real book reading progress from persisted `book` records
  const totalBooks = books.length;
  let completedBooks = 0;
  let inProgressBooks = 0;
  books.forEach(b => {
    const rec = records[`book:${b.id}`]?.payload;
    if (!rec) return;
    if (rec.status === 'Concluído' || Number(rec.progressPercent ?? 0) >= 100) {
      completedBooks += 1;
    } else if (rec.status === 'Em andamento' || Number(rec.progressPercent ?? 0) > 0) {
      inProgressBooks += 1;
    }
  });

  // Recorded assessment grades — STRICTLY excluding ungraded assessments (never treat null/empty as 0)
  const validGrades: number[] = [];
  assignments.forEach(a => {
    const raw = records[`assignment:${a.id}`]?.payload.grade;
    if (raw !== null && raw !== undefined && Number.isFinite(Number(raw))) {
      validGrades.push(Number(raw));
    }
  });
  const gradedAssignmentsCount = validGrades.length;
  const averageAssignmentGrade =
    gradedAssignmentsCount > 0
      ? Math.round((validGrades.reduce((sum, g) => sum + g, 0) / gradedAssignmentsCount) * 10) / 10
      : null;

  const annualPercent = lessons.length > 0 ? Math.round((completedLessons / lessons.length) * 100) : 0;
  const devotionalPercent = totalDevotionals > 0 ? Math.round((completedDevotionals / totalDevotionals) * 100) : 0;
  const biblicalReadingPercent = devotionalPercent;

  const totalStudyMinutes = studySessions.reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
  const totalStudyHours = Math.round((totalStudyMinutes / 60) * 10) / 10;

  const weekAgoIso = addDaysIso(todayIso, -6);
  const weeklyStudyMinutes = studySessions
    .filter(s => s.date >= weekAgoIso && s.date <= todayIso)
    .reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
  const safeWeeklyGoal = Math.max(30, weeklyGoalMinutes);
  const weeklyGoalPercent = Math.min(100, Math.round((weeklyStudyMinutes / safeWeeklyGoal) * 100));

  // Active study dates (sessions + completed lessons/devotionals/assignments/books)
  const activeDates = new Set<string>();
  studySessions.forEach(s => {
    if (s.date && (s.durationMinutes || 0) > 0) activeDates.add(s.date.slice(0, 10));
  });
  Object.values(records).forEach(r => {
    const isDone =
      (r.entityType === 'lesson' && r.payload.status === 'Sim') ||
      (r.entityType === 'devotional' && Boolean(r.payload.completed)) ||
      (r.entityType === 'assignment' && r.payload.status === 'Sim') ||
      (r.entityType === 'book' && (r.payload.status === 'Concluído' || Number(r.payload.progressPercent ?? 0) > 0));
    if (isDone && r.updatedAt) activeDates.add(r.updatedAt.slice(0, 10));
  });

  const sortedActiveDates = [...activeDates].sort();
  const longestStreakDays = computeLongestStreak(sortedActiveDates);

  let studyStreakDays = 0;
  let cursor = todayIso;
  if (!activeDates.has(cursor)) {
    const yesterday = addDaysIso(todayIso, -1);
    if (activeDates.has(yesterday)) cursor = yesterday;
  }
  while (activeDates.has(cursor)) {
    studyStreakDays += 1;
    cursor = addDaysIso(cursor, -1);
  }

  // Active plan start date & pre-start countdown (never mark future plan dates as overdue)
  const startDateIso =
    lessons.length > 0
      ? lessons.reduce((min, l) => (l.date < min ? l.date : min), lessons[0].date)
      : planStartDate || `${planYear}-01-01`;
  const rawDaysUntil = diffDaysIso(todayIso, startDateIso);
  const isPreStart = rawDaysUntil > 0;
  const daysUntilStart = isPreStart ? rawDaysUntil : 0;

  const overdueLessonsCount = isPreStart
    ? 0
    : lessons.filter(l => l.date < todayIso && records[`lesson:${l.id}`]?.payload.status !== 'Sim').length;
  const overdueAssignmentsCount = isPreStart
    ? 0
    : assignments.filter(a => a.date < todayIso && records[`assignment:${a.id}`]?.payload.status !== 'Sim').length;

  const dueFlashcardsCount = flashcards.filter(f => f.dueDate <= todayIso).length;
  const averageQuizScore =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((sum, a) => sum + a.scorePercent, 0) / quizAttempts.length)
      : null;

  const activeDaysCount = sortedActiveDates.length;

  const achievements: AchievementItem[] = [
    {
      id: 'first-lesson',
      title: 'Primeira Aula Concluída',
      description: 'Conclua seu primeiro encontro acadêmico do currículo oficial 2027.',
      unlocked: completedLessons >= 1,
      progressText: `${Math.min(completedLessons, 1)}/1 aula`,
      progressPercent: Math.min(100, completedLessons * 100),
      category: 'academic',
      iconKey: 'lesson',
    },
    {
      id: 'first-week',
      title: 'Primeira Semana de Estudos',
      description: 'Registre atividade de estudo em pelo menos 5 dias diferentes.',
      unlocked: activeDaysCount >= 5,
      progressText: `${Math.min(activeDaysCount, 5)}/5 dias`,
      progressPercent: Math.min(100, Math.round((activeDaysCount / 5) * 100)),
      category: 'consistency',
      iconKey: 'week',
    },
    {
      id: 'first-devotional',
      title: 'Primeiro Devocional',
      description: 'Conclua sua primeira leitura bíblica e devocional do plano.',
      unlocked: completedDevotionals >= 1,
      progressText: `${Math.min(completedDevotionals, 1)}/1 devocional`,
      progressPercent: Math.min(100, completedDevotionals * 100),
      category: 'devotional',
      iconKey: 'devotional',
    },
    {
      id: 'first-assignment',
      title: 'Primeira Entrega Realizada',
      description: 'Conclua e registre sua primeira avaliação ou ficha do cronograma.',
      unlocked: completedAssignments >= 1,
      progressText: `${Math.min(completedAssignments, 1)}/1 entrega`,
      progressPercent: Math.min(100, completedAssignments * 100),
      category: 'academic',
      iconKey: 'assignment',
    },
    {
      id: 'first-book',
      title: 'Primeira Obra Concluída',
      description: 'Complete a leitura de uma obra da bibliografia oficial.',
      unlocked: completedBooks >= 1,
      progressText: `${Math.min(completedBooks, 1)}/1 obra`,
      progressPercent: Math.min(100, completedBooks * 100),
      category: 'library',
      iconKey: 'book',
    },
    {
      id: 'study-hours',
      title: 'Marco de Foco (5h)',
      description: 'Acumule 5 horas em sessões de foco registradas no temporizador.',
      unlocked: totalStudyMinutes >= 300,
      progressText: `${Math.min(totalStudyHours, 5)}/5h`,
      progressPercent: Math.min(100, Math.round((totalStudyMinutes / 300) * 100)),
      category: 'consistency',
      iconKey: 'hours',
    },
    {
      id: 'weekly-goal',
      title: 'Meta Semanal Atingida',
      description: `Cumpra 100% da sua meta semanal de ${(safeWeeklyGoal / 60).toFixed(1)}h de estudo.`,
      unlocked: weeklyStudyMinutes >= safeWeeklyGoal,
      progressText: `${weeklyGoalPercent}% da meta`,
      progressPercent: weeklyGoalPercent,
      category: 'consistency',
      iconKey: 'goal',
    },
    {
      id: 'annual-progress',
      title: 'Marco Anual (25%)',
      description:
        lessons.length > 0
          ? `Alcance 25% dos ${lessons.length} encontros acadêmicos previstos para ${planYear}.`
          : `Cadastre encontros no plano ${planYear} e alcance 25% de conclusão.`,
      unlocked: lessons.length > 0 && annualPercent >= 25,
      progressText: `${Math.min(annualPercent, 25)}%/25%`,
      progressPercent: Math.min(100, Math.round((annualPercent / 25) * 100)),
      category: 'academic',
      iconKey: 'annual',
    },
  ];

  return {
    completedLessons,
    totalLessons: lessons.length,
    completedRegularLessons,
    totalRegularLessons: regularLessons.length,
    completedReviews,
    totalReviews: reviewLessons.length,
    completedReadings,
    completedDevotionals,
    totalDevotionals,
    biblicalReadingPercent,
    completedBooks,
    inProgressBooks,
    totalBooks,
    completedAssignments,
    totalAssignments: assignments.length,
    annualPercent,
    devotionalPercent,
    totalStudyMinutes,
    totalStudyHours,
    weeklyStudyMinutes,
    weeklyGoalMinutes: safeWeeklyGoal,
    weeklyGoalPercent,
    studyStreakDays,
    longestStreakDays,
    overdueLessonsCount,
    overdueAssignmentsCount,
    dueFlashcardsCount,
    averageAssignmentGrade,
    gradedAssignmentsCount,
    averageQuizScore,
    isPreStart,
    daysUntilStart,
    startDateIso,
    achievements,
  };
}

// ============================================================================
// Pure Data Builders for the 8 TheologyCharts (Zero Mock / Zero Fake Progress)
// ============================================================================

const PT_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export interface PeriodActivityPoint {
  label: string;
  key: string;
  hours: number;
  lessons: number;
  readings: number;
}

/**
 * 1. Gráfico de barras agrupadas: horas estudadas, aulas concluídas e leituras por período.
 */
export function buildPeriodActivitySeries(params: {
  period: ChartPeriod;
  lessons: MinimalCurriculumLesson[];
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
  todayIso: string;
  disciplineFilter?: string;
  planYear?: number;
}): PeriodActivityPoint[] {
  const { period, lessons, records, studySessions, todayIso, disciplineFilter, planYear = 2027 } = params;
  const filteredLessons =
    disciplineFilter && disciplineFilter !== 'Todas'
      ? lessons.filter(l => l.discipline === disciplineFilter)
      : lessons;
  const filteredSessions =
    disciplineFilter && disciplineFilter !== 'Todas'
      ? studySessions.filter(s => s.discipline === disciplineFilter)
      : studySessions;

  const lessonById = new Map(filteredLessons.map(l => [l.id, l]));

  const completedLessonDates: string[] = [];
  const completedReadingDates: string[] = [];
  Object.values(records).forEach(r => {
    if (r.entityType !== 'lesson') return;
    const lesson = lessonById.get(r.entityId);
    if (!lesson) return;
    const refDate = (r.updatedAt || lesson.date).slice(0, 10);
    if (r.payload.status === 'Sim') completedLessonDates.push(refDate);
    if (r.payload.readingStatus === 'Concluído') completedReadingDates.push(refDate);
  });

  if (period === '7d') {
    const days: PeriodActivityPoint[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const iso = addDaysIso(todayIso, -offset);
      const mins = filteredSessions
        .filter(s => s.date.slice(0, 10) === iso)
        .reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
      const lCount = completedLessonDates.filter(d => d === iso).length;
      const rCount = completedReadingDates.filter(d => d === iso).length;
      const dt = new Date(`${iso}T12:00:00Z`);
      const label = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(dt);
      days.push({
        key: iso,
        label,
        hours: Math.round((mins / 60) * 10) / 10,
        lessons: lCount,
        readings: rCount,
      });
    }
    return days;
  }

  if (period === '30d') {
    const buckets: PeriodActivityPoint[] = [];
    for (let b = 5; b >= 0; b -= 1) {
      const endIso = addDaysIso(todayIso, -b * 5);
      const startIso = addDaysIso(endIso, -4);
      const mins = filteredSessions
        .filter(s => s.date.slice(0, 10) >= startIso && s.date.slice(0, 10) <= endIso)
        .reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
      const lCount = completedLessonDates.filter(d => d >= startIso && d <= endIso).length;
      const rCount = completedReadingDates.filter(d => d >= startIso && d <= endIso).length;
      buckets.push({
        key: `${startIso}_${endIso}`,
        label: `${startIso.slice(8, 10)}/${startIso.slice(5, 7)}`,
        hours: Math.round((mins / 60) * 10) / 10,
        lessons: lCount,
        readings: rCount,
      });
    }
    return buckets;
  }

  if (period === 'quarter') {
    return [1, 2, 3, 4].map(q => {
      const startMonth = (q - 1) * 3 + 1;
      const endMonth = q * 3;
      const inQuarter = (iso: string) => {
        const m = Number(iso.slice(5, 7));
        return m >= startMonth && m <= endMonth;
      };
      const mins = filteredSessions
        .filter(s => inQuarter(s.date))
        .reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
      const lCount = filteredLessons.filter(
        l => inQuarter(l.date) && records[`lesson:${l.id}`]?.payload.status === 'Sim',
      ).length;
      const rCount = filteredLessons.filter(
        l => inQuarter(l.date) && records[`lesson:${l.id}`]?.payload.readingStatus === 'Concluído',
      ).length;
      return {
        key: `T${q}`,
        label: `T${q} ${planYear}`,
        hours: Math.round((mins / 60) * 10) / 10,
        lessons: lCount,
        readings: rCount,
      };
    });
  }

  // 'year': all 12 months of active planYear
  return PT_MONTHS.map((label, mIdx) => {
    const mm = String(mIdx + 1).padStart(2, '0');
    const mins = filteredSessions
      .filter(s => s.date.slice(5, 7) === mm)
      .reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
    const lCount = filteredLessons.filter(
      l => l.date.slice(5, 7) === mm && records[`lesson:${l.id}`]?.payload.status === 'Sim',
    ).length;
    const rCount = filteredLessons.filter(
      l => l.date.slice(5, 7) === mm && records[`lesson:${l.id}`]?.payload.readingStatus === 'Concluído',
    ).length;
    return {
      key: `${planYear}-${mm}`,
      label,
      hours: Math.round((mins / 60) * 10) / 10,
      lessons: lCount,
      readings: rCount,
    };
  });
}

export interface PlannedVsActualPoint {
  month: string;
  monthIndex: number;
  plannedMonthly: number;
  actualMonthly: number;
  plannedCumulative: number;
  actualCumulative: number;
  delta: number;
}

/**
 * 2. Gráfico de linha e área: evolução acumulada Realizado vs Planejado oficial (2027).
 */
export function buildPlannedVsActualSeries(
  lessons: MinimalCurriculumLesson[],
  records: Record<string, ProgressRecord>,
): PlannedVsActualPoint[] {
  let plannedCum = 0;
  let actualCum = 0;

  return PT_MONTHS.map((month, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    const inMonth = lessons.filter(l => l.date.slice(5, 7) === mm);
    const plannedMonthly = inMonth.length;
    const actualMonthly = inMonth.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
    plannedCum += plannedMonthly;
    actualCum += actualMonthly;
    return {
      month,
      monthIndex: idx,
      plannedMonthly,
      actualMonthly,
      plannedCumulative: plannedCum,
      actualCumulative: actualCum,
      delta: actualCum - plannedCum,
    };
  });
}

export interface DisciplineBreakdownItem {
  discipline: string;
  totalLessons: number;
  completedLessons: number;
  pendingLessons: number;
  percent: number;
  completedReadings: number;
  studyMinutes: number;
  totalBooks: number;
  completedBooks: number;
  totalAssignments: number;
  completedAssignments: number;
  nextLesson: { id: string; date: string; topic: string } | null;
  monthlyEvolution: Array<{ month: string; planned: number; completed: number }>;
}

/**
 * Compara nomes de disciplinas entre abas oficiais do planData.json (ex.: "Hermenêutica e exegese"
 * na aba Aulas 2027 vs. "Hermenêutica e exegese (jan–jun)" na aba Matérias e livros).
 */
export function matchesDiscipline(sourceDiscipline: string, targetDiscipline: string): boolean {
  const normalizeBase = (value: string) =>
    value
      .replace(/\s*\([^)]*\)\s*/g, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const a = normalizeBase(sourceDiscipline);
  const b = normalizeBase(targetDiscipline);
  if (!a || !b) return false;
  return a === b;
}

/**
 * 4. Progresso completo por disciplina (para gráfico horizontal + módulo Disciplinas).
 */
export function buildDisciplineBreakdown(params: {
  disciplines: string[];
  lessons: MinimalCurriculumLesson[];
  books: MinimalCurriculumBook[];
  assignments: MinimalCurriculumAssignment[];
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
}): DisciplineBreakdownItem[] {
  const { disciplines, lessons, books, assignments, records, studySessions } = params;
  return disciplines.map(discipline => {
    const dLessons = lessons.filter(l => matchesDiscipline(l.discipline, discipline));
    const completedLessons = dLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
    const pendingLessons = Math.max(0, dLessons.length - completedLessons);
    const percent = dLessons.length > 0 ? Math.round((completedLessons / dLessons.length) * 100) : 0;
    const completedReadings = dLessons.filter(
      l => records[`lesson:${l.id}`]?.payload.readingStatus === 'Concluído',
    ).length;
    const studyMinutes = studySessions
      .filter(s => matchesDiscipline(s.discipline || '', discipline))
      .reduce((sum, s) => sum + Math.max(0, s.durationMinutes || 0), 0);

    const dBooks = books.filter(b => matchesDiscipline(b.discipline, discipline));
    const completedBooks = dBooks.filter(b => {
      const p = records[`book:${b.id}`]?.payload;
      return p?.status === 'Concluído' || Number(p?.progressPercent ?? 0) >= 100;
    }).length;

    const dAssignments = assignments.filter(a => matchesDiscipline(a.discipline || '', discipline));
    const completedAssignments = dAssignments.filter(
      a => records[`assignment:${a.id}`]?.payload.status === 'Sim',
    ).length;

    const nextPending = dLessons.find(l => records[`lesson:${l.id}`]?.payload.status !== 'Sim') ?? dLessons[0];
    const nextLesson = nextPending
      ? { id: nextPending.id, date: nextPending.date, topic: nextPending.topic || 'Encontro programado' }
      : null;

    const monthlyEvolution = PT_MONTHS.map((month, idx) => {
      const mm = String(idx + 1).padStart(2, '0');
      const mLessons = dLessons.filter(l => l.date.slice(5, 7) === mm);
      const mDone = mLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
      return { month, planned: mLessons.length, completed: mDone };
    });

    return {
      discipline,
      totalLessons: dLessons.length,
      completedLessons,
      pendingLessons,
      percent,
      completedReadings,
      studyMinutes,
      totalBooks: dBooks.length,
      completedBooks,
      totalAssignments: dAssignments.length,
      completedAssignments,
      nextLesson,
      monthlyEvolution,
    };
  });
}

export interface DistributionSlice {
  name: string;
  value: number;
  unit: string;
}

/**
 * 5. Distribuição do tempo estudado por disciplina e por tipo de atividade.
 */
export function buildStudyDistribution(params: {
  studySessions: StudySessionRecord[];
  records: Record<string, ProgressRecord>;
}): {
  byDiscipline: DistributionSlice[];
  byActivity: DistributionSlice[];
  totalMinutes: number;
} {
  const { studySessions, records } = params;
  const discMap = new Map<string, number>();
  const modeMap: Record<string, number> = {
    Pomodoro: 0,
    'Estudo livre': 0,
    'Revisão': 0,
  };

  let totalMinutes = 0;
  studySessions.forEach(s => {
    const mins = Math.max(0, s.durationMinutes || 0);
    if (mins <= 0) return;
    totalMinutes += mins;
    const dName = s.discipline || 'Estudo geral';
    discMap.set(dName, (discMap.get(dName) ?? 0) + mins);
    if (s.mode === 'pomodoro') modeMap['Pomodoro'] += mins;
    else if (s.mode === 'revisao') modeMap['Revisão'] += mins;
    else modeMap['Estudo livre'] += mins;
  });

  const byDiscipline = [...discMap.entries()]
    .map(([name, value]) => ({ name, value, unit: 'min' }))
    .sort((a, b) => b.value - a.value);

  const lessonsDone = Object.values(records).filter(
    r => r.entityType === 'lesson' && r.payload.status === 'Sim',
  ).length;
  const devotionalsDone = Object.values(records).filter(
    r => r.entityType === 'devotional' && Boolean(r.payload.completed),
  ).length;

  const byActivity: DistributionSlice[] = [
    ...Object.entries(modeMap)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value, unit: 'min' })),
  ];

  // If no timed sessions exist yet, still reflect real activity counts when lessons/devotionals were completed
  if (byActivity.length === 0 && (lessonsDone > 0 || devotionalsDone > 0)) {
    if (lessonsDone > 0) byActivity.push({ name: 'Aulas concluídas', value: lessonsDone, unit: 'atividades' });
    if (devotionalsDone > 0) byActivity.push({ name: 'Devocionais', value: devotionalsDone, unit: 'atividades' });
  }

  return { byDiscipline, byActivity, totalMinutes };
}

export interface HeatmapDayCell {
  date: string;
  weekday: number;
  intensity: 0 | 1 | 2 | 3 | 4;
  lessonsCount: number;
  readingsCount: number;
  devotionalDone: boolean;
  studyMinutes: number;
  activities: string[];
}

/**
 * 6. Heatmap anual estilo GitHub (365 dias de 2027 ou ano de referência).
 */
export function buildAnnualHeatmap(params: {
  year: number;
  lessons: MinimalCurriculumLesson[];
  records: Record<string, ProgressRecord>;
  studySessions: StudySessionRecord[];
}): HeatmapDayCell[] {
  const { year, lessons, records, studySessions } = params;
  const map = new Map<
    string,
    { lessonsCount: number; readingsCount: number; devotionalDone: boolean; studyMinutes: number; activities: string[] }
  >();

  const ensure = (iso: string) => {
    let entry = map.get(iso);
    if (!entry) {
      entry = { lessonsCount: 0, readingsCount: 0, devotionalDone: false, studyMinutes: 0, activities: [] };
      map.set(iso, entry);
    }
    return entry;
  };

  studySessions.forEach(s => {
    const iso = s.date.slice(0, 10);
    if (!iso.startsWith(`${year}-`)) return;
    const mins = Math.max(0, s.durationMinutes || 0);
    if (mins <= 0) return;
    const e = ensure(iso);
    e.studyMinutes += mins;
    e.activities.push(`Sessão ${s.mode} (${mins} min)`);
  });

  const lessonById = new Map(lessons.map(l => [l.id, l]));
  Object.values(records).forEach(r => {
    if (r.entityType === 'lesson') {
      const lesson = lessonById.get(r.entityId);
      const iso = (lesson?.date || r.updatedAt || '').slice(0, 10);
      if (!iso.startsWith(`${year}-`)) return;
      if (r.payload.status === 'Sim') {
        const e = ensure(iso);
        e.lessonsCount += 1;
        e.activities.push(`Aula concluída: ${lesson?.topic || r.entityId}`);
      }
      if (r.payload.readingStatus === 'Concluído') {
        const e = ensure(iso);
        e.readingsCount += 1;
        e.activities.push('Leitura prescrita concluída');
      }
    } else if (r.entityType === 'devotional' && r.payload.completed) {
      const match = r.entityId.match(/(\d{4}-\d{2}-\d{2})/);
      const iso = (match?.[1] || r.updatedAt || '').slice(0, 10);
      if (!iso.startsWith(`${year}-`)) return;
      const e = ensure(iso);
      e.devotionalDone = true;
      e.activities.push('Devocional diário concluído');
    }
  });

  const start = new Date(Date.UTC(year, 0, 1, 12, 0, 0));
  const end = new Date(Date.UTC(year, 11, 31, 12, 0, 0));
  const cells: HeatmapDayCell[] = [];

  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const e = map.get(iso);
    const score = e
      ? e.lessonsCount * 2 + e.readingsCount + (e.devotionalDone ? 1 : 0) + Math.floor(e.studyMinutes / 25)
      : 0;
    const intensity: 0 | 1 | 2 | 3 | 4 =
      score <= 0 ? 0 : score === 1 ? 1 : score <= 3 ? 2 : score <= 5 ? 3 : 4;

    cells.push({
      date: iso,
      weekday: d.getUTCDay(),
      intensity,
      lessonsCount: e?.lessonsCount ?? 0,
      readingsCount: e?.readingsCount ?? 0,
      devotionalDone: e?.devotionalDone ?? false,
      studyMinutes: e?.studyMinutes ?? 0,
      activities: e?.activities ?? [],
    });
  }

  return cells;
}

export interface GradePoint {
  id: string;
  date: string;
  title: string;
  discipline: string;
  grade: number;
  runningAverage: number;
}

/**
 * 7. Gráfico de desempenho acadêmico: evolução das notas registradas (exclui não avaliadas).
 */
export function buildGradeEvolution(
  assignments: MinimalCurriculumAssignment[],
  records: Record<string, ProgressRecord>,
): { points: GradePoint[]; average: number | null } {
  const graded = assignments
    .map(a => {
      const raw = records[`assignment:${a.id}`]?.payload.grade;
      if (raw === null || raw === undefined || !Number.isFinite(Number(raw))) return null;
      return {
        id: a.id,
        date: a.date,
        title: a.title || a.id,
        discipline: a.discipline || 'Avaliação',
        grade: Number(raw),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  let runningSum = 0;
  const points: GradePoint[] = graded.map((item, idx) => {
    runningSum += item.grade;
    return {
      ...item,
      runningAverage: Math.round((runningSum / (idx + 1)) * 10) / 10,
    };
  });

  const average = points.length > 0 ? points[points.length - 1].runningAverage : null;
  return { points, average };
}

// Canonical PT-BR NT book prefixes for deterministic OT vs NT classification
const NT_BOOK_PREFIXES = [
  'mateus',
  'marcos',
  'lucas',
  'joão',
  'joao',
  'atos',
  'romanos',
  '1 coríntios',
  '1 corintios',
  '2 coríntios',
  '2 corintios',
  'gálatas',
  'galatas',
  'efésios',
  'efesios',
  'filipenses',
  'colossenses',
  '1 tessalonicenses',
  '2 tessalonicenses',
  '1 timóteo',
  '1 timoteo',
  '2 timóteo',
  '2 timoteo',
  'tito',
  'filemom',
  'hebreus',
  'tiago',
  '1 pedro',
  '2 pedro',
  '1 joão',
  '1 joao',
  '2 joão',
  '2 joao',
  '3 joão',
  '3 joao',
  'judas',
  'apocalipse',
];

export function classifyBiblicalTestament(readingText: string): 'AT' | 'NT' | 'AT+NT' {
  const segments = readingText
    .split(';')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  if (segments.length === 0) return 'AT';

  let hasAt = false;
  let hasNt = false;
  segments.forEach(seg => {
    const isNt = NT_BOOK_PREFIXES.some(prefix => seg.startsWith(prefix));
    if (isNt) hasNt = true;
    else hasAt = true;
  });

  if (hasAt && hasNt) return 'AT+NT';
  return hasNt ? 'NT' : 'AT';
}

export interface BiblicalReadingSummary {
  otUnitsTotal: number;
  otUnitsCompleted: number;
  ntUnitsTotal: number;
  ntUnitsCompleted: number;
  transitionUnitsTotal: number;
  transitionUnitsCompleted: number;
  totalUnits: number;
  completedUnits: number;
  otPercent: number;
  ntPercent: number;
  totalPercent: number;
  unitLabel: string;
}

/**
 * 8. Progresso de leitura bíblica anual separando Antigo Testamento e Novo Testamento
 * com transparência explícita da unidade (unidades diárias prescritas no plano canônico).
 */
export function buildBiblicalReadingProgress(
  devotionals: MinimalCurriculumDevotional[],
  records: Record<string, ProgressRecord>,
): BiblicalReadingSummary {
  let otUnitsTotal = 0;
  let otUnitsCompleted = 0;
  let ntUnitsTotal = 0;
  let ntUnitsCompleted = 0;
  let transitionUnitsTotal = 0;
  let transitionUnitsCompleted = 0;

  devotionals.forEach(d => {
    const cls = classifyBiblicalTestament(d.bibleReading || '');
    const done = Boolean(records[`devotional:${d.id}`]?.payload.completed);
    if (cls === 'AT') {
      otUnitsTotal += 1;
      if (done) otUnitsCompleted += 1;
    } else if (cls === 'NT') {
      ntUnitsTotal += 1;
      if (done) ntUnitsCompleted += 1;
    } else {
      transitionUnitsTotal += 1;
      if (done) transitionUnitsCompleted += 1;
    }
  });

  const totalUnits = devotionals.length;
  const completedUnits = otUnitsCompleted + ntUnitsCompleted + transitionUnitsCompleted;

  return {
    otUnitsTotal,
    otUnitsCompleted,
    ntUnitsTotal,
    ntUnitsCompleted,
    transitionUnitsTotal,
    transitionUnitsCompleted,
    totalUnits,
    completedUnits,
    otPercent: otUnitsTotal > 0 ? Math.round((otUnitsCompleted / otUnitsTotal) * 100) : 0,
    ntPercent: ntUnitsTotal > 0 ? Math.round((ntUnitsCompleted / ntUnitsTotal) * 100) : 0,
    totalPercent: totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0,
    unitLabel: 'unidades diárias prescritas de leitura bíblica canônica',
  };
}

/**
 * Retorna série de sparkline apenas quando há histórico real suficiente (>= minActivePoints).
 */
export function buildRealSparkline(values: number[], minActivePoints = 2): number[] | null {
  const activeCount = values.filter(v => v > 0).length;
  if (activeCount < minActivePoints) return null;
  return values;
}

export interface QuizQuestionItem {
  id: string;
  discipline: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/**
 * Gera simulados determinísticos exclusivamente a partir do conteúdo oficial do currículo.
 */
export function buildOfficialCurriculumQuiz(
  sourceLessons: Array<{
    id: string;
    discipline: string;
    topic: string;
    scripture: string;
    guidingQuestion: string;
  }>,
  disciplineFilter: string,
  count = 5,
): QuizQuestionItem[] {
  const pool =
    disciplineFilter === 'Todas'
      ? sourceLessons.filter(l => l.topic && l.scripture)
      : sourceLessons.filter(l => l.discipline === disciplineFilter && l.topic && l.scripture);

  if (pool.length < 4) return [];

  const step = Math.max(1, Math.floor(pool.length / count));
  const selected = pool.filter((_, idx) => idx % step === 0).slice(0, count);

  return selected.map((item, qIdx) => {
    const distractors: string[] = [];
    for (let offset = 1; distractors.length < 3 && offset < pool.length; offset++) {
      const candidate = pool[(qIdx * 3 + offset) % pool.length];
      if (candidate.id !== item.id && candidate.scripture !== item.scripture && !distractors.includes(candidate.scripture)) {
        distractors.push(candidate.scripture);
      }
    }
    const allOptions = [item.scripture, ...distractors];
    const rotateBy = qIdx % allOptions.length;
    const rotated = allOptions.map((_, i) => allOptions[(i + rotateBy) % allOptions.length]);
    const correctIndex = rotated.indexOf(item.scripture);

    return {
      id: `quiz-${item.id}`,
      discipline: item.discipline,
      prompt: `Qual texto bíblico-base fundamenta o encontro "${item.topic}" (${item.discipline})?`,
      options: rotated,
      correctIndex,
      explanation: item.guidingQuestion
        ? `Referência oficial: ${item.scripture}. Pergunta-guia: ${item.guidingQuestion}`
        : `Referência oficial do plano: ${item.scripture}.`,
    };
  });
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  recordCount: number;
  notesCount: number;
  journalCount: number;
  sessionsCount: number;
  flashcardsCount: number;
}

export function validateBackupEnvelope(raw: unknown): BackupValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Arquivo JSON inválido ou corrompido.'], recordCount: 0, notesCount: 0, journalCount: 0, sessionsCount: 0, flashcardsCount: 0 };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'plano-teologico-backup') {
    errors.push('Formato não reconhecido (esperado: plano-teologico-backup).');
  }
  if (!Array.isArray(obj.records)) {
    errors.push('Lista de registros de progresso ausente ou inválida.');
  } else {
    for (const r of obj.records as Array<Record<string, unknown>>) {
      const payload = r?.payload as Record<string, unknown> | undefined;
      if (payload && payload.grade !== undefined && payload.grade !== null) {
        const g = Number(payload.grade);
        if (!Number.isFinite(g) || g < 0 || g > 10) {
          errors.push(`Nota fora do intervalo permitido (0–10) no registro ${String(r?.entityId ?? '')}.`);
          break;
        }
      }
    }
  }

  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  const sessions = Array.isArray(obj.studySessions) ? (obj.studySessions as StudySessionRecord[]) : [];
  for (const s of sessions) {
    if (s?.date && !isoRegex.test(s.date)) {
      errors.push(`Data inválida em sessão de estudo: ${s.date}`);
      break;
    }
  }
  const journal = Array.isArray(obj.journal) ? (obj.journal as DevotionalJournalEntry[]) : [];
  for (const j of journal) {
    if (j?.date && !isoRegex.test(j.date)) {
      errors.push(`Data inválida no diário devocional: ${j.date}`);
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    recordCount: Array.isArray(obj.records) ? obj.records.length : 0,
    notesCount: Array.isArray(obj.notes) ? obj.notes.length : 0,
    journalCount: journal.length,
    sessionsCount: sessions.length,
    flashcardsCount: Array.isArray(obj.flashcards) ? obj.flashcards.length : 0,
  };
}

export function formatCsvReport(
  rows: Array<{ date: string; discipline: string; topic: string; status: string; readingStatus: string }>,
): string {
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = ['Data', 'Disciplina', 'Tópico', 'Status da Aula', 'Status da Leitura'].map(escape).join(',');
  const body = rows.map(r => [r.date, r.discipline, r.topic, r.status, r.readingStatus].map(escape).join(','));
  return [header, ...body].join('\n');
}

export function formatMarkdownSummary(params: {
  displayName: string;
  analytics: AnalyticsSnapshot;
  notes: TheologicalNote[];
  exportedAtIso: string;
}): string {
  const { displayName, analytics, notes, exportedAtIso } = params;
  const lines = [
    '# Plano Teológico 2027 — Relatório Pessoal de Estudos',
    '',
    `> **Aviso:** Registro pessoal não oficial gerado pelo aplicativo em ${exportedAtIso}.`,
    '',
    `- **Estudante:** ${displayName || 'Não informado'}`,
    `- **Encontros concluídos:** ${analytics.completedLessons}/${analytics.totalLessons} (${analytics.annualPercent}%)`,
    `- **Aulas regulares / Revisões:** ${analytics.completedRegularLessons}/${analytics.totalRegularLessons} aulas · ${analytics.completedReviews}/${analytics.totalReviews} revisões`,
    `- **Devocionais concluídos:** ${analytics.completedDevotionals}/${analytics.totalDevotionals} (${analytics.devotionalPercent}%)`,
    `- **Obras bibliográficas concluídas:** ${analytics.completedBooks}/${analytics.totalBooks}`,
    `- **Entregas concluídas:** ${analytics.completedAssignments}/${analytics.totalAssignments}`,
    `- **Média das avaliações registradas:** ${analytics.averageAssignmentGrade !== null ? analytics.averageAssignmentGrade.toFixed(1) : 'Sem notas registradas'}`,
    `- **Tempo acumulado em foco:** ${analytics.totalStudyHours}h`,
    `- **Sequência atual / Maior sequência:** ${analytics.studyStreakDays} dia(s) / ${analytics.longestStreakDays} dia(s)`,
    '',
    '## Caderno Teológico',
    '',
    ...(notes.length === 0
      ? ['_Nenhuma anotação registrada até o momento._']
      : notes.map(n => `### ${n.title} (${n.discipline})\n${n.scriptureRef ? `**Referência:** ${n.scriptureRef}\n\n` : ''}${n.content}\n`)),
  ];
  return lines.join('\n');
}
