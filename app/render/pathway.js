// Draws a Pathway over the laid-out Scenario: one numbered arrow per Hop,
// Off-structure Hops drawn distinctly, the Entry point and End point marked
// and the outcome shown at the End point. Knows nothing about editing.
//
// Used by renderScenario (view.pathways) and meant to be reused to play a
// Pathway Hop by Hop: `shown` limits how many Hops are drawn and `current`
// highlights one.
import { s } from '../dom.js';
import { classifyHops, endPoint, entryPoint } from '../model/index.js';
import { t } from '../strings.js';
import { boxSize, toEdge } from './layout.js';

/**
 * Build the SVG group for `pathway` (a Pathway object from the Scenario).
 * `layout` is the Scenario's layout (render/layout.js): Hops to a Programme
 * group end at its frame's edge.
 * Options:
 *   shown    how many Hops to draw, from the first (default: all)
 *   current  index of a Hop to highlight (default: none)
 *   variant  0, 1, …: a second Pathway drawn at the same time gets its own
 *            colour and bends the other way, so two can be compared
 * Returns the group, or null if the Pathway has no Hops.
 */
export function drawPathway(scenario, layout, pathway, { shown = Infinity, current = null, variant = 0 } = {}) {
  const { positions } = layout;
  const size = (id) => boxSize(layout, id);
  const hops = classifyHops(scenario, pathway);
  if (hops.length === 0) return null;
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const name = (id) => byId.get(id)?.name ?? id;

  const arrows = s('g', { class: 'hops' });
  const badges = s('g', { class: 'hop-badges' });
  const seen = new Map(); // pair of Nodes → Hops drawn so far, to fan them out
  for (const hop of hops.slice(0, Math.max(0, shown))) {
    const a = positions.get(hop.from);
    const b = positions.get(hop.to);
    if (!a || !b) continue;
    const pair = [hop.from, hop.to].sort().join(' ');
    const n = seen.get(pair) ?? 0;
    seen.set(pair, n + 1);
    const side = variant % 2 ? -1 : 1;
    const bend = side * (44 + 20 * n + 14 * variant) * (hop.from < hop.to ? 1 : -1);
    const { d, mid } = hop.from === hop.to ? loop(a, size(hop.from)) : curve(a, b, bend, size(hop.from), size(hop.to));
    const classes = ['hop', hop.offStructure ? 'hop-off' : 'hop-on', hop.index === current ? 'hop-current' : ''];
    const title = [
      `${t('pathway.hop', { n: hop.index + 1 })}: ${name(hop.from)} → ${name(hop.to)}`,
      hop.channel || t('pathway.noChannel'),
      hop.offStructure ? t('pathway.offStructure') : null,
      hop.note,
    ]
      .filter(Boolean)
      .join(' · ');
    arrows.append(
      s(
        'g',
        { class: classes.join(' ').trim(), 'data-hop': hop.index },
        s('title', {}, title),
        s('path', { class: 'hop-path', d, 'marker-end': `url(#hop-arrow-${hop.offStructure ? 'off' : 'on'})` }),
      ),
    );
    badges.append(
      s(
        'g',
        { class: classes.join(' ').trim(), transform: `translate(${mid.x},${mid.y})` },
        s('title', {}, title),
        s('circle', { r: 10 }),
        s('text', { 'dominant-baseline': 'central' }, String(hop.index + 1)),
      ),
    );
  }

  const ends = s('g', { class: 'pathway-ends' });
  const entry = positions.get(entryPoint(pathway));
  if (entry) ends.append(endTag(entry, size(entryPoint(pathway)), -1, t('pathway.entry'), 'pathway-entry'));
  const end = positions.get(endPoint(pathway));
  if (end && shown >= hops.length) {
    const label = t(`outcome.${pathway.outcome}`);
    ends.append(endTag(end, size(endPoint(pathway)), 1, label, `pathway-end outcome-${pathway.outcome}`));
  }

  return s('g', { class: `pathway pathway-variant-${variant}`, 'data-pathway': pathway.id }, arrows, badges, ends);
}

/**
 * Draw several Pathways together (e.g. "as it is" and "as intended"), each
 * `{ pathway, shown?, current? }`, the n-th as variant n. Returns one group
 * holding the shared arrowheads and every Pathway, or null if none has Hops.
 */
export function drawPathways(scenario, layout, specs) {
  const drawn = specs
    .map(({ pathway, ...options }, variant) => pathway && drawPathway(scenario, layout, pathway, { ...options, variant }))
    .filter(Boolean);
  return drawn.length === 0 ? null : s('g', { class: 'pathways' }, hopMarkers(), ...drawn);
}

/** A tag above (side -1) or below (side 1) a Node, or a Programme group's frame, of `size`. */
function endTag(centre, size, side, label, className) {
  const width = label.length * 6.6 + 18;
  const y = centre.y + side * (size.height / 2 + 13);
  return s(
    'g',
    { class: className, transform: `translate(${centre.x},${y})` },
    s('rect', { x: -width / 2, y: -10, width, height: 20, rx: 10 }),
    s('text', { 'dominant-baseline': 'central' }, label),
  );
}

function hopMarkers() {
  return s(
    'defs',
    {},
    ...['on', 'off'].map((kind) =>
      s(
        'marker',
        {
          id: `hop-arrow-${kind}`,
          class: `hop-arrow hop-${kind}`,
          viewBox: '0 0 10 10',
          refX: 9,
          refY: 5,
          markerWidth: 6,
          markerHeight: 6,
          orient: 'auto-start-reverse',
        },
        s('path', { d: 'M0,0 L10,5 L0,10 z' }),
      ),
    ),
  );
}

/** A quadratic curve between two centres, bent by `bend`, trimmed to the edges of boxes of `sizeA` and `sizeB`. */
function curve(a, b, bend, sizeA, sizeB) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const control = { x: (a.x + b.x) / 2 - (dy / length) * bend, y: (a.y + b.y) / 2 + (dx / length) * bend };
  const start = toEdge(a, sizeA, control, 3);
  const end = toEdge(b, sizeB, control, 3);
  const mid = { x: (start.x + 2 * control.x + end.x) / 4, y: (start.y + 2 * control.y + end.y) / 4 };
  return { d: `M${start.x},${start.y} Q${control.x},${control.y} ${end.x},${end.y}`, mid };
}

/** A Hop that stays at one Node (or frame) of `size`: a small loop off its right side. */
function loop({ x, y }, size) {
  const r = x + size.width / 2;
  return { d: `M${r},${y - 10} C${r + 40},${y - 30} ${r + 40},${y + 30} ${r},${y + 10}`, mid: { x: r + 30, y } };
}
