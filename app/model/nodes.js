// Editing Nodes and the type lists (Body, Role, Programme and Unit types). Every function is pure: it takes a
// Scenario and returns a new one, leaving the original untouched.
import { TYPE_LISTS, addTypeTo, typeListOf } from './type-lists.js';
import { newId } from './ids.js';
import { programmeGroupTypes, responsibleForCopies } from './programme-groups.js';
import { pathwaysUsingNode, removeNodeFromPathways } from './signals.js';
import { areasEmptiedBy, removeNodeFromAreas } from './areas.js';
import { programmeOf, variantsOf } from './variants.js';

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
 * Programme gets the first type of the Scenario's list. A Variant is added
 * with its `programme`, which it needs to be valid. Returns { scenario, node }.
 */
export function addNode(scenario, { kind, name, programme }) {
  const node = { id: newId('n', idsIn(scenario)), kind, name };
  if (kind === 'variant') node.programme = programme;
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
  delete node.group; // A copy of a grouped Programme stays out of the Programme group.
  node.position = { x: Math.round(position.x), y: Math.round(position.y) };
  return { scenario: { ...scenario, nodes: nodes.toSpliced(index + 1, 0, node) }, node };
}

/**
 * Change fields of the Node `id`. A field set to undefined, null or a blank
 * string is removed.
 */
export function updateNode(scenario, id, changes) {
  return {
    ...scenario,
    nodes: scenario.nodes.map((node) => {
      if (node.id !== id) return node;
      const next = { ...node };
      for (const [field, value] of Object.entries(changes)) {
        if (isBlank(value)) delete next[field];
        else next[field] = value;
      }
      return next;
    }),
  };
}

/**
 * What removeNode takes with the Node `id`, for the question asked before deleting:
 * { variants, relationships, pathways, areas }, the Variants removed with it (a Programme's own),
 * every Relationship from or to it or them, and every { signal, pathway } with a Hop at
 * it or them (each once), and the Areas it leaves without members (which go too).
 */
export function removalEffects(scenario, id) {
  const node = (scenario.nodes ?? []).find((n) => n.id === id);
  const variants = node?.kind === 'programme' ? variantsOf(scenario, id) : [];
  const ids = new Set([id, ...variants.map((v) => v.id)]);
  const relationships = (scenario.relationships ?? []).filter((r) => ids.has(r.from) || ids.has(r.to));
  const seen = new Set();
  const pathways = [...ids]
    .flatMap((nodeId) => pathwaysUsingNode(scenario, nodeId))
    .filter(({ pathway }) => !seen.has(pathway.id) && seen.add(pathway.id));
  return { variants, relationships, pathways, areas: areasEmptiedBy(scenario, ids) };
}

/**
 * Remove the Node `id` and every Relationship from or to it, and take it out
 * of every Pathway (which stays connected; see removeNodeFromPathways) and every Area
 * (an Area left without members goes). The
 * Programmes of a removed Programme group are left ungrouped; with
 * `copyResponsibleFor`, each Responsible for to the Programme group is first copied onto
 * every Programme in it that does not already have one from the same Role or Body.
 * With `drawnAt` (the layout's Map of centres), its unpinned Programmes are pinned where
 * they are drawn, since leaving the Programme group would move them.
 * A removed Programme's Variants are removed with it, the same way.
 */
export function removeNode(scenario, id, { copyResponsibleFor = false, drawnAt } = {}) {
  const node = scenario.nodes.find((n) => n.id === id);
  if (node?.kind === 'programme') scenario = variantsOf(scenario, id).reduce((s, variant) => removeNode(s, variant.id), scenario);
  const relationships = scenario.relationships ?? [];
  const copies = copyResponsibleFor && node?.kind === 'programme_group' ? responsibleForCopies(scenario, id) : [];
  return {
    ...removeNodeFromAreas(removeNodeFromPathways(scenario, id), id),
    nodes: scenario.nodes.filter((n) => n.id !== id).map((n) => (n.group === id ? ungrouped(pinnedWhereDrawn(n, drawnAt)) : n)),
    relationships: [...relationships.filter((r) => r.from !== id && r.to !== id), ...copies],
  };
}

/**
 * A Node's type: a Body's Body type, a Role's Role type, a Programme's Programme
 * type or a Unit's Unit type, or null if it has none. A Programme group's is its
 * Programmes' types, distinct and in the order of the Scenario's Programme type
 * list, joined with ", ": "BA, MA, VU". A Course has no type: its code stands
 * in for one, so same-named Courses read apart: "UTHO11". A Variant's is its
 * Programme's name, for the same reason: "BUKL".
 */
export function nodeType(scenario, node) {
  if (node.kind === 'programme_group') return programmeGroupTypes(scenario, node.id).join(', ') || null;
  if (node.kind === 'course') return node.code || null;
  if (node.kind === 'variant') return programmeOf(scenario, node)?.name || null;
  return node[TYPE_LISTS[node.kind]?.typeField] || null;
}

/**
 * A Node's name, followed by its type in brackets when it has one: "Kirkemusikk (Studieleder)".
 * A Programme group's brackets list its Programmes' types, distinct and in the
 * order of the Scenario's Programme type list: "Kirkemusikk (BA, MA, VU)".
 */
export function nodeLabel(scenario, node) {
  const type = nodeType(scenario, node);
  return type ? `${node.name} (${type})` : node.name;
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

/**
 * Set the Job description or Mandate of `type`, a Role type or Body type (`kind`): shared
 * by every Node of the type. A document whose text and url are both blank is removed.
 * Other kinds of type have no document: the Scenario is returned as it is.
 */
export function setTypeDocument(scenario, kind, type, doc) {
  const field = TYPE_LISTS[kind]?.documentsField;
  if (!field) return scenario;
  const others = { ...scenario[field] };
  delete others[type];
  const clean = cleanDocument(doc);
  return { ...scenario, [field]: clean ? { ...others, [type]: clean } : others };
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

function cleanDocument(doc) {
  const clean = Object.fromEntries(Object.entries(doc).filter(([, v]) => !isBlank(v)));
  return Object.keys(clean).length === 0 ? undefined : clean;
}
