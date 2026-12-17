// Making and editing Areas from the canvas (#59), through the node editor in a
// fake DOM (test/helpers/fake-dom.js): "Make Area" in the selection bar,
// clicking an Area's label tab, the Area panel's edits and a Node panel's
// Areas. A stand-in session counts commits, each of which is one undo step.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import './helpers/layout.js'; // before the editor, which loads the layout

const { createNodeEditor } = await import('../app/views/node-editor.js');

const start = (areas = []) => ({
  bodyTypes: [],
  roleTypes: [],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'a', kind: 'role', name: 'Fagkontakt jazz' },
    { id: 'b', kind: 'role', name: 'Fagkontakt klassisk' },
    { id: 'c', kind: 'body', name: 'Programutvalg' },
    { id: 'p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'v', kind: 'variant', name: 'Vokal', programme: 'p' },
  ],
  relationships: [],
  signals: [],
  areas,
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => {
  dom.restore();
});

/** The open text dialog (text-dialog.js), if any. */
const textDialog = () => dom.find(document.body, (el) => el.tag === 'dialog' && el.open)[0];

/** Answer the open text dialog with `text`, then let the editor go on. */
async function answer(text) {
  const dialog = textDialog();
  dom.find(dialog, (el) => el.tag === 'input')[0].value = text;
  dialog.close('ok');
  await new Promise(setImmediate);
}

/** A node editor on a stand-in session whose commits are counted and reported back, as the page does. */
function setUp(areas) {
  const div = () => document.createElement('div');
  const svg = document.createElementNS('', 'svg');
  svg.removeEventListener = () => {};
  const canvasWrap = div();
  canvasWrap.append(svg);
  const panelHost = div();
  let editor;
  const session = {
    scenario: start(areas),
    commits: 0,
    commit(next) {
      this.scenario = next;
      this.commits++;
      editor.refresh(next);
    },
  };
  editor = createNodeEditor({ session, svg, toolbarHost: div(), panelHost, countHost: canvasWrap, onSelect: () => {}, placeNew: () => ({ x: 0, y: 0 }) });
  return { session, svg, editor, panelHost, countHost: canvasWrap };
}

const button = (root, text) => dom.find(root, (el) => el.tag === 'button' && dom.textOf(el) === text)[0];
const shown = (el) => {
  for (let e = el; e; e = e.parent) if (e.hidden) return false;
  return true;
};
const areaPanel = (panelHost) => dom.find(panelHost, (el) => el.classList.contains('area-panel'))[0];
const nodePanel = (panelHost) => dom.find(panelHost, (el) => el.tag === 'aside' && !el.classList.contains('area-panel'))[0];
const named = (root, name) => dom.find(root, (el) => el.attrs.name === name)[0];
const change = (input, value) => {
  input.value = value;
  input.dispatchEvent({ type: 'change' });
};
/** A click on the canvas at an element that `closest` resolves: `hits` maps a selector's text to what it finds. */
const clickCanvas = (svg, hits) => {
  const target = { closest: (selector) => Object.entries(hits).find(([key]) => selector.includes(key))?.[1] ?? null };
  svg.listeners.pointerdown({ target, clientX: 0, clientY: 0 });
  svg.listeners.click({ clientX: 0, clientY: 0, stopImmediatePropagation() {} });
};
const clickLabelTab = (svg, areaId) => clickCanvas(svg, { 'area-label': { dataset: { area: areaId } } });

test('"Make Area" shows with two or more selected Nodes that aren\'t Variants', () => {
  const { editor, countHost } = setUp();
  const make = button(countHost, 'Make Area');
  editor.setSelection(['a', 'v']);
  assert.equal(shown(make), false);
  editor.setSelection(['a', 'b', 'v']);
  assert.equal(shown(make), true);
  editor.setSelection(['a', 'p']);
  assert.equal(shown(make), true);
});

test('"Make Area" asks for a label in a dialog and makes the Area, without Variants, in one undo step', async () => {
  const { editor, session, countHost, panelHost } = setUp([{ id: 'x', label: 'Other', members: ['c'] }]);
  editor.setSelection(['a', 'v', 'b']);
  button(countHost, 'Make Area').dispatchEvent({ type: 'click' });
  assert.match(dom.textOf(textDialog()), /Label the Area/);
  assert.equal(session.commits, 0);
  await answer('  Fagkontakter ');
  assert.equal(session.commits, 1);
  const made = session.scenario.areas[1];
  assert.equal(made.label, 'Fagkontakter');
  assert.deepEqual(made.members, ['a', 'b']);
  assert.equal(made.colour, 'green');
  assert.deepEqual(editor.selection, ['a', 'b']);
  assert.equal(named(areaPanel(panelHost), 'label').value, 'Fagkontakter');
});

test('"Make Area" makes nothing when the label is left blank or the dialog cancelled', async () => {
  const { editor, session, countHost } = setUp();
  editor.setSelection(['a', 'b']);
  button(countHost, 'Make Area').dispatchEvent({ type: 'click' });
  await answer('  ');
  button(countHost, 'Make Area').dispatchEvent({ type: 'click' });
  textDialog().close('');
  await new Promise(setImmediate);
  assert.equal(session.commits, 0);
  assert.equal(textDialog(), undefined);
});

