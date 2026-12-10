// setResponsible (#31): move a Programme or Programme group to another
// Studieleder or Programutvalg by replacing its Responsible for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partiesOf, programmeLedger, setResponsible } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'sl-b', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt' },
    { id: 'pu-a', kind: 'body', name: 'PU A', bodyType: 'Programutvalg' },
    { id: 'pu-b', kind: 'body', name: 'PU B', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g' },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g' },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'pu-a', to: 'g' },
    { id: 'r3', type: 'responsible_for', from: 'sl-a', to: 'p-solo' },
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-solo' },
    { id: 'r5', type: 'responsible_for', from: 'pu-a', to: 'p-solo' },
  ],
  signals: [],
});

const responsibleFor = (s, to) => s.relationships.filter((r) => r.type === 'responsible_for' && r.to === to).map((r) => r.from);

test('a Programme moves to another Studieleder: the old Responsible for is replaced, others stay', () => {
  const next = setResponsible(scenario(), 'p-solo', 'studieleder', 'sl-b');
  assert.deepEqual(responsibleFor(next, 'p-solo').sort(), ['fk', 'pu-a', 'sl-b']);
  assert.equal(partiesOf(next, 'p-solo').studieleder.id, 'sl-b');
  assert.equal(next.relationships.filter((r) => r.to === 'p-solo').every((r) => r.type === 'responsible_for'), true);
});

test('a Programme moves to another Programutvalg', () => {
  const next = setResponsible(scenario(), 'p-solo', 'programutvalg', 'pu-b');
  assert.deepEqual(responsibleFor(next, 'p-solo').sort(), ['fk', 'pu-b', 'sl-a']);
});

test('choosing nobody removes the Responsible for', () => {
  const next = setResponsible(scenario(), 'p-solo', 'studieleder', null);
  assert.deepEqual(responsibleFor(next, 'p-solo').sort(), ['fk', 'pu-a']);
});

test('choosing nobody when there is none changes nothing', () => {
  const before = scenario();
  assert.equal(setResponsible(before, 'g', 'programutvalg', null).relationships.length, 4);
  const bare = setResponsible(before, 'p-solo', 'studieleder', null);
  assert.equal(setResponsible(bare, 'p-solo', 'studieleder', null), bare);
});

test('choosing the Studieleder it already has changes nothing', () => {
  const before = scenario();
  assert.deepEqual(setResponsible(before, 'p-solo', 'studieleder', 'sl-a').relationships.map((r) => r.id).sort(), ['r1', 'r2', 'r3', 'r4', 'r5']);
});

test('a Programme without a Responsible for of that kind gets one', () => {
  const start = setResponsible(scenario(), 'p-solo', 'studieleder', null);
  const next = setResponsible(start, 'p-solo', 'studieleder', 'sl-b');
  assert.equal(partiesOf(next, 'p-solo').studieleder.id, 'sl-b');
});

test('a Programme group moves as one: every Programme of it follows', () => {
  const next = setResponsible(scenario(), 'g', 'studieleder', 'sl-b');
  assert.deepEqual(responsibleFor(next, 'g').sort(), ['pu-a', 'sl-b']);
  for (const id of ['p-ba', 'p-ma']) {
    assert.equal(partiesOf(next, id).studieleder.id, 'sl-b');
    assert.equal(partiesOf(next, id).studielederVia.id, 'g');
  }
  const { sections } = programmeLedger(next);
  assert.deepEqual(sections.find((s) => s.studieleder?.id === 'sl-b').rows.map((r) => r.kind), ['group', 'programme', 'programme']);
});

test('a direct Responsible for on a grouped Programme is refused: the Scenario is returned unchanged', () => {
  const before = scenario();
  assert.equal(setResponsible(before, 'p-ba', 'studieleder', 'sl-b'), before);
  assert.equal(setResponsible(before, 'p-ba', 'programutvalg', null), before);
});

test('a Role of the wrong type, or a target that is not a Programme or group, is refused', () => {
  const before = scenario();
  assert.equal(setResponsible(before, 'p-solo', 'studieleder', 'fk'), before);
  assert.equal(setResponsible(before, 'p-solo', 'programutvalg', 'sl-b'), before);
  assert.equal(setResponsible(before, 'sl-a', 'studieleder', 'sl-b'), before);
  assert.equal(setResponsible(before, 'nobody', 'studieleder', 'sl-b'), before);
  assert.equal(setResponsible(before, 'p-solo', 'fagkontakt', 'sl-b'), before);
});

