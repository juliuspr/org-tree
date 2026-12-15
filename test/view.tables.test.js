// The Tables view (#30) drawn into a fake DOM (test/helpers/fake-dom.js):
// what the ledger puts on the page and how its cells and redraws behave.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { h } from '../app/dom.js';
import { renderLedger } from '../app/views/tables/ledger.js';
import { showTables } from '../app/views/tables/tables-view.js';
import { gapsNote } from '../app/views/tables/gaps-note.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Programkontakt'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'pk', kind: 'role', name: 'Programkontakt X', roleType: 'Programkontakt', fte: 0.1 },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 5 },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl', to: 'p-solo' },
    { id: 'r3', type: 'responsible_for', from: 'pk', to: 'p-solo' },
    { id: 'r4', type: 'responsible_for', from: 'pk', to: 'p-ba' },
  ],
  signals: [],
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

const cell = (root, key) => dom.find(root, (el) => el.dataset.cell === key)[0];
const calls = () => {
  const log = { updates: [], moves: [], moveKeys: [], refreshes: 0 };
  return {
    log,
    ctx: {
      scenario: scenario(),
      scenarioId: 'now',
      editable: true,
      update: (...a) => log.updates.push(a),
      setResponsible: (...a) => {
        log.moves.push(a.slice(0, 3));
        log.moveKeys.push(a[3]);
      },
      refresh: () => log.refreshes++,
    },
  };
};

