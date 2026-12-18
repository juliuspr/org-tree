// areaOutlines: the shape drawn for each Area, from the layout. Each member's
// box is padded; the shape is the smallest stepped shape around them with no
// dents (every row and every column crosses it once), with Nodes that are not
// members bitten out where they reach its edge, and a strip left to join any
// pieces. The label sits at the top left of the shape. Areas never move a Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxSize, GAP_X, layoutScenario } from './helpers/layout.js';

// Loaded after the helper, which lets Node resolve the layout's import of d3-hierarchy.
const { AREA_PADDING, areaOutlines } = await import('../app/render/area-outline.js');

const scenario = (nodes, areas, relationships = []) => ({ nodes, relationships, signals: [], areas });
const programme = (id, extra = {}) => ({ id, kind: 'programme', name: id, programmeType: 'BA', ...extra });
const role = (id, x, y) => ({ id, kind: 'role', name: id, position: { x, y } });
const area = (members, id = 'a-1') => ({ id, label: id, members });

// Pinned roles this far apart are neighbours: their padded boxes touch.
const ACROSS = 196;
const DOWN = 60 + 2 * AREA_PADDING;

/** The box drawn for `id`, from the layout: { x, y, width, height } with x, y its top left. */
function drawn(layout, id) {
  const { x, y } = layout.positions.get(id);
  const { width, height } = boxSize(layout, id);
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function padded(box, by = AREA_PADDING) {
  return { x: box.x - by, y: box.y - by, width: box.width + 2 * by, height: box.height + 2 * by };
}

const centre = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const corners = (box, inset = 1) => [
  { x: box.x + inset, y: box.y + inset },
  { x: box.x + box.width - inset, y: box.y + inset },
  { x: box.x + inset, y: box.y + box.height - inset },
  { x: box.x + box.width - inset, y: box.y + box.height - inset },
];

/** The edges of an outline's loops, each [from, to]. */
const edgesOf = (outline) => outline.loops.flatMap((loop) => loop.map((point, k) => [point, loop[(k + 1) % loop.length]]));

/** Whether `point` is inside the outline (even-odd). */
function inside(outline, { x, y }) {
  let crossings = 0;
  for (const [a, b] of edgesOf(outline)) if (a.x === b.x && a.x > x && Math.min(a.y, b.y) < y && y < Math.max(a.y, b.y)) crossings++;
  return crossings % 2 === 1;
}

/** How many times the line y = `y` (across) or x = `x` (down) crosses the outline's edge. */
function crossingsAcross(outline, y) {
  return edgesOf(outline).filter(([a, b]) => a.x === b.x && Math.min(a.y, b.y) < y && y < Math.max(a.y, b.y)).length;
}
function crossingsDown(outline, x) {
  return edgesOf(outline).filter(([a, b]) => a.y === b.y && Math.min(a.x, b.x) < x && x < Math.max(a.x, b.x)).length;
}

function outlines(s) {
  const layout = layoutScenario(s);
  return { layout, outlines: areaOutlines(layout, s.areas) };
}

function covers(outline, box) {
  return corners(box).every((point) => inside(outline, point));
}

test('the padding is more than half the gap between neighbours in a row, but less than all of it', () => {
  assert.ok(AREA_PADDING > GAP_X / 2 && AREA_PADDING < GAP_X);
});

test('an Area of one Node is its box, padded, with the label at its top left', () => {
  const s = scenario([{ id: 'n-rector', kind: 'role', name: 'Rektor' }], [area(['n-rector'])]);
  const { layout, outlines: [outline] } = outlines(s);
  const box = padded(drawn(layout, 'n-rector'));
  assert.equal(outline.id, 'a-1');
  assert.equal(outline.loops.length, 1);
  assert.deepEqual(
    new Set(outline.loops[0].map(({ x, y }) => `${x},${y}`)),
    new Set(corners(box, 0).map(({ x, y }) => `${x},${y}`)),
  );
  assert.deepEqual(outline.label, { x: box.x, y: box.y });
});

test('Areas never move a Node', () => {
  const nodes = [programme('n-a'), programme('n-b'), { id: 'n-rector', kind: 'role', name: 'Rektor' }];
  const before = layoutScenario(scenario(nodes, []));
  const after = layoutScenario(scenario(nodes, [area(['n-a', 'n-rector'])]));
  assert.deepEqual([...after.positions], [...before.positions]);
});

test('neighbours a little out of line make one plain box: the edge is straight', () => {
  const s = scenario([role('n-a', 0, 0), role('n-b', ACROSS, 6), role('n-c', 2 * ACROSS, -4)], [area(['n-a', 'n-b', 'n-c'])]);
  const { layout, outlines: [outline] } = outlines(s);
  assert.equal(outline.loops.length, 1);
  assert.equal(outline.loops[0].length, 4);
  for (const id of ['n-a', 'n-b', 'n-c']) assert.ok(covers(outline, padded(drawn(layout, id))), id);
});

test('members scattered apart make one stepped shape with no dents', () => {
  const members = [role('n-a', 0, 0), role('n-b', 600, 300), role('n-c', 1200, 0), role('n-d', 300, 600)];
  const s = scenario(members, [area(members.map((m) => m.id))]);
  const { layout, outlines: [outline] } = outlines(s);
  assert.equal(outline.loops.length, 1);
  for (const { id } of members) assert.ok(covers(outline, padded(drawn(layout, id))), id);
  for (let y = -200; y < 800; y += 7) assert.ok(crossingsAcross(outline, y) <= 2, `across at ${y}`);
  for (let x = -200; x < 1400; x += 7) assert.ok(crossingsDown(outline, x) <= 2, `down at ${x}`);
});

test('members sharing no row or column are joined by a step', () => {
  const s = scenario([role('n-a', 0, 0), role('n-b', 2 * ACROSS, 2 * DOWN)], [area(['n-a', 'n-b'])]);
  const { layout, outlines: [outline] } = outlines(s);
  assert.equal(outline.loops.length, 1);
  for (const id of ['n-a', 'n-b']) assert.ok(covers(outline, padded(drawn(layout, id))), id);
});

test('a Node that is not a member is bitten out where it reaches the edge, leaving a strip to join the pieces', () => {
  const s = scenario([programme('n-a'), programme('n-b'), programme('n-c')], [area(['n-a', 'n-c'])]);
  const { layout, outlines: [outline] } = outlines(s);
  assert.equal(outline.loops.length, 1);
  assert.ok(!inside(outline, centre(drawn(layout, 'n-b'))));
  for (const id of ['n-a', 'n-c']) assert.ok(covers(outline, padded(drawn(layout, id))), id);
});

test('a Node that is not a member deep inside the shape stays covered', () => {
  const ring = [];
  for (const [i, j] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) ring.push(role(`n-${i}${j}`, i * ACROSS, j * DOWN));
  const s = scenario([...ring, role('n-middle', ACROSS, DOWN)], [area(ring.map((m) => m.id))]);
  const { layout, outlines: [outline] } = outlines(s);
  assert.equal(outline.loops.length, 1);
  assert.ok(covers(outline, drawn(layout, 'n-middle')));
});

test('the label sits at the top left of the shape', () => {
  const s = scenario(
    [programme('n-ba'), { id: 'n-rector', kind: 'role', name: 'Rektor' }, { id: 'n-students', kind: 'stakeholder', name: 'Studenter' }],
    [area(['n-ba', 'n-students'])],
  );
  const { layout, outlines: [outline] } = outlines(s);
  const top = padded(drawn(layout, 'n-students'));
  assert.equal(outline.label.y, top.y);
  assert.ok(outline.label.x <= top.x);
});

test('members scattered over the tree make one shape', () => {
  const layout = layoutScenario(every);
  const [outline] = areaOutlines(layout, [area(['n-board', 'n-rector', 'n-unit-a', 'n-unit-b', 'n-students', 'p-5'])]);
  assert.equal(outline.loops.length, 1);
  for (const id of ['n-board', 'n-rector', 'n-unit-a', 'n-unit-b', 'n-students', 'p-5']) assert.ok(covers(outline, padded(drawn(layout, id))), id);
});

test('a Programme with Variants is outlined at its full height, around its Variants', () => {
  const variants = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'].map((id) => ({ id, kind: 'variant', name: id, programme: 'n-a' }));
  const s = scenario([programme('n-a'), ...variants], [area(['n-a'])]);
  const { layout, outlines: [outline] } = outlines(s);
  for (const id of ['n-a', ...variants.map((v) => v.id)]) assert.ok(covers(outline, drawn(layout, id)), id);
});

test('a Programme group is outlined around its frame and its Programmes', () => {
  const s = scenario(
    [{ id: 'g', kind: 'programme_group', name: 'Kirkemusikk' }, programme('n-a', { group: 'g' }), programme('n-b', { group: 'g' })],
    [area(['g'])],
  );
  const { layout, outlines: [outline] } = outlines(s);
  assert.ok(covers(outline, padded(layout.frames.get('g'))));
  for (const id of ['n-a', 'n-b']) assert.ok(covers(outline, drawn(layout, id)), id);
});

test('an Area whose members are not drawn has no shape and no label', () => {
  const { outlines: [outline] } = outlines(scenario([], [area(['n-gone'])]));
  assert.deepEqual(outline.loops, []);
  assert.equal(outline.label, null);
});

// A Scenario with every kind of Node, laid out automatically.
const every = scenario(
  [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-dean-a', kind: 'role', name: 'Dekan A' },
    { id: 'n-dean-b', kind: 'role', name: 'Dekan B' },
    { id: 'n-unit-a', kind: 'unit', name: 'Avdeling A' },
    { id: 'n-unit-b', kind: 'unit', name: 'Avdeling B' },
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'n-loose', kind: 'role', name: 'Rådgiver' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
    { id: 'n-staff', kind: 'stakeholder', name: 'Ansatte' },
    { id: 'g-1', kind: 'programme_group', name: 'Kirkemusikk' },
    { id: 'g-2', kind: 'programme_group', name: 'Jazz' },
    { id: 'g-empty', kind: 'programme_group', name: 'Tom' },
    programme('p-1', { group: 'g-1' }),
    programme('p-2', { group: 'g-1' }),
    programme('p-3', { group: 'g-2' }),
    programme('p-4'),
    programme('p-5'),
    ...['v-1', 'v-2', 'v-3'].map((id) => ({ id, kind: 'variant', name: id, programme: 'p-1' })),
    ...['v-4', 'v-5'].map((id) => ({ id, kind: 'variant', name: id, programme: 'p-4' })),
    { id: 'c-1', kind: 'course', name: 'Kurs 1' },
    { id: 'c-2', kind: 'course', name: 'Kurs 2' },
    { id: 'cp-1', kind: 'course_part', name: 'Del 1' },
    { id: 'cp-2', kind: 'course_part', name: 'Del 2' },
  ],
  [],
  [
    { id: 'r-1', type: 'line', from: 'n-dean-a', to: 'n-rector' },
    { id: 'r-2', type: 'line', from: 'n-dean-b', to: 'n-rector' },
    { id: 'r-3', type: 'line', from: 'n-unit-a', to: 'n-dean-a' },
    { id: 'r-4', type: 'line', from: 'n-unit-b', to: 'n-dean-b' },
    { id: 'r-5', type: 'line', from: 'n-board', to: 'n-rector' },
  ],
);

test('an Area of one member covers no Node that is not a member, except what is drawn inside it or around it', () => {
  const layout = layoutScenario(every);
  const ids = [...layout.positions.keys()];
  const contains = (outer, inner) =>
    inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
  for (const member of ids.filter((id) => layout.kinds.get(id) !== 'variant')) {
    const [outline] = areaOutlines(layout, [area([member])]);
    for (const other of ids.filter((id) => id !== member)) {
      const [mine, theirs] = [drawn(layout, member), drawn(layout, other)];
      if (contains(mine, theirs) || contains(theirs, mine)) continue; // a frame and its Programmes, a Programme and its Variants
      assert.ok(!inside(outline, centre(theirs)), `${member}'s outline covers ${other}`);
    }
  }
});
