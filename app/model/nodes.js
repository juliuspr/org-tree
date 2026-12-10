// Editing Nodes and the Body and Role type lists. Every function is pure: it takes a
// Scenario and returns a new one, leaving the original untouched.
import { PROGRAMME_TYPES } from './constants.js';
import { newId } from './ids.js';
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
 * Add a Node of `kind` named `name` at the end of the Node list. A new Body
 * gets the Scenario's first Body type, a new Programme the first Programme
 * type. Returns { scenario, node }.
 */
export function addNode(scenario, { kind, name }) {
  const node = { id: newId('n', idsIn(scenario)), kind, name };
  if (kind === 'body') node.bodyType = scenario.bodyTypes?.[0];
  if (kind === 'programme') node.programmeType = PROGRAMME_TYPES[0];
  return { scenario: { ...scenario, nodes: [...(scenario.nodes ?? []), node] }, node };
}

/**
 * Copy the Node `id` (every field but its id) to a new Node pinned at
 * `position`, added right after it. Relationships and Pathways are not
 * copied. Returns { scenario, node }, or { scenario, node: null } if there
 * is no such Node.
 */
export function duplicateNode(scenario, id, position) {
  const nodes = scenario.nodes ?? [];
  const index = nodes.findIndex((n) => n.id === id);
  if (index === -1) return { scenario, node: null };
  const node = { ...structuredClone(nodes[index]), id: newId('n', idsIn(scenario)) };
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
 * of every Pathway (which stays connected; see removeNodeFromPathways).
 */
export function removeNode(scenario, id) {
  return {
    ...removeNodeFromPathways(scenario, id),
    nodes: scenario.nodes.filter((n) => n.id !== id),
    relationships: (scenario.relationships ?? []).filter((r) => r.from !== id && r.to !== id),
  };
}

const TYPE_FIELDS = { body: 'bodyType', role: 'roleType', programme: 'programmeType' };

/** A Body's Body type, a Role's Role type or a Programme's Programme type, or null if it has none. */
export function nodeType(node) {
  return node[TYPE_FIELDS[node.kind]] || null;
}

/** A Node's name, followed by its type in brackets when it has one: "Kirkemusikk (Studieleder)". */
export function nodeLabel(scenario, node) {
  const type = nodeType(node);
  return type ? `${node.name} (${type})` : node.name;
}

/** Add a Body type to the Scenario's list, unless blank or already there. */
export function addBodyType(scenario, bodyType) {
  return addToList(scenario, 'bodyTypes', bodyType);
}

/** Add a Role type to the Scenario's list, unless blank or already there. */
export function addRoleType(scenario, roleType) {
  return addToList(scenario, 'roleTypes', roleType);
}

function addToList(scenario, list, item) {
  const value = String(item ?? '').trim();
  const values = scenario[list] ?? [];
  if (value === '' || values.includes(value)) return scenario;
  return { ...scenario, [list]: [...values, value] };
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
