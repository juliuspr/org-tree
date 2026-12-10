// New ids for things in a Scenario (and for Scenarios themselves).

/**
 * A new id `<prefix>-<random>` that is not in `taken` (any collection with
 * `has` or `includes`). Short and readable, stable once written.
 */
export function newId(prefix, taken = []) {
  const has = (id) => (taken.has ? taken.has(id) : taken.includes(id));
  for (;;) {
    const id = `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
    if (!has(id)) return id;
  }
}