test('the ledger body holds table rows, and no stray text from arrays or nothing', () => {
  const { ctx } = calls();
  const table = renderLedger(ctx);
  const [tbody] = dom.find(table, (el) => el.tag === 'tbody');
  assert.ok(tbody.children.length > 0);
  assert.ok(tbody.children.every((child) => child.tag === 'tr'));
  assert.doesNotMatch(dom.textOf(table), /\[object|null|undefined/);
});

const links = (root) => dom.find(root, (el) => el.tag === 'a').map((a) => [dom.textOf(a), a.attrs.href]);

test('a contact on a Programme row is a link to its Role sheet and its FTE share as text, not an input', () => {
  const { ctx } = calls();
  const table = renderLedger(ctx);
  assert.equal(dom.find(table, (el) => el.dataset.cell?.endsWith('pk:fte')).length, 0);
  const contactCells = dom.find(table, (el) => el.tag === 'td' && dom.find(el, (a) => a.tag === 'a' && a.attrs.href?.endsWith('sheet=pk')).length > 0);
  assert.equal(contactCells.length, 2); // Komposisjon BA and Jazz
  for (const td of contactCells) {
    assert.deepEqual(links(td), [['Programkontakt X', '#/scenario/now/tables?view=roles&sheet=pk']]);
    assert.match(dom.textOf(td), /^Programkontakt X\s+10 %$/);
  }
});

test('a typed students value is saved; blank clears it; a refused or unreadable value is put back', () => {
  const { ctx, log } = calls();
  const input = cell(renderLedger(ctx), 'p-solo:students');
  const change = (value, validity = {}) => input.listeners.change({ target: { value, validity } });
  change('12');
  change('');
  assert.deepEqual(log.updates, [['p-solo', { students: 12 }], ['p-solo', { students: undefined }]]);
  change('1.5');
  change('7', { badInput: false });
  change('', { badInput: true }); // "1e": the browser reads it as blank
  assert.equal(log.updates.length, 3); // only the valid 7 was saved
  assert.equal(log.refreshes, 2);
});

test('an FTE share is typed as a percentage', () => {
  const { ctx, log } = calls();
  const input = cell(renderLedger(ctx), 'sl:fte');
  input.listeners.change({ target: { value: '62.5', validity: {} } });
  assert.deepEqual(log.updates, [['sl', { fte: 0.625 }]]);
});

test('a Programme not in a Programme group has Studieleder and Programutvalg selects that move it; "—" removes', () => {
  const { ctx, log } = calls();
  const table = renderLedger(ctx);
  const leader = cell(table, 'p-solo:studieleder');
  assert.equal(leader.tag, 'select');
  assert.deepEqual(dom.find(leader, (el) => el.tag === 'option').map((o) => o.attrs.value), ['', 'sl']);
  leader.listeners.change({ target: { value: '' } });
  cell(table, 'p-solo:programutvalg').listeners.change({ target: { value: 'pu' } });
  assert.deepEqual(log.moves, [['p-solo', 'studieleder', null], ['p-solo', 'programutvalg', 'pu']]);
});

test('a grouped Programme shows who is Responsible "via" its Programme group and has no select; the group row has them', () => {
  const { ctx, log } = calls();
  const table = renderLedger(ctx);
  assert.equal(cell(table, 'p-ba:studieleder'), undefined);
  assert.equal(cell(table, 'p-ba:programutvalg'), undefined);
  assert.match(dom.textOf(table), /Studieleder A\s+via Komposisjon/);
  const groupSelect = dom.find(table, (el) => el.dataset.cell?.endsWith('/g:studieleder'))[0];
  groupSelect.listeners.change({ target: { value: 'sl', dataset: groupSelect.dataset } });
  assert.deepEqual(log.moveKeys, ['sl/g:studieleder']);
  assert.deepEqual(log.moves, [['g', 'studieleder', 'sl']]);
});

test('a Programme group row in two sections has a select key of its own in each', () => {
  const { ctx } = calls();
  ctx.scenario = {
    ...scenario(),
    nodes: [...scenario().nodes, { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g' }, { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' }],
    relationships: [...scenario().relationships, { id: 'r9', type: 'responsible_for', from: 'sl2', to: 'p-ma' }],
  };
  const keys = dom.find(renderLedger(ctx), (el) => el.tag === 'select').map((el) => el.dataset.cell);
  assert.equal(new Set(keys).size, keys.length);
});

test('the first row of each Studieleder section is marked, so the sections can be set apart', () => {
  const { ctx } = calls();
  ctx.scenario = {
    ...scenario(),
    nodes: [...scenario().nodes, { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' }, { id: 'p-x', kind: 'programme', name: 'Dirigering', programmeType: 'MA' }],
    relationships: [...scenario().relationships, { id: 'r9', type: 'responsible_for', from: 'sl2', to: 'p-x' }],
  };
  const [tbody] = dom.find(renderLedger(ctx), (el) => el.tag === 'tbody');
  const starts = tbody.children.map((tr) => (tr.attrs.class ?? '').split(' ').includes('section-start'));
  // Studieleder A: group row, its Programme, Jazz; Studieleder B: Dirigering.
  assert.deepEqual(starts, [true, false, false, true]);
  assert.match(tbody.children[0].attrs.class, /\bsub\b/); // a group row keeps its own class
});

test('a Programme outside a Programme group heads its rows like a group does; a grouped Programme does not', () => {
  const { ctx } = calls();
  const [tbody] = dom.find(renderLedger(ctx), (el) => el.tag === 'tbody');
  const classes = tbody.children.map((tr) => (tr.attrs.class ?? '').split(' ').filter((c) => c === 'sub' || c === 'lone'));
  // Studieleder A: the Komposisjon group row, its Programme, then Jazz on its own.
  assert.deepEqual(classes, [['sub'], [], ['sub', 'lone']]);
});

test('the Studieleder cell tags its name as a Role; the no-Studieleder section has no tag', () => {
  const { ctx } = calls();
  ctx.scenario = { ...scenario(), nodes: [...scenario().nodes, { id: 'p-x', kind: 'programme', name: 'Dirigering', programmeType: 'MA' }] };
  const tags = dom.find(renderLedger(ctx), (el) => (el.attrs.class ?? '').split(' ').includes('role'));
  assert.deepEqual(tags.map((el) => dom.textOf(el)), ['Role']);
});

test('the Programme and Role type tags take the type colours of the canvas', () => {
  const { ctx } = calls();
  const tags = dom.find(renderLedger(ctx), (el) => (el.attrs.class ?? '').split(' ').includes('type-tone'));
  assert.deepEqual(
    tags.map((el) => [dom.textOf(el), el.attrs.style]),
    [
      ['Studieleder', '--type-hue: 0; --type-shade: 0'],
      ['BA', '--type-hue: 0; --type-shade: 0'],
      ['BA', '--type-hue: 0; --type-shade: 0'],
    ],
  );
});

test('the Studieleder cell reads "Role Studieleder <name>", the name a link to its Role sheet, not an input', () => {
  const { ctx } = calls();
  const [cell] = dom.find(renderLedger(ctx), (el) => el.attrs.class === 'tagrow' && dom.find(el, (c) => c.attrs.class === 'tag role').length > 0);
  assert.equal(dom.find(cell, (el) => (el.attrs.class ?? '').split(' ').includes('role-type')).map((el) => dom.textOf(el)).join(), 'Studieleder');
  assert.deepEqual(dom.find(cell, (el) => el.tag === 'input'), []);
  assert.deepEqual(links(cell), [['Studieleder A', '#/scenario/now/tables?view=roles&sheet=sl']]);
});

test('read-only: the ledger has no inputs', () => {
  const { ctx } = calls();
  const table = renderLedger({ ...ctx, editable: false });
  assert.deepEqual(dom.find(table, (el) => el.tag === 'input' || el.tag === 'select'), []);
  assert.match(dom.textOf(table), /50 %/);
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

test('the Tables view shows the ledger by default, and adds undo buttons to its toolbar', () => {
  const container = h('div');
  const toolbar = h('div');
  const view = showTables({ session: fakeSession(), container, toolbar, params: {} });
  assert.doesNotMatch(dom.textOf(container), /null|\[object/);
  assert.equal(dom.find(container, (el) => el.tag === 'table').length, 1);
  assert.equal(toolbar.children.length, 1);
  view.destroy();
  assert.equal(toolbar.children.length, 0);
  assert.equal(container.children.length, 0);
});

test('a Scenario without Studieleder Roles shows a plain message instead of tables', () => {
  const session = fakeSession();
  session.scenario = { ...scenario(), nodes: scenario().nodes.filter((n) => n.roleType !== 'Studieleder') };
  const container = h('div');
  showTables({ session, container, toolbar: h('div'), params: {} });
  assert.deepEqual(dom.find(container, (el) => el.tag === 'table'), []);
  assert.match(dom.textOf(container), /no Studieleder Roles/);
});

/** A Tables view with the students field of Jazz focused and "12" typed in it, then redrawn by a live update. */
async function typedThenRedrawn() {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, toolbar: h('div'), params: {} });
  const field = () => cell(container, 'p-solo:students');
  field().focus();
  field().value = '12'; // typed, not yet committed
  view.onChange(session.scenario);
  await tick();
  return { session, container, view, field };
}

test('a redraw from a live update keeps what is being typed in the focused field', async () => {
  const { view, field } = await typedThenRedrawn();
  assert.equal(document.activeElement, field());
  assert.equal(field().value, '12');
  view.destroy();
});

test('text kept over a redraw is saved when the field is left or Enter is pressed', async () => {
  const left = await typedThenRedrawn();
  left.field().blur(); // the browser fires no change here: the kept text is its baseline
  assert.deepEqual(left.session.commits.map((s) => s.nodes.find((n) => n.id === 'p-solo').students), [12]);
  left.view.destroy();

  const entered = await typedThenRedrawn();
  entered.field().listeners.keydown({ key: 'Enter' });
  entered.field().blur();
  entered.field().listeners.change({ target: entered.field() }); // the browser's own change as well: no second save
  assert.equal(entered.session.commits.length, 1);
  entered.view.destroy();
});

test('kept text that equals the redrawn value is not saved', async () => {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, toolbar: h('div'), params: {} });
  const field = () => cell(container, 'p-solo:students');
  field().focus();
  view.onChange(session.scenario);
  await tick();
  field().blur();
  assert.deepEqual(session.commits, []);
  view.destroy();
});

test('a refused value is put back, not kept, and so is text typed when a save failed', async () => {
  const refused = await typedThenRedrawn();
  refused.field().value = 'abc';
  refused.field().listeners.change({ target: { value: 'abc', validity: {} } }); // ctx.refresh()
  await tick();
  assert.equal(refused.field().value, '5');
  refused.view.destroy();

  const failed = await typedThenRedrawn();
  failed.view.onError({ kind: 'invalid', message: 'refused', errors: [] });
  failed.view.onChange(failed.session.scenario);
  await tick();
  assert.equal(failed.field().value, '5');
  failed.field().blur();
  assert.deepEqual(failed.session.commits, []);
  failed.view.destroy();
});

test('after a conflict the reloaded Scenario is shown, not the refused edit nor the text typed for it', async () => {
  const { session, view, field } = await typedThenRedrawn();
  // The session still holds the refused edit while it reloads.
  const reloaded = session.scenario;
  session.scenario = { ...reloaded, nodes: reloaded.nodes.map((n) => (n.id === 'p-solo' ? { ...n, students: 12 } : n)) };
  view.onError({ kind: 'conflict', message: 'changed on disk' });
  await tick();
  session.scenario = reloaded; // the load finished
  view.onChange(reloaded);
  await tick();
  assert.equal(field().value, '5');
  field().blur();
  assert.deepEqual(session.commits, []);
  view.destroy();
});

test('putting back a refused value leaves the text typed in another field alone', async () => {
  const { container, view, field } = await typedThenRedrawn();
  const other = cell(container, 'p-ba:students');
  other.value = 'abc';
  other.listeners.change({ target: other }); // refused
  await tick();
  assert.equal(cell(container, 'p-ba:students').value, '10');
  assert.equal(field().value, '12');
  view.destroy();
});

test('a field that a redraw removed does not save on its late blur', async () => {
  const { session, view, field } = await typedThenRedrawn();
  const old = field();
  old.value = '123'; // half typed
  view.onChange(session.scenario);
  await tick();
  assert.notEqual(field(), old);
  old.blur(); // the browser blurs the removed field
  assert.deepEqual(session.commits, []);
  view.destroy();
});

test('a focused field nothing was typed in shows a change from disk, and leaving it saves nothing', async () => {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, toolbar: h('div'), params: {} });
  const field = () => cell(container, 'p-solo:students');
  field().focus();
  const before = session.scenario;
  session.scenario = { ...before, nodes: before.nodes.map((n) => (n.id === 'p-solo' ? { ...n, students: 8 } : n)) }; // edited on disk
  view.onChange(session.scenario);
  await tick();
  assert.equal(field().value, '8');
  field().blur();
  assert.deepEqual(session.commits, []);

  // Typing after that is kept over the next redraw again.
  field().focus();
  field().value = '9';
  view.onChange(session.scenario);
  await tick();
  assert.equal(field().value, '9');
  view.destroy();
});

