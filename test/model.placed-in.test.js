// Placed in (#42): a Course is Placed in each Programme that takes it. A
// Course shared across Programmes has one Placed in per Programme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRelationship, classifyHops, validateScenario } from '../app/model/index.js';

const scenario = (relationships = []) => ({
  nodes: [
    { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
    { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
    { id: 'n-badi', kind: 'programme', name: 'BADI', programmeType: 'BA' },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
  ],
  relationships,
  signals: [],
});

const codes = (s) => validateScenario(s).map((e) => e.code);

test('a Course can be Placed in several Programmes, one Placed in each', () => {
  assert.deepEqual(
    codes(
      scenario([
        { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
        { id: 'r-2', type: 'placed_in', from: 'n-utho11', to: 'n-bamp' },
        { id: 'r-3', type: 'placed_in', from: 'n-utho11', to: 'n-badi' },
      ]),
    ),
    [],
  );
});

test('Placed in between any other pair of kinds is refused', () => {
  const wrong = scenario([
    { id: 'r-1', type: 'placed_in', from: 'n-bukl', to: 'n-utho11' },
    { id: 'r-2', type: 'placed_in', from: 'n-forum', to: 'n-bukl' },
    { id: 'r-3', type: 'placed_in', from: 'n-rector', to: 'n-bukl' },
    { id: 'r-4', type: 'placed_in', from: 'n-utho11', to: 'n-forum' },
  ]);
  assert.deepEqual(codes(wrong), ['invalid-placed-in', 'invalid-placed-in', 'invalid-placed-in', 'invalid-placed-in']);
});

test('a second Placed in between the same Course and Programme is refused', () => {
  const twice = scenario([
    { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
    { id: 'r-2', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
  ]);
  assert.deepEqual(validateScenario(twice).map((e) => [e.code, e.params.id]), [['duplicate-placed-in', 'r-2']]);
});

test('addRelationship refuses a wrong or repeated Placed in and accepts a right one', () => {
  const ok = addRelationship(scenario(), { type: 'placed_in', from: 'n-utho11', to: 'n-bukl' });
  assert.equal(ok.scenario.relationships.length, 1);
  assert.deepEqual(ok.errors ?? [], []);
  const repeated = addRelationship(ok.scenario, { type: 'placed_in', from: 'n-utho11', to: 'n-bukl' });
  assert.equal(repeated.errors[0].code, 'duplicate-placed-in');
  const wrong = addRelationship(scenario(), { type: 'placed_in', from: 'n-bukl', to: 'n-utho11' });
  assert.equal(wrong.errors[0].code, 'invalid-placed-in');
});

test('a Hop between a Course and a Programme it is Placed in is on-structure', () => {
  const s = scenario([{ id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' }]);
  const hops = [
    { from: 'n-utho11', to: 'n-bukl', channel: 'email' },
    { from: 'n-bukl', to: 'n-utho11', channel: 'meeting' },
    { from: 'n-utho11', to: 'n-bamp', channel: 'email' },
  ];
  const classified = classifyHops(s, { hops });
  assert.deepEqual(classified.map((h) => h.offStructure), [false, false, true]);
});
