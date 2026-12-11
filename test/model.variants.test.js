// Variants (#43): a Variant belongs to exactly one Programme through its
// required `programme` field. It is outside the tree, a Course may be Placed
// in it, and a Role or Body may be Responsible for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addNode, addRelationship, nodeLabel, validateScenario } from '../app/model/index.js';

const scenario = (extraNodes = [], relationships = []) => ({
  programmeTypes: ['BA'],
  nodes: [
    { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
    { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
    { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl' },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-pu', kind: 'body', name: 'PU', bodyType: 'Utvalg' },
    ...extraNodes,
  ],
  bodyTypes: ['Utvalg'],
  relationships,
  signals: [],
});

const codes = (s) => validateScenario(s).map((e) => e.code);

test('a Variant of an existing Programme is valid', () => {
  assert.deepEqual(codes(scenario()), []);
});

test('a Variant without a Programme, or naming one that is not a Programme of the Scenario, is an error', () => {
  const s = scenario([
    { id: 'n-klaver', kind: 'variant', name: 'Klaver' },
    { id: 'n-fløyte', kind: 'variant', name: 'Blokkfløyte', programme: 'n-gone' },
    { id: 'n-orgel', kind: 'variant', name: 'Orgel', programme: 'n-rector' },
  ]);
  assert.deepEqual(validateScenario(s).map((e) => [e.code, e.params.id]), [
    ['missing-variant-programme', 'n-klaver'],
    ['unknown-variant-programme', 'n-fløyte'],
    ['unknown-variant-programme', 'n-orgel'],
  ]);
});

test('only a Variant has a Programme field', () => {
  const s = scenario([
    { id: 'n-x', kind: 'course', name: 'X', programme: 'n-bukl' },
    { id: 'n-y', kind: 'programme', name: 'Y', programmeType: 'BA', programme: 'n-bukl' },
  ]);
  assert.deepEqual(validateScenario(s).map((e) => [e.code, e.params.id]), [
    ['programme-not-variant', 'n-x'],
    ['programme-not-variant', 'n-y'],
  ]);
});

test('a Line from or to a Variant is refused', () => {
  const from = addRelationship(scenario(), { type: 'line', from: 'n-slagverk', to: 'n-rector' });
  assert.deepEqual(from.errors.map((e) => e.code), ['variant-line']);
  const to = addRelationship(scenario(), { type: 'line', from: 'n-rector', to: 'n-slagverk' });
  assert.deepEqual(to.errors.map((e) => e.code), ['variant-line']);
});

test('a Course can be Placed in a Variant as well as in a Programme', () => {
  const s = scenario([], [
    { id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-slagverk' },
    { id: 'r-2', type: 'placed_in', from: 'n-utho11', to: 'n-bukl' },
  ]);
  assert.deepEqual(codes(s), []);
  const wrong = scenario([], [
    { id: 'r-1', type: 'placed_in', from: 'n-slagverk', to: 'n-utho11' },
    { id: 'r-2', type: 'placed_in', from: 'n-forum', to: 'n-slagverk' },
  ]);
  assert.deepEqual(codes(wrong), ['invalid-placed-in', 'invalid-placed-in']);
});

test('a Role or Body may be Responsible for a Variant; nothing else may', () => {
  const s = scenario([], [
    { id: 'r-1', type: 'responsible_for', from: 'n-rector', to: 'n-slagverk' },
    { id: 'r-2', type: 'responsible_for', from: 'n-pu', to: 'n-slagverk' },
  ]);
  assert.deepEqual(codes(s), []);
  const wrong = scenario([], [{ id: 'r-1', type: 'responsible_for', from: 'n-slagverk', to: 'n-bukl' }]);
  assert.deepEqual(codes(wrong), ['invalid-responsibility']);
});

test('addNode adds a Variant with its Programme', () => {
  const { scenario: after, node } = addNode(scenario(), { kind: 'variant', name: 'Klaver', programme: 'n-bamp' });
  assert.equal(node.programme, 'n-bamp');
  assert.deepEqual(after.nodes.at(-1), node);
  assert.deepEqual(codes(after), []);
});

test("a Variant's label names its Programme, so same-named Variants read apart", () => {
  const s = scenario([{ id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bamp' }]);
  const label = (id) => nodeLabel(s, s.nodes.find((n) => n.id === id));
  assert.equal(label('n-slagverk'), 'Slagverk (BUKL)');
  assert.equal(label('n-klaver'), 'Klaver (BAMP)');
});
