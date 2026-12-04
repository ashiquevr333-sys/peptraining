import * as XLSX from 'xlsx';
import { SUBJECTS } from '../data/seed';
import type { PayType, SubjectCode, Trainer } from '../types/scheduler';
import { DAY_NAMES } from './dates';
import { parseDaysCell } from './schoolExcel';

export interface ParsedTrainerRow {
  rowNumber: number;
  action: 'update' | 'create' | 'error';
  matchedId?: number;
  trainer?: Trainer;
  errors: string[];
  warnings: string[];
  rawName: string;
}

export interface TrainerImportSummary {
  rows: ParsedTrainerRow[];
  validCount: number;
  updateCount: number;
  createCount: number;
  errorCount: number;
}

function normalizeHeader(key: string): string {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeTrainerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function getField(normRow: Record<string, unknown>, candidates: string[]): unknown {
  for (const c of candidates) {
    if (c in normRow && normRow[c] !== undefined && normRow[c] !== null && String(normRow[c]).trim() !== '') {
      return normRow[c];
    }
  }
  return undefined;
}

export function parseSubjectsCell(
  raw: unknown,
  allowedSubjects: SubjectCode[] = SUBJECTS
): { subjects: SubjectCode[]; invalidTokens: string[] } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { subjects: [...allowedSubjects], invalidTokens: [] };
  }
  const byLower = new Map<string, SubjectCode>(
    allowedSubjects.map((s) => [s.trim().toLowerCase(), s])
  );
  const rawStr = String(raw).trim();
  // Support comma/semicolon/newline separation first; if a configured subject contains spaces, match it cleanly
  const separator = /[,;\n|]/.test(rawStr) ? /[,;\n|]+/ : /\s+/;
  const tokens = rawStr
    .split(separator)
    .map((t) => t.trim())
    .filter(Boolean);
  const found: SubjectCode[] = [];
  const invalidTokens: string[] = [];
  for (const tok of tokens) {
    const matched = byLower.get(tok.toLowerCase());
    if (matched) {
      if (!found.includes(matched)) {
        found.push(matched);
      }
    } else {
      invalidTokens.push(tok);
    }
  }
  return { subjects: found.length ? found : [...allowedSubjects], invalidTokens };
}

export function parseClustersCell(raw: unknown): string[] {
  if (raw === undefined || raw === null) return [];
  const str = String(raw).trim();
  if (!str || /^all(\s+(clusters|routes))?$/i.test(str)) {
    return [];
  }
  const result: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (const ch of str) {
    if (ch === '(') {
      parenDepth++;
      current += ch;
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
    } else if (ch === ';' || ch === '\n' || (ch === ',' && parenDepth === 0)) {
      const trimmed = current.trim();
      if (trimmed) result.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail) result.push(tail);
  return result;
}

export function parsePayTypeCell(raw: unknown, fallback: PayType): { pt: PayType; valid: boolean } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { pt: fallback, valid: true };
  }
  const str = String(raw).trim().toLowerCase();
  if (str.includes('salary') || str.includes('month') || str === 'fixed') {
    return { pt: 'salary', valid: true };
  }
  if (str.includes('session') || str.includes('per') || str === 'visit') {
    return { pt: 'session', valid: true };
  }
  return { pt: fallback, valid: false };
}

