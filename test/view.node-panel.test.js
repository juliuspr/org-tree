// The side panel for one Node, drawn into a fake DOM (test/helpers/fake-dom.js).
// Only through what the panel shows and the actions it calls.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { createNodePanel } from '../app/views/node-panel.js';
import { nodeLabel } from '../app/model/index.js';

const scenario = (extra = {}) => ({
  bodyTypes: ['Programutvalg', 'Styre'],
  roleTypes: ['Studieleder', 'Koordinator'],
  programmeTypes: ['BA', 'MA'],
  unitTypes: ['Seksjon'],
  roleTypeJobDescriptions: { Studieleder: { text: 'Leads the studies.', url: 'https://example.org/sl' } },
  nodes: [
    { id: 'sl1', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'sl2', kind: 'role', name: 'Studieleder B', roleType: 'Studieleder' },
    { id: 'k', kind: 'role', name: 'Koordinator', roleType: 'Koordinator' },
    { id: 'r', kind: 'role', name: 'Untyped', description: 'Has a description.' },
    { id: 'pu', kind: 'body', name: 'Programutvalg A', bodyType: 'Programutvalg' },
    { id: 'p-ba', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 12 },
    { id: 'p-ma', kind: 'programme', name: 'Jazz', programmeType: 'MA' },
    { id: 'v', kind: 'variant', name: 'Vocal', programme: 'p-ba' },
    { id: 'c', kind: 'course', name: 'Harmony', code: 'UTHO11' },
  ],
  relationships: [],
  signals: [],
  ...extra,
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

/** The panel for Node `id`, with every action it calls logged. */
const open = (id, current = scenario()) => {
  const log = { change: [], addType: [], changeTypeDocument: [], remove: 0, close: 0 };
  const actions = {
    change: (changes) => log.change.push(changes),
    addType: (type) => log.addType.push(type),
    changeTypeDocument: (doc) => log.changeTypeDocument.push(doc),
    remove: () => log.remove++,
    close: () => log.close++,
  };
  const panel = createNodePanel(current.nodes.find((n) => n.id === id), current, actions);
  return { panel, log, root: panel.element };
};
const named = (root, name) => dom.find(root, (el) => el.attrs.name === name)[0];
const button = (root, text) => dom.find(root, (el) => el.tag === 'button' && dom.textOf(el) === text)[0];
const options = (select) => select.children.map((o) => [o.attrs.value, dom.textOf(o)]);
/** Whether `el` is shown: neither it nor anything around it is hidden. */
const shown = (el) => {
  for (let e = el; e; e = e.parent) if (e.hidden) return false;
  return true;
};
const change = (input, value) => {
  input.value = value;
  input.dispatchEvent({ type: 'change' });
};

test('the panel shows the Node kind, name and description, and saves the name when it changes', () => {
  const { root, log } = open('r');
  assert.match(dom.textOf(dom.find(root, (el) => el.tag === 'h2')[0]), /Role/);
  assert.equal(named(root, 'name').value, 'Untyped');
  assert.equal(named(root, 'description').value, 'Has a description.');
  change(named(root, 'name'), 'Renamed');
  assert.deepEqual(log.change, [{ name: 'Renamed' }]);
  assert.doesNotMatch(dom.textOf(root), /\[object|undefined|null/);
});

test('every field has a label tied to it', () => {
  const { root } = open('sl1');
  const ids = new Set(dom.find(root, (el) => el.tag === 'label').map((l) => l.attrs.for));
  for (const input of dom.find(root, (el) => ['input', 'select', 'textarea'].includes(el.tag))) {
    assert.ok(input.id && ids.has(input.id), `${input.attrs.name} has a label`);
  }
});

test('an empty description takes one line, "+ Description", until there is one', () => {
  const { root, panel } = open('k');
  assert.ok(shown(button(root, '+ Description')));
  assert.ok(!shown(named(root, 'description')));
  const current = scenario();
  current.nodes.find((n) => n.id === 'k').description = 'Now it has one.';
  panel.update(current.nodes.find((n) => n.id === 'k'), current);
  assert.ok(!shown(button(root, '+ Description')));
  assert.ok(shown(named(root, 'description')));
  assert.equal(named(root, 'description').value, 'Now it has one.');
});

test('Close and Delete call their actions', () => {
  const { root, log } = open('k');
  button(root, '×').dispatchEvent({ type: 'click' });
  button(root, 'Delete Node').dispatchEvent({ type: 'click' });
  assert.equal(log.close, 1);
  assert.equal(log.remove, 1);
});

test('the type list is the Scenario\'s, with "(none)" first for an optional type, and saves the choice', () => {
  const { root, log } = open('sl1');
  const select = named(root, 'roleType');
  assert.deepEqual(options(select), [['', '(none)'], ['Studieleder', 'Studieleder'], ['Koordinator', 'Koordinator']]);
  assert.equal(select.value, 'Studieleder');
  change(select, 'Koordinator');
  assert.deepEqual(log.change, [{ roleType: 'Koordinator' }]);
});

test('a required type has no "(none)"', () => {
  assert.deepEqual(options(named(open('pu').root, 'bodyType')).map(([v]) => v), ['Programutvalg', 'Styre']);
  assert.deepEqual(options(named(open('p-ba').root, 'programmeType')).map(([v]) => v), ['BA', 'MA']);
});

test('a type missing from the list (invalid data) is still shown first, so it is not lost', () => {
  const current = scenario();
  current.nodes.find((n) => n.id === 'k').roleType = 'Gone';
  const select = named(open('k', current).root, 'roleType');
  assert.deepEqual(options(select).map(([v]) => v), ['', 'Gone', 'Studieleder', 'Koordinator']);
  assert.equal(select.value, 'Gone');
});

test('"+ New" swaps the type list for a text field that adds the type; Cancel, Escape and an empty name do not', () => {
  const { root, log } = open('k');
  const select = named(root, 'roleType');
  const input = named(root, 'new-roleType');
  assert.ok(shown(select));
  assert.ok(!shown(input));

  button(root, '+ New').dispatchEvent({ type: 'click' });
  assert.ok(!shown(select));
  assert.ok(shown(input));
  assert.equal(dom.document.activeElement, input);

  const form = dom.find(root, (el) => el.tag === 'form')[0];
  input.value = '   ';
  assert.equal(form.dispatchEvent({ type: 'submit' }), false, 'the form is not sent to the server');
  assert.deepEqual(log.addType, []);

  input.value = 'Fagkontakt';
  form.dispatchEvent({ type: 'submit' });
  assert.deepEqual(log.addType, ['Fagkontakt']);
  assert.ok(shown(select));
  assert.ok(!shown(input));

  button(root, '+ New').dispatchEvent({ type: 'click' });
  assert.equal(input.value, '', 'the text field starts empty again');
  input.dispatchEvent({ type: 'keydown', key: 'Escape' });
  assert.ok(shown(select));
  button(root, '+ New').dispatchEvent({ type: 'click' });
  button(root, 'Cancel').dispatchEvent({ type: 'click' });
  assert.ok(shown(select));
  assert.deepEqual(log.addType, ['Fagkontakt']);
});

test('a number field shows its value and hint, and saves a number, or nothing when emptied', () => {
  const { root, log } = open('sl1');
  const headcount = named(root, 'headcount');
  assert.equal(headcount.value, '');
  assert.match(dom.textOf(root), /how many people/i);
  change(headcount, '2');
  change(headcount, '');
  assert.deepEqual(log.change, [{ headcount: 2 }, { headcount: undefined }]);
  const students = named(open('p-ba').root, 'students');
  assert.equal(students.value, 12);
});

test('the Position share is shown and typed in per cent, as in the tables, and kept as a fraction', () => {
  const { root, log } = open('sl1');
  const fte = named(root, 'fte');
  assert.equal(fte.value, 50);
  assert.match(dom.textOf(fte.parent), /%/);
  assert.match(dom.textOf(root), /in per cent/);
  change(fte, '150');
  change(fte, '');
  assert.deepEqual(log.change, [{ fte: 1.5 }, { fte: undefined }]);
});

test('Undervisere shows only for a Role that can carry them, and follows a change of type', () => {
  assert.ok(shown(named(open('sl1').root, 'teachers')));
  const { root, panel } = open('k');
  assert.ok(!shown(named(root, 'teachers')));
  const current = scenario();
  const node = { ...current.nodes.find((n) => n.id === 'k'), roleType: 'Studieleder' };
  panel.update(node, current);
  assert.ok(shown(named(root, 'teachers')));
});

test('the Job description is the Role type\'s: its text and link, and how many Roles share it', () => {
  const { root, log } = open('sl1');
  const text = named(root, 'jobDescription-text');
  const url = named(root, 'jobDescription-url');
  assert.ok(shown(text));
  assert.equal(text.value, 'Leads the studies.');
  assert.equal(url.value, 'https://example.org/sl');
  const link = dom.find(root, (el) => el.tag === 'a')[0];
  assert.ok(shown(link));
  assert.equal(link.href, 'https://example.org/sl');
  assert.match(dom.textOf(root), /Shared by 2 Roles of the type Studieleder\./);

  change(text, 'Leads.');
  change(url, '');
  assert.deepEqual(log.changeTypeDocument, [
    { text: 'Leads.', url: 'https://example.org/sl' },
    { text: 'Leads.', url: '' },
  ]);
  assert.deepEqual(log.change, []);
});

test('a type without a Job description takes one line, and the link is hidden', () => {
  const { root } = open('k');
  assert.ok(shown(button(root, '+ Job description')));
  assert.ok(!shown(named(root, 'jobDescription-text')));
  assert.ok(!shown(dom.find(root, (el) => el.tag === 'a')[0]));
  assert.match(dom.textOf(root), /Shared by 1 Role of the type Koordinator\./);
});

test('without a type there is no Job description to write, and the panel says so', () => {
  const { root, panel } = open('r');
  const needsType = /Choose a Role type to write its Job description/;
  const note = dom.find(root, (el) => el.tag === 'p' && needsType.test(dom.textOf(el)))[0];
  assert.ok(shown(note));
  assert.ok(!shown(button(root, '+ Job description')));
  assert.ok(!shown(named(root, 'jobDescription-text')));

  const current = scenario();
  panel.update({ ...current.nodes.find((n) => n.id === 'r'), roleType: 'Studieleder' }, current);
  assert.ok(!shown(note));
  assert.ok(shown(named(root, 'jobDescription-text')));
  assert.equal(named(root, 'jobDescription-text').value, 'Leads the studies.');
});

test('a Body has its type\'s Mandate', () => {
  const current = scenario({ bodyTypeMandates: { Programutvalg: { text: 'Decides.' } } });
  const { root, log } = open('pu', current);
  assert.equal(named(root, 'mandate-text').value, 'Decides.');
  assert.match(dom.textOf(root), /Shared by 1 Body of the type Programutvalg\./);
  change(named(root, 'mandate-text'), 'Decides more.');
  assert.deepEqual(log.changeTypeDocument, [{ text: 'Decides more.', url: '' }]);
});

test('the fields follow the kind: a Programme has no document, a Course has its code, a Variant its Programme', () => {
  const programme = open('p-ba').root;
  assert.ok(named(programme, 'programmeType'));
  assert.ok(!named(programme, 'jobDescription-text') && !named(programme, 'mandate-text'));
  assert.ok(!named(programme, 'fte'));

  const course = open('c');
  assert.equal(named(course.root, 'code').value, 'UTHO11');
  change(named(course.root, 'code'), '  UTHO12 ');
  assert.deepEqual(course.log.change, [{ code: 'UTHO12' }]);
  assert.ok(!named(course.root, 'roleType'));
});

test('a Variant\'s Programme is one of the Scenario\'s Programmes, by label, with no "none"', () => {
  const current = scenario();
  const { root, log } = open('v', current);
  const select = named(root, 'programme');
  const label = (id) => nodeLabel(current, current.nodes.find((n) => n.id === id));
  assert.deepEqual(options(select), [['p-ba', label('p-ba')], ['p-ma', label('p-ma')]]);
  assert.equal(select.value, 'p-ba');
  change(select, 'p-ma');
  assert.deepEqual(log.change, [{ programme: 'p-ma' }]);
});

test('a Variant whose Programme is missing still shows it, so it is not lost', () => {
  const current = scenario();
  current.nodes.find((n) => n.id === 'v').programme = 'gone';
  const select = named(open('v', current).root, 'programme');
  assert.deepEqual(options(select)[0], ['gone', 'gone']);
  assert.equal(select.value, 'gone');
});

test('an update brings every field up to date, but leaves the one being typed in alone', () => {
  const { root, panel } = open('sl1');
  named(root, 'fte').focus();
  named(root, 'fte').value = '0.7'; // typed, not yet saved
  const current = scenario({ roleTypes: ['Studieleder', 'Koordinator', 'Fagkontakt'] });
  const node = { ...current.nodes.find((n) => n.id === 'sl1'), name: 'Renamed', fte: 0.6, headcount: 2 };
  panel.update(node, current);
  assert.equal(named(root, 'name').value, 'Renamed');
  assert.equal(named(root, 'headcount').value, 2);
  assert.equal(named(root, 'fte').value, '0.7');
  assert.deepEqual(options(named(root, 'roleType')).map(([v]) => v), ['', 'Studieleder', 'Koordinator', 'Fagkontakt']);
});

test('focusName puts the cursor in the name', () => {
  const { root, panel } = open('k');
  panel.focusName();
  assert.equal(dom.document.activeElement, named(root, 'name'));
});
