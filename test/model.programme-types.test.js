// Programme types are an editable per-Scenario list (ADR 0003), handled like Body and Role types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PROGRAMME_TYPES,
  addNode,
  addProgrammeType,
  duplicateScenario,
  emptyScenario,
  filesFromScenario,
  scenarioFromFiles,
  validateScenario,
} from '../app/model/index.js';

const scenario = (extra = {}) => ({
  programmeTypes: ['BA', 'MA'],
  nodes: [{ id: 'p', kind: 'programme', name: 'Kirkemusikk', programmeType: 'BA' }],
  relationships: [],
  signals: [],
  ...extra,
});

test('addProgrammeType extends the list once, ignoring blanks and repeats', () => {
  assert.deepEqual(addProgrammeType(scenario(), ' PhD ').programmeTypes, ['BA', 'MA', 'PhD']);
  assert.deepEqual(addProgrammeType(scenario(), 'MA').programmeTypes, ['BA', 'MA']);
  assert.deepEqual(addProgrammeType(scenario(), '  ').programmeTypes, ['BA', 'MA']);
  assert.deepEqual(scenario().programmeTypes, ['BA', 'MA'], 'the original is untouched');
});

test('a new Programme gets the first type of the Scenario list, not a fixed one', () => {
  const { node } = addNode(scenario({ programmeTypes: ['PhD', 'BA'] }), { kind: 'programme', name: 'Ny' });
  assert.equal(node.programmeType, 'PhD');
});

test('a Programme with a type outside the Scenario list is a validation error', () => {
  const bad = scenario({ nodes: [{ id: 'p', kind: 'programme', name: 'P', programmeType: 'PhD' }] });
  const [error, ...rest] = validateScenario(bad);
  assert.equal(error.code, 'unknown-programme-type');
  assert.deepEqual(error.params, { id: 'p', programmeType: 'PhD' });
  assert.match(error.message, /"PhD"/);
  assert.deepEqual(rest, []);
  assert.deepEqual(validateScenario(addProgrammeType(bad, 'PhD')), [], 'adding the type makes it valid');
});

test('a Programme without a Programme type is a validation error', () => {
  const bad = scenario({ nodes: [{ id: 'p', kind: 'programme', name: 'P' }] });
  assert.deepEqual(validateScenario(bad).map((e) => e.code), ['unknown-programme-type']);
});

test('a Scenario without the list validates against the defaults', () => {
  const { programmeTypes, ...without } = scenario();
  assert.deepEqual(validateScenario(without), []);
  assert.deepEqual(addProgrammeType(without, 'PhD').programmeTypes, [...DEFAULT_PROGRAMME_TYPES, 'PhD']);
});

test('the defaults are BA, MA, VU and Other', () => {
  assert.deepEqual([...DEFAULT_PROGRAMME_TYPES], ['BA', 'MA', 'VU', 'Other']);
});

test('a nodes file without programmeTypes reads with the defaults; one with the list keeps it', () => {
  assert.deepEqual(scenarioFromFiles({ nodes: { nodes: [] } }).programmeTypes, ['BA', 'MA', 'VU', 'Other']);
  assert.deepEqual(scenarioFromFiles({}).programmeTypes, ['BA', 'MA', 'VU', 'Other']);
  assert.deepEqual(scenarioFromFiles({ nodes: { programmeTypes: ['PhD'], nodes: [] } }).programmeTypes, ['PhD']);
});

test('programmeTypes is written to the nodes file and read back', () => {
  const files = filesFromScenario(scenario());
  assert.deepEqual(files.nodes.programmeTypes, ['BA', 'MA']);
  assert.deepEqual(scenarioFromFiles(files).programmeTypes, ['BA', 'MA']);
});

test('a new Scenario carries the defaults, and a duplicate carries its own copy of the list', () => {
  assert.deepEqual(emptyScenario().programmeTypes, ['BA', 'MA', 'VU', 'Other']);
  const copy = duplicateScenario(scenario());
  copy.programmeTypes.push('PhD');
  assert.deepEqual(scenario().programmeTypes, ['BA', 'MA']);
});
