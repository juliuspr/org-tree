// Moving Programme groups (#23): a group's Programmes move with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveNodes } from '../app/model/index.js';

const scenario = () => ({
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA', group: 'n-group', position: { x: 0, y: 0 } },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA', group: 'n-group' },
    { id: 'n-other', kind: 'programme', name: 'Komposisjon', programmeType: 'BA' },
    { id: 'n-group', kind: 'programme_group', name: 'Kirkemusikk' },
  ],
});

// Where each Node is drawn now (the layout's positions; n-ma and n-other are unpinned).
const drawnAt = {
  'n-ba': { x: 0, y: 0 },
  'n-ma': { x: 200, y: 0 },
  'n-other': { x: 400, y: 0 },
  'n-group': { x: 100, y: -10 },
};

const positions = (s) => Object.fromEntries(s.nodes.map((n) => [n.id, n.position]));

test('moving a Programme group moves and pins each of its Programmes by the same offset', () => {
  const before = scenario();
  const after = moveNodes(before, ['n-group'], { x: 30.4, y: -20 }, drawnAt);
  assert.deepEqual(positions(after), {
    'n-ba': { x: 30, y: -20 },
    'n-ma': { x: 230, y: -20 },
    'n-other': undefined,
    'n-group': { x: 130, y: -30 },
  });
  assert.deepEqual(before, scenario(), 'the original is left untouched');
});

test('a Programme selected with its group moves once; a Programme moved alone leaves its group and the others', () => {
  const both = moveNodes(scenario(), ['n-ma', 'n-group'], { x: 10, y: 10 }, drawnAt);
  assert.deepEqual(positions(both)['n-ma'], { x: 210, y: 10 });

  const alone = moveNodes(scenario(), ['n-ma'], { x: 10, y: 10 }, drawnAt);
  assert.deepEqual(positions(alone), {
    'n-ba': { x: 0, y: 0 },
    'n-ma': { x: 210, y: 10 },
    'n-other': undefined,
    'n-group': undefined,
  });
});
