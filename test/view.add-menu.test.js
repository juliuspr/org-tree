// The "+ Add" menu on the canvas toolbar, drawn into a fake DOM
// (test/helpers/fake-dom.js): one button that opens the Node kinds, grouped.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { addMenu } from '../app/views/add-menu.js';

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

const buttons = (root) => dom.find(root, (el) => el.tag === 'button');

test('one "+ Add" button opens the popover listing every addable kind', () => {
  const menu = addMenu({ onAdd() {} });
  const [trigger, ...items] = buttons(menu);
  assert.equal(dom.textOf(trigger), '+ Add ▾');
  const [popover] = dom.find(menu, (el) => 'popover' in el.attrs);
  assert.equal(trigger.attrs.popovertarget, popover.id);
  assert.deepEqual(
    items.map((b) => dom.textOf(b)),
    ['Role', 'Unit', 'Body', 'Stakeholder', 'Programme', 'Variant', 'Course', 'Course part'],
  );
});

test('the kinds are grouped under headings: organisation, programmes, courses', () => {
  const menu = addMenu({ onAdd() {} });
  const headings = dom.find(menu, (el) => el.tag === 'h3').map((el) => dom.textOf(el));
  assert.deepEqual(headings, ['Organisation', 'Programmes', 'Courses']);
});

test('choosing a kind adds it and closes the popover', () => {
  const added = [];
  const menu = addMenu({ onAdd: (kind) => added.push(kind) });
  const [popover] = dom.find(menu, (el) => 'popover' in el.attrs);
  let hidden = 0;
  popover.hidePopover = () => hidden++;
  buttons(menu).find((b) => dom.textOf(b) === 'Course part').dispatchEvent({ type: 'click' });
  assert.deepEqual(added, ['course_part']);
  assert.equal(hidden, 1);
});

test('two menus on one page get different popover ids', () => {
  const ids = [addMenu({ onAdd() {} }), addMenu({ onAdd() {} })].map((m) => dom.find(m, (el) => 'popover' in el.attrs)[0].id);
  assert.notEqual(ids[0], ids[1]);
});
