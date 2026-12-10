// Shift-drag on the canvas background draws a box; every Node it touches is
// added to the selection. A plain background drag still pans. Not wired in
// read-only mode; switched off while presenting, as dragging Nodes is.
import { s } from '../dom.js';
import { programmeGroupIds } from '../model/index.js';
import { isReadOnly } from '../read-only.js';
import { layoutScenario, NODE_HEIGHT, NODE_WIDTH } from '../render/layout.js';
import { nodesInBox } from '../selection.js';

/**
 * Wire the box on `svg`.
 *   viewport           the canvas viewport, to turn screen points into canvas units
 *   session            the Scenario session, for where the Nodes are
 *   selection()        the ids of the selected Nodes
 *   setSelection(ids)  select the Nodes `ids`
 * Returns a function that removes the listeners.
 */
export function enableMarquee({ svg, viewport, session, selection, setSelection }) {
  if (isReadOnly()) return () => {};
  let box = null; // { pointerId, start: [x, y], rect } in screen pixels relative to the canvas

  function localPoint(event) {
    const rect = svg.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  function onPointerDown(event) {
    if (event.button !== 0 || !event.shiftKey || event.target.closest?.('.node, .group-frame')) return;
    // Before the viewport sees it (capture), so the canvas doesn't pan.
    event.preventDefault();
    const start = localPoint(event);
    box = { pointerId: event.pointerId, start, rect: s('rect', { class: 'marquee', x: start[0], y: start[1], width: 0, height: 0 }) };
    svg.append(box.rect);
  }

  function onPointerMove(event) {
    if (!box || event.pointerId !== box.pointerId) return;
    const [x, y] = localPoint(event);
    const [sx, sy] = box.start;
    box.rect.setAttribute('x', Math.min(x, sx));
    box.rect.setAttribute('y', Math.min(y, sy));
    box.rect.setAttribute('width', Math.abs(x - sx));
    box.rect.setAttribute('height', Math.abs(y - sy));
  }

  function onPointerUp(event) {
    if (!box || event.pointerId !== box.pointerId) return;
    const [x, y] = localPoint(event);
    const [sx, sy] = box.start;
    box.rect.remove();
    box = null;
    if (event.type === 'pointercancel') return;
    const { x: tx, y: ty, k } = viewport.state;
    const canvas = (px, py) => [(px - tx) / k, (py - ty) / k];
    const [x1, y1] = canvas(sx, sy);
    const [x2, y2] = canvas(x, y);
    // A Programme group is a frame, not a Node box: the box catches its Programmes, not the group.
    const groups = programmeGroupIds(session.scenario.nodes);
    const positions = new Map([...layoutScenario(session.scenario).positions].filter(([id]) => !groups.has(id)));
    const caught = nodesInBox(positions, { x1, y1, x2, y2 }, {
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    });
    if (caught.length > 0) setSelection([...selection(), ...caught]);
  }

  svg.addEventListener('pointerdown', onPointerDown, true);
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerUp);

  return () => {
    box?.rect.remove();
    box = null;
    svg.removeEventListener('pointerdown', onPointerDown, true);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', onPointerUp);
    removeEventListener('pointercancel', onPointerUp);
  };
}
