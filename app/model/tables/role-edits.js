// Edits the Role sheet makes. Pure, like the model's other edits: a Scenario
// in, a new Scenario out.

/**
 * Remove the Role's `roleId` Responsible for to `targetId` (a Programme or a
 * Programme group), and nothing else: the Programme or group stays, and so
 * does everyone else's Responsible for. Removing the one to a Programme group
 * takes the Role off each Programme in it at once; the group is not broken up.
 */
export function removeResponsibleFor(scenario, roleId, targetId) {
  return {
    ...scenario,
    relationships: (scenario.relationships ?? []).filter((r) => !(r.type === 'responsible_for' && r.from === roleId && r.to === targetId)),
  };
}
