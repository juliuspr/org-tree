// The question asked before deleting a Node names what goes with it,
// including the Areas it would leave without members.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteQuestion, removalNames } from '../app/views/delete-question.js';

const scenario = () => ({
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Fagkontakt A' },
    { id: 'n-b', kind: 'role', name: 'Fagkontakt B' },
  ],
  relationships: [],
  signals: [],
  areas: [
    { id: 'a-fag', label: 'Fagkontakter', members: ['n-a', 'n-b'] },
    { id: 'a-fou', label: 'Sted for FoU arbeid', members: ['n-a'] },
    { id: 'a-mote', label: 'Møteplasser om studier', members: ['n-a'] },
  ],
});

test('deleting the last member of Areas names those Areas', () => {
  const question = deleteQuestion(scenario(), 'n-a');
  assert.match(question, /Delete/);
  assert.match(question, /Sted for FoU arbeid/);
  assert.match(question, /Møteplasser om studier/);
  assert.doesNotMatch(question, /Fagkontakter/);
});

test('deleting a Node that leaves no Area empty mentions no Area', () => {
  assert.doesNotMatch(deleteQuestion(scenario(), 'n-b'), /Area/);
});

test('removalNames names what goes with a Node: Relationships as they are, Variant names, Pathway lines, Area labels', () => {
  const before = {
    ...scenario(),
    nodes: [...scenario().nodes, { id: 'n-p', kind: 'programme', name: 'Jazz' }, { id: 'n-v', kind: 'variant', name: 'Jazz vokal', programme: 'n-p' }],
    relationships: [{ id: 'r-1', type: 'reports_to', from: 'n-a', to: 'n-p' }],
    signals: [{ id: 's-1', name: 'Opptak', pathways: [{ id: 'p-1', name: 'Søknad', hops: [{ from: 'n-a', to: 'n-p', channel: 'email' }] }] }],
    areas: [{ id: 'a-jazz', label: 'Jazz', members: ['n-p'] }],
  };
  const names = removalNames(before, 'n-p');
  assert.deepEqual(names.relationships.map((r) => r.id), ['r-1']);
  assert.deepEqual(names.variants, ['Jazz vokal']);
  assert.deepEqual(names.pathways, ['Opptak: Søknad']);
  assert.deepEqual(names.areas, ['Jazz']);
});
