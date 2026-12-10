import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTSIDE_TREE_KINDS, RESPONSIBLE_FROM_KINDS, RESPONSIBLE_TO_KINDS, isOutsideTree } from '../app/model/index.js';

test('the kinds outside the tree are Stakeholder, Programme and Programme group', () => {
  assert.deepEqual([...OUTSIDE_TREE_KINDS], ['stakeholder', 'programme', 'programme_group']);
  assert.equal(isOutsideTree('programme'), true);
  assert.equal(isOutsideTree('role'), false);
});

test('a Responsible for goes from a Role or Body to a Programme or Programme group', () => {
  assert.deepEqual([...RESPONSIBLE_FROM_KINDS], ['role', 'body']);
  assert.deepEqual([...RESPONSIBLE_TO_KINDS], ['programme', 'programme_group']);
});
