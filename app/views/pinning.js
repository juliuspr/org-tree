// Pinned positions on the canvas (#9). Dragging a Node moves it and pins
// it; pressing a pinned Node's marker unpins it. Dragging only moves and
// pins: it never creates Relationships.
//
// Each change goes through the Scenario session, which shows it at once and
// saves the Nodes file (conflicts and refusals are reported by the session).
// Not wired in read-only mode.
import { pinNode, unpinNode } from '../model/index.js';
import { isReadOnly } from '../read-only.js';

const DRAG_THRESHOLD = 4; // screen pixels before a press becomes a drag

/**
 * Wire dragging and unpinning on `layer` (the viewport group inside `svg`).
 *   viewport        the canvas viewport, for its zoom scale
 *   session         the Scenario session (scenario, commit)
 *   preview(s)      draw the Scenario `s` (a drag in progress, or the session's)
 * Returns a function that removes the listeners.
 */
export function enablePinning({ svg, layer, viewport, session, preview }) {
  if (isReadOnly()) return () => {}; // no server: pins are shown, not changed
  let drag = null;

  function onPointerDown(event) {
    if (event.button !== 0) return;
    const element = event.target.closest?.('.node');
    if (!element) return;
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
      position: null,
    };
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.position && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    const { k } = viewport.state;
    drag.position = { x: drag.origin.x + dx / k, y: drag.origin.y + dy / k };
    preview(withPosition(session.scenario, drag.id, drag.position));
    nodeElement(drag.id)?.classList.add('dragging');
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { id, position, onMarker } = drag;
    drag = null;
    if (position) session.commit(pinNode(session.scenario, id, position));
    else if (onMarker) session.commit(unpinNode(session.scenario, id));
  }

  function onPointerCancel(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const moved = drag.position;
    drag = null;
    if (moved) preview(session.scenario);
  }

  function nodeElement(id) {
    return [...layer.querySelectorAll('.node')].find((el) => el.dataset.id === id);
  }

  svg.classList.add('editable');
  layer.addEventListener('pointerdown', onPointerDown);
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerCancel);

  return () => {
    svg.classList.remove('editable');
    layer.removeEventListener('pointerdown', onPointerDown);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', onPointerUp);
    removeEventListener('pointercancel', onPointerCancel);
  };
}

/** The Scenario with Node `id` shown at `position`, for drawing a drag in progress. */
function withPosition(scenario, id, position) {
  return { ...scenario, nodes: scenario.nodes.map((n) => (n.id === id ? { ...n, position } : n)) };
}
