// Dragging an Area's label tab (#60) on the canvas, in a fake DOM
// (test/helpers/fake-dom.js): the drag moves and pins every member, in one
// commit (one undo step); a press without movement leaves the click to the
// node editor, which opens the Area. A stand-in session counts commits.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { layoutScenario } from './helpers/layout.js'; // before pinning, which loads the layout

const { enablePinning } = await import('../app/views/pinning.js');

const start = () => ({
  bodyTypes: [],
  roleTypes: [],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'a', kind: 'role', name: 'Fagkontakt jazz' },
    { id: 'b', kind: 'role', name: 'Fagkontakt klassisk' },
    { id: 'c', kind: 'body', name: 'Programutvalg' },
  ],
  relationships: [],
  signals: [],
  areas: [{ id: 'x', label: 'Fagkontakter', members: ['a', 'b'] }],
});

let dom;
let windowListeners;
beforeEach(() => {
  dom = installFakeDom();
  windowListeners = {};
  globalThis.addEventListener = (type, listener) => {
    windowListeners[type] = listener;
  };
});
afterEach(() => dom.restore());

function setUp() {
  const svg = document.createElementNS('', 'svg');
  const layer = document.createElementNS('', 'g');
  svg.append(layer);
  const previews = [];
  const session = {
    scenario: start(),
    commits: 0,
    commit(next) {
      this.scenario = next;
      this.commits++;
    },
  };
  enablePinning({ svg, layer, viewport: { state: { k: 2 } }, session, preview: (s) => previews.push(s) });
  return { layer, session, previews };
}

/** A press on the label tab of Area `areaId`, as `closest` finds it from the pressed text. */
function pressLabel(layer, areaId, at) {
  const tab = { dataset: { area: areaId } };
  const target = { closest: (selector) => (selector.includes('.area-label') ? tab : null) };
  const event = { button: 0, pointerId: 1, clientX: at.x, clientY: at.y, target, preventDefault() { this.defaultPrevented = true; } };
  layer.listeners.pointerdown(event);
  return event;
}
const pointer = (type, at) => windowListeners[type]({ pointerId: 1, clientX: at.x, clientY: at.y });

const drawnAt = (scenario) => Object.fromEntries([...layoutScenario(scenario).positions].map(([id, { x, y }]) => [id, { x, y }]));

test('dragging a label tab moves and pins every member by the drag distance, in one commit', () => {
  const { layer, session, previews } = setUp();
  const before = drawnAt(session.scenario);
  const press = pressLabel(layer, 'x', { x: 100, y: 100 });
  assert.ok(press.defaultPrevented, 'the press does not pan the canvas');
  pointer('pointermove', { x: 120, y: 110 });
  pointer('pointermove', { x: 140, y: 80 });
  assert.ok(previews.length >= 2, 'the members follow the pointer');
  assert.equal(session.commits, 0);
  pointer('pointerup', { x: 140, y: 80 });
  assert.equal(session.commits, 1);
  const position = (id) => session.scenario.nodes.find((n) => n.id === id).position;
  // 40 and -20 screen pixels at zoom 2 are 20 and -10 units.
  assert.deepEqual(position('a'), { x: Math.round(before.a.x + 20), y: Math.round(before.a.y - 10) });
  assert.deepEqual(position('b'), { x: Math.round(before.b.x + 20), y: Math.round(before.b.y - 10) });
  assert.equal(position('c'), undefined, 'a Node outside the Area stays unpinned');
});

test('a press on a label tab without movement commits nothing, leaving the click to open the Area', () => {
  const { layer, session, previews } = setUp();
  pressLabel(layer, 'x', { x: 100, y: 100 });
  pointer('pointermove', { x: 101, y: 101 });
  pointer('pointerup', { x: 101, y: 101 });
  assert.equal(session.commits, 0);
  assert.equal(previews.length, 0);
});
