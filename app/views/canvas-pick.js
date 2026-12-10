// Click-to-pick: let the user choose Nodes by clicking them on the canvas.
// Used to choose a Relationship's other end, and meant to be reused to record
// a Pathway's Hops (pick Nodes one after another with `repeat`).
//
// While picking, a banner says what to click; clicks on Nodes go to `onPick`
// instead of selecting them; panning and zooming still work; Escape or the
// banner's button ends picking. Only one pick runs at a time: starting a new
// one ends the previous one.
import { h } from '../dom.js';
import { t } from '../strings.js';

const CLICK_SLOP = 4; // px the pointer may move and still count as a click

let active = null;

/**
 * @param {SVGSVGElement} svg  the canvas; Nodes carry data-id
 * @param {{
 *   message: string,                  what to click, shown in the banner
 *   onPick: (id: string) => void,     a Node was clicked
 *   onEnd?: (reason: 'picked'|'cancelled'|'done') => void,
 *   accept?: (id: string) => boolean, ignore clicks on Nodes this rejects
 *   repeat?: boolean,                 keep picking after each pick until Done
 *   host?: Element,                   where the banner goes (default: the canvas's parent)
 * }} options
 * Returns { stop(), setMessage(text) }.
 */
export function pickNode(svg, { message, onPick, onEnd, accept = () => true, repeat = false, host = svg.parentElement }) {
  active?.stop('cancelled');

  const text = h('span', {}, message);
  const button = h('button', { type: 'button' }, repeat ? t('pick.done') : t('pick.cancel'));
  const banner = h('div', { class: 'pick-banner', role: 'status' }, text, button);
  button.addEventListener('click', () => stop(repeat ? 'done' : 'cancelled'));
  host.append(banner);
  svg.classList.add('picking');

  // Panning captures the pointer, so the click target is not reliable:
  // remember the Node under the pointer when it went down, and ignore drags.
  let down = null;
  const onPointerDown = (event) => {
    down = { id: event.target.closest?.('[data-id]')?.dataset.id ?? null, x: event.clientX, y: event.clientY };
  };
  const onClick = (event) => {
    event.stopImmediatePropagation(); // don't let the click select anything
    const pressed = down;
    down = null;
    if (!pressed?.id || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > CLICK_SLOP) return;
    if (!accept(pressed.id)) return;
    if (!repeat) stop('picked');
    onPick(pressed.id);
  };
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    event.stopImmediatePropagation();
    stop(repeat ? 'done' : 'cancelled');
  };
  svg.addEventListener('pointerdown', onPointerDown, true);
  svg.addEventListener('click', onClick, true);
  addEventListener('keydown', onKey, true);

  function stop(reason = 'cancelled') {
    if (active !== handle) return;
    active = null;
    svg.removeEventListener('pointerdown', onPointerDown, true);
    svg.removeEventListener('click', onClick, true);
    removeEventListener('keydown', onKey, true);
    svg.classList.remove('picking');
    banner.remove();
    onEnd?.(reason);
  }

  const handle = {
    stop,
    setMessage(next) {
      text.textContent = next;
    },
  };
  active = handle;
  return handle;
}

/** End the pick in progress, if any (e.g. when presentation mode starts). */
export function cancelPick() {
  active?.stop('cancelled');
}
