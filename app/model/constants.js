// Fixed vocabularies. Relationship types are fixed in code on purpose:
// adding one is a deliberate change. Body and Role types are data, per Scenario.

export const NODE_KINDS = Object.freeze(['role', 'unit', 'body', 'stakeholder', 'programme']);

export const RELATIONSHIP_TYPES = Object.freeze([
  'line',
  'membership',
  'appoints',
  'advises',
  'stakeholder_of',
  'responsible_for',
]);

/** The Programme types. Fixed, unlike Body and Role types; Other covers the rest. */
export const PROGRAMME_TYPES = Object.freeze(['BA', 'MA', 'VU', 'Other']);

/** The functions a Role can have in a Membership. */
export const MEMBERSHIP_FUNCTIONS = Object.freeze(['leader', 'secretary', 'observer', 'member']);

/** The files that make up one Scenario folder, by name. */
export const SCENARIO_FILES = Object.freeze(['nodes', 'relationships', 'signals']);

/** Where a Pathway ends up. */
export const PATHWAY_OUTCOMES = Object.freeze(['decided', 'archived', 'lost', 'unknown']);

/** Suggested Hop channels. A channel is free text; these are only offered. */
export const HOP_CHANNELS = Object.freeze(['email', 'meeting', 'archive case', 'verbal', 'phone']);
