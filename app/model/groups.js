// Groups: the Roles that are members of a Body or Unit through Membership,
// and Leadership groups (Bodies of type Ledergruppe).

/** The Body type value that makes a Body a Leadership group. */
export const LEADERSHIP_GROUP_TYPE = 'Ledergruppe';

/** Whether `node` is a Leadership group: a Body of type Ledergruppe. */
export function isLeadershipGroup(node) {
  return node?.kind === 'body' && node.bodyType === LEADERSHIP_GROUP_TYPE;
}

/**
 * The members of the Body or Unit `groupId`: one entry per Membership to it,
 * in file order, as { role, relationship, function, leader } where `role` is
 * the member Node, `function` the Membership's function (null if none) and
 * `leader` whether that function is leader. Memberships from a missing Node
 * are left out.
 */
export function membersOf(scenario, groupId) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  return (scenario.relationships ?? [])
    .filter((r) => r.type === 'membership' && r.to === groupId && byId.has(r.from))
    .map((r) => ({
      role: byId.get(r.from),
      relationship: r,
      function: r.function ?? null,
      leader: r.function === 'leader',
    }));
}
