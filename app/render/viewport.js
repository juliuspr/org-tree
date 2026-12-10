// Pan and zoom for an SVG canvas. Drag the background to pan, use the
// wheel (or pinch on a trackpad) to zoom around the pointer.
// The transform is applied to `layer`, a <g> inside `svg`.

const MIN_SCALE = 0.1;
const MAX_SCALE = 4;
const FIT_PADDING = 40;

export function createViewport(svg, layer) {
  let state = { x: 0, y: 0, k: 1 };

  const apply = () => layer.setAttribute('transform', `translate(${state.x},${state.y}) scale(${state.k})`);
  const clamp = (k) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, k));

  /** Zoom by `factor` keeping the screen point (px, py) fixed. */
  function zoomAt(factor, px, py) {
    const k = clamp(state.k * factor);
    const ratio = k / state.k;
    state = { x: px - (px - state.x) * ratio, y: py - (py - state.y) * ratio, k };
    apply();
  }

  function localPoint(event) {
    const rect = svg.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  function onWheel(event) {
    event.preventDefault();
    const [px, py] = localPoint(event);
    zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002)), px, py);
  }

  let drag = null;
  function onPointerDown(event) {
    if (event.button !== 0 || event.defaultPrevented) return; // e.g. a Node drag took it
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, from: { ...state } };
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('panning');
  }
  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    state = { ...drag.from, x: drag.from.x + event.clientX - drag.startX, y: drag.from.y + event.clientY - drag.startY };
    apply();
  }
  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    svg.classList.remove('panning');
  }

  svg.addEventListener('wheel', onWheel, { passive: false });
  svg.addEventListener('pointerdown', onPointerDown);
  svg.addEventListener('pointermove', onPointerMove);
  svg.addEventListener('pointerup', onPointerUp);
  svg.addEventListener('pointercancel', onPointerUp);

  return {
    /** Scale and centre so all content is visible. */
    fit() {
      const box = layer.getBBox();
      const { width, height } = svg.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || width === 0) return;
      const k = clamp(
        Math.min((width - 2 * FIT_PADDING) / box.width, (height - 2 * FIT_PADDING) / box.height, 1.5),
      );
      state = {
        k,
        x: width / 2 - (box.x + box.width / 2) * k,
        y: height / 2 - (box.y + box.height / 2) * k,
      };
      apply();
    },
    zoomIn() {
      const { width, height } = svg.getBoundingClientRect();
      zoomAt(1.25, width / 2, height / 2);
    },
    zoomOut() {
      const { width, height } = svg.getBoundingClientRect();
      zoomAt(0.8, width / 2, height / 2);
    },
    /** The point on the canvas (in layer units) at the centre of the view. */
    centre() {
      const { width, height } = svg.getBoundingClientRect();
      return { x: (width / 2 - state.x) / state.k, y: (height / 2 - state.y) / state.k };
    },
    /** Current { x, y, k }, e.g. to keep the view across reloads. */
    get state() {
      return { ...state };
    },
    set state(next) {
      state = { ...next };
      apply();
    },
    destroy() {
      svg.removeEventListener('wheel', onWheel);
      svg.removeEventListener('pointerdown', onPointerDown);
      svg.removeEventListener('pointermove', onPointerMove);
      svg.removeEventListener('pointerup', onPointerUp);
      svg.removeEventListener('pointercancel', onPointerUp);
    },
  };
}
