// A Hop between a Role or Body and a Programme follows a Responsible for to
// the Programme's group: Responsible for a Programme group means Responsible
// for each Programme in it (GLOSSARY).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'n-pu', kind: 'body', name: 'PU kirkemusikk', bodyType: 'Utvalg' },
    { id: 'n-other', kind: 'role', name: 'Rektor' },
    { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
    { id: 'n-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [{ id: 'r-pu', type: 'responsible_for', from: 'n-pu', to: 'n-g' }],
  signals: [],
};

const classify = (hops) => classifyHops(scenario, { hops: hops.map(([from, to]) => ({ from, to, channel: 'email' })) });

test('a Hop between a Role or Body and a Programme whose group it is Responsible for is on-structure, in either direction', () => {
  const [down, up] = classify([
    ['n-pu', 'n-ba'],
    ['n-ba', 'n-pu'],
  ]);
  assert.equal(down.offStructure, false);
  assert.deepEqual(down.relationships, ['r-pu']);
  assert.equal(up.offStructure, false);
  assert.deepEqual(up.relationships, ['r-pu']);
});

test('a Responsible for to a group does not reach Programmes outside it, nor other Nodes', () => {
  const [solo, other] = classify([
    ['n-pu', 'n-solo'],
    ['n-other', 'n-ba'],
  ]);
  assert.equal(solo.offStructure, true);
  assert.equal(other.offStructure, true);
});
