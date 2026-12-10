import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario, hasTeachers } from '../app/model/index.js';

const scenario = (nodes) => ({
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA'],
  nodes,
  relationships: [],
  signals: [],
});
const programme = (fields) => scenario([{ id: 'p', kind: 'programme', name: 'Orgel', programmeType: 'BA', ...fields }]);
const role = (fields) => scenario([{ id: 'r', kind: 'role', name: 'Studieleder', ...fields }]);
const codes = (s) => validateScenario(s).map((e) => e.code);

test('Students on a Programme is a whole number of 0 or more, and optional', () => {
  assert.deepEqual(codes(programme({})), []);
  assert.deepEqual(codes(programme({ students: 0 })), []);
  assert.deepEqual(codes(programme({ students: 42 })), []);

  assert.deepEqual(codes(programme({ students: -1 })), ['invalid-number']);
  assert.deepEqual(codes(programme({ students: 2.5 })), ['invalid-number']);
  assert.deepEqual(codes(programme({ students: '12' })), ['invalid-number']);
  const [error] = validateScenario(programme({ students: -3 }));
  assert.deepEqual(error.params, { id: 'p', field: 'students', value: -3 });
  assert.match(error.message, /Students/);
  assert.match(error.message, /whole number/);
});

test('Undervisere on a Role is a whole number of 0 or more, and optional', () => {
  assert.deepEqual(codes(role({})), []);
  assert.deepEqual(codes(role({ teachers: 0 })), []);
  assert.deepEqual(codes(role({ teachers: 7 })), []);

  assert.deepEqual(codes(role({ teachers: -1 })), ['invalid-number']);
  assert.deepEqual(codes(role({ teachers: 1.5 })), ['invalid-number']);
  const [error] = validateScenario(role({ teachers: 'many' }));
  assert.deepEqual(error.params, { id: 'r', field: 'teachers', value: 'many' });
  assert.match(error.message, /Undervisere/);
});

test('Undervisere is for Studieleder, Fagkontakt and Programkontakt Roles only', () => {
  for (const roleType of ['Studieleder', 'Fagkontakt', 'Programkontakt']) {
    assert.equal(hasTeachers({ kind: 'role', roleType }), true, roleType);
  }
  assert.equal(hasTeachers({ kind: 'role', roleType: 'Rektor' }), false);
  assert.equal(hasTeachers({ kind: 'role' }), false);
  assert.equal(hasTeachers({ kind: 'unit', roleType: 'Studieleder' }), false);
});
