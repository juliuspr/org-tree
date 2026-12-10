// Unit types are an editable per-Scenario list, handled like Role and Programme types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_UNIT_TYPES,
  addUnitType,
  filesFromScenario,
  nodeLabel,
  scenarioFromFiles,
  validateScenario,
} from '../app/model/index.js';

const scenario = (extra = {}) => ({
  unitTypes: ['Seksjon', 'Fagseksjon'],
  nodes: [{ id: 'u', kind: 'unit', name: 'Fagseksjon 1510', unitType: 'Fagseksjon' }],
  relationships: [],
  signals: [],
  ...extra,
});

test('addUnitType extends the list once, ignoring blanks and repeats', () => {
  assert.deepEqual(addUnitType(scenario(), ' Avdeling ').unitTypes, ['Seksjon', 'Fagseksjon', 'Avdeling']);
  assert.deepEqual(addUnitType(scenario(), 'Seksjon').unitTypes, ['Seksjon', 'Fagseksjon']);
  assert.deepEqual(addUnitType(scenario(), ' ').unitTypes, ['Seksjon', 'Fagseksjon']);
});

test('a Unit with a type outside the list is invalid; without a type it is fine', () => {
  const bad = scenario({ nodes: [{ id: 'u', kind: 'unit', name: 'U', unitType: 'Avdeling' }] });
  assert.deepEqual(validateScenario(bad).map((e) => e.code), ['unknown-unit-type']);
  assert.deepEqual(validateScenario(addUnitType(bad, 'Avdeling')), []);
  assert.deepEqual(validateScenario(scenario({ nodes: [{ id: 'u', kind: 'unit', name: 'U' }] })), []);
});

test('files without unitTypes read with the defaults, and the list is written back', () => {
  assert.deepEqual(DEFAULT_UNIT_TYPES, ['Seksjon', 'Fagseksjon']);
  const read = scenarioFromFiles({ nodes: { nodes: [] }, relationships: { relationships: [] } });
  assert.deepEqual(read.unitTypes, DEFAULT_UNIT_TYPES);
  assert.deepEqual(filesFromScenario(scenario({ unitTypes: ['X'] })).nodes.unitTypes, ['X']);
});

test('nodeLabel shows the Unit type, and the name alone without one', () => {
  assert.equal(nodeLabel(scenario(), scenario().nodes[0]), 'Fagseksjon 1510 (Fagseksjon)');
  assert.equal(nodeLabel(scenario(), { kind: 'unit', name: 'U' }), 'U');
});
