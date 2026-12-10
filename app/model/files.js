// Mapping between a Scenario's files on disk and the model's Scenario object.
// File contents are described in docs/data-format.md.

/**
 * Assemble a Scenario { bodyTypes, nodes, relationships, signals } from the
 * parsed contents of its files { nodes, relationships, signals }.
 */
export function scenarioFromFiles({ nodes, relationships, signals } = {}) {
  return {
    bodyTypes: nodes?.bodyTypes ?? [],
    nodes: nodes?.nodes ?? [],
    relationships: relationships?.relationships ?? [],
    signals: signals?.signals ?? [],
  };
}

/**
 * Split a Scenario into the contents of its files
 * { nodes, relationships, signals }: the inverse of scenarioFromFiles.
 */
export function scenarioToFiles({ bodyTypes = [], nodes = [], relationships = [], signals = [] }) {
  return {
    nodes: { bodyTypes, nodes },
    relationships: { relationships },
    signals: { signals },
  };
}
