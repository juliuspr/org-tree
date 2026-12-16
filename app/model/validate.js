import { t } from '../strings.js';
import { COURSE_RELATIONSHIP_ENDS, MEMBERSHIP_FUNCTIONS, NODE_KINDS, RELATIONSHIP_TYPES, OUTSIDE_TREE_KINDS, RESPONSIBLE_FROM_KINDS, RESPONSIBLE_TO_KINDS } from './constants.js';
import { TYPE_LISTS, typeDocumentsFrom, typeListOf, typeListsFrom } from './type-lists.js';
import { findLineCycles } from './tree.js';
import { programmeGroupIds } from './programme-groups.js';
import { SIGNAL_RULES, listOf } from './validate-signals.js';
import { AREA_RULES } from './validate-areas.js';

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
    ...typeListsFrom(scenario),
    ...typeDocumentsFrom(scenario),
    nodes: scenario?.nodes ?? [],
    relationships: scenario?.relationships ?? [],
    signals: scenario?.signals ?? [],
    areas: scenario?.areas ?? [],
  };
}

function allIds({ nodes, relationships, signals, areas }) {
  return [
    ...nodes.map((n) => n.id),
    ...relationships.map((r) => r.id),
    ...signals.flatMap((s) => [s.id, ...listOf(s.pathways).map((p) => p?.id)]),
    ...areas.map((a) => a.id),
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
    for (const pathway of listOf(signal.pathways)) {
      for (const hop of listOf(pathway?.hops)) {
        check(pathway.id, hop?.from);
        check(pathway.id, hop?.to);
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

/** What is reported for a Line that touches a Node outside the tree, by kind; `target` is whether a Line to it counts. */
const OUTSIDE_TREE_LINE = {
  stakeholder: { code: 'stakeholder-line', key: 'error.stakeholderLine', target: false, once: true },
  programme: { code: 'programme-line', key: 'error.programmeLine', target: true },
  programme_group: { code: 'programme-group-line', key: 'error.programmeGroupLine', target: true },
  variant: { code: 'variant-line', key: 'error.variantLine', target: true },
  course: { code: 'course-line', key: 'error.courseLine', target: true },
  course_part: { code: 'course-part-line', key: 'error.coursePartLine', target: true },
};

/**
 * Nodes outside the tree (OUTSIDE_TREE_KINDS) have no Line. A Stakeholder is
 * reported once, for the Node; every other kind, per Line.
 */
function outsideTreeHaveNoLine({ nodes, relationships }, report) {
  const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
  const onceDone = new Set();
  for (const kind of OUTSIDE_TREE_KINDS) {
    const { code, key, target, once } = OUTSIDE_TREE_LINE[kind];
    for (const { id, from, to } of lines(relationships)) {
      if (kinds.get(from) !== kind && !(target && kinds.get(to) === kind)) continue;
      if (!once) report(code, key, { id });
      else if (!onceDone.has(from)) {
        report(code, key, { node: from });
        onceDone.add(from);
      }
    }
  }
}

/** Only a Programme has a `group`, and it names a Programme group of the Scenario. */
function programmeGroupsExist({ nodes }, report) {
  const groups = programmeGroupIds(nodes);
  for (const { id, kind, group } of nodes) {
    if (group === undefined) continue;
    if (kind !== 'programme') report('group-not-programme', 'error.groupNotProgramme', { id });
    else if (!groups.has(group)) report('unknown-programme-group', 'error.unknownProgrammeGroup', { id, group });
  }
}

/** A Variant has a `programme`, naming a Programme of the Scenario; no other kind has one. */
function variantProgrammes({ nodes }, report) {
  const programmes = new Set(nodes.filter((n) => n.kind === 'programme').map((n) => n.id));
  for (const { id, kind, programme } of nodes) {
    if (kind !== 'variant') {
      if (programme !== undefined) report('programme-not-variant', 'error.programmeNotVariant', { id });
    } else if (programme === undefined) report('missing-variant-programme', 'error.missingVariantProgramme', { id });
    else if (!programmes.has(programme)) report('unknown-variant-programme', 'error.unknownVariantProgramme', { id, programme });
  }
}

/** Only a Course has a `code`, and it is text. */
function courseCodes({ nodes }, report) {
  for (const { id, kind, code } of nodes) {
    if (code !== undefined && (kind !== 'course' || typeof code !== 'string')) report('invalid-code', 'error.invalidCode', { id });
  }
}

/** Only a Variant has `initials`, and they are text of one or two characters. */
function variantInitialsValid({ nodes }, report) {
  for (const { id, kind, initials } of nodes) {
    if (initials === undefined) continue;
    if (kind !== 'variant' || typeof initials !== 'string' || [...initials].length > 2) report('invalid-initials', 'error.invalidInitials', { id });
  }
}

function noLineCycles(scenario, report) {
  for (const nodes of findLineCycles(scenario)) {
    report('line-cycle', 'error.lineCycle', { nodes });
  }
}

/**
 * A Node's type must be in the Scenario's list for its kind. A required type
 * (Body, Programme) must be there; an optional one (Role, Unit) may be left out.
 */
function nodeTypesKnown(scenario, report) {
  for (const { id, kind, ...fields } of scenario.nodes) {
    const spec = TYPE_LISTS[kind];
    if (!spec) continue;
    const type = fields[spec.typeField];
    if (type === undefined && !spec.required) continue;
    if (!typeListOf(scenario, kind).includes(type)) report(spec.code, spec.message, { id, [spec.typeField]: type });
  }
}

function nodesHaveNames({ nodes }, report) {
  for (const { id, name } of nodes) {
    if (typeof name !== 'string' || name.trim() === '') report('missing-name', 'error.missingName', { id });
  }
}

const wholeNumber = (v) => Number.isInteger(v) && v >= 0;
const NUMBER_CHECKS = {
  role: {
    fte: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
    headcount: wholeNumber,
    teachers: wholeNumber,
  },
  programme: { students: wholeNumber },
};

/** The numeric fields of a Role (FTE share, Headcount, Undervisere) and a Programme (Students). */
function nodeNumbers({ nodes }, report) {
  for (const node of nodes) {
    for (const [field, ok] of Object.entries(NUMBER_CHECKS[node.kind] ?? {})) {
      if (node[field] !== undefined && !ok(node[field])) {
        report('invalid-number', 'error.invalidNumber', { id: node.id, field, value: node[field] });
      }
    }
  }
}

/**
 * The Job descriptions of Role types and Mandates of Body types: each map is an object from a
 * type in the Scenario's list to { text?, url? } with string values. A Role or Body does not
 * carry one itself: it belongs to its type.
 */
function documentsWellFormed(scenario, report) {
  for (const [kind, spec] of Object.entries(TYPE_LISTS)) {
    const { documentsField: field, documentField, listField } = spec;
    if (!field) continue;
    const map = scenario[field];
    if (map !== undefined && !isObject(map)) report('invalid-document', 'error.invalidDocument', { field });
    for (const [type, doc] of isObject(map) ? Object.entries(map) : []) {
      const ok = isObject(doc) && ['text', 'url'].every((key) => doc[key] === undefined || typeof doc[key] === 'string');
      if (!ok) report('invalid-document', 'error.invalidDocument', { field, type });
      else if (!scenario[listField].includes(type)) report('unknown-document-type', 'error.unknownDocumentType', { field, type });
    }
    for (const node of scenario.nodes) {
      if (node.kind === kind && node[documentField] !== undefined) {
        report('document-on-node', 'error.documentOnNode', { id: node.id, field: documentField });
      }
    }
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A Membership goes from a Role to a Body or a Unit. */
function membershipEnds({ nodes, relationships }, report) {
  const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
  for (const { id, type, from, to } of relationships) {
    if (type !== 'membership' || !kinds.has(from) || !kinds.has(to)) continue;
    if (kinds.get(from) !== 'role' || !['body', 'unit'].includes(kinds.get(to))) {
      report('invalid-membership', 'error.invalidMembership', { id });
    }
  }
}

/** Responsible for goes from a Role or a Body to a Programme, a Programme group, a Variant, a Course or a Course part. */
function responsibilityEnds({ nodes, relationships }, report) {
  const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
  for (const { id, type, from, to } of relationships) {
    if (type !== 'responsible_for' || !kinds.has(from) || !kinds.has(to)) continue;
    if (!RESPONSIBLE_FROM_KINDS.includes(kinds.get(from)) || !RESPONSIBLE_TO_KINDS.includes(kinds.get(to))) {
      report('invalid-responsibility', 'error.invalidResponsibility', { id });
    }
  }
}

/**
 * Part of and Placed in (COURSE_RELATIONSHIP_ENDS) go between the kinds listed for it, and
 * at most once from the same Node to the same Node. Codes are
 * `invalid-<type>` and `duplicate-<type>`, with `_` written `-`.
 */
function courseRelationshipEnds({ nodes, relationships }, report) {
  const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
  const seen = new Set();
  for (const { id, type, from, to } of relationships) {
    const ends = COURSE_RELATIONSHIP_ENDS[type];
    if (!ends || !kinds.has(from) || !kinds.has(to)) continue;
    const code = type.replaceAll('_', '-');
    if (!ends.from.includes(kinds.get(from)) || !ends.to.includes(kinds.get(to))) {
      report(`invalid-${code}`, `error.invalid.${type}`, { id });
      continue;
    }
    const pair = `${type} ${from} ${to}`;
    if (seen.has(pair)) report(`duplicate-${code}`, `error.duplicate.${type}`, { id, from, to });
    seen.add(pair);
  }
}

/** Only a Membership has a function, and it comes from the fixed set. */
function membershipFunctions({ relationships }, report) {
  for (const r of relationships) {
    if (r.function === undefined) continue;
    if (r.type !== 'membership' || !MEMBERSHIP_FUNCTIONS.includes(r.function)) {
      report('invalid-function', 'error.invalidFunction', { id: r.id, function: r.function });
    }
  }
}

function relationshipNotes({ relationships }, report) {
  for (const { id, note } of relationships) {
    if (note !== undefined && typeof note !== 'string') report('invalid-note', 'error.invalidNote', { id });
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
  outsideTreeHaveNoLine,
  programmeGroupsExist,
  variantProgrammes,
  courseCodes,
  variantInitialsValid,
  nodeTypesKnown,
  nodesHaveNames,
  nodeNumbers,
  documentsWellFormed,
  membershipEnds,
  membershipFunctions,
  responsibilityEnds,
  courseRelationshipEnds,
  relationshipNotes,
  ...SIGNAL_RULES,
  ...AREA_RULES,
  positionsAreValid,
];
