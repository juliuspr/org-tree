// A Node's neighbours: the Nodes the canvas highlights when it is focused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neighboursOf } from '../app/model/index.js';

const scenario = {
  nodes: [
    { id: 'rector', kind: 'role', name: 'Rektor' },
    { id: 'board', kind: 'body', name: 'Styret' },
    { id: 'unit', kind: 'unit', name: 'Avdeling' },
    { id: 'council', kind: 'body', name: 'Fagråd' },
    { id: 'alone', kind: 'role', name: 'Rådgiver' },
    { id: 'kirke', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'ba', kind: 'programme', name: 'BA Kirkemusikk', group: 'kirke' },
    { id: 'ma', kind: 'programme', name: 'MA Kirkemusikk', group: 'kirke' },
    { id: 'slagverk', kind: 'variant', name: 'Slagverk', programme: 'ba' },
  ],
  relationships: [
    { id: 'r-1', type: 'line', from: 'unit', to: 'rector' },
    { id: 'r-2', type: 'membership', from: 'rector', to: 'board', function: 'leader' },
    { id: 'r-3', type: 'advises', from: 'council', to: 'rector' },
    { id: 'r-4', type: 'appoints', from: 'board', to: 'council' },
    { id: 'r-5', type: 'responsible_for', from: 'rector', to: 'kirke' },
    { id: 'r-6', type: 'advises', from: 'alone', to: 'alone' },
  ],
  signals: [],
};

const ids = (id) => [...neighboursOf(scenario, id)].sort();

test('a Node’s neighbours are the far ends of its Relationships, either way, Lines included', () => {
  assert.deepEqual(ids('rector'), ['board', 'council', 'kirke', 'unit']);
  assert.deepEqual(ids('unit'), ['rector']);
});

test('a single Relationship is enough', () => {
  assert.deepEqual(ids('board'), ['rector']);
});

test('Relationship types the UI leaves out do not count', () => {
  assert.deepEqual(ids('council'), ['rector']);
});

test('a Node with no Relationships (or only one to itself) has no neighbours', () => {
  assert.deepEqual(ids('alone'), []);
});

test('a Programme group and its Programmes are neighbours', () => {
  assert.deepEqual(ids('kirke'), ['ba', 'ma', 'rector']);
  assert.deepEqual(ids('ma'), ['kirke']);
});

test('a Variant and its Programme are neighbours', () => {
  assert.deepEqual(ids('ba'), ['kirke', 'slagverk']);
  assert.deepEqual(ids('slagverk'), ['ba']);
});

test('an unknown Node has no neighbours', () => {
  assert.deepEqual(ids('nope'), []);
});
