// Leadership groups and the members of a Body or Unit, through the model module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addNode, addRelationship, isLeadershipGroup, membersOf, updateNode, validateScenario } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Ledergruppe', 'Utvalg'],
  nodes: [
    { id: 'n-group', kind: 'body', name: 'Rektors ledergruppe', bodyType: 'Ledergruppe' },
    { id: 'n-council', kind: 'body', name: 'Utvalget', bodyType: 'Utvalg' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-director', kind: 'role', name: 'Direktør' },
    { id: 'n-dean', kind: 'role', name: 'Dekan' },
  ],
  relationships: [
    { id: 'r-1', type: 'membership', from: 'n-director', to: 'n-group', function: 'member' },
    { id: 'r-2', type: 'membership', from: 'n-rector', to: 'n-group', function: 'leader' },
    { id: 'r-3', type: 'membership', from: 'n-dean', to: 'n-group' },
    { id: 'r-4', type: 'membership', from: 'n-dean', to: 'n-council', function: 'leader' },
    { id: 'r-5', type: 'advises', from: 'n-council', to: 'n-group' },
  ],
  signals: [],
});

test('the members of a Body are the Roles with a Membership to it, in file order, with their function', () => {
  const members = membersOf(scenario(), 'n-group');
  assert.deepEqual(
    members.map((m) => [m.role.name, m.relationship.id, m.function, m.leader]),
    [
      ['Direktør', 'r-1', 'member', false],
      ['Rektor', 'r-2', 'leader', true],
      ['Dekan', 'r-3', null, false],
    ],
  );
  assert.deepEqual(membersOf(scenario(), 'n-council').map((m) => m.role.id), ['n-dean']);
  assert.deepEqual(membersOf(scenario(), 'n-rector'), []);
});

test('a Membership whose Role is missing is left out of the members', () => {
  const s = scenario();
  s.relationships.push({ id: 'r-6', type: 'membership', from: 'n-gone', to: 'n-group' });
  assert.deepEqual(membersOf(s, 'n-group').map((m) => m.role.id), ['n-director', 'n-rector', 'n-dean']);
});

test('a Leadership group is a Body of type Ledergruppe', () => {
  const [group, council, rector] = scenario().nodes;
  assert.equal(isLeadershipGroup(group), true);
  assert.equal(isLeadershipGroup(council), false);
  assert.equal(isLeadershipGroup(rector), false);
  assert.equal(isLeadershipGroup({ id: 'n-x', kind: 'unit', name: 'X', bodyType: 'Ledergruppe' }), false);
});

test('a Leadership group can be created and given members and a leader', () => {
  let s = { bodyTypes: ['Styre', 'Ledergruppe'], nodes: [], relationships: [], signals: [] };
  let group;
  ({ scenario: s, node: group } = addNode(s, { kind: 'body', name: 'Ledergruppa' }));
  s = updateNode(s, group.id, { bodyType: 'Ledergruppe' });
  group = s.nodes.find((n) => n.id === group.id);
  let leader;
  ({ scenario: s, node: leader } = addNode(s, { kind: 'role', name: 'Rektor' }));
  let member;
  ({ scenario: s, node: member } = addNode(s, { kind: 'role', name: 'Direktør' }));
  ({ scenario: s } = addRelationship(s, { type: 'membership', from: leader.id, to: group.id, function: 'leader' }));
  ({ scenario: s } = addRelationship(s, { type: 'membership', from: member.id, to: group.id }));

  assert.deepEqual(validateScenario(s), []);
  assert.equal(isLeadershipGroup(group), true);
  assert.deepEqual(
    membersOf(s, group.id).map((m) => [m.role.name, m.leader]),
    [['Rektor', true], ['Direktør', false]],
  );
});
