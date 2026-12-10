// The New Programme and Delete Programme dialogs and the ledger buttons that
// open them (#32), in the fake DOM. The dialog is "shown" by putting it on a
// fake document body; the test then plays the user: fills fields, presses a
// button (which in a browser sets the dialog's returnValue and closes it).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { El, installFakeDom } from './helpers/fake-dom.js';
import { h } from '../app/dom.js';
import { renderLedger } from '../app/views/tables/ledger.js';
import { showTables } from '../app/views/tables/tables-view.js';
import { askNewProgramme } from '../app/views/tables/programme-dialogs.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA', 'MA', 'VU'],
  nodes: [
    { id: 'sl-a', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'sl-b', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' },
    { id: 'pu', kind: 'body', name: 'PU', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g' },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 5 },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl-a', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl-b', to: 'p-solo' },
  ],
  signals: [],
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
const field = (name) => dom.find(dialog(), (el) => el.attrs.name === name)[0];
const press = (value) => {
  const d = dialog();
  d.returnValue = value;
  d.listeners.close();
};
const optionValues = (select) => dom.find(select, (el) => el.tag === 'option').map((o) => o.attrs.value);

test('the dialog lists the Scenario\'s Programme types and nothing is created until it is submitted', async () => {
  const asked = askNewProgramme(scenario(), {});
  assert.deepEqual(optionValues(field('type')), ['BA', 'MA', 'VU']);
  assert.match(dom.textOf(dialog()), /New Programme/);
  assert.equal(field('name').attrs.required, '');
  field('name').value = 'Orgel';
  field('type').value = 'BA';
  press('add');
  const answer = await asked;
  assert.equal(answer.programmeType, 'BA');
  assert.equal(body.children.length, 0, 'the dialog is removed once closed');
});

test('Cancel or Esc answers null', async () => {
  const cancelled = askNewProgramme(scenario(), {});
  dom.find(dialog(), (el) => el.tag === 'button')[0].listeners.click(); // Cancel
  assert.equal(await cancelled, null);
  const escaped = askNewProgramme(scenario(), {});
  press(''); // Esc closes the dialog without a value
  assert.equal(await escaped, null);
});

test('the Programme group is prefilled from the Studieleder, and follows the Studieleder chosen', async () => {
  const asked = askNewProgramme(scenario(), { studieleder: 'sl-a' });
  const selected = (select) => dom.find(select, (el) => el.tag === 'option' && el.attrs.selected !== undefined).map((o) => o.attrs.value);
  assert.deepEqual(selected(field('group')), ['g']);
  field('studieleder').value = 'sl-b';
  field('studieleder').listeners.change();
  assert.equal(field('group').value, '');
  field('studieleder').value = 'sl-a';
  field('studieleder').listeners.change();
  assert.equal(field('group').value, 'g');
  field('name').value = '  Orgel ';
  field('students').value = '12';
  field('type').value = 'MA';
  field('programutvalg').value = 'pu';
  press('add');
  assert.deepEqual(await asked, { name: 'Orgel', programmeType: 'MA', students: 12, group: 'g', studieleder: null, programutvalg: null });
});

test('blank students and "—" answer null', async () => {
  const asked = askNewProgramme(scenario(), {});
  field('name').value = 'Ny';
  field('type').value = 'BA';
  field('studieleder').value = '';
  press('add');
  assert.deepEqual(await asked, { name: 'Ny', programmeType: 'BA', students: null, group: null, studieleder: null, programutvalg: null });
});

const calls = (editable = true) => {
  const log = [];
  return { log, ctx: { scenario: scenario(), editable, update() {}, setResponsible() {}, refresh() {}, addProgramme: (id) => log.push(['add', id]), deleteProgramme: (id) => log.push(['delete', id]) } };
};

test('the ledger has a + Programme button per Studieleder and a Delete button per Programme, not per group', () => {
  const { ctx, log } = calls();
  const table = renderLedger(ctx);
  const adds = dom.find(table, (el) => el.attrs.class === 'add-programme');
  adds.map((b) => b.listeners.click());
  const deletes = dom.find(table, (el) => el.attrs.class === 'delete-programme');
  deletes.map((b) => b.listeners.click());
  assert.deepEqual(log, [['add', 'sl-a'], ['add', 'sl-b'], ['delete', 'p-ba'], ['delete', 'p-solo']]);
});

test('read-only: no add or delete buttons', () => {
  const { ctx } = calls(false);
  assert.deepEqual(dom.find(renderLedger(ctx), (el) => el.tag === 'button'), []);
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

test('in the Tables view, a submitted New Programme is committed; a cancelled one commits nothing', async () => {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, topbar: h('header'), params: {} });
  const addButtons = () => dom.find(container, (el) => el.attrs.class === 'add-programme');

  addButtons()[1].listeners.click(); // under Studieleder B
  await tick();
  press('');
  await tick();
  assert.deepEqual(session.commits, []);

  addButtons()[1].listeners.click();
  await tick();
  field('name').value = 'Orgel';
  field('type').value = 'BA';
  field('studieleder').value = 'sl-b'; // the select starts on the Studieleder whose button was pressed
  press('add');
  await tick();
  assert.equal(session.commits.length, 1);
  const orgel = session.scenario.nodes.find((n) => n.name === 'Orgel');
  assert.equal(orgel.group, undefined);
  assert.ok(session.scenario.relationships.some((r) => r.from === 'sl-b' && r.to === orgel.id));
  view.destroy();
});

test('in the Tables view, Delete Programme names the Programme, deletes only when confirmed, and removes its Relationships', async () => {
  const session = fakeSession();
  const container = h('div');
  const view = showTables({ session, container, topbar: h('header'), params: {} });
  const deleteButton = () => dom.find(container, (el) => el.attrs.class === 'delete-programme' && /Jazz/.test(el.attrs['aria-label']))[0];

  deleteButton().listeners.click();
  await tick();
  assert.match(dom.textOf(dialog()), /Delete the Programme "Jazz"\?/);
  assert.match(dom.textOf(dialog()), /1 Relationship\b/);
  press('cancel');
  await tick();
  assert.deepEqual(session.commits, []);

  deleteButton().listeners.click();
  await tick();
  press('delete');
  await tick();
  assert.equal(session.commits.length, 1);
  assert.equal(session.scenario.nodes.some((n) => n.id === 'p-solo'), false);
  assert.equal(session.scenario.relationships.some((r) => r.to === 'p-solo'), false);
  view.destroy();
});

test('the Studieleder and Programutvalg are disabled and not answered while a Programme group is chosen', async () => {
  const asked = askNewProgramme(scenario(), { studieleder: 'sl-a' });
  assert.equal(field('studieleder').disabled, true); // prefilled with Komposisjon
  assert.equal(field('programutvalg').disabled, true);
  field('group').value = '';
  field('group').listeners.change();
  assert.equal(field('studieleder').disabled, false);
  field('name').value = 'Ny';
  field('type').value = 'BA';
  field('studieleder').value = 'sl-a';
  field('group').value = 'g';
  field('group').listeners.change();
  press('add');
  const answer = await asked;
  assert.deepEqual([answer.group, answer.studieleder, answer.programutvalg], ['g', null, null]);
});

test('a Programme group the user chose is not replaced when the Studieleder changes', () => {
  askNewProgramme(scenario(), { studieleder: 'sl-a' });
  field('group').value = '';
  field('group').listeners.change(); // the user chose "—"
  field('studieleder').value = 'sl-a';
  field('studieleder').listeners.change();
  assert.equal(field('group').value, '');
  press('');
});

test('the Programme type is required', () => {
  askNewProgramme(scenario(), {});
  assert.equal(field('type').attrs.required, '');
  press('');
});

test('Delete Programme lists the Pathways the Programme is taken out of', async () => {
  const session = fakeSession();
  session.scenario.signals = [{ id: 's1', name: 'Signal', pathways: [{ id: 'pw', name: 'Vei', hops: [{ id: 'h', from: 'p-solo', to: 'sl-a' }] }] }];
  const container = h('div');
  const view = showTables({ session, container, topbar: h('header'), params: {} });
  dom.find(container, (el) => el.attrs.class === 'delete-programme' && /Jazz/.test(el.attrs['aria-label']))[0].listeners.click();
  await tick();
  assert.match(dom.textOf(dialog()), /Signal: Vei/);
  press('cancel');
  view.destroy();
});
