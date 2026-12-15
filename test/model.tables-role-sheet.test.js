// The Role sheet (#33): one resource Role's figures, its Programmes and
// everyone it deals with, grouped by category; and "remove", which removes
// only that Role's Responsible for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterpartsOf, removeResponsibleFor, roleSheet, sheetList, sheetRows } from '../app/model/index.js';

const scenario = () => ({
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5, teachers: 3 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'pk', kind: 'role', name: 'Programkontakt Y', roleType: 'Programkontakt' },
    { id: 'rektor', kind: 'role', name: 'Rektor', roleType: 'Rektor' },
    { id: 'pu', kind: 'body', name: 'Programutvalg A', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g', students: 6 },
    { id: 'p-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 5 },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl1', to: 'p-jazz' },
    { id: 'r2', type: 'responsible_for', from: 'sl1', to: 'g' },
    { id: 'r3', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-ba' },
    { id: 'r5', type: 'responsible_for', from: 'fk', to: 'p-jazz' },
    { id: 'r6', type: 'responsible_for', from: 'pk', to: 'p-jazz' },
    { id: 'r7', type: 'line', from: 'fk', to: 'sl1' },
  ],
  signals: [],
});

test('the Sheets to pick from: a section per resource Role type with its FTE share, then one per Body type with Bodies, in the list\'s order', () => {
  const s = scenario();
  s.bodyTypes = ['Styre', 'Programutvalg', 'Fagråd'];
  s.nodes.push(
    { id: 'styre', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'pu2', kind: 'body', name: 'Programutvalg B', bodyType: 'Programutvalg' },
    { id: 'loose', kind: 'body', name: 'Arbeidsgruppe' },
  );
  s.relationships.push({ id: 'm1', type: 'membership', from: 'sl1', to: 'pu' }, { id: 'm2', type: 'membership', from: 'fk', to: 'pu' }, { id: 'm3', type: 'membership', from: 'rektor', to: 'styre' });
  const sections = sheetList(s);
  assert.deepEqual(sections.map((x) => [x.kind, x.type, x.nodes.map((n) => n.id), x.kind === 'role' ? x.fte : x.count]), [
    ['role', 'Studieleder', ['sl1'], 0.5],
    ['role', 'Fagkontakt', ['fk'], 0.1],
    ['role', 'Programkontakt', ['pk'], 0],
    ['body', 'Styre', ['styre'], 1],
    ['body', 'Programutvalg', ['pu', 'pu2'], 2], // no Fagråd: it has no Bodies
    ['body', 'Body', ['loose'], 1], // a Body without a Body type comes last
  ]);
  assert.deepEqual(sections[4].members, { pu: 2, pu2: 0 });
  assert.deepEqual(sections[3].members, { styre: 1 });
});

test('a Role that is not a Studieleder, Fagkontakt or Programkontakt has no sheet', () => {
  assert.equal(roleSheet(scenario(), 'rektor'), null);
  assert.equal(roleSheet(scenario(), 'pu'), null);
  assert.equal(roleSheet(scenario(), 'nobody'), null);
});

test('the sheet carries the Role and its figures', () => {
  const sheet = roleSheet(scenario(), 'sl1');
  assert.equal(sheet.role.id, 'sl1');
  assert.equal(sheet.figures.students, 21);
  assert.equal(sheet.figures.studieplaner, 3);
});

const describe = (row) => [row.kind, row.kind === 'group' ? row.group.id : row.programme.id, row.relationship?.id ?? null];

test('Programmes are listed in the order of the Responsible fors, a Programme group as a row of its own above its Programmes', () => {
  assert.deepEqual(roleSheet(scenario(), 'sl1').rows.map(describe), [
    ['programme', 'p-jazz', 'r1'],
    ['group', 'g', 'r2'],
    ['programme', 'p-ba', null], // Responsible for only through the Programme group
    ['programme', 'p-ma', null],
  ]);
});

