// The Area panel (#59), drawn into a fake DOM (test/helpers/fake-dom.js).
// Only through what the panel shows and the actions it calls.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { createAreaPanel } from '../app/views/area-panel.js';

const scenario = (areas) => ({
  nodes: [
    { id: 'a', kind: 'role', name: 'Fagkontakt jazz' },
    { id: 'b', kind: 'body', name: 'Programutvalg' },
    { id: 'c', kind: 'stakeholder', name: 'Students' },
  ],
  relationships: [],
  signals: [],
  areas,
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

/** The panel for the Area `id`, with every action it calls logged. */
const open = (id, current) => {
  const log = { change: [], removeMember: [], pickMember: 0, remove: 0, close: 0 };
  const actions = {
    change: (changes) => log.change.push(changes),
    removeMember: (nodeId) => log.removeMember.push(nodeId),
    pickMember: () => log.pickMember++,
    remove: () => log.remove++,
    close: () => log.close++,
  };
  const panel = createAreaPanel(id, current, actions);
  return { panel, log, root: panel.element };
};
const named = (root, name) => dom.find(root, (el) => el.attrs.name === name)[0];
const button = (root, text) => dom.find(root, (el) => el.tag === 'button' && dom.textOf(el) === text)[0];
const change = (input, value) => {
  input.value = value;
  input.dispatchEvent({ type: 'change' });
};
const members = (root) => dom.find(root, (el) => el.tag === 'li' && el.classList.contains('area-member'));

test('the panel shows the Area\'s label and description, and saves them when they change', () => {
  const { root, log } = open('x', scenario([{ id: 'x', label: 'Fagkontakter', description: 'Non-binding.', members: ['a', 'b'] }]));
  assert.match(dom.textOf(dom.find(root, (el) => el.tag === 'h2')[0]), /Area/);
  assert.equal(named(root, 'label').value, 'Fagkontakter');
  assert.equal(named(root, 'description').value, 'Non-binding.');
  change(named(root, 'label'), 'Fagkontakter 2');
  change(named(root, 'description'), 'Why');
  assert.deepEqual(log.change, [{ label: 'Fagkontakter 2' }, { description: 'Why' }]);
  assert.doesNotMatch(dom.textOf(root), /\[object|undefined|null/);
});

test('the colour is chosen from the palette and shows the drawn colour when none is set', () => {
  const { root, log } = open('y', scenario([{ id: 'x', label: 'X', members: ['a'] }, { id: 'y', label: 'Y', members: ['b'] }]));
  const colour = named(root, 'colour');
  assert.deepEqual(colour.children.map((o) => o.attrs.value), ['blue', 'green', 'amber', 'rose', 'violet', 'teal']);
  assert.deepEqual(colour.children.map((o) => dom.textOf(o)), ['Blue', 'Green', 'Amber', 'Rose', 'Violet', 'Teal']);
  assert.equal(colour.value, 'green'); // second in the list
  change(colour, 'rose');
  assert.deepEqual(log.change, [{ colour: 'rose' }]);
});

test('the members are listed by name, each with a button that removes it', () => {
  const { root, log } = open('x', scenario([{ id: 'x', label: 'X', members: ['b', 'a'] }]));
  assert.deepEqual(members(root).map((li) => dom.textOf(dom.find(li, (el) => el.tag === 'span')[0])), ['Programutvalg', 'Fagkontakt jazz']);
  const remove = dom.find(members(root)[1], (el) => el.tag === 'button')[0];
  assert.equal(remove.attrs['aria-label'], 'Remove Fagkontakt jazz from the Area');
  remove.dispatchEvent({ type: 'click' });
  assert.deepEqual(log.removeMember, ['a']);
});

test('"Add Node…" starts picking a member, and "Delete Area" deletes the Area', () => {
  const { root, log } = open('x', scenario([{ id: 'x', label: 'X', members: ['a'] }]));
  button(root, 'Add Node…').dispatchEvent({ type: 'click' });
  button(root, 'Delete Area').dispatchEvent({ type: 'click' });
  assert.equal(log.pickMember, 1);
  assert.equal(log.remove, 1);
});

test('update shows the Area as it is now', () => {
  const { root, panel } = open('x', scenario([{ id: 'x', label: 'X', members: ['a'] }]));
  panel.update(scenario([{ id: 'x', label: 'Renamed', members: ['a', 'c'], colour: 'teal' }]));
  assert.equal(named(root, 'label').value, 'Renamed');
  assert.equal(named(root, 'colour').value, 'teal');
  assert.equal(members(root).length, 2);
});
