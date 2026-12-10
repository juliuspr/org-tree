import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLineTree, findLineCycles, validateScenario } from '../app/model/index.js';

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

const shape = (tree) => tree.map((t) => ({ id: t.node.id, children: shape(t.children) }));

test('builds the Line tree with children in Node order', () => {
  const s = {
    nodes: [node('c2'), node('top'), node('c1'), node('grandchild')],
    relationships: [line('c1', 'top'), line('grandchild', 'c1'), line('c2', 'top')],
  };
  const { roots } = buildLineTree(s);
  assert.deepEqual(shape(roots), [
    {
      id: 'top',
      children: [
        { id: 'c2', children: [] },
        { id: 'c1', children: [{ id: 'grandchild', children: [] }] },
      ],
    },
  ]);
  assert.equal(roots[0].node.name, 'TOP');
});

test('Nodes without a Line become separate roots', () => {
  const s = {
    nodes: [node('top'), node('loose', 'unit'), node('child'), node('outside', 'stakeholder')],
    relationships: [
      line('child', 'top'),
      { id: 'r-s', type: 'stakeholder_of', from: 'outside', to: 'top' },
    ],
  };
  const { roots } = buildLineTree(s);
  assert.deepEqual(
    roots.map((r) => r.node.id),
    ['top', 'loose', 'outside'],
  );
});

test('secondary Relationships do not shape the tree', () => {
  const s = {
    nodes: [node('a'), node('b')],
    relationships: [{ id: 'r', type: 'advises', from: 'b', to: 'a' }],
  };
  assert.deepEqual(shape(buildLineTree(s).roots), [
    { id: 'a', children: [] },
    { id: 'b', children: [] },
  ]);
});

test('a Node whose Line points at a missing Node is shown as a root', () => {
  const s = { nodes: [node('a')], relationships: [line('a', 'gone')] };
  assert.deepEqual(shape(buildLineTree(s).roots), [{ id: 'a', children: [] }]);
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
