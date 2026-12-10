// Presentation mode's step state, through its pure interface: which Signal
// and Pathways are shown, and how far the Pathways have been played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseSignal,
  comparePathway,
  pathwayView,
  nowShowing,
  progress,
  reconcile,
  restart,
  showPathway,
  startPresentation,
  stepBack,
  stepForward,
} from '../app/presentation-state.js';

const hop = (from, to, channel = 'email') => ({ from, to, channel });
const scenario = () => ({
  bodyTypes: ['Styre'],
  nodes: ['a', 'b', 'c', 'd'].map((id) => ({ id, kind: 'role', name: id.toUpperCase() })),
  relationships: [{ id: 'r-1', type: 'line', from: 'b', to: 'a' }],
  signals: [
    {
      id: 's-1',
      name: 'Complaint',
      pathways: [
        { id: 'p-real', name: 'as it is', outcome: 'lost', hops: [hop('a', 'b'), hop('b', 'c'), hop('c', 'd')] },
        { id: 'p-ideal', name: 'as intended', outcome: 'decided', hops: [hop('a', 'b')] },
      ],
    },
    { id: 's-2', name: 'Empty', pathways: [] },
  ],
});

test('before a Signal is chosen no Pathway is drawn', () => {
  assert.deepEqual(pathwayView(startPresentation(), scenario()), []);
});

test('choosing a Signal shows its first Pathway with no Hops played yet', () => {
  const state = chooseSignal(startPresentation(), scenario(), 's-1');
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-real', shown: 0, current: null }]);
});

test('stepping forward plays the next Hop and highlights it; stepping back undoes it', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = stepForward(state, scenario());
  state = stepForward(state, scenario());
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-real', shown: 2, current: 1 }]);
  state = stepBack(state, scenario());
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-real', shown: 1, current: 0 }]);
});

test('stepping stops at the start and after the last Hop', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = stepBack(state, scenario());
  assert.deepEqual(progress(state, scenario()), { step: 0, total: 3, atStart: true, atEnd: false });
  for (let i = 0; i < 5; i++) state = stepForward(state, scenario());
  assert.deepEqual(progress(state, scenario()), { step: 3, total: 3, atStart: false, atEnd: true });
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-real', shown: 3, current: 2 }]);
});

test('showing another Pathway of the Signal shows it alone, from the start', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = stepForward(state, scenario());
  state = showPathway(state, scenario(), 'p-ideal');
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-ideal', shown: 0, current: null }]);
});

test('two Pathways compared play in step until the longer one ends', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = comparePathway(state, scenario(), 'p-ideal');
  state = stepForward(state, scenario());
  state = stepForward(state, scenario());
  assert.deepEqual(pathwayView(state, scenario()), [
    { id: 'p-real', shown: 2, current: 1 },
    { id: 'p-ideal', shown: 2, current: null },
  ]);
  assert.equal(progress(state, scenario()).total, 3);
});

test('comparing a Pathway already compared takes it away again', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = comparePathway(state, scenario(), 'p-ideal');
  state = comparePathway(state, scenario(), 'p-real');
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-ideal', shown: 0, current: null }]);
  state = comparePathway(state, scenario(), 'p-ideal');
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-ideal', shown: 0, current: null }], 'the last one stays');
});

test('what is shown names the current Hop of each Pathway, Off-structure or not, and when it has reached its outcome', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = comparePathway(state, scenario(), 'p-ideal');
  let shown = nowShowing(state, scenario());
  assert.deepEqual(
    shown.map((x) => [x.pathway.id, x.hop, x.finished]),
    [['p-real', null, false], ['p-ideal', null, false]],
  );
  state = stepForward(state, scenario());
  state = stepForward(state, scenario());
  shown = nowShowing(state, scenario());
  assert.equal(shown[0].hop.index, 1);
  assert.equal(shown[0].hop.from, 'b');
  assert.equal(shown[0].hop.to, 'c');
  assert.equal(shown[0].hop.offStructure, true);
  assert.equal(shown[0].finished, false);
  assert.equal(shown[1].hop, null);
  assert.equal(shown[1].finished, true);
});

test('restarting goes back to before the first Hop', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = stepForward(stepForward(state, scenario()), scenario());
  assert.equal(progress(restart(state), scenario()).step, 0);
});

test('after the Scenario changes, what no longer exists is dropped and the step stays in range', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = comparePathway(state, scenario(), 'p-ideal');
  for (let i = 0; i < 3; i++) state = stepForward(state, scenario());

  const shorter = scenario();
  shorter.signals[0].pathways = [shorter.signals[0].pathways[1]];
  assert.deepEqual(pathwayView(reconcile(state, shorter), shorter), [{ id: 'p-ideal', shown: 1, current: 0 }]);

  const gone = scenario();
  gone.signals = [];
  assert.deepEqual(reconcile(state, gone), startPresentation());
});

test('only Pathways of the chosen Signal can be shown', () => {
  let state = chooseSignal(startPresentation(), scenario(), 's-1');
  state = showPathway(state, scenario(), 'p-elsewhere');
  state = comparePathway(state, scenario(), 'p-elsewhere');
  assert.deepEqual(pathwayView(state, scenario()), [{ id: 'p-real', shown: 0, current: null }]);
});
