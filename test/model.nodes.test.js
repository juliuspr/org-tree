import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addBodyType,
  addNode,
  duplicateNode,
  newId,
  removeNode,
  scenarioFromFiles,
  filesFromScenario,
  updateNode,
  validateScenario,
} from '../app/model/index.js';

const base = () => ({
  bodyTypes: ['Styre', 'Komité'],
  nodes: [
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'n-rector', kind: 'role', name: 'Rektor', fte: 1 },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
  ],
  relationships: [
    { id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' },
    { id: 'r-2', type: 'line', from: 'n-unit', to: 'n-rector' },
    { id: 'r-3', type: 'stakeholder_of', from: 'n-students', to: 'n-unit' },
  ],
  signals: [],
});

test('newId makes a prefixed id not already taken', () => {
  const taken = new Set();
  for (let i = 0; i < 200; i++) {
    const id = newId('n', taken);
    assert.match(id, /^n-[a-z0-9]+$/);
    assert.ok(!taken.has(id));
    taken.add(id);
  }
});

test('addNode adds a Node of each kind with a fresh id, leaving the Scenario valid', () => {
  for (const kind of ['role', 'unit', 'body', 'stakeholder']) {
    const before = base();
    const { scenario, node } = addNode(before, { kind, name: 'Ny' });
    assert.equal(node.kind, kind);
    assert.equal(node.name, 'Ny');
    assert.ok(!before.nodes.some((n) => n.id === node.id));
    assert.deepEqual(scenario.nodes.at(-1), node);
    assert.equal(scenario.nodes.length, before.nodes.length + 1);
    assert.equal(before.nodes.length, 4, 'the original Scenario is untouched');
    assert.deepEqual(validateScenario(scenario), []);
  }
  const { node } = addNode(base(), { kind: 'body', name: 'Ny' });
  assert.equal(node.bodyType, 'Styre', 'a new Body gets the first Body type');
});

test('duplicateNode copies a Node with a fresh id, pinned, right after the original', () => {
  const before = base();
  before.nodes[1].jobDescription = { text: 'Leder' };
  const { scenario, node } = duplicateNode(before, 'n-rector', { x: 100.2, y: 50 });
  assert.notEqual(node.id, 'n-rector');
  assert.deepEqual(node, { ...before.nodes[1], id: node.id, position: { x: 100, y: 50 } });
  assert.notEqual(node.jobDescription, before.nodes[1].jobDescription, 'nested fields are copied, not shared');
  assert.equal(scenario.nodes[2], node);
  assert.equal(scenario.nodes.length, 5);
  assert.equal(scenario.relationships, before.relationships, 'Relationships are not copied');
  assert.equal(before.nodes.length, 4, 'the original Scenario is untouched');
  assert.deepEqual(validateScenario(scenario), []);
  assert.equal(duplicateNode(before, 'n-missing', { x: 0, y: 0 }).node, null);
});

test('updateNode sets fields and drops the ones cleared', () => {
  const scenario = updateNode(base(), 'n-rector', {
    name: 'Prorektor',
    description: 'Deputy',
    fte: undefined,
    headcount: 2,
    jobDescription: { text: '', url: 'https://example.org/instruks.pdf' },
  });
  assert.deepEqual(scenario.nodes[1], {
    id: 'n-rector',
    kind: 'role',
    name: 'Prorektor',
    description: 'Deputy',
    headcount: 2,
    jobDescription: { url: 'https://example.org/instruks.pdf' },
  });

  const cleared = updateNode(scenario, 'n-rector', {
    description: '',
    jobDescription: { text: '', url: '' },
  });
  assert.deepEqual(cleared.nodes[1], { id: 'n-rector', kind: 'role', name: 'Prorektor', headcount: 2 });
  assert.equal(base().nodes[1].name, 'Rektor');
});

test('removeNode removes the Node and every Relationship touching it', () => {
  const scenario = removeNode(base(), 'n-unit');
  assert.deepEqual(
    scenario.nodes.map((n) => n.id),
    ['n-board', 'n-rector', 'n-students'],
  );
  assert.deepEqual(
    scenario.relationships.map((r) => r.id),
    ['r-1'],
  );
  assert.deepEqual(validateScenario(scenario), []);
});

test('addBodyType extends the list once, ignoring blanks and repeats', () => {
  assert.deepEqual(addBodyType(base(), ' Fagråd ').bodyTypes, ['Styre', 'Komité', 'Fagråd']);
  assert.deepEqual(addBodyType(base(), 'Komité').bodyTypes, ['Styre', 'Komité']);
  assert.deepEqual(addBodyType(base(), '  ').bodyTypes, ['Styre', 'Komité']);
});

test('filesFromScenario splits a Scenario into its file contents and back', () => {
  const files = filesFromScenario(base());
  assert.deepEqual(files.nodes, { bodyTypes: base().bodyTypes, nodes: base().nodes });
  assert.deepEqual(files.relationships, { relationships: base().relationships });
  assert.deepEqual(files.signals, { signals: [] });
  assert.deepEqual(scenarioFromFiles(files), base());
});
