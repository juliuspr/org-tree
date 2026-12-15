// The Sheets list (#52): every Sheet in collapsible sections, one per Role
// type then one per Body type, drawn into a fake DOM (test/helpers/fake-dom.js).
// The list remembers its open sections per Scenario for the page's life, so
// each test uses a Scenario id of its own.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { renderRoles } from '../app/views/tables/roles.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg', 'Styre'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'pu', kind: 'body', name: 'PU A', bodyType: 'Programutvalg' },
    { id: 'pu2', kind: 'body', name: 'PU B', bodyType: 'Programutvalg' },
    { id: 'styre', kind: 'body', name: 'Styret', bodyType: 'Styre' },
  ],
  relationships: [
    { id: 'm1', type: 'membership', from: 'sl1', to: 'pu' },
    { id: 'm2', type: 'membership', from: 'fk', to: 'pu' },
  ],
  signals: [],
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

let scenarios = 0;
/** A draw of the list in a Scenario of its own, and `again(sheet)` to draw it again as after an edit or a link. */
function fresh() {
  const scenarioId = `list-${++scenarios}`;
  const draw = (sheet) => dom.find(renderRoles({ scenario: scenario(), scenarioId, editable: true, params: { view: 'roles', sheet }, update() {}, edit() {}, refresh() {} }), (el) => el.tag === 'nav')[0];
  return draw;
}
const sections = (nav) => dom.find(nav, (el) => el.tag === 'details');
const heads = (nav) => sections(nav).map((d) => dom.textOf(d.children[0]));
const opened = (nav) => sections(nav).map((d) => 'open' in d.attrs);

test('a section per Role type with its FTE share, then one per Body type with its count', () => {
  assert.deepEqual(heads(fresh()()), ['Studieleder · 50 %', 'Fagkontakt · 10 %', 'Programutvalg · 2', 'Styre · 1']);
});

test('every row links to its Sheet; a Body\'s row shows its number of members and no bar', () => {
  const nav = fresh()();
  assert.deepEqual(dom.find(nav, (el) => el.tag === 'a').map((a) => a.attrs.href.replace(/.*\?/, '')), ['view=roles&sheet=sl1', 'view=roles&sheet=fk', 'view=roles&sheet=pu', 'view=roles&sheet=pu2', 'view=roles&sheet=styre']);
  const pu = sections(nav)[2].children[1];
  assert.match(dom.textOf(pu), /PU A\s+2 members/);
  assert.deepEqual(dom.find(pu, (el) => el.attrs.class === 'bar'), []);
});

test('Role type sections start open and Body type sections closed, except the one holding the chosen Sheet', () => {
  assert.deepEqual(opened(fresh()()), [true, true, false, false]);
  assert.deepEqual(opened(fresh()('styre')), [true, true, false, true]);
  const chosen = dom.find(fresh()('pu2'), (el) => (el.attrs.class ?? '').includes('sel'));
  assert.deepEqual(chosen.map((el) => dom.textOf(el)), ['PU B 0 members']);
});

test('a section opened or closed stays so on the next draw, also the chosen Sheet\'s', () => {
  const draw = fresh();
  const first = sections(draw('sl1'));
  first[0].listeners.toggle({ target: { open: false } });
  first[3].listeners.toggle({ target: { open: true } });
  assert.deepEqual(opened(draw('sl1')), [false, true, false, true]);
});

test('choosing a Sheet in a closed section opens it', () => {
  const draw = fresh();
  sections(draw('sl1'))[2].listeners.toggle({ target: { open: false } });
  assert.deepEqual(opened(draw('sl1')), [true, true, false, false]);
  assert.deepEqual(opened(draw('pu')), [true, true, true, false]);
  sections(draw('pu'))[0].listeners.toggle({ target: { open: false } });
  assert.deepEqual(opened(draw('sl1')), [true, true, true, false]); // back to a Role in a closed section: it opens again
});
