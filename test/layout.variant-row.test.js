// layoutScenario (#43): unpinned Variants sit in a row of their own between
// the Programme band and the Courses, ordered by their Programme, so each
// Programme's Variants sit together. Pinned Variants stay where they are pinned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutScenario } from './helpers/layout.js';

const scenario = (nodes) => ({ nodes, relationships: [], signals: [] });
const tree = [{ id: 'n-rector', kind: 'role', name: 'Rektor' }];
const programmes = [
  { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
  { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
];

test('unpinned Variants sit in a row between the Programmes and the Courses, above the Course parts', () => {
  const { positions } = layoutScenario(
    scenario([
      ...tree,
      { id: 'n-forum', kind: 'course_part', name: 'Forum' },
      { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I' },
      ...programmes,
      { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl' },
      { id: 'n-orgel', kind: 'variant', name: 'Orgel', programme: 'n-bamp' },
    ]),
  );
  const y = (id) => positions.get(id).y;
  assert.ok(y('n-bukl') > y('n-rector'), 'the Programme band is below the tree');
  assert.ok(y('n-slagverk') - y('n-bukl') >= 60, 'Variants are a row below the Programmes');
  assert.equal(y('n-orgel'), y('n-slagverk'), 'Variants share a row');
  assert.ok(y('n-utho11') - y('n-slagverk') >= 60, 'Courses are a row below the Variants');
  assert.ok(y('n-forum') > y('n-utho11'), 'Course parts are below the Courses');
});

test('within their row, Variants are ordered by their Programme, then file order', () => {
  const { positions } = layoutScenario(
    scenario([
      ...tree,
      ...programmes,
      { id: 'n-orgel', kind: 'variant', name: 'Orgel', programme: 'n-bamp' },
      { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl' },
      { id: 'n-sang', kind: 'variant', name: 'Sang', programme: 'n-bamp' },
      { id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bukl' },
    ]),
  );
  const order = ['n-orgel', 'n-slagverk', 'n-sang', 'n-klaver'].sort((a, b) => positions.get(a).x - positions.get(b).x);
  assert.deepEqual(order, ['n-slagverk', 'n-klaver', 'n-orgel', 'n-sang']);
});

test('pinned Variants stay where they are pinned and leave their row', () => {
  const { positions } = layoutScenario(
    scenario([
      ...tree,
      ...programmes,
      { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl', position: { x: -500, y: 40 } },
      { id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bukl' },
      { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I' },
    ]),
  );
  assert.deepEqual(positions.get('n-slagverk'), { x: -500, y: 40 });
  const y = (id) => positions.get(id).y;
  assert.ok(y('n-klaver') > y('n-bukl'));
  assert.ok(y('n-utho11') > y('n-klaver'));
});
