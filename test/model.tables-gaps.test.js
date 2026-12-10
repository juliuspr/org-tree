// The gaps note (#30): what is missing before the tables add up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tableGaps } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'sl-a', kind: 'role', name: 'A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'sl-b', kind: 'role', name: 'B', roleType: 'Studieleder' },
    { id: 'fk', kind: 'role', name: 'FK', roleType: 'Fagkontakt' },
    { id: 'rektor', kind: 'role', name: 'Rektor', roleType: 'Rektor' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-1', kind: 'programme', name: 'Via group', programmeType: 'BA', group: 'g', students: 0 },
    { id: 'p-2', kind: 'programme', name: 'No students', programmeType: 'BA' },
    { id: 'p-3', kind: 'programme', name: 'No studieleder', programmeType: 'BA', students: 4 },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl-b', to: 'p-2' },
  ],
};

const ids = (nodes) => nodes.map((n) => n.id);

test('gaps list Programmes without students, resource Roles without FTE share and Programmes without a Studieleder', () => {
  const gaps = tableGaps(scenario);
  assert.deepEqual(ids(gaps.programmesWithoutStudents), ['p-2']);
  assert.deepEqual(ids(gaps.rolesWithoutFte), ['sl-b', 'fk']);
  assert.deepEqual(ids(gaps.programmesWithoutStudieleder), ['p-3']);
});

test('a Programme with 0 students is not a gap; a Programme in a group has its group\'s Studieleder', () => {
  const gaps = tableGaps(scenario);
  assert.ok(!ids(gaps.programmesWithoutStudents).includes('p-1'));
  assert.ok(!ids(gaps.programmesWithoutStudieleder).includes('p-1'));
});