test('a row has its students, its Programme group, and the other contacts of the Programme', () => {
  const rows = roleSheet(scenario(), 'sl1').rows;
  assert.deepEqual(rows.map((row) => row.students), [5, 16, 10, 6]);
  assert.deepEqual(rows.map((row) => row.group?.id ?? null), [null, 'g', 'g', 'g']);
  assert.deepEqual(rows[0].contacts.map((c) => c.id), ['pk']); // a Fagkontakt Responsible for it is not a Contact
  assert.deepEqual(rows[2].contacts, []);
  assert.equal(rows[1].contacts, undefined); // a Programme group row has no contacts of its own
});

test('a Programme the Role is Responsible for both directly and through its Programme group is listed once, with its direct Responsible for', () => {
  const s = scenario();
  s.relationships.push({ id: 'r8', type: 'responsible_for', from: 'sl1', to: 'p-ma' });
  assert.deepEqual(roleSheet(s, 'sl1').rows.map(describe), [
    ['programme', 'p-jazz', 'r1'],
    ['group', 'g', 'r2'],
    ['programme', 'p-ba', null],
    ['programme', 'p-ma', 'r8'],
  ]);
});

test('a Programme Responsible for directly is listed under its Programme group\'s row even when its Responsible for comes first', () => {
  const s = scenario();
  s.relationships = [
    { id: 'r8', type: 'responsible_for', from: 'sl1', to: 'p-ma' },
    { id: 'r2', type: 'responsible_for', from: 'sl1', to: 'g' },
  ];
  assert.deepEqual(roleSheet(s, 'sl1').rows.map(describe), [
    ['group', 'g', 'r2'],
    ['programme', 'p-ba', null],
    ['programme', 'p-ma', 'r8'],
  ]);
});