test('clicking a label tab selects every member and opens the Area panel', () => {
  const { svg, editor, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a', 'c'] }]);
  clickLabelTab(svg, 'x');
  assert.deepEqual(editor.selection, ['a', 'c']);
  assert.equal(named(areaPanel(panelHost), 'label').value, 'Fagkontakter');
  assert.equal(nodePanel(panelHost), undefined);
});

test('an Area of one Node opens the Area panel, not the Node\'s', () => {
  const { svg, editor, panelHost } = setUp([{ id: 'x', label: 'Solo', members: ['a'] }]);
  clickLabelTab(svg, 'x');
  assert.deepEqual(editor.selection, ['a']);
  assert.ok(areaPanel(panelHost));
  assert.equal(nodePanel(panelHost), undefined);
});

test('selecting something else closes the Area panel', () => {
  const { svg, editor, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a', 'c'] }]);
  clickLabelTab(svg, 'x');
  editor.select('b');
  assert.equal(areaPanel(panelHost), undefined);
  assert.ok(nodePanel(panelHost));
});

test('the Area panel\'s label, description and colour each save in one undo step', () => {
  const { svg, session, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a', 'c'] }]);
  clickLabelTab(svg, 'x');
  change(named(areaPanel(panelHost), 'label'), 'Fagkontakter NMH');
  change(named(areaPanel(panelHost), 'description'), 'Ikke forpliktende.');
  change(named(areaPanel(panelHost), 'colour'), 'violet');
  assert.equal(session.commits, 3);
  assert.deepEqual(session.scenario.areas, [
    { id: 'x', label: 'Fagkontakter NMH', description: 'Ikke forpliktende.', members: ['a', 'c'], colour: 'violet' },
  ]);
});

test('removing a member takes it out of the Area and the selection; removing the last one removes the Area', () => {
  const { svg, editor, session, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a', 'c'] }]);
  clickLabelTab(svg, 'x');
  const removeButton = (name) => dom.find(areaPanel(panelHost), (el) => el.tag === 'button' && el.attrs['aria-label'] === `Remove ${name} from the Area`)[0];
  removeButton('Fagkontakt jazz').dispatchEvent({ type: 'click' });
  assert.deepEqual(session.scenario.areas[0].members, ['c']);
  assert.deepEqual(editor.selection, ['c']);
  assert.ok(areaPanel(panelHost));
  removeButton('Programutvalg').dispatchEvent({ type: 'click' });
  assert.deepEqual(session.scenario.areas, []);
  assert.equal(areaPanel(panelHost), undefined);
  assert.equal(session.commits, 2);
});

test('"Add Node…" adds the Node clicked on the canvas, but not a Variant', () => {
  const { svg, editor, session, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a'] }]);
  clickLabelTab(svg, 'x');
  button(areaPanel(panelHost), 'Add Node…').dispatchEvent({ type: 'click' });
  clickCanvas(svg, { 'data-id': { dataset: { id: 'v' } } });
  assert.equal(session.commits, 0);
  clickCanvas(svg, { 'data-id': { dataset: { id: 'b' } } });
  assert.equal(session.commits, 1);
  assert.deepEqual(session.scenario.areas[0].members, ['a', 'b']);
  assert.deepEqual(editor.selection, ['a', 'b']);
});

test('"Delete Area" removes the Area in one undo step and leaves its members', () => {
  const { svg, session, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a', 'c'] }]);
  const nodes = session.scenario.nodes;
  clickLabelTab(svg, 'x');
  button(areaPanel(panelHost), 'Delete Area').dispatchEvent({ type: 'click' });
  assert.equal(session.commits, 1);
  assert.deepEqual(session.scenario.areas, []);
  assert.deepEqual(session.scenario.nodes, nodes);
  assert.equal(areaPanel(panelHost), undefined);
});

test('a Node\'s panel lists its Areas, and each opens that Area', () => {
  const { editor, panelHost } = setUp([
    { id: 'x', label: 'Fagkontakter', members: ['a', 'c'] },
    { id: 'y', label: 'Møteplasser', members: ['b'] },
  ]);
  editor.select('a');
  const panel = nodePanel(panelHost);
  assert.equal(button(panel, 'Møteplasser'), undefined);
  button(panel, 'Fagkontakter').dispatchEvent({ type: 'click' });
  assert.deepEqual(editor.selection, ['a', 'c']);
  assert.ok(areaPanel(panelHost));
});

test('the Area panel closes when the Area is gone after a reload', () => {
  const { svg, editor, session, panelHost } = setUp([{ id: 'x', label: 'Fagkontakter', members: ['a', 'c'] }]);
  clickLabelTab(svg, 'x');
  session.scenario = { ...session.scenario, areas: [] };
  editor.refresh(session.scenario);
  assert.equal(areaPanel(panelHost), undefined);
});
