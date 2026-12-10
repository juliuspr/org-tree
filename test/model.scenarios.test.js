import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duplicateScenario, newScenarioId, validateScenario } from '../app/model/index.js';

const original = {
  bodyTypes: ['Styre'],
  nodes: [
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'n-rector', kind: 'role', name: 'Rektor', position: { x: 10, y: 20 } },
  ],
  relationships: [{ id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' }],
  signals: [
    {
      id: 's-1',
      name: 'Complaint',
      pathways: [
        {
          id: 'p-1',
          name: 'as it is',
          outcome: 'lost',
          hops: [{ from: 'n-rector', to: 'n-board', channel: 'email' }],
        },
      ],
    },
  ],
};

test('duplicating a Scenario keeps every Node, Relationship, Signal and Pathway id', () => {
  const copy = duplicateScenario(original);
  assert.deepEqual(copy.nodes.map((n) => n.id), ['n-board', 'n-rector']);
  assert.deepEqual(copy.relationships.map((r) => r.id), ['r-1']);
  assert.deepEqual(copy.signals.map((s) => s.id), ['s-1']);
  assert.deepEqual(copy.signals[0].pathways.map((p) => p.id), ['p-1']);
  assert.deepEqual(copy, original);
  assert.deepEqual(validateScenario(copy), []);
});

test('a duplicated Scenario is independent of the original', () => {
  const before = structuredClone(original);
  const copy = duplicateScenario(original);
  copy.nodes[1].position.x = 999;
  copy.nodes.push({ id: 'n-new', kind: 'unit', name: 'New' });
  copy.bodyTypes.push('Komité');
  copy.signals[0].pathways[0].hops[0].channel = 'meeting';
  assert.deepEqual(original, before);
});

test('a new Scenario id is a readable slug of its name', () => {
  assert.equal(newScenarioId('Nåsituasjon', []), 'nasituasjon');
  assert.equal(
    newScenarioId('Forslag A: Færre utvalg, økt ansvar', []),
    'forslag-a-faerre-utvalg-okt-ansvar',
  );
});

test('a new Scenario id never clashes with an existing one', () => {
  assert.equal(newScenarioId('Forslag A', ['forslag-a']), 'forslag-a-2');
  assert.equal(newScenarioId('Forslag A', ['forslag-a', 'forslag-a-2']), 'forslag-a-3');
});

test('a name with no usable characters still gets an id', () => {
  assert.equal(newScenarioId('???', []), 'scenario');
  assert.equal(newScenarioId('', ['scenario']), 'scenario-2');
});
