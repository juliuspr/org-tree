// The Role sheet (#33) drawn into a fake DOM (test/helpers/fake-dom.js).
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
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-jazz' },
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
  assert.ok(cell(renderRoles(calls({ role: 'fk' }).ctx), 'fk:name'));
  assert.ok(cell(renderRoles(calls({ role: 'unknown' }).ctx), 'sl1:name'));
});

test('the list has every Studieleder, Fagkontakt and Programkontakt Role as a link that keeps the address and names the Role', () => {
  const { ctx } = calls({ baseline: 'forslag' });
  const list = dom.find(renderRoles(ctx), (el) => el.tag === 'nav')[0];
  assert.deepEqual(links(list), [
    ['Studieleder A', '#/scenario/now/tables?baseline=forslag&view=roles&role=sl1'],
    ['Fagkontakt X', '#/scenario/now/tables?baseline=forslag&view=roles&role=fk'],
  ]);
});

test('the sheet lists the Programmes, with a Programme group as a row above its Programmes, and the students', () => {
  const { ctx } = calls();
  const table = dom.find(renderRoles(ctx), (el) => el.tag === 'table')[0];
  const rows = dom.find(table, (el) => el.tag === 'tbody')[0].children;
  assert.equal(rows.length, 3); // Jazz, Komposisjon (the group), Komposisjon BA
  assert.ok(rows.every((row) => row.tag === 'tr'));
  assert.ok(cell(table, 'p-jazz:students'));
  assert.ok(cell(table, 'p-ba:students'));
  assert.match(dom.textOf(rows[2]), /via Komposisjon/);
  assert.doesNotMatch(dom.textOf(rows[0]), /via/);
});

test('everyone the Role deals with is listed by category, with the Relationship; other resource Roles are links', () => {
  const { ctx } = calls();
  const who = dom.find(renderRoles(ctx), (el) => el.attrs.class === 'who')[0];
  const text = dom.textOf(who);
  assert.match(text, /Fagkontakt \(1\)/);
  assert.match(text, /Programutvalg \(1\)/);
  assert.match(text, /Programutvalg A\s+· Responsible for Komposisjon/); // a Body Responsible for the Programme group
  assert.match(text, /Fagkontakt X\s+· Responsible for Jazz/);
  assert.deepEqual(links(who), [['Fagkontakt X', '#/scenario/now/tables?view=roles&role=fk']]);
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

test('a Fagkontakt sheet has no Studieleder-only figure', () => {
  const sl = dom.textOf(renderRoles(calls().ctx));
  assert.match(sl, /Fagkontakt \+ Programkontakt FTE share/);
  assert.doesNotMatch(dom.textOf(renderRoles(calls({ role: 'fk' }).ctx)), /Fagkontakt \+ Programkontakt FTE share/);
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

test('the figures come in two groups: FTE share, students, % per student; then Undervisere and overhead, and the contacts\' FTE share last', () => {
  const groups = dom.find(renderRoles(calls().ctx), (el) => el.attrs.class === 'kpis');
  assert.deepEqual(groups.map(kpiLabels), [
    ['FTE share', 'students', '% per student'],
    ['Undervisere', 'comm. overhead', '% per unit of overhead', 'Fagkontakt + Programkontakt FTE share'],
  ]);
  const contacts = dom.find(groups[1], (el) => el.attrs.class === 'kpi').at(-1);
  assert.match(contacts.attrs.title, /Fagkontakt and Programkontakt Roles Responsible for this Studieleder's Programmes, added up, each counted once/);
});

test('the list has a collapsible section per Role type, open until it is closed, and it stays closed on the next draw', () => {
  const sections = (root) => dom.find(dom.find(root, (el) => el.tag === 'nav')[0], (el) => el.tag === 'details');
  const first = sections(renderRoles(calls().ctx));
  assert.deepEqual(first.map((d) => dom.textOf(d.children[0])), ['Studieleder · 50 %', 'Fagkontakt · 10 %']);
  assert.ok(first.every((d) => 'open' in d.attrs));
  first[0].listeners.toggle({ target: { open: false } });
  const again = sections(renderRoles(calls().ctx));
  assert.deepEqual(again.map((d) => 'open' in d.attrs), [false, true]);
  again[0].listeners.toggle({ target: { open: true } });
  assert.ok(sections(renderRoles(calls().ctx)).every((d) => 'open' in d.attrs));
});
