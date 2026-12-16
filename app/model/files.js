// Mapping between a Scenario's files on disk and the model's Scenario object.
// File contents are described in docs/data-format.md.
import { TYPE_LIST_FIELDS, typeDocumentsFrom, typeListsFrom } from './type-lists.js';

/**
 * Assemble a Scenario { bodyTypes, roleTypes, programmeTypes, nodes, relationships, signals, areas, and the Job descriptions and Mandates of types, if any } from the
 * parsed contents of its files { nodes, relationships, signals, areas }. A missing file counts as empty.
 */
export function scenarioFromFiles({ nodes, relationships, signals, areas } = {}) {
  return {
    ...typeListsFrom(nodes),
    ...typeDocumentsFrom(nodes),
    nodes: nodes?.nodes ?? [],
    relationships: relationships?.relationships ?? [],
    signals: signals?.signals ?? [],
    areas: areas?.areas ?? [],
  };
}

/**
 * Split a Scenario into the contents of its files { nodes, relationships,
 * signals, areas }: the inverse of scenarioFromFiles.
 */
export function filesFromScenario(scenario) {
  const { nodes, relationships, signals, areas = [] } = scenario;
  return {
    nodes: { ...Object.fromEntries(TYPE_LIST_FIELDS.map((field) => [field, scenario[field]])), ...typeDocumentsFrom(scenario), nodes },
    relationships: { relationships },
    signals: { signals },
    areas: { areas },
  };
}
