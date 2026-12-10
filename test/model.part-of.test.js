// Part of (#40): a Course part belongs to each Course that contains it. A
// shared Course part has one Part of per Course; anything else is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRelationship, validateScenario } from '../app/model/index.js';

const scenario = (relationships = []) => ({
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-ba', kind: 'programme', name: 'Utøving', programmeType: 'BA' },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO14' },
    { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon' },
    { id: 'n-orkester', kind: 'course_part', name: 'Orkester' },
  ],
  relationships,
  signals: [],
});

const codes = (s) => validateScenario(s).map((e) => e.code);

test('a Course part can be Part of several Courses, one Part of each', () => {
  assert.deepEqual(
    codes(
      scenario([
        { id: 'r-1', type: 'part_of', from: 'n-forum', to: 'n-utho11' },
        { id: 'r-2', type: 'part_of', from: 'n-forum', to: 'n-utho14' },
        { id: 'r-3', type: 'part_of', from: 'n-orkester', to: 'n-utho11' },
      ]),
    ),
    [],
  );
});

test('Part of between any other pair of kinds is refused', () => {
  const wrong = scenario([
    { id: 'r-1', type: 'part_of', from: 'n-utho11', to: 'n-forum' },
    { id: 'r-2', type: 'part_of', from: 'n-rector', to: 'n-utho11' },
    { id: 'r-3', type: 'part_of', from: 'n-forum', to: 'n-ba' },
    { id: 'r-4', type: 'part_of', from: 'n-forum', to: 'n-orkester' },
  ]);
  assert.deepEqual(codes(wrong), ['invalid-part-of', 'invalid-part-of', 'invalid-part-of', 'invalid-part-of']);
  const [first] = validateScenario(wrong);
  assert.deepEqual(first.params, { id: 'r-1' });
  assert.equal(first.message, 'Part of "r-1" must go from a Course part to a Course.');
});

test('a second Part of between the same Course part and Course is refused', () => {
  const twice = scenario([
    { id: 'r-1', type: 'part_of', from: 'n-forum', to: 'n-utho11' },
    { id: 'r-2', type: 'part_of', from: 'n-forum', to: 'n-utho11' },
  ]);
  assert.deepEqual(codes(twice), ['duplicate-part-of']);
  assert.deepEqual(validateScenario(twice)[0].params, { id: 'r-2', from: 'n-forum', to: 'n-utho11' });

  const { errors, scenario: after } = addRelationship(scenario([{ id: 'r-1', type: 'part_of', from: 'n-forum', to: 'n-utho11' }]), {
    type: 'part_of',
    from: 'n-forum',
    to: 'n-utho11',
  });
  assert.deepEqual(errors.map((e) => e.code), ['duplicate-part-of']);
  assert.equal(after.relationships.length, 1);
});

test('adding a Part of from a Course to a Course part is refused and leaves the Scenario as it was', () => {
  const before = scenario();
  const { errors, scenario: after } = addRelationship(before, { type: 'part_of', from: 'n-utho11', to: 'n-forum' });
  assert.deepEqual(errors.map((e) => e.code), ['invalid-part-of']);
  assert.equal(after, before);
});

test('a Line from or to a Course or Course part is refused', () => {
  const wrong = scenario([
    { id: 'r-1', type: 'line', from: 'n-utho11', to: 'n-rector' },
    { id: 'r-2', type: 'line', from: 'n-forum', to: 'n-rector' },
    { id: 'r-3', type: 'line', from: 'n-rector', to: 'n-orkester' },
  ]);
  assert.deepEqual(codes(wrong).sort(), ['course-line', 'course-part-line', 'course-part-line']);
  for (const draft of [
    { type: 'line', from: 'n-rector', to: 'n-utho14' },
    { type: 'line', from: 'n-orkester', to: 'n-rector' },
  ]) {
    assert.equal(addRelationship(scenario(), draft).errors.length, 1);
  }
});
