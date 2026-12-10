// A legend of the Relationship types that also toggles each secondary type
// (everything except Line) on and off. Hiding works with a class on the
// canvas (`hide-<type>`), so it survives every redraw. The choice is kept for
// the rest of the visit, across Scenarios and reloads.
import { h, s } from '../dom.js';
import { RELATIONSHIP_TYPES } from '../model/index.js';
import { t } from '../strings.js';

const hidden = new Set();

/** Build the legend for `svg`. Returns the element to place over the canvas. */
export function relationshipToggles(svg) {
  const apply = () => {
    for (const type of RELATIONSHIP_TYPES) svg.classList.toggle(`hide-${type}`, hidden.has(type));
  };
  apply();

  const swatch = (type) =>
    s(
      'svg',
      { class: `rel-swatch-line rel-${type}`, width: 28, height: 10, 'aria-hidden': 'true' },
      s('line', { class: 'rel-path', x1: 1, y1: 5, x2: 27, y2: 5 }),
    );

  const rows = RELATIONSHIP_TYPES.map((type) => {
    if (type === 'line') {
      return h('li', {}, h('span', { class: 'toggle-row' }, swatch(type), t(`relationship.${type}`)));
    }
    const box = h('input', { type: 'checkbox', checked: !hidden.has(type) });
    box.addEventListener('change', () => {
      if (box.checked) hidden.delete(type);
      else hidden.add(type);
      apply();
    });
    return h('li', {}, h('label', { class: 'toggle-row' }, box, swatch(type), t(`relationship.${type}`)));
  });

  return h(
    'fieldset',
    { class: 'relationship-toggles' },
    h('legend', {}, t('canvas.relationshipTypes')),
    h('ul', {}, ...rows),
  );
}
