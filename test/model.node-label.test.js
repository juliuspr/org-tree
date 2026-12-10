// nodeLabel: a Node's name with its type in brackets, for Relationship lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodeLabel } from '../app/model/index.js';

const scenario = {
  bodyTypes: ['Utvalg'],
  roleTypes: ['Studieleder'],
  nodes: [],
  relationships: [],
  signals: [],
};

test('a Role with a Role type shows it in brackets', () => {
  const node = { id: 'a', kind: 'role', name: 'Kirkemusikk', roleType: 'Studieleder' };
  assert.equal(nodeLabel(scenario, node), 'Kirkemusikk (Studieleder)');
});

test('a Role without a Role type shows its name alone', () => {
  assert.equal(nodeLabel(scenario, { id: 'a', kind: 'role', name: 'Rådgiver' }), 'Rådgiver');
});

test('a Body shows its Body type', () => {
  const node = { id: 'a', kind: 'body', name: 'PU kirkemusikk', bodyType: 'Utvalg' };
  assert.equal(nodeLabel(scenario, node), 'PU kirkemusikk (Utvalg)');
});

test('a Programme shows its Programme type', () => {
  const node = { id: 'a', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA' };
  assert.equal(nodeLabel(scenario, node), 'Kirkemusikk (BA)');
});

test('Stakeholders and Units show their name alone', () => {
  assert.equal(nodeLabel(scenario, { id: 'a', kind: 'stakeholder', name: 'Studenter' }), 'Studenter');
  assert.equal(nodeLabel(scenario, { id: 'b', kind: 'unit', name: 'Seksjon 1' }), 'Seksjon 1');
});
