// Removing a Programme takes its Variants with it, and every Relationship
// from or to them, so no Variant is left without a Programme. Removing a
// Variant takes only its own Relationships. A duplicated Scenario keeps
// Variants with the same ids (#43).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duplicateScenario, removeNode, validateScenario } from '../app/model/index.js';

const scenario = {
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
    { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
    { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl' },
    { id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bukl' },
    { id: 'n-orgel', kind: 'variant', name: 'Orgel', programme: 'n-bamp' },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
  ],
  relationships: [
    { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-slagverk' },
    { id: 'r-2', type: 'responsible_for', from: 'n-rector', to: 'n-klaver' },
    { id: 'r-3', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
    { id: 'r-4', type: 'placed_in', from: 'n-utho11', to: 'n-orgel' },
  ],
  signals: [
    {
      id: 's-1',
      name: 'Ny plan',
      pathways: [
        {
          id: 'p-1',
          name: 'Som i dag',
          outcome: 'unknown',
          hops: [
            { from: 'n-rector', to: 'n-klaver', channel: 'email' },
            { from: 'n-klaver', to: 'n-utho11', channel: 'email' },
          ],
        },
      ],
    },
  ],
};

const ids = (list) => list.map((x) => x.id);

test('removing a Programme removes its Variants and every Relationship from or to them', () => {
  const after = removeNode(scenario, 'n-bukl');
  assert.deepEqual(ids(after.nodes), ['n-bamp', 'n-orgel', 'n-utho11', 'n-rector']);
  assert.deepEqual(ids(after.relationships), ['r-4']);
  assert.deepEqual(validateScenario(after), []);
});

test('removing a Programme takes its Variants out of the Pathways too', () => {
  const after = removeNode(scenario, 'n-bukl');
  const nodesInHops = after.signals[0].pathways[0].hops.flatMap((h) => [h.from, h.to]);
  assert.ok(!nodesInHops.includes('n-klaver'));
});

test('removing a Variant removes only its own Relationships and leaves its Programme', () => {
  const after = removeNode(scenario, 'n-slagverk');
  assert.deepEqual(ids(after.nodes), ['n-bukl', 'n-bamp', 'n-klaver', 'n-orgel', 'n-utho11', 'n-rector']);
  assert.deepEqual(ids(after.relationships), ['r-2', 'r-3', 'r-4']);
});

test('a duplicated Scenario keeps its Variants with the same ids', () => {
  const copy = duplicateScenario(scenario);
  assert.deepEqual(copy, scenario);
  assert.notEqual(copy.nodes, scenario.nodes);
});
