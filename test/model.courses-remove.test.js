// Removing a Course or Course part takes only its own Relationships; a
// duplicated Scenario keeps Courses, Course parts and Part of, ids and all (#40).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duplicateScenario, removeNode, validateScenario } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO14' },
    { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon' },
    { id: 'n-orkester', kind: 'course_part', name: 'Orkester' },
  ],
  relationships: [
    { id: 'r-1', type: 'part_of', from: 'n-forum', to: 'n-utho11' },
    { id: 'r-2', type: 'part_of', from: 'n-forum', to: 'n-utho14' },
    { id: 'r-3', type: 'part_of', from: 'n-orkester', to: 'n-utho11' },
  ],
  signals: [],
};

const ids = (list) => list.map((x) => x.id);

test('removing a shared Course part removes its Part of to every Course, and nothing else', () => {
  const after = removeNode(scenario, 'n-forum');
  assert.deepEqual(ids(after.nodes), ['n-utho11', 'n-utho14', 'n-orkester']);
  assert.deepEqual(ids(after.relationships), ['r-3']);
  assert.deepEqual(validateScenario(after), []);
});

test('removing a Course removes the Part of to it and leaves its Course parts', () => {
  const after = removeNode(scenario, 'n-utho11');
  assert.deepEqual(ids(after.nodes), ['n-utho14', 'n-forum', 'n-orkester']);
  assert.deepEqual(ids(after.relationships), ['r-2']);
});

test('a duplicated Scenario keeps its Courses, Course parts and Part of with the same ids', () => {
  const copy = duplicateScenario(scenario);
  assert.deepEqual(copy, scenario);
  assert.notEqual(copy.nodes, scenario.nodes);
});
