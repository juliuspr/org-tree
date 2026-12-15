// Who is Responsible for what, as the tables read it: group-aware lookups
// over the Responsible for Relationships. A Role or Body Responsible for a
// Programme group is Responsible for each Programme in it.
import { programmesOf, responsibleFor } from '../programme-groups.js';
import { FAGKONTAKT, PROGRAMKONTAKT, PROGRAMUTVALG, RESOURCE_ROLE_TYPES, STUDIELEDER } from './constants.js';

const isStudieleder = (node) => node.kind === 'role' && node.roleType === STUDIELEDER;
const isProgramutvalg = (node) => node.kind === 'body' && node.bodyType === PROGRAMUTVALG;
// A Fagkontakt Advises Studieledere and is never a Contact (ADR 0006).
const isContact = (node) => node.kind === 'role' && node.roleType === PROGRAMKONTAKT;

/** Whether `node` is a Role of a type the tables count resources for (Studieleder, Fagkontakt, Programkontakt). */
export function isResourceRole(node) {
  return node.kind === 'role' && RESOURCE_ROLE_TYPES.includes(node.roleType);
}

/** The Studieleder Roles of the Scenario, in file order. */
export function studieledere(scenario) {
  return (scenario.nodes ?? []).filter(isStudieleder);
}

/** The Programmes of the Scenario (not Programme groups), in file order. */
export function programmes(scenario) {
  return (scenario.nodes ?? []).filter((n) => n.kind === 'programme');
}

/**
 * The Programmes the Role or Body `id` is Responsible for: those it has a
 * Responsible for to, and each Programme of a Programme group it has one to.
 * Each once, in the order of its Relationships.
 */
export function programmesOfRole(scenario, id) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const found = new Map();
  for (const r of scenario.relationships ?? []) {
    if (r.type !== 'responsible_for' || r.from !== id) continue;
    const target = byId.get(r.to);
    const reached = target?.kind === 'programme' ? [target] : target?.kind === 'programme_group' ? programmesOf(scenario, target.id) : [];
    for (const p of reached) found.set(p.id, p);
  }
  return [...found.values()];
}

/**
 * The Studieleder Roles the Role `id` Advises (a Fagkontakt's, ADR 0006), each
 * once, in the order of its Relationships. An Advises to a Programme, a
 * Programme group or any other Role does not count.
 */
export function advisedStudieledere(scenario, id) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const found = new Map();
  for (const r of scenario.relationships ?? []) {
    if (r.type === 'advises' && r.from === id && byId.has(r.to) && isStudieleder(byId.get(r.to))) found.set(r.to, byId.get(r.to));
  }
  return [...found.values()];
}

/**
 * The Fagkontakt Roles that Advise the Studieleder `id` (ADR 0006), each once,
 * in the order of the Relationships.
 */
export function advisingFagkontakter(scenario, id) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const found = new Map();
  for (const r of scenario.relationships ?? []) {
    const from = byId.get(r.from);
    if (r.type === 'advises' && r.to === id && from?.kind === 'role' && from.roleType === FAGKONTAKT) found.set(from.id, from);
  }
  return [...found.values()];
}

/**
 * The Programmes a Role serves: for a Fagkontakt, the Programmes of the
 * Studieledere it Advises (ADR 0006); for any other, the Programmes it is
 * Responsible for (programmesOfRole). Each once.
 */
export function programmesServed(scenario, role) {
  if (role.roleType !== FAGKONTAKT) return programmesOfRole(scenario, role.id);
  const found = new Map();
  for (const sl of advisedStudieledere(scenario, role.id)) for (const p of programmesOfRole(scenario, sl.id)) found.set(p.id, p);
  return [...found.values()];
}

/**
 * Who is Responsible for the Programme or Programme group `id`, sorted by
 * what they are:
 *   studieleder, programutvalg   the first Role or Body of that type, or null
 *   studielederVia, programutvalgVia
 *                                the Programme group the Responsible for goes
 *                                through (null when it goes to `id` itself)
 *   contacts                     every Programkontakt (a Fagkontakt Responsible
 *                                for it is a gap, not a Contact: see tableGaps)
 * A Responsible for to the Programme itself comes before one to its group.
 */
export function partiesOf(scenario, id) {
  const entries = responsibleFor(scenario, id);
  const first = (test) => entries.find((e) => test(e.node));
  const studieleder = first(isStudieleder);
  const programutvalg = first(isProgramutvalg);
  return {
    studieleder: studieleder?.node ?? null,
    studielederVia: studieleder?.group ?? null,
    programutvalg: programutvalg?.node ?? null,
    programutvalgVia: programutvalg?.group ?? null,
    contacts: [...new Map(entries.filter((e) => isContact(e.node)).map((e) => [e.node.id, e.node])).values()],
  };
}
