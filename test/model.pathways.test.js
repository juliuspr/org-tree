// Pathways through the model module: Entry and End point, Off-structure Hops.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops, endPoint, entryPoint } from '../app/model/index.js';

const scenario = () => ({
  bodyTypes: ['Styre', 'Utvalg'],
  nodes: [
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    { id: 'n-adviser', kind: 'role', name: 'Rådgiver' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
  ],
  relationships: [
    { id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' },
    { id: 'r-2', type: 'line', from: 'n-unit', to: 'n-rector' },
    { id: 'r-3', type: 'line', from: 'n-adviser', to: 'n-unit' },
    { id: 'r-4', type: 'stakeholder_of', from: 'n-students', to: 'n-unit' },
  ],
  signals: [],
});

const pathway = (hops) => ({ id: 'p-1', name: 'as it is', outcome: 'unknown', hops });

test('the Entry point is where the first Hop starts and the End point where the last Hop ends', () => {
  const p = pathway([
    { from: 'n-students', to: 'n-unit', channel: 'email' },
    { from: 'n-unit', to: 'n-adviser', channel: 'archive case' },
    { from: 'n-adviser', to: 'n-rector', channel: 'meeting' },
  ]);
  assert.equal(entryPoint(p), 'n-students');
  assert.equal(endPoint(p), 'n-rector');
});

test("a Pathway with one Hop starts and ends at that Hop's ends", () => {
  const p = pathway([{ from: 'n-students', to: 'n-board', channel: 'email' }]);
  assert.equal(entryPoint(p), 'n-students');
  assert.equal(endPoint(p), 'n-board');
});

test('a Pathway without Hops has no Entry point or End point', () => {
  assert.equal(entryPoint(pathway([])), null);
  assert.equal(endPoint(pathway([])), null);
  assert.equal(entryPoint({ id: 'p', name: 'x', outcome: 'unknown' }), null);
});

test('a Hop between Nodes that no Relationship connects is Off-structure, in either direction', () => {
  const p = pathway([
    { from: 'n-students', to: 'n-unit', channel: 'email' }, // Stakeholder of
    { from: 'n-unit', to: 'n-adviser', channel: 'verbal' }, // Line, against its direction
    { from: 'n-adviser', to: 'n-board', channel: 'email' }, // nothing
  ]);
  assert.deepEqual(
    classifyHops(scenario(), p).map((h) => [h.from, h.to, h.offStructure]),
    [
      ['n-students', 'n-unit', false],
      ['n-unit', 'n-adviser', false],
      ['n-adviser', 'n-board', true],
    ],
  );
});

test('a classified Hop lists the Relationships it follows and keeps its channel and note', () => {
  const p = pathway([{ from: 'n-students', to: 'n-unit', channel: 'email', note: 'Via the portal' }]);
  const [hop] = classifyHops(scenario(), p);
  assert.deepEqual(hop.relationships, ['r-4']);
  assert.equal(hop.channel, 'email');
  assert.equal(hop.note, 'Via the portal');
  assert.equal(hop.index, 0);
});
