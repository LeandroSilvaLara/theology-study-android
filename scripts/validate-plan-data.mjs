import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, '../src/data/planData.json');
const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
const sheets = plan.sheets;
const failures = [];
const excelDate = value => {
  if (typeof value === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.round(value * 86400000)).toISOString().slice(0, 10);
  if (typeof value === 'string') return value.slice(0, 10);
  return null;
};
const nonEmpty = rows => rows.filter(row => row?.some(value => value !== null && value !== undefined && value !== ''));
const lessons = nonEmpty(sheets['Aulas 2027'] ?? []).slice(1).filter(row => excelDate(row[0]));
const devotionals = nonEmpty(sheets['Devocional 2027'] ?? []).slice(1).filter(row => excelDate(row[0]));
const books = nonEmpty(sheets['Matérias e livros'] ?? []).slice(1);
const assignments = nonEmpty(sheets['Entregas'] ?? []).slice(1).filter(row => excelDate(row[0]));
const indexRows = sheets['Índices dos livros'] ?? [];
let indexHeadersFound = false;
let indexes = 0;
for (const row of indexRows) {
  if (row?.[0] === 'Disciplina' && row?.[1] === 'Livro / autor') { indexHeadersFound = true; continue; }
  if (indexHeadersFound && row?.[0] && row?.[1]) indexes++;
}
const lessonDates = lessons.map(row => excelDate(row[0]));
const devotionalDates = devotionals.map(row => excelDate(row[0]));
const weekday = date => {
  const n = new Date(`${date}T12:00:00Z`).getUTCDay();
  return n >= 1 && n <= 5;
};
const types = lessons.reduce((acc, row) => { acc[row[5]] = (acc[row[5]] ?? 0) + 1; return acc; }, {});
const expectedWeekdays = [];
for (let d = new Date('2027-01-01T12:00:00Z'); d <= new Date('2027-12-31T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
  const iso = d.toISOString().slice(0, 10);
  if (weekday(iso)) expectedWeekdays.push(iso);
}
if (lessons.length !== 261) failures.push(`Esperados 261 encontros; encontrados ${lessons.length}.`);
if (types.Aula !== 241 || types['Revisão'] !== 20) failures.push(`Tipos de encontros inesperados: ${JSON.stringify(types)}.`);
if (JSON.stringify(lessonDates) !== JSON.stringify(expectedWeekdays)) failures.push('O calendário de aulas não contém todas as datas de segunda a sexta, sem lacunas.');
if (devotionals.length !== 365) failures.push(`Esperados 365 devocionais; encontrados ${devotionals.length}.`);
if (devotionalDates[0] !== '2027-01-01' || devotionalDates.at(-1) !== '2027-12-31') failures.push('O intervalo dos devocionais não corresponde a 01/01/2027–31/12/2027.');
if (books.length !== 109) failures.push(`Esperados 109 registros bibliográficos; encontrados ${books.length}.`);
if (assignments.length !== 38) failures.push(`Esperadas 38 entregas/avaliações; encontradas ${assignments.length}.`);
if (indexes !== 225) failures.push(`Esperadas 225 unidades de índice; encontradas ${indexes}.`);
if ('Biblioteca Kindle' in sheets || 'Livros físicos' in sheets) failures.push('Inventário pessoal foi encontrado no conteúdo público.');
if (failures.length) {
  console.error('VALIDAÇÃO REPROVADA');
  failures.forEach(item => console.error(`- ${item}`));
  process.exit(1);
}
console.log('VALIDAÇÃO APROVADA');
console.log(JSON.stringify({
  source: plan.sourceFile,
  lessons: lessons.length,
  regularLessons: types.Aula,
  reviewLessons: types['Revisão'],
  firstLesson: lessonDates[0],
  lastLesson: lessonDates.at(-1),
  weekdaysChecked: expectedWeekdays.length,
  devotionals: devotionals.length,
  books: books.length,
  assignments: assignments.length,
  indexUnits: indexes,
  personalInventorySheetsExcluded: true,
}, null, 2));
