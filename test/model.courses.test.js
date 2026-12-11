// Courses and Course parts (#40): added like any Node; a Course's optional
// code is its tag, so Courses with the same name can be told apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addNode, nodeLabel, nodeType, updateNode, validateScenario } from '../app/model/index.js';

const empty = { nodes: [], relationships: [], signals: [] };

test('a Course and a Course part can be added and are valid with just a name', () => {
  const course = addNode(empty, { kind: 'course', name: 'Hovedinstrument I' });
  const part = addNode(course.scenario, { kind: 'course_part', name: 'Orkester' });
  assert.deepEqual(
    part.scenario.nodes.map(({ kind, name }) => ({ kind, name })),
    [
      { kind: 'course', name: 'Hovedinstrument I' },
      { kind: 'course_part', name: 'Orkester' },
    ],
  );
  assert.deepEqual(validateScenario(part.scenario), []);
});

test("a Course's code is its tag: two Courses with the same name read apart", () => {
  const { scenario, node } = addNode(empty, { kind: 'course', name: 'Hovedinstrument I' });
  const coded = updateNode(scenario, node.id, { code: 'UTHO11' });
  const course = coded.nodes[0];
  assert.equal(course.code, 'UTHO11');
  assert.equal(nodeType(coded, course), 'UTHO11');
  assert.equal(nodeLabel(coded, course), 'Hovedinstrument I (UTHO11)');

  const cleared = updateNode(coded, node.id, { code: '  ' });
  assert.equal('code' in cleared.nodes[0], false);
  assert.equal(nodeLabel(cleared, cleared.nodes[0]), 'Hovedinstrument I');
});

test('only a Course has a code, and it is text', () => {
  const scenario = {
    ...empty,
    nodes: [
      { id: 'n-1', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
      { id: 'n-2', kind: 'course', name: 'Hovedinstrument I', code: 11 },
      { id: 'n-3', kind: 'course_part', name: 'Orkester', code: 'ORK' },
    ],
  };
  const errors = validateScenario(scenario);
  assert.deepEqual(
    errors.map((e) => [e.code, e.params.id]),
    [
      ['invalid-code', 'n-2'],
      ['invalid-code', 'n-3'],
    ],
  );
  assert.equal(errors[1].message, 'Node "n-3" has a code: only a Course has one, and it is text.');
});
