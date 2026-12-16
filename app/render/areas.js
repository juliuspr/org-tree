// Draws the Areas (docs/adr/0007-areas-are-not-nodes.md): each island of an
// Area's outline (area-outline.js) as a translucent shape in the Area's tint,
// and one label tab on its topmost island, whose tooltip is the description.
// The renderer puts this layer above the bands and behind everything else.
import { s } from '../dom.js';
import { AREA_COLOURS } from '../model/index.js';
import { AREA_PADDING, areaOutlines } from './area-outline.js';

const TAB_HEIGHT = 18;
const TAB_INSET = AREA_PADDING; // from the island's left edge, clear of its rounded corner

/** The Area layer for `scenario` drawn with `layout`, or null when it has no Areas. */
export function drawAreas(scenario, layout) {
  const areas = scenario.areas ?? [];
  if (areas.length === 0) return null;
  const outlines = areaOutlines(layout, areas);
  return s(
    'g',
    { class: 'areas' },
    ...areas.map((area, index) => drawArea(area, colourOf(area, index), outlines[index])),
  );
}

/** An Area's tint: its own colour, or (none, or not in the palette) the palette's next one by its place in the list. */
function colourOf(area, index) {
  return AREA_COLOURS.includes(area.colour) ? area.colour : AREA_COLOURS[index % AREA_COLOURS.length];
}

function drawArea(area, colour, { islands, label }) {
  const members = Array.isArray(area.members) ? area.members : [];
  return s(
    'g',
    { class: `area area-${colour}`, 'data-area': area.id, 'data-members': members.join(' ') },
    ...islands.map(drawIsland),
    label && drawLabel(area, label),
  );
}

/**
 * One island: its edges first, then its fill over them, in a group the
 * styles make translucent as a whole. The fill hides the edges inside the
 * island, so only its outline shows, and overlapping boxes don't darken.
 */
function drawIsland({ boxes, joints }) {
  const rect = ({ x, y, width, height }, rx) => s('rect', { x, y, width, height, rx });
  return s(
    'g',
    { class: 'area-island' },
    s('g', { class: 'area-edge' }, ...boxes.map((box) => rect(box, AREA_PADDING))),
    s('g', { class: 'area-fill' }, ...boxes.map((box) => rect(box, AREA_PADDING)), ...joints.map((box) => rect(box, 0))),
  );
}

/** The label tab, standing on the island's top edge at its left. */
function drawLabel(area, { x, y }) {
  const text = String(area.label ?? '');
  const width = text.length * 6.4 + 16;
  const description = typeof area.description === 'string' && area.description.trim() !== '' ? area.description : text;
  return s(
    'g',
    { class: 'area-label', transform: `translate(${x + TAB_INSET},${y - TAB_HEIGHT + 2})`, 'data-area': area.id },
    s('title', {}, description),
    s('rect', { width, height: TAB_HEIGHT, rx: 6 }),
    s('text', { x: 8, y: TAB_HEIGHT / 2, 'dominant-baseline': 'middle' }, text),
  );
}
