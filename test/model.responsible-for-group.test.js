// Responsible for a Programme group (#25): a Role or Body Responsible for a
// group is Responsible for each Programme in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRelationship, responsibleFor, validateScenario } from '../app/model/index.js';

const base = () => ({
  bodyTypes: ['Utvalg'],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA', 'MA', 'VU', 'Other'],
  nodes: [
    { id: 'n-sl', kind: 'role', name: 'Kirkemusikk', roleType: 'Studieleder' },
    { id: 'n-pu', kind: 'body', name: 'PU kirkemusikk', bodyType: 'Utvalg' },
    { id: 'n-unit', kind: 'unit', name: 'Seksjon 1' },
    { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', group: 'n-g' },
  ],
  relationships: [],
  signals: [],
});

test('a Role or a Body can be Responsible for a Programme group; a Unit cannot', () => {
  let scenario = base();
  for (const from of ['n-sl', 'n-pu']) {
    const result = addRelationship(scenario, { type: 'responsible_for', from, to: 'n-g' });
    assert.deepEqual(result.errors, []);
    scenario = result.scenario;
  }
  assert.deepEqual(validateScenario(scenario), []);

  const wrong = addRelationship(scenario, { type: 'responsible_for', from: 'n-unit', to: 'n-g' });
  assert.deepEqual(wrong.errors.map((e) => e.code), ['invalid-responsibility']);
});

test('responsibleFor lists who is Responsible for a Programme directly and through its group', () => {
  const scenario = {
    ...base(),
    relationships: [
      { id: 'r-pu', type: 'responsible_for', from: 'n-pu', to: 'n-g' },
      { id: 'r-sl', type: 'responsible_for', from: 'n-sl', to: 'n-ba' },
      { id: 'r-adv', type: 'advises', from: 'n-sl', to: 'n-pu' },
    ],
  };
  const summary = (list) => list.map(({ node, relationship, group }) => [node.id, relationship.id, group?.id ?? null]);
  assert.deepEqual(summary(responsibleFor(scenario, 'n-ba')), [
    ['n-sl', 'r-sl', null],
    ['n-pu', 'r-pu', 'n-g'],
  ]);
  assert.deepEqual(summary(responsibleFor(scenario, 'n-ma')), [['n-pu', 'r-pu', 'n-g']]);
});
