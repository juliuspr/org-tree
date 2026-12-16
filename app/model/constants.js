// Fixed vocabularies. Relationship types are fixed in code on purpose:
// adding one is a deliberate change. Body, Role, Programme and Unit types are data, per Scenario (type-lists.js).

export const NODE_KINDS = Object.freeze(['role', 'unit', 'body', 'stakeholder', 'programme', 'programme_group', 'variant', 'course', 'course_part']);

/** The Node kinds outside the tree: they have no Line, and are never the target of one. */
export const OUTSIDE_TREE_KINDS = Object.freeze(['stakeholder', 'programme', 'programme_group', 'variant', 'course', 'course_part']);

/** The kinds that get a row of their own below the Programme band in the layout, top to bottom. */
export const ROWS_BELOW_PROGRAMMES = Object.freeze(['course', 'course_part']);

/** The Node kinds a Responsible for may start from, and may point to. */
export const RESPONSIBLE_FROM_KINDS = Object.freeze(['role', 'body']);
export const RESPONSIBLE_TO_KINDS = Object.freeze(['programme', 'programme_group', 'variant', 'course', 'course_part']);

/** Whether a Node `kind` is outside the tree. */
export function isOutsideTree(kind) {
  return OUTSIDE_TREE_KINDS.includes(kind);
}

export const RELATIONSHIP_TYPES = Object.freeze([
  'line',
  'membership',
  'appoints',
  'advises',
  'stakeholder_of',
  'responsible_for',
  'part_of',
  'placed_in',
]);

/** The Relationship types left out of the UI for now: not drawn, listed or offered. The data may still hold them. */
export const HIDDEN_RELATIONSHIP_TYPES = Object.freeze(['appoints']);

/** Whether the UI shows Relationships of `type`. */
export function isShownRelationshipType(type) {
  return !HIDDEN_RELATIONSHIP_TYPES.includes(type);
}

/**
 * The Relationship types between Courses, Course parts, Variants and Programmes: the kinds each
 * may start from and point to. Each is unique per (from, to) pair.
 */
export const COURSE_RELATIONSHIP_ENDS = Object.freeze({
  part_of: Object.freeze({ from: Object.freeze(['course_part']), to: Object.freeze(['course']) }),
  placed_in: Object.freeze({ from: Object.freeze(['course']), to: Object.freeze(['variant', 'programme']) }),
});

/** The functions a Role can have in a Membership. */
export const MEMBERSHIP_FUNCTIONS = Object.freeze(['leader', 'secretary', 'observer', 'member']);

/** The files that make up one Scenario folder, by name. */
export const SCENARIO_FILES = Object.freeze(['nodes', 'relationships', 'signals', 'areas']);

/**
 * The names of the Area tints, in the order an Area without a colour takes
 * them (by its index in the Scenario's list). The tints themselves are in the styles.
 */
export const AREA_COLOURS = Object.freeze(['blue', 'green', 'amber', 'rose', 'violet', 'teal']);

/** Where a Pathway ends up. */
export const PATHWAY_OUTCOMES = Object.freeze(['decided', 'archived', 'lost', 'unknown']);

/** Suggested Hop channels. A channel is free text; these are only offered. */
export const HOP_CHANNELS = Object.freeze(['email', 'meeting', 'archive case', 'verbal', 'phone']);
