// Areas follow the Nodes they list: removing a Node takes it out of every
// Area (an Area left empty goes too), and a copy of a Node is in no Area.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addNode, duplicateNode, removalEffects, removeNode, validateScenario } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: [],
  roleTypes: [],
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Fagkontakt A' },
    { id: 'n-b', kind: 'role', name: 'Fagkontakt B' },
    { id: 'n-p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'n-v', kind: 'variant', name: 'Jazz vokal', programme: 'n-p' },
  ],
  relationships: [],
  signals: [],
  areas: [
    { id: 'a-fag', label: 'Fagkontakter', members: ['n-a', 'n-b'] },
    { id: 'a-alone', label: 'Just A', members: ['n-a'] },
    { id: 'a-jazz', label: 'Jazz', members: ['n-p'] },
    { id: 'a-b', label: 'Just B', members: ['n-b'] },
  ],
});

test('removing a Node takes it out of every Area, and removes the Areas it leaves empty', () => {
  const after = removeNode(scenario(), 'n-a');
  assert.deepEqual(after.areas, [
    { id: 'a-fag', label: 'Fagkontakter', members: ['n-b'] },
    { id: 'a-jazz', label: 'Jazz', members: ['n-p'] },
    { id: 'a-b', label: 'Just B', members: ['n-b'] },
  ]);
  assert.deepEqual(validateScenario(after), []);
});

test("removing a Programme removes the Areas left empty without it", () => {
  const after = removeNode(scenario(), 'n-p');
  assert.deepEqual(after.areas.map((a) => a.id), ['a-fag', 'a-alone', 'a-b']);
});

test('removing a Node from a Scenario without Areas leaves it without Areas', () => {
  const { areas, ...withoutAreas } = scenario();
  assert.equal(removeNode(withoutAreas, 'n-a').areas, undefined);
});

test('the removal effects name the Areas that would be left empty', () => {
  assert.deepEqual(removalEffects(scenario(), 'n-a').areas.map((a) => a.label), ['Just A']);
  assert.deepEqual(removalEffects(scenario(), 'n-b').areas.map((a) => a.label), ['Just B']);
  assert.deepEqual(removalEffects(scenario(), 'n-v').areas, []);
});

test('a copy of a Node (Option-drag) is in no Area', () => {
  const { scenario: after, node } = duplicateNode(scenario(), 'n-a', { x: 10, y: 20 });
  assert.ok(after.areas.every((a) => !a.members.includes(node.id)));
  assert.deepEqual(after.areas, scenario().areas);
});

test("a new Node's id is never an Area's id, nor is a copy's", (t) => {
  // The first id tried is the Area's; the next one is free.
  const tried = `n-${(0.5).toString(36).slice(2, 8)}`;
  const before = { ...scenario(), areas: [{ id: tried, label: 'Taken', members: ['n-a'] }] };
  const values = () => { const seq = [0.5, 0.25]; return () => seq.shift() ?? 0.75; };

  t.mock.method(Math, 'random', values());
  assert.notEqual(addNode(before, { kind: 'role', name: 'Ny' }).node.id, tried);
  t.mock.method(Math, 'random', values());
  assert.notEqual(duplicateNode(before, 'n-b', { x: 0, y: 0 }).node.id, tried);
});
