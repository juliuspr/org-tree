// "Compare with" in the Tables view (#35): the baseline Scenario read-only,
// Δ markers beside the figures, "new" for Nodes missing from the baseline,
// the note naming it, and the baseline kept fresh and surviving its loss.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { h } from '../app/dom.js';
import { filesFromScenario } from '../app/model/index.js';
import { showTables } from '../app/views/tables/tables-view.js';

const make = ({ fte = 0.5, students = 10, extra = [] } = {}) => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte },
    { id: 'p1', kind: 'programme', name: 'Jazz', programmeType: 'BA', students },
    ...extra,
  ],
  relationships: [{ id: 'r1', type: 'responsible_for', from: 'sl1', to: 'p1' }, ...extra.map((n) => ({ id: `r-${n.id}`, type: 'responsible_for', from: n.id, to: 'p1' }))],
  signals: [],
});

const asRead = (id, name, scenario) => {
  const files = filesFromScenario(scenario);
  return { id, name, description: '', files: Object.fromEntries(Object.entries(files).map(([file, content]) => [file, { version: 'v', content }])) };
};

let dom;
beforeEach(() => {
  dom = installFakeDom();
  globalThis.location = { hash: '' };
});
afterEach(() => {
  dom.restore();
  delete globalThis.location;
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));
const fakeSession = (scenario) => ({
  scenario,
  details: { id: 'now', name: 'Nåsituasjon' },
  fileProblems: false,
  problems: [],
  commits: [],
  commit(next) {
    this.commits.push(next);
    this.scenario = next;
  },
  undo() {},
  redo() {},
});
const list = async () => [
  { id: 'now', name: 'Nåsituasjon' },
  { id: 'plan', name: 'Forslag' },
];
const open = async (scenario, params, baselines) => {
  const reads = [];
  const read = async (id) => {
    reads.push(id);
    const value = baselines[id];
    if (value instanceof Error) throw value;
    return asRead(id, id === 'plan' ? 'Forslag' : id, value());
  };
  const container = h('div');
  const session = fakeSession(scenario);
  const view = showTables({ session, container, toolbar: h('div'), params, compare: { list, read } });
  await tick();
  return { container, session, view, reads };
};

test('without a baseline there are no Δ markers; the select offers the other Scenarios', async () => {
  const { container, view } = await open(make(), { view: 'load' }, {});
  assert.equal(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).length, 0);
  const select = dom.find(container, (el) => el.tag === 'select')[0];
  assert.deepEqual(dom.find(select, (el) => el.tag === 'option').map((o) => o.attrs.value), ['', 'plan']);
  view.destroy();
});

test('a baseline in the address shows Δ with the baseline value on hover, and names the baseline', async () => {
  const { container, view } = await open(make({ fte: 0.6, students: 4 }), { view: 'load', baseline: 'plan' }, { plan: () => make() });
  const marks = dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? ''));
  const text = marks.map((m) => dom.textOf(m));
  assert.ok(text.includes('+10 %'), text.join('|')); // FTE share 50 % -> 60 %
  assert.ok(text.includes('−6'), text.join('|')); // students 10 -> 4
  assert.ok(text.includes('±0'), text.join('|')); // overhead unchanged
  assert.ok(marks.some((m) => m.attrs.title === 'Baseline: 50 %'));
  assert.doesNotMatch(dom.textOf(container), /\[object|undefined/);
  assert.match(dom.textOf(container), /compares with "Forslag"/);
  view.destroy();
});

test('Δ shows in the ledger and the Role sheet too', async () => {
  for (const view of ['ledger', 'roles']) {
    const open1 = await open(make({ fte: 0.6 }), { view, baseline: 'plan' }, { plan: () => make() });
    assert.ok(dom.find(open1.container, (el) => /\bd\b/.test(el.attrs.class ?? '')).some((m) => dom.textOf(m) === '+10 %'), view);
    open1.view.destroy();
  }
});

test('a Node missing from the baseline is marked "new"', async () => {
  const { container, view } = await open(make(), { view: 'load', baseline: 'plan' }, { plan: () => ({ ...make(), nodes: [], relationships: [] }) });
  assert.ok(dom.find(container, (el) => /\bnew\b/.test(el.attrs.class ?? '')).length > 0);
  view.destroy();
});

test('in the ledger a Programme and a contact missing from the baseline are marked "new"', async () => {
  const roleTypes = ['Studieleder', 'Programkontakt'];
  const pk = { id: 'pk', kind: 'role', name: 'Kontakt', roleType: 'Programkontakt', fte: 0.1 };
  const p2 = { id: 'p2', kind: 'programme', name: 'Rock', programmeType: 'BA', students: 3 };
  const now = make({ extra: [pk] });
  now.roleTypes = roleTypes;
  now.nodes.push(p2);
  const before = make();
  before.roleTypes = roleTypes;
  const { container, view } = await open(now, { view: 'ledger', baseline: 'plan' }, { plan: () => before });
  const isNew = (el) => /\bnew\b/.test(el.attrs.class ?? '');
  assert.equal(dom.find(container, isNew).length, 2);
  const rows = dom.find(container, (el) => el.tag === 'tr');
  const marked = (name) => rows.filter((row) => dom.find(row, (el) => el.tag === 'input' && el.attrs.value === name).length > 0 && dom.find(row, isNew).length > 0);
  assert.equal(marked('Rock').length, 1);
  assert.equal(marked('Kontakt').length, 0); // a contact is a name, not an input
  assert.ok(rows.some((row) => dom.textOf(row).includes('Kontakt') && dom.find(row, isNew).length > 0));
  view.destroy();
});

