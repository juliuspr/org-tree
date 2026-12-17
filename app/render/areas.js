// Draws the Areas (docs/adr/0007-areas-are-not-nodes.md) like the bands: each
// Area's outline (area-outline.js) as one translucent shape in the Area's tint
// with a dashed edge, and its label above the topmost island, whose tooltip is
// the description. The renderer puts this layer above the bands and behind
// everything else.
import { s } from '../dom.js';
import { areaColour, membersOfArea } from '../model/index.js';
import { areaOutlines } from './area-outline.js';

const RADIUS = 12; // an island's corners, as a band's
const LABEL_HEIGHT = 16;
const LABEL_INSET = 12; // from the island's left edge, as a band's label

/** The Area layer for `scenario` drawn with `layout`, or null when it has no Areas. */
export function drawAreas(scenario, layout) {
  const areas = scenario.areas ?? [];
  if (areas.length === 0) return null;
  const outlines = areaOutlines(layout, areas);
  return s(
    'g',
    { class: 'areas' },
    ...areas.map((area, index) => drawArea(area, areaColour(area, index), outlines[index])),
  );
}

function drawArea(area, colour, { islands, corridors, label }) {
  const members = membersOfArea(area);
  return s(
    'g',
    { class: `area area-${colour}`, 'data-area': area.id, 'data-members': members.join(' ') },
    islands.length > 0 && drawShape(islands, corridors),
    label && drawLabel(area, label),
  );
}

/**
 * The islands and corridors as one shape: their edges first, then their fill
 * over them, in a group the styles make translucent as a whole. The fill hides
 * the edges inside the shape, so only its outline shows, and overlapping boxes
 * don't darken.
 */
function drawShape(islands, corridors) {
  const rects = () => [
    ...islands.map(({ box: { x, y, width, height } }) => s('rect', { x, y, width, height, rx: RADIUS })),
    ...corridors.map(({ x, y, width, height }) => s('rect', { x, y, width, height })),
  ];
  return s('g', { class: 'area-shape' }, s('g', { class: 'area-edge' }, ...rects()), s('g', { class: 'area-fill' }, ...rects()));
}

/** The label, above the island's top edge at its left, as a band's; the clear box behind it takes the pointer. */
function drawLabel(area, { x, y }) {
  const text = String(area.label ?? '');
  const width = text.length * 7.5;
  const description = typeof area.description === 'string' && area.description.trim() !== '' ? area.description : text;
  return s(
    'g',
    { class: 'area-label', transform: `translate(${x + LABEL_INSET},${y - LABEL_HEIGHT - 2})`, 'data-area': area.id },
    s('title', {}, description),
    s('rect', { width, height: LABEL_HEIGHT }),
    s('text', { y: LABEL_HEIGHT / 2, 'dominant-baseline': 'middle' }, text),
  );
}
