// Reading Pathways: Entry point and End point (derived, never stored) and
// which Hops follow a Relationship and which are Off-structure.

/** The Node where the Pathway begins: the first Hop's `from`, or null without Hops. */
export function entryPoint(pathway) {
  return pathway?.hops?.[0]?.from ?? null;
}

/** The Node where the Pathway ends: the last Hop's `to`, or null without Hops. */
export function endPoint(pathway) {
  const hops = pathway?.hops ?? [];
  return hops.length === 0 ? null : (hops[hops.length - 1].to ?? null);
}

/**
 * The Pathway's Hops in order, each as
 *   { index, from, to, channel, note?, relationships, offStructure }
 * where `relationships` lists the ids of the Relationships (of any type, in
 * either direction) between the Hop's two Nodes, and `offStructure` is true
 * when there are none. A Hop that stays at one Node is not Off-structure.
 */
export function classifyHops(scenario, pathway) {
  const between = new Map(); // "a b" (sorted) → Relationship ids
  for (const r of scenario?.relationships ?? []) {
    const key = pairKey(r.from, r.to);
    between.set(key, [...(between.get(key) ?? []), r.id]);
  }
  return (pathway?.hops ?? []).map((hop, index) => {
    const relationships = between.get(pairKey(hop.from, hop.to)) ?? [];
    return { ...hop, index, relationships, offStructure: hop.from !== hop.to && relationships.length === 0 };
  });
}

const pairKey = (a, b) => [a, b].sort().join(' ');
