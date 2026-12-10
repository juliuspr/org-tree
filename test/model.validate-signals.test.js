// Validation rules about Signals, Pathways and Hops.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATHWAY_OUTCOMES, validateScenario } from '../app/model/index.js';

const scenario = (signals) => ({
  bodyTypes: ['Utvalg'],
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-council', kind: 'body', name: 'Utdanningsutvalget', bodyType: 'Utvalg' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
  ],
  relationships: [{ id: 'r-1', type: 'line', from: 'n-unit', to: 'n-rector' }],
  signals,
});

const signal = (pathways, extra = {}) => ({ id: 's-1', name: 'Klage på undervisning', pathways, ...extra });
const pathway = (hops, extra = {}) => ({ id: 'p-1', name: 'as it is', outcome: 'lost', hops, ...extra });
const codes = (s) => validateScenario(s).map((e) => e.code);

test('a Signal with a frequency and Pathways of connected Hops, Off-structure or not, is valid', () => {
  const valid = scenario([
    signal(
      [
        pathway([
          { from: 'n-students', to: 'n-unit', channel: 'email', note: 'To the front desk' },
          { from: 'n-unit', to: 'n-council', channel: 'meeting' }, // Off-structure is allowed
        ]),
        pathway([], { id: 'p-2', name: 'as intended', outcome: 'decided' }),
      ],
      { description: 'Students complain about a course.', frequency: '~200/year' },
    ),
  ]);
  assert.deepEqual(validateScenario(valid), []);
});

test('the outcomes are decided, archived, lost and unknown', () => {
  assert.deepEqual([...PATHWAY_OUTCOMES], ['decided', 'archived', 'lost', 'unknown']);
});

test('a Hop pointing at a missing Node is reported against its Pathway', () => {
  const errors = validateScenario(scenario([signal([pathway([{ from: 'n-students', to: 'n-gone', channel: 'email' }])])]));
  assert.deepEqual(
    errors.map((e) => [e.code, e.params]),
    [['missing-node', { id: 'p-1', ref: 'n-gone' }]],
  );
});

test('consecutive Hops must connect: each starts where the previous one ended', () => {
  const errors = validateScenario(
    scenario([
      signal([
        pathway([
          { from: 'n-students', to: 'n-unit', channel: 'email' },
          { from: 'n-rector', to: 'n-council', channel: 'meeting' },
        ]),
      ]),
    ]),
  );
  assert.deepEqual(errors.map((e) => e.code), ['disconnected-hops']);
  assert.deepEqual(errors[0].params, { id: 'p-1', hop: 2 });
  assert.match(errors[0].message, /Hop 2.*starts/);
});

test('a Pathway outcome must come from the fixed set', () => {
  assert.deepEqual(codes(scenario([signal([pathway([], { outcome: 'forgotten' })])])), ['invalid-outcome']);
  assert.deepEqual(codes(scenario([signal([pathway([], { outcome: undefined })])])), ['invalid-outcome']);
});

test('Signals and Pathways need a name', () => {
  assert.deepEqual(
    codes(scenario([signal([pathway([], { name: '  ' })], { name: '' })])),
    ['missing-signal-name', 'missing-signal-name'],
  );
});

test("a Hop's channel is text and its note, if present, is text", () => {
  const bad = scenario([
    signal([
      pathway([
        { from: 'n-students', to: 'n-unit' },
        { from: 'n-unit', to: 'n-rector', channel: 'verbal', note: 3 },
      ]),
    ]),
  ]);
  assert.deepEqual(codes(bad), ['invalid-hop', 'invalid-hop']);
});

test('a Signal frequency and description, if present, are text; pathways and hops are lists', () => {
  assert.deepEqual(codes(scenario([signal([], { frequency: 200 })])), ['invalid-signal']);
  assert.deepEqual(codes(scenario([signal('none')])), ['invalid-signal']);
  assert.deepEqual(codes(scenario([signal([pathway('none')])])), ['invalid-signal']);
});
