// Focus on one Node (hovering it, or selecting it): the Node, its neighbours
// (model neighboursOf) and the Lines and arrows between them are
// highlighted, everything else is dimmed. Arrows of types toggled off are
// drawn for the focused Node anyway. Focusing a Body or Unit with members
// also marks its leaders. Pathways are never dimmed. Areas are dimmed while a
// Node is focused or a Pathway is drawn, except those containing the focused Node.
//
// Focus works with classes and data attributes the renderer puts on the
// drawing (`data-neighbours` on Nodes and frames, `data-from` and `data-to`
// on Lines and arrows, `data-members` on Areas), so it needs no redraw and
// works in read-only mode too.

const FOCUS_CLASSES = ['focus-node', 'focus-neighbour', 'focus-leader', 'focus-rel'];
const DRAWN = (id) => `.node[data-id="${CSS.escape(id)}"], .group-frame[data-id="${CSS.escape(id)}"]`;

/** Focus the Node `id` in the drawn `layer` (null clears the focus). */
export function focusNode(layer, id) {
  const canvas = layer.ownerSVGElement ?? layer;
  for (const el of layer.querySelectorAll(FOCUS_CLASSES.map((c) => `.${c}`).join(', '))) el.classList.remove(...FOCUS_CLASSES);
  const node = id ? layer.querySelector(DRAWN(id)) : null;
  canvas.classList.toggle('focus', Boolean(node));
  dimAreas(layer, node ? id : null);
  if (!node) return;

  node.classList.add('focus-node');
  const ids = (name) => (node.getAttribute(name) ?? '').split(' ').filter(Boolean);
  for (const other of ids('data-neighbours')) {
    for (const el of layer.querySelectorAll(DRAWN(other))) el.classList.add('focus-neighbour');
  }
  for (const other of ids('data-leaders')) layer.querySelector(DRAWN(other))?.classList.add('focus-leader');
  const end = CSS.escape(id);
  for (const el of layer.querySelectorAll(`[data-from="${end}"], [data-to="${end}"]`)) el.classList.add('focus-rel');
}

/**
 * Dim the Areas (render/areas.js) like uninvolved Nodes while a Node is
 * focused (`id`) or a Pathway is drawn, except those containing that Node.
 */
function dimAreas(layer, id) {
  const pathway = Boolean(layer.querySelector('.pathways'));
  for (const area of layer.querySelectorAll('.area')) {
    const involved = id !== null && (area.getAttribute('data-members') ?? '').split(' ').includes(id);
    area.classList.toggle('dimmed', (id !== null || pathway) && !involved);
  }
}

/**
 * Focus the Node under the pointer; otherwise focus the selected Node
 * (`selected()` returns its id or null). Returns a function that stops.
 */
export function followFocus(svg, layer, selected) {
  let hovered = null;
  const over = (event) => {
    const id = event.target.closest?.('.node, .group-frame')?.getAttribute('data-id') ?? null;
    if (id === hovered) return;
    hovered = id;
    focusNode(layer, id ?? selected());
  };
  const leave = () => {
    if (hovered === null) return;
    hovered = null;
    focusNode(layer, selected());
  };
  svg.addEventListener('pointerover', over);
  svg.addEventListener('pointerleave', leave);
  return () => {
    svg.removeEventListener('pointerover', over);
    svg.removeEventListener('pointerleave', leave);
  };
}
