// areaOutlines: the shape drawn for each Area, from the layout. Each member's
// box is padded; members whose padded boxes touch or overlap make one island,
// members far apart make several. The label sits at the top left of the
// topmost island. Areas never move a Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxSize, layoutScenario } from './helpers/layout.js';

// Loaded after the helper, which lets Node resolve the layout's import of d3-hierarchy.
const { AREA_PADDING, areaOutlines } = await import('../app/render/area-outline.js');

const scenario = (nodes, areas, relationships = []) => ({ nodes, relationships, signals: [], areas });
const programme = (id, extra = {}) => ({ id, kind: 'programme', name: id, programmeType: 'BA', ...extra });
const area = (members, id = 'a-1') => ({ id, label: id, members });

/** The box drawn for `id`, from the layout: { x, y, width, height } with x, y its top left. */
function drawn(layout, id) {
  const { x, y } = layout.positions.get(id);
  const { width, height } = boxSize(layout, id);
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function padded(box, by = AREA_PADDING) {
  return { x: box.x - by, y: box.y - by, width: box.width + 2 * by, height: box.height + 2 * by };
}

function contains(outer, inner) {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function outlines(s) {
  const layout = layoutScenario(s);
  return { layout, outlines: areaOutlines(layout, s.areas) };
}

test('the padding is about 10 units', () => {
  assert.ok(AREA_PADDING >= 8 && AREA_PADDING <= 14);
});

test('an Area of one Node is one island: its box, padded, with the label at its top left', () => {
  const s = scenario([{ id: 'n-rector', kind: 'role', name: 'Rektor' }], [area(['n-rector'])]);
  const { layout, outlines: [outline] } = outlines(s);
  const box = padded(drawn(layout, 'n-rector'));
  assert.equal(outline.id, 'a-1');
  assert.equal(outline.islands.length, 1);
  assert.deepEqual(outline.islands[0].boxes, [box]);
  assert.deepEqual(outline.label, { x: box.x, y: box.y });
});

test('Areas never move a Node', () => {
  const nodes = [programme('n-a'), programme('n-b'), { id: 'n-rector', kind: 'role', name: 'Rektor' }];
  const before = layoutScenario(scenario(nodes, []));
  const after = layoutScenario(scenario(nodes, [area(['n-a', 'n-rector'])]));
  assert.deepEqual([...after.positions], [...before.positions]);
});

test('neighbours in a band make one island', () => {
  const s = scenario([programme('n-a'), programme('n-b'), programme('n-c')], [area(['n-a', 'n-b'])]);
  const { outlines: [outline] } = outlines(s);
  assert.equal(outline.islands.length, 1);
  assert.deepEqual(outline.islands[0].members, ['n-a', 'n-b']);
});

test("neighbours' boxes are joined across the seam between them, within both boxes", () => {
  const s = scenario([programme('n-a'), programme('n-b')], [area(['n-a', 'n-b'])]);
  const { outlines: [outline] } = outlines(s);
  const [a, b] = outline.islands[0].boxes;
  const [joint] = outline.islands[0].joints;
  const seam = a.x + a.width;
  assert.ok(joint.x < seam && seam < joint.x + joint.width);
  assert.ok(joint.x >= a.x && joint.x + joint.width <= b.x + b.width);
  assert.ok(joint.y >= Math.max(a.y, b.y) && joint.y + joint.height <= Math.min(a.y + a.height, b.y + b.height));
});

test('members with a non-member between them make separate islands, labelled on the leftmost', () => {
  const s = scenario([programme('n-a'), programme('n-b'), programme('n-c')], [area(['n-a', 'n-c'])]);
  const { layout, outlines: [outline] } = outlines(s);
  assert.deepEqual(outline.islands.map((i) => i.members), [['n-a'], ['n-c']]);
  const left = padded(drawn(layout, 'n-a'));
  assert.deepEqual(outline.label, { x: left.x, y: left.y });
});

test('the label sits on the topmost island', () => {
  const s = scenario(
    [programme('n-ba'), { id: 'n-rector', kind: 'role', name: 'Rektor' }, { id: 'n-students', kind: 'stakeholder', name: 'Studenter' }],
    [area(['n-ba', 'n-students'])],
  );
  const { layout, outlines: [outline] } = outlines(s);
  assert.equal(outline.islands.length, 2);
  const top = padded(drawn(layout, 'n-students'));
  assert.deepEqual(outline.label, { x: top.x, y: top.y });
});

test('a Programme with Variants is outlined at its full height, around its Variants', () => {
  const variants = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'].map((id) => ({ id, kind: 'variant', name: id, programme: 'n-a' }));
  const s = scenario([programme('n-a'), ...variants], [area(['n-a'])]);
  const { layout, outlines: [outline] } = outlines(s);
  const [box] = outline.islands[0].boxes;
  for (const id of ['n-a', ...variants.map((v) => v.id)]) assert.ok(contains(box, drawn(layout, id)), id);
});

test('a Programme group is outlined around its frame and its Programmes', () => {
  const s = scenario(
    [{ id: 'g', kind: 'programme_group', name: 'Kirkemusikk' }, programme('n-a', { group: 'g' }), programme('n-b', { group: 'g' })],
    [area(['g'])],
  );
  const { layout, outlines: [outline] } = outlines(s);
  const [box] = outline.islands[0].boxes;
  assert.deepEqual(box, padded(layout.frames.get('g')));
  for (const id of ['n-a', 'n-b']) assert.ok(contains(box, drawn(layout, id)), id);
});

test('an Area whose members are not drawn has no islands and no label', () => {
  const { outlines: [outline] } = outlines(scenario([], [area(['n-gone'])]));
  assert.deepEqual(outline.islands, []);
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

test("no member's padded box covers a Node that is not a member, except what is drawn inside it or around it", () => {
  const layout = layoutScenario(every);
  const ids = [...layout.positions.keys()];
  for (const member of ids.filter((id) => layout.kinds.get(id) !== 'variant')) {
    const [outline] = areaOutlines(layout, [area([member])]);
    const [box] = outline.islands[0].boxes;
    for (const other of ids.filter((id) => id !== member)) {
      const [mine, theirs] = [drawn(layout, member), drawn(layout, other)];
      if (contains(mine, theirs) || contains(theirs, mine)) continue; // a frame and its Programmes, a Programme and its Variants
      assert.ok(!overlaps(box, theirs), `${member}'s outline covers ${other}`);
    }
  }
});
