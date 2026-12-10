// The Scenarios shipped in data/ must always be valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isLeadershipGroup, membersOf, NODE_KINDS, RELATIONSHIP_TYPES, SCENARIO_FILES, scenarioFromFiles, validateScenario } from '../app/model/index.js';
import { classifyHops } from '../app/model/index.js';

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
  // Programme groups are not in the seed yet; the NMH v1 Scenario gets them (#27).
  const kinds = NODE_KINDS.filter((kind) => kind !== 'programme_group');
  assert.deepEqual([...new Set(nodes.map((n) => n.kind))].sort(), [...kinds].sort());
});

test('the seed Scenario has an example of every Relationship type, a note and a Membership function', async () => {
  const { relationships } = await readJson(`scenarios/${scenarios[0].id}/relationships.json`);
  assert.deepEqual([...new Set(relationships.map((r) => r.type))].sort(), [...RELATIONSHIP_TYPES].sort());
  assert.ok(relationships.some((r) => r.note));
  assert.ok(relationships.some((r) => r.type === 'membership' && r.function));
});

test('the seed Scenario has two Signals: "as it is" vs "as intended", an Off-structure Hop and a "lost" outcome', async () => {
  const id = scenarios[0].id;
  const files = {};
  for (const file of SCENARIO_FILES) files[file] = await readJson(`scenarios/${id}/${file}.json`);
  const scenario = scenarioFromFiles(files);
  assert.equal(scenario.signals.length, 2);
  assert.ok(scenario.signals.some((s) => s.frequency));
  const names = scenario.signals.map((s) => s.pathways.map((p) => p.name));
  assert.ok(names.some((n) => n.includes('as it is') && n.includes('as intended')));
  const pathways = scenario.signals.flatMap((s) => s.pathways);
  assert.ok(pathways.some((p) => p.outcome === 'lost'));
  assert.ok(pathways.some((p) => classifyHops(scenario, p).some((hop) => hop.offStructure)));
  assert.ok(pathways.every((p) => p.hops.length > 0));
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
