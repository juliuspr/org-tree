// layoutScenario (#40): below the tree, unpinned Programmes sit in their band,
// then unpinned Courses in a row of their own, then unpinned Course parts, so
// a shared Course part's Part of arrows fan out upwards to its Courses.
// Pinned Nodes stay where they are pinned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutScenario } from './helpers/layout.js';

const scenario = (nodes, relationships = []) => ({ nodes, relationships, signals: [] });
const tree = [
  { id: 'n-rector', kind: 'role', name: 'Rektor' },
  { id: 'n-dean', kind: 'role', name: 'Dekan' },
];
const line = [{ id: 'r-line', type: 'line', from: 'n-dean', to: 'n-rector' }];

test('unpinned Courses sit in a row below the Programme band, and Course parts in a row below that', () => {
  const { positions } = layoutScenario(
    scenario(
      [
        ...tree,
        { id: 'n-forum', kind: 'course_part', name: 'Forum og interpretasjon' },
        { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
        { id: 'n-ba', kind: 'programme', name: 'Utøving', programmeType: 'BA' },
        { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO14' },
        { id: 'n-orkester', kind: 'course_part', name: 'Orkester' },
      ],
      line,
    ),
  );
  const y = (id) => positions.get(id).y;
  const treeBottom = Math.max(y('n-rector'), y('n-dean'));
  assert.ok(y('n-ba') > treeBottom, 'the Programme band is below the tree');
  assert.ok(y('n-utho11') > y('n-ba'), 'Courses are below the Programmes');
  assert.equal(y('n-utho14'), y('n-utho11'), 'Courses share a row');
  assert.ok(y('n-forum') > y('n-utho11'), 'Course parts are below the Courses');
  assert.equal(y('n-orkester'), y('n-forum'), 'Course parts share a row');
  // Rows do not overlap: each is at least a Node's height below the one above.
  assert.ok(y('n-utho11') - y('n-ba') >= 60);
  assert.ok(y('n-forum') - y('n-utho11') >= 60);
});

test('within a row, Courses and Course parts follow file order', () => {
  const { positions } = layoutScenario(
    scenario([
      ...tree,
      { id: 'n-c2', kind: 'course', name: 'B' },
      { id: 'n-c1', kind: 'course', name: 'A' },
      { id: 'n-p2', kind: 'course_part', name: 'D' },
      { id: 'n-p1', kind: 'course_part', name: 'C' },
    ]),
  );
  const x = (id) => positions.get(id).x;
  assert.ok(x('n-c2') < x('n-c1'));
  assert.ok(x('n-p2') < x('n-p1'));
});

test('without Programmes, the Course row is still below the tree and above the Course parts', () => {
  const { positions } = layoutScenario(
    scenario(
      [...tree, { id: 'n-forum', kind: 'course_part', name: 'Forum' }, { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I' }],
      line,
    ),
  );
  const y = (id) => positions.get(id).y;
  assert.ok(y('n-utho11') > Math.max(y('n-rector'), y('n-dean')));
  assert.ok(y('n-forum') > y('n-utho11'));
});

test('pinned Courses and Course parts stay where they are pinned and leave their rows', () => {
  const { positions } = layoutScenario(
    scenario([
      ...tree,
      { id: 'n-ba', kind: 'programme', name: 'Utøving', programmeType: 'BA' },
      { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', position: { x: -400, y: -300 } },
      { id: 'n-utho14', kind: 'course', name: 'Hovedinstrument I' },
      { id: 'n-forum', kind: 'course_part', name: 'Forum', position: { x: 900, y: 20 } },
      { id: 'n-orkester', kind: 'course_part', name: 'Orkester' },
    ]),
  );
  assert.deepEqual(positions.get('n-utho11'), { x: -400, y: -300 });
  assert.deepEqual(positions.get('n-forum'), { x: 900, y: 20 });
  const y = (id) => positions.get(id).y;
  assert.ok(y('n-utho14') > y('n-ba'));
  assert.ok(y('n-orkester') > y('n-utho14'));
});
