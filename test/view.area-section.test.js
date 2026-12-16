// The Areas section of a Node's panel (#59), drawn into a fake DOM
// (test/helpers/fake-dom.js): the Areas the Node is in, each opening that Area.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { areaSection } from '../app/views/area-section.js';

const scenario = (areas) => ({
  nodes: [
    { id: 'a', kind: 'role', name: 'A' },
    { id: 'b', kind: 'role', name: 'B' },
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

const buttons = (root) => dom.find(root, (el) => el.tag === 'button');

test('the section lists the Areas the Node is in, and each opens its Area', () => {
  const opened = [];
  const section = areaSection({
    scenario: scenario([
      { id: 'x', label: 'Fagkontakter', members: ['a', 'b'] },
      { id: 'y', label: 'Not this one', members: ['b'] },
      { id: 'z', label: 'Sted for FoU arbeid', members: ['a'] },
    ]),
    nodeId: 'a',
    open: (id) => opened.push(id),
  });
  assert.match(dom.textOf(dom.find(section.element, (el) => el.tag === 'h3')[0]), /Areas/);
  assert.deepEqual(buttons(section.element).map((b) => dom.textOf(b)), ['Fagkontakter', 'Sted for FoU arbeid']);
  buttons(section.element)[1].dispatchEvent({ type: 'click' });
  assert.deepEqual(opened, ['z']);
});

test('a Node in no Area says so, and update follows the Scenario', () => {
  const section = areaSection({ scenario: scenario([]), nodeId: 'a', open: () => {} });
  assert.match(dom.textOf(section.element), /In no Area/);
  section.update(scenario([{ id: 'x', label: 'Fagkontakter', members: ['a'] }]));
  assert.deepEqual(buttons(section.element).map((b) => dom.textOf(b)), ['Fagkontakter']);
});
