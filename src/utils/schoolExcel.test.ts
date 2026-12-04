import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { createInitialSchools } from '../data/seed';
import {
  applySchoolImport,
  createSchoolsWorkbook,
  getSampleSchoolsTemplate,
  parseDateCell,
  parseDaysCell,
  parseSchoolRows,
  parseTimeCell,
  parseTrainingModeCell,
} from './schoolExcel';

test('parseDaysCell, parseTimeCell, parseDateCell, and parseTrainingModeCell handle spreadsheet formats', () => {
  assert.deepEqual(parseDaysCell('Mon, Wednesday, 5').days, [1, 3, 5]);
  assert.equal(parseTimeCell(0.375, '09:00'), '09:00');
  assert.equal(parseTimeCell('1:30 PM', '13:30'), '13:30');
  assert.equal(parseDateCell('15/06/2026').iso, '2026-06-15');
  assert.equal(parseDateCell('2026-07-01').iso, '2026-07-01');
  assert.equal(parseDateCell('invalid-date').valid, false);
  assert.deepEqual(parseTrainingModeCell('Online', 'offline'), { mode: 'online', valid: true });
  assert.deepEqual(parseTrainingModeCell('in-person', 'online'), { mode: 'offline', valid: true });
  assert.deepEqual(parseTrainingModeCell('', 'online'), { mode: 'online', valid: true });
  assert.deepEqual(parseTrainingModeCell('hybrid', 'offline'), { mode: 'offline', valid: false });
});

test('sample workbook round-trips cleanly through parseSchoolRows and applySchoolImport', () => {
  const existing = createInitialSchools();
  const wb = createSchoolsWorkbook(getSampleSchoolsTemplate(), true);
  const sheet = wb.Sheets['Schools'];
  assert.ok(sheet, 'Expected Schools sheet in sample workbook');

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const summary = parseSchoolRows(rawRows, existing);

  assert.equal(summary.errorCount, 0);
  assert.equal(summary.updateCount, 2);
  assert.equal(summary.createCount, 1);

  const merged = applySchoolImport(existing, summary, 'merge');
  assert.equal(merged.length, existing.length + 1);

  const karanthur = merged.find((s) => s.name === 'MEMS ZeeQue Preschool Karanthur');
  assert.ok(karanthur);
  assert.deepEqual(karanthur.cls, ['LZQ-A', 'LZQ-B', 'MZQ', 'UZQ']);
  assert.equal(karanthur.ses.length, 3);
  assert.equal(karanthur.last, '2026-06-10');
  assert.equal(karanthur.mode, 'offline');

  const sampleNew = merged.find((s) => s.name === 'ZeeQue Preschool Sample New Campus');
  assert.ok(sampleNew);
  assert.equal(sampleNew.mode, 'online');

  const replaced = applySchoolImport(existing, summary, 'replace');
  assert.equal(replaced.length, 3);
});

test('parseSchoolRows flags rows without School Name as errors', () => {
  const existing = createInitialSchools();
  const summary = parseSchoolRows(
    [
      { 'School Name': '', 'Cluster Name': 'Kozhikode - City' },
      {
        'School Name': 'Brand New Preschool',
        'Cluster Name': 'Wayanad',
        'Training Mode': 'Online',
        'Training Days': 'Mon, Tue',
        'Interval Days': 21,
      },
    ],
    existing
  );
  assert.equal(summary.errorCount, 1);
  assert.equal(summary.createCount, 1);
  assert.equal(summary.rows[1].school?.route, 'Wayanad');
  assert.equal(summary.rows[1].school?.mode, 'online');
  assert.equal(summary.rows[1].school?.interval, 21);
});
