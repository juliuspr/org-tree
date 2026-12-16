// Areas under focus, drawn by renderScenario into a fake DOM: with a Node
// selected or a Pathway shown, Areas dim like uninvolved Nodes, except an
// Area containing the selected Node, which stays at full tint. The styles dim
// an Area that is `dimmed` (see app/styles.css); these tests check which are.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import './helpers/layout.js'; // lets render/layout.js load under Node

const { renderScenario } = await import('../app/render/renderer.js');

let dom;
before(() => {
  dom = installFakeDom();
  globalThis.CSS ??= { escape: (text) => text };
});
after(() => dom.restore());

const programme = (id) => ({ id, kind: 'programme', name: id, programmeType: 'BA' });
const scenario = {
  nodes: ['p-1', 'p-2', 'p-3'].map(programme),
  relationships: [],
  signals: [
    {
      id: 's-1',
      name: 'A question',
      pathways: [{ id: 'pw-1', name: 'as it is', outcome: 'unknown', hops: [{ from: 'p-1', to: 'p-2', channel: 'email' }] }],
    },
  ],
  areas: [
    { id: 'a-1', label: 'One and two', members: ['p-1', 'p-2'] },
    { id: 'a-2', label: 'Three', members: ['p-3'] },
  ],
};

/** Draw `scenario` with `view`; returns { areaId: is it dimmed? }. */
const dimmedAreas = (view) => {
  const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  renderScenario(layer, scenario, view);
  const areas = dom.find(layer, (el) => el.dataset.area && el.classList.contains('area'));
  return Object.fromEntries(areas.map((area) => [area.dataset.area, area.classList.contains('dimmed')]));
};

test('with nothing selected and no Pathway shown, no Area is dimmed', () => {
  assert.deepEqual(dimmedAreas({}), { 'a-1': false, 'a-2': false });
});

test('with a Node selected, the Areas it is not in are dimmed and the Area it is in stays at full tint', () => {
  assert.deepEqual(dimmedAreas({ selected: 'p-3' }), { 'a-1': true, 'a-2': false });
  assert.deepEqual(dimmedAreas({ selected: 'p-2' }), { 'a-1': false, 'a-2': true });
});

test('with a Pathway shown, every Area is dimmed, except one containing the selected Node', () => {
  const pathways = [{ id: 'pw-1' }];
  assert.deepEqual(dimmedAreas({ pathways }), { 'a-1': true, 'a-2': true });
  assert.deepEqual(dimmedAreas({ pathways, selected: 'p-1' }), { 'a-1': false, 'a-2': true });
});
