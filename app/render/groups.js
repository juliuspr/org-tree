// Makes groups readable on the canvas without turning every Membership on.
//
// Always shown: a Leadership group carries a badge with its member count
// (top left), and each Role in a Leadership group carries a marker (top
// right), a star for its leader and a dot for other members; their tooltips
// name the group.
//
// A Body or Unit with members names its leaders in `data-leaders`, so that
// focusing it (render/focus.js) can mark them.
import { s } from '../dom.js';
import { isLeadershipGroup, membersOf } from '../model/index.js';
import { t } from '../strings.js';

/**
 * Per Node, what to add to it: Map<nodeId, { attrs, title, badges }>.
 * `attrs` are data attributes for the Node's group, `title` lines to add to
 * its tooltip and `badges` SVG elements to draw on it (centred at 0,0, the
 * Node `width` × `height`).
 */
export function groupDecorations(scenario, { width, height }) {
  const result = new Map();
  const entry = (id) => {
    if (!result.has(id)) result.set(id, { attrs: {}, title: [], badges: [] });
    return result.get(id);
  };
  const corner = { x: width / 2 - 2, y: -height / 2 + 2 }; // member markers: top right
  const countCorner = { x: -width / 2 + 2, y: -height / 2 + 2 }; // member count: top left
  const memberOf = new Map(); // Role id → [{ group, leader }] in Leadership groups

  for (const group of scenario.nodes ?? []) {
    if (group.kind !== 'body' && group.kind !== 'unit') continue;
    const members = membersOf(scenario, group.id);
    if (members.length === 0) continue;
    entry(group.id).attrs['data-leaders'] = members.filter((m) => m.leader).map((m) => m.role.id).join(' ');
    if (!isLeadershipGroup(group)) continue;

    const leaders = members.filter((m) => m.leader).map((m) => m.role.name);
    const e = entry(group.id);
    e.title.push(t('group.summary', { count: members.length, leaders }));
    e.badges.push(countBadge(countCorner, members.length));
    for (const { role, leader } of members) {
      if (!memberOf.has(role.id)) memberOf.set(role.id, []);
      memberOf.get(role.id).push({ group, leader });
    }
  }

  for (const [roleId, groups] of memberOf) {
    const e = entry(roleId);
    for (const { group, leader } of groups) {
      e.title.push(t(leader ? 'group.leaderOf' : 'group.memberOf', { name: group.name }));
    }
    e.badges.push(memberMarker(corner, groups.some((g) => g.leader)));
  }
  return result;
}

function countBadge({ x, y }, count) {
  return s(
    'g',
    { class: 'group-badge group-count', transform: `translate(${x},${y})`, 'aria-hidden': 'true' },
    s('circle', { r: 10 }),
    s('text', { 'dominant-baseline': 'central' }, String(count)),
  );
}

function memberMarker({ x, y }, leader) {
  return s(
    'g',
    {
      class: `group-badge group-marker${leader ? ' group-leader' : ''}`,
      transform: `translate(${x},${y})`,
      'aria-hidden': 'true',
    },
    s('circle', { r: leader ? 9 : 5 }),
    leader && s('text', { 'dominant-baseline': 'central' }, '★'),
  );
}
