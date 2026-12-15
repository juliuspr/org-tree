// The Body sheet (#50) of the Sheets tab drawn into a fake DOM (test/helpers/fake-dom.js).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { renderRoles } from '../app/views/tables/roles.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg', 'Styre'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Komposisjon', roleType: 'Studieleder', fte: 0.5 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'stud', kind: 'role', name: 'Studentrepresentant' },
    { id: 'pu', kind: 'body', name: 'PU Komposisjon', bodyType: 'Programutvalg' },
    { id: 'styre', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g', students: 6 },
  ],
  relationships: [
    { id: 'm1', type: 'membership', from: 'sl1', to: 'pu', function: 'leader' },
    { id: 'm2', type: 'membership', from: 'stud', to: 'pu' },
    { id: 'r1', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'fk', to: 'p-ba' },
    { id: 'r3', type: 'appoints', from: 'styre', to: 'pu' },
  ],
  signals: [],
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

const ctxFor = (sheet, extra = {}) => ({
  scenario: scenario(),
  scenarioId: 'now',
  editable: true,
  params: { view: 'roles', sheet },
  update: () => {},
  edit: () => {},
  refresh: () => {},
  ...extra,
});
const sheetOf = (root) => dom.find(root, (el) => el.attrs.class === 'sheet')[0];
const byClass = (root, name) => dom.find(root, (el) => el.attrs.class === name)[0];
const cell = (root, key) => dom.find(root, (el) => el.dataset.cell === key)[0];
const links = (root) => dom.find(root, (el) => el.tag === 'a').map((a) => [dom.textOf(a), a.attrs.href]);

test('a Body sheet draws without stray text, and a Body in Deals with links to it', () => {
  const body = renderRoles(ctxFor('pu'));
  assert.doesNotMatch(dom.textOf(body), /\[object|null|undefined/);
  const who = byClass(renderRoles(ctxFor('sl1')), 'who');
  assert.deepEqual(links(who).find(([name]) => name === 'PU Komposisjon'), ['PU Komposisjon', '#/scenario/now/tables?view=roles&sheet=pu']);
});

test('the heading shows the Body type beside the editable name', () => {
  const h3 = dom.find(sheetOf(renderRoles(ctxFor('pu'))), (el) => el.tag === 'h3')[0];
  assert.match(dom.textOf(h3), /^Programutvalg/);
  assert.equal(cell(h3, 'pu:name').attrs['aria-label'], 'Name of Body PU Komposisjon (Programutvalg)');
});

test('the figures are members and students, the students explained on an i; no FTE share', () => {
  const kpis = dom.find(sheetOf(renderRoles(ctxFor('pu'))), (el) => el.attrs.class === 'kpi');
  assert.deepEqual(kpis.map((kpi) => [dom.textOf(kpi.children[0]), dom.textOf(kpi.children[1])]), [['2', 'members'], ['16', 'students']]);
  const info = dom.find(kpis[1], (el) => el.attrs.class === 'info')[0];
  assert.match(info.attrs['data-note'], /students of every Programme this Body is Responsible for, added up/);
  assert.doesNotMatch(dom.textOf(sheetOf(renderRoles(ctxFor('pu')))), /FTE/);
});

test('Members lists each member with its Role type and function; resource Roles are links', () => {
  const members = byClass(renderRoles(ctxFor('pu')), 'members');
  const items = dom.find(members, (el) => el.tag === 'li').map((li) => dom.textOf(li).replace(/\s+/g, ' '));
  assert.deepEqual(items, ['Studieleder Komposisjon · leader', 'Studentrepresentant']);
  assert.deepEqual(links(members), [['Komposisjon', '#/scenario/now/tables?view=roles&sheet=sl1']]);
});

test('the Programmes table lists the Programme group above its Programmes, with the other contacts', () => {
  const table = dom.find(renderRoles(ctxFor('pu')), (el) => el.tag === 'table')[0];
  const rows = dom.find(table, (el) => el.tag === 'tbody')[0].children;
  assert.equal(rows.length, 3);
  assert.ok(cell(table, 'p-ba:students'));
  assert.deepEqual(links(rows[1]), [['Fagkontakt X', '#/scenario/now/tables?view=roles&sheet=fk']]);
  const info = dom.find(rows[1], (el) => el.attrs.class === 'info')[0];
  assert.equal(info.attrs['data-note'], 'Body PU Komposisjon (Programutvalg) is Responsible for it, through the Programme group Komposisjon');
});

test('Deals with leaves out the members, and links the Bodies and resource Roles', () => {
  const who = byClass(renderRoles(ctxFor('pu')), 'who');
  assert.doesNotMatch(dom.textOf(who), /Studentrepresentant|Studieleder/);
  assert.deepEqual(links(who), [['Fagkontakt X', '#/scenario/now/tables?view=roles&sheet=fk'], ['Styret', '#/scenario/now/tables?view=roles&sheet=styre']]);
});

test('a Body with no members and no Programmes says so', () => {
  const text = dom.textOf(sheetOf(renderRoles(ctxFor('styre'))));
  assert.match(text, /No members\./);
  assert.match(text, /Not Responsible for any Programmes\./);
});

test('read-only: the Body sheet as text, without inputs or buttons', () => {
  const sheet = sheetOf(renderRoles(ctxFor('pu', { editable: false })));
  assert.deepEqual(dom.find(sheet, (el) => el.tag === 'input' || el.tag === 'button'), []);
  assert.match(dom.textOf(sheet), /PU Komposisjon/);
  assert.doesNotMatch(dom.textOf(sheet), /\[object|null|undefined/);
});
