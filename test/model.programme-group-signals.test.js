// Signals through a Programme group (#25): a group is a Node like any other,
// so it can be a Pathway's Entry point, End point or the Node of a Hop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addHop, addPathway, addSignal, classifyHops, endPoint, entryPoint, validateScenario } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Utvalg'],
  nodes: [
    { id: 'n-pu', kind: 'body', name: 'PU kirkemusikk', bodyType: 'Utvalg' },
    { id: 'n-g', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-g' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
  ],
  relationships: [{ id: 'r-pu', type: 'responsible_for', from: 'n-pu', to: 'n-g' }],
  signals: [],
});

test('a Pathway can start at, pass through and end at a Programme group', () => {
  let s = scenario();
  let signal;
  let pathway;
  ({ scenario: s, signal } = addSignal(s, { name: 'Emneevaluering' }));
  ({ scenario: s, pathway } = addPathway(s, signal.id, { name: 'as it is', outcome: 'unknown' }));
  s = addHop(s, pathway.id, { from: 'n-g', to: 'n-pu', channel: 'email' });
  s = addHop(s, pathway.id, { to: 'n-g', channel: 'meeting' });

  assert.deepEqual(validateScenario(s), []);
  const recorded = s.signals[0].pathways[0];
  assert.equal(entryPoint(recorded), 'n-g');
  assert.equal(endPoint(recorded), 'n-g');
  assert.deepEqual(classifyHops(s, recorded).map((h) => h.offStructure), [false, false]);
});
