import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario } from '../app/model/index.js';

const scenario = (nodes, bodyTypes = ['Komité']) => ({
  bodyTypes,
  nodes,
  relationships: [],
  signals: [],
});

const codes = (s) => validateScenario(s).map((e) => e.code);

test("a Body's Body type must be in the Scenario's Body type list", () => {
  assert.deepEqual(codes(scenario([{ id: 'b', kind: 'body', name: 'KN', bodyType: 'Komité' }])), []);

  const unknown = scenario([{ id: 'b', kind: 'body', name: 'KN', bodyType: 'Råd' }]);
  const [error] = validateScenario(unknown);
  assert.equal(error.code, 'unknown-body-type');
  assert.deepEqual(error.params, { id: 'b', bodyType: 'Råd' });
  assert.match(error.message, /"Råd"/);

  assert.deepEqual(codes(scenario([{ id: 'b', kind: 'body', name: 'KN' }])), ['unknown-body-type']);
});

test('every Node needs a non-empty name', () => {
  for (const name of [undefined, '', '   ', 42]) {
    const [error, ...rest] = validateScenario(scenario([{ id: 'r', kind: 'role', name }]));
    assert.equal(rest.length, 0);
    assert.equal(error.code, 'missing-name');
    assert.deepEqual(error.params, { id: 'r' });
    assert.match(error.message, /"r"/);
  }
});

test("a Role's FTE share and Headcount are non-negative numbers, Headcount whole", () => {
  const role = (fields) => scenario([{ id: 'r', kind: 'role', name: 'Rådgiver', ...fields }]);
  assert.deepEqual(codes(role({ fte: 4.5, headcount: 5 })), []);
  assert.deepEqual(codes(role({ fte: 0, headcount: 0 })), []);

  assert.deepEqual(codes(role({ fte: -1 })), ['invalid-number']);
  assert.deepEqual(codes(role({ fte: '1' })), ['invalid-number']);
  assert.deepEqual(codes(role({ headcount: 1.5 })), ['invalid-number']);
  const [error] = validateScenario(role({ headcount: -2 }));
  assert.deepEqual(error.params, { id: 'r', field: 'headcount', value: -2 });
  assert.match(error.message, /Headcount/);
});

test('a Job description or Mandate is { text, url } with string values', () => {
  const role = (jobDescription) => scenario([{ id: 'r', kind: 'role', name: 'R', jobDescription }]);
  const body = (mandate) =>
    scenario([{ id: 'b', kind: 'body', name: 'B', bodyType: 'Komité', mandate }]);
  assert.deepEqual(codes(role({ text: 'Does things' })), []);
  assert.deepEqual(codes(role({ url: 'https://example.org/instruks.pdf' })), []);
  assert.deepEqual(codes(body({ text: 'Decides', url: 'https://example.org' })), []);

  assert.deepEqual(codes(role('Does things')), ['invalid-document']);
  assert.deepEqual(codes(body({ text: 3 })), ['invalid-document']);
  const [error] = validateScenario(body({ url: ['x'] }));
  assert.deepEqual(error.params, { id: 'b', field: 'mandate' });
  assert.match(error.message, /Mandate/);
});
