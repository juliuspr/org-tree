// Whole-Scenario operations: duplicating, and choosing ids for new Scenarios.

import { TYPE_LISTS } from './type-lists.js';

/** A new, empty Scenario: the default type lists, and no Nodes, Relationships or Signals yet. */
export function emptyScenario() {
  const lists = Object.fromEntries(Object.values(TYPE_LISTS).map(({ listField, defaults }) => [listField, [...defaults]]));
  return { ...lists, nodes: [], relationships: [], signals: [], areas: [] };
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
