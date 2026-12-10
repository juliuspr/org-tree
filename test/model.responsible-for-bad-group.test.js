// responsibleFor only follows a Programme's `group` to a Programme group: a
// hand-edited `group` naming some other Node gives no responsibility through it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responsibleFor } from '../app/model/index.js';

test('a group field naming a Node that is not a Programme group adds no one Responsible through it', () => {
  const scenario = {
    nodes: [
      { id: 'n-pu', kind: 'body', name: 'PU jazz', bodyType: 'Utvalg' },
      { id: 'n-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
      { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-jazz' },
    ],
    relationships: [{ id: 'r-pu', type: 'responsible_for', from: 'n-pu', to: 'n-jazz' }],
    signals: [],
  };
  assert.deepEqual(responsibleFor(scenario, 'n-ba'), []);
});
