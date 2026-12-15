// Draws a Scenario as SVG. Knows nothing about editing: it takes a Scenario
// and view state and fills an SVG group, so it could be swapped for a
// heavier diagram library later without touching data or model.
import { s } from '../dom.js';
import { t } from '../strings.js';
import { focusNode } from './focus.js';
import { groupDecorations } from './groups.js';
import { arrowCurve } from './geometry.js';
import { boxSize, FRAME_TITLE, layoutScenario, NODE_HEIGHT, NODE_WIDTH } from './layout.js';
import { RELATIONSHIP_TYPES, findPathway, neighboursOf, isGroupAndOwnProgramme, isShownRelationshipType, nodeType } from '../model/index.js';
import { typeTone } from './type-tone.js';
import { drawPathways } from './pathway.js';

const W = NODE_WIDTH;
const H = NODE_HEIGHT;

/**
 * Draw `scenario` into the SVG group `layer`, replacing its contents.
 * `view` is view state: `selected` is the id of the selected Node, if any
 * (it is focused, see render/focus.js); `selection` the ids of all selected Nodes, if
 * several are (all are highlighted; defaults to `selected`);
 * `pathways` lists Pathways to draw over the tree as [{ id, shown?, current? }]
 * (see render/pathway.js).
 * Returns the layout used, so callers can find Node positions.
 */
export function renderScenario(layer, scenario, view = {}) {
  const layout = layoutScenario(scenario);
  const byId = new Map(scenario.nodes.map((n) => [n.id, n]));

  const lines = s('g', { class: 'lines' });
  for (const { from, to } of layout.links) {
    lines.append(s('path', { class: 'rel rel-line', 'data-from': from, 'data-to': to, d: elbow(layout.positions.get(from), layout.positions.get(to)) }));
  }
  const { overlays, labels } = drawOverlays(scenario, layout, byId);

  const groups = groupDecorations(scenario, { width: W, height: H });
  const nodes = s('g', { class: 'nodes' });
  const selection = new Set(view.selection ?? (view.selected ? [view.selected] : []));
  const neighbours = (id) => [...neighboursOf(scenario, id)].join(' ');
  for (const [id, { x, y }] of layout.positions) {
    if (byId.get(id).kind === 'programme_group') continue; // drawn as a frame
    nodes.append(drawNode(scenario, byId.get(id), x, y, { selected: selection.has(id), group: groups.get(id), neighbours: neighbours(id) }));
  }
  const frames = drawFrames(layout.frames, byId, selection, neighbours);

  // Pathways (#10): view.pathways is [{ id, shown?, current? }], drawn over the Nodes.
  const pathways = view.pathways?.length
    ? drawPathways(
        scenario,
        layout,
        view.pathways.map(({ id, ...options }) => ({ pathway: findPathway(scenario, id)?.pathway, ...options })),
      )
    : null;

  layer.replaceChildren(
    ...[
      arrowheads(),
      drawBand(layout.band, 'stakeholder-band', t('canvas.stakeholders')),
      drawBand(layout.programmeBand, 'programme-band', t('canvas.programmes')),
      ...layout.rows.map(({ kind, band }) => drawBand(band, `${kind.replaceAll('_', '-')}-band`, t(`canvas.rows.${kind}`))),
      frames,
      lines,
      overlays,
      nodes,
      labels,
      pathways,
    ].filter(Boolean),
  );
  focusNode(layer, view.selected ?? null);
  return layout;
}

/** A Line from the top of the lower Node to the bottom of the Node above it. */
function elbow(child, parent) {
  const top = child.y - H / 2;
  const bottom = parent.y + H / 2;
  const mid = (top + bottom) / 2;
  return `M${child.x},${top} V${mid} H${parent.x} V${bottom}`;
}

/**
 * The secondary Relationships (everything except Line), drawn over the tree
 * as gently curved arrows, one class per type (`rel rel-<type>`) so each type
 * has its own style and can be hidden with a class on the canvas. Types the
 * UI leaves out (isShownRelationshipType) are not drawn. Returns
 * { overlays, labels }; the labels go above the Nodes so they stay readable.
 */
