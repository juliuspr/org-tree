// The Studieleder load table (#33) drawn into a fake DOM (test/helpers/fake-dom.js).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { h } from '../app/dom.js';
import { renderLoad, resetLoadSort } from '../app/views/tables/load.js';
import { showTables } from '../app/views/tables/tables-view.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5, teachers: 3 },
    { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder', fte: 0.4 },
    { id: 'pu', kind: 'body', name: 'Programutvalg A', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-other', kind: 'programme', name: 'Folkemusikk', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl1', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl2', to: 'p-other' },
    { id: 'r3', type: 'responsible_for', from: 'pu', to: 'g' },
  ],
  signals: [],
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
  resetLoadSort();
});
afterEach(() => dom.restore());

const calls = (extra = {}) => {
  const log = { updates: [], refreshes: 0, redraws: 0 };
  return { log, ctx: { scenario: scenario(), editable: true, update: (...a) => log.updates.push(a), refresh: () => log.refreshes++, redraw: () => log.redraws++, ...extra } };
};
const cell = (root, key) => dom.find(root, (el) => el.dataset.cell === key)[0];
const bodyRows = (table) => dom.find(table, (el) => el.tag === 'tbody')[0].children;
const rowNames = (table) => dom.find(table, (el) => el.dataset.cell?.endsWith(':name')).map((el) => el.dataset.cell);
const heading = (table, text) => dom.find(table, (el) => el.tag === 'button' && el.children.some((c) => c.text?.startsWith(text)))[0];

test('the load body holds table rows and no stray text from arrays or nothing', () => {
  const { ctx } = calls();
  const table = renderLoad(ctx);
  assert.ok(bodyRows(table).length === 2);
  assert.ok(bodyRows(table).every((row) => row.tag === 'tr'));
  assert.doesNotMatch(dom.textOf(table), /\[object|null|undefined/);
  assert.match(dom.textOf(table), /Studieleder load/);
});

test("a Programme chip leads with its type as a tag in the type's colour", () => {
  const { ctx } = calls();
  const chips = dom.find(renderLoad(ctx), (el) => el.attrs.class === 'chip');
  assert.deepEqual(
    chips.map((chip) => chip.children[0].attrs),
    [
      { class: 'tag type-tone', style: '--type-hue: 0; --type-shade: 0' },
      { class: 'tag type-tone', style: '--type-hue: 0; --type-shade: 0' },
    ],
  );
});

test('each row shows the Studieleder\'s Programmes, students and the counts by category', () => {
  const { ctx } = calls();
  const rows = bodyRows(renderLoad(ctx));
  const first = dom.textOf(rows[0]);
  assert.match(first, /BA Komposisjon/);
  assert.match(first, /10/); // students
  const heads = dom.textOf(renderLoad(ctx));
  assert.match(heads, /Programutvalg/); // a column for the category
  assert.match(heads, /Comm\. overhead/);
});

test('rows start sorted by comm. overhead, high first, and a heading sorts by its column, a second click flips the direction', () => {
  const { ctx, log } = calls();
  let table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl1:name', 'sl2:name']);

  heading(table, 'Students').listeners.click();
  assert.equal(log.redraws, 1); // the table is redrawn with the new sort, keeping typed text
  assert.equal(log.refreshes, 0);
  table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl1:name', 'sl2:name']); // 10 students before 0
  heading(table, 'Students').listeners.click();
  table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl2:name', 'sl1:name']);
  assert.match(dom.textOf(table), /Students ↑/);

  heading(table, 'FTE share').listeners.click(); // another column starts high first
  table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl1:name', 'sl2:name']);
  assert.match(dom.textOf(table), /FTE share ↓/);
});

test('a heading has a key of its own, so the focus can be put back on it after the redraw', () => {
  const { ctx } = calls();
  const keys = dom.find(renderLoad(ctx), (el) => el.tag === 'button').map((b) => b.dataset.cell);
  assert.deepEqual(keys.slice(0, 3), ['sort:studieleder', 'sort:programmes', 'sort:students']);
  assert.equal(new Set(keys).size, keys.length);
});

test('the Studieleder and Programmes headings sort the rows too', () => {
  const { ctx } = calls();
  let table = renderLoad(ctx);
  heading(table, 'Studieleder').listeners.click(); // descending first
  table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl2:name', 'sl1:name']);
  assert.match(dom.textOf(table), /Studieleder ↓/);
  heading(table, 'Programmes').listeners.click();
  table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl1:name', 'sl2:name']); // Komposisjon before Folkemusikk, descending
  heading(table, 'Programmes').listeners.click();
  table = renderLoad(ctx);
  assert.deepEqual(rowNames(table), ['sl2:name', 'sl1:name']);
  assert.equal(dom.find(table, (el) => el.tag === 'th' && el.attrs['aria-sort'] === 'ascending').length, 1);
});

test('when the sorted column is gone the table shows the sort it applied, not the old one', () => {
  const { ctx } = calls();
  let table = renderLoad(ctx);
  heading(table, 'Programutvalg').listeners.click(); // a category column
  heading(renderLoad(ctx), 'Programutvalg').listeners.click(); // ascending
  const without = scenario();
  without.relationships = without.relationships.filter((r) => r.from !== 'pu'); // no Programutvalg any more
  table = renderLoad({ ...ctx, scenario: without });
  const sorted = dom.find(table, (el) => el.tag === 'th' && el.attrs['aria-sort'] && el.attrs['aria-sort'] !== 'none');
  assert.deepEqual(sorted.map((th) => [dom.textOf(th), th.attrs['aria-sort']]), [['Comm. overhead ↓', 'descending']]);
});

test('the sorted column is marked for assistive technology', () => {
  const { ctx } = calls();
  const table = renderLoad(ctx);
  const sorted = dom.find(table, (el) => el.tag === 'th' && el.attrs['aria-sort'] !== 'none' && el.attrs['aria-sort']);
  assert.deepEqual(sorted.map((th) => th.attrs['aria-sort']), ['descending']);
});

test('the cells are shaded relative to the column maximum', () => {
  const { ctx } = calls();
  const rows = bodyRows(renderLoad(ctx));
  const background = (row, index) => dom.find(row, (el) => el.tag === 'td' && el.attrs.style)[index].attrs.style;
  assert.notEqual(background(rows[0], 0), background(rows[1], 0)); // students: 10 against 0
  assert.match(background(rows[1], 0), /, 0\.00\)/);
});

