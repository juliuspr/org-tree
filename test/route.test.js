// The page's addresses (#30): the picker, a Scenario's canvas and its Tables view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, scenarioHash } from '../app/route.js';

test('the empty hash and unknown hashes are the Scenario picker', () => {
  assert.deepEqual(parseRoute(''), { name: 'picker' });
  assert.deepEqual(parseRoute('#/'), { name: 'picker' });
  assert.deepEqual(parseRoute('#/nowhere'), { name: 'picker' });
});

test('#/scenario/<id> is the canvas and #/scenario/<id>/tables the Tables view', () => {
  assert.deepEqual(parseRoute('#/scenario/nmh-v1'), { name: 'scenario', id: 'nmh-v1', view: 'canvas', params: {} });
  assert.deepEqual(parseRoute('#/scenario/nmh-v1/tables'), { name: 'scenario', id: 'nmh-v1', view: 'tables', params: {} });
});

test('the table view and the baseline Scenario are in the hash query', () => {
  const route = parseRoute('#/scenario/nmh-v1/tables?view=load&baseline=now');
  assert.equal(route.view, 'tables');
  assert.deepEqual(route.params, { view: 'load', baseline: 'now' });
});

test('an id with special characters is decoded', () => {
  assert.equal(parseRoute('#/scenario/a%2Fb%20c').id, 'a/b c');
});

test('scenarioHash builds the addresses parseRoute reads', () => {
  assert.equal(scenarioHash('nmh-v1'), '#/scenario/nmh-v1');
  assert.equal(scenarioHash('nmh-v1', 'tables'), '#/scenario/nmh-v1/tables');
  assert.equal(scenarioHash('nmh-v1', 'tables', { view: 'roles', baseline: '' }), '#/scenario/nmh-v1/tables?view=roles');
  assert.equal(scenarioHash('a/b c'), '#/scenario/a%2Fb%20c');
});