function drawOverlays(scenario, layout, byId) {
  const { positions } = layout;
  const group = s('g', { class: 'overlays' });
  const labels = s('g', { class: 'overlays overlay-labels' }); // drawn above the Nodes
  const seen = new Map(); // pair of Nodes → how many drawn so far, to fan them out
  for (const r of scenario.relationships ?? []) {
    if (r.type === 'line' || r.from === r.to || !isShownRelationshipType(r.type)) continue;
    const a = positions.get(r.from);
    const b = positions.get(r.to);
    if (!a || !b) continue;
    const pair = [r.from, r.to].sort().join(' ');
    const n = seen.get(pair) ?? 0;
    seen.set(pair, n + 1);
    const bend = (n % 2 ? -1 : 1) * (28 + 22 * Math.floor(n / 2)) * (r.from < r.to ? 1 : -1);
    const nested = isGroupAndOwnProgramme(byId, r.from, r.to);
    const { d, mid } = curve(a, b, bend, boxSize(layout, r.from), boxSize(layout, r.to), nested);
    const label = r.type === 'membership' && r.function ? t(`function.${r.function}`) : null;
    group.append(
      s(
        'g',
        { class: `rel rel-${r.type}`, 'data-relationship': r.id, 'data-from': r.from, 'data-to': r.to },
        s('title', {}, describe(r, byId)),
        s('path', { class: 'rel-hit', d }),
        s('path', { class: 'rel-path', d, 'marker-end': `url(#arrow-${r.type})` }),
      ),
    );
    if (label) {
      labels.append(
        s('text', { class: `rel-label rel-${r.type}`, 'data-from': r.from, 'data-to': r.to, x: mid.x, y: mid.y, 'dominant-baseline': 'middle' }, label),
      );
    }
  }
  return { overlays: group, labels };
}

function describe(r, byId) {
  const name = (id) => byId.get(id)?.name ?? id;
  const parts = [t(`relationship.${r.type}`), `${name(r.from)} → ${name(r.to)}`];
  if (r.function) parts.push(t(`function.${r.function}`));
  if (r.note) parts.push(r.note);
  return parts.join(' · ');
}

/**
 * A quadratic curve between two Node centres, bent sideways by `bend` px and
 * trimmed to the edges of the boxes `sizeA` and `sizeB` (a Node, or a
 * Programme group's frame) so the arrowhead is visible. `nested`: the boxes
 * are a frame and one of its own Programmes.
 */
function curve(a, b, bend, sizeA, sizeB, nested) {
  const { start, control, end, mid } = arrowCurve(a, sizeA, b, sizeB, bend, { nested });
  return { d: `M${start.x},${start.y} Q${control.x},${control.y} ${end.x},${end.y}`, mid };
}

/** One arrowhead marker per secondary type, coloured by CSS. */
function arrowheads() {
  return s(
    'defs',
    {},
    ...RELATIONSHIP_TYPES.filter((type) => type !== 'line').map((type) =>
      s(
        'marker',
        {
          id: `arrow-${type}`,
          class: `arrow rel-${type}`,
          viewBox: '0 0 10 10',
          refX: 9,
          refY: 5,
          markerWidth: 7,
          markerHeight: 7,
          orient: 'auto-start-reverse',
        },
        s('path', { d: 'M0,0 L10,5 L0,10 z' }),
      ),
    ),
  );
}

/** A band Nodes outside the tree sit in: Stakeholders above it, Programmes, Variants, Courses and Course parts below. */
function drawBand(band, className, label) {
  if (!band) return null;
  return s(
    'g',
    { class: className },
    s('rect', { x: band.x, y: band.y, width: band.width, height: band.height, rx: 12 }),
    s('text', { x: band.x + 12, y: band.y - 8 }, label),
  );
}

/**
 * Each Programme group as a labelled frame behind its Programmes (`frames`
 * from the layout). The frame is centred on the group's position, so it can
 * be dragged like a Node; only its edge and title strip take the pointer, so
 * the canvas still pans and its Programmes are still clicked inside it.
 */
function drawFrames(frames, byId, selection, neighbours) {
  const layer = s('g', { class: 'group-frames' });
  const filled = new Set([...byId.values()].filter((n) => n.kind === 'programme' && n.group).map((n) => n.group));
  for (const [id, frame] of frames) {
    const group = byId.get(id);
    const { width: w, height: h } = frame;
    const [left, top] = [-w / 2, -h / 2];
    layer.append(
      s(
        'g',
        {
          class: `group-frame${filled.has(id) ? '' : ' empty'}${selection.has(id) ? ' selected' : ''}`,
          transform: `translate(${frame.x + w / 2},${frame.y + h / 2})`,
          'data-id': id,
          'data-neighbours': neighbours(id),
        },
        s('title', {}, `${t('kind.programme_group')}: ${group.name}`),
        s('rect', { class: 'frame-body', x: left, y: top, width: w, height: h, rx: 10 }),
        s('rect', { class: 'frame-edge', x: left, y: top, width: w, height: h, rx: 10 }),
        s('path', { class: 'frame-strip', d: `M${left},${top + FRAME_TITLE} V${top + 10} q0,-10 10,-10 H${left + w - 10} q10,0 10,10 V${top + FRAME_TITLE} Z` }),
        s('text', { class: 'frame-name', x: left + 10, y: top + FRAME_TITLE / 2, 'dominant-baseline': 'middle' }, truncate(String(group.name ?? ''), Math.max(4, Math.floor((w - 20) / 7)))),
      ),
    );
  }
  return layer;
}

