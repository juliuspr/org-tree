// Areas: labelled outlines around chosen Nodes, kept in areas.json (see
// docs/adr/0007-areas-are-not-nodes.md). Every function is pure: one that
// edits takes a Scenario and returns a new one.
import { AREA_COLOURS } from './constants.js';
import { idsInScenario, newId } from './ids.js';
import { moveNodes } from './positions.js';

/**
 * The tint an Area is drawn in: its own colour, or (none, or not in the
 * palette) the palette's colour at its place `index` in the list.
 */
export function areaColour(area, index) {
  return AREA_COLOURS.includes(area?.colour) ? area.colour : AREA_COLOURS[index % AREA_COLOURS.length];
}

/** The Area `id`, or undefined. */
export function areaById(scenario, id) {
  return (scenario.areas ?? []).find((area) => area.id === id);
}

/** The Areas the Node `nodeId` is in, in file order. */
export function areasContaining(scenario, nodeId) {
  return (scenario.areas ?? []).filter((area) => membersOfArea(area).includes(nodeId));
}

/** Whether `node` can be in an Area: any kind but Variant (it sits in its Programme's box). */
export function canBeInArea(node) {
  return Boolean(node) && node.kind !== 'variant';
}

/** Whether the Node `id` exists in `scenario` and can be in an Area. */
function canJoin(scenario, id) {
  return canBeInArea((scenario.nodes ?? []).find((n) => n.id === id));
}

/**
 * Make an Area labelled `label` of the Nodes `nodeIds` (each once; Variants
 * and unknown ids are left out), in the next default colour: the palette's
 * colour at its place in the list. Returns { scenario, area }.
 */
export function addArea(scenario, nodeIds, label) {
  const areas = scenario.areas ?? [];
  const members = [...new Set(nodeIds)].filter((id) => canJoin(scenario, id));
  const area = {
    id: newId('a', idsInScenario(scenario)),
    label: String(label ?? '').trim(),
    members,
    colour: AREA_COLOURS[areas.length % AREA_COLOURS.length],
  };
  return { scenario: { ...scenario, areas: [...areas, area] }, area };
}

/** Apply `edit` to the Area `id`. */
function editArea(scenario, id, edit) {
  return { ...scenario, areas: (scenario.areas ?? []).map((area) => (area.id === id ? edit(area) : area)) };
}

/**
 * Change the Area `id`'s `label`, `description` or `colour` (those given in
 * `changes`). Text is trimmed; a blank description is removed, a blank
 * label ignored (an Area needs one).
 */
export function updateArea(scenario, id, changes) {
  return editArea(scenario, id, (area) => {
    const next = { ...area };
    const label = String(changes.label ?? '').trim();
    if (label) next.label = label;
    if ('description' in changes) {
      const description = String(changes.description ?? '').trim();
      if (description) next.description = description;
      else delete next.description;
    }
    if ('colour' in changes) next.colour = changes.colour;
    return next;
  });
}

/** Add the Node `nodeId` to the Area `id`, unless it is in it already or is a Variant. */
export function addAreaMember(scenario, id, nodeId) {
  if (!canJoin(scenario, nodeId)) return scenario;
  return editArea(scenario, id, (area) => (membersOfArea(area).includes(nodeId) ? area : { ...area, members: [...membersOfArea(area), nodeId] }));
}

/** Take the Node `nodeId` out of the Area `id`; an Area left without members goes. */
export function removeAreaMember(scenario, id, nodeId) {
  const area = areaById(scenario, id);
  const members = membersOfArea(area).filter((member) => member !== nodeId);
  if (area && members.length === 0) return removeArea(scenario, id);
  return editArea(scenario, id, (a) => ({ ...a, members }));
}

/** Remove the Area `id`. Its members stay as they are. */
export function removeArea(scenario, id) {
  return { ...scenario, areas: (scenario.areas ?? []).filter((area) => area.id !== id) };
}

/** An Area's member ids; none if the list is missing or broken (hand-edited data). */
export function membersOfArea(area) {
  return Array.isArray(area?.members) ? area.members : [];
}

/**
 * Move the members of the Area `id` by `offset` { x, y } and pin them there,
 * as dragging its label does. `from` is { [id]: { x, y } }, where each Node
 * is drawn now (see moveNodes): a Programme group member brings its
 * Programmes along, and a Node that is both a member and in a member group
 * moves once. An unknown Area changes nothing.
 */
export function moveArea(scenario, id, offset, from) {
  const area = areaById(scenario, id);
  return area ? moveNodes(scenario, membersOfArea(area), offset, from) : scenario;
}

/** The Areas that removing the Nodes `ids` would leave without members. */
export function areasEmptiedBy(scenario, ids) {
  const gone = new Set(ids);
  return (scenario.areas ?? []).filter((area) => {
    const members = membersOfArea(area);
    return members.length > 0 && members.every((member) => gone.has(member));
  });
}

/**
 * The Scenario without the Node `id` in its Areas, leaving out any Area
 * that has no members left. A Scenario without Areas is returned as it is.
 */
export function removeNodeFromAreas(scenario, id) {
  if (!scenario.areas) return scenario;
  const areas = scenario.areas
    .map((area) => (membersOfArea(area).includes(id) ? { ...area, members: area.members.filter((m) => m !== id) } : area))
    .filter((area) => membersOfArea(area).length > 0);
  return { ...scenario, areas };
}
