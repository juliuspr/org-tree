// removalEffects: what deleting a Node takes with it, a Programme's Variants included.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removalEffects } from '../app/model/index.js';

const scenario = () => ({
  nodes: [
    { id: 'p', kind: 'programme', name: 'Jazz' },
    { id: 'v1', kind: 'variant', name: 'Jazz vokal', programme: 'p' },
    { id: 'v2', kind: 'variant', name: 'Jazz gitar', programme: 'p' },
    { id: 'c', kind: 'course', name: 'Kurs' },
    { id: 'o', kind: 'programme', name: 'Other' },
    { id: 'ov', kind: 'variant', name: 'Other var', programme: 'o' },
  ],
  relationships: [
    { id: 'r1', type: 'placed_in', from: 'c', to: 'p' },
    { id: 'r2', type: 'placed_in', from: 'c', to: 'v1' },
    { id: 'r3', type: 'placed_in', from: 'c', to: 'v2' },
    { id: 'r4', type: 'placed_in', from: 'c', to: 'ov' },
  ],
  signals: [
    {
      id: 's',
      name: 'Signal',
      pathways: [
        { id: 'pw1', name: 'Via programme and variant', hops: [{ id: 'h1', from: 'c', to: 'p' }, { id: 'h2', from: 'p', to: 'v1' }] },
        { id: 'pw2', name: 'Via variant', hops: [{ id: 'h3', from: 'c', to: 'v2' }] },
        { id: 'pw3', name: 'Elsewhere', hops: [{ id: 'h4', from: 'c', to: 'ov' }] },
      ],
    },
  ],
});

test('deleting a Programme counts its Variants, and their Relationships and Pathway stops', () => {
  const effects = removalEffects(scenario(), 'p');
  assert.deepEqual(effects.variants.map((v) => v.name), ['Jazz vokal', 'Jazz gitar']);
  assert.equal(effects.relationships.length, 3);
  assert.deepEqual(effects.pathways.map(({ pathway }) => pathway.id), ['pw1', 'pw2']);
});

test('deleting any other Node covers only the Node itself', () => {
  const effects = removalEffects(scenario(), 'v1');
  assert.deepEqual(effects.variants, []);
  assert.deepEqual(effects.relationships.map((r) => r.id), ['r2']);
  assert.deepEqual(effects.pathways.map(({ pathway }) => pathway.id), ['pw1']);
});