export function parseTrainerRows(
  rawRows: Record<string, unknown>[],
  existingTrainers: Trainer[],
  allowedSubjects: SubjectCode[] = SUBJECTS
): TrainerImportSummary {
  const existingByName = new Map<string, Trainer>();
  let maxId = existingTrainers.reduce((max, t) => Math.max(max, t.id), 0);
  existingTrainers.forEach((t) => existingByName.set(normalizeTrainerName(t.name), t));

  const seenNamesInImport = new Set<string>();
  const rows: ParsedTrainerRow[] = [];

  rawRows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2;
    const normRow: Record<string, unknown> = {};
    Object.entries(rawRow).forEach(([k, v]) => {
      normRow[normalizeHeader(k)] = v;
    });

    const rawNameVal = getField(normRow, ['trainer name', 'trainer', 'name', 'staff name']);
    const rawName = rawNameVal ? String(rawNameVal).trim().replace(/\s+/g, ' ') : '';

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!rawName) {
      errors.push('Missing Trainer Name');
      rows.push({ rowNumber, action: 'error', errors, warnings, rawName: '(blank)' });
      return;
    }

    const normKey = normalizeTrainerName(rawName);
    if (seenNamesInImport.has(normKey)) {
      warnings.push('Duplicate trainer name in spreadsheet; later row overwrites earlier row.');
    }
    seenNamesInImport.add(normKey);

    const existing = existingByName.get(normKey);

    const subjRaw = getField(normRow, ['subjects', 'subject', 'topics']);
    const parsedSubj =
      subjRaw !== undefined
        ? parseSubjectsCell(subjRaw, allowedSubjects)
        : { subjects: existing?.subjects ?? [...allowedSubjects], invalidTokens: [] };
    if (parsedSubj.invalidTokens.length > 0) {
      warnings.push(`Ignored unknown subject(s): ${parsedSubj.invalidTokens.join(', ')}`);
    }

    const clusterRaw = getField(normRow, ['cluster name', 'cluster names', 'clusters', 'cluster', 'routes', 'route']);
    const rts = clusterRaw !== undefined ? parseClustersCell(clusterRaw) : [...(existing?.rts ?? [])];

    const daysRaw = getField(normRow, ['available days', 'days', 'weekdays', 'training days']);
    let avd: number[] = [...(existing?.avd ?? [])];
    if (daysRaw !== undefined) {
      const str = String(daysRaw).trim();
      if (!str || /^any(\s+day)?$/i.test(str)) {
        avd = [];
      } else {
        const parsedDays = parseDaysCell(daysRaw);
        avd = parsedDays.days;
        if (parsedDays.invalidTokens.length > 0) {
          warnings.push(`Ignored unknown day(s): ${parsedDays.invalidTokens.join(', ')}`);
        }
      }
    }

    const gapRaw = getField(normRow, ['revisit gap days', 'revisit gap', 'gap days', 'gap']);
    let gap = existing?.gap ?? 100;
    if (gapRaw !== undefined) {
      const n = Number(gapRaw);
      if (Number.isFinite(n) && n >= 1) {
        gap = Math.round(n);
      } else {
        warnings.push('Invalid Revisit Gap Days; kept default.');
      }
    }

    const payTypeRaw = getField(normRow, ['pay type', 'payment type', 'pay mode']);
    const parsedPayType = parsePayTypeCell(payTypeRaw, existing?.pt ?? 'session');
    if (!parsedPayType.valid) {
      warnings.push(`Unrecognized Pay Type "${String(payTypeRaw)}"; kept ${parsedPayType.pt}.`);
    }

    const amtRaw = getField(normRow, ['pay amount', 'amount', 'rate', 'salary', 'fee']);
    let amt = existing?.amt ?? 0;
    if (amtRaw !== undefined) {
      const cleaned = String(amtRaw).replace(/[₹,\s]/g, '');
      const n = Number(cleaned);
      if (Number.isFinite(n) && n >= 0) {
        amt = Math.round(n);
      } else {
        warnings.push('Invalid Pay Amount; kept default.');
      }
    }

    const id = existing ? existing.id : ++maxId;
    const trainer: Trainer = {
      id,
      name: rawName,
      subjects: parsedSubj.subjects,
      gap,
      rts,
      avd,
      pt: parsedPayType.pt,
      amt,
    };

    rows.push({
      rowNumber,
      action: existing ? 'update' : 'create',
      matchedId: existing?.id,
      trainer,
      errors,
      warnings,
      rawName,
    });
  });

  return {
    rows,
    validCount: rows.filter((r) => r.action !== 'error').length,
    updateCount: rows.filter((r) => r.action === 'update').length,
    createCount: rows.filter((r) => r.action === 'create').length,
    errorCount: rows.filter((r) => r.action === 'error').length,
  };
}

export function applyTrainerImport(
  existingTrainers: Trainer[],
  summary: TrainerImportSummary,
  mode: 'merge' | 'replace'
): Trainer[] {
  const validTrainers = summary.rows
    .filter((r): r is ParsedTrainerRow & { trainer: Trainer } => r.action !== 'error' && Boolean(r.trainer))
    .map((r) => r.trainer);

  if (mode === 'replace') {
    const dedup = new Map<string, Trainer>();
    validTrainers.forEach((t, idx) => {
      dedup.set(normalizeTrainerName(t.name), { ...t, id: idx + 1 });
    });
    return [...dedup.values()];
  }

  const next = existingTrainers.map((t) => ({
    ...t,
    subjects: [...t.subjects],
    rts: [...t.rts],
    avd: [...t.avd],
  }));
  const indexByName = new Map<string, number>();
  next.forEach((t, idx) => indexByName.set(normalizeTrainerName(t.name), idx));

  for (const imported of validTrainers) {
    const key = normalizeTrainerName(imported.name);
    const existingIdx = indexByName.get(key);
    if (existingIdx !== undefined) {
      next[existingIdx] = { ...imported, id: next[existingIdx].id };
    } else {
      indexByName.set(key, next.length);
      next.push(imported);
    }
  }
  return next;
}

