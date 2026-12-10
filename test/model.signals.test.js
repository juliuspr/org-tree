// Editing Signals, Pathways and Hops through the model module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addHop,
  addPathway,
  addSignal,
  endPoint,
  entryPoint,
  findPathway,
  moveHop,
  pathwaysUsingNode,
  removeHop,
  removeNode,
  removePathway,
  removeSignal,
  updateHop,
  updatePathway,
  updateSignal,
  validateScenario,
} from '../app/model/index.js';

const base = () => ({
  bodyTypes: ['Utvalg'],
  nodes: [
    { id: 'n-a', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-b', kind: 'unit', name: 'Avdeling' },
    { id: 'n-c', kind: 'role', name: 'Rådgiver' },
    { id: 'n-d', kind: 'body', name: 'Utvalget', bodyType: 'Utvalg' },
  ],
  relationships: [{ id: 'r-1', type: 'line', from: 'n-c', to: 'n-b' }],
  signals: [],
});

/** A Scenario with one Signal whose Pathway visits `stops` in order. */
const withPath = (stops, channels = stops.slice(1).map((_, i) => `c${i + 1}`)) => ({
  ...base(),
  signals: [
    {
      id: 's-1',
      name: 'Klage',
      pathways: [
        {
          id: 'p-1',
          name: 'as it is',
          outcome: 'lost',
          hops: stops.slice(1).map((to, i) => ({ from: stops[i], to, channel: channels[i] })),
        },
      ],
    },
  ],
});
const hopsOf = (scenario) => findPathway(scenario, 'p-1').pathway.hops.map((h) => `${h.from}>${h.to}:${h.channel}`);

test('addSignal adds a named Signal with no Pathways; updateSignal sets and clears its fields', () => {
  const before = base();
  const { scenario, signal } = addSignal(before, { name: 'Klage på undervisning' });
  assert.match(signal.id, /^s-/);
  assert.deepEqual(scenario.signals, [{ id: signal.id, name: 'Klage på undervisning', pathways: [] }]);
  assert.equal(before.signals.length, 0, 'the original is untouched');

  const edited = updateSignal(scenario, signal.id, { description: 'From students', frequency: '~200/year' });
  assert.equal(edited.signals[0].frequency, '~200/year');
  const cleared = updateSignal(edited, signal.id, { frequency: '  ', description: undefined });
  assert.deepEqual(Object.keys(cleared.signals[0]).sort(), ['id', 'name', 'pathways']);
  assert.deepEqual(validateScenario(cleared), []);
});

test('addPathway adds a named Pathway with an outcome and no Hops; updatePathway changes them', () => {
  const { scenario: s1, signal } = addSignal(base(), { name: 'Klage' });
  const { scenario: s2, pathway } = addPathway(s1, signal.id, { name: 'as it is' });
  assert.match(pathway.id, /^p-/);
  assert.deepEqual(pathway, { id: pathway.id, name: 'as it is', outcome: 'unknown', hops: [] });
  const s3 = updatePathway(s2, pathway.id, { outcome: 'lost', name: 'as intended' });
  assert.deepEqual(findPathway(s3, pathway.id), {
    signal: s3.signals[0],
    pathway: { ...pathway, name: 'as intended', outcome: 'lost' },
  });
  assert.deepEqual(validateScenario(s3), []);
});

test('removePathway and removeSignal take them out', () => {
  const s = withPath(['n-a', 'n-b']);
  assert.deepEqual(removePathway(s, 'p-1').signals[0].pathways, []);
  assert.deepEqual(removeSignal(s, 's-1').signals, []);
});

test('recording: addHop continues from the End point to the clicked Node, or from a given Node', () => {
  const { scenario: s1, signal } = addSignal(base(), { name: 'Klage' });
  const { scenario: s2, pathway } = addPathway(s1, signal.id, { name: 'as it is' });
  const s3 = addHop(s2, pathway.id, { from: 'n-a', to: 'n-b' });
  const s4 = addHop(s3, pathway.id, { to: 'n-d' });
  const recorded = findPathway(s4, pathway.id).pathway;
  assert.deepEqual(recorded.hops, [
    { from: 'n-a', to: 'n-b', channel: '' },
    { from: 'n-b', to: 'n-d', channel: '' },
  ]);
  assert.equal(entryPoint(recorded), 'n-a');
  assert.equal(endPoint(recorded), 'n-d');
  assert.deepEqual(validateScenario(s4), []);
});

test("updateHop sets a Hop's channel and note; a blank note is removed", () => {
  const s = updateHop(withPath(['n-a', 'n-b', 'n-c']), 'p-1', 1, { channel: 'meeting', note: 'Monthly' });
  assert.deepEqual(findPathway(s, 'p-1').pathway.hops[1], { from: 'n-b', to: 'n-c', channel: 'meeting', note: 'Monthly' });
  const cleared = updateHop(s, 'p-1', 1, { note: ' ' });
  assert.deepEqual(findPathway(cleared, 'p-1').pathway.hops[1], { from: 'n-b', to: 'n-c', channel: 'meeting' });
});

test('removing the first or last Hop shortens the Pathway at that end', () => {
  const s = withPath(['n-a', 'n-b', 'n-c']);
  assert.deepEqual(hopsOf(removeHop(s, 'p-1', 0)), ['n-b>n-c:c2']);
  assert.deepEqual(hopsOf(removeHop(s, 'p-1', 1)), ['n-a>n-b:c1']);
});

test('removing a Hop in the middle joins its neighbours: the next Hop starts where the removed one started', () => {
  const s = removeHop(withPath(['n-a', 'n-b', 'n-c', 'n-d']), 'p-1', 1);
  assert.deepEqual(hopsOf(s), ['n-a>n-b:c1', 'n-b>n-d:c3']);
  assert.deepEqual(validateScenario(s), []);
});

test('moving a Hop up visits its Node one place earlier; the Pathway stays connected', () => {
  const s = withPath(['n-a', 'n-b', 'n-c', 'n-d']);
  const up = moveHop(s, 'p-1', 1, -1);
  assert.deepEqual(hopsOf(up), ['n-a>n-c:c2', 'n-c>n-b:c1', 'n-b>n-d:c3']);
  assert.deepEqual(validateScenario(up), []);
  assert.deepEqual(hopsOf(moveHop(s, 'p-1', 0, 1)), hopsOf(up), 'moving down is moving the next one up');
  assert.equal(moveHop(s, 'p-1', 0, -1), s, 'the first Hop cannot move up');
  assert.equal(moveHop(s, 'p-1', 2, 1), s, 'the last Hop cannot move down');
});

test('pathwaysUsingNode lists every Signal and Pathway with a Hop at the Node', () => {
  const s = withPath(['n-a', 'n-b', 'n-c']);
  assert.deepEqual(
    pathwaysUsingNode(s, 'n-b').map(({ signal, pathway }) => [signal.id, pathway.id]),
    [['s-1', 'p-1']],
  );
  assert.deepEqual(pathwaysUsingNode(s, 'n-d'), []);
});

test('removing a Node takes it out of every Pathway, which stays connected', () => {
  const middle = removeNode(withPath(['n-a', 'n-b', 'n-c', 'n-d']), 'n-b');
  assert.deepEqual(hopsOf(middle), ['n-a>n-c:c2', 'n-c>n-d:c3']);
  assert.deepEqual(validateScenario(middle), []);

  const entry = removeNode(withPath(['n-a', 'n-b', 'n-c']), 'n-a');
  assert.deepEqual(hopsOf(entry), ['n-b>n-c:c2']);

  const again = removeNode(withPath(['n-a', 'n-b', 'n-c', 'n-b', 'n-d']), 'n-b');
  assert.deepEqual(hopsOf(again), ['n-a>n-c:c2', 'n-c>n-d:c4']);
  assert.deepEqual(validateScenario(again), []);

  const only = removeNode(withPath(['n-a', 'n-b']), 'n-b');
  assert.deepEqual(hopsOf(only), []);
});