test('after a failed save the next change from the session puts typed values back', async () => {
  const { session, view, field } = await typedThenRedrawn();
  view.onError({ kind: 'failed', message: 'Could not save' });
  view.onChange(session.scenario);
  await tick();
  assert.equal(field().value, '5');
  view.destroy();
});

test('after a failed read the text being typed is kept', async () => {
  const { session, view, field } = await typedThenRedrawn();
  view.onError({ kind: 'loadFailed', message: 'Could not load Scenario' });
  view.onChange(session.scenario); // the session follows a failed reload with the Scenario it holds
  await tick();
  assert.equal(field().value, '12');
  view.destroy();
});

test('text the browser cannot read as a number is not kept as a blank', async () => {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, toolbar: h('div'), params: {} });
  const field = () => cell(container, 'p-solo:students');
  field().focus();
  field().value = '';
  field().validity = { badInput: true }; // "1e"
  view.onChange(session.scenario);
  await tick();
  assert.equal(field().value, '5');
  field().blur();
  assert.deepEqual(session.commits, []);
  view.destroy();
});

test('a Programme group row shows no student total of its own; the section sum has it', () => {
  const { ctx } = calls();
  const [tbody] = dom.find(renderLedger(ctx), (el) => el.tag === 'tbody');
  const [groupRow] = tbody.children; // Studieleder A: the Komposisjon group row first
  assert.equal(dom.textOf(groupRow.children[1]), '');
});

