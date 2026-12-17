// drawAreas: the Area layer of the canvas. Each Area is drawn in its tint
// (its own colour, or the palette's in turn) as one band-like shape: a box per
// island and the corridors between them, with a label whose tooltip is the
// description.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installFakeDom } from './helpers/fake-dom.js';
import { layoutScenario } from './helpers/layout.js';
import { AREA_COLOURS } from '../app/model/index.js';

const { drawAreas } = await import('../app/render/areas.js');

let dom;
before(() => {
  dom = installFakeDom();
});
after(() => dom.restore());

const programme = (id) => ({ id, kind: 'programme', name: id, programmeType: 'BA' });
const scenario = (areas) => ({ nodes: ['p-1', 'p-2', 'p-3'].map(programme), relationships: [], signals: [], areas });
const draw = (s) => drawAreas(s, layoutScenario(s));
const classesOf = (el) => (el.attrs.class ?? '').split(' ');
const areaGroups = (layer) => dom.find(layer, (el) => classesOf(el).includes('area'));

test('each Area is drawn in its own colour, or else the next colour of the palette by its place in the list', () => {
  const layer = draw(
    scenario([
      { id: 'a-1', label: 'One', members: ['p-1'] },
      { id: 'a-2', label: 'Two', members: ['p-2'], colour: 'teal' },
      { id: 'a-3', label: 'Three', members: ['p-3'] },
    ]),
  );
  const groups = areaGroups(layer);
  assert.deepEqual(groups.map((g) => g.dataset.area), ['a-1', 'a-2', 'a-3']);
  assert.ok(classesOf(groups[0]).includes(`area-${AREA_COLOURS[0]}`));
  assert.ok(classesOf(groups[1]).includes('area-teal'));
  assert.ok(classesOf(groups[2]).includes(`area-${AREA_COLOURS[2]}`));
});

test('an Area is drawn as one shape: a box per island, joined by corridors', () => {
  const layer = draw(scenario([{ id: 'a-1', label: 'Apart', members: ['p-1', 'p-3'] }, { id: 'a-2', label: 'Together', members: ['p-1', 'p-2'] }]));
  const shapes = (group) => dom.find(group, (el) => classesOf(el).includes('area-shape'));
  assert.deepEqual(areaGroups(layer).map((g) => shapes(g).length), [1, 1]);
  const [apart, together] = areaGroups(layer).map((g) => dom.find(g, (el) => classesOf(el).includes('area-fill'))[0].children.length);
  assert.ok(apart > 2, 'two islands and a corridor');
  assert.equal(together, 1);
});

test("the label tab shows the label, and the description as its tooltip", () => {
  const layer = draw(scenario([{ id: 'a-1', label: 'Fagkontakter', description: 'Ikke forpliktende', members: ['p-1'] }]));
  const [tab] = dom.find(layer, (el) => classesOf(el).includes('area-label'));
  const [title] = dom.find(tab, (el) => el.tag === 'title');
  const [text] = dom.find(tab, (el) => el.tag === 'text');
  assert.equal(dom.textOf(text), 'Fagkontakter');
  assert.equal(dom.textOf(title), 'Ikke forpliktende');
});

test('one label tab per Area, however many islands it has', () => {
  const layer = draw(scenario([{ id: 'a-1', label: 'Apart', members: ['p-1', 'p-3'] }]));
  assert.equal(dom.find(layer, (el) => classesOf(el).includes('area-label')).length, 1);
});

test('the styles give every colour of the palette a tint, for light and dark', () => {
  const css = readFileSync(new URL('../app/styles.css', import.meta.url), 'utf8');
  for (const colour of AREA_COLOURS) {
    assert.match(css, new RegExp(`\\.area-${colour} \\{ --area-tint: var\\(--area-${colour}\\)`), colour);
    assert.match(css, new RegExp(`--area-${colour}: light-dark\\(`), colour);
  }
});

test('without Areas nothing is drawn', () => {
  assert.equal(draw(scenario([])), null);
  assert.equal(draw({ ...scenario([]), areas: undefined }), null);
});
