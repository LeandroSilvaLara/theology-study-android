import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnnualHeatmap,
  buildBiblicalReadingProgress,
  buildDisciplineBreakdown,
  buildGradeEvolution,
  buildOfficialCurriculumQuiz,
  buildPeriodActivitySeries,
  buildPlannedVsActualSeries,
  buildRealSparkline,
  buildStudyDistribution,
  calculateSm2Review,
  classifyBiblicalTestament,
  computeRealAnalytics,
  formatCsvReport,
  formatMarkdownSummary,
  validateBackupEnvelope,
} from './studyEngines';

test('SM-2 spaced repetition follows standard interval progression and 1.3 ease floor', () => {
  const r1 = calculateSm2Review({ repetitions: 0, intervalDays: 0, easeFactor: 2.5 }, 4, '2027-01-10');
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 1);
  assert.equal(r1.dueDate, '2027-01-11');

  const r2 = calculateSm2Review(r1, 5, '2027-01-11');
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 6);
  assert.equal(r2.dueDate, '2027-01-17');

  const rFail = calculateSm2Review({ repetitions: 3, intervalDays: 14, easeFactor: 1.31 }, 1, '2027-01-17');
  assert.equal(rFail.repetitions, 0);
  assert.equal(rFail.intervalDays, 1);
  assert.equal(rFail.easeFactor, 1.3);
});

test('computeRealAnalytics returns exact zero state with pre-2027 countdown and zero overdue before start', () => {
  const snapshot = computeRealAnalytics({
    lessons: [
      { id: 'l1', date: '2027-01-01', discipline: 'Teologia bíblica e sistemática', type: 'Aula' },
      { id: 'l2', date: '2027-01-04', discipline: 'Teologia bíblica e sistemática', type: 'Revisão' },
    ],
    totalDevotionals: 365,
    assignments: [{ id: 'a1', date: '2027-02-01' }],
    books: [{ id: 'b1', discipline: 'Teologia bíblica e sistemática' }],
    records: {},
    studySessions: [],
    flashcards: [],
    quizAttempts: [],
    notes: [],
    todayIso: '2026-12-03',
  });

  assert.equal(snapshot.completedLessons, 0);
  assert.equal(snapshot.totalRegularLessons, 1);
  assert.equal(snapshot.totalReviews, 1);
  assert.equal(snapshot.annualPercent, 0);
  assert.equal(snapshot.totalStudyHours, 0);
  assert.equal(snapshot.studyStreakDays, 0);
  assert.equal(snapshot.longestStreakDays, 0);
  assert.equal(snapshot.averageQuizScore, null);
  assert.equal(snapshot.averageAssignmentGrade, null);
  assert.equal(snapshot.isPreStart, true);
  assert.equal(snapshot.daysUntilStart, 29);
  assert.equal(snapshot.overdueLessonsCount, 0);
  assert.equal(snapshot.overdueAssignmentsCount, 0);
  assert.equal(snapshot.achievements.every(a => !a.unlocked), true);
});