function drawNode(scenario, node, x, y, { selected = false, group, neighbours } = {}) {
  const kindLabel = t(`kind.${node.kind}`);
  const tag = nodeType(scenario, node);
  const title = tag ? `${kindLabel} (${tag}): ${node.name}` : `${kindLabel}: ${node.name}`;
  return s(
    'g',
    {
      class: `node node-${node.kind}${selected ? ' selected' : ''}${node.position ? ' pinned' : ''}`,
      transform: `translate(${x},${y})`,
      'data-id': node.id,
      'data-neighbours': neighbours,
      ...group?.attrs,
    },
    s('title', {}, [title, ...(group?.title ?? [])].join('\n')),
    SHAPES[node.kind]?.() ?? SHAPES.role(),
    s('text', { class: 'node-name', y: tag ? 6 : 0, 'dominant-baseline': 'middle' }, truncate(String(node.name ?? ''), 22)),
    s('text', { class: 'node-kind', y: H / 2 - 9, 'dominant-baseline': 'middle' }, kindLabel),
    tag && typeTag(tag, typeTone(scenario, node)),
    ...(group?.badges ?? []),
    node.position && pinMarker(),
  );
}

/** Marks a pinned Node (one with a stored position) at its bottom-right corner. */
function pinMarker() {
  return s(
    'g',
    { class: 'pin-marker edit-only', transform: `translate(${W / 2 - 4},${H / 2 - 4})` },
    s('title', {}, t('pin.marker')),
    s('circle', { r: 8 }),
    s('circle', { class: 'pin-head', r: 3 }),
  );
}

// One distinct shape per Node kind, centred on 0,0.
const SHAPES = {
  role: () => s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H, rx: 8 }),
  unit: () =>
    s(
      'g',
      {},
      s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H }),
      s('rect', { class: 'shape-inner', x: -W / 2 + 4, y: -H / 2 + 4, width: W - 8, height: H - 8 }),
    ),
  body: () => s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H, rx: H / 2 }),
  stakeholder: () => {
    const cut = 14;
    const [l, r, top, bottom] = [-W / 2, W / 2, -H / 2, H / 2];
    const points = [
      [l + cut, top], [r - cut, top], [r, 0], [r - cut, bottom], [l + cut, bottom], [l, 0],
    ];
    return s('polygon', { class: 'shape', points: points.map((p) => p.join(',')).join(' ') });
  },
  // A folded corner, like a document: a Programme is something offered, not a group or position.
  programme: () => {
    const fold = 14;
    const [l, r, top, bottom] = [-W / 2, W / 2, -H / 2, H / 2];
    return s(
      'g',
      {},
      s('polygon', { class: 'shape', points: `${l},${top} ${r - fold},${top} ${r},${top + fold} ${r},${bottom} ${l},${bottom}` }),
      s('polyline', { class: 'shape-inner', points: `${r - fold},${top} ${r - fold},${top + fold} ${r},${top + fold}` }),
    );
  },
  // A Programme's document folded at the other corner: one slice of a Programme.
  variant: () => {
    const fold = 14;
    const [l, r, top, bottom] = [-W / 2, W / 2, -H / 2, H / 2];
    return s(
      'g',
      {},
      s('polygon', { class: 'shape', points: `${l + fold},${top} ${r},${top} ${r},${bottom} ${l},${bottom} ${l},${top + fold}` }),
      s('polyline', { class: 'shape-inner', points: `${l + fold},${top} ${l + fold},${top + fold} ${l},${top + fold}` }),
    );
  },
  // A bound book: a spine down the left edge.
  course: () =>
    s(
      'g',
      {},
      s('rect', { class: 'shape', x: -W / 2, y: -H / 2, width: W, height: H, rx: 3 }),
      s('line', { class: 'shape-inner', x1: -W / 2 + 8, y1: -H / 2, x2: -W / 2 + 8, y2: H / 2 }),
    ),
  // A piece with its corners cut off: part of something larger, shared by many Courses.
  course_part: () => {
    const cut = 9;
    const [l, r, top, bottom] = [-W / 2, W / 2, -H / 2, H / 2];
    const points = [
      [l + cut, top], [r - cut, top], [r, top + cut], [r, bottom - cut], [r - cut, bottom], [l + cut, bottom], [l, bottom - cut], [l, top + cut],
    ];
    return s('polygon', { class: 'shape', points: points.map((p) => p.join(',')).join(' ') });
  },
};

// `tone` colours a type from the Scenario's list (see type-tone.js); null keeps the kind's colour.
function typeTag(type, tone) {
  const label = truncate(String(type), 16);
  const width = label.length * 6.4 + 14;
  return s(
    'g',
    { class: `node-type${tone ? ' listed' : ''}`, style: tone && `--type-hue: ${tone.hue}; --type-shade: ${tone.shade}`, transform: `translate(0,${-H / 2 + 12})` },
    s('rect', { x: -width / 2, y: -8, width, height: 16, rx: 8 }),
    s('text', { 'dominant-baseline': 'middle' }, label),
  );
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
