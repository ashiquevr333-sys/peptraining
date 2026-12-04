import * as XLSX from 'xlsx';
import type { School, SchoolSession, TrainingMode } from '../types/scheduler';
import { DAY_NAMES } from './dates';

export interface ParsedSchoolRow {
  rowNumber: number;
  action: 'update' | 'create' | 'error';
  matchedId?: number;
  school?: School;
  errors: string[];
  warnings: string[];
  rawName: string;
}

export interface SchoolImportSummary {
  rows: ParsedSchoolRow[];
  validCount: number;
  updateCount: number;
  createCount: number;
  errorCount: number;
}

const DAY_ALIASES: Record<string, number> = {
  '1': 1,
  mon: 1,
  monday: 1,
  '2': 2,
  tue: 2,
  tues: 2,
  tuesday: 2,
  '3': 3,
  wed: 3,
  wednesday: 3,
  '4': 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  '5': 5,
  fri: 5,
  friday: 5,
  '6': 6,
  sat: 6,
  saturday: 6,
};

function normalizeHeader(key: string): string {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeSchoolName(name: string): string {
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

export function parseDaysCell(raw: unknown): { days: number[]; invalidTokens: string[] } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { days: [1, 2, 3, 4, 5, 6], invalidTokens: [] };
  }
  const tokens = String(raw)
    .split(/[,;/|\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const found = new Set<number>();
  const invalidTokens: string[] = [];
  for (const tok of tokens) {
    const mapped = DAY_ALIASES[tok];
    if (mapped) {
      found.add(mapped);
    } else {
      invalidTokens.push(tok);
    }
  }
  const days = [...found].sort((a, b) => a - b);
  return { days: days.length ? days : [1, 2, 3, 4, 5, 6], invalidTokens };
}

export function parseTimeCell(raw: unknown, fallback: string): string | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return null;
  }
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    // Excel fractional day (0 <= raw < 1 or datetime serial)
    const frac = raw >= 1 ? raw % 1 : raw;
    const totalMinutes = Math.round(frac * 24 * 60) % (24 * 60);
    const hh = Math.floor(totalMinutes / 60);
    const mm = totalMinutes % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  const str = String(raw).trim();
  const ampm = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)$/i);
  if (ampm) {
    let hh = Number(ampm[1]);
    const mm = Number(ampm[2]);
    const meridiem = ampm[3].toLowerCase();
    if (meridiem === 'pm' && hh < 12) hh += 12;
    if (meridiem === 'am' && hh === 12) hh = 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  const match24 = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    const hh = Number(match24[1]);
    const mm = Number(match24[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  return fallback;
}

export function parseDateCell(raw: unknown): { iso: string | null; valid: boolean } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { iso: null, valid: true };
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return { iso: `${y}-${m}-${d}`, valid: true };
  }
  if (typeof raw === 'number' && !Number.isNaN(raw) && raw > 1000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return {
        iso: `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`,
        valid: true,
      };
    }
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return { iso: str, valid: true };
  }
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        valid: true,
      };
    }
  }
  return { iso: null, valid: false };
}

function parseListCell(raw: unknown): string[] {
  if (raw === undefined || raw === null) return [];
  return String(raw)
    .split(/[,;/]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

function normalizeCluster(raw: unknown, fallback: string): string {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  return String(raw).trim().replace(/\s+/g, ' ');
}

export function parseTrainingModeCell(
  raw: unknown,
  fallback: TrainingMode = 'offline'
): { mode: TrainingMode; valid: boolean } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { mode: fallback, valid: true };
  }
  const norm = String(raw).trim().toLowerCase().replace(/[^a-z]+/g, '');
  if (norm === 'online' || norm === 'virtual' || norm === 'remote') {
    return { mode: 'online', valid: true };
  }
  if (norm === 'offline' || norm === 'inperson' || norm === 'onsite' || norm === 'physical') {
    return { mode: 'offline', valid: true };
  }
  return { mode: fallback, valid: false };
}

