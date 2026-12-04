import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDuplicatedPlanBundle,
  buildOfficial2027Subjects,
  buildUnifiedLibraryCatalog,
  computeBackoffMs,
  computeBookReadingPercent,
  createOfficial2027Plan,
  detectDuplicateBooks,
  resolvePlanScopedRecords,
  resolvePlanScopedSessions,
  resolveSyncConflict,
  shiftIsoDateToYear,
  validateBookFormInput,
  validateSafeHttpUrl,
} from './planEngine';
import { computeRealAnalytics } from './studyEngines';
import { OFFICIAL_PLAN_2027_ID, type BookRecord, type ProgressRecord, type StudySessionRecord, type SubjectBookCrossRef } from './db';

test('RF03: shiftIsoDateToYear supports keep_month_day (including leap year safety), preserve_weekdays, and clear_dates', () => {
  assert.equal(shiftIsoDateToYear('2027-03-15', 2028, 'keep_month_day'), '2028-03-15');
  assert.equal(shiftIsoDateToYear('2028-02-29', 2029, 'keep_month_day'), '2029-02-28');
  assert.equal(shiftIsoDateToYear('2027-03-15', 2028, 'clear_dates'), '');

  const preserved = shiftIsoDateToYear('2027-03-15', 2028, 'preserve_weekdays');
  assert.ok(preserved.startsWith('2028-'));
  const srcDow = new Date('2027-03-15T12:00:00Z').getUTCDay();
  const dstDow = new Date(`${preserved}T12:00:00Z`).getUTCDay();
  assert.equal(dstDow, srcDow, 'preserve_weekdays must keep exact day of week');
});

test('RF03: duplicating a plan clones selected structure while NEVER copying completion progress or grades', () => {
  const officialSubjects = buildOfficial2027Subjects('local', ['Teologia Sistemática', 'Hermenêutica']);
  const sourceLink: SubjectBookCrossRef = {
    id: 'link-1',
    scope: 'local',
    academicPlanId: OFFICIAL_PLAN_2027_ID,
    subjectId: officialSubjects[0].id,
    bookId: 'book-1',
    readingOrder: 1,
    priority: 'alta',
    readingType: 'obrigatoria',
    prescribedChapters: 'Caps. 1-4',
    prescribedPages: '1-90',
    dueDate: '2027-05-10',
    academicNotes: 'Leitura base',
    readingGoal: 'Concluir antes da prova',
    prescribedCompleted: true,
    prescribedProgressPercent: 100,
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-02-01T00:00:00Z',
    version: 3,
    deletedAt: null,
  };

  const bundle = buildDuplicatedPlanBundle({
    scope: 'local',
    year: 2028,
    title: 'Plano Teológico 2028',
    description: 'Ano letivo seguinte',
    startDate: '2028-01-01',
    endDate: '2028-12-31',
    weeklyHoursGoal: 8,
    weeklyLessonsGoal: 4,
    sourcePlanId: OFFICIAL_PLAN_2027_ID,
    origin: 'duplicated',
    copySubjects: true,
    copyBibliography: true,
    copyLessons: true,
    copyAssignments: true,
    copyDevotionals: false,
    copyGoals: true,
    dateStrategy: 'keep_month_day',
    sourceSubjects: officialSubjects,
    sourceSubjectBooks: [sourceLink],
    sourceLessons: [
      {
        subjectId: officialSubjects[0].id,
        disciplineName: 'Teologia Sistemática',
        title: 'Doutrina da Escritura',
        date: '2027-02-10',
        timeSlot: '19:30–21:00',
        durationMinutes: 90,
        lessonType: 'Aula',
        description: 'Introdução',
        objectives: 'Compreender inspiração',
        scriptureRef: '2Tm 3:16',
        prescribedReading: 'Cap. 1',
        guidingQuestion: 'O que é inspiração plenária?',
      },
    ],
    sourceAssignments: [
      {
        subjectId: officialSubjects[0].id,
        disciplineName: 'Teologia Sistemática',
        title: 'Ensaio 1',
        date: '2027-06-20',
        weight: '20%',
        description: 'Ensaio dissertativo',
      },
    ],
  });

  assert.equal(bundle.plan.year, 2028);
  assert.equal(bundle.plan.includeOfficialDevotionals, false);
  assert.equal(bundle.subjects.length, 2);
  assert.notEqual(bundle.subjects[0].id, officialSubjects[0].id);
  assert.equal(bundle.subjects[0].academicPlanId, bundle.plan.id);
  assert.equal(bundle.subjectBooks.length, 1);
  assert.equal(bundle.subjectBooks[0].prescribedCompleted, false, 'Must reset prescribedCompleted on duplicate');
  assert.equal(bundle.subjectBooks[0].prescribedProgressPercent, 0, 'Must reset prescribedProgressPercent on duplicate');
  assert.equal(bundle.subjectBooks[0].dueDate, '2028-05-10');
  assert.equal(bundle.lessons.length, 1);
  assert.equal(bundle.lessons[0].date, '2028-02-10');
  assert.equal(bundle.assignments.length, 1);
  assert.equal(bundle.assignments[0].date, '2028-06-20');
});

