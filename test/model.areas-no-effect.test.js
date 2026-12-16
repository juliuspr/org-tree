// Areas are non-binding: being in the same Area does not connect two Nodes,
// so a Hop between them is still Off-structure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops } from '../app/model/index.js';

const pathway = { id: 'p-1', name: 'as it is', outcome: 'lost', hops: [{ from: 'n-a', to: 'n-b', channel: 'email' }] };
const scenario = (areas) => ({
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Fagkontakt A' },
    { id: 'n-b', kind: 'role', name: 'Fagkontakt B' },
  ],
  relationships: [],
  signals: [{ id: 's-1', name: 'Spørsmål', pathways: [pathway] }],
  areas,
});

test('a Hop between two members of the same Area is still Off-structure', () => {
  const inArea = classifyHops(scenario([{ id: 'a-1', label: 'Fagkontakter', members: ['n-a', 'n-b'] }]), pathway);
  assert.deepEqual(inArea, classifyHops(scenario([]), pathway));
  assert.equal(inArea[0].offStructure, true);
});