test('in the ledger a Fagkontakt missing from the baseline is marked "new" beside it in its section\'s Fagkontakt cell', async () => {
  const now = make();
  now.roleTypes = ['Studieleder', 'Fagkontakt'];
  now.nodes.push({ id: 'fk', kind: 'role', name: 'Messing', roleType: 'Fagkontakt', fte: 0.1 });
  now.relationships.push({ id: 'a1', type: 'advises', from: 'fk', to: 'sl1' });
  const { container, view } = await open(now, { view: 'ledger', baseline: 'plan' }, { plan: () => make() });
  const isNew = (el) => /\bnew\b/.test(el.attrs.class ?? '');
  const marked = dom.find(container, (el) => el.attrs.class === 'contact' && dom.textOf(el).includes('Messing') && dom.find(el, isNew).length > 0);
  assert.equal(marked.length, 1);
  view.destroy();
});

test('Δ is read-only: markers are not inputs and take no data-cell', async () => {
  const { container, view } = await open(make({ fte: 0.6 }), { view: 'load', baseline: 'plan' }, { plan: () => make() });
  for (const mark of dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? ''))) {
    assert.equal(mark.tag, 'span');
    assert.equal(mark.dataset['cell'], undefined);
    assert.deepEqual(dom.find(mark, (el) => el.tag === 'input'), []);
  }
  view.destroy();
});

test('choosing a baseline goes into the address; clearing removes it', async () => {
  const { container, view } = await open(make(), { view: 'load', foo: 'x' }, {});
  const select = dom.find(container, (el) => el.tag === 'select')[0];
  select.listeners.change({ target: { value: 'plan' } });
  assert.equal(location.hash, '#/scenario/now/tables?view=load&foo=x&baseline=plan');
  select.listeners.change({ target: { value: '' } });
  assert.equal(location.hash, '#/scenario/now/tables?view=load&foo=x');
  view.destroy();
});

test('clearing the baseline removes the markers and the note', async () => {
  const { container, view } = await open(make({ fte: 0.6 }), { view: 'load', baseline: 'plan' }, { plan: () => make() });
  view.setParams({ view: 'load' });
  await tick();
  assert.equal(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).length, 0);
  assert.doesNotMatch(dom.textOf(container), /compares with/);
  view.destroy();
});

test('a live update to the baseline Scenario re-reads it; to another Scenario it does not', async () => {
  let base = make();
  const { container, view, reads } = await open(make({ fte: 0.6 }), { view: 'load', baseline: 'plan' }, { plan: () => base });
  assert.deepEqual(reads, ['plan']);
  await view.diskChanged({ scenario: 'other', file: 'nodes', version: 'x' });
  assert.deepEqual(reads, ['plan']);
  base = make({ fte: 0.4 });
  await view.diskChanged({ scenario: 'plan', file: 'nodes', version: 'y' });
  await tick();
  assert.deepEqual(reads, ['plan', 'plan']);
  assert.ok(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).some((m) => dom.textOf(m) === '+20 %'));
  view.destroy();
});

test('a live update to the Scenario itself redraws the Δ against the baseline', async () => {
  const { container, session, view } = await open(make({ fte: 0.6 }), { view: 'load', baseline: 'plan' }, { plan: () => make() });
  session.scenario = make({ fte: 0.7 });
  view.onChange(session.scenario);
  await tick();
  assert.ok(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).some((m) => dom.textOf(m) === '+20 %'));
  view.destroy();
});

test('a baseline that cannot be read (deleted) shows a note and no Δ; it recovers when readable again', async () => {
  let broken = true;
  const { container, view } = await open(make({ fte: 0.6 }), { view: 'load', baseline: 'plan' }, {
    get plan() {
      return broken ? new Error('No Scenario with id "plan"') : () => make();
    },
  });
  assert.equal(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).length, 0);
  assert.match(dom.textOf(container), /Cannot compare with "Forslag"/);
  assert.match(dom.textOf(container), /Studieleder load: one row/); // the tables themselves are unaffected
  broken = false;
  await view.diskChanged({ index: true });
  await tick();
  assert.ok(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).length > 0);
  view.destroy();
});

test('comparing a Scenario with itself shows no Δ', async () => {
  const { container, view, reads } = await open(make(), { view: 'load', baseline: 'now' }, {});
  assert.deepEqual(reads, []);
  assert.equal(dom.find(container, (el) => /\bd\b/.test(el.attrs.class ?? '')).length, 0);
  view.destroy();
});

test('the Compare with select keeps the keyboard focus over a redraw', async () => {
  const { container, view } = await open(make(), { view: 'load' }, {});
  const select = () => dom.find(container, (el) => el.tag === 'select')[0];
  select().focus();
  view.setParams({ view: 'load', baseline: 'plan' });
  await tick();
  assert.equal(document.activeElement, select());
  view.destroy();
});

test('an unreadable baseline keeps the name it had', async () => {
  let broken = false;
  const { container, view } = await open(make(), { view: 'load', baseline: 'plan' }, {
    get plan() {
      return broken ? new Error('gone') : () => make();
    },
  });
  broken = true;
  await view.diskChanged({ scenario: 'plan', file: 'nodes', version: 'z' });
  await tick();
  assert.match(dom.textOf(container), /Cannot compare with "Forslag"/);
  view.destroy();
});
