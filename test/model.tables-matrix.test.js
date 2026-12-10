// The dependency matrix (#34): Programmes x parties, and the edit a click on a cell makes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyMatrix, partiesOf, toggleResponsible } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt', 'Programkontakt'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'sl-b', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'fk2', kind: 'role', name: 'Fagkontakt Y', roleType: 'Fagkontakt', fte: 0.2 },
    { id: 'pk', kind: 'role', name: 'Programkontakt Z', roleType: 'Programkontakt' },
    { id: 'pu', kind: 'body', name: 'PU A', bodyType: 'Programutvalg' },
    { id: 'other', kind: 'role', name: 'Rektor', roleType: 'Rektor' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g' },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g' },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r3', type: 'responsible_for', from: 'sl-a', to: 'p-solo' },
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-solo' },
    { id: 'r5', type: 'responsible_for', from: 'fk', to: 'p-ba' },
  ],
  signals: [],
});

const links = (s, to) => s.relationships.filter((r) => r.type === 'responsible_for' && r.to === to).map((r) => r.from).sort();
const rowOf = (matrix, id) => matrix.sections.flatMap((s) => s.rows).find((row) => row.programme.id === id);

test('the columns are every Studieleder, Programutvalg, Fagkontakt and Programkontakt, in that order', () => {
  const { columns } = dependencyMatrix(scenario());
  assert.deepEqual(columns.map((c) => c.node.id), ['sl-a', 'sl-b', 'pu', 'fk', 'fk2', 'pk']);
  assert.deepEqual(columns.map((c) => c.kind), ['studieleder', 'studieleder', 'programutvalg', 'fagkontakt', 'fagkontakt', 'programkontakt']);
});

test('rows are Programmes grouped by Studieleder; a grouped Programme is filled through its group', () => {
  const m = dependencyMatrix(scenario());
  assert.deepEqual(m.sections.map((s) => [s.studieleder?.id, s.rows.map((r) => r.programme.id)]), [
    ['sl-a', ['p-ba', 'p-ma', 'p-solo']],
    ['sl-b', []],
  ]);
  assert.deepEqual(Object.keys(rowOf(m, 'p-ba').filled).sort(), ['fk', 'pu', 'sl-a']);
  assert.deepEqual(Object.keys(rowOf(m, 'p-ma').filled).sort(), ['pu', 'sl-a']);
  assert.equal(rowOf(m, 'p-ba').filled['sl-a'].via.id, 'g');
  assert.equal(rowOf(m, 'p-solo').filled['sl-a'].via, null);
});

test('row counts are the filled cells of a Programme, column counts the Programmes of a column', () => {
  const m = dependencyMatrix(scenario());
  assert.equal(rowOf(m, 'p-solo').count, 2);
  assert.equal(rowOf(m, 'p-ma').count, 2);
  const count = (id) => m.columns.find((c) => c.node.id === id).count;
  assert.deepEqual(['sl-a', 'sl-b', 'pu', 'fk', 'fk2', 'pk'].map(count), [3, 0, 2, 2, 0, 0]);
});

test('a Scenario without Programmes has columns and no rows', () => {
  const m = dependencyMatrix({ nodes: [{ id: 'sl', kind: 'role', name: 'S', roleType: 'Studieleder' }], relationships: [] });
  assert.equal(m.columns.length, 1);
  assert.deepEqual(m.sections.map((s) => s.rows), [[]]);
});

test('clicking a Studieleder cell moves the Programme: its single Studieleder link is replaced', () => {
  const next = toggleResponsible(scenario(), 'p-solo', 'sl-b');
  assert.equal(partiesOf(next, 'p-solo').studieleder.id, 'sl-b');
  assert.deepEqual(links(next, 'p-solo'), ['fk', 'sl-b']);
});

test('clicking the filled Studieleder cell removes the link; Programutvalg too', () => {
  const next = toggleResponsible(scenario(), 'p-solo', 'sl-a');
  assert.deepEqual(links(next, 'p-solo'), ['fk']);
  const added = toggleResponsible(scenario(), 'p-solo', 'pu');
  assert.deepEqual(links(added, 'p-solo'), ['fk', 'pu', 'sl-a']);
});

