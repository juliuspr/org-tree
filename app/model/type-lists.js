// The per-Scenario type lists: Body, Role, Programme and Unit types. All
// kinds are handled from this one table (defaults, adding to the list,
// validation, the editor's selector), so a new kind of list is one more
// entry here, plus its default list and strings.
import { RESOURCE_ROLE_TYPES } from './tables/constants.js';

/** The Body types a new Scenario starts with; each Scenario can change its list. */
export const DEFAULT_BODY_TYPES = Object.freeze(['Styre', 'Ledergruppe', 'Utvalg', 'Komité', 'Fagråd']);

/** The Role types a new Scenario starts with; each Scenario can change its list. */
export const DEFAULT_ROLE_TYPES = Object.freeze(['Rektor', 'Viserektor', 'Studieleder', 'Fagseksjonsleder', 'Fagkontakt']);

/** The Role types whose Roles have Undervisere (`teachers`): the ones the tables count resources for (ADR 0004). */
export const TEACHER_ROLE_TYPES = RESOURCE_ROLE_TYPES;

/** Whether a Node is a Role that can carry Undervisere. */
export function hasTeachers(node) {
  return node.kind === 'role' && TEACHER_ROLE_TYPES.includes(node.roleType);
}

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
 * validation error's code and strings key.
 */
export const TYPE_LISTS = Object.freeze({
  body: {
    typeField: 'bodyType',
    listField: 'bodyTypes',
    defaults: DEFAULT_BODY_TYPES,
    required: true,
    defaultsWhenMissing: false,
    code: 'unknown-body-type',
    message: 'error.unknownBodyType',
  },
  role: {
    typeField: 'roleType',
    listField: 'roleTypes',
    defaults: DEFAULT_ROLE_TYPES,
    required: false,
    defaultsWhenMissing: false,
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
