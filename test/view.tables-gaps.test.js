// The gaps note above the tables (#30), drawn into a fake DOM
// (test/helpers/fake-dom.js): one line that opens the whole note. Whether it
// is open is remembered for the page's life.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { gapsNote } from '../app/views/tables/gaps-note.js';

const scenario = {
  bodyTypes: [],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [{ id: 'r', type: 'responsible_for', from: 'sl', to: 'p' }],
  signals: [],
};

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

test('the note starts closed, its summary the title alone, and stays opened or closed on the next draw', () => {
  const note = gapsNote(scenario);
  assert.equal(note.tag, 'details');
  assert.ok(!('open' in note.attrs));
  assert.equal(dom.textOf(note.children[0]), 'Gaps in the data');
  assert.match(dom.textOf(note), /1 of 1 Programmes have no students/);
  note.listeners.toggle({ target: { open: true } });
  assert.ok('open' in gapsNote(scenario).attrs);
  gapsNote(scenario).listeners.toggle({ target: { open: false } });
  assert.ok(!('open' in gapsNote(scenario).attrs));
});

test('with no gaps the note is a plain sentence', () => {
  const full = { ...scenario, nodes: [{ ...scenario.nodes[0], fte: 0.5 }, { ...scenario.nodes[1], students: 3 }] };
  const note = gapsNote(full);
  assert.equal(note.tag, 'p');
  assert.match(dom.textOf(note), /No gaps/);
});
