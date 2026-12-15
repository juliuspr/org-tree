// The Sheets to pick from, for the Sheets tab's list: the resource Roles by
// Role type, then the Bodies by Body type.
import { t } from '../../strings.js';
import { membersOf } from '../groups.js';
import { typeListOf } from '../type-lists.js';
import { RESOURCE_ROLE_TYPES } from './constants.js';
import { isResourceRole } from './parties.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

/**
 * The sections of the list, in order:
 *   - one per Role type the tables count resources for, in the tables' order:
 *     { kind: 'role', type, nodes, fte } with the Roles of that type in file
 *     order and the sum of their FTE shares
 *   - one per Body type that has Bodies, in the Scenario's Body type list
 *     order, then a last "Body" section for Bodies without a listed Body type:
 *     { kind: 'body', type, nodes, count, members } with the Bodies in file
 *     order, how many there are, and each one's number of members by id
 */
export function sheetList(scenario) {
  const nodes = scenario.nodes ?? [];
  const roles = nodes.filter(isResourceRole);
  const roleSections = RESOURCE_ROLE_TYPES.map((type) => {
    const ofType = roles.filter((role) => role.roleType === type);
    return { kind: 'role', type, nodes: ofType, fte: sum(ofType, (role) => role.fte ?? 0) };
  });
  const bodies = nodes.filter((n) => n.kind === 'body');
  const types = typeListOf(scenario, 'body');
  const bodySection = (type, ofType) => ({ kind: 'body', type, nodes: ofType, count: ofType.length, members: Object.fromEntries(ofType.map((b) => [b.id, membersOf(scenario, b.id).length])) });
  const bodySections = [
    ...types.map((type) => bodySection(type, bodies.filter((b) => b.bodyType === type))),
    bodySection(t('kind.body'), bodies.filter((b) => !types.includes(b.bodyType))),
  ].filter((section) => section.count > 0);
  return [...roleSections, ...bodySections];
}
