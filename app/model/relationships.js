// Editing Relationships. Every function is pure: it takes a Scenario and
// returns a new one, leaving the original untouched.
import { idsInScenario, newId } from './ids.js';
import { validateScenario } from './validate.js';

/**
 * Add a Relationship { type, from, to, note?, function? }. A Line replaces
 * the Line `from` already has, so this also sets or changes a Node's Line.
 *
 * Returns { scenario, relationship, errors }. `errors` lists the validation
 * errors the change would introduce (e.g. a Line cycle or a Stakeholder
 * Line); if there are any, the change is refused and `scenario` is the
 * Scenario passed in, unchanged.
 */
export function addRelationship(scenario, { type, from, to, note, function: fn }) {
  const relationship = { id: newId('r', idsInScenario(scenario)), type, from, to };
  if (note !== undefined && String(note).trim() !== '') relationship.note = note;
  if (fn !== undefined && fn !== '') relationship.function = fn;

  const relationships = scenario.relationships ?? [];
  const kept = type === 'line' ? relationships.filter((r) => !(r.type === 'line' && r.from === from)) : relationships;
  const next = { ...scenario, relationships: [...kept, relationship] };

  const errors = newErrors(scenario, next);
  return errors.length > 0 ? { scenario, relationship, errors } : { scenario: next, relationship, errors };
}

/**
 * Change the note or function of the Relationship `id`. A field set to
 * undefined, null or a blank string is removed.
 */
export function updateRelationship(scenario, id, changes) {
  return {
    ...scenario,
    relationships: (scenario.relationships ?? []).map((r) => {
      if (r.id !== id) return r;
      const next = { ...r };
      for (const [field, value] of Object.entries(changes)) {
        if (value === undefined || value === null || String(value).trim() === '') delete next[field];
        else next[field] = value;
      }
      return next;
    }),
  };
}

/** Remove the Relationship `id`. */
export function removeRelationship(scenario, id) {
  return { ...scenario, relationships: (scenario.relationships ?? []).filter((r) => r.id !== id) };
}

/** The Relationships from or to the Node `nodeId`, in file order. */
export function relationshipsOf(scenario, nodeId) {
  return (scenario.relationships ?? []).filter((r) => r.from === nodeId || r.to === nodeId);
}

/** The errors `after` has that `before` did not. */
function newErrors(before, after) {
  const key = (e) => `${e.code} ${JSON.stringify(e.params)}`;
  const existing = new Set(validateScenario(before).map(key));
  return validateScenario(after).filter((e) => !existing.has(key(e)));
}
