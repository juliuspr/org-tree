// Selecting several Nodes on the canvas, kept pure so it can be tested
// without a page. A selection is an array of Node ids in the order they were
// selected.

/** Shift-click: add `id` to the selection, or take it out if it is in it. */
export function toggleInSelection(selection, id) {
  return selection.includes(id) ? selection.filter((other) => other !== id) : [...selection, id];
}

/**
 * The ids of the Nodes a Shift-drag box touches. `positions` is the layout's
 * Map of Node id → centre { x, y }; `box` is two corners { x1, y1, x2, y2 }
 * in the same units, in any order; `size` is every Node's { width, height },
 * or a function from a Node's id to its own.
 */
export function nodesInBox(positions, { x1, y1, x2, y2 }, size) {
  const [left, right] = [Math.min(x1, x2), Math.max(x1, x2)];
  const [top, bottom] = [Math.min(y1, y2), Math.max(y1, y2)];
  const sizeOf = typeof size === 'function' ? size : () => size;
  return [...positions]
    .filter(([id, p]) => {
      const { width, height } = sizeOf(id);
      return p.x + width / 2 >= left && p.x - width / 2 <= right && p.y + height / 2 >= top && p.y - height / 2 <= bottom;
    })
    .map(([id]) => id);
}
