// Pinned positions on the canvas (#9). Dragging a Node moves it and pins
// it; pressing a pinned Node's marker unpins it. Dragging only moves and
// pins: it never creates Relationships.
//
// Each change rewrites the Nodes file through `save`, one at a time, using
// the version token of the last successful save.
import { writePinnedNodesFile } from '../api.js';
import { pinNode, unpinNode } from '../model/index.js';
import { isReadOnly } from '../read-only.js';
import { t } from '../strings.js';

const DRAG_THRESHOLD = 4; // screen pixels before a press becomes a drag

/**
 * Wire dragging and unpinning on `layer` (the viewport group inside `svg`).
 *   viewport        the canvas viewport, for its zoom scale
 *   scenarioId      the Scenario being edited
 *   nodesFile()     the current { version, content } of the Nodes file
 *   setNodesFile(f) store a changed { version, content } and redraw it
 *   preview(id, p)  redraw with Node `id` shown at p (or as stored if p is null)
 *   reload()        fetch the Scenario again (after a conflict)
 *   report(text)    show a message to the editor
 * Returns a function that removes the listeners.
 */
export function enablePinning({ svg, layer, viewport, scenarioId, nodesFile, setNodesFile, preview, reload, report }) {
  if (isReadOnly()) return () => {}; // no server: pins are shown, not changed
  let drag = null;
  let saving = Promise.resolve();

  function onPointerDown(event) {
    if (event.button !== 0) return;
    const element = event.target.closest?.('.node');
    if (!element) return;
    event.stopPropagation(); // a press on a Node never pans the canvas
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
    preview(drag.id, drag.position);
    nodeElement(drag.id)?.classList.add('dragging');
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { id, position, onMarker } = drag;
    drag = null;
    if (position) {
      swallowNextClick();
      change((content) => pinNode(content, id, position));
    } else if (onMarker) {
      change((content) => unpinNode(content, id));
    }
  }

  function onPointerCancel(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const moved = drag.position;
    drag = null;
    if (moved) preview(null, null);
  }

  /** Apply `edit` to the Nodes file, show it at once, then save it. */
  function change(edit) {
    saving = saving.then(async () => {
      const before = nodesFile();
      const content = edit(before.content);
      setNodesFile({ version: before.version, content });
      try {
        const { version } = await writePinnedNodesFile(scenarioId, content, before.version);
        setNodesFile({ version, content: nodesFile().content });
      } catch (error) {
        if (error.status === 409) {
          report(t('pin.conflict'));
          await reload();
        } else {
          setNodesFile(before);
          const details = error.errors?.map((e) => e.message ?? e).join(' ');
          report(t('pin.saveFailed', { message: details || error.message }));
        }
      }
    });
  }

  function nodeElement(id) {
    return [...layer.querySelectorAll('.node')].find((el) => el.dataset.id === id);
  }

  // After a drag the browser still fires a click; don't let it select anything.
  function swallowNextClick() {
    const swallow = (event) => event.stopPropagation();
    svg.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => svg.removeEventListener('click', swallow, { capture: true }), 0);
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

/** The Scenario with Node `id` shown at `position` (for drawing a drag in progress). */
export function withPreviewPosition(scenario, id, position) {
  if (!id || !position) return scenario;
  return { ...scenario, nodes: scenario.nodes.map((n) => (n.id === id ? { ...n, position } : n)) };
}
