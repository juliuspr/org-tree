// Deleting and emptying a Programme group: copying Responsible for onto its
// Programmes, and the empty group, through the model module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupProgrammes, removeNode, validateScenario } from '../app/model/index.js';

const scenario = () => {
  const base = {
    bodyTypes: ['Utvalg'],
    programmeTypes: ['BA', 'MA'],
    nodes: [
      { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA' },
      { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA' },
      { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Utvalg' },
      { id: 'n-pu2', kind: 'body', name: 'PU2', bodyType: 'Utvalg' },
    ],
    relationships: [],
    signals: [],
  };
  return groupProgrammes(base, ['n-ba', 'n-ma'], 'Kirkemusikk');
};

test('deleting a Programme group can copy each Responsible for to it onto every Programme in it', () => {
  const { scenario: s0, group } = scenario();
  const s = {
    ...s0,
    relationships: [
      { id: 'r1', type: 'responsible_for', from: 'n-pu', to: group.id, note: 'n' },
      { id: 'r2', type: 'responsible_for', from: 'n-pu2', to: 'n-ba' },
    ],
  };
  const after = removeNode(s, group.id, { copyResponsibleFor: true });
  const pairs = after.relationships.map((r) => [r.type, r.from, r.to]);
  assert.deepEqual(pairs.sort(), [
    ['responsible_for', 'n-pu', 'n-ba'],
    ['responsible_for', 'n-pu', 'n-ma'],
    ['responsible_for', 'n-pu2', 'n-ba'],
  ]);
  assert.equal(after.relationships.find((r) => r.to === 'n-ma').note, 'n');
  assert.equal(new Set(after.relationships.map((r) => r.id)).size, 3);
  assert.deepEqual(validateScenario(after), []);
});

test('copying skips a Responsible for the Programme already has from the same Role or Body', () => {
  const { scenario: s0, group } = scenario();
  const s = {
    ...s0,
    relationships: [
      { id: 'r1', type: 'responsible_for', from: 'n-pu', to: group.id },
      { id: 'r2', type: 'responsible_for', from: 'n-pu', to: 'n-ba', note: 'own' },
    ],
  };
  const after = removeNode(s, group.id, { copyResponsibleFor: true });
  assert.deepEqual(
    after.relationships.map((r) => [r.id, r.to]),
    [['r2', 'n-ba'], [after.relationships[1].id, 'n-ma']],
  );
});

test('without the copy option, deleting a Programme group removes its Responsible for and copies nothing', () => {
  const { scenario: s0, group } = scenario();
  const s = { ...s0, relationships: [{ id: 'r1', type: 'responsible_for', from: 'n-pu', to: group.id }] };
  assert.deepEqual(removeNode(s, group.id).relationships, []);
});
