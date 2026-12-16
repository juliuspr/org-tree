// arrangeNodes pins each Node at its `pin`, when the layout gives one: a
// Programme made taller by its Variants is pinned at its header's centre, so
// arranging moves it by the offset and no further.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeNodes } from '../app/model/index.js';

test('arranging a Node drawn away from its pin point moves its pin by the same offset', () => {
  const file = { nodes: [{ id: 'a', kind: 'programme', name: 'A' }, { id: 'b', kind: 'programme', name: 'B' }] };
  const drawn = {
    a: { x: 0, y: 14, width: 168, height: 88, pin: { x: 0, y: 0 } },
    b: { x: 300, y: 50, width: 168, height: 60 },
  };
  const arranged = arrangeNodes(file, ['a', 'b'], 'top', drawn);
  const at = (id) => arranged.nodes.find((n) => n.id === id).position;
  assert.deepEqual(at('a'), { x: 0, y: 0 }, 'the highest top stays');
  assert.deepEqual(at('b'), { x: 300, y: 0 }, "b moves up to a's top, at -30");
});
