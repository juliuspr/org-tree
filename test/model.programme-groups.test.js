// Programme groups (#23): grouping Programmes, moving them between groups and
// validating group membership, through the model module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRelationship, groupProgrammes, programmesOf, removeNode, updateNode, validateScenario } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: [],
  programmeTypes: ['BA', 'MA', 'VU'],
  nodes: [
    { id: 'n-ba', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA' },
    { id: 'n-ma', kind: 'programme', name: 'Kirkemusikk', programmeType: 'MA' },
    { id: 'n-vu', kind: 'programme', name: 'Kirkemusikk', programmeType: 'VU' },
    { id: 'n-other', kind: 'programme', name: 'Komposisjon', programmeType: 'BA' },
  ],
  relationships: [],
  signals: [],
});

test('grouping Programmes creates a named Programme group and puts each Programme in it', () => {
  const before = scenario();
  const { scenario: after, group } = groupProgrammes(before, ['n-ba', 'n-ma', 'n-vu'], 'Kirkemusikk');

  assert.equal(group.kind, 'programme_group');
  assert.equal(group.name, 'Kirkemusikk');
  assert.ok(!before.nodes.some((n) => n.id === group.id), 'the group gets a fresh id');
  assert.deepEqual(after.nodes.at(-1), group);
  assert.deepEqual(
    after.nodes.map((n) => [n.id, n.group]),
    [['n-ba', group.id], ['n-ma', group.id], ['n-vu', group.id], ['n-other', undefined], [group.id, undefined]],
  );
  assert.deepEqual(validateScenario(after), []);
  assert.deepEqual(before, scenario(), 'the original Scenario is untouched');
});

test('grouping a Programme that is already in a group moves it to the new group; the old group stays', () => {
  const first = groupProgrammes(scenario(), ['n-ba', 'n-ma'], 'Kirkemusikk');
  const second = groupProgrammes(first.scenario, ['n-ma', 'n-other'], 'Mixed');
  const s = second.scenario;

  assert.deepEqual(programmesOf(s, first.group.id).map((n) => n.id), ['n-ba']);
  assert.deepEqual(programmesOf(s, second.group.id).map((n) => n.id), ['n-ma', 'n-other']);
  assert.deepEqual(s.nodes.filter((n) => n.kind === 'programme_group').map((n) => n.name), ['Kirkemusikk', 'Mixed']);
  assert.deepEqual(validateScenario(s), []);
});

test("a Programme is added to, moved between and removed from groups through its group field", () => {
  const first = groupProgrammes(scenario(), ['n-ba', 'n-ma'], 'Kirkemusikk');
  const second = groupProgrammes(first.scenario, ['n-vu'], 'VU');
  const ids = (s, group) => programmesOf(s, group.id).map((n) => n.id);

  const added = updateNode(second.scenario, 'n-other', { group: first.group.id });
  assert.deepEqual(ids(added, first.group), ['n-ba', 'n-ma', 'n-other']);

  const moved = updateNode(added, 'n-ma', { group: second.group.id });
  assert.deepEqual(ids(moved, first.group), ['n-ba', 'n-other']);
  assert.deepEqual(ids(moved, second.group), ['n-ma', 'n-vu']);

  const removed = updateNode(moved, 'n-ma', { group: undefined });
  assert.ok(!('group' in removed.nodes.find((n) => n.id === 'n-ma')), 'removing clears the field');
  assert.deepEqual(ids(removed, second.group), ['n-vu']);
  for (const s of [added, moved, removed]) assert.deepEqual(validateScenario(s), []);
});

test('removing a Programme group ungroups its Programmes and leaves the Scenario valid', () => {
  const { scenario: s, group } = groupProgrammes(scenario(), ['n-ba', 'n-ma'], 'Kirkemusikk');
  const after = removeNode(s, group.id);
  assert.deepEqual(after.nodes, scenario().nodes);
  assert.deepEqual(validateScenario(after), []);
});

test("a Programme's group must be a Programme group of the Scenario", () => {
  const s = scenario();
  s.nodes.push({ id: 'n-body', kind: 'body', name: 'PU', bodyType: 'Utvalg' });
  s.bodyTypes = ['Utvalg'];
  for (const group of ['n-missing', 'n-body', 'n-ma']) {
    s.nodes[0] = { ...s.nodes[0], group };
    const [error, ...rest] = validateScenario(s);
    assert.equal(error.code, 'unknown-programme-group');
    assert.deepEqual(error.params, { id: 'n-ba', group });
    assert.match(error.message, new RegExp(`"${group}"`));
    assert.deepEqual(rest, []);
  }
});

test('a Programme group is outside the tree: no Line from or to one', () => {
  const grouped = groupProgrammes(scenario(), ['n-ba', 'n-ma'], 'Kirkemusikk');
  const s = { ...grouped.scenario, nodes: [...grouped.scenario.nodes, { id: 'n-unit', kind: 'unit', name: 'Seksjon' }] };
  const { group } = grouped;
  for (const [from, to] of [[group.id, 'n-unit'], ['n-unit', group.id]]) {
    const { scenario: after, errors } = addRelationship(s, { type: 'line', from, to });
    assert.deepEqual(errors.map((e) => e.code), ['programme-group-line']);
    assert.equal(after, s, 'the Line is refused');
    assert.match(errors[0].message, /Programme group/);
  }
});

test('only a Programme can be in a Programme group', () => {
  const { scenario: s, group } = groupProgrammes(scenario(), ['n-ba'], 'Kirkemusikk');
  const others = [
    { id: 'n-role', kind: 'role', name: 'Studieleder' },
    { id: 'n-unit', kind: 'unit', name: 'Seksjon' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-group-2', kind: 'programme_group', name: 'Utøvende' },
  ];
  for (const node of others) {
    const [error, ...rest] = validateScenario({ ...s, nodes: [...s.nodes, { ...node, group: group.id }] });
    assert.equal(error.code, 'group-not-programme');
    assert.deepEqual(error.params, { id: node.id });
    assert.match(error.message, new RegExp(`"${node.id}"`));
    assert.deepEqual(rest, []);
  }
});
