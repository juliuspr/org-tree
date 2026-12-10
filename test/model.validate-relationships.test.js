// Validation rules about Relationships beyond the basics in
// model.validate.test.js: Membership ends, Membership functions, Responsible
// for ends, Programmes outside the tree and notes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario } from '../app/model/index.js';

const scenario = (relationships) => ({
  bodyTypes: ['Utvalg'],
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-dean', kind: 'role', name: 'Dekan' },
    { id: 'n-council', kind: 'body', name: 'Utdanningsutvalget', bodyType: 'Utvalg' },
    { id: 'n-faculty', kind: 'unit', name: 'Fakultet' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-ba', kind: 'programme', name: 'BA Utøvende', programmeType: 'BA' },
  ],
  relationships,
  signals: [],
});

const codes = (s) => validateScenario(s).map((e) => e.code);

test('a Membership goes from a Role to a Body or a Unit', () => {
  assert.deepEqual(
    codes(
      scenario([
        { id: 'r-1', type: 'membership', from: 'n-rector', to: 'n-council' },
        { id: 'r-2', type: 'membership', from: 'n-dean', to: 'n-faculty', function: 'leader' },
      ]),
    ),
    [],
  );

  const wrong = scenario([
    { id: 'r-1', type: 'membership', from: 'n-council', to: 'n-faculty' },
    { id: 'r-2', type: 'membership', from: 'n-rector', to: 'n-dean' },
    { id: 'r-3', type: 'membership', from: 'n-students', to: 'n-council' },
  ]);
  assert.deepEqual(codes(wrong), ['invalid-membership', 'invalid-membership', 'invalid-membership']);
  const [first] = validateScenario(wrong);
  assert.deepEqual(first.params, { id: 'r-1' });
  assert.match(first.message, /"r-1"/);
  assert.match(first.message, /Role/);
});

test('a Membership from a Unit, or from a Role to a Stakeholder, is rejected', () => {
  const wrong = scenario([
    { id: 'r-1', type: 'membership', from: 'n-faculty', to: 'n-council' },
    { id: 'r-2', type: 'membership', from: 'n-rector', to: 'n-students' },
  ]);
  assert.deepEqual(codes(wrong), ['invalid-membership', 'invalid-membership']);
  assert.deepEqual(validateScenario(wrong).map((e) => e.params.id), ['r-1', 'r-2']);
});

test('a Membership function is leader, secretary, observer or member', () => {
  const ok = ['leader', 'secretary', 'observer', 'member'].map((fn, i) => ({
    id: `r-${i}`,
    type: 'membership',
    from: i % 2 ? 'n-rector' : 'n-dean',
    to: i < 2 ? 'n-council' : 'n-faculty',
    function: fn,
  }));
  assert.deepEqual(codes(scenario(ok)), []);

  const wrong = scenario([{ id: 'r-1', type: 'membership', from: 'n-rector', to: 'n-council', function: 'boss' }]);
  assert.deepEqual(codes(wrong), ['invalid-function']);
  assert.deepEqual(validateScenario(wrong)[0].params, { id: 'r-1', function: 'boss' });
  assert.match(validateScenario(wrong)[0].message, /boss/);
});

test('only a Membership has a function', () => {
  const s = scenario([{ id: 'r-1', type: 'advises', from: 'n-rector', to: 'n-council', function: 'member' }]);
  assert.deepEqual(codes(s), ['invalid-function']);
});

test('a Relationship note is text', () => {
  assert.deepEqual(
    codes(scenario([{ id: 'r-1', type: 'advises', from: 'n-rector', to: 'n-council', note: 'Via e-post' }])),
    [],
  );
  const s = scenario([{ id: 'r-1', type: 'appoints', from: 'n-rector', to: 'n-council', note: 42 }]);
  assert.deepEqual(codes(s), ['invalid-note']);
  assert.match(validateScenario(s)[0].message, /"r-1"/);
});

test('Responsible for goes from a Role or a Body to a Programme', () => {
  assert.deepEqual(
    codes(
      scenario([
        { id: 'r-1', type: 'responsible_for', from: 'n-dean', to: 'n-ba' },
        { id: 'r-2', type: 'responsible_for', from: 'n-council', to: 'n-ba', note: 'Programutvalg' },
      ]),
    ),
    [],
  );
  const wrong = scenario([
    { id: 'r-1', type: 'responsible_for', from: 'n-faculty', to: 'n-ba' },
    { id: 'r-2', type: 'responsible_for', from: 'n-dean', to: 'n-council' },
    { id: 'r-3', type: 'responsible_for', from: 'n-ba', to: 'n-ba' },
  ]);
  assert.deepEqual(codes(wrong), ['invalid-responsibility', 'invalid-responsibility', 'invalid-responsibility']);
  assert.match(validateScenario(wrong)[0].message, /"r-1"/);
});

test('a Programme has no Line, and nothing has a Line to a Programme', () => {
  const s = scenario([
    { id: 'r-1', type: 'line', from: 'n-ba', to: 'n-council' },
    { id: 'r-2', type: 'line', from: 'n-dean', to: 'n-ba' },
  ]);
  assert.deepEqual(codes(s), ['programme-line', 'programme-line']);
  assert.deepEqual(validateScenario(s).map((e) => e.params.id), ['r-1', 'r-2']);
  assert.match(validateScenario(s)[0].message, /Programme/);
});
