// Delete Programme in the Tables view names the Programme's Variants and counts what goes
// with them, the same as the canvas does (the end-of-epic review of #38).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { El, installFakeDom } from './helpers/fake-dom.js';
import { h } from '../app/dom.js';
import { showTables } from '../app/views/tables/tables-view.js';

const scenario = () => ({
  bodyTypes: [],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl', kind: 'role', name: 'Studieleder', roleType: 'Studieleder' },
    { id: 'p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'v1', kind: 'variant', name: 'Jazz vokal', programme: 'p' },
    { id: 'v2', kind: 'variant', name: 'Jazz gitar', programme: 'p' },
    { id: 'c', kind: 'course', name: 'Kurs' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl', to: 'p' },
    { id: 'r2', type: 'placed_in', from: 'c', to: 'v1' },
    { id: 'r3', type: 'placed_in', from: 'c', to: 'v2' },
  ],
  signals: [{ id: 's', name: 'Signal', pathways: [{ id: 'pw', name: 'Vei', hops: [{ id: 'h', from: 'c', to: 'v1' }] }] }],
});

let dom;
let body;
beforeEach(() => {
  dom = installFakeDom();
  body = h('div');
  document.body = body;
  El.prototype.showModal = function showModal() {};
  El.prototype.close = function close(value = '') {
    this.returnValue = value;
    this.listeners.close?.();
  };
});
afterEach(() => {
  delete El.prototype.showModal;
  delete El.prototype.close;
  dom.restore();
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
const dialog = () => dom.find(body, (el) => el.tag === 'dialog')[0];
const press = (value) => {
  const d = dialog();
  d.returnValue = value;
  d.listeners.close();
};

test('the Delete Programme dialog names the Variants and counts their Relationships and Pathway stops', async () => {
  const session = {
    scenario: scenario(),
    details: { id: 'now', name: 'Nåsituasjon' },
    fileProblems: false,
    problems: [],
    canUndo: false,
    canRedo: false,
    commits: [],
    commit(next) {
      this.commits.push(next);
      this.scenario = next;
    },
    undo() {},
    redo() {},
  };
  const container = h('div');
  const view = showTables({ session, container, topbar: h('header'), params: {} });
  dom.find(container, (el) => el.attrs.class === 'delete-programme' && /Jazz/.test(el.attrs['aria-label']))[0].listeners.click();
  await tick();
  const text = dom.textOf(dialog());
  assert.match(text, /3 Relationships/); // the Programme's own and each Variant's
  assert.match(text, /Jazz vokal, Jazz gitar/);
  assert.match(text, /deleted with Jazz/);
  assert.match(text, /Signal: Vei/);
  press('delete');
  await tick();
  assert.deepEqual(session.scenario.nodes.map((n) => n.id), ['sl', 'c']);
  view.destroy();
});