test('computeRealAnalytics calculates streak, longest streak, hours, ungraded-safe average, books, and unlocked achievements', () => {
  const snapshot = computeRealAnalytics({
    lessons: [
      { id: 'l1', date: '2027-01-01', discipline: 'Teologia', type: 'Aula' },
      { id: 'l2', date: '2027-01-02', discipline: 'Teologia', type: 'Revisão' },
    ],
    totalDevotionals: 365,
    assignments: [
      { id: 'a1', date: '2027-01-01', title: 'Prova 1' },
      { id: 'a2', date: '2027-01-02', title: 'Prova 2 (sem nota)' },
    ],
    books: [
      { id: 'b1', discipline: 'Teologia' },
      { id: 'b2', discipline: 'Teologia' },
    ],
    weeklyGoalMinutes: 90,
    records: {
      'lesson:l1': {
        key: 'guest:lesson:l1',
        scope: 'guest',
        entityType: 'lesson',
        entityId: 'l1',
        payload: { status: 'Sim', readingStatus: 'Concluído' },
        updatedAt: '2027-01-03T18:00:00Z',
      },
      'assignment:a1': {
        key: 'guest:assignment:a1',
        scope: 'guest',
        entityType: 'assignment',
        entityId: 'a1',
        payload: { status: 'Sim', grade: 9.0 },
        updatedAt: '2027-01-01T18:00:00Z',
      },
      'assignment:a2': {
        key: 'guest:assignment:a2',
        scope: 'guest',
        entityType: 'assignment',
        entityId: 'a2',
        payload: { status: 'Não', grade: null },
        updatedAt: '2027-01-02T18:00:00Z',
      },
      'book:b1': {
        key: 'guest:book:b1',
        scope: 'guest',
        entityType: 'book',
        entityId: 'b1',
        payload: { status: 'Concluído', progressPercent: 100 },
        updatedAt: '2027-01-02T14:00:00Z',
      },
      'book:b2': {
        key: 'guest:book:b2',
        scope: 'guest',
        entityType: 'book',
        entityId: 'b2',
        payload: { status: 'Em andamento', progressPercent: 45 },
        updatedAt: '2027-01-03T14:00:00Z',
      },
    },
    studySessions: [
      { id: 's1', scope: 'guest', date: '2027-01-02', durationMinutes: 30, mode: 'pomodoro', discipline: 'Teologia', completedAt: '2027-01-02T10:00:00Z' },
      { id: 's2', scope: 'guest', date: '2027-01-03', durationMinutes: 60, mode: 'pomodoro', discipline: 'Teologia', completedAt: '2027-01-03T10:00:00Z' },
    ],
    flashcards: [
      { id: 'f1', scope: 'guest', front: 'Q', back: 'A', discipline: 'Teologia', repetitions: 1, intervalDays: 1, easeFactor: 2.5, dueDate: '2027-01-03', updatedAt: '2027-01-02T10:00:00Z' },
    ],
    quizAttempts: [
      { id: 'q1', scope: 'guest', discipline: 'Teologia', totalQuestions: 5, correctAnswers: 4, scorePercent: 80, completedAt: '2027-01-03T11:00:00Z' },
    ],
    notes: [],
    todayIso: '2027-01-03',
  });

  assert.equal(snapshot.completedLessons, 1);
  assert.equal(snapshot.completedRegularLessons, 1);
  assert.equal(snapshot.completedReviews, 0);
  assert.equal(snapshot.completedBooks, 1);
  assert.equal(snapshot.inProgressBooks, 1);
  assert.equal(snapshot.annualPercent, 50);
  assert.equal(snapshot.totalStudyMinutes, 90);
  assert.equal(snapshot.totalStudyHours, 1.5);
  assert.equal(snapshot.weeklyGoalPercent, 100);
  assert.equal(snapshot.studyStreakDays, 3);
  assert.equal(snapshot.longestStreakDays, 3);
  assert.equal(snapshot.overdueLessonsCount, 1);
  assert.equal(snapshot.overdueAssignmentsCount, 1);
  assert.equal(snapshot.dueFlashcardsCount, 1);
  assert.equal(snapshot.averageQuizScore, 80);
  // Ungraded assignment a2 must NOT pull average down to 4.5!
  assert.equal(snapshot.gradedAssignmentsCount, 1);
  assert.equal(snapshot.averageAssignmentGrade, 9.0);
  assert.equal(snapshot.achievements.find(a => a.id === 'first-lesson')?.unlocked, true);
  assert.equal(snapshot.achievements.find(a => a.id === 'first-book')?.unlocked, true);
  assert.equal(snapshot.achievements.find(a => a.id === 'first-assignment')?.unlocked, true);
  assert.equal(snapshot.achievements.find(a => a.id === 'weekly-goal')?.unlocked, true);
});