test('a Fagkontakt cell adds one more link and keeps the other contacts of that type', () => {
  const next = toggleResponsible(scenario(), 'p-solo', 'fk2');
  assert.deepEqual(links(next, 'p-solo'), ['fk', 'fk2', 'sl-a']);
  const again = toggleResponsible(next, 'p-solo', 'fk');
  assert.deepEqual(links(again, 'p-solo'), ['fk2', 'sl-a']);
});

test('a Programkontakt cell adds and removes its link', () => {
  const next = toggleResponsible(scenario(), 'p-solo', 'pk');
  assert.deepEqual(links(next, 'p-solo'), ['fk', 'pk', 'sl-a']);
  assert.deepEqual(links(toggleResponsible(next, 'p-solo', 'pk'), 'p-solo'), ['fk', 'sl-a']);
});

test('a Studieleder cell of a grouped Programme changes the group and every Programme follows', () => {
  const next = toggleResponsible(scenario(), 'p-ma', 'sl-b');
  assert.deepEqual(links(next, 'g'), ['pu', 'sl-b']);
  assert.deepEqual(links(next, 'p-ma'), []);
  assert.equal(partiesOf(next, 'p-ba').studieleder.id, 'sl-b');
  assert.equal(partiesOf(next, 'p-ma').studieleder.id, 'sl-b');
});

test('removing the group\'s Studieleder from a grouped Programme clears the group and the members\' links to that party only', () => {
  const s = scenario();
  s.relationships.push({ id: 'r9', type: 'responsible_for', from: 'sl-b', to: 'p-ba' }, { id: 'r10', type: 'responsible_for', from: 'sl-a', to: 'p-ma' });
  const next = toggleResponsible(s, 'p-ma', 'sl-a');
  assert.deepEqual(links(next, 'g'), ['pu']);
  assert.deepEqual(links(next, 'p-ma'), []);
  assert.deepEqual(links(next, 'p-ba'), ['fk', 'sl-b']); // another party's direct link stays
});

test('removing a direct-only Studieleder of a grouped Programme keeps the group\'s Studieleder', () => {
  const s = scenario();
  s.relationships.push({ id: 'r9', type: 'responsible_for', from: 'sl-b', to: 'p-ba' });
  const next = toggleResponsible(s, 'p-ba', 'sl-b');
  assert.deepEqual(links(next, 'p-ba'), ['fk']);
  assert.deepEqual(links(next, 'g'), ['pu', 'sl-a']);
});

test('a contact cell of a grouped Programme adds the link to the group, and the other Programmes follow', () => {
  const next = toggleResponsible(scenario(), 'p-ma', 'fk2');
  assert.deepEqual(links(next, 'g'), ['fk2', 'pu', 'sl-a']);
  assert.deepEqual(Object.keys(rowOf(dependencyMatrix(next), 'p-ba').filled).sort(), ['fk', 'fk2', 'pu', 'sl-a']);
});

test('adding a contact to a group drops the members\' own link to it', () => {
  const next = toggleResponsible(scenario(), 'p-ma', 'fk');
  assert.deepEqual(links(next, 'g'), ['fk', 'pu', 'sl-a']);
  assert.deepEqual(links(next, 'p-ba'), []);
});

test('removing a contact that is in a group removes the group\'s link; a direct-only link just that one', () => {
  const grouped = toggleResponsible(scenario(), 'p-ma', 'fk2');
  assert.deepEqual(links(toggleResponsible(grouped, 'p-ba', 'fk2'), 'g'), ['pu', 'sl-a']);
  // fk is linked to p-ba only: removing it from p-ba leaves p-ma and the group alone.
  const direct = toggleResponsible(scenario(), 'p-ba', 'fk');
  assert.deepEqual(links(direct, 'p-ba'), []);
  assert.deepEqual(links(direct, 'g'), ['pu', 'sl-a']);
});

test('a click on something that is not a Programme or not a party changes nothing', () => {
  const s = scenario();
  assert.equal(toggleResponsible(s, 'g', 'fk'), s);
  assert.equal(toggleResponsible(s, 'p-solo', 'other'), s);
  assert.equal(toggleResponsible(s, 'p-solo', 'missing'), s);
});
