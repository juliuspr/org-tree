// A legend of the Relationship types that also toggles each one on and off
// (types the UI leaves out, such as Appoints, are not listed). Hiding works with a class on the
// canvas (`hide-<type>`), so it survives every redraw. The choice is kept for
// the rest of the visit, across Scenarios and reloads (in the tab's
// sessionStorage, so a new tab starts with only Line and Membership shown), as is whether
// the box is collapsed. Show all and Show none switch every listed type at
// once. While any type is hidden the heading counts what is shown, so a
// collapsed box never hides that.
import { h, s } from '../dom.js';
import { RELATIONSHIP_TYPES, isShownRelationshipType } from '../model/index.js';
import { t } from '../strings.js';

const STORAGE_KEY = 'org-tree.relationshipToggles';

/** The types shown when the tab has no choice saved; the rest start hidden. */
const SHOWN_AT_FIRST = new Set(['line', 'membership']);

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
    const saved = JSON.parse(storage()?.getItem(STORAGE_KEY) ?? 'null');
    if (saved) return { hidden: new Set(saved.hidden ?? []), collapsed: saved.collapsed === true };
  } catch {
    // Unreadable: start as a new tab does.
  }
  return { hidden: new Set(RELATIONSHIP_TYPES.filter((type) => isShownRelationshipType(type) && !SHOWN_AT_FIRST.has(type))), collapsed: false };
}

const { hidden, collapsed: wasCollapsed } = load();
let collapsed = wasCollapsed;

function save() {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify({ hidden: [...hidden], collapsed }));
  } catch {
    // Full or refused: the choice still holds until the tab reloads.
  }
}

/** Build the legend for `svg`. Returns the element to place over the canvas. */
export function relationshipToggles(svg) {
  const types = RELATIONSHIP_TYPES.filter(isShownRelationshipType);
  const summary = h('summary');
  const apply = () => {
    for (const type of RELATIONSHIP_TYPES) svg.classList.toggle(`hide-${type}`, hidden.has(type));
    const shown = types.filter((type) => !hidden.has(type)).length;
    summary.textContent =
      shown === types.length ? t('canvas.relationshipTypes') : t('canvas.relationshipTypesCount', { shown, total: types.length });
  };
  apply();

  const swatch = (type) =>
    s(
      'svg',
      { class: `rel-swatch-line rel-${type}`, width: 28, height: 10, 'aria-hidden': 'true' },
      s('line', { class: 'rel-path', x1: 1, y1: 5, x2: 27, y2: 5 }),
    );

  const boxes = new Map(); // type → its checkbox
  const rows = types.map((type) => {
    const box = h('input', { type: 'checkbox', checked: !hidden.has(type) });
    boxes.set(type, box);
    box.addEventListener('change', () => {
      if (box.checked) hidden.delete(type);
      else hidden.add(type);
      apply();
      save();
    });
    return h('li', {}, h('label', { class: 'toggle-row' }, box, swatch(type), t(`relationship.${type}`)));
  });

  const showAll = (on) => {
    for (const type of types) {
      if (on) hidden.delete(type);
      else hidden.add(type);
      boxes.get(type).checked = on;
    }
    apply();
    save();
  };

  const element = h(
    'details',
    { class: 'relationship-toggles', open: !collapsed },
    summary,
    h(
      'fieldset',
      {},
      h('legend', { class: 'visually-hidden' }, t('canvas.relationshipTypes')),
      h(
        'div',
        { class: 'toggle-all' },
        h('button', { type: 'button', onclick: () => showAll(true) }, t('canvas.showAll')),
        h('button', { type: 'button', onclick: () => showAll(false) }, t('canvas.showNone')),
      ),
      h('ul', {}, ...rows),
    ),
  );
  element.addEventListener('toggle', () => {
    collapsed = !element.open;
    save();
  });
  return element;
}
