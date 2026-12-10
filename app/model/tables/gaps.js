// What is missing before the tables add up.
import { isResourceRole, partiesOf, programmes } from './parties.js';

/**
 * The gaps in the Scenario's data, each a list of Nodes in file order:
 *   programmesWithoutStudents    Programmes with no `students`
 *   rolesWithoutFte              Studieleder, Fagkontakt and Programkontakt Roles with no FTE share
 *   programmesWithoutStudieleder Programmes no Studieleder is Responsible for (also through their Programme group)
 */
export function tableGaps(scenario) {
  const all = programmes(scenario);
  return {
    programmesWithoutStudents: all.filter((p) => p.students == null),
    rolesWithoutFte: (scenario.nodes ?? []).filter((n) => isResourceRole(n) && n.fte == null),
    programmesWithoutStudieleder: all.filter((p) => !partiesOf(scenario, p.id).studieleder),
  };
}
