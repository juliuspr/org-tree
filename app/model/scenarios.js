// Whole-Scenario operations: duplicating, and choosing ids for new Scenarios.

/** The Body types a new Scenario starts with; each Scenario can change its list. */
export const DEFAULT_BODY_TYPES = Object.freeze(['Styre', 'Ledergruppe', 'Utvalg', 'Komité', 'Fagråd']);

/** The Role types a new Scenario starts with; each Scenario can change its list. */
export const DEFAULT_ROLE_TYPES = Object.freeze(['Rektor', 'Viserektor', 'Studieleder', 'Fagseksjonsleder', 'Fagkontakt']);

/** A new, empty Scenario: no Nodes, Relationships or Signals yet. */
export function emptyScenario() {
  return { bodyTypes: [...DEFAULT_BODY_TYPES], roleTypes: [...DEFAULT_ROLE_TYPES], nodes: [], relationships: [], signals: [] };
}

/**
 * An independent copy of a Scenario. Every id is kept, so Nodes in the copy
 * can be matched with Nodes in the original when Scenarios are compared.
 */
export function duplicateScenario(scenario) {
  return structuredClone(scenario);
}

// Letters that Unicode normalisation does not split into a base letter.
const TRANSLITERATE = { æ: 'ae', ø: 'o', å: 'a', ß: 'ss' };

/**
 * A new Scenario id: a readable slug of `name` (used as its folder name),
 * with a numeric suffix if it would clash with one of `existingIds`.
 */
export function newScenarioId(name, existingIds) {
  const slug =
    String(name ?? '')
      .toLowerCase()
      .replace(/[æøåß]/g, (c) => TRANSLITERATE[c])
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'scenario';
  const taken = new Set(existingIds);
  let id = slug;
  for (let n = 2; taken.has(id); n++) id = `${slug}-${n}`;
  return id;
}
