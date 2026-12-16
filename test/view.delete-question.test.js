// The question asked before deleting a Node names what goes with it,
// including the Areas it would leave without members.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteQuestion } from '../app/views/delete-question.js';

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
