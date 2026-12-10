// Reading and showing the numbers typed into the tables (#30). A reading is
// { value } (undefined to clear the field) or null when the text is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countFromText, fteFromPercentText, percentFromFte } from '../app/model/index.js';

test('an FTE share is typed as a percentage and kept as a fraction', () => {
  assert.deepEqual(fteFromPercentText('12.5'), { value: 0.125 });
  assert.deepEqual(fteFromPercentText('33.3'), { value: 0.333 });
  assert.deepEqual(fteFromPercentText('100'), { value: 1 });
  assert.equal(percentFromFte(0.125), 12.5);
  assert.equal(percentFromFte(0.333), 33.3);
  assert.equal(percentFromFte(undefined), '');
});

test('a blank FTE share clears it; a negative or non-numeric one is refused', () => {
  assert.deepEqual(fteFromPercentText(''), { value: undefined });
  assert.equal(fteFromPercentText('-5'), null);
  assert.equal(fteFromPercentText('abc'), null);
});

test('students are a whole number from 0, or blank to clear', () => {
  assert.deepEqual(countFromText('12'), { value: 12 });
  assert.deepEqual(countFromText('0'), { value: 0 });
  assert.deepEqual(countFromText(' '), { value: undefined });
  assert.equal(countFromText('1.5'), null);
  assert.equal(countFromText('-1'), null);
  assert.equal(countFromText('x'), null);
});