test('an FTE share is typed as a percentage and Undervisere as a whole number', () => {
  const { ctx, log } = calls();
  const table = renderLoad(ctx);
  cell(table, 'sl2:fte').listeners.change({ target: { value: '45', validity: {} } });
  cell(table, 'sl2:teachers').listeners.change({ target: { value: '4', validity: {} } });
  cell(table, 'sl1:teachers').listeners.change({ target: { value: '2.5', validity: {} } }); // not a whole number: refused
  assert.deepEqual(log.updates, [['sl2', { fte: 0.45 }], ['sl2', { teachers: 4 }]]);
  assert.equal(log.refreshes, 1);
});

test('read-only: the load table has no inputs, and shows the figures as text', () => {
  const { ctx } = calls({ editable: false });
  const table = renderLoad(ctx);
  assert.deepEqual(dom.find(table, (el) => el.tag === 'input'), []);
  assert.match(dom.textOf(table), /50 %/);
  assert.doesNotMatch(dom.textOf(table), /\[object|null|undefined/);
});

const fakeSession = () => ({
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
});
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

test('the Tables view has a tab for each table, in the address, and shows the one the address names', () => {
  const container = h('div');
  const view = showTables({ session: fakeSession(), container, toolbar: h('div'), params: { view: 'load' } });
  const tabs = dom.find(container, (el) => el.attrs.role === 'tab');
  assert.deepEqual(tabs.map((tab) => tab.attrs.href), ['#/scenario/now/tables?view=ledger', '#/scenario/now/tables?view=load', '#/scenario/now/tables?view=matrix', '#/scenario/now/tables?view=roles']);
  assert.deepEqual(tabs.map((tab) => tab.attrs['aria-selected']), ['false', 'true', 'false', 'false']);
  assert.deepEqual(tabs.map((tab) => dom.textOf(tab)), ['Programme ledger', 'Studieleder load', 'Dependency matrix', 'Sheets']);
  assert.match(dom.textOf(container), /Studieleder load: one row per Studieleder/);
  view.destroy();
});

test('changing the address parameter switches the table without a reload', async () => {
  const container = h('div');
  const view = showTables({ session: fakeSession(), container, toolbar: h('div'), params: { view: 'load' } });
  view.setParams({ view: 'roles', role: 'sl2' });
  await tick();
  assert.match(dom.textOf(container), /Sheets: pick a Role or Body/);
  view.setParams({ view: 'unknown' });
  await tick();
  assert.match(dom.textOf(container), /Programme ledger, grouped/); // an unknown table falls back to the first
  view.destroy();
});

test('an edit in the load table is committed through the session', async () => {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, toolbar: h('div'), params: { view: 'load' } });
  cell(container, 'sl2:teachers').listeners.change({ target: { value: '4', validity: {} } });
  assert.equal(session.commits.length, 1);
  assert.equal(session.commits[0].nodes.find((n) => n.id === 'sl2').teachers, 4);
  view.destroy();
});

test('sorting keeps the keyboard focus on the heading that was clicked', async () => {
  const container = h('div');
  const view = showTables({ session: fakeSession(), container, toolbar: h('div'), params: { view: 'load' } });
  const button = () => cell(container, 'sort:students');
  button().focus();
  button().listeners.click();
  await tick();
  assert.equal(document.activeElement, button());
  assert.match(dom.textOf(container), /Students ↓/);
  view.destroy();
});
