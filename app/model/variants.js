// Variants: a set of Courses within a Programme for some of its students.
// A Variant belongs to exactly one Programme through its `programme` field,
// the way a Programme belongs to a Programme group through `group`.

/** The Variants of the Programme `programmeId`, in file order. */
export function variantsOf(scenario, programmeId) {
  return (scenario.nodes ?? []).filter((n) => n.kind === 'variant' && n.programme === programmeId);
}

/** The two letters on the Variant `variant`'s circle: its `initials`, or else the first two letters of its name, in capitals. */
export function variantInitials(variant) {
  return (variant.initials || String(variant.name ?? '').trim().slice(0, 2)).toUpperCase();
}

/** The Programme the Variant `variant` belongs to, or null if it names none of the Scenario's. */
export function programmeOf(scenario, variant) {
  return (scenario.nodes ?? []).find((n) => n.kind === 'programme' && n.id === variant.programme) ?? null;
}

/**
 * Whether the Nodes `a` and `b` are, in either order, a Variant and its own
 * Programme. `byId` is a Map of the Scenario's Nodes by id, built once by the caller.
 */
export function isVariantAndOwnProgramme(byId, a, b) {
  const owns = (programme, variant) =>
    byId.get(programme)?.kind === 'programme' && byId.get(variant)?.kind === 'variant' && byId.get(variant).programme === programme;
  return owns(a, b) || owns(b, a);
}