test('chart builders generate accurate planned vs actual, heatmap (365d), biblical OT/NT split, grades, and sparkline gate', () => {
  const lessons = [
    { id: 'l1', date: '2027-01-05', discipline: 'Grego bíblico', topic: 'Alfabeto' },
    { id: 'l2', date: '2027-02-10', discipline: 'Hebraico bíblico', topic: 'Consoantes' },
  ];
  const records = {
    'lesson:l1': {
      key: 'guest:lesson:l1',
      scope: 'guest',
      entityType: 'lesson' as const,
      entityId: 'l1',
      payload: { status: 'Sim', readingStatus: 'Concluído' },
      updatedAt: '2027-01-05T20:00:00Z',
    },
    'devotional:d1': {
      key: 'guest:devotional:d1',
      scope: 'guest',
      entityType: 'devotional' as const,
      entityId: 'devotional-2027-01-01-1',
      payload: { completed: true },
      updatedAt: '2027-01-01T08:00:00Z',
    },
    'assignment:a1': {
      key: 'guest:assignment:a1',
      scope: 'guest',
      entityType: 'assignment' as const,
      entityId: 'a1',
      payload: { status: 'Sim', grade: 8.5 },
      updatedAt: '2027-02-01T10:00:00Z',
    },
  };
  const sessions = [
    { id: 's1', scope: 'guest', date: '2027-01-05', durationMinutes: 45, mode: 'pomodoro' as const, discipline: 'Grego bíblico', completedAt: '2027-01-05T19:00:00Z' },
  ];

  const pva = buildPlannedVsActualSeries(lessons, records);
  assert.equal(pva.length, 12);
  assert.equal(pva[0].plannedCumulative, 1);
  assert.equal(pva[0].actualCumulative, 1);
  assert.equal(pva[1].plannedCumulative, 2);
  assert.equal(pva[1].actualCumulative, 1);

  const period7d = buildPeriodActivitySeries({
    period: '7d',
    lessons,
    records,
    studySessions: sessions,
    todayIso: '2027-01-06',
  });
  assert.equal(period7d.length, 7);
  assert.equal(period7d.find(p => p.key === '2027-01-05')?.lessons, 1);

  const heatmap = buildAnnualHeatmap({ year: 2027, lessons, records, studySessions: sessions });
  assert.equal(heatmap.length, 365);
  assert.ok((heatmap.find(d => d.date === '2027-01-05')?.intensity ?? 0) >= 2);

  const breakdown = buildDisciplineBreakdown({
    disciplines: ['Grego bíblico', 'Hebraico bíblico'],
    lessons,
    books: [{ id: 'b1', discipline: 'Grego bíblico' }],
    assignments: [{ id: 'a1', date: '2027-02-01', discipline: 'Grego bíblico', title: 'Ficha' }],
    records,
    studySessions: sessions,
  });
  assert.equal(breakdown[0].percent, 100);
  assert.equal(breakdown[1].percent, 0);

  const dist = buildStudyDistribution({ studySessions: sessions, records });
  assert.equal(dist.totalMinutes, 45);
  assert.equal(dist.byDiscipline[0].name, 'Grego bíblico');

  const grades = buildGradeEvolution(
    [
      { id: 'a1', date: '2027-02-01', discipline: 'Grego bíblico', title: 'Ficha 1' },
      { id: 'a2', date: '2027-03-01', discipline: 'Grego bíblico', title: 'Ficha 2' },
    ],
    records,
  );
  assert.equal(grades.points.length, 1);
  assert.equal(grades.average, 8.5);

  assert.equal(classifyBiblicalTestament('Gênesis 1–3'), 'AT');
  assert.equal(classifyBiblicalTestament('Malaquias 4; Mateus 1–2'), 'AT+NT');
  assert.equal(classifyBiblicalTestament('Apocalipse 19–22'), 'NT');

  const bible = buildBiblicalReadingProgress(
    [
      { id: 'd1', date: '2027-01-01', bibleReading: 'Gênesis 1–3' },
      { id: 'd2', date: '2027-10-12', bibleReading: 'Malaquias 4; Mateus 1–2' },
      { id: 'd3', date: '2027-12-31', bibleReading: 'Apocalipse 19–22' },
    ],
    {
      'devotional:d1': records['devotional:d1'],
    },
  );
  assert.equal(bible.otUnitsTotal, 1);
  assert.equal(bible.otUnitsCompleted, 1);
  assert.equal(bible.transitionUnitsTotal, 1);
  assert.equal(bible.ntUnitsTotal, 1);
  assert.equal(bible.totalUnits, 3);

  assert.equal(buildRealSparkline([0, 0, 1, 0]), null);
  assert.deepEqual(buildRealSparkline([0, 1, 2, 0]), [0, 1, 2, 0]);
});

test('backup preflight validator rejects malformed grades and invalid ISO dates', () => {
  const badGrade = validateBackupEnvelope({
    format: 'plano-teologico-backup',
    records: [{ entityId: 'a1', payload: { grade: 12 } }],
  });
  assert.equal(badGrade.valid, false);

  const badDate = validateBackupEnvelope({
    format: 'plano-teologico-backup',
    records: [],
    studySessions: [{ date: '03/01/2027' }],
  });
  assert.equal(badDate.valid, false);

  const valid = validateBackupEnvelope({
    format: 'plano-teologico-backup',
    records: [{ entityId: 'a1', payload: { grade: 9.5 } }],
    studySessions: [{ date: '2027-01-03' }],
    journal: [{ date: '2027-01-03' }],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.recordCount, 1);
});

test('official curriculum quiz builder and CSV/Markdown exporters format valid output', () => {
  const quiz = buildOfficialCurriculumQuiz(
    [
      { id: '1', discipline: 'Hermenêutica', topic: 'Tópico 1', scripture: 'Rm 1:1', guidingQuestion: 'Q1' },
      { id: '2', discipline: 'Hermenêutica', topic: 'Tópico 2', scripture: 'Rm 2:1', guidingQuestion: 'Q2' },
      { id: '3', discipline: 'Hermenêutica', topic: 'Tópico 3', scripture: 'Rm 3:1', guidingQuestion: 'Q3' },
      { id: '4', discipline: 'Hermenêutica', topic: 'Tópico 4', scripture: 'Rm 4:1', guidingQuestion: 'Q4' },
    ],
    'Todas',
    3,
  );
  assert.equal(quiz.length, 3);
  assert.equal(quiz[0].options.length, 4);
  assert.ok(quiz[0].correctIndex >= 0 && quiz[0].correctIndex < 4);

  const csv = formatCsvReport([
    { date: '2027-01-01', discipline: 'Teologia', topic: 'Introdução "Geral"', status: 'Sim', readingStatus: 'Concluído' },
  ]);
  assert.ok(csv.includes('"Introdução ""Geral"""'));

  const md = formatMarkdownSummary({
    displayName: 'Estudante',
    analytics: computeRealAnalytics({
      lessons: [],
      totalDevotionals: 365,
      assignments: [],
      records: {},
      studySessions: [],
      flashcards: [],
      quizAttempts: [],
      notes: [],
      todayIso: '2027-01-01',
    }),
    notes: [],
    exportedAtIso: '2027-01-01',
  });
  assert.ok(md.includes('Plano Teológico 2027'));
  assert.ok(md.includes('Registro pessoal não oficial'));
});
