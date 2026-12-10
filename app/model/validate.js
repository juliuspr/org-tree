import { t } from '../strings.js';
import { NODE_KINDS, RELATIONSHIP_TYPES } from './constants.js';
import { findLineCycles } from './tree.js';

/**
 * Validate a Scenario. Returns a list of errors; an empty list means valid.
 * Each error is { code, params, message } where `code` is stable for
 * programs and `message` is readable for people.
 */
export function validateScenario(scenario) {
  const errors = [];
  const report = (code, messageKey, params) =>
    errors.push({ code, params, message: t(messageKey, params) });

  for (const rule of RULES) rule(normalise(scenario), report);
  return errors;
}

function normalise(scenario) {
  return {
    bodyTypes: scenario?.bodyTypes ?? [],
    nodes: scenario?.nodes ?? [],
    relationships: scenario?.relationships ?? [],
    signals: scenario?.signals ?? [],
  };
}

function allIds({ nodes, relationships, signals }) {
  return [
    ...nodes.map((n) => n.id),
    ...relationships.map((r) => r.id),
    ...signals.flatMap((s) => [s.id, ...(s.pathways ?? []).map((p) => p.id)]),
  ];
}

function uniqueIds(scenario, report) {
  const seen = new Set();
  const reported = new Set();
  for (const id of allIds(scenario)) {
    if (seen.has(id) && !reported.has(id)) {
      report('duplicate-id', 'error.duplicateId', { id });
      reported.add(id);
    }
    seen.add(id);
  }
}

function knownKinds({ nodes }, report) {
  for (const { id, kind } of nodes) {
    if (!NODE_KINDS.includes(kind)) report('unknown-kind', 'error.unknownKind', { id, kind });
  }
}

function knownRelationshipTypes({ relationships }, report) {
  for (const { id, type } of relationships) {
    if (!RELATIONSHIP_TYPES.includes(type)) {
      report('unknown-relationship-type', 'error.unknownRelationshipType', { id, type });
    }
  }
}

function referencesExist({ nodes, relationships, signals }, report) {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const check = (id, ref) => {
    if (!nodeIds.has(ref)) report('missing-node', 'error.missingNode', { id, ref });
  };
  for (const r of relationships) {
    check(r.id, r.from);
    check(r.id, r.to);
  }
  for (const signal of signals) {
    for (const pathway of signal.pathways ?? []) {
      for (const hop of pathway.hops ?? []) {
        check(pathway.id, hop.from);
        check(pathway.id, hop.to);
      }
    }
  }
}

function lines(relationships) {
  return relationships.filter((r) => r.type === 'line');
}

function oneLinePerNode({ relationships }, report) {
  const count = new Map();
  for (const { from } of lines(relationships)) count.set(from, (count.get(from) ?? 0) + 1);
  for (const [node, n] of count) {
    if (n > 1) report('multiple-lines', 'error.multipleLines', { node });
  }
}

function stakeholdersHaveNoLine({ nodes, relationships }, report) {
  const stakeholders = new Set(nodes.filter((n) => n.kind === 'stakeholder').map((n) => n.id));
  const reported = new Set();
  for (const { from } of lines(relationships)) {
    if (stakeholders.has(from) && !reported.has(from)) {
      report('stakeholder-line', 'error.stakeholderLine', { node: from });
      reported.add(from);
    }
  }
}

function noLineCycles(scenario, report) {
  for (const nodes of findLineCycles(scenario)) {
    report('line-cycle', 'error.lineCycle', { nodes });
  }
}

function positionsAreValid({ nodes }, report) {
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);
  for (const { id, position } of nodes) {
    if (position === undefined) continue;
    const ok = position !== null && typeof position === 'object' && !Array.isArray(position) &&
      finite(position.x) && finite(position.y);
    if (!ok) report('invalid-position', 'error.invalidPosition', { id });
  }
}

const RULES = [
  uniqueIds,
  knownKinds,
  knownRelationshipTypes,
  referencesExist,
  oneLinePerNode,
  noLineCycles,
  stakeholdersHaveNoLine,
  positionsAreValid,
];
