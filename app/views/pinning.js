// Pinned positions on the canvas (#9). Dragging a Node moves it and pins
// it; pressing a pinned Node's marker unpins it. Holding Option (Alt) when
// the drag starts leaves the Node where it is and drags a pinned copy of it
// instead (see duplicateNode). Dragging a Node of a selection of several
// moves and pins them all, as one edit; dragging a Node outside the selection
// selects just that Node first. Dragging a Programme group's frame moves
// and pins its Programmes with it (see moveNodes); a Programme in a group can
// still be dragged on its own. A Variant's circle sits in its Programme's box,
// so dragging it drags the Programme (its `data-drag`). Dragging never
// creates Relationships.
//
// Each change goes through the Scenario session, which shows it at once and
// saves the Nodes file (conflicts and refusals are reported by the session).
// Not wired in read-only mode.
import { duplicateNode, moveNodes, programmesOf, unpinNode } from '../model/index.js';
import { isReadOnly } from '../read-only.js';
import { layoutScenario, pinPoints } from '../render/layout.js';

const DRAG_THRESHOLD = 4; // screen pixels before a press becomes a drag

/**
 * Wire dragging and unpinning on `layer` (the viewport group inside `svg`).
 *   viewport        the canvas viewport, for its zoom scale
 *   session         the Scenario session (scenario, commit)
 *   preview(s)      draw the Scenario `s` (a drag in progress, or the session's)
 *   onDuplicate(id) a copy `id` was dropped (e.g. to select it)
 *   selection()     the ids of the selected Nodes
 *   onGrab(id)      a drag of Node `id`, outside the selection, started (to select it)
 * Returns a function that removes the listeners.
 */
export function enablePinning({
  svg,
  layer,
  viewport,
  session,
  preview,
  onDuplicate = () => {},
  selection = () => [],
  onGrab = () => {},
}) {
  if (isReadOnly()) return () => {}; // no server: pins are shown, not changed
  let drag = null;

  function onPointerDown(event) {
    if (event.button !== 0) return;
    const pressed = event.target.closest?.('.node, .group-frame');
    if (!pressed) return;
    const element = pressed.dataset.drag ? (layer.querySelector(`.node[data-id="${pressed.dataset.drag}"]`) ?? pressed) : pressed;
    // A press on a Node never pans the canvas (the viewport skips handled
    // presses); it still reaches the editor, so a click selects as before.
    event.preventDefault();
    const matrix = element.transform.baseVal.consolidate()?.matrix;
    drag = {
      id: element.dataset.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: { x: matrix?.e ?? 0, y: matrix?.f ?? 0 },
      onMarker: Boolean(event.target.closest('.pin-marker')),
      // A Programme group's frame is moved, never copied.
      duplicate: event.altKey && element.classList.contains('node'),
      copy: null, // the copy's id in the preview, once a duplicate drag has started
      position: null,
      moving: null, // { ids, from } once a drag has started: the Nodes dragged and where every Node is drawn
      offset: null, // { x, y } how far they have moved
    };
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.position && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    const { k } = viewport.state;
    drag.position = { x: drag.origin.x + dx / k, y: drag.origin.y + dy / k };
    if (!drag.duplicate && !drag.moving) drag.moving = startMove(drag.id);
    if (drag.duplicate) {
      const { scenario, node } = duplicateNode(session.scenario, drag.id, drag.position);
      if (!node) return;
      // Keep the copy's id through the drag so its element can be found.
      drag.copy ??= node.id;
      preview(withId(scenario, node.id, drag.copy));
      svg.classList.add('duplicating');
    } else {
      drag.offset = { x: dx / k, y: dy / k };
      preview(moveNodes(session.scenario, drag.moving.ids, drag.offset, drag.moving.from));
    }
    const dragged = drag.copy ? [drag.copy] : (drag.moving?.ids ?? []);
    for (const id of dragged) {
      for (const el of elementsMovedWith(id)) el.classList.add('dragging');
    }
  }

  /**
   * The Nodes a drag of `id` moves, the selection or `id` alone, and where
   * every Node is pinned to be drawn where it is now (moveNodes brings a group's Programmes along).
   */
  function startMove(id) {
    const selected = selection();
    if (!selected.includes(id)) onGrab(id);
    const ids = selected.includes(id) ? selected : [id];
    return { ids, from: Object.fromEntries(pinPoints(layoutScenario(session.scenario))) };
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { id, position, moving, offset, onMarker, duplicate } = drag;
    drag = null;
    svg.classList.remove('duplicating');
    if (position && duplicate) {
      const { scenario, node } = duplicateNode(session.scenario, id, position);
      if (!node) return preview(session.scenario);
      session.commit(scenario);
      onDuplicate(node.id);
    } else if (offset) session.commit(moveNodes(session.scenario, moving.ids, offset, moving.from));
    else if (onMarker) session.commit(unpinNode(session.scenario, id));
  }

  function onPointerCancel(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const moved = drag.position;
    drag = null;
    svg.classList.remove('duplicating');
    if (moved) preview(session.scenario);
  }

  /** The drawn Node or frame `id`, and for a group the Programmes in it. */
  function elementsMovedWith(id) {
    const ids = new Set([id, ...programmesOf(session.scenario, id).map((n) => n.id)]);
    return [...layer.querySelectorAll('.node, .group-frame')].filter((el) => ids.has(el.dataset.id));
  }

  svg.classList.add('editable');
  layer.addEventListener('pointerdown', onPointerDown);
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerCancel);

  return () => {
    svg.classList.remove('editable', 'duplicating');
    layer.removeEventListener('pointerdown', onPointerDown);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', onPointerUp);
    removeEventListener('pointercancel', onPointerCancel);
  };
}

/** The Scenario with Node `from` renamed to id `to`. */
function withId(scenario, from, to) {
  return { ...scenario, nodes: scenario.nodes.map((n) => (n.id === from ? { ...n, id: to } : n)) };
}
