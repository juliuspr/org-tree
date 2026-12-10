// Hops and Courses (#40): a Hop along a Part of follows the structure, and a
// Course or Course part can be where a Pathway starts or ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops, endPoint, entryPoint, validateScenario } from '../app/model/index.js';

const scenario = (hops) => ({
  nodes: [
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
    { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO14' },
    { id: 'n-orkester', kind: 'course_part', name: 'Orkester' },
  ],
  relationships: [{ id: 'r-1', type: 'part_of', from: 'n-orkester', to: 'n-utho11' }],
  signals: [{ id: 's-1', name: 'Change to the Orkester delemne', pathways: [{ id: 'p-1', name: 'as it is', outcome: 'unknown', hops }] }],
});

test('a Hop between a Course part and a Course it is Part of is on-structure, either way', () => {
  const hops = [
    { from: 'n-orkester', to: 'n-utho11', channel: 'email' },
    { from: 'n-utho11', to: 'n-orkester', channel: 'meeting' },
  ];
  const classified = classifyHops(scenario(hops), { hops });
  assert.deepEqual(classified.map((h) => [h.offStructure, h.relationships]), [
    [false, ['r-1']],
    [false, ['r-1']],
  ]);
});

test('a Hop between a Course part and a Course it is not Part of is Off-structure', () => {
  const hops = [{ from: 'n-orkester', to: 'n-utho14', channel: 'email' }];
  assert.equal(classifyHops(scenario(hops), { hops })[0].offStructure, true);
});

test('a Course part can be the Entry point and a Course the End point', () => {
  const hops = [
    { from: 'n-orkester', to: 'n-utho11', channel: 'email' },
    { from: 'n-utho11', to: 'n-utho14', channel: 'meeting' },
  ];
  const s = scenario(hops);
  assert.deepEqual(validateScenario(s), []);
  const [pathway] = s.signals[0].pathways;
  assert.equal(entryPoint(pathway), 'n-orkester');
  assert.equal(endPoint(pathway), 'n-utho14');
});
