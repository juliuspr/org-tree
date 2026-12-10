// Whether two Nodes are a Programme group and one of its own Programmes, in
// either order: the canvas draws the arrow between them across the frame's
// title strip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGroupAndOwnProgramme } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
    { id: 'n-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'n-odd', kind: 'programme', name: 'Odd', programmeType: 'BA', group: 'n-jazz' },
    { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Utvalg' },
  ],
  relationships: [],
  signals: [],
};

test('a Programme group and its own Programme are a pair, in either order; others are not', () => {
  assert.equal(isGroupAndOwnProgramme(scenario, 'n-g', 'n-ba'), true);
  assert.equal(isGroupAndOwnProgramme(scenario, 'n-ba', 'n-g'), true);
  assert.equal(isGroupAndOwnProgramme(scenario, 'n-g', 'n-jazz'), false);
  assert.equal(isGroupAndOwnProgramme(scenario, 'n-pu', 'n-g'), false);
  assert.equal(isGroupAndOwnProgramme(scenario, 'n-odd', 'n-jazz'), false, 'group must name a Programme group');
});
