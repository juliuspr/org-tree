// The Scenarios shipped in data/ must always be valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isLeadershipGroup, membersOf, NODE_KINDS, RELATIONSHIP_TYPES, SCENARIO_FILES, scenarioFromFiles, validateScenario } from '../app/model/index.js';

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

test('the seed Scenario has an example of every Relationship type, a note and a Membership function', async () => {
  const { relationships } = await readJson(`scenarios/${scenarios[0].id}/relationships.json`);
  assert.deepEqual([...new Set(relationships.map((r) => r.type))].sort(), [...RELATIONSHIP_TYPES].sort());
  assert.ok(relationships.some((r) => r.note));
  assert.ok(relationships.some((r) => r.type === 'membership' && r.function));
});

test('the seed Scenario has a Leadership group with a leader and other members', async () => {
  const files = {};
  for (const file of SCENARIO_FILES) files[file] = await readJson(`scenarios/${scenarios[0].id}/${file}.json`);
  const scenario = scenarioFromFiles(files);
  const groups = scenario.nodes.filter(isLeadershipGroup);
  assert.ok(groups.length > 0);
  const members = membersOf(scenario, groups[0].id);
  assert.equal(members.filter((m) => m.leader).length, 1);
  assert.ok(members.filter((m) => !m.leader).length >= 2);
});
