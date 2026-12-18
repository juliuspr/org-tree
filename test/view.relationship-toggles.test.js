// The Relationships legend over the canvas and the Relationship section of a
// Node's panel, drawn into a fake DOM (test/helpers/fake-dom.js). Appoints is
// left out of the UI for now; Line can be switched off like the other types.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { relationshipToggles } from '../app/views/relationship-toggles.js';
import { relationshipSection } from '../app/views/relationship-editor.js';

let dom;
let stored; // what the legend saved in the tab's sessionStorage
beforeEach(() => {
  dom = installFakeDom();
  stored = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
  };
});
afterEach(() => {
  dom.restore();
  delete globalThis.sessionStorage;
});

/** A stand-in canvas that only records its classes. */
const canvas = () => {
  const classes = new Set();
  return { classes, classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) } };
};
const rows = (legend) => dom.find(legend, (el) => el.tag === 'li');
const row = (legend, text) => rows(legend).find((li) => dom.textOf(li) === text);
const box = (li) => dom.find(li, (el) => el.tag === 'input')[0];
const flip = (input, checked) => {
  input.checked = checked;
  input.dispatchEvent({ type: 'change' });
};

const board = {
  nodes: [
    { id: 'b', kind: 'body', name: 'Board' },
    { id: 'c', kind: 'body', name: 'Council' },
  ],
  relationships: [
    { id: 'r-1', type: 'appoints', from: 'b', to: 'c' },
    { id: 'r-2', type: 'advises', from: 'b', to: 'c' },
  ],
  signals: [],
};

test('a new tab starts with only Line and Membership shown', async () => {
  const fresh = await import('../app/views/relationship-toggles.js?new-tab');
  const svg = canvas();
  const legend = fresh.relationshipToggles(svg);
  const checked = rows(legend).filter((li) => 'checked' in box(li).attrs).map((li) => dom.textOf(li));
  assert.deepEqual(checked, ['Line', 'Membership']);
  assert.ok(!svg.classes.has('hide-line') && !svg.classes.has('hide-membership'));
  assert.ok(svg.classes.has('hide-advises'));
});

test('the legend leaves out Appoints', () => {
  const legend = relationshipToggles(canvas());
  assert.ok(row(legend, 'Advises'));
  assert.equal(row(legend, 'Appoints'), undefined);
});

test('Line has a switch in the legend, and turning it off hides the Lines on the canvas', () => {
  const svg = canvas();
  const legend = relationshipToggles(svg);
  const line = box(row(legend, 'Line'));
  assert.ok(line, 'Line has a checkbox');
  assert.ok(!svg.classes.has('hide-line'));
  flip(line, false);
  assert.ok(svg.classes.has('hide-line'));
  flip(line, true);
  assert.ok(!svg.classes.has('hide-line'));
});

test('a Node panel offers no Appoints to add, and does not list the Node’s Appoints', () => {
  const scenario = board;
  const section = relationshipSection({ session: { scenario, commit() {} }, svg: canvas(), nodeId: 'b' });
  section.update(scenario);
  const text = dom.textOf(section.element);
  assert.doesNotMatch(text, /Appoint/);
  assert.match(text, /Advises/);
  section.destroy();
});

test('Show none turns every type off, and Show all turns them back on', () => {
  const svg = canvas();
  const legend = relationshipToggles(svg);
  const boxes = rows(legend).map(box);
  dom.find(legend, (el) => el.tag === 'button' && dom.textOf(el) === 'Show none')[0].dispatchEvent({ type: 'click' });
  assert.ok(boxes.every((b) => !b.checked));
  assert.ok(svg.classes.has('hide-line') && svg.classes.has('hide-advises'));
  dom.find(legend, (el) => el.tag === 'button' && dom.textOf(el) === 'Show all')[0].dispatchEvent({ type: 'click' });
  assert.ok(boxes.every((b) => b.checked));
  assert.ok(![...svg.classes].some((c) => c.startsWith('hide-')));
});

test('the box collapses under its heading, and stays collapsed when drawn again', () => {
  const legend = relationshipToggles(canvas());
  dom.find(legend, (el) => el.tag === 'button' && dom.textOf(el) === 'Show all')[0].dispatchEvent({ type: 'click' });
  assert.equal(legend.tag, 'details');
  assert.ok('open' in legend.attrs, 'open at first');
  assert.equal(dom.textOf(dom.find(legend, (el) => el.tag === 'summary')[0]), 'Relationships shown');
  legend.open = false;
  legend.dispatchEvent({ type: 'toggle' });
  assert.ok(!('open' in relationshipToggles(canvas()).attrs));
  legend.open = true;
  legend.dispatchEvent({ type: 'toggle' });
  assert.ok('open' in relationshipToggles(canvas()).attrs);
});

test('what is hidden and whether the box is collapsed survive a reload of the tab', async () => {
  const legend = relationshipToggles(canvas());
  flip(box(row(legend, 'Line')), false);
  legend.open = false;
  legend.dispatchEvent({ type: 'toggle' });
  const saved = new Map(stored);
  flip(box(row(legend, 'Line')), true); // leave this copy of the module as it was
  legend.open = true;
  legend.dispatchEvent({ type: 'toggle' });

  // A reload: a fresh copy of the module, with only the tab's sessionStorage to go on.
  stored = saved;
  const fresh = await import('../app/views/relationship-toggles.js?reload');
  const svg = canvas();
  const again = fresh.relationshipToggles(svg);
  assert.ok(svg.classes.has('hide-line'));
  assert.ok(!('checked' in box(row(again, 'Line')).attrs), 'Line is drawn unchecked');
  assert.ok(!('open' in again.attrs));
});

test('the heading counts what is shown when some types are hidden', () => {
  const legend = relationshipToggles(canvas());
  dom.find(legend, (el) => el.tag === 'button' && dom.textOf(el) === 'Show all')[0].dispatchEvent({ type: 'click' });
  const heading = () => dom.textOf(dom.find(legend, (el) => el.tag === 'summary')[0]);
  const total = rows(legend).length;
  assert.equal(heading(), 'Relationships shown');
  flip(box(row(legend, 'Line')), false);
  assert.equal(heading(), `Relationships shown (${total - 1} of ${total})`);
  flip(box(row(legend, 'Line')), true);
  assert.equal(heading(), 'Relationships shown');
});
