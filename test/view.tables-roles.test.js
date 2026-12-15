// The Role sheet (#33) of the Sheets tab drawn into a fake DOM (test/helpers/fake-dom.js).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { renderRoles } from '../app/views/tables/roles.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5, teachers: 3 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'pu', kind: 'body', name: 'Programutvalg A', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon BA', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 5 },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl1', to: 'p-jazz' },
    { id: 'r2', type: 'responsible_for', from: 'sl1', to: 'g' },
    { id: 'r3', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r4', type: 'advises', from: 'fk', to: 'sl1' },
  ],
  signals: [],
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

const calls = (params = {}, extra = {}) => {
  const log = { updates: [], edits: [], refreshes: 0 };
  const ctx = {
    scenario: scenario(),
    scenarioId: 'now',
    editable: true,
    params: { view: 'roles', ...params },
    update: (...a) => log.updates.push(a),
    edit: (change) => log.edits.push(change(scenario())),
    refresh: () => log.refreshes++,
    ...extra,
  };
  return { log, ctx };
};
const cell = (root, key) => dom.find(root, (el) => el.dataset.cell === key)[0];
const buttons = (root) => dom.find(root, (el) => el.tag === 'button');
const links = (root) => dom.find(root, (el) => el.tag === 'a').map((a) => [dom.textOf(a), a.attrs.href]);

