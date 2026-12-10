// Fixed vocabularies. Relationship types are fixed in code on purpose:
// adding one is a deliberate change. Body types are data, per Scenario.

export const NODE_KINDS = Object.freeze(['role', 'unit', 'body', 'stakeholder']);

export const RELATIONSHIP_TYPES = Object.freeze([
  'line',
  'membership',
  'appoints',
  'advises',
  'stakeholder_of',
]);

/** The functions a Role can have in a Membership. */
export const MEMBERSHIP_FUNCTIONS = Object.freeze(['leader', 'secretary', 'observer', 'member']);

/** The files that make up one Scenario folder, by name. */
export const SCENARIO_FILES = Object.freeze(['nodes', 'relationships', 'signals']);