const TRAINER_EXCEL_HEADERS = [
  'Trainer Name',
  'Subjects',
  'Cluster Name',
  'Available Days',
  'Revisit Gap Days',
  'Pay Type',
  'Pay Amount',
];

function trainerToExcelRow(t: Trainer): (string | number)[] {
  return [
    t.name,
    t.subjects.join(', '),
    t.rts.length ? t.rts.join('; ') : 'All clusters',
    t.avd.length ? t.avd.map((d) => DAY_NAMES[d]).join(', ') : 'Any day',
    t.gap,
    t.pt === 'salary' ? 'Salary staff' : 'Per session',
    t.amt,
  ];
}

export function getSampleTrainersTemplate(): Trainer[] {
  return [
    {
      id: 1,
      name: 'Usman Saqafi',
      subjects: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'],
      rts: ['Kozhikode - East (Koduvally)', 'Kozhikode - City'],
      avd: [1, 2, 3, 4, 5, 6],
      gap: 100,
      pt: 'session',
      amt: 1500,
    },
    {
      id: 2,
      name: 'Sadik',
      subjects: ['P1', 'P2', 'P3', 'P4'],
      rts: [],
      avd: [1, 3, 5],
      gap: 90,
      pt: 'salary',
      amt: 25000,
    },
    {
      id: 3,
      name: 'Sample New Trainer',
      subjects: ['P1', 'P2', 'P5'],
      rts: ['Malappuram - Tirur side', 'Malappuram - Manjeri-Nilambur side'],
      avd: [],
      gap: 100,
      pt: 'session',
      amt: 1200,
    },
  ];
}

export function createTrainersWorkbook(trainersToWrite: Trainer[], isSample: boolean): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const dataRows = trainersToWrite.map(trainerToExcelRow);
  const ws = XLSX.utils.aoa_to_sheet([TRAINER_EXCEL_HEADERS, ...dataRows]);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 26 },
    { wch: 46 },
    { wch: 26 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Trainers');

  const guideRows = [
    ['Column', 'Description', 'Example'],
    ['Trainer Name', 'Required. Exact name updates an existing trainer; a new name adds a trainer.', 'Usman Saqafi'],
    ['Subjects', 'Comma-separated subject codes (P1 to P7). Leave blank for all subjects.', 'P1, P2, P3, P4'],
    ['Cluster Name', 'Semicolon-separated cluster names (recommended when cluster names contain commas) or "All clusters".', 'Kozhikode - East (Koduvally); Kozhikode - City'],
    ['Available Days', 'Comma-separated weekdays (Mon, Tue, Wed, Thu, Fri, Sat) or "Any day".', 'Mon, Tue, Wed, Thu, Fri'],
    ['Revisit Gap Days', 'Minimum days before the same trainer revisits the same school.', '100'],
    ['Pay Type', '"Per session" or "Salary staff".', 'Per session'],
    ['Pay Amount', 'Numeric INR rate per session or monthly salary.', '1500'],
    ['Tip', isSample ? 'Edit these sample rows or add your own trainers, then import in Trainer settings.' : 'Edit rows and re-import this file in Trainer settings to bulk update trainers.', ''],
  ];
  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  guideWs['!cols'] = [{ wch: 20 }, { wch: 68 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, guideWs, 'Guide');

  return wb;
}

export function downloadSampleTrainersExcel(): void {
  const wb = createTrainersWorkbook(getSampleTrainersTemplate(), true);
  XLSX.writeFile(wb, 'ZeeQue_Trainers_Sample.xlsx');
}

export function downloadTrainersExportExcel(trainers: Trainer[]): void {
  const wb = createTrainersWorkbook(trainers, false);
  XLSX.writeFile(wb, 'ZeeQue_Trainers_Export.xlsx');
}

export async function readTrainersExcelFile(
  file: File,
  existingTrainers: Trainer[],
  allowedSubjects: SubjectCode[] = SUBJECTS
): Promise<TrainerImportSummary> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase() === 'trainers') ?? wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded workbook has no sheets.');
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) {
    throw new Error(`Sheet "${sheetName}" contains no data rows.`);
  }
  return parseTrainerRows(rawRows, existingTrainers, allowedSubjects);
}
