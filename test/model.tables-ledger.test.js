// The Programme ledger (#30): one row per Programme, grouped by Studieleder,
// with Programme groups carrying their Programmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programmeLedger } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt', 'Programkontakt'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'sl-b', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder', fte: 0.25 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'pk', kind: 'role', name: 'Programkontakt Y', roleType: 'Programkontakt', fte: 0.2 },
    { id: 'pu', kind: 'body', name: 'PU A', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g', students: 5 },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 20 },
    { id: 'p-b', kind: 'programme', name: 'Direksjon', programmeType: 'BA' },
    { id: 'p-none', kind: 'programme', name: 'Orphan', programmeType: 'MA', students: 3 },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r3', type: 'responsible_for', from: 'sl-a', to: 'p-solo' },
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-solo' },
    { id: 'r5', type: 'responsible_for', from: 'pk', to: 'p-ba' },
    { id: 'r6', type: 'responsible_for', from: 'sl-b', to: 'p-b' },
  ],
  signals: [],
});

const shape = (rows) => rows.map((r) => [r.kind, (r.kind === 'group' ? r.group : r.programme).id]);

test('the ledger has a section per Studieleder, then one for Programmes with none', () => {
  const { sections } = programmeLedger(scenario());
  assert.deepEqual(sections.map((s) => s.studieleder?.id ?? null), ['sl-a', 'sl-b', null]);
});

test('a Programme group row is followed by its Programmes, under the Studieleder of the group', () => {
  const [a, b, none] = programmeLedger(scenario()).sections;
  assert.deepEqual(shape(a.rows), [
    ['group', 'g'],
    ['programme', 'p-ba'],
    ['programme', 'p-ma'],
    ['programme', 'p-solo'],
  ]);
  assert.deepEqual(shape(b.rows), [['programme', 'p-b']]);
  assert.deepEqual(shape(none.rows), [['programme', 'p-none']]);
});

test('a grouped Programme shows its Studieleder and Programutvalg "via" the group', () => {
  const [a] = programmeLedger(scenario()).sections;
  const [groupRow, ba, , solo] = a.rows;
  assert.equal(ba.studieleder.id, 'sl-a');
  assert.equal(ba.studielederVia.id, 'g');
  assert.equal(ba.programutvalg.id, 'pu');
  assert.equal(ba.programutvalgVia.id, 'g');
  assert.equal(solo.studieleder.id, 'sl-a');
  assert.equal(solo.studielederVia, null);
  assert.equal(solo.programutvalg, null);
  assert.equal(groupRow.studieleder.id, 'sl-a');
  assert.equal(groupRow.programutvalg.id, 'pu');
});

test('a Programme lists the Fagkontakt and Programkontakt Responsible for it, directly or through its group', () => {
  const [a] = programmeLedger(scenario()).sections;
  const [, ba, ma, solo] = a.rows;
  assert.deepEqual(ba.contacts.map((c) => c.id), ['pk']);
  assert.deepEqual(ma.contacts, []);
  assert.deepEqual(solo.contacts.map((c) => c.id), ['fk']);
});

test('students sum up per group and per Studieleder; a missing count is 0', () => {
  const [a, b, none] = programmeLedger(scenario()).sections;
  assert.equal(a.rows[0].students, 15);
  assert.equal(a.students, 35);
  assert.equal(b.students, 0);
  assert.equal(none.students, 3);
});

test("a Studieleder's FTE share, contacts' FTE share, their sum and the share per student", () => {
  const [a, b] = programmeLedger(scenario()).sections;
  assert.equal(a.fte, 0.5);
  assert.ok(Math.abs(a.contactFte - 0.3) < 1e-9);
  assert.ok(Math.abs(a.total - 0.8) < 1e-9);
  assert.ok(Math.abs(a.perStudent - (0.5 * 100) / 35) < 1e-9);
  assert.equal(b.perStudent, null); // no students
});

test('a contact serving several Programmes of a Studieleder counts once in the sum', () => {
  const s = scenario();
  s.relationships.push({ id: 'r7', type: 'responsible_for', from: 'fk', to: 'p-ba' });
  const [a] = programmeLedger(s).sections;
  assert.ok(Math.abs(a.contactFte - 0.3) < 1e-9); // fk 0.1 + pk 0.2, though fk is on two Programmes
});

test('the totals cover every Programme and every Studieleder', () => {
  const { totals } = programmeLedger(scenario());
  assert.equal(totals.students, 38);
  assert.equal(totals.fte, 0.75);
  assert.ok(Math.abs(totals.contactFte - 0.3) < 1e-9);
  assert.ok(Math.abs(totals.total - 1.05) < 1e-9);
});

test('a Studieleder with no Programmes still has a section, with no rows', () => {
  const s = scenario();
  s.relationships = s.relationships.filter((r) => r.to !== 'p-b');
  const [, b] = programmeLedger(s).sections;
  assert.equal(b.studieleder.id, 'sl-b');
  assert.deepEqual(b.rows, []);
});

test('a Scenario without Studieleder Roles has no ledger sections for them', () => {
  const s = scenario();
  s.nodes = s.nodes.filter((n) => n.roleType !== 'Studieleder');
  s.relationships = s.relationships.filter((r) => !['sl-a', 'sl-b'].includes(r.from));
  const { sections, studieledere } = programmeLedger(s);
  assert.deepEqual(studieledere, []);
  assert.deepEqual(sections.map((x) => x.studieleder), [null]);
});
