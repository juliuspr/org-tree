// The Δ overlay of the Tables view: a Role's figures against the same Role
// (matched by Node id) in a baseline Scenario.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleDelta } from '../app/model/index.js';

const scenario = ({ fte = 0.5, students = 10, extra = [], teachers = 1 } = {}) => ({
  nodes: [
    { id: 'sl', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte, teachers },
    { id: 'p', kind: 'programme', name: 'Jazz', programmeType: 'BA', students },
    ...extra,
  ],
  relationships: [{ id: 'r1', type: 'responsible_for', from: 'sl', to: 'p' }],
});

test('no baseline: no Δ', () => {
  assert.equal(roleDelta(scenario(), null, 'sl', 'fte'), null);
});

test('a rise or fall is the signed change with the baseline value', () => {
  const up = roleDelta(scenario({ fte: 0.6 }), scenario({ fte: 0.5 }), 'sl', 'fte');
  assert.equal(up.status, 'up');
  assert.ok(Math.abs(up.change - 0.1) < 1e-9);
  assert.equal(up.previous, 0.5);
  const down = roleDelta(scenario({ students: 4 }), scenario({ students: 10 }), 'sl', 'students');
  assert.deepEqual(down, { status: 'down', change: -6, previous: 10 });
});

test('an equal figure is "same"', () => {
  assert.deepEqual(roleDelta(scenario(), scenario(), 'sl', 'students'), { status: 'same', change: 0, previous: 10 });
});

test('sum is FTE share plus contacts, overhead counts Undervisere', () => {
  const contact = { id: 'pk', kind: 'role', name: 'Programkontakt X', roleType: 'Programkontakt', fte: 0.1 };
  const withContact = scenario({ extra: [contact] });
  withContact.relationships.push({ id: 'r2', type: 'responsible_for', from: 'pk', to: 'p' });
  const total = roleDelta(withContact, scenario({ extra: [contact] }), 'sl', 'total');
  assert.equal(total.status, 'up');
  assert.ok(Math.abs(total.change - 0.1) < 1e-9);
  assert.deepEqual(roleDelta(scenario({ teachers: 4 }), scenario({ teachers: 1 }), 'sl', 'overhead'), { status: 'up', change: 3, previous: 1 });
});

test('a Node not in the baseline is "new"', () => {
  const baseline = { nodes: [], relationships: [] };
  assert.deepEqual(roleDelta(scenario(), baseline, 'sl', 'fte'), { status: 'new' });
});

test('a Node that is not in the current Scenario has no Δ', () => {
  assert.equal(roleDelta(scenario(), scenario(), 'gone', 'fte'), null);
});

test('Programmes in a Programme group count for the Studieleder through the group', () => {
  const grouped = (students, withSecond = true) => ({
    nodes: [
      { id: 'sl', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
      { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
      { id: 'p1', kind: 'programme', name: 'BA', programmeType: 'BA', group: 'g', students },
      ...(withSecond ? [{ id: 'p2', kind: 'programme', name: 'MA', programmeType: 'MA', group: 'g', students: 5 }] : []),
    ],
    relationships: [{ id: 'r1', type: 'responsible_for', from: 'sl', to: 'g' }],
  });
  assert.deepEqual(roleDelta(grouped(12), grouped(10), 'sl', 'students'), { status: 'up', change: 2, previous: 15 });
  assert.deepEqual(roleDelta(grouped(10), grouped(10, false), 'sl', 'students'), { status: 'up', change: 5, previous: 10 });
});
