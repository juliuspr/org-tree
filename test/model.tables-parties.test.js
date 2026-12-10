// Who is Responsible for what, as the tables read it (#30).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partiesOf, programmesOfRole } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'sl', kind: 'role', name: 'SL', roleType: 'Studieleder' },
    { id: 'pu', kind: 'body', name: 'PU', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'K', programmeType: 'BA', group: 'g' },
    { id: 'p-ma', kind: 'programme', name: 'K', programmeType: 'MA', group: 'g' },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'p-other', kind: 'programme', name: 'Other', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl', to: 'p-solo' },
    { id: 'r3', type: 'responsible_for', from: 'sl', to: 'p-ba' }, // also direct: still counted once
    { id: 'r4', type: 'responsible_for', from: 'pu', to: 'p-other' },
    { id: 'r5', type: 'advises', from: 'sl', to: 'pu' },
  ],
};

test('the Programmes of a Role are those it is Responsible for, with the Programmes of each Programme group, each once', () => {
  assert.deepEqual(programmesOfRole(scenario, 'sl').map((p) => p.id), ['p-ba', 'p-ma', 'p-solo']);
  assert.deepEqual(programmesOfRole(scenario, 'pu').map((p) => p.id), ['p-other']);
  assert.deepEqual(programmesOfRole(scenario, 'nobody'), []);
});

test('partiesOf names the Studieleder and Programutvalg of a Programme, directly or via its Programme group', () => {
  const grouped = partiesOf(scenario, 'p-ma');
  assert.equal(grouped.studieleder.id, 'sl');
  assert.equal(grouped.studielederVia.id, 'g');
  assert.equal(grouped.programutvalg, null);
  const direct = partiesOf(scenario, 'p-solo');
  assert.equal(direct.studieleder.id, 'sl');
  assert.equal(direct.studielederVia, null);
  assert.equal(partiesOf(scenario, 'p-other').programutvalg.id, 'pu');
});
