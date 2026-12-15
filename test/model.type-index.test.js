// A Node's type has a place in its Scenario's type list; the canvas colours the type tag by that place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typeIndexOf } from '../app/model/index.js';

const scenario = {
  bodyTypes: ['Styre', 'Komité'],
  roleTypes: ['Rektor', 'Fagkontakt'],
  nodes: [],
};

test('typeIndexOf is the place of the Node type in its kind’s type list', () => {
  assert.equal(typeIndexOf(scenario, { kind: 'role', roleType: 'Fagkontakt' }), 1);
  assert.equal(typeIndexOf(scenario, { kind: 'body', bodyType: 'Styre' }), 0);
  assert.equal(typeIndexOf(scenario, { kind: 'programme', programmeType: 'VU' }), 2, 'a missing Programme type list means the defaults');
});

test('typeIndexOf is null for a Node without a listed type, and for kinds without type lists', () => {
  assert.equal(typeIndexOf(scenario, { kind: 'role' }), null);
  assert.equal(typeIndexOf(scenario, { kind: 'role', roleType: 'Dekan' }), null);
  assert.equal(typeIndexOf(scenario, { kind: 'course', code: 'MUS101' }), null);
});
