// The Body sheet (#50): one Body's figures, members, Programmes and everyone
// it deals with, beside the Role sheet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodySheet } from '../app/model/index.js';

const scenario = () => ({
  nodes: [
    { id: 'pu', kind: 'body', name: 'PU Komposisjon', bodyType: 'Programutvalg' },
    { id: 'sl1', kind: 'role', name: 'Komposisjon', roleType: 'Studieleder' },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt' },
    { id: 'stud', kind: 'role', name: 'Studentrepresentant' },
    { id: 'styre', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon', programmeType: 'BA', group: 'g', students: 10 },
    { id: 'p-ma', kind: 'programme', name: 'Komposisjon', programmeType: 'MA', group: 'g', students: 6 },
    { id: 'p-jazz', kind: 'programme', name: 'Jazz', programmeType: 'BA', students: 5 },
  ],
  relationships: [
    { id: 'm1', type: 'membership', from: 'sl1', to: 'pu', function: 'leader' },
    { id: 'm2', type: 'membership', from: 'stud', to: 'pu' },
    { id: 'r1', type: 'responsible_for', from: 'pu', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'pu', to: 'p-ma' }, // also through the group: counted once
    { id: 'r3', type: 'responsible_for', from: 'pu', to: 'p-jazz' },
    { id: 'r4', type: 'responsible_for', from: 'fk', to: 'p-jazz' },
    { id: 'r5', type: 'appoints', from: 'styre', to: 'pu' },
    { id: 'r6', type: 'responsible_for', from: 'sl1', to: 'g' },
  ],
  signals: [],
});

test('a Node that is not a Body has no Body sheet', () => {
  assert.equal(bodySheet(scenario(), 'sl1'), null);
  assert.equal(bodySheet(scenario(), 'p-jazz'), null);
  assert.equal(bodySheet(scenario(), 'nobody'), null);
});

test('the figures are the members and the students of its Programmes, each Programme counted once', () => {
  const sheet = bodySheet(scenario(), 'pu');
  assert.equal(sheet.body.id, 'pu');
  assert.deepEqual(sheet.figures, { members: 2, students: 21 });
});

test('the members carry their function and whether they have a Sheet', () => {
  assert.deepEqual(bodySheet(scenario(), 'pu').members.map((m) => [m.role.id, m.function, m.hasSheet]), [
    ['sl1', 'leader', true],
    ['stud', null, false],
  ]);
});

test('the Programmes are rows, a Programme group above its Programmes', () => {
  assert.deepEqual(bodySheet(scenario(), 'pu').rows.map((row) => [row.kind, row.kind === 'group' ? row.group.id : row.programme.id, row.relationship?.id ?? null]), [
    ['group', 'g', 'r1'],
    ['programme', 'p-ba', null],
    ['programme', 'p-ma', 'r2'],
    ['programme', 'p-jazz', 'r3'],
  ]);
});

test('Deals with leaves out the Body\'s members', () => {
  const { counterparts } = bodySheet(scenario(), 'pu');
  assert.deepEqual(counterparts.map((c) => [c.category, c.items.map((i) => [i.node.id, i.hasSheet])]), [
    ['Fagkontakt', [['fk', true]]],
    ['Styre', [['styre', true]]],
  ]);
});

test('a Body with no members and no Programmes has an empty sheet', () => {
  assert.deepEqual(bodySheet(scenario(), 'styre').figures, { members: 0, students: 0 });
  assert.deepEqual(bodySheet(scenario(), 'styre').members, []);
  assert.deepEqual(bodySheet(scenario(), 'styre').rows, []);
});
