// What a Node's card lists in presentation mode, through the model module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardOf } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder'],
  programmeTypes: ['BA', 'MA'],
  nodes: [
    { id: 'sl', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder' },
    { id: 'sec', kind: 'role', name: 'Sekretær' },
    { id: 'pu', kind: 'body', name: 'Programutvalg A', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Jazz' },
    { id: 'ba', kind: 'programme', name: 'Jazz', programmeType: 'BA', group: 'g' },
    { id: 'ma', kind: 'programme', name: 'Jazz', programmeType: 'MA', group: 'g' },
    { id: 'v', kind: 'variant', name: 'Vocal', programme: 'ba' },
    { id: 'c', kind: 'course', name: 'Harmony', code: 'UTHO11' },
    { id: 'cp', kind: 'course_part', name: 'Harmony 1' },
  ],
  relationships: [
    { id: 'm1', type: 'membership', from: 'sl', to: 'pu', function: 'leader' },
    { id: 'm2', type: 'membership', from: 'sec', to: 'pu' },
    { id: 'r1', type: 'responsible_for', from: 'sl', to: 'ba' },
    { id: 'r2', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r3', type: 'responsible_for', from: 'sl', to: 'c' },
    { id: 'p1', type: 'part_of', from: 'cp', to: 'c' },
    { id: 'p2', type: 'placed_in', from: 'c', to: 'v' },
  ],
  signals: [],
});
const card = (id, current = scenario()) => cardOf(current, current.nodes.find((n) => n.id === id));

test('a Body lists its members with their function, and what it is Responsible for, typed', () => {
  assert.deepEqual(card('pu'), [
    { list: 'members', items: [{ name: 'Studieleder A', function: 'leader' }, { name: 'Sekretær', function: null }] },
    { list: 'responsible.out', items: [{ name: 'Jazz', type: 'BA, MA' }] },
  ]);
});

test('a Role lists what it is Responsible for', () => {
  assert.deepEqual(card('sl'), [
    { list: 'responsible.out', items: [{ name: 'Jazz', type: 'BA' }, { name: 'Harmony', type: 'UTHO11' }] },
  ]);
});

test('a Programme lists its group, its Variants, and who is Responsible, directly and through its group', () => {
  assert.deepEqual(card('ba'), [
    { list: 'programmeGroup', items: [{ name: 'Jazz' }] },
    { list: 'variants', items: [{ name: 'Vocal' }] },
    {
      list: 'responsible.in',
      items: [
        { name: 'Studieleder A', type: 'Studieleder' },
        { name: 'Programutvalg A', type: 'Programutvalg', through: 'Jazz' },
      ],
    },
  ]);
});

test('a Programme group lists its Programmes and who is Responsible for it', () => {
  assert.deepEqual(card('g'), [
    { list: 'programmes', items: [{ name: 'Jazz', type: 'BA' }, { name: 'Jazz', type: 'MA' }] },
    { list: 'responsible.in', items: [{ name: 'Programutvalg A', type: 'Programutvalg' }] },
  ]);
});

test('a Variant lists its Programme and the Courses placed in it', () => {
  assert.deepEqual(card('v'), [
    { list: 'programme', items: [{ name: 'Jazz', type: 'BA' }] },
    { list: 'placed_in.in', items: [{ name: 'Harmony', type: 'UTHO11' }] },
  ]);
});

test('Part of and Placed in list the Nodes at the other end, whichever end this Node is', () => {
  assert.deepEqual(card('c'), [
    { list: 'part_of.in', items: [{ name: 'Harmony 1', type: null }] },
    { list: 'placed_in.out', items: [{ name: 'Vocal', type: 'Jazz' }] },
    { list: 'responsible.in', items: [{ name: 'Studieleder A', type: 'Studieleder' }] },
  ]);
  assert.deepEqual(card('cp'), [{ list: 'part_of.out', items: [{ name: 'Harmony', type: 'UTHO11' }] }]);
});

test('a Node with nothing related lists nothing, and Relationships to missing Nodes are left out', () => {
  const current = scenario();
  current.relationships.push({ id: 'x', type: 'responsible_for', from: 'sec', to: 'gone' });
  current.nodes.find((n) => n.id === 'v').programme = 'gone';
  current.nodes.find((n) => n.id === 'ma').group = 'gone';
  assert.deepEqual(card('sec', current), []);
  assert.deepEqual(card('ma', current), []);
  assert.deepEqual(card('v', current), [{ list: 'placed_in.in', items: [{ name: 'Harmony', type: 'UTHO11' }] }]);
});
