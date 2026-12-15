// The Studieleder load table (#33): one row per Studieleder, with the figures
// the prototype defined, counted through Programme groups.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterpartsOf, roleFigures, studiederLoad } from '../app/model/index.js';

const scenario = () => ({
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5, teachers: 3 },
    { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder', fte: 0.4 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1, teachers: 2 },
    { id: 'rektor', kind: 'role', name: 'Rektor', roleType: 'Rektor', teachers: 9 },
    { id: 'pu', kind: 'body', name: 'Programutvalg A', bodyType: 'Programutvalg' },
    { id: 'lg', kind: 'body', name: 'Ledergruppen', bodyType: 'Ledergruppe' },
    { id: 'u', kind: 'unit', name: 'Jazzseksjonen', unitType: 'Fagseksjon' },
    { id: 'st', kind: 'stakeholder', name: 'Konserthuset' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g', students: 6 },
    { id: 'p-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 5 },
    { id: 'p-other', kind: 'programme', name: 'Folkemusikk', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl1', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl1', to: 'p-jazz' },
    { id: 'r3', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r4', type: 'responsible_for', from: 'pu', to: 'p-jazz' },
    { id: 'r5', type: 'responsible_for', from: 'fk', to: 'p-ba' },
    { id: 'r6', type: 'responsible_for', from: 'fk', to: 'p-jazz' },
    { id: 'r7', type: 'stakeholder_of', from: 'st', to: 'g' },
    { id: 'r8', type: 'line', from: 'sl1', to: 'u' },
    { id: 'r9', type: 'responsible_for', from: 'sl2', to: 'p-other' },
    { id: 'r10', type: 'membership', from: 'sl1', to: 'lg' },
    { id: 'r11', type: 'line', from: 'sl2', to: 'u' },
  ],
  signals: [],
});

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
const rowOf = (table, id) => table.rows.find((row) => row.role.id === id);

test('counterparts: every Node connected to the Role or its Programmes or their Programme groups, either direction, each once', () => {
  const found = counterpartsOf(scenario(), 'sl1');
  assert.deepEqual(found.map((c) => c.node.id).sort(), ['fk', 'lg', 'pu', 'st', 'u']);
  // pu is Responsible for both the group and a Programme: one counterpart, two connections
  const pu = found.find((c) => c.node.id === 'pu');
  assert.deepEqual(
    pu.connections.map((c) => [c.type, c.outgoing, c.via.id]),
    [['responsible_for', false, 'g'], ['responsible_for', false, 'p-jazz']],
  );
  // `outgoing` is true when the Relationship leaves the Role or Programme (group) it is a counterpart of; a Relationship of the Role itself has no `via`
  const line = found.find((c) => c.node.id === 'u').connections[0];
  assert.deepEqual([line.type, line.outgoing, line.via], ['line', true, null]);
  // a Stakeholder of the Programme group is a counterpart of a Role Responsible for the group
  assert.deepEqual(found.find((c) => c.node.id === 'st').connections.map((c) => [c.type, c.outgoing, c.via.id]), [['stakeholder_of', false, 'g']]);
});

test('counterparts exclude the Role, its Programmes and their Programme groups', () => {
  const ids = counterpartsOf(scenario(), 'sl1').map((c) => c.node.id);
  for (const own of ['sl1', 'g', 'p-ba', 'p-ma', 'p-jazz']) assert.ok(!ids.includes(own), own);
});

test('the figures of a Studieleder: students through the Programme group, share per student, counterparts by category, overhead', () => {
  const figures = roleFigures(scenario(), scenario().nodes[0]);
  assert.deepEqual(figures.programmes.map((p) => p.id), ['p-ba', 'p-ma', 'p-jazz']);
  assert.equal(figures.students, 21);
  assert.equal(figures.fte, 0.5);
  close(figures.perStudent, 50 / 21);
  assert.deepEqual(figures.counts, { Fagkontakt: 1, Fagseksjon: 1, Ledergruppe: 1, Programutvalg: 1, Stakeholder: 1 });
  assert.equal(figures.studieplaner, 3);
  assert.equal(figures.teachers, 3);
  close(figures.perTeacher, 50 / 3);
  assert.equal(figures.overhead, 5); // 5 counterparts; the Undervisere are not counted, the Fagkontakt deals with them
  close(figures.perOverhead, 10);
  // A Fagkontakt's FTE share is shared, so it is not added to a Studieleder's (ADR 0006): no contacts' sum, no total.
  assert.ok(!('contactFte' in figures));
  assert.ok(!('total' in figures));
});

test('a Role without students, Undervisere or counterparts has no share per student, per Underviser or per unit of overhead', () => {
  const lone = { nodes: [{ id: 'sl', kind: 'role', name: 'SL', roleType: 'Studieleder', fte: 0.5 }], relationships: [] };
  const figures = roleFigures(lone, lone.nodes[0]);
  assert.deepEqual([figures.students, figures.perStudent, figures.teachers, figures.perTeacher, figures.overhead, figures.perOverhead], [0, null, 0, null, 0, null]);
});

test('a Studieleder without a Fagkontakt counts its Undervisere in its overhead', () => {
  const s = scenario();
  s.relationships = s.relationships.filter((r) => r.from !== 'fk');
  const figures = roleFigures(s, s.nodes[0]);
  assert.equal(figures.teachers, 3);
  assert.equal(figures.overhead, 7); // 4 counterparts + 3 Undervisere
});

test('only a Studieleder leaves out its Undervisere when it deals with a Fagkontakt', () => {
  const s = scenario();
  s.nodes.push({ id: 'fk2', kind: 'role', name: 'Fagkontakt Y', roleType: 'Fagkontakt', teachers: 4 });
  s.relationships.push({ id: 'r12', type: 'responsible_for', from: 'fk2', to: 'p-jazz' });
  const fk2 = roleFigures(s, s.nodes.find((n) => n.id === 'fk2'));
  assert.equal(fk2.counts.Fagkontakt, 1); // deals with Fagkontakt X on the same Programme
  assert.equal(fk2.overhead, fk2.counterparts.length + 4);
});

test('Studieplaner: each Programme counts its Variants, or 1 without any', () => {
  const s = scenario();
  s.nodes.push(
    { id: 'v1', kind: 'variant', name: 'Slagverk', programme: 'p-ba' },
    { id: 'v2', kind: 'variant', name: 'Strykere', programme: 'p-ba' },
    { id: 'v3', kind: 'variant', name: 'Elsewhere', programme: 'p-other' },
  );
  assert.equal(roleFigures(s, s.nodes[0]).studieplaner, 4); // 2 Variants of p-ba, 1 each for p-ma and p-jazz
});

test('Undervisere count only on Roles that have them (hasTeachers)', () => {
  const s = scenario();
  const rektor = s.nodes.find((n) => n.id === 'rektor');
  assert.equal(roleFigures(s, rektor).teachers, 0);
  assert.equal(roleFigures(s, rektor).overhead, 0);
  assert.equal(roleFigures(s, s.nodes.find((n) => n.id === 'fk')).teachers, 2);
});

test('the load table has a row per Studieleder, and a column per category present: the known ones in their order, then the others by name', () => {
  const table = studiederLoad(scenario());
  assert.deepEqual(table.rows.map((row) => row.role.id).sort(), ['sl1', 'sl2']);
  assert.deepEqual(
    table.columns.map((c) => c.key),
    ['fte', 'students', 'perStudent', 'teachers', 'perTeacher', 'category:Fagkontakt', 'category:Programutvalg', 'category:Ledergruppe', 'category:Fagseksjon', 'category:Stakeholder', 'overhead', 'perOverhead', 'studieplaner'],
  );
  assert.deepEqual(table.columns.filter((c) => c.category).map((c) => c.category), ['Fagkontakt', 'Programutvalg', 'Ledergruppe', 'Fagseksjon', 'Stakeholder']);
  const a = rowOf(table, 'sl1');
  assert.deepEqual(
    [a.values.students, a.values.fte, a.values['category:Programutvalg'], a.values['category:Fagseksjon'], a.values.studieplaner, a.values.teachers, a.values.overhead],
    [21, 0.5, 1, 1, 3, 3, 5],
  );
  const b = rowOf(table, 'sl2');
  assert.deepEqual(
    [b.values.students, b.values['category:Programutvalg'], b.values['category:Fagseksjon'], b.values.studieplaner, b.values.teachers, b.values.overhead, b.values.perStudent],
    [0, 0, 1, 1, 0, 1, null],
  );
  close(b.values.perOverhead, 40);
});

test('the known categories keep their order: Fagkontakt, Komiteleder, Komité, Programutvalg, Ledergruppe', () => {
  const s = scenario();
  s.nodes.push(
    { id: 'kl', kind: 'role', name: 'Komiteleder', roleType: 'Komiteleder' },
    { id: 'ko', kind: 'body', name: 'Komité', bodyType: 'Komité' },
  );
  s.relationships.push({ id: 'r12', type: 'line', from: 'sl1', to: 'kl' }, { id: 'r13', type: 'membership', from: 'sl1', to: 'ko' });
  assert.deepEqual(
    studiederLoad(s).columns.filter((c) => c.category).map((c) => c.category),
    ['Fagkontakt', 'Komiteleder', 'Komité', 'Programutvalg', 'Ledergruppe', 'Fagseksjon', 'Stakeholder'],
  );
});

test('rows sort by any column, descending first and then toggled, with an empty figure last when descending', () => {
  const order = (sort) => studiederLoad(scenario(), sort).rows.map((row) => row.role.id);
  assert.deepEqual(order(), ['sl1', 'sl2']); // overhead, descending
  assert.deepEqual(order({ key: 'overhead', direction: 'asc' }), ['sl2', 'sl1']);
  assert.deepEqual(order({ key: 'students', direction: 'asc' }), ['sl2', 'sl1']);
  assert.deepEqual(order({ key: 'perOverhead', direction: 'desc' }), ['sl2', 'sl1']);
  assert.deepEqual(order({ key: 'perStudent', direction: 'desc' }), ['sl1', 'sl2']); // sl2 has none
  assert.deepEqual(order({ key: 'perStudent', direction: 'asc' }), ['sl2', 'sl1']);
  assert.deepEqual(order({ key: 'category:Fagkontakt', direction: 'desc' }), ['sl1', 'sl2']);
});

test('rows sort by the Studieleder name and by the Programmes too', () => {
  const order = (sort) => studiederLoad(scenario(), sort).rows.map((row) => row.role.id);
  assert.deepEqual(order({ key: 'studieleder', direction: 'asc' }), ['sl1', 'sl2']);
  assert.deepEqual(order({ key: 'studieleder', direction: 'desc' }), ['sl2', 'sl1']);
  assert.deepEqual(order({ key: 'programmes', direction: 'asc' }), ['sl2', 'sl1']); // Folkemusikk before Jazz, Komposisjon
  assert.deepEqual(order({ key: 'programmes', direction: 'desc' }), ['sl1', 'sl2']);
  assert.deepEqual(studiederLoad(scenario(), { key: 'studieleder', direction: 'asc' }).sort, { key: 'studieleder', direction: 'asc' });
});

test('a column that does not exist sorts like the default, and the table reports the sort it applied', () => {
  const table = studiederLoad(scenario(), { key: 'nonsense', direction: 'asc' });
  assert.deepEqual(table.rows.map((row) => row.role.id), ['sl1', 'sl2']);
  assert.deepEqual(table.sort, { key: 'overhead', direction: 'desc' });
  assert.deepEqual(studiederLoad(scenario(), { key: 'students', direction: 'asc' }).sort, { key: 'students', direction: 'asc' });
  assert.deepEqual(studiederLoad(scenario()).sort, { key: 'overhead', direction: 'desc' });
});

test('shading is each value relative to the column maximum, and 0 where the whole column is 0', () => {
  const table = studiederLoad(scenario());
  assert.equal(rowOf(table, 'sl1').shade.overhead, 1);
  assert.equal(rowOf(table, 'sl2').shade.overhead, 0.2);
  close(rowOf(table, 'sl2').shade.fte, 0.8);
  assert.equal(rowOf(table, 'sl1').shade.perStudent, 1);
  assert.equal(rowOf(table, 'sl2').shade.perStudent, 0); // no figure
  const none = scenario();
  none.nodes = none.nodes.filter((n) => n.kind !== 'programme');
  assert.equal(rowOf(studiederLoad(none), 'sl1').shade.students, 0);
});

test('a Scenario without Studieleder Roles has an empty table', () => {
  assert.deepEqual(studiederLoad({ nodes: [], relationships: [] }).rows, []);
});