test('RF03 & Section 11: dynamic denominators calculate real custom plan progress without hardcoded 261/365/38 or NaN', () => {
  // Custom 2028 plan with 1 subject and 4 custom lessons, 1 completed -> exactly 25%
  const customLessons = [
    { id: 'c1', date: '2028-02-01', discipline: 'Psicologia Pastoral', type: 'Aula' },
    { id: 'c2', date: '2028-02-08', discipline: 'Psicologia Pastoral', type: 'Aula' },
    { id: 'c3', date: '2028-02-15', discipline: 'Psicologia Pastoral', type: 'Aula' },
    { id: 'c4', date: '2028-02-22', discipline: 'Psicologia Pastoral', type: 'Aula' },
  ];
  const records: Record<string, ProgressRecord> = {
    'lesson:c1': {
      key: 'local:plan-2028:lesson:c1',
      scope: 'local',
      academicPlanId: 'plan-2028',
      entityType: 'lesson',
      entityId: 'c1',
      payload: { status: 'Sim' },
      updatedAt: '2028-02-01T20:00:00Z',
    },
  };

  const analytics = computeRealAnalytics({
    lessons: customLessons,
    totalDevotionals: 0,
    devotionalIds: [],
    assignments: [],
    books: [],
    records,
    studySessions: [],
    flashcards: [],
    quizAttempts: [],
    notes: [],
    planYear: 2028,
    planStartDate: '2028-01-01',
    todayIso: '2028-02-10',
    weeklyGoalMinutes: 240,
  });

  assert.equal(analytics.totalLessons, 4);
  assert.equal(analytics.completedLessons, 1);
  assert.equal(analytics.annualPercent, 25);
  assert.equal(analytics.totalDevotionals, 0);
  assert.equal(analytics.completedDevotionals, 0);
  assert.equal(Number.isNaN(analytics.annualPercent), false);

  // Empty plan (0 lessons, 0 devotionals, 0 sessions) must never produce NaN
  const emptyAnalytics = computeRealAnalytics({
    lessons: [],
    totalDevotionals: 0,
    devotionalIds: [],
    assignments: [],
    books: [],
    records: {},
    studySessions: [],
    flashcards: [],
    quizAttempts: [],
    notes: [],
    planYear: 2028,
    planStartDate: '2028-01-01',
    todayIso: '2028-01-15',
    weeklyGoalMinutes: 0,
  });

  assert.equal(emptyAnalytics.totalLessons, 0);
  assert.equal(emptyAnalytics.annualPercent, 0);
  assert.equal(emptyAnalytics.totalStudyMinutes, 0);
  assert.equal(Number.isNaN(emptyAnalytics.annualPercent), false);
});

