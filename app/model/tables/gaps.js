// What is missing before the tables add up.
import { FAGKONTAKT } from './constants.js';
import { isResourceRole, partiesOf, programmes } from './parties.js';

/**
 * The gaps in the Scenario's data, each a list of Nodes in file order:
 *   programmesWithoutStudents    Programmes with no `students`
 *   rolesWithoutFte              Studieleder, Fagkontakt and Programkontakt Roles with no FTE share
 *   programmesWithoutStudieleder Programmes no Studieleder is Responsible for (also through their Programme group)
 *   fagkontakterResponsible      Fagkontakt Roles that are Responsible for anything: a Fagkontakt
 *                                Advises Studieledere instead (ADR 0006). A warning, not a validation error.
 */
export function tableGaps(scenario) {
  const all = programmes(scenario);
  const responsible = new Set((scenario.relationships ?? []).filter((r) => r.type === 'responsible_for').map((r) => r.from));
  return {
    programmesWithoutStudents: all.filter((p) => p.students == null),
    rolesWithoutFte: (scenario.nodes ?? []).filter((n) => isResourceRole(n) && n.fte == null),
    programmesWithoutStudieleder: all.filter((p) => !partiesOf(scenario, p.id).studieleder),
    fagkontakterResponsible: (scenario.nodes ?? []).filter((n) => n.kind === 'role' && n.roleType === FAGKONTAKT && responsible.has(n.id)),
  };
}
