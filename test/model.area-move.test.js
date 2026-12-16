// Dragging an Area's label (#60) moves its members by the drag distance and
// pins them; a Programme group member brings its Programmes along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveArea } from '../app/model/index.js';

const scenario = () => ({
  programmeTypes: ['BA', 'MA'],
  roleTypes: [],
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Fagkontakt A', position: { x: 0, y: 0 } },
    { id: 'n-b', kind: 'role', name: 'Fagkontakt B' },
    { id: 'n-out', kind: 'role', name: 'Not a member' },
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-group' },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', group: 'n-group' },
    { id: 'n-group', kind: 'programme_group', name: 'Kirkemusikk' },
  ],
  areas: [
    { id: 'a-fag', label: 'Fagkontakter', members: ['n-a', 'n-b'] },
    { id: 'a-kirke', label: 'Kirkemusikk', members: ['n-group', 'n-ma'] },
  ],
});

// Where each Node is drawn now (the layout's positions).
const drawnAt = {
  'n-a': { x: 0, y: 0 },
  'n-b': { x: 100, y: 0 },
  'n-out': { x: 200, y: 0 },
  'n-ba': { x: 0, y: 300 },
  'n-ma': { x: 200, y: 300 },
  'n-group': { x: 100, y: 290 },
};

const positions = (s) => Object.fromEntries(s.nodes.map((n) => [n.id, n.position]));

test("moving an Area moves and pins each of its members by the offset, and nothing else", () => {
  const before = scenario();
  const after = moveArea(before, 'a-fag', { x: 20.4, y: -10 }, drawnAt);
  assert.deepEqual(positions(after), {
    'n-a': { x: 20, y: -10 },
    'n-b': { x: 120, y: -10 },
    'n-out': undefined,
    'n-ba': undefined,
    'n-ma': undefined,
    'n-group': undefined,
  });
  assert.deepEqual(before, scenario(), 'the original is left untouched');
});

test('a Programme group member brings its Programmes; one also in the Area moves once', () => {
  const after = moveArea(scenario(), 'a-kirke', { x: 10, y: 10 }, drawnAt);
  assert.deepEqual(positions(after), {
    'n-a': { x: 0, y: 0 },
    'n-b': undefined,
    'n-out': undefined,
    'n-ba': { x: 10, y: 310 },
    'n-ma': { x: 210, y: 310 },
    'n-group': { x: 110, y: 300 },
  });
});

test('moving an Area that does not exist changes nothing', () => {
  assert.deepEqual(moveArea(scenario(), 'a-gone', { x: 10, y: 10 }, drawnAt), scenario());
});
