// The Scenarios shipped in data/ must always be valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NODE_KINDS, SCENARIO_FILES, scenarioFromFiles, validateScenario } from '../app/model/index.js';

const dataDir = new URL('../data/', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, dataDir), 'utf8'));

const { scenarios } = await readJson('scenarios.json');

test('the data folder has at least one Scenario', () => {
  assert.ok(scenarios.length > 0);
});

for (const { id } of scenarios) {
  test(`Scenario "${id}" is valid`, async () => {
    const files = {};
    for (const file of SCENARIO_FILES) files[file] = await readJson(`scenarios/${id}/${file}.json`);
    assert.deepEqual(validateScenario(scenarioFromFiles(files)).map((e) => e.message), []);
  });
}

test('the seed Scenario covers every Node kind', async () => {
  const { nodes } = await readJson(`scenarios/${scenarios[0].id}/nodes.json`);
  assert.deepEqual([...new Set(nodes.map((n) => n.kind))].sort(), [...NODE_KINDS].sort());
});
