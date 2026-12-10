import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario } from '../app/model/index.js';

const scenario = (overrides = {}) => ({
  bodyTypes: ['Komité'],
  nodes: [
    { id: 'n-ceo', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
  ],
  relationships: [{ id: 'r-1', type: 'line', from: 'n-unit', to: 'n-ceo' }],
  signals: [],
  ...overrides,
});

const codes = (s) => validateScenario(s).map((e) => e.code);

test('a well-formed Scenario has no errors', () => {
  assert.deepEqual(validateScenario(scenario()), []);
});

test('ids must be unique across Nodes and Relationships', () => {
  const s = scenario({
    nodes: [
      { id: 'dup', kind: 'role', name: 'A' },
      { id: 'dup', kind: 'role', name: 'B' },
    ],
    relationships: [],
  });
  assert.deepEqual(codes(s), ['duplicate-id']);
  const [error] = validateScenario(s);
  assert.deepEqual(error.params, { id: 'dup' });
  assert.match(error.message, /"dup"/);

  const clash = scenario({
    relationships: [{ id: 'n-ceo', type: 'line', from: 'n-unit', to: 'n-ceo' }],
  });
  assert.deepEqual(codes(clash), ['duplicate-id']);
});

test('Node kinds must come from the fixed set', () => {
  const s = scenario({
    nodes: [
      { id: 'n-ceo', kind: 'role', name: 'Rektor' },
      { id: 'n-unit', kind: 'department', name: 'Avdeling' },
    ],
  });
  assert.deepEqual(codes(s), ['unknown-kind']);
  assert.deepEqual(validateScenario(s)[0].params, { id: 'n-unit', kind: 'department' });
});

test('Relationship types must come from the fixed set', () => {
  const s = scenario({
    relationships: [{ id: 'r-1', type: 'reports_to', from: 'n-unit', to: 'n-ceo' }],
  });
  assert.deepEqual(codes(s), ['unknown-relationship-type']);
  assert.deepEqual(validateScenario(s)[0].params, { id: 'r-1', type: 'reports_to' });
});

test('Relationships must point at existing Nodes', () => {
  const s = scenario({
    relationships: [
      { id: 'r-1', type: 'line', from: 'n-unit', to: 'n-gone' },
      { id: 'r-2', type: 'advises', from: 'n-ghost', to: 'n-ceo' },
    ],
  });
  assert.deepEqual(codes(s), ['missing-node', 'missing-node']);
  assert.deepEqual(
    validateScenario(s).map((e) => e.params),
    [
      { id: 'r-1', ref: 'n-gone' },
      { id: 'r-2', ref: 'n-ghost' },
    ],
  );
});

test('Hops must point at existing Nodes', () => {
  const s = scenario({
    signals: [
      {
        id: 's-1',
        name: 'Complaint',
        pathways: [
          {
            id: 'p-1',
            name: 'as it is',
            outcome: 'lost',
            hops: [{ from: 'n-ceo', to: 'n-nowhere', channel: 'email' }],
          },
        ],
      },
    ],
  });
  assert.deepEqual(codes(s), ['missing-node']);
  assert.deepEqual(validateScenario(s)[0].params, { id: 'p-1', ref: 'n-nowhere' });
});

test('a Node has at most one Line', () => {
  const s = scenario({
    nodes: [
      { id: 'n-ceo', kind: 'role', name: 'Rektor' },
      { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Komité' },
      { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    ],
    relationships: [
      { id: 'r-1', type: 'line', from: 'n-unit', to: 'n-ceo' },
      { id: 'r-2', type: 'line', from: 'n-unit', to: 'n-board' },
      { id: 'r-3', type: 'advises', from: 'n-unit', to: 'n-board' },
    ],
  });
  assert.deepEqual(codes(s), ['multiple-lines']);
  assert.deepEqual(validateScenario(s)[0].params, { node: 'n-unit' });
});

test('a Stakeholder cannot have a Line', () => {
  const s = scenario({
    nodes: [
      { id: 'n-ceo', kind: 'role', name: 'Rektor' },
      { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
    ],
    relationships: [
      { id: 'r-1', type: 'line', from: 'n-students', to: 'n-ceo' },
      { id: 'r-2', type: 'stakeholder_of', from: 'n-students', to: 'n-ceo' },
    ],
  });
  assert.deepEqual(codes(s), ['stakeholder-line']);
  assert.deepEqual(validateScenario(s)[0].params, { node: 'n-students' });
});

test('a pinned position must be { x, y } with finite numbers', () => {
  const withPosition = (position) =>
    scenario({ nodes: [{ id: 'n-ceo', kind: 'role', name: 'Rektor', position }], relationships: [] });

  assert.deepEqual(codes(withPosition({ x: 12, y: -40.5 })), []);
  for (const bad of [{ x: 1 }, { x: '1', y: 2 }, [1, 2], null, { x: Infinity, y: 0 }, 'top']) {
    assert.deepEqual(codes(withPosition(bad)), ['invalid-position'], JSON.stringify(bad));
  }
  const [error] = validateScenario(withPosition({ x: 1 }));
  assert.deepEqual(error.params, { id: 'n-ceo' });
  assert.match(error.message, /"n-ceo"/);
});
