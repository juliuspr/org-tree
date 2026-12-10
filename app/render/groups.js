// Makes groups readable on the canvas without turning every Membership on.
//
// Always shown: a Leadership group carries a badge with its member count
// (top left), and each Role in a Leadership group carries a marker (top
// right), a star for its leader and a dot for other members; their tooltips
// name the group.
//
// On focus (hovering a Body or Unit with members, or selecting it): the group
// and its members are highlighted, everything else is dimmed, and the
// Memberships to the group are drawn with their functions even when the
// Membership overlay is toggled off. Focus works with classes, so it needs
// no redraw and works in read-only mode too.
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
    entry(group.id).attrs['data-members'] = members.map((m) => m.role.id).join(' ');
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

/**
 * Focus the group `groupId` in the drawn `layer` (null clears the focus).
 * A Node that has no members is not a group: focusing it clears the focus.
 */
export function focusGroup(layer, groupId) {
  const canvas = layer.ownerSVGElement ?? layer;
  for (const el of layer.querySelectorAll('.focus-group, .focus-member, .focus-leader, .focus-rel')) {
    el.classList.remove('focus-group', 'focus-member', 'focus-leader', 'focus-rel');
  }
  const group = groupId ? layer.querySelector(`.node[data-id="${CSS.escape(groupId)}"][data-members]`) : null;
  canvas.classList.toggle('group-focus', Boolean(group));
  if (!group) return;

  group.classList.add('focus-group');
  const ids = (name) => (group.getAttribute(name) ?? '').split(' ').filter(Boolean);
  for (const id of ids('data-members')) layer.querySelector(`.node[data-id="${CSS.escape(id)}"]`)?.classList.add('focus-member');
  for (const id of ids('data-leaders')) layer.querySelector(`.node[data-id="${CSS.escape(id)}"]`)?.classList.add('focus-leader');
  for (const el of layer.querySelectorAll(`.rel-membership[data-to="${CSS.escape(groupId)}"]`)) el.classList.add('focus-rel');
}

/**
 * Focus a group while the pointer is over it; otherwise focus the selected
 * Node (`selected()` returns its id or null). Returns a function that stops.
 */
export function followGroupHover(svg, layer, selected) {
  let hovered = null;
  const over = (event) => {
    const id = event.target.closest?.('.node[data-members]')?.getAttribute('data-id') ?? null;
    if (id === hovered) return;
    hovered = id;
    focusGroup(layer, id ?? selected());
  };
  const leave = () => {
    if (hovered === null) return;
    hovered = null;
    focusGroup(layer, selected());
  };
  svg.addEventListener('pointerover', over);
  svg.addEventListener('pointerleave', leave);
  return () => {
    svg.removeEventListener('pointerover', over);
    svg.removeEventListener('pointerleave', leave);
  };
}
