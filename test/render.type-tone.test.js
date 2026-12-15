// The colour of a Node's type tag (app/render/type-tone.js): a type from the Scenario's
// list gets its place's hue and shade; any other tag keeps its kind's colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typeTagAttrs, typeTone } from '../app/render/type-tone.js';

const scenario = { roleTypes: ['Rektor', 'Studieleder', 'Fagkontakt', 'Leder'], nodes: [] };

test("a listed type's hue spreads evenly over the list, and its shade goes in turn of three", () => {
  const tone = (roleType) => typeTone(scenario, { kind: 'role', roleType });
  assert.deepEqual(tone('Rektor'), { hue: 0, shade: 0 });
  assert.deepEqual(tone('Studieleder'), { hue: 90, shade: -1 });
  assert.deepEqual(tone('Fagkontakt'), { hue: 180, shade: 1 });
  assert.deepEqual(tone('Leder'), { hue: 270, shade: 0 });
});

test("a tag that is no listed type keeps its kind's colour: a Course's code, an unlisted type, no type", () => {
  assert.equal(typeTone(scenario, { kind: 'course', code: 'MUS101' }), null);
  assert.equal(typeTone(scenario, { kind: 'variant' }), null);
  assert.equal(typeTone(scenario, { kind: 'role', roleType: 'Dekan' }), null);
  assert.equal(typeTone(scenario, { kind: 'role' }), null);
});

test('typeTagAttrs gives a listed type the type-tone class with its hue and shade, any other tag only its class', () => {
  assert.deepEqual(typeTagAttrs(scenario, { kind: 'role', roleType: 'Fagkontakt' }, 'tag role-type'), {
    class: 'tag role-type type-tone',
    style: '--type-hue: 180; --type-shade: 1',
  });
  assert.deepEqual(typeTagAttrs(scenario, { kind: 'course', code: 'MUS101' }, 'node-type'), { class: 'node-type' });
});
