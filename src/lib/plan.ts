import rawPlan from '../data/planData.json';

type RawPlan = { sourceFile: string; sourceWorkbookVersion: string; dataPolicy: string; sheets: Record<string, unknown[][]> };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
const workbook = rawPlan as RawPlan;
export const sourceInfo = {
  file: workbook.sourceFile,
  version: workbook.sourceWorkbookVersion,
  policy: workbook.dataPolicy,
};
export const rawSheets = workbook.sheets;

function clean(v: unknown): unknown {
  if (v === undefined || v === '') return null;
  return v;
}
function excelDate(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(v * 86400000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (typeof v === 'string') {
    const iso = v.match(/^\d{4}-\d{2}-\d{2}/);
    if (iso) return iso[0];
    const br = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  }
  return null;
}
function rowObjects(sheetName: string, headerRow = 0, startRow?: number): Row[] {
  const rows = rawSheets[sheetName] ?? [];
  const headers = (rows[headerRow] ?? []).map(h => String(h ?? '').trim());
  const start = startRow ?? headerRow + 1;
  return rows.slice(start).filter(r => r.some(v => v !== null && v !== undefined && v !== '')).map((r) => {
    const o: Row = {};
    headers.forEach((h, i) => { if (h) o[h] = clean(r[i]); });
    return o;
  });
}

export const lessons = rowObjects('Aulas 2027').filter(r => excelDate(r['Data']) !== null).map((r, i) => ({
  ...r,
  id: `lesson-${excelDate(r['Data'])}-${i + 1}`,
  date: excelDate(r['Data'])!,
  dateLabel: String(r['Data'] ?? ''),
})) as Array<Row & { id: string; date: string; dateLabel: string }>;

export const devotionals = rowObjects('Devocional 2027').filter(r => excelDate(r['Data']) !== null).map((r, i) => ({
  ...r,
  id: `devotional-${excelDate(r['Data'])}-${i + 1}`,
  date: excelDate(r['Data'])!,
})) as Array<Row & { id: string; date: string }>;

export const books = rowObjects('Matérias e livros').map((r, i) => ({ ...r, id: `book-${i + 1}` })) as Array<Row & { id: string }>;
export const assignments = rowObjects('Entregas').filter(r => excelDate(r['Data']) !== null).map((r, i) => ({
  ...r,
  id: `assignment-${excelDate(r['Data'])}-${i + 1}`,
  date: excelDate(r['Data'])!,
})) as Array<Row & { id: string; date: string }>;
export const acquisitions = rowObjects('Livros a adquirir').filter(r => r['Livro']);
export const weeklyGrid = rowObjects('Grade semanal');
export const methodSources = rowObjects('Método e fontes');
export const models = rawSheets['Modelos'] ?? [];
export const modelSections = (() => {
  const rows = models;
  const sections: Array<{ title: string; rows: Array<{ label: string; description: string | null }> }> = [];
  let current: { title: string; rows: Array<{ label: string; description: string | null }> } | null = null;
  for (const row of rows) {
    const label = String(row?.[1] ?? '').trim();
    const description = row?.[2] == null ? null : String(row[2]);
    if (!label) continue;
    if (/^\d+\./.test(label)) {
      current = { title: label, rows: [] };
      sections.push(current);
    } else if (current && !['Modelos de trabalho'].includes(label) && !label.startsWith('Fichas e rubrica')) {
      current.rows.push({ label, description });
    }
  }
  return sections;
})();
export const readme = rawSheets['Leia-me'] ?? [];

function extractIndexSections(): Row[] {
  const rows = rawSheets['Índices dos livros'] ?? [];
  const result: Row[] = [];
  let headers: string[] = [];
  for (const r of rows) {
    if (r[0] === 'Disciplina' && r[1] === 'Livro / autor') {
      headers = r.map(v => String(v ?? '').trim());
      continue;
    }
    if (!headers.length) continue;
    if (r.every(v => v === null || v === undefined || v === '')) continue;
    const o: Row = {};
    headers.forEach((h, i) => { if (h) o[h] = clean(r[i]); });
    if (o['Disciplina'] && o['Livro / autor']) result.push({ ...o, id: `index-${result.length + 1}` });
  }
  return result;
}
export const indexes = extractIndexSections();

export const disciplines = [...new Set(lessons.map(l => String(l['Matéria'] ?? '')))].filter(Boolean);
export const lessonCount = lessons.length;
export const devotionalCount = devotionals.length;
export const bookCount = books.length;
export const indexCount = indexes.length;
export const assignmentCount = assignments.length;

export function formatDate(date: string): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}
export function todayISO(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
export function monthLabel(date: string): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}