test('setResponsible leaves the Scenario it was given untouched', () => {
  const before = scenario();
  setResponsible(before, 'p-solo', 'studieleder', 'sl-b');
  assert.deepEqual(before, scenario());
});

// nmh-v1 shape: the group carries only a Programutvalg; its Programmes have direct Studieleder links.
const nmhShaped = () => ({
  ...scenario(),
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'pu-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl-a', to: 'p-ba' },
    { id: 'r3', type: 'responsible_for', from: 'sl-a', to: 'p-ma' },
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-ba' },
    { id: 'r5', type: 'responsible_for', from: 'pu-b', to: 'p-solo' },
  ],
});

test('a group edit also removes that kind of direct Responsible for from its Programmes, so the group row wins', () => {
  const next = setResponsible(nmhShaped(), 'g', 'studieleder', 'sl-b');
  assert.deepEqual(responsibleFor(next, 'g').sort(), ['pu-a', 'sl-b']);
  for (const id of ['p-ba', 'p-ma']) {
    assert.equal(partiesOf(next, id).studieleder.id, 'sl-b');
    assert.equal(partiesOf(next, id).studielederVia.id, 'g');
  }
  assert.deepEqual(responsibleFor(next, 'p-ba'), ['fk']); // contacts stay
  assert.deepEqual(responsibleFor(next, 'p-solo'), ['pu-b']); // other Programmes untouched
});

test('a group edit leaves the other kind of direct link on its Programmes alone', () => {
  const start = nmhShaped();
  start.relationships.push({ id: 'r6', type: 'responsible_for', from: 'pu-b', to: 'p-ma' });
  const next = setResponsible(start, 'g', 'studieleder', 'sl-b');
  assert.deepEqual(responsibleFor(next, 'p-ma'), ['pu-b']);
});

test('choosing the group\'s own Studieleder again still clears the Programmes\' direct links', () => {
  const start = nmhShaped();
  start.relationships.push({ id: 'r7', type: 'responsible_for', from: 'sl-a', to: 'g' });
  const next = setResponsible(start, 'g', 'studieleder', 'sl-a');
  assert.deepEqual(responsibleFor(next, 'p-ma'), []);
  assert.equal(partiesOf(next, 'p-ma').studieleder.id, 'sl-a');
});

test('a group edit that changes nothing returns the Scenario', () => {
  const before = scenario();
  assert.equal(setResponsible(before, 'g', 'studieleder', 'sl-a'), before);
});

test('choosing the group\'s own Studieleder again keeps its Relationship where it was in the list', () => {
  const start = nmhShaped();
  start.relationships = [
    { id: 'r0', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl-a', to: 'p-ba' },
    { id: 'r5', type: 'responsible_for', from: 'pu-b', to: 'p-solo' },
  ];
  const next = setResponsible(start, 'g', 'studieleder', 'sl-a');
  assert.deepEqual(next.relationships.map((r) => r.id), ['r0', 'r5']);
});

test('"—" on a Programme group removes its Studieleder and the direct ones on its Programmes', () => {
  const start = nmhShaped();
  start.relationships.push({ id: 'r8', type: 'responsible_for', from: 'sl-b', to: 'g' });
  const next = setResponsible(start, 'g', 'studieleder', null);
  assert.deepEqual(responsibleFor(next, 'g'), ['pu-a']);
  assert.deepEqual(responsibleFor(next, 'p-ba'), ['fk']);
  assert.equal(partiesOf(next, 'p-ma').studieleder, null);
});

test('"—" on a group whose Programmes have direct links, and no link of its own, removes the direct links', () => {
  const next = setResponsible(nmhShaped(), 'g', 'studieleder', null);
  assert.equal(partiesOf(next, 'p-ba').studieleder, null);
  assert.deepEqual(responsibleFor(next, 'p-ma'), []);
});

test('only Programmes count as members of a group: a Role carrying a stray group field keeps its links', () => {
  const start = nmhShaped();
  start.nodes.push({ id: 'stray', kind: 'unit', name: 'Stray', group: 'g' });
  start.relationships.push({ id: 'r9', type: 'responsible_for', from: 'sl-a', to: 'stray' });
  const next = setResponsible(start, 'g', 'studieleder', 'sl-b');
  assert.deepEqual(responsibleFor(next, 'stray'), ['sl-a']);
});
