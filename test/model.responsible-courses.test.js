// Responsible for a Course or Course part (#41): valid from a Role or Body,
// refused from anything else, and a Hop only follows the Relationship itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops, validateScenario } from '../app/model/index.js';

const nodes = [
  { id: 'n-emne', kind: 'role', name: 'Emneansvarlig UTHO11' },
  { id: 'n-del', kind: 'role', name: 'Delemneansvarlig Orkester' },
  { id: 'n-body', kind: 'body', name: 'Utvalg', bodyType: 'Utvalg' },
  { id: 'n-unit', kind: 'unit', name: 'Institutt' },
  { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
  { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument II', code: 'UTHO14' },
  { id: 'n-orkester', kind: 'course_part', name: 'Orkester' },
];
const partOf = [
  { id: 'r-p1', type: 'part_of', from: 'n-orkester', to: 'n-utho11' },
  { id: 'r-p2', type: 'part_of', from: 'n-orkester', to: 'n-utho14' },
];
const resp = (id, from, to) => ({ id, type: 'responsible_for', from, to });
const scenario = (relationships) => ({ nodes, relationships: [...partOf, ...relationships], signals: [], bodyTypes: ['Utvalg'] });

test('Responsible for a Course or Course part is valid from a Role or Body', () => {
  const s = scenario([
    resp('r-1', 'n-emne', 'n-utho11'),
    resp('r-2', 'n-del', 'n-orkester'),
    resp('r-3', 'n-body', 'n-utho14'),
  ]);
  assert.deepEqual(validateScenario(s), []);
});

test('Responsible for a Course from any other kind is refused', () => {
  const codes = validateScenario(scenario([resp('r-1', 'n-unit', 'n-utho11'), resp('r-2', 'n-utho14', 'n-orkester')])).map((p) => p.code);
  assert.deepEqual(codes, ['invalid-responsibility', 'invalid-responsibility']);
});

const classify = (s, pairs) => classifyHops(s, { hops: pairs.map(([from, to]) => ({ from, to, channel: 'email' })) });

test('a Hop between a Role and the Course or Course part it is Responsible for is on-structure', () => {
  const s = scenario([resp('r-1', 'n-emne', 'n-utho11'), resp('r-2', 'n-del', 'n-orkester')]);
  const [a, b] = classify(s, [['n-emne', 'n-utho11'], ['n-orkester', 'n-del']]);
  assert.equal(a.offStructure, false);
  assert.equal(b.offStructure, false);
});

test('a Hop between two Roles that meet only through a shared Course part is Off-structure', () => {
  const s = scenario([resp('r-1', 'n-emne', 'n-utho11'), resp('r-2', 'n-del', 'n-orkester')]);
  const [hop] = classify(s, [['n-del', 'n-emne']]);
  assert.equal(hop.offStructure, true);
});
