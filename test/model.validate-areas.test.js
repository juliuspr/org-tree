// Validating Areas (areas.json): each rule gives a readable error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREA_COLOURS, validateScenario } from '../app/model/index.js';

const scenario = (areas) => ({
  nodes: [
    { id: 'n-a', kind: 'role', name: 'Fagkontakt A' },
    { id: 'n-b', kind: 'role', name: 'Fagkontakt B' },
    { id: 'n-p', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
    { id: 'n-v', kind: 'variant', name: 'Jazz vokal', programme: 'n-p' },
  ],
  relationships: [],
  signals: [],
  areas,
});
const area = (fields) => ({ id: 'a-1', label: 'Fagkontakter', members: ['n-a', 'n-b'], ...fields });
const codes = (areas) => validateScenario(scenario(areas)).map((e) => e.code);

test('a Scenario with well-formed Areas is valid', () => {
  assert.deepEqual(validateScenario(scenario([area({ description: 'Ikke forpliktende', colour: AREA_COLOURS[2] }), area({ id: 'a-2', members: ['n-a', 'n-p'] })])), []);
});

test('there is a palette of about six colours', () => {
  assert.ok(AREA_COLOURS.length >= 5 && AREA_COLOURS.length <= 8);
});

test('an Area member must be a Node of the Scenario', () => {
  const errors = validateScenario(scenario([area({ members: ['n-a', 'n-gone'] })]));
  assert.deepEqual(errors.map((e) => e.code), ['unknown-area-member']);
  assert.match(errors[0].message, /n-gone/);
  assert.match(errors[0].message, /a-1/);
});

test('a Variant cannot be in an Area', () => {
  assert.deepEqual(codes([area({ members: ['n-a', 'n-v'] })]), ['variant-area-member']);
});

test('a Node is in an Area at most once', () => {
  assert.deepEqual(codes([area({ members: ['n-a', 'n-b', 'n-a'] })]), ['duplicate-area-member']);
});

test('an Area id is unique', () => {
  assert.deepEqual(codes([area(), area({ label: 'Again' })]), ['duplicate-id']);
});

test('an Area id may not be used by a Node either', () => {
  assert.deepEqual(codes([area({ id: 'n-a' })]), ['duplicate-id']);
});

test('an Area has a label that is not blank', () => {
  assert.deepEqual(codes([area({ label: undefined })]), ['missing-area-label']);
  assert.deepEqual(codes([area({ label: '  ' })]), ['missing-area-label']);
});

test("an Area's colour, if given, is one of the palette's names", () => {
  assert.deepEqual(codes([area({ colour: 'chartreuse' })]), ['unknown-area-colour']);
});

test('an Area has at least one member', () => {
  assert.deepEqual(codes([area({ members: [] })]), ['empty-area']);
  assert.deepEqual(codes([area({ members: undefined })]), ['empty-area']);
});

test("an Area's description, if given, is text", () => {
  assert.deepEqual(codes([area({ description: 3 })]), ['invalid-area-description']);
});