test('the gaps note warns about a Fagkontakt that is Responsible for something, and says "No gaps" only without one', () => {
  const complete = scenario();
  assert.match(dom.textOf(gapsNote(complete)), /^No gaps: .*no Fagkontakt is Responsible for anything/);
  const s = scenario();
  s.nodes.push({ id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 });
  s.relationships.push({ id: 'r9', type: 'responsible_for', from: 'fk', to: 'p-solo' });
  const text = dom.textOf(gapsNote(s));
  assert.doesNotMatch(text, /No gaps/);
  assert.match(text, /1 Fagkontakt is Responsible for something: it should Advise its Studieledere instead/);
  assert.match(text, /Fagkontakt X/);
});

// ADR 0006: a Fagkontakt Advises Studieledere; the ledger lists it per section and does not sum it.
const advised = () => {
  const s = scenario();
  s.roleTypes = ['Studieleder', 'Programkontakt', 'Fagkontakt'];
  s.nodes.push(
    { id: 'fk', kind: 'role', name: 'Fagkontakt Messing', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder', fte: 0.25 },
    { id: 'p-x', kind: 'programme', name: 'Dirigering', programmeType: 'MA', students: 2 },
  );
  s.relationships.push(
    { id: 'a1', type: 'advises', from: 'fk', to: 'sl' },
    { id: 'a2', type: 'advises', from: 'fk', to: 'sl2' },
    { id: 'r9', type: 'responsible_for', from: 'sl2', to: 'p-x' },
  );
  return s;
};
const enclosingTd = (root, el) => dom.find(root, (td) => td.tag === 'td' && dom.find(td, (x) => x === el).length > 0)[0];

test("a Fagkontakt that advises a Studieleder is in that section's one Fagkontakt cell, merged across its rows: a link to its Role sheet and its FTE share as text", () => {
  const { ctx } = calls();
  ctx.scenario = advised();
  const table = renderLedger(ctx);
  assert.equal(dom.find(table, (el) => el.dataset.cell?.endsWith('fk:fte')).length, 0);
  const cells = dom.find(table, (el) => el.tag === 'td' && dom.find(el, (a) => a.tag === 'a' && a.attrs.href?.endsWith('sheet=fk')).length > 0);
  assert.deepEqual(cells.map((td) => td.attrs.rowspan), ['3', '1']); // the group row, Komposisjon BA, Jazz; then Dirigering
  for (const td of cells) {
    assert.deepEqual(links(td), [['Fagkontakt Messing', '#/scenario/now/tables?view=roles&sheet=fk']]);
    assert.match(dom.textOf(td), /^Fagkontakt Messing\s+10 %$/);
  }
});

test('the Fagkontakter and Programkontakt columns are lists of names, aligned left like text, not right like figures', () => {
  const { ctx } = calls();
  ctx.scenario = advised();
  const table = renderLedger(ctx);
  const cells = dom.find(table, (el) => el.tag === 'td' && dom.find(el, (a) => a.tag === 'a' && /sheet=(fk|pk)$/.test(a.attrs.href ?? '')).length > 0);
  assert.equal(cells.length, 4); // Fagkontakt in two sections, Programkontakt on two Programmes
  for (const td of cells) assert.ok(!(td.attrs.class ?? '').split(' ').includes('n'), td.attrs.class);
  const heads = dom.find(table, (el) => el.tag === 'th').filter((th) => /Fagkontakter|Programkontakt/.test(dom.textOf(th)));
  assert.equal(heads.length, 2);
  for (const th of heads) assert.ok(!(th.attrs.class ?? '').split(' ').includes('n'), th.attrs.class);
});

test('the ledger has no Sum column; the sums row has the Studieledere, Fagkontakter and Programkontakter apart', () => {
  const { ctx } = calls();
  ctx.scenario = advised();
  const table = renderLedger(ctx);
  const heads = dom.find(table, (el) => el.tag === 'th').map((th) => dom.textOf(th));
  assert.ok(!heads.includes('Sum'), heads.join(' | '));
  assert.ok(heads.includes('Fagkontakter, shared: listed, not summed'), heads.join(' | '));
  assert.ok(heads.includes('Programkontakt'), heads.join(' | '));
  const [foot] = dom.find(table, (el) => el.tag === 'tfoot');
  const sums = foot.children[0].children.map((td) => dom.textOf(td));
  assert.equal(sums.length, heads.length);
  const at = (head) => sums[heads.indexOf(head)];
  assert.equal(at('Students'), '17');
  assert.equal(at('FTE share'), '75 %');
  assert.equal(at('Fagkontakter, shared: listed, not summed'), '10 %');
  assert.equal(at('Programkontakt'), '10 %');
});

test("the ledger's note says that Fagkontakter are shared, listed per Studieleder and not summed", () => {
  const { ctx } = calls();
  assert.match(dom.textOf(renderLedger(ctx)), /A Fagkontakt is shared: it is listed under each Studieleder it Advises, and its FTE share is not added to any section/);
});