export function parseSchoolRows(
  rawRows: Record<string, unknown>[],
  existingSchools: School[]
): SchoolImportSummary {
  const existingByName = new Map<string, School>();
  let maxId = existingSchools.reduce((max, s) => Math.max(max, s.id), 0);
  existingSchools.forEach((s) => existingByName.set(normalizeSchoolName(s.name), s));

  const seenNamesInImport = new Set<string>();
  const rows: ParsedSchoolRow[] = [];

  rawRows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header row
    const normRow: Record<string, unknown> = {};
    Object.entries(rawRow).forEach(([k, v]) => {
      normRow[normalizeHeader(k)] = v;
    });

    const rawNameVal = getField(normRow, ['school name', 'school', 'name', 'preschool name', 'preschool']);
    const rawName = rawNameVal ? String(rawNameVal).trim().replace(/\s+/g, ' ') : '';

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!rawName) {
      errors.push('Missing School Name');
      rows.push({ rowNumber, action: 'error', errors, warnings, rawName: '(blank)' });
      return;
    }

    const normKey = normalizeSchoolName(rawName);
    if (seenNamesInImport.has(normKey)) {
      warnings.push('Duplicate school name in spreadsheet; later row overwrites earlier row.');
    }
    seenNamesInImport.add(normKey);

    const existing = existingByName.get(normKey);
    const clusterRaw = getField(normRow, ['cluster name', 'cluster', 'clusters', 'route', 'route name', 'route no']);
    const route = normalizeCluster(clusterRaw, existing?.route ?? 'Kozhikode - East (Koduvally)');
    if (!clusterRaw && !existing) {
      warnings.push('Cluster Name blank; defaulted to Kozhikode - East (Koduvally).');
    }

    const modeRaw = getField(normRow, ['training mode', 'mode', 'delivery mode', 'online offline']);
    const parsedMode = parseTrainingModeCell(modeRaw, existing?.mode ?? 'offline');
    if (modeRaw !== undefined && !parsedMode.valid) {
      warnings.push(`Unrecognized Training Mode "${String(modeRaw)}"; kept ${parsedMode.mode}.`);
    }

    const daysRaw = getField(normRow, ['training days', 'days', 'weekdays', 'available days']);
    const parsedDays = daysRaw !== undefined ? parseDaysCell(daysRaw) : { days: existing?.days ?? [1, 2, 3, 4, 5, 6], invalidTokens: [] };
    if (parsedDays.invalidTokens.length > 0) {
      warnings.push(`Ignored unknown day(s): ${parsedDays.invalidTokens.join(', ')}`);
    }

    const intervalRaw = getField(normRow, ['interval days', 'interval', 'revisit interval', 'next training after days']);
    let interval = existing?.interval ?? 30;
    if (intervalRaw !== undefined) {
      const n = Number(intervalRaw);
      if (Number.isFinite(n) && n >= 1) {
        interval = Math.round(n);
      } else {
        warnings.push('Invalid Interval Days; kept default.');
      }
    }

    const totalRaw = getField(normRow, ['total sessions needed', 'total sessions', 'sessions needed', 'total']);
    let total = existing?.total;
    if (totalRaw !== undefined) {
      const n = Number(totalRaw);
      if (Number.isFinite(n) && n >= 1) {
        total = Math.round(n);
      } else {
        warnings.push('Invalid Total Sessions Needed; ignored.');
      }
    }

    const lastRaw = getField(normRow, ['last training date', 'last training', 'last date']);
    const parsedLast = lastRaw !== undefined ? parseDateCell(lastRaw) : { iso: existing?.last ?? null, valid: true };
    if (!parsedLast.valid) {
      warnings.push(`Unrecognized Last Training Date "${String(lastRaw)}"; cleared.`);
    }

    const clsRaw = getField(normRow, ['classes', 'classes divisions', 'divisions', 'class']);
    const cls = clsRaw !== undefined ? parseListCell(clsRaw) : [...(existing?.cls ?? ['LZQ', 'MZQ', 'UZQ'])];

    // Parse Session 1..5
    const sessions: SchoolSession[] = [];
    for (let sIdx = 1; sIdx <= 5; sIdx++) {
      const startRaw = getField(normRow, [`session ${sIdx} start`, `s${sIdx} start`]);
      const endRaw = getField(normRow, [`session ${sIdx} end`, `s${sIdx} end`]);
      const sesClsRaw = getField(normRow, [`session ${sIdx} classes`, `s${sIdx} classes`]);

      if (startRaw !== undefined || endRaw !== undefined || sesClsRaw !== undefined) {
        const sTime = parseTimeCell(startRaw, sIdx === 1 ? '09:00' : '13:30') ?? (sIdx === 1 ? '09:00' : '13:30');
        const eTime = parseTimeCell(endRaw, sIdx === 1 ? '12:30' : '16:00') ?? (sIdx === 1 ? '12:30' : '16:00');
        const sesClasses = parseListCell(sesClsRaw);
        sesClasses.forEach((c) => {
          if (!cls.includes(c)) cls.push(c);
        });
        sessions.push({ s: sTime, e: eTime, c: sesClasses });
      }
    }

    const finalSessions: SchoolSession[] =
      sessions.length > 0
        ? sessions
        : existing?.ses.map((q) => ({ ...q, c: [...q.c] })) ?? [
            { s: '09:00', e: '12:30', c: cls.filter((c) => c.startsWith('LZQ') || c.startsWith('MZQ')) },
            { s: '13:30', e: '16:00', c: cls.filter((c) => c.startsWith('UZQ')) },
          ];

    const finalCls = cls.length > 0 ? cls : ['LZQ', 'MZQ', 'UZQ'];
    const id = existing ? existing.id : ++maxId;

    const school: School = {
      id,
      name: rawName,
      route,
      mode: parsedMode.mode,
      days: parsedDays.days,
      interval,
      ...(total ? { total } : { total: finalSessions.length }),
      last: parsedLast.iso,
      cls: finalCls,
      ses: finalSessions,
    };

    rows.push({
      rowNumber,
      action: existing ? 'update' : 'create',
      matchedId: existing?.id,
      school,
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

export function applySchoolImport(
  existingSchools: School[],
  summary: SchoolImportSummary,
  mode: 'merge' | 'replace'
): School[] {
  const validSchools = summary.rows
    .filter((r): r is ParsedSchoolRow & { school: School } => r.action !== 'error' && Boolean(r.school))
    .map((r) => r.school);

  if (mode === 'replace') {
    const dedup = new Map<string, School>();
    validSchools.forEach((s, idx) => {
      dedup.set(normalizeSchoolName(s.name), { ...s, id: idx + 1 });
    });
    return [...dedup.values()];
  }

  const next = existingSchools.map((s) => ({
    ...s,
    days: [...s.days],
    cls: [...s.cls],
    ses: s.ses.map((q) => ({ ...q, c: [...q.c] })),
  }));
  const indexByName = new Map<string, number>();
  next.forEach((s, idx) => indexByName.set(normalizeSchoolName(s.name), idx));

  for (const imported of validSchools) {
    const key = normalizeSchoolName(imported.name);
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

const EXCEL_HEADERS = [
  'School Name',
  'Cluster Name',
  'Training Mode',
  'Training Days',
  'Interval Days',
  'Total Sessions Needed',
  'Last Training Date',
  'Classes',
  'Session 1 Start',
  'Session 1 End',
  'Session 1 Classes',
  'Session 2 Start',
  'Session 2 End',
  'Session 2 Classes',
  'Session 3 Start',
  'Session 3 End',
  'Session 3 Classes',
];

function schoolToExcelRow(s: School): (string | number)[] {
  const s1 = s.ses[0];
  const s2 = s.ses[1];
  const s3 = s.ses[2];
  return [
    s.name,
    s.route,
    s.mode === 'online' ? 'Online' : 'Offline',
    s.days.map((d) => DAY_NAMES[d]).join(', '),
    s.interval,
    s.total ?? s.ses.length,
    s.last ?? '',
    s.cls.join(', '),
    s1?.s ?? '',
    s1?.e ?? '',
    s1?.c.join(', ') ?? '',
    s2?.s ?? '',
    s2?.e ?? '',
    s2?.c.join(', ') ?? '',
    s3?.s ?? '',
    s3?.e ?? '',
    s3?.c.join(', ') ?? '',
  ];
}

export function createSchoolsWorkbook(schoolsToWrite: School[], isSample: boolean): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const dataRows = schoolsToWrite.map(schoolToExcelRow);
  const ws = XLSX.utils.aoa_to_sheet([EXCEL_HEADERS, ...dataRows]);
  ws['!cols'] = [
    { wch: 42 },
    { wch: 36 },
    { wch: 16 },
    { wch: 28 },
    { wch: 14 },
    { wch: 20 },
    { wch: 18 },
    { wch: 26 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Schools');

  const guideRows = [
    ['Column', 'Description', 'Example'],
    ['School Name', 'Required. Exact name updates an existing school; a new name adds a new school.', 'Zahra Park ZeeQue Preschool Koduvally'],
    ['Cluster Name', 'Cluster Name from Settings (e.g. Kozhikode - East (Koduvally)).', 'Kozhikode - East (Koduvally)'],
    ['Training Mode', 'Training delivery mode: Online or Offline (defaults to Offline).', 'Offline'],
    ['Training Days', 'Comma-separated weekdays (Mon, Tue, Wed, Thu, Fri, Sat).', 'Mon, Tue, Wed, Thu, Fri, Sat'],
    ['Interval Days', 'Minimum days before revisiting the same school.', '30'],
    ['Total Sessions Needed', 'Total sessions required per visit.', '2'],
    ['Last Training Date', 'Optional YYYY-MM-DD or DD/MM/YYYY date.', '2026-06-15'],
    ['Classes', 'Comma-separated classes or divisions (LZQ, MZQ, UZQ, or LZQ-A, LZQ-B).', 'LZQ, MZQ, UZQ'],
    ['Session 1..3 Start / End', '24-hour time (HH:MM) or Excel time format.', '09:00 / 12:30'],
    ['Session 1..3 Classes', 'Comma-separated classes assigned to that session.', 'LZQ, MZQ'],
    ['Tip', isSample ? 'Edit these sample rows or add your own schools, then upload on the School settings page.' : 'Edit any rows and re-import this file in School settings to bulk update schools.', ''],
  ];
  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  guideWs['!cols'] = [{ wch: 24 }, { wch: 68 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, guideWs, 'Guide');

  return wb;
}

export function getSampleSchoolsTemplate(): School[] {
  return [
    {
      id: 1,
      name: 'Zahra Park ZeeQue Preschool Koduvally',
      route: 'Kozhikode - East (Koduvally)',
      mode: 'offline',
      days: [1, 2, 3, 4, 5, 6],
      interval: 30,
      total: 2,
      last: null,
      cls: ['LZQ', 'MZQ', 'UZQ'],
      ses: [
        { s: '09:00', e: '12:30', c: ['LZQ', 'MZQ'] },
        { s: '13:30', e: '16:00', c: ['UZQ'] },
      ],
    },
    {
      id: 2,
      name: 'MEMS ZeeQue Preschool Karanthur',
      route: 'Kozhikode - City',
      mode: 'offline',
      days: [1, 2, 3, 4, 5],
      interval: 30,
      total: 3,
      last: '2026-06-10',
      cls: ['LZQ-A', 'LZQ-B', 'MZQ', 'UZQ'],
      ses: [
        { s: '09:00', e: '11:30', c: ['LZQ-A', 'LZQ-B'] },
        { s: '11:45', e: '13:30', c: ['MZQ'] },
        { s: '14:00', e: '16:00', c: ['UZQ'] },
      ],
    },
    {
      id: 3,
      name: 'ZeeQue Preschool Sample New Campus',
      route: 'Malappuram - Tirur side',
      mode: 'online',
      days: [1, 3, 5],
      interval: 45,
      total: 2,
      last: null,
      cls: ['LZQ', 'MZQ', 'UZQ'],
      ses: [
        { s: '09:30', e: '12:30', c: ['LZQ', 'MZQ'] },
        { s: '13:30', e: '15:30', c: ['UZQ'] },
      ],
    },
  ];
}

export function downloadSampleSchoolsExcel(): void {
  const wb = createSchoolsWorkbook(getSampleSchoolsTemplate(), true);
  XLSX.writeFile(wb, 'ZeeQue_Schools_Sample.xlsx');
}

export function downloadSchoolsExportExcel(schools: School[]): void {
  const wb = createSchoolsWorkbook(schools, false);
  XLSX.writeFile(wb, 'ZeeQue_Schools_Export.xlsx');
}

export async function readSchoolsExcelFile(
  file: File,
  existingSchools: School[]
): Promise<SchoolImportSummary> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase() === 'schools') ?? wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded workbook has no sheets.');
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) {
    throw new Error(`Sheet "${sheetName}" contains no data rows.`);
  }
  return parseSchoolRows(rawRows, existingSchools);
}
