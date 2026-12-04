import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { createInitialTrainers } from '../data/seed';
import {
  applyTrainerImport,
  createTrainersWorkbook,
  getSampleTrainersTemplate,
  parseClustersCell,
  parsePayTypeCell,
  parseSubjectsCell,
  parseTrainerRows,
} from './trainerExcel';

test('trainer cell parsers handle subjects, clusters, and pay types', () => {
  assert.deepEqual(parseSubjectsCell('p1, p3, p7').subjects, ['P1', 'P3', 'P7']);
  assert.deepEqual(
    parseSubjectsCell('p1, parent orientation', ['P1', 'P2', 'Parent Orientation']).subjects,
    ['P1', 'Parent Orientation']
  );
  assert.deepEqual(parseClustersCell('All clusters'), []);
  assert.deepEqual(parseClustersCell('Kozhikode - City; Wayanad'), ['Kozhikode - City', 'Wayanad']);
  assert.deepEqual(
    parseClustersCell('Ernakulam - Kochi city (Fort Kochi, Nettoor); Kozhikode - City'),
    ['Ernakulam - Kochi city (Fort Kochi, Nettoor)', 'Kozhikode - City']
  );
  assert.deepEqual(
    parseClustersCell('Ernakulam - Kochi city (Fort Kochi, Nettoor), Wayanad'),
    ['Ernakulam - Kochi city (Fort Kochi, Nettoor)', 'Wayanad']
  );
  assert.equal(parsePayTypeCell('Salary staff', 'session').pt, 'salary');
  assert.equal(parsePayTypeCell('Per session', 'salary').pt, 'session');
});

test('trainer sample workbook round-trips cleanly through parseTrainerRows and applyTrainerImport', () => {
  const existing = createInitialTrainers();
  const wb = createTrainersWorkbook(getSampleTrainersTemplate(), true);
  const sheet = wb.Sheets['Trainers'];
  assert.ok(sheet, 'Expected Trainers sheet in sample workbook');

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const summary = parseTrainerRows(rawRows, existing);

  assert.equal(summary.errorCount, 0);
  assert.equal(summary.updateCount, 2);
  assert.equal(summary.createCount, 1);

  const merged = applyTrainerImport(existing, summary, 'merge');
  assert.equal(merged.length, existing.length + 1);

  const sadik = merged.find((t) => t.name === 'Sadik');
  assert.ok(sadik);
  assert.equal(sadik.pt, 'salary');
  assert.equal(sadik.amt, 25000);
  assert.deepEqual(sadik.subjects, ['P1', 'P2', 'P3', 'P4']);
  assert.deepEqual(sadik.rts, []);
});

test('parseTrainerRows flags blank Trainer Name rows as errors', () => {
  const existing = createInitialTrainers();
  const summary = parseTrainerRows(
    [
      { 'Trainer Name': '', Subjects: 'P1' },
      { 'Trainer Name': 'New Trainer X', 'Cluster Name': 'Wayanad; Udupi', 'Revisit Gap Days': 60 },
    ],
    existing
  );
  assert.equal(summary.errorCount, 1);
  assert.equal(summary.createCount, 1);
  assert.deepEqual(summary.rows[1].trainer?.rts, ['Wayanad', 'Udupi']);
  assert.equal(summary.rows[1].trainer?.gap, 60);
});
