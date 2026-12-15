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
    { id: 'fk-both', kind: 'role', name: 'Fagkontakt Z', roleType: 'Fagkontakt', fte: 0.05 },
    { id: 'fk-programme', kind: 'role', name: 'Fagkontakt P', roleType: 'Fagkontakt', fte: 0.01 },
    { id: 'fk-alone', kind: 'role', name: 'Fagkontakt Q', roleType: 'Fagkontakt', fte: 0.02 },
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
    { id: 'r4', type: 'advises', from: 'fk', to: 'sl-a' },
    { id: 'a1', type: 'advises', from: 'fk-both', to: 'sl-b' },
    { id: 'a2', type: 'advises', from: 'fk-both', to: 'sl-a' },
    { id: 'a3', type: 'advises', from: 'fk-both', to: 'sl-a' }, // twice: listed once
    { id: 'a4', type: 'advises', from: 'fk-programme', to: 'p-solo' }, // to a Programme: not listed
    { id: 'a5', type: 'advises', from: 'fk-programme', to: 'g' }, // to a Programme group: not listed
    { id: 'a6', type: 'advises', from: 'fk-programme', to: 'pk' }, // to a Role that is no Studieleder: not listed
    { id: 'a7', type: 'advises', from: 'sl-b', to: 'fk' }, // the other way: not listed under sl-b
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

test('a Programme lists the Programkontakt Responsible for it, directly or through its group; a Fagkontakt is not a Contact', () => {
  const [a] = programmeLedger(scenario()).sections;
  const [, ba, ma, solo] = a.rows;
  assert.deepEqual(ba.contacts.map((c) => c.id), ['pk']);
  assert.deepEqual(ma.contacts, []);
  assert.deepEqual(solo.contacts, []);
});

test('students sum up per group and per Studieleder; a missing count is 0', () => {
  const [a, b, none] = programmeLedger(scenario()).sections;
  assert.equal(a.rows[0].students, 15);
  assert.equal(a.students, 35);
  assert.equal(b.students, 0);
  assert.equal(none.students, 3);
});

test("a Studieleder's FTE share and share per student; a section has no contacts' sum and no total (ADR 0006)", () => {
  const [a, b] = programmeLedger(scenario()).sections;
  assert.equal(a.fte, 0.5);
  assert.ok(Math.abs(a.perStudent - (0.5 * 100) / 35) < 1e-9);
  assert.equal(b.perStudent, null); // no students
  for (const key of ['contactFte', 'total']) assert.ok(!(key in a), key);
});

test('each section lists the Fagkontakter that Advise its Studieleder, each once, in Relationship order; one advising two Studieledere is in both', () => {
  const [a, b, none] = programmeLedger(scenario()).sections;
  assert.deepEqual(a.fagkontakter.map((f) => f.id), ['fk', 'fk-both']);
  assert.deepEqual(b.fagkontakter.map((f) => f.id), ['fk-both']);
  assert.deepEqual(none.fagkontakter, []); // the section without a Studieleder has none
});

test('the totals: students, and the FTE share of the Studieledere, the Fagkontakter and the Programkontakter apart, each Role once; no combined total', () => {
  const s = scenario();
  s.relationships.push({ id: 'r7', type: 'responsible_for', from: 'pk', to: 'p-solo' }); // pk on two Programmes: once
  const { totals } = programmeLedger(s);
  assert.equal(totals.students, 38);
  assert.equal(totals.fte, 0.75);
  assert.ok(Math.abs(totals.fagkontaktFte - 0.18) < 1e-9); // every Fagkontakt once: 0.1 + 0.05 + 0.01 + 0.02, also those advising no Studieleder
  assert.ok(Math.abs(totals.programkontaktFte - 0.2) < 1e-9);
  assert.deepEqual(Object.keys(totals).sort(), ['fagkontaktFte', 'fte', 'programkontaktFte', 'students']);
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
