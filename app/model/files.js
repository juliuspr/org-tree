// Mapping between a Scenario's files on disk and the model's Scenario object.
// File contents are described in docs/data-format.md.

/**
 * Assemble a Scenario { bodyTypes, roleTypes, nodes, relationships, signals } from the
 * parsed contents of its files { nodes, relationships, signals }.
 */
export function scenarioFromFiles({ nodes, relationships, signals } = {}) {
  return {
    bodyTypes: nodes?.bodyTypes ?? [],
    roleTypes: nodes?.roleTypes ?? [],
    nodes: nodes?.nodes ?? [],
    relationships: relationships?.relationships ?? [],
    signals: signals?.signals ?? [],
  };
}

/**
 * Split a Scenario into the contents of its files { nodes, relationships,
 * signals }: the inverse of scenarioFromFiles.
 */
export function filesFromScenario({ bodyTypes, roleTypes, nodes, relationships, signals }) {
  return {
    nodes: { bodyTypes, roleTypes, nodes },
    relationships: { relationships },
    signals: { signals },
  };
}
