import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkScenarioFiles } from '../app/model/index.js';

const nodes = {
  bodyTypes: ['Styre'],
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
  ],
};
const relationships = { relationships: [{ id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' }] };
const read = (content, extra = {}) => ({ version: 'v', content, ...extra });

test('valid files give their Scenario and no problems', () => {
  const result = checkScenarioFiles({ nodes: read(nodes), relationships: read(relationships), signals: read(null) });
  assert.deepEqual(result.problems, []);
  assert.equal(result.fileProblems, false);
  assert.deepEqual(result.scenario.nodes, nodes.nodes);
  assert.deepEqual(result.scenario.signals, []);
});

test('a Scenario that breaks a rule is still drawn, with the rule broken listed', () => {
  const dangling = { relationships: [{ id: 'r-1', type: 'line', from: 'n-rector', to: 'n-gone' }] };
  const result = checkScenarioFiles({ nodes: read(nodes), relationships: read(dangling), signals: read(null) });
  assert.deepEqual(result.problems.map((p) => p.code), ['missing-node']);
  assert.match(result.problems[0].message, /"n-gone"/);
  assert.equal(result.fileProblems, false);
  assert.deepEqual(result.scenario.relationships, dangling.relationships);
});

test('a file that could not be read or has the wrong shape is reported and left out', () => {
  const unreadable = { code: 'unreadable-file', params: { file: 'signals' }, message: 'The signals file is not valid JSON.' };
  const result = checkScenarioFiles({
    nodes: read(nodes),
    relationships: read({ relationships: 'r-1' }),
    signals: read(null, { error: unreadable }),
  });
  assert.deepEqual(result.problems.map((p) => p.code), ['invalid-file', 'unreadable-file']);
  assert.match(result.problems[0].message, /relationships file/);
  assert.equal(result.fileProblems, true);
  assert.deepEqual(result.scenario.nodes, nodes.nodes);
  assert.deepEqual(result.scenario.relationships, []);
  assert.deepEqual(result.scenario.signals, []);
});
