// The "+ Add" menu on the canvas toolbar: one button that opens a popover
// with the Node kinds to add, grouped by what they are. A Programme group is
// made from selected Programmes ("Group Programmes"), not added here.
import { h } from '../dom.js';
import { t } from '../strings.js';

const GROUPS = [
  ['organisation', ['role', 'unit', 'body', 'stakeholder']],
  ['programmes', ['programme', 'variant']],
  ['courses', ['course', 'course_part']],
];

let nextMenu = 0;

/**
 * @param {{ onAdd: (kind: string) => void }} options  called with the kind chosen
 * Returns the menu's element: the button with its popover right after it.
 */
export function addMenu({ onAdd }) {
  const id = `add-menu-${++nextMenu}`;
  const popover = h(
    'div',
    { id, class: 'add-menu-popover', popover: 'auto', role: 'group', 'aria-label': t('edit.toolbar') },
    ...GROUPS.map(([group, kinds]) =>
      h(
        'section',
        {},
        h('h3', {}, t(`edit.addGroup.${group}`)),
        ...kinds.map((kind) => h('button', { type: 'button', onclick: () => choose(kind) }, t(`kind.${kind}`))),
      ),
    ),
  );

  function choose(kind) {
    popover.hidePopover?.();
    onAdd(kind);
  }

  return h(
    'div',
    { class: 'add-menu edit-only' },
    h('button', { type: 'button', class: 'add-menu-trigger', popovertarget: id }, t('edit.addMenu')),
    popover,
  );
}
