// addProgramme, deleteProgramme and the Studieleder's Programme group (#32):
// the edits behind the New Programme and Delete Programme dialogs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProgramme, deleteProgramme, partiesOf, programmeGroupOfStudieleder, validateScenario } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'sl-b', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' },
    { id: 'pu', kind: 'body', name: 'PU', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g' },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl-b', to: 'p-solo' },
  ],
  signals: [],
});
const added = (before, after) => after.nodes.find((n) => !before.nodes.some((b) => b.id === n.id));

test('a Programme added without a Programme group is Responsible-for\'d by the chosen Studieleder and Programutvalg', () => {
  const before = scenario();
  const next = addProgramme(before, { name: ' Orgel ', programmeType: 'MA', students: 7, studieleder: 'sl-b', programutvalg: 'pu' });
  const node = added(before, next);
  assert.deepEqual({ ...node, id: undefined }, { id: undefined, kind: 'programme', name: 'Orgel', programmeType: 'MA', students: 7 });
  const parties = partiesOf(next, node.id);
  assert.equal(parties.studieleder.id, 'sl-b');
  assert.equal(parties.programutvalg.id, 'pu');
  assert.deepEqual(validateScenario(next), []);
});

test('a Programme added to a Programme group joins it and gets no Responsible for of its own', () => {
  const before = scenario();
  const next = addProgramme(before, { name: 'Komposisjon', programmeType: 'MA', group: 'g', studieleder: 'sl-a', programutvalg: 'pu' });
  const node = added(before, next);
  assert.equal(node.group, 'g');
  assert.equal(next.relationships.length, before.relationships.length);
  assert.equal(partiesOf(next, node.id).studielederVia.id, 'g');
});

test('without students, Studieleder or Programutvalg the Programme has none of them', () => {
  const before = scenario();
  const next = addProgramme(before, { name: 'Ny', programmeType: 'BA', students: null });
  assert.equal('students' in added(before, next), false);
  assert.equal(next.relationships.length, before.relationships.length);
});

test('a blank name, or a group that is not a Programme group, adds nothing', () => {
  const before = scenario();
  assert.equal(addProgramme(before, { name: '  ', programmeType: 'BA' }), before);
  assert.equal(addProgramme(before, { name: 'X', programmeType: 'BA', group: 'p-solo' }), before);
});

test('deleting a Programme removes it and its Relationships', () => {
  const before = scenario();
  const next = deleteProgramme(before, 'p-solo');
  assert.equal(next.nodes.some((n) => n.id === 'p-solo'), false);
  assert.deepEqual(next.relationships.map((r) => r.id), ['r1']);
});

test('deleting the last Programme of a Programme group pins the emptied group where it was drawn', () => {
  const next = deleteProgramme(scenario(), 'p-ba', { drawnAt: new Map([['g', { x: 10.4, y: 20.6 }]]) });
  assert.deepEqual(next.nodes.find((n) => n.id === 'g').position, { x: 10, y: 21 });
});

test('only a Programme can be deleted this way', () => {
  const before = scenario();
  assert.equal(deleteProgramme(before, 'g'), before);
  assert.equal(deleteProgramme(before, 'nobody'), before);
});

test('a Studieleder\'s Programme group is the one it is Responsible for', () => {
  const s = scenario();
  assert.equal(programmeGroupOfStudieleder(s, 'sl-a').id, 'g');
  assert.equal(programmeGroupOfStudieleder(s, 'sl-b'), null);
  assert.equal(programmeGroupOfStudieleder(s, 'nobody'), null);
});