// ADR 0006: a Fagkontakt Advises the Studieledere it serves.
const advising = () => {
  const s = scenario();
  s.nodes.push(
    { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder', fte: 0.4 },
    { id: 'p-folk', kind: 'programme', name: 'Folkemusikk', programmeType: 'BA', students: 7 },
  );
  s.relationships = [
    ...s.relationships.filter((r) => r.from !== 'fk'),
    { id: 'a1', type: 'advises', from: 'fk', to: 'sl1' },
    { id: 'a2', type: 'advises', from: 'fk', to: 'p-ma' }, // to a Programme: does not count
    { id: 'a3', type: 'advises', from: 'fk', to: 'rektor' }, // to a Role that is no Studieleder: does not count
    { id: 'a4', type: 'advises', from: 'fk', to: 'sl2' },
    { id: 'r9', type: 'responsible_for', from: 'sl2', to: 'p-folk' },
    { id: 'r10', type: 'responsible_for', from: 'sl2', to: 'p-jazz' }, // also sl1's: counted once
    { id: 'r11', type: 'advises', from: 'sl2', to: 'fk' }, // the other way: not a Studieleder it advises
  ];
  return s;
};

test("a Fagkontakt's Programmes are those of the Studieledere it advises, each once; its students and share per student follow", () => {
  const { figures } = roleSheet(advising(), 'fk');
  assert.deepEqual(figures.programmes.map((p) => p.id), ['p-jazz', 'p-ba', 'p-ma', 'p-folk']);
  assert.equal(figures.students, 28); // 5 + 10 + 6 + 7, Jazz once
  assert.ok(Math.abs(figures.perStudent - 10 / 28) < 1e-9);
});

test("a Fagkontakt's sheet shows those Programmes grouped as on the Studieleder's sheet, with no Responsible for of its own to remove", () => {
  const rows = roleSheet(advising(), 'fk').rows;
  assert.deepEqual(rows.map(describe), [
    ['programme', 'p-jazz', null],
    ['group', 'g', null],
    ['programme', 'p-ba', null],
    ['programme', 'p-ma', null],
    ['programme', 'p-folk', null],
  ]);
  assert.deepEqual(rows[0].contacts.map((c) => c.id), ['pk']);
});

test("a Fagkontakt's counterparts are read from its own Relationships, not widened through the Programmes it serves", () => {
  const s = advising();
  const { figures } = roleSheet(s, 'fk');
  assert.deepEqual(figures.counterparts.map((c) => c.node.id), ['sl1', 'p-ma', 'rektor', 'sl2']);
  assert.equal(figures.overhead, 4);
});

test('the counterparts are grouped by category, in category order, each with how it connects', () => {
  const { counterparts } = roleSheet(scenario(), 'sl1');
  assert.deepEqual(counterparts.map((c) => [c.category, c.items.map((i) => i.node.id)]), [
    ['Fagkontakt', ['fk']],
    ['Programkontakt', ['pk']],
    ['Programutvalg', ['pu']],
  ]);
  const fk = counterparts[0].items[0];
  assert.deepEqual(fk.connections.map((c) => [c.type, c.outgoing, c.via?.id ?? null]), [
    ['responsible_for', false, 'p-ba'],
    ['responsible_for', false, 'p-jazz'],
    ['line', false, null],
  ]);
});

test('a counterpart that has a Sheet of its own (a resource Role or a Body) can be jumped to; others cannot', () => {
  const s = scenario();
  s.nodes.push({ id: 'unit', kind: 'unit', name: 'Avdeling' });
  s.relationships.push({ id: 'r8', type: 'line', from: 'sl1', to: 'unit' }, { id: 'r9', type: 'advises', from: 'rektor', to: 'sl1' });
  const { counterparts } = roleSheet(s, 'sl1');
  assert.deepEqual(counterparts.flatMap((c) => c.items.map((i) => [i.node.id, i.hasSheet])), [['fk', true], ['pk', true], ['pu', true], ['rektor', false], ['unit', false]]);
});

test('a Body Responsible for the same Programmes as a Role gets the same Programme rows, and deals with the same Nodes', () => {
  const s = scenario();
  s.nodes.push({ id: 'b', kind: 'body', name: 'Fagråd', bodyType: 'Fagråd' });
  s.relationships.push({ id: 'b1', type: 'responsible_for', from: 'b', to: 'p-jazz' }, { id: 'b2', type: 'responsible_for', from: 'b', to: 'g' });
  const ids = (rows) => rows.map((row) => [row.kind, row.kind === 'group' ? row.group.id : row.programme.id, row.students, row.contacts?.map((c) => c.id)]);
  assert.deepEqual(ids(sheetRows(s, 'b')), ids(roleSheet(s, 'sl1').rows));
  assert.deepEqual(sheetRows(s, 'b').map((row) => row.relationship?.id ?? null), ['b1', 'b2', null, null]);
  const others = (id) => counterpartsOf(s, id).map((c) => c.node.id).filter((n) => n !== 'sl1' && n !== 'b').sort();
  assert.deepEqual(others('b'), others('sl1'));
});

test('remove takes away only the Role\'s Responsible for, leaving the Programme, its Programme group and everyone else\'s Responsible for', () => {
  const before = scenario();
  const after = removeResponsibleFor(before, 'sl1', 'p-jazz');
  assert.deepEqual(after.relationships.map((r) => r.id), ['r2', 'r3', 'r4', 'r5', 'r6', 'r7']);
  assert.deepEqual(after.nodes, before.nodes);
  assert.equal(before.relationships.length, 7); // the Scenario passed in is unchanged
});

test('removing the Responsible for to a Programme group leaves the group and its Programmes in place', () => {
  const before = scenario();
  const after = removeResponsibleFor(before, 'sl1', 'g');
  assert.deepEqual(after.nodes, before.nodes);
  assert.deepEqual(roleSheet(after, 'sl1').rows.map(describe), [['programme', 'p-jazz', 'r1']]);
  assert.deepEqual(after.relationships.filter((r) => r.to === 'g').map((r) => r.id), ['r3']); // the Programutvalg is still Responsible for the group
});

test('removing what the Role is not Responsible for changes nothing', () => {
  assert.deepEqual(removeResponsibleFor(scenario(), 'sl1', 'p-ba').relationships, scenario().relationships);
});

test("each row of a Fagkontakt's sheet names the Studieleder it comes through", () => {
  assert.deepEqual(roleSheet(advising(), 'fk').rows.map((row) => row.through.id), ['sl1', 'sl1', 'sl1', 'sl1', 'sl2']);
  assert.equal(roleSheet(advising(), 'sl1').rows[0].through, undefined);
});
