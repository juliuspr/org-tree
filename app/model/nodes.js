// Editing Nodes and the type lists (Body, Role and Programme types). Every function is pure: it takes a
// Scenario and returns a new one, leaving the original untouched.
import { TYPE_LISTS, addTypeTo, typeListOf } from './type-lists.js';
import { newId } from './ids.js';
import { programmesOf } from './programme-groups.js';
import { removeNodeFromPathways } from './signals.js';

/** Every id in use in a Scenario (Nodes, Relationships, Signals, Pathways). */
function idsIn({ nodes = [], relationships = [], signals = [] }) {
  return new Set([
    ...nodes.map((n) => n.id),
    ...relationships.map((r) => r.id),
    ...signals.flatMap((s) => [s.id, ...(s.pathways ?? []).map((p) => p.id)]),
  ]);
}

/**
 * Add a Node of `kind` named `name` at the end of the Node list. A new Body or
 * Programme gets the first type of the Scenario's list. Returns { scenario, node }.
 */
export function addNode(scenario, { kind, name }) {
  const node = { id: newId('n', idsIn(scenario)), kind, name };
  // A Node whose type is required starts with the first type of its list.
  if (TYPE_LISTS[kind]?.required) node[TYPE_LISTS[kind].typeField] = typeListOf(scenario, kind)[0];
  return { scenario: { ...scenario, nodes: [...(scenario.nodes ?? []), node] }, node };
}

/**
 * Copy the Node `id` (every field but its id and Programme group) to a new
 * Node pinned at `position`, added right after it. Relationships and
 * Pathways are not copied. Returns { scenario, node }, or { scenario, node: null } if there
 * is no such Node.
 */
export function duplicateNode(scenario, id, position) {
  const nodes = scenario.nodes ?? [];
  const index = nodes.findIndex((n) => n.id === id);
  if (index === -1) return { scenario, node: null };
  const node = { ...structuredClone(nodes[index]), id: newId('n', idsIn(scenario)) };
  delete node.group; // A copy of a grouped Programme stays out of the group.
  node.position = { x: Math.round(position.x), y: Math.round(position.y) };
  return { scenario: { ...scenario, nodes: nodes.toSpliced(index + 1, 0, node) }, node };
}

/**
 * Change fields of the Node `id`. A field set to undefined, null or a blank
 * string is removed; so is a Job description or Mandate whose text and url
 * are both blank (and blank parts of one).
 */
export function updateNode(scenario, id, changes) {
  return {
    ...scenario,
    nodes: scenario.nodes.map((node) => {
      if (node.id !== id) return node;
      const next = { ...node };
      for (const [field, value] of Object.entries(changes)) {
        const clean = isDocument(value) ? cleanDocument(value) : value;
        if (isBlank(clean)) delete next[field];
        else next[field] = clean;
      }
      return next;
    }),
  };
}

/**
 * Remove the Node `id` and every Relationship from or to it, and take it out
 * of every Pathway (which stays connected; see removeNodeFromPathways). The
 * Programmes of a removed Programme group are left ungrouped; with
 * `copyResponsibleFor`, each Responsible for to the group is first copied onto
 * every Programme in it that does not already have one from the same Role or Body.
 * With `drawnAt` (the layout's Map of centres), its unpinned Programmes are pinned where
 * they are drawn, since leaving the group would move them.
 */
export function removeNode(scenario, id, { copyResponsibleFor = false, drawnAt } = {}) {
  const node = scenario.nodes.find((n) => n.id === id);
  const relationships = scenario.relationships ?? [];
  const copies = copyResponsibleFor && node?.kind === 'programme_group' ? responsibleForCopies(scenario, id) : [];
  return {
    ...removeNodeFromPathways(scenario, id),
    nodes: scenario.nodes.filter((n) => n.id !== id).map((n) => (n.group === id ? ungrouped(pinnedWhereDrawn(n, drawnAt)) : n)),
    relationships: [...relationships.filter((r) => r.from !== id && r.to !== id), ...copies],
  };
}

/**
 * The Responsible for Relationships that copy each Responsible for to the
 * Programme group `groupId` onto every Programme in it, skipping any the
 * Programme already has (from the same Role or Body).
 */
function responsibleForCopies(scenario, groupId) {
  const relationships = scenario.relationships ?? [];
  const taken = idsIn(scenario);
  const copies = [];
  for (const source of relationships.filter((r) => r.type === 'responsible_for' && r.to === groupId)) {
    for (const programme of programmesOf(scenario, groupId)) {
      if ([...relationships, ...copies].some((r) => r.type === 'responsible_for' && r.from === source.from && r.to === programme.id)) continue;
      const { id: _id, ...rest } = source;
      const copy = { ...rest, id: newId('r', taken), to: programme.id };
      taken.add(copy.id);
      copies.push(copy);
    }
  }
  return copies;
}

/** A Body's Body type, a Role's Role type or a Programme's Programme type, or null if it has none. */
export function nodeType(node) {
  return node[TYPE_LISTS[node.kind]?.typeField] || null;
}

/**
 * A Node's name, followed by its type in brackets when it has one: "Kirkemusikk (Studieleder)".
 * A Programme group's brackets list its Programmes' types, distinct and in the
 * order of the Scenario's Programme type list: "Kirkemusikk (BA, MA, VU)".
 */
export function nodeLabel(scenario, node) {
  const type = node.kind === 'programme_group' ? programmeGroupTypes(scenario, node.id).join(', ') : nodeType(node);
  return type ? `${node.name} (${type})` : node.name;
}

/** The Programme types of the Programme group `groupId`'s Programmes, distinct and in the order of the Scenario's list. */
export function programmeGroupTypes(scenario, groupId) {
  const present = new Set(programmesOf(scenario, groupId).map(nodeType));
  return typeListOf(scenario, 'programme').filter((type) => present.has(type));
}

/** Add a Body type to the Scenario's list, unless blank or already there. */
export function addBodyType(scenario, bodyType) {
  return addNodeType(scenario, 'body', bodyType);
}

/** Add a Role type to the Scenario's list, unless blank or already there. */
export function addRoleType(scenario, roleType) {
  return addNodeType(scenario, 'role', roleType);
}

/** Add a Programme type to the Scenario's list, unless blank or already there. */
export function addProgrammeType(scenario, programmeType) {
  return addNodeType(scenario, 'programme', programmeType);
}

/** Add a Unit type to the Scenario's list, unless blank or already there. */
export function addUnitType(scenario, unitType) {
  return addNodeType(scenario, 'unit', unitType);
}

/** Add `type` to the list of types for Nodes of `kind` (body, role, programme, unit), unless blank or already there. */
export function addNodeType(scenario, kind, type) {
  return addTypeTo(scenario, kind, type);
}

function pinnedWhereDrawn(node, drawnAt) {
  const at = drawnAt?.get(node.id);
  if (node.position || !at) return node;
  return { ...node, position: { x: Math.round(at.x), y: Math.round(at.y) } };
}

function ungrouped({ group, ...node }) {
  return node;
}

function isBlank(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

function isDocument(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanDocument(doc) {
  const clean = Object.fromEntries(Object.entries(doc).filter(([, v]) => !isBlank(v)));
  return Object.keys(clean).length === 0 ? undefined : clean;
}
