// Reading Pathways: Entry point and End point (derived, never stored) and
// which Hops follow a Relationship and which are Off-structure.
import { isGroupAndOwnProgramme, programmeGroupIds } from './programme-groups.js';
import { isVariantAndOwnProgramme } from './variants.js';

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
 * when there are none. A Responsible for to a Programme group also connects
 * its Role or Body to each Programme in the Programme group. A Hop between a Programme
 * group and one of its own Programmes follows the Programme group membership itself, so
 * it is not Off-structure either (its `relationships` may be empty), and nor is
 * one between a Variant and its own Programme. A Hop
 * that stays at one Node is not Off-structure.
 */
export function classifyHops(scenario, pathway) {
  const nodes = scenario?.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const groups = programmeGroupIds(nodes);
  const between = new Map(); // "a b" (sorted) → Relationship ids
  const connect = (a, b, id) => {
    const key = pairKey(a, b);
    between.set(key, [...(between.get(key) ?? []), id]);
  };
  for (const r of scenario?.relationships ?? []) {
    connect(r.from, r.to, r.id);
    if (r.type !== 'responsible_for' || !groups.has(r.to)) continue;
    for (const p of nodes) if (p.kind === 'programme' && p.group === r.to) connect(r.from, p.id, r.id);
  }
  return (pathway?.hops ?? []).map((hop, index) => {
    const relationships = between.get(pairKey(hop.from, hop.to)) ?? [];
    const structural =
      hop.from === hop.to || relationships.length > 0 || isGroupAndOwnProgramme(byId, hop.from, hop.to) || isVariantAndOwnProgramme(byId, hop.from, hop.to);
    return { ...hop, index, relationships, offStructure: !structural };
  });
}

const pairKey = (a, b) => [a, b].sort().join(' ');
