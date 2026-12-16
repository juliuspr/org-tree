// areas.json is a Scenario file like nodes, relationships and signals: read,
// written, checked for shape, and a missing file means no Areas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIO_FILES, checkScenarioFiles, duplicateScenario, emptyScenario, filesFromScenario, scenarioFromFiles } from '../app/model/index.js';

const areas = [{ id: 'a-fagkontakter', label: 'Fagkontakter', description: 'Ikke forpliktende', members: ['n-1', 'n-2'], colour: 'green' }];

test('areas is one of the Scenario files', () => {
  assert.ok(SCENARIO_FILES.includes('areas'));
});

test('a Scenario reads its Areas from areas.json and writes them back', () => {
  const scenario = scenarioFromFiles({ nodes: { nodes: [] }, areas: { areas } });
  assert.deepEqual(scenario.areas, areas);
  assert.deepEqual(filesFromScenario(scenario).areas, { areas });
});

test('a Scenario without areas.json has no Areas', () => {
  assert.deepEqual(scenarioFromFiles({ nodes: { nodes: [] } }).areas, []);
  assert.deepEqual(emptyScenario().areas, []);
});

test('a duplicated Scenario carries its Areas', () => {
  const scenario = scenarioFromFiles({ nodes: { nodes: [] }, areas: { areas } });
  assert.deepEqual(duplicateScenario(scenario).areas, areas);
});

test('an areas file whose areas are not a list of objects has the wrong shape', () => {
  for (const content of [{ areas: 'Fagkontakter' }, { areas: ['a-1'] }, []]) {
    const { problems, fileProblems } = checkScenarioFiles({ nodes: { content: { nodes: [] } }, areas: { content } });
    assert.equal(fileProblems, true);
    assert.deepEqual(problems.map((p) => p.code), ['invalid-file']);
    assert.equal(problems[0].params.file, 'areas');
  }
});
