// Draws the Areas (docs/adr/0007-areas-are-not-nodes.md) like the bands: each
// Area's outline (area-outline.js) as one translucent shape in the Area's tint
// with a dashed edge and rounded corners, and its label above its top left,
// whose tooltip is the description. The renderer puts this layer above the bands and behind
// everything else.
import { s } from '../dom.js';
import { areaColour, membersOfArea } from '../model/index.js';
import { areaOutlines } from './area-outline.js';

const RADIUS = 12; // the shape's outer corners, as a band's
const INNER_RADIUS = 6; // where it steps inwards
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

function drawArea(area, colour, { loops, label }) {
  const members = membersOfArea(area);
  return s(
    'g',
    { class: `area area-${colour}`, 'data-area': area.id, 'data-members': members.join(' ') },
    loops.length > 0 && s('path', { class: 'area-shape', d: loops.map(roundedPath).join(' ') }),
    label && drawLabel(area, label),
  );
}

/**
 * A loop of corners (clockwise on screen) as a closed path, each corner
 * rounded: an outer one by RADIUS, an inner one by INNER_RADIUS, either at
 * most half its shorter side.
 */
function roundedPath(loop) {
  const at = (k) => loop[(k + loop.length) % loop.length];
  const toward = (from, to, by) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    return { x: from.x + ((to.x - from.x) / length) * by, y: from.y + ((to.y - from.y) / length) * by };
  };
  const turns = loop.map((corner, k) => {
    const [before, after] = [at(k - 1), at(k + 1)];
    const outer = (corner.x - before.x) * (after.y - corner.y) - (corner.y - before.y) * (after.x - corner.x) > 0;
    const shorter = Math.min(Math.hypot(corner.x - before.x, corner.y - before.y), Math.hypot(after.x - corner.x, after.y - corner.y));
    const r = Math.min(outer ? RADIUS : INNER_RADIUS, shorter / 2);
    return { corner, into: toward(corner, before, r), out: toward(corner, after, r) };
  });
  const point = ({ x, y }) => `${x},${y}`;
  return `M${point(turns[0].out)} ${turns
    .slice(1)
    .concat(turns[0])
    .map(({ corner, into, out }) => `L${point(into)} Q${point(corner)} ${point(out)}`)
    .join(' ')} Z`;
}

/** The label, above the shape's top edge at its left, as a band's; the clear box behind it takes the pointer. */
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
