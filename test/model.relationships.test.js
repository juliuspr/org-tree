// Editing Relationships through the model module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addRelationship,
  buildLineTree,
  relationshipsOf,
  removeRelationship,
  updateRelationship,
  validateScenario,
} from '../app/model/index.js';

const base = () => ({
  bodyTypes: ['Styre', 'Utvalg'],
  nodes: [
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    { id: 'n-adviser', kind: 'role', name: 'Rådgiver' },
    { id: 'n-council', kind: 'body', name: 'Utvalget', bodyType: 'Utvalg' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-ba', kind: 'programme', name: 'BA Utøvende', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' },
    { id: 'r-2', type: 'line', from: 'n-unit', to: 'n-rector' },
  ],
  signals: [],
});

const parentOf = (scenario, id) => {
  const find = (entries, parent) => {
    for (const entry of entries) {
      if (entry.node.id === id) return parent;
      const found = find(entry.children, entry.node.id);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return find(buildLineTree(scenario).roots, null);
};

test('addRelationship gives a Node without a Line its Line', () => {
  const before = base();
  const { scenario, relationship, errors } = addRelationship(before, { type: 'line', from: 'n-adviser', to: 'n-unit' });
  assert.deepEqual(errors, []);
  assert.equal(relationship.type, 'line');
  assert.match(relationship.id, /^r-/);
  assert.equal(parentOf(scenario, 'n-adviser'), 'n-unit');
  assert.equal(before.relationships.length, 2, 'the original Scenario is untouched');
  assert.deepEqual(validateScenario(scenario), []);
});

test('a second Line replaces the Node\'s Line, moving it in the tree', () => {
  const { scenario, errors } = addRelationship(base(), { type: 'line', from: 'n-unit', to: 'n-board' });
  assert.deepEqual(errors, []);
  assert.equal(parentOf(scenario, 'n-unit'), 'n-board');
  assert.equal(scenario.relationships.filter((r) => r.type === 'line' && r.from === 'n-unit').length, 1);
  assert.deepEqual(validateScenario(scenario), []);
});

test('a Line that would make a cycle is refused with a readable message', () => {
  const before = base();
  for (const to of ['n-unit', 'n-board']) {
    const result = addRelationship(before, { type: 'line', from: to === 'n-board' ? 'n-board' : 'n-rector', to });
    assert.deepEqual(result.errors.map((e) => e.code), ['line-cycle']);
    assert.match(result.errors[0].message, /cycle/);
    assert.equal(result.scenario, before, 'nothing changes');
  }
  const self = addRelationship(before, { type: 'line', from: 'n-adviser', to: 'n-adviser' });
  assert.deepEqual(self.errors.map((e) => e.code), ['line-cycle']);
});

test('a Stakeholder cannot be given a Line', () => {
  const before = base();
  const result = addRelationship(before, { type: 'line', from: 'n-students', to: 'n-board' });
  assert.deepEqual(result.errors.map((e) => e.code), ['stakeholder-line']);
  assert.match(result.errors[0].message, /Stakeholder/);
  assert.equal(result.scenario, before);
});

test('a Programme cannot be given a Line, nor be put above a Node', () => {
  const before = base();
  assert.deepEqual(addRelationship(before, { type: 'line', from: 'n-ba', to: 'n-board' }).errors.map((e) => e.code), ['programme-line']);
  const under = addRelationship(before, { type: 'line', from: 'n-adviser', to: 'n-ba' });
  assert.deepEqual(under.errors.map((e) => e.code), ['programme-line']);
  assert.equal(under.scenario, before);
});

test('Membership, Appoints, Advises, Stakeholder of and Responsible for can be added with a note; Membership with a function', () => {
  let scenario = base();
  const added = [
    { type: 'membership', from: 'n-adviser', to: 'n-council', function: 'secretary', note: 'Takes minutes' },
    { type: 'appoints', from: 'n-board', to: 'n-council' },
    { type: 'advises', from: 'n-council', to: 'n-rector', note: 'Twice a year' },
    { type: 'stakeholder_of', from: 'n-students', to: 'n-unit', note: 'Via the student union' },
    { type: 'responsible_for', from: 'n-adviser', to: 'n-ba' },
    { type: 'responsible_for', from: 'n-council', to: 'n-ba', note: 'Programutvalg' },
  ];
  for (const draft of added) {
    const result = addRelationship(scenario, draft);
    assert.deepEqual(result.errors, []);
    assert.deepEqual({ ...result.relationship, id: undefined }, { ...draft, id: undefined });
    scenario = result.scenario;
  }
  assert.equal(scenario.relationships.length, 8);
  assert.deepEqual(validateScenario(scenario), []);

  const blank = addRelationship(base(), { type: 'advises', from: 'n-council', to: 'n-rector', note: '  ' });
  assert.equal('note' in blank.relationship, false, 'a blank note is left out');
});

test('a Membership that does not go from a Role to a Body or Unit is refused', () => {
  const before = base();
  const result = addRelationship(before, { type: 'membership', from: 'n-council', to: 'n-rector' });
  assert.deepEqual(result.errors.map((e) => e.code), ['invalid-membership']);
  assert.equal(result.scenario, before);
});

test('updateRelationship changes a note or function and drops the ones cleared', () => {
  const { scenario: withMembership, relationship } = addRelationship(base(), {
    type: 'membership', from: 'n-adviser', to: 'n-council', function: 'member',
  });
  const changed = updateRelationship(withMembership, relationship.id, { function: 'leader', note: 'Chair' });
  assert.deepEqual(changed.relationships.at(-1), { ...relationship, function: 'leader', note: 'Chair' });

  const cleared = updateRelationship(changed, relationship.id, { function: '', note: ' ' });
  assert.deepEqual(cleared.relationships.at(-1), { id: relationship.id, type: 'membership', from: 'n-adviser', to: 'n-council' });
  assert.equal(changed.relationships.at(-1).note, 'Chair', 'the original Scenario is untouched');
});

test('removeRelationship removes one Relationship; a Node without its Line becomes a root', () => {
  const scenario = removeRelationship(base(), 'r-2');
  assert.deepEqual(scenario.relationships.map((r) => r.id), ['r-1']);
  assert.ok(buildLineTree(scenario).roots.some((root) => root.node.id === 'n-unit'));
});

test('relationshipsOf lists the Relationships from and to a Node', () => {
  const { scenario } = addRelationship(base(), { type: 'advises', from: 'n-council', to: 'n-rector' });
  assert.deepEqual(
    relationshipsOf(scenario, 'n-rector').map((r) => r.id),
    ['r-1', 'r-2', scenario.relationships.at(-1).id],
  );
  assert.deepEqual(relationshipsOf(scenario, 'n-students'), []);
});