test('RF03: plan-scoped records and sessions strictly isolate 2027 official plan from 2028 custom plan while sharing global book status', () => {
  const allRecords: ProgressRecord[] = [
    {
      key: 'local:plan-official-2027:lesson:l1',
      scope: 'local',
      academicPlanId: OFFICIAL_PLAN_2027_ID,
      entityType: 'lesson',
      entityId: 'l1',
      payload: { completed: true },
      updatedAt: '2027-01-10T00:00:00Z',
    },
    {
      key: 'local:plan-2028:lesson:c1',
      scope: 'local',
      academicPlanId: 'plan-2028',
      entityType: 'lesson',
      entityId: 'c1',
      payload: { completed: true },
      updatedAt: '2028-01-10T00:00:00Z',
    },
    {
      key: 'local:book:b1',
      scope: 'local',
      entityType: 'book',
      entityId: 'b1',
      payload: { status: 'Em leitura' },
      updatedAt: '2027-03-01T00:00:00Z',
    },
  ];

  const scoped2027 = resolvePlanScopedRecords(allRecords, OFFICIAL_PLAN_2027_ID);
  assert.ok(scoped2027['lesson:l1']);
  assert.equal(scoped2027['lesson:c1'], undefined);
  assert.ok(scoped2027['book:b1']);

  const scoped2028 = resolvePlanScopedRecords(allRecords, 'plan-2028');
  assert.equal(scoped2028['lesson:l1'], undefined);
  assert.ok(scoped2028['lesson:c1']);
  assert.ok(scoped2028['book:b1']);

  const sessions: StudySessionRecord[] = [
    { id: 's1', scope: 'local', academicPlanId: OFFICIAL_PLAN_2027_ID, discipline: 'Grego I', date: '2027-01-10', durationMinutes: 30, mode: 'pomodoro', completedAt: '2027-01-10T10:30:00Z' },
    { id: 's2', scope: 'local', academicPlanId: 'plan-2028', discipline: 'Psicologia Pastoral', date: '2028-01-10', durationMinutes: 60, mode: 'livre', completedAt: '2028-01-10T11:00:00Z' },
  ];
  assert.equal(resolvePlanScopedSessions(sessions, 'plan-2028').length, 1);
  assert.equal(resolvePlanScopedSessions(sessions, 'plan-2028')[0].id, 's2');
});

test('RF05: book validation blocks empty required fields, invalid pages/ISBN, and unsafe javascript:/data: URLs', () => {
  const missingReq = validateBookFormInput({ title: '  ', author: '' });
  assert.equal(missingReq.valid, false);
  assert.equal(missingReq.errors.length, 2);

  const badPages = validateBookFormInput({ title: 'Aconselhamento', author: 'Autor', totalPages: 200, pagesRead: 250 });
  assert.equal(badPages.valid, false);
  assert.ok(badPages.errors.some(e => e.includes('ultrapassar')));

  const badIsbn = validateBookFormInput({ title: 'Aconselhamento', author: 'Autor', isbn: '12345' });
  assert.equal(badIsbn.valid, false);

  const xssUrl = validateSafeHttpUrl('javascript:alert(1)');
  assert.equal(xssUrl.valid, false);
  const dataUrl = validateSafeHttpUrl('data:text/html,<script>alert(1)</script>');
  assert.equal(dataUrl.valid, false);

  const goodBook = validateBookFormInput({
    title: 'Aconselhamento Bíblico',
    author: 'Jay Adams',
    publicationYear: 2020,
    totalPages: 320,
    pagesRead: 80,
    isbn: '978-85-275-0123-4',
    coverUrl: 'https://example.org/cover.jpg',
    referenceUrl: 'https://example.org/book',
  });
  assert.equal(goodBook.valid, true);
  assert.equal(goodBook.errors.length, 0);
});

test('RF05: duplicate detection catches ISBN and normalized title+author matches', () => {
  const catalog = [
    { id: 'b1', title: 'Teologia Sistemática', author: 'Wayne Grudem', isbn: '9788527502658', origin: 'official' as const },
  ];
  const byTitle = detectDuplicateBooks({ title: 'teologia sistematica', author: 'Wayne Grudem' }, catalog);
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].reason, 'title_author');

  const byIsbn = detectDuplicateBooks({ title: 'Edição Revisada', author: 'Grudem', isbn: '978-85-275-0265-8' }, catalog);
  assert.equal(byIsbn.length, 1);
  assert.equal(byIsbn[0].reason, 'isbn');
});

