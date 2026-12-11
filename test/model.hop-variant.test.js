// Off-structure Hops and Variants (#43): belonging to a Programme is part of
// the structure, so a Hop between a Variant and its own Programme is
// on-structure; one to another Programme is Off-structure unless a
// Relationship connects them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHops } from '../app/model/index.js';

const scenario = (relationships = []) => ({
  nodes: [
    { id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' },
    { id: 'n-bamp', kind: 'programme', name: 'BAMP', programmeType: 'BA' },
    { id: 'n-slagverk', kind: 'variant', name: 'Slagverk', programme: 'n-bukl' },
    { id: 'n-klaver', kind: 'variant', name: 'Klaver', programme: 'n-bukl' },
    { id: 'n-utho11', kind: 'course', name: 'Hovedinstrument I', code: 'UTHO11' },
  ],
  relationships,
  signals: [],
});

const offStructure = (s, hops) => classifyHops(s, { hops }).map((h) => h.offStructure);

test('a Hop between a Variant and its own Programme is on-structure, either way', () => {
  const hops = [
    { from: 'n-slagverk', to: 'n-bukl', channel: 'email' },
    { from: 'n-bukl', to: 'n-slagverk', channel: 'meeting' },
  ];
  assert.deepEqual(offStructure(scenario(), hops), [false, false]);
});

test('a Hop between a Variant and another Programme is Off-structure unless a Relationship connects them', () => {
  const hops = [{ from: 'n-slagverk', to: 'n-bamp', channel: 'email' }];
  assert.deepEqual(offStructure(scenario(), hops), [true]);
  const advised = scenario([{ id: 'r-1', type: 'advises', from: 'n-bamp', to: 'n-slagverk' }]);
  assert.deepEqual(offStructure(advised, hops), [false]);
});

test('two Variants of the same Programme are not connected by it', () => {
  assert.deepEqual(offStructure(scenario(), [{ from: 'n-slagverk', to: 'n-klaver', channel: 'email' }]), [true]);
});

test('a Hop between a Course and a Variant it is Placed in is on-structure', () => {
  const s = scenario([{ id: 'r-1', type: 'placed_in', from: 'n-utho11', to: 'n-slagverk' }]);
  const hops = [
    { from: 'n-utho11', to: 'n-slagverk', channel: 'email' },
    { from: 'n-slagverk', to: 'n-utho11', channel: 'email' },
    { from: 'n-utho11', to: 'n-klaver', channel: 'email' },
  ];
  assert.deepEqual(offStructure(s, hops), [false, false, true]);
});
