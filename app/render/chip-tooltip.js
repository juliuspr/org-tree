// The name of the Variant under the pointer, in a tooltip drawn by the page
// above its circle: Orca's browser does not show SVG `title` tooltips.
import { h } from '../dom.js';

/**
 * Show the full name (`data-name`) of the Variant circle under the pointer
 * over `svg`, in an element added to `wrap` (positioned, around `svg`).
 * Returns a function that stops.
 */
export function followChipTooltip(svg, wrap) {
  const tip = h('div', { class: 'chip-tooltip', role: 'tooltip', hidden: true });
  wrap.append(tip);
  const hide = () => {
    tip.hidden = true;
  };
  const over = (event) => {
    const chip = event.target.closest?.('.variant-chip');
    if (!chip) return hide();
    const box = chip.getBoundingClientRect();
    const origin = wrap.getBoundingClientRect();
    tip.textContent = chip.dataset.name;
    tip.style.left = `${box.left + box.width / 2 - origin.left}px`;
    tip.style.top = `${box.top - origin.top}px`;
    tip.hidden = false;
  };
  svg.addEventListener('pointerover', over);
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('pointerdown', hide);
  svg.addEventListener('wheel', hide, { passive: true });
  return () => {
    svg.removeEventListener('pointerover', over);
    svg.removeEventListener('pointerleave', hide);
    svg.removeEventListener('pointerdown', hide);
    svg.removeEventListener('wheel', hide);
    tip.remove();
  };
}
