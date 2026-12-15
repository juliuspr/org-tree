// The per-Scenario type lists: Body, Role, Programme and Unit types. All
// kinds are handled from this one table (defaults, adding to the list,
// validation, the editor's selector), so a new kind of list is one more
// entry here, plus its default list and strings.

/** The Body types a new Scenario starts with; each Scenario can change its list. */
export const DEFAULT_BODY_TYPES = Object.freeze(['Styre', 'Ledergruppe', 'Utvalg', 'Komité', 'Fagråd']);

/** The Role types a new Scenario starts with; each Scenario can change its list. */
export const DEFAULT_ROLE_TYPES = Object.freeze(['Rektor', 'Viserektor', 'Studieleder', 'Fagseksjonsleder', 'Fagkontakt']);

/** The Programme types a new Scenario starts with, and that a Scenario without a list has. */
export const DEFAULT_PROGRAMME_TYPES = Object.freeze(['BA', 'MA', 'VU', 'Other']);

/** The Unit types a new Scenario starts with, and that a Scenario without a list has. */
export const DEFAULT_UNIT_TYPES = Object.freeze(['Seksjon', 'Fagseksjon']);

/**
 * For each Node kind that has a type: `typeField` is the field on the Node,
 * `listField` the Scenario's list of allowed values, `defaults` the list a new
 * Scenario starts with, `required` whether every such Node needs a type, and
 * `defaultsWhenMissing` whether a Scenario read without the list gets
 * `defaults` (otherwise the list is empty). `code` and `message` are the
 * validation error's code and strings key. A Role type and a Body type also
 * have a document, shared by every Node of the type: `documentField` names it
 * (the Job description or Mandate, which a Node itself no longer carries) and
 * `documentsField` the Scenario's map from type name to document.
 */
export const TYPE_LISTS = Object.freeze({
  body: {
    typeField: 'bodyType',
    listField: 'bodyTypes',
    defaults: DEFAULT_BODY_TYPES,
    required: true,
    defaultsWhenMissing: false,
    documentField: 'mandate',
    documentsField: 'bodyTypeMandates',
    code: 'unknown-body-type',
    message: 'error.unknownBodyType',
  },
  role: {
    typeField: 'roleType',
    listField: 'roleTypes',
    defaults: DEFAULT_ROLE_TYPES,
    required: false,
    defaultsWhenMissing: false,
    documentField: 'jobDescription',
    documentsField: 'roleTypeJobDescriptions',
    code: 'unknown-role-type',
    message: 'error.unknownRoleType',
  },
  programme: {
    typeField: 'programmeType',
    listField: 'programmeTypes',
    defaults: DEFAULT_PROGRAMME_TYPES,
    required: true,
    defaultsWhenMissing: true,
    code: 'unknown-programme-type',
    message: 'error.unknownProgrammeType',
  },
  unit: {
    typeField: 'unitType',
    listField: 'unitTypes',
    defaults: DEFAULT_UNIT_TYPES,
    required: false,
    defaultsWhenMissing: true,
    code: 'unknown-unit-type',
    message: 'error.unknownUnitType',
  },
});

/** The list field names of all kinds, e.g. ['bodyTypes', 'roleTypes', 'programmeTypes']. */
export const TYPE_LIST_FIELDS = Object.freeze(Object.values(TYPE_LISTS).map((spec) => spec.listField));

/** The allowed types for Nodes of `kind` in a Scenario (its list, or the defaults where a missing list means those). */
export function typeListOf(scenario, kind) {
  const { listField, defaults, defaultsWhenMissing } = TYPE_LISTS[kind];
  return scenario?.[listField] ?? (defaultsWhenMissing ? [...defaults] : []);
}

/** A copy of `scenario` whose list for `kind` has `type` added, unless blank or already there. */
export function addTypeTo(scenario, kind, type) {
  const value = String(type ?? '').trim();
  const values = typeListOf(scenario, kind);
  if (value === '' || values.includes(value)) return scenario;
  return { ...scenario, [TYPE_LISTS[kind].listField]: [...values, value] };
}

/** The lists of a Scenario as a file or object assembled from `source` (missing lists filled in per kind). */
export function typeListsFrom(source) {
  return Object.fromEntries(
    Object.entries(TYPE_LISTS).map(([kind, { listField }]) => [listField, typeListOf(source, kind)]),
  );
}

/** The kinds whose type has a document (Job description, Mandate), each with its TYPE_LISTS spec. */
export const TYPE_DOCUMENT_KINDS = Object.freeze(Object.keys(TYPE_LISTS).filter((kind) => TYPE_LISTS[kind].documentsField));

/** The Scenario's document map fields, e.g. ['bodyTypeMandates', 'roleTypeJobDescriptions']. */
export const TYPE_DOCUMENT_FIELDS = Object.freeze(TYPE_DOCUMENT_KINDS.map((kind) => TYPE_LISTS[kind].documentsField));

/** The document maps `source` has, as { field: map }; a missing or empty map is left out. */
export function typeDocumentsFrom(source) {
  return Object.fromEntries(
    TYPE_DOCUMENT_FIELDS.filter((field) => source?.[field] !== undefined && !isEmptyMap(source[field])).map((field) => [field, source[field]]),
  );
}

/**
 * The Job description or Mandate of `node`'s type ({ text?, url? }), or null: a Node
 * without a type, a type without one, and a kind with no documents all have none.
 */
export function typeDocumentOf(scenario, node) {
  const spec = TYPE_LISTS[node?.kind];
  const type = spec && node[spec.typeField];
  const doc = spec?.documentsField && type ? scenario?.[spec.documentsField]?.[type] : undefined;
  return doc && typeof doc === 'object' ? doc : null;
}

/** How many Nodes have the kind and type of `node`, itself included; 0 when it has no type. */
export function nodesOfSameType(scenario, node) {
  const field = TYPE_LISTS[node?.kind]?.typeField;
  const type = field && node[field];
  return type ? (scenario?.nodes ?? []).filter((n) => n.kind === node.kind && n[field] === type).length : 0;
}

/**
 * The place of `node`'s type in its Scenario's list for the kind (0 for the first), or
 * null for a Node without a type, a type not in the list, and a kind with no list.
 * The canvas colours a type by it.
 */
export function typeIndexOf(scenario, node) {
  const field = TYPE_LISTS[node?.kind]?.typeField;
  const index = field && node[field] ? typeListOf(scenario, node.kind).indexOf(node[field]) : -1;
  return index === -1 ? null : index;
}

function isEmptyMap(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0;
}
