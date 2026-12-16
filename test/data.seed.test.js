// The Scenarios shipped in data/ must always be valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isLeadershipGroup, membersOf, NODE_KINDS, RELATIONSHIP_TYPES, SCENARIO_FILES, scenarioFromFiles, validateScenario } from '../app/model/index.js';
import { classifyHops } from '../app/model/index.js';

const dataDir = new URL('../data/', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, dataDir), 'utf8'));
/** A Scenario file's content, or null if it is missing (a missing file counts as empty). */
const readScenarioFile = (id, file) =>
  readJson(`scenarios/${id}/${file}.json`).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });

const { scenarios } = await readJson('scenarios.json');

test('the data folder has at least one Scenario', () => {
  assert.ok(scenarios.length > 0);
});

for (const { id } of scenarios) {
  test(`Scenario "${id}" is valid`, async () => {
    const files = {};
    for (const file of SCENARIO_FILES) files[file] = await readScenarioFile(`${id}`, file);
    assert.deepEqual(validateScenario(scenarioFromFiles(files)).map((e) => e.message), []);
  });
}

test('the seed Scenario covers every Node kind', async () => {
  const { nodes } = await readJson(`scenarios/${scenarios[0].id}/nodes.json`);
  // Programme groups are in NMH v1 (#27), not in this seed; its own test is below.
  // Variants, Courses and Course parts (#38) are entered by the human in the running app.
  const kinds = NODE_KINDS.filter((kind) => !['programme_group', 'variant', 'course', 'course_part'].includes(kind));
  assert.deepEqual([...new Set(nodes.map((n) => n.kind))].sort(), [...kinds].sort());
});

test('the seed Scenario has an example of every Relationship type, a note and a Membership function', async () => {
  const { relationships } = await readJson(`scenarios/${scenarios[0].id}/relationships.json`);
  // Part of and Placed in (#38) join Courses and Course parts, which the seed does not have.
  const types = RELATIONSHIP_TYPES.filter((type) => !['part_of', 'placed_in'].includes(type));
  assert.deepEqual([...new Set(relationships.map((r) => r.type))].sort(), [...types].sort());
  assert.ok(relationships.some((r) => r.note));
  assert.ok(relationships.some((r) => r.type === 'membership' && r.function));
});

test('the seed Scenario has two Signals: "as it is" vs "as intended", an Off-structure Hop and a "lost" outcome', async () => {
  const id = scenarios[0].id;
  const files = {};
  for (const file of SCENARIO_FILES) files[file] = await readScenarioFile(`${id}`, file);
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
  for (const file of SCENARIO_FILES) files[file] = await readScenarioFile(`${scenarios[0].id}`, file);
  const scenario = scenarioFromFiles(files);
  const groups = scenario.nodes.filter(isLeadershipGroup);
  assert.ok(groups.length > 0);
  const members = membersOf(scenario, groups[0].id);
  assert.equal(members.filter((m) => m.leader).length, 1);
  assert.ok(members.filter((m) => !m.leader).length >= 2);
});

test('NMH v1 has its Programme groups, their Programmes and Responsible for to the groups', async () => {
  const files = {};
  for (const file of SCENARIO_FILES) files[file] = await readScenarioFile(`nmh-v1`, file);
  const { nodes, relationships } = scenarioFromFiles(files);
  const byName = (name) => nodes.find((n) => n.kind === 'programme_group' && n.name === name);
  const programmesOf = (g) => nodes.filter((n) => n.kind === 'programme' && n.group === g.id).map((n) => n.programmeType).sort();
  const expected = { 'Kirkemusikk': ['BA', 'MA', 'VU'], 'Utøvende klassisk - BA': ['BA', 'BA'], 'Utøvende klassisk - MA': ['MA', 'MA', 'MA', 'MA', 'MA', 'Other'], 'Utøvende IJ/folkemusikk': ['BA', 'BA', 'BA', 'MA', 'MA', 'MA', 'MA'], 'Musikkterapi': ['MA', 'VU'] };
  for (const [name, types] of Object.entries(expected)) {
    assert.ok(byName(name), name);
    assert.deepEqual(programmesOf(byName(name)), types, name);
  }
  const responsibleFor = (id) => relationships.filter((r) => r.type === 'responsible_for' && r.to === id).map((r) => nodes.find((n) => n.id === r.from).name).sort();
  const kirke = byName('Kirkemusikk');
  assert.deepEqual(responsibleFor(kirke.id), ['Kirkemusikk', 'PU kirkemusikk']);
  for (const p of nodes.filter((n) => n.group === kirke.id)) assert.deepEqual(responsibleFor(p.id), []);
  assert.ok(responsibleFor(byName('Utøvende klassisk - MA').id).includes('PU utøvende klassisk'));
  assert.ok(responsibleFor(byName('Utøvende IJ/folkemusikk').id).includes('PU IJ/folkemusikk/FRI-'));
  assert.deepEqual(responsibleFor(byName('Musikkterapi').id), ['Musikkterapi', 'PU Musikkterapi']);
  assert.deepEqual(responsibleFor(byName('Pedagogiske videreutdanninger').id), ['PU pedagogiske programmer', 'Pedagogiske studier']);
});

test('NMH v1 carries programmeTypes and unitTypes, and the Blåsere og slagverk Unit is a Fagseksjon', async () => {
  const files = {};
  for (const file of SCENARIO_FILES) files[file] = await readScenarioFile(`nmh-v1`, file);
  const nodesFile = files.nodes;
  assert.deepEqual(nodesFile.programmeTypes, ['BA', 'MA', 'VU', 'Other', 'TUP']);
  assert.deepEqual(nodesFile.unitTypes, ['Seksjon', 'Fagseksjon']);
  assert.equal(nodesFile.nodes.find((n) => n.kind === 'unit' && n.name === 'Blåsere og slagverk').unitType, 'Fagseksjon');
});