test('RF05: honest reading percent returns null when in reading state without pages/chapters and exact % when calculable', () => {
  assert.equal(computeBookReadingPercent({ readingStatus: 'Em leitura', totalPages: null, pagesRead: null }), null);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Em leitura', totalPages: 400, pagesRead: 100 }), 25);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Em leitura', chapters: ['C1', 'C2', 'C3', 'C4'], chaptersCompleted: 2 }), 50);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Concluído' }), 100);
  assert.equal(computeBookReadingPercent({ readingStatus: 'Não iniciado' }), 0);
});

test('RF05: buildUnifiedLibraryCatalog merges official planData.json fields and custom books cleanly', () => {
  const officialBooks = [
    {
      id: 'off-1',
      Livro: 'Institutas da Religião Cristã',
      'Autor(es)': 'João Calvino',
      'Editora (edição localizada)': 'Cultura Cristã',
      Matéria: 'Teologia Sistemática',
      'Função no percurso': 'Obra clássica',
    },
  ];
  const customBook: BookRecord = {
    id: 'cust-1',
    scope: 'local',
    title: 'Cuidado da Alma',
    author: 'Ed Welch',
    publisher: 'Fiel',
    edition: '1ª',
    publicationYear: 2021,
    isbn: '',
    totalPages: 240,
    pagesRead: 120,
    language: 'Português',
    category: 'Psicologia Pastoral',
    description: '',
    coverUrl: '',
    referenceUrl: '',
    notes: '',
    chapters: [],
    readingStatus: 'Em andamento',
    chaptersCompleted: 0,
    readingHistory: [],
    favorite: true,
    archived: false,
    origin: 'custom',
    officialBookId: null,
    createdAt: '2028-01-01T00:00:00Z',
    updatedAt: '2028-01-01T00:00:00Z',
    version: 1,
    deletedAt: null,
  };

  const unified = buildUnifiedLibraryCatalog({
    officialBooks,
    customBooks: [customBook],
    records: {},
    favoriteBookIds: new Set(),
  });

  assert.equal(unified.length, 2);
  const customItem = unified.find(b => b.id === 'cust-1')!;
  assert.equal(customItem.readingPercent, 50);
  assert.equal(customItem.isOfficial, false);

  const officialItem = unified.find(b => b.id === 'off-1')!;
  assert.equal(officialItem.title, 'Institutas da Religião Cristã');
  assert.equal(officialItem.author, 'João Calvino');
  assert.equal(officialItem.publisher, 'Cultura Cristã');
  assert.equal(officialItem.isOfficial, true);
});

test('RF02: Outbox exponential backoff and deterministic version/timestamp conflict resolution', () => {
  assert.equal(computeBackoffMs(0), 5_000);
  assert.equal(computeBackoffMs(1), 10_000);
  assert.equal(computeBackoffMs(2), 20_000);
  assert.equal(computeBackoffMs(20), 1_800_000);

  const remoteWinsVersion = resolveSyncConflict(
    { id: '1', version: 2, updatedAt: '2028-01-02T10:00:00Z' },
    { id: '1', version: 3, updatedAt: '2028-01-02T09:00:00Z' },
  );
  assert.equal(remoteWinsVersion?.winner, 'remote');

  const localWinsTimestamp = resolveSyncConflict(
    { id: '1', version: 2, updatedAt: '2028-01-02T12:00:00Z' },
    { id: '1', version: 2, updatedAt: '2028-01-02T11:00:00Z' },
  );
  assert.equal(localWinsTimestamp?.winner, 'local');

  const official = createOfficial2027Plan('local');
  assert.equal(official.id, OFFICIAL_PLAN_2027_ID);
  assert.equal(official.year, 2027);
});
