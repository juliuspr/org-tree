// Areas: labelled outlines around chosen Nodes, kept in areas.json (see
// docs/adr/0007-areas-are-not-nodes.md). Every function is pure.

/** An Area's member ids; none if the list is missing or broken (hand-edited data). */
export function membersOfArea(area) {
  return Array.isArray(area?.members) ? area.members : [];
}

/** The Areas that removing the Nodes `ids` would leave without members. */
export function areasEmptiedBy(scenario, ids) {
  const gone = new Set(ids);
  return (scenario.areas ?? []).filter((area) => {
    const members = membersOfArea(area);
    return members.length > 0 && members.every((member) => gone.has(member));
  });
}

/**
 * The Scenario without the Node `id` in its Areas, leaving out any Area
 * that has no members left. A Scenario without Areas is returned as it is.
 */
export function removeNodeFromAreas(scenario, id) {
  if (!scenario.areas) return scenario;
  const areas = scenario.areas
    .map((area) => (membersOfArea(area).includes(id) ? { ...area, members: area.members.filter((m) => m !== id) } : area))
    .filter((area) => membersOfArea(area).length > 0);
  return { ...scenario, areas };
}
