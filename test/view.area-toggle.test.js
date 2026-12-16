// The "Areas" toggle beside the Relationships legend, drawn into a fake DOM
// (test/helpers/fake-dom.js): it shows and hides every Area on the canvas, is
// on by default and is kept for the rest of the visit, like the legend.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { areaToggle } from '../app/views/area-toggle.js';

let dom;
let stored; // what the toggle saved in the tab's sessionStorage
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
const box = (toggle) => dom.find(toggle, (el) => el.tag === 'input')[0];
const flip = (input, checked) => {
  input.checked = checked;
  input.dispatchEvent({ type: 'change' });
};

test('the toggle is labelled "Areas" and is on at first: Areas are shown', () => {
  const svg = canvas();
  const toggle = areaToggle(svg);
  assert.equal(dom.textOf(toggle).trim(), 'Areas');
  assert.ok('checked' in box(toggle).attrs, 'drawn checked');
  assert.ok(!svg.classes.has('hide-areas'));
});

test('turning it off hides the Areas on the canvas, and turning it on shows them again', () => {
  const svg = canvas();
  const input = box(areaToggle(svg));
  flip(input, false);
  assert.ok(svg.classes.has('hide-areas'));
  flip(input, true);
  assert.ok(!svg.classes.has('hide-areas'));
});

test('the choice is kept with the view: drawn again, and after a reload of the tab', async () => {
  const toggle = areaToggle(canvas());
  flip(box(toggle), false);

  const svg = canvas();
  const again = areaToggle(svg);
  assert.ok(svg.classes.has('hide-areas'), 'drawn again (another Scenario)');
  assert.ok(!('checked' in box(again).attrs), 'drawn unchecked');

  const saved = new Map(stored);
  flip(box(again), true); // leave this copy of the module as it was

  // A reload: a fresh copy of the module, with only the tab's sessionStorage to go on.
  stored = saved;
  const fresh = await import('../app/views/area-toggle.js?reload');
  const reloaded = canvas();
  fresh.areaToggle(reloaded);
  assert.ok(reloaded.classes.has('hide-areas'));
});

test('a new tab starts with Areas shown, and so does unreadable saved state', async () => {
  stored.set('org-tree.areaToggle', '{not json');
  const fresh = await import('../app/views/area-toggle.js?unreadable');
  const svg = canvas();
  fresh.areaToggle(svg);
  assert.ok(!svg.classes.has('hide-areas'));
});
