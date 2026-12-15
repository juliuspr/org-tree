// The tables depend on NMH's own type names (ADR 0004): they are named here,
// not read from settings. Making them configurable waits for a second organisation.

/** The Role type of a Role that is Responsible for Programmes and carries an FTE share. */
export const STUDIELEDER = 'Studieleder';
/** The Role types of the contacts working under a Studieleder. */
export const FAGKONTAKT = 'Fagkontakt';
export const PROGRAMKONTAKT = 'Programkontakt';
/** The Body type of a Body that is Responsible for Programmes. */
export const PROGRAMUTVALG = 'Programutvalg';

/**
 * The categories the Studieleder load table puts first, in this order; the
 * others follow by name.
 */
export const LOAD_CATEGORY_ORDER = Object.freeze([FAGKONTAKT, 'Komiteleder', 'Komité', PROGRAMUTVALG, 'Ledergruppe']);

/** The Role types of the contacts, in the order the tables list them. */
export const CONTACT_ROLE_TYPES = Object.freeze([FAGKONTAKT, PROGRAMKONTAKT]);

/** The Role types the tables count resources for, in the order the tables list them. */
export const RESOURCE_ROLE_TYPES = Object.freeze([STUDIELEDER, ...CONTACT_ROLE_TYPES]);

/** Whether a Node is a Role that can carry Undervisere (`teachers`): the ones the tables count resources for (ADR 0004). */
export function hasTeachers(node) {
  return node.kind === 'role' && RESOURCE_ROLE_TYPES.includes(node.roleType);
}
