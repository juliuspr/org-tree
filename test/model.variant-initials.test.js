// A Variant's `initials`: the two letters on its circle in the Programme's box.
// Optional: without them the circle shows the first two letters of its name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario, variantInitials } from '../app/model/index.js';

const scenario = (extraNodes) => ({
  programmeTypes: ['BA'],
  nodes: [{ id: 'n-bukl', kind: 'programme', name: 'BUKL', programmeType: 'BA' }, ...extraNodes],
  relationships: [],
  signals: [],
});

test("a Variant's circle shows its initials, or else the first two letters of its name, in capitals", () => {
  assert.equal(variantInitials({ kind: 'variant', name: 'Slagverk', initials: 'SL' }), 'SL');
  assert.equal(variantInitials({ kind: 'variant', name: 'Messing- og treblåseinstrumenter', initials: 'mt' }), 'MT');
  assert.equal(variantInitials({ kind: 'variant', name: 'orgel' }), 'OR');
  assert.equal(variantInitials({ kind: 'variant', name: 'Sang', initials: '' }), 'SA');
});

test('only a Variant has initials, and they are one or two characters of text', () => {
  const errors = validateScenario(
    scenario([
      { id: 'n-1', kind: 'variant', name: 'Slagverk', programme: 'n-bukl', initials: 'SL' },
      { id: 'n-2', kind: 'variant', name: 'Sang', programme: 'n-bukl', initials: 'SAN' },
      { id: 'n-3', kind: 'variant', name: 'Orgel', programme: 'n-bukl', initials: 7 },
      { id: 'n-4', kind: 'course', name: 'Hovedinstrument I', initials: 'HI' },
      { id: 'n-5', kind: 'variant', name: 'Harpe', programme: 'n-bukl', initials: 'H' },
    ]),
  );
  assert.deepEqual(
    errors.map((e) => [e.code, e.params.id]),
    [
      ['invalid-initials', 'n-2'],
      ['invalid-initials', 'n-3'],
      ['invalid-initials', 'n-4'],
    ],
  );
  assert.equal(errors[0].message, 'Node "n-2" has initials: only a Variant has them, and they are one or two characters.');
});
