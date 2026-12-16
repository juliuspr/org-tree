// layoutScenario: a Programme with Variants is a taller box, and its Variants
// are small circles in the lower part of it, in file order, wrapping onto a
// new row after seven. A Variant is always drawn there, pinned or not, and
// there is no row of Variants below the Programme band.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxSize, layoutScenario, pinPoint } from './helpers/layout.js';

const scenario = (nodes) => ({ nodes, relationships: [], signals: [] });
const tree = [{ id: 'n-rector', kind: 'role', name: 'Rektor' }];
const programmes = [
  { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
  { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
];
const variant = (id, programme, extra = {}) => ({ id, kind: 'variant', name: id, programme, ...extra });

/** Whether the box of `inner` lies within the box of `outer`. */
function inside(layout, inner, outer) {
  const [a, b] = [layout.positions.get(inner), layout.positions.get(outer)];
  const [sa, sb] = [boxSize(layout, inner), boxSize(layout, outer)];
  return (
    a.x - sa.width / 2 >= b.x - sb.width / 2 &&
    a.x + sa.width / 2 <= b.x + sb.width / 2 &&
    a.y - sa.height / 2 >= b.y - sb.height / 2 &&
    a.y + sa.height / 2 <= b.y + sb.height / 2
  );
}

test('a Programme with Variants is taller than one without, and their tops line up', () => {
  const layout = layoutScenario(scenario([...tree, ...programmes, variant('n-slagverk', 'n-bukl')]));
  const [bukl, bamp] = [boxSize(layout, 'n-bukl'), boxSize(layout, 'n-bamp')];
  assert.ok(bukl.height > bamp.height);
  assert.equal(bukl.width, bamp.width);
  const top = (id) => layout.positions.get(id).y - boxSize(layout, id).height / 2;
  assert.equal(top('n-bukl'), top('n-bamp'));
});

test('Variants are small circles in the lower part of their Programme, below its header', () => {
  const layout = layoutScenario(scenario([...tree, ...programmes, variant('n-slagverk', 'n-bukl'), variant('n-orgel', 'n-bamp')]));
  for (const [v, p] of [['n-slagverk', 'n-bukl'], ['n-orgel', 'n-bamp']]) {
    assert.ok(inside(layout, v, p), `${v} is inside ${p}`);
    const { width, height } = boxSize(layout, v);
    assert.equal(width, height);
    assert.ok(width < 30);
    const header = layout.positions.get(p).y - boxSize(layout, p).height / 2 + 60;
    assert.ok(layout.positions.get(v).y - height / 2 >= header, `${v} is below the header`);
  }
});

test("one Programme's Variants are in file order, left to right, wrapping onto a second row after seven", () => {
  const ids = Array.from({ length: 11 }, (_, i) => `n-v${i}`);
  const layout = layoutScenario(scenario([...tree, ...programmes, ...ids.map((id) => variant(id, 'n-bukl'))]));
  const p = (id) => layout.positions.get(id);
  for (let i = 1; i < 7; i++) assert.ok(p(ids[i]).x > p(ids[i - 1]).x && p(ids[i]).y === p(ids[0]).y);
  assert.ok(p(ids[7]).y > p(ids[0]).y, 'the eighth starts a new row');
  for (const id of ids) assert.ok(inside(layout, id, 'n-bukl'), `${id} is inside`);
  const one = layoutScenario(scenario([...tree, ...programmes, variant('n-a', 'n-bukl')]));
  assert.ok(boxSize(layout, 'n-bukl').height > boxSize(one, 'n-bukl').height, 'two rows make a taller box');
});

test('a Variant follows its pinned Programme and ignores a position of its own', () => {
  const layout = layoutScenario(
    scenario([
      ...tree,
      { ...programmes[0], position: { x: -500, y: 40 } },
      variant('n-slagverk', 'n-bukl', { position: { x: 900, y: 900 } }),
    ]),
  );
  assert.ok(inside(layout, 'n-slagverk', 'n-bukl'));
});

test("a pinned Programme with Variants grows downwards: its pin is its header's centre, and it keeps its top", () => {
  const layout = layoutScenario(scenario([...tree, { ...programmes[0], position: { x: -500, y: 40 } }, variant('n-slagverk', 'n-bukl')]));
  const top = layout.positions.get('n-bukl').y - boxSize(layout, 'n-bukl').height / 2;
  assert.equal(top, 40 - 30);
  assert.deepEqual(pinPoint(layout, 'n-bukl'), { x: -500, y: 40 });
});

test("pinning a Programme at its pin point draws it where it was: dragging it doesn't make it jump", () => {
  const before = layoutScenario(scenario([...tree, ...programmes, variant('n-slagverk', 'n-bukl')]));
  const pinned = layoutScenario(
    scenario([...tree, { ...programmes[0], position: pinPoint(before, 'n-bukl') }, programmes[1], variant('n-slagverk', 'n-bukl')]),
  );
  assert.equal(pinned.positions.get('n-bukl').y, before.positions.get('n-bukl').y);
  assert.deepEqual(pinPoint(before, 'n-bamp'), before.positions.get('n-bamp'), 'a Node box is pinned at its centre');
});

test('there is no row of Variants: Courses sit in the first row below the Programme band', () => {
  const layout = layoutScenario(
    scenario([...tree, ...programmes, variant('n-slagverk', 'n-bukl'), { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I' }]),
  );
  assert.deepEqual(layout.rows.map((r) => r.kind), ['course']);
  const bottom = layout.programmeBand.y + layout.programmeBand.height;
  assert.ok(layout.positions.get('n-bukl').y + boxSize(layout, 'n-bukl').height / 2 <= bottom, 'the band holds the taller box');
  assert.ok(layout.positions.get('n-utho11').y > bottom);
});

test("a Programme group's frame holds its taller Programme", () => {
  const layout = layoutScenario(
    scenario([
      ...tree,
      { id: 'n-g', kind: 'programme_group', name: 'Utøving' },
      { ...programmes[0], group: 'n-g' },
      variant('n-slagverk', 'n-bukl'),
    ]),
  );
  assert.ok(inside(layout, 'n-bukl', 'n-g'));
});