test('the sheet draws without stray text, and shows the first Role until another is chosen', () => {
  const { ctx } = calls();
  const sheet = renderRoles(ctx);
  assert.doesNotMatch(dom.textOf(sheet), /\[object|null|undefined/);
  assert.ok(cell(sheet, 'sl1:name'));
  assert.ok(cell(renderRoles(calls({ sheet: 'fk' }).ctx), 'fk:name'));
  assert.ok(cell(renderRoles(calls({ role: 'fk' }).ctx), 'fk:name')); // an old link
  assert.ok(cell(renderRoles(calls({ sheet: 'sl1', role: 'fk' }).ctx), 'sl1:name'));
  assert.ok(cell(renderRoles(calls({ sheet: 'unknown' }).ctx), 'sl1:name'));
});

test('the list has every Studieleder, Fagkontakt and Programkontakt Role, then every Body, as a link that keeps the address', () => {
  const { ctx } = calls({ baseline: 'forslag' });
  const list = dom.find(renderRoles(ctx), (el) => el.tag === 'nav')[0];
  assert.deepEqual(links(list), [
    ['Studieleder A', '#/scenario/now/tables?baseline=forslag&view=roles&sheet=sl1'],
    ['Fagkontakt X', '#/scenario/now/tables?baseline=forslag&view=roles&sheet=fk'],
    ['Programutvalg A', '#/scenario/now/tables?baseline=forslag&view=roles&sheet=pu'],
  ]);
});

test('a link from a Sheet opened by an old role= link leaves role= out', () => {
  const list = dom.find(renderRoles(calls({ role: 'fk' }).ctx), (el) => el.tag === 'nav')[0];
  assert.equal(links(list)[0][1], '#/scenario/now/tables?view=roles&sheet=sl1');
});

test('the sheet lists the Programmes, with a Programme group as a row above its Programmes, and the students', () => {
  const { ctx } = calls();
  const table = dom.find(renderRoles(ctx), (el) => el.tag === 'table')[0];
  const rows = dom.find(table, (el) => el.tag === 'tbody')[0].children;
  assert.equal(rows.length, 3); // Jazz, Komposisjon (the group), Komposisjon BA
  assert.ok(rows.every((row) => row.tag === 'tr'));
  assert.ok(cell(table, 'p-jazz:students'));
  assert.ok(cell(table, 'p-ba:students'));
  const info = (row) => dom.find(row, (el) => el.attrs.class === 'info')[0];
  assert.doesNotMatch(dom.textOf(rows[2]), /via/); // only the i says how, so the row stays quiet
  assert.equal(info(rows[2]).attrs['data-note'], 'Studieleder Studieleder A is Responsible for it, through the Programme group Komposisjon');
  assert.equal(info(rows[2]).attrs['aria-label'], info(rows[2]).attrs['data-note']);
  assert.equal(info(rows[0]), undefined);
});

test('the heading shows the Role type beside the name, and the name\'s label names the Role type', () => {
  const h3 = dom.find(renderRoles(calls().ctx), (el) => el.tag === 'h3')[0];
  assert.match(dom.textOf(h3), /^Studieleder/);
  assert.equal(cell(h3, 'sl1:name').attrs['aria-label'], 'Name of Studieleder Studieleder A');
});

const whoOf = (ctx) => dom.find(renderRoles(ctx), (el) => el.attrs.class === 'who')[0];
const notes = (root) => Object.fromEntries(dom.find(root, (el) => el.tag === 'li').map((li) => [dom.textOf(li).replace(/\s+/g, ' ').replace(/\s*i$/, ''), dom.find(li, (el) => el.attrs.class === 'info')[0]]));

test('everyone the Role deals with is listed by category, the connection only under an i; resource Roles and Bodies are links', () => {
  const who = whoOf(calls().ctx);
  const text = dom.textOf(who);
  assert.match(text, /Fagkontakt \(1\)/);
  assert.match(text, /Programutvalg \(1\)/);
  assert.doesNotMatch(text, /·|Responsible for/); // no visible connection text
  const info = notes(who);
  assert.equal(info['Programutvalg A'].attrs['data-note'], 'Responsible for Programme group Komposisjon'); // a Body Responsible for the Programme group
  assert.equal(info['Fagkontakt X 10 %'].attrs['data-note'], 'Advises Studieleder Studieleder A');
  assert.equal(info['Fagkontakt X 10 %'].attrs['aria-label'], 'Advises Studieleder Studieleder A');
  assert.deepEqual(links(who), [['Fagkontakt X', '#/scenario/now/tables?view=roles&sheet=fk'], ['Programutvalg A', '#/scenario/now/tables?view=roles&sheet=pu']]);
});

test('a connection to the Role itself names it with its Role type, and several connections share one note', () => {
  const s = scenario();
  s.relationships.push({ id: 'r5', type: 'membership', from: 'sl1', to: 'pu' });
  const info = notes(whoOf(calls({}, { scenario: s }).ctx));
  assert.equal(info['Programutvalg A'].attrs['data-note'], 'Responsible for Programme group Komposisjon; Has member Studieleder Studieleder A');
});

test('a Role that deals with no one says so', () => {
  const s = scenario();
  s.relationships = [];
  const { ctx } = calls({}, { scenario: s });
  assert.match(dom.textOf(renderRoles(ctx)), /Deals with no one else/);
  assert.match(dom.textOf(renderRoles(ctx)), /Not Responsible for any Programmes/);
});

test('FTE share and Undervisere are editable cells', () => {
  const { ctx, log } = calls();
  const sheet = renderRoles(ctx);
  cell(sheet, 'sl1:fte').listeners.change({ target: { value: '55', validity: {} } });
  cell(sheet, 'sl1:teachers').listeners.change({ target: { value: '4', validity: {} } });
  assert.deepEqual(log.updates, [['sl1', { fte: 0.55 }], ['sl1', { teachers: 4 }]]);
});

test('"remove" is on rows the Role is Responsible for itself, and removes only that Responsible for', () => {
  const { ctx, log } = calls();
  const table = dom.find(renderRoles(ctx), (el) => el.tag === 'table')[0];
  const remove = buttons(table);
  assert.equal(remove.length, 2); // Jazz and the Programme group; not Komposisjon BA, which is only through the group
  remove[0].listeners.click();
  assert.deepEqual(log.edits[0].relationships.map((r) => r.id), ['r2', 'r3', 'r4']);
  assert.deepEqual(log.edits[0].nodes, scenario().nodes);
  remove[1].listeners.click(); // the Programme group's row removes the Responsible for to the group, and does not touch the Programmes
  assert.deepEqual(log.edits[1].relationships.map((r) => r.id), ['r1', 'r3', 'r4']);
  assert.deepEqual(log.edits[1].nodes, scenario().nodes);
});

test('no sheet adds Fagkontakter into a contacts FTE share (ADR 0006); a Fagkontakt sheet has no Studieleder-only figure', () => {
  assert.doesNotMatch(dom.textOf(renderRoles(calls().ctx)), /Fagkontakt \+ Programkontakt FTE share/);
  assert.doesNotMatch(dom.textOf(renderRoles(calls({ role: 'fk' }).ctx)), /Fagkontakt \+ Programkontakt FTE share/);
  assert.doesNotMatch(dom.textOf(renderRoles(calls({ role: 'fk' }).ctx)), /Studieplaner/);
});

test('read-only: no inputs and no remove buttons, the figures as text', () => {
  const { ctx } = calls({}, { editable: false });
  const sheet = renderRoles(ctx);
  assert.deepEqual(dom.find(sheet, (el) => el.tag === 'input'), []);
  assert.deepEqual(buttons(sheet), []);
  assert.match(dom.textOf(sheet), /50 %/);
  assert.doesNotMatch(dom.textOf(sheet), /\[object|null|undefined/);
});

test('a Scenario without such Roles says so', () => {
  const s = scenario();
  s.nodes = s.nodes.filter((n) => n.kind !== 'role');
  assert.match(dom.textOf(renderRoles(calls({}, { scenario: s }).ctx)), /no Studieleder, Fagkontakt or Programkontakt Roles/);
});

const kpiLabels = (root) => dom.find(root, (el) => el.attrs.class === 'kpi').map((kpi) => dom.textOf(kpi.children[1]));

test('the figures are one row: FTE share, students, % per student, Undervisere, % per Underviser, overhead, Studieplaner', () => {
  const groups = dom.find(renderRoles(calls().ctx), (el) => el.attrs.class === 'kpis');
  assert.deepEqual(groups.map(kpiLabels), [
    ['FTE share', 'students', '% per student', 'Undervisere', '% per Underviser', 'comm. overhead', '% per unit of overhead', 'Studieplaner'],
  ]);
  const info = (kpi) => dom.find(kpi, (el) => el.attrs.class === 'info')[0];
  const kpis = dom.find(groups[0], (el) => el.attrs.class === 'kpi');
  assert.match(info(kpis[1]).attrs['data-note'], /students of every Programme this Role is Responsible for \(for a Fagkontakt: of the Studieledere it Advises\), each Programme once, added up/);
  assert.equal(info(kpis[1]).attrs['aria-label'], info(kpis[1]).attrs['data-note']);
  assert.equal(info(kpis[0]), undefined);
  assert.match(info(kpis[5]).attrs['data-note'], /A Studieleder that deals with a Fagkontakt leaves its Undervisere out/);
  assert.match(info(kpis[7]).attrs['data-note'], /Variants of each Programme/);
});

test("a Fagkontakt's sheet lists the Programmes of the Studieledere it advises, with their students, and offers no remove", () => {
  const table = dom.find(renderRoles(calls({ sheet: 'fk' }).ctx), (el) => el.tag === 'table')[0];
  const rows = dom.find(table, (el) => el.tag === 'tbody')[0].children;
  assert.equal(rows.length, 3); // Jazz, the Programme group Komposisjon, Komposisjon BA
  assert.ok(cell(table, 'p-jazz:students'));
  assert.ok(cell(table, 'p-ba:students'));
  assert.deepEqual(buttons(table), []);
});

test("on a Fagkontakt's sheet a Programme's i names the Studieleder it is served through, not a Responsible for; without one the sheet says so", () => {
  const table = dom.find(renderRoles(calls({ sheet: 'fk' }).ctx), (el) => el.tag === 'table')[0];
  const notes = dom.find(table, (el) => el.attrs.class === 'info').map((el) => el.attrs['data-note']);
  assert.deepEqual(notes, ['Through Studieleder Studieleder A, whom it Advises', 'Through Studieleder Studieleder A, whom it Advises']);
  const s = scenario();
  s.relationships = s.relationships.filter((r) => r.from !== 'fk');
  assert.match(dom.textOf(renderRoles(calls({ sheet: 'fk' }, { scenario: s }).ctx)), /Advises no Studieleder, so serves no Programmes\./);
});
