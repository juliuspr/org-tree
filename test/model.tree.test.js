import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLineCycles, validateScenario } from '../app/model/index.js';

const node = (id, kind = 'role') => ({ id, kind, name: id.toUpperCase() });
const line = (from, to) => ({ id: `line-${from}`, type: 'line', from, to });

test('no Line cycles in a proper tree', () => {
  const s = {
    nodes: [node('a'), node('b'), node('c')],
    relationships: [line('b', 'a'), line('c', 'b')],
  };
  assert.deepEqual(findLineCycles(s), []);
});

test('finds a Line cycle and reports it once, starting from its first Node', () => {
  const s = {
    nodes: [node('root'), node('a'), node('b'), node('c'), node('d')],
    relationships: [line('a', 'b'), line('b', 'c'), line('c', 'a'), line('d', 'a')],
  };
  assert.deepEqual(findLineCycles(s), [['a', 'b', 'c']]);
});

test('a Node with a Line to itself is a cycle', () => {
  const s = { nodes: [node('a')], relationships: [line('a', 'a')] };
  assert.deepEqual(findLineCycles(s), [['a']]);
});

test('validation rejects Line cycles', () => {
  const s = {
    bodyTypes: [],
    nodes: [node('a'), node('b')],
    relationships: [line('a', 'b'), line('b', 'a')],
    signals: [],
  };
  const errors = validateScenario(s);
  assert.deepEqual(
    errors.map((e) => e.code),
    ['line-cycle'],
  );
  assert.deepEqual(errors[0].params, { nodes: ['a', 'b'] });
  assert.match(errors[0].message, /a → b/);
});
