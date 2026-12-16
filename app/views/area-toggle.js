// The "Areas" toggle beside the Relationships legend: shows or hides every
// Area on the canvas (docs/adr/0007-areas-are-not-nodes.md). Hiding works
// with a class on the canvas (`hide-areas`), so it survives every redraw.
// Areas are shown at first; the choice is kept for the rest of the visit,
// across Scenarios and reloads, in the tab's sessionStorage, like the
// legend's (relationship-toggles.js).
import { h } from '../dom.js';
import { t } from '../strings.js';

const STORAGE_KEY = 'org-tree.areaToggle';

/** The tab's sessionStorage, or null where there is none (or it refuses). */
function storage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function load() {
  try {
    return JSON.parse(storage()?.getItem(STORAGE_KEY) ?? 'null')?.shown !== false;
  } catch {
    return true; // unreadable: Areas shown
  }
}

let shown = load();

function save() {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify({ shown }));
  } catch {
    // Full or refused: the choice still holds until the tab reloads.
  }
}

/** Build the toggle for `svg`. Returns the element to place beside the Relationships legend. */
export function areaToggle(svg) {
  const apply = () => svg.classList.toggle('hide-areas', !shown);
  apply();
  const box = h('input', { type: 'checkbox', checked: shown });
  box.addEventListener('change', () => {
    shown = box.checked;
    apply();
    save();
  });
  return h('label', { class: 'area-toggle toggle-row' }, box, t('canvas.areas'));
}
