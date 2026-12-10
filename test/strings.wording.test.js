// Side-panel wording that must stay clear to readers whose first language
// isn't English: who is Responsible reads with them as the subject, and the
// Role metadata labels explain themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t } from '../app/strings.js';

test('an incoming Responsible for names who is Responsible as the subject', () => {
  assert.equal(t('rel.in.responsible_for', { name: 'PU' }), 'PU is Responsible for it');
  assert.equal(
    t('programmeGroup.inChargeThrough', { name: 'PU', group: 'Kirkemusikk' }),
    'PU is Responsible for it, through the Programme group Kirkemusikk',
  );
});

test('no user-facing string says "in the charge of"', () => {
  const source = readFileSync(new URL('../app/strings.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /in the charge/i);
});

test('Position share (FTE) and Number of people have plain labels and a hint', () => {
  assert.equal(t('field.fte'), 'Position share (FTE)');
  assert.equal(t('field.headcount'), 'Number of people');
  assert.match(t('field.fte.hint'), /full-time position/);
  assert.match(t('field.headcount.hint'), /how many people/i);
});

test('empty optional fields collapse to a "+" link', () => {
  assert.equal(t('edit.addField', { field: t('field.description') }), '+ Description');
  assert.equal(t('edit.addField', { field: t('rel.note') }), '+ Note');
});

test('a type field adds a new type behind a "+ New" button, which can be cancelled', () => {
  assert.equal(t('edit.showNewType'), '+ New');
  assert.equal(t('edit.cancel'), 'Cancel');
});

test('the Line is a card in the Relationships list, with a short Change button', () => {
  assert.equal(t('rel.changeLineShort'), 'Change…');
  assert.equal(t('edit.addField', { field: t('rel.add') }), '+ Add a Relationship');
});
