// A Job description belongs to a Role type, a Mandate to a Body type (docs/adr/0005): each is kept in
// the Scenario under the type's name, not on the Roles and Bodies of that type.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  filesFromScenario,
  nodesOfSameType,
  scenarioFromFiles,
  setTypeDocument,
  typeDocumentOf,
  validateFileContent,
  validateScenario,
} from '../app/model/index.js';

const base = () => ({
  bodyTypes: ['Styre', 'Komité'],
  roleTypes: ['Rektor', 'Fagkontakt'],
  programmeTypes: ['BA'],
  unitTypes: ['Seksjon'],
  roleTypeJobDescriptions: { Fagkontakt: { text: 'Contact for teachers' } },
  bodyTypeMandates: { Styre: { url: 'https://example.org/mandat.pdf' } },
  nodes: [
    { id: 'r1', kind: 'role', name: 'Kontakt A', roleType: 'Fagkontakt' },
    { id: 'r2', kind: 'role', name: 'Kontakt B', roleType: 'Fagkontakt' },
    { id: 'r3', kind: 'role', name: 'Rådgiver' },
    { id: 'r4', kind: 'role', name: 'Rektor', roleType: 'Rektor' },
    { id: 'b1', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'b2', kind: 'body', name: 'Klagenemnda', bodyType: 'Komité' },
  ],
  relationships: [],
  signals: [],
});
const node = (scenario, id) => scenario.nodes.find((n) => n.id === id);
const codes = (scenario) => validateScenario(scenario).map((e) => e.code);

test('a Role has the Job description of its Role type, a Body the Mandate of its Body type', () => {
  const scenario = base();
  assert.deepEqual(typeDocumentOf(scenario, node(scenario, 'r1')), { text: 'Contact for teachers' });
  assert.deepEqual(typeDocumentOf(scenario, node(scenario, 'r2')), { text: 'Contact for teachers' }, 'shared by the type');
  assert.deepEqual(typeDocumentOf(scenario, node(scenario, 'b1')), { url: 'https://example.org/mandat.pdf' });
});

test('there is no document for a Role without a type, a type without one, or another kind of Node', () => {
  const scenario = base();
  assert.equal(typeDocumentOf(scenario, node(scenario, 'r3')), null);
  assert.equal(typeDocumentOf(scenario, node(scenario, 'r4')), null);
  assert.equal(typeDocumentOf(scenario, node(scenario, 'b2')), null);
  assert.equal(typeDocumentOf({ roleTypes: ['Rektor'], nodes: [] }, { kind: 'role', roleType: 'Rektor' }), null);
  assert.equal(typeDocumentOf(scenario, { kind: 'unit', name: 'U', unitType: 'Seksjon' }), null);
});

test('nodesOfSameType counts the Nodes of the same kind and type, the Node itself included', () => {
  const scenario = base();
  assert.equal(nodesOfSameType(scenario, node(scenario, 'r1')), 2);
  assert.equal(nodesOfSameType(scenario, node(scenario, 'b1')), 1);
  assert.equal(nodesOfSameType(scenario, node(scenario, 'r3')), 0, 'a Role without a type shares nothing');
});

test('setTypeDocument sets a type\'s document and drops it once text and link are both blank', () => {
  const before = base();
  const set = setTypeDocument(before, 'role', 'Rektor', { text: 'Leads the college', url: '' });
  assert.deepEqual(set.roleTypeJobDescriptions.Rektor, { text: 'Leads the college' });
  assert.deepEqual(set.roleTypeJobDescriptions.Fagkontakt, { text: 'Contact for teachers' }, 'other types are kept');
  assert.equal(before.roleTypeJobDescriptions.Rektor, undefined, 'the original Scenario is untouched');
  assert.deepEqual(validateScenario(set), []);

  const cleared = setTypeDocument(set, 'role', 'Rektor', { text: ' ', url: '' });
  assert.deepEqual(cleared.roleTypeJobDescriptions, { Fagkontakt: { text: 'Contact for teachers' } });
  assert.deepEqual(setTypeDocument({ roleTypes: ['Rektor'], nodes: [] }, 'role', 'Rektor', { text: 'x' }).roleTypeJobDescriptions, {
    Rektor: { text: 'x' },
  }, 'a Scenario without the map gets one');
  assert.equal(setTypeDocument(base(), 'programme', 'BA', { text: 'x' }).programmeTypeDocuments, undefined,
    'only Role and Body types have a document');
});

test('the documents are valid when each is { text, url } with string values, under a type of the list', () => {
  const scenario = base();
  assert.deepEqual(codes(scenario), []);
  const withJobDescriptions = (roleTypeJobDescriptions) => ({ ...scenario, roleTypeJobDescriptions });
  assert.deepEqual(codes(withJobDescriptions({ Rektor: 'Leads' })), ['invalid-document']);
  assert.deepEqual(codes(withJobDescriptions({ Rektor: { text: 3 } })), ['invalid-document']);
  assert.deepEqual(codes(withJobDescriptions([])), ['invalid-document']);

  const [unknown] = validateScenario(withJobDescriptions({ Dekan: { text: 'x' } }));
  assert.equal(unknown.code, 'unknown-document-type');
  assert.deepEqual(unknown.params, { field: 'roleTypeJobDescriptions', type: 'Dekan' });
  assert.match(unknown.message, /Dekan/);
  const [bad] = validateScenario({ ...scenario, bodyTypeMandates: { Styre: { url: ['x'] } } });
  assert.deepEqual(bad.params, { field: 'bodyTypeMandates', type: 'Styre' });
  assert.match(bad.message, /Mandate/);
});

test('a Role or Body with a document of its own is invalid: it belongs to the type', () => {
  const scenario = base();
  scenario.nodes[0].jobDescription = { text: 'Own' };
  scenario.nodes[4].mandate = { text: 'Own' };
  const errors = validateScenario(scenario);
  assert.deepEqual(errors.map((e) => e.code), ['document-on-node', 'document-on-node']);
  const of = (id) => errors.find((e) => e.params.id === id);
  assert.deepEqual(of('r1').params, { id: 'r1', field: 'jobDescription' });
  assert.match(of('r1').message, /Role type/);
  assert.match(of('b1').message, /Body type/);
});

test('the maps are stored in the nodes file, next to the type lists, and only when there are documents', () => {
  const files = filesFromScenario(base());
  assert.deepEqual(files.nodes.roleTypeJobDescriptions, { Fagkontakt: { text: 'Contact for teachers' } });
  assert.deepEqual(files.nodes.bodyTypeMandates, { Styre: { url: 'https://example.org/mandat.pdf' } });
  assert.deepEqual(scenarioFromFiles(files), { ...base(), areas: [] });

  const plain = { ...base(), roleTypeJobDescriptions: undefined, bodyTypeMandates: undefined };
  assert.equal('roleTypeJobDescriptions' in filesFromScenario(plain).nodes, false);
  assert.equal('bodyTypeMandates' in filesFromScenario({ ...plain, bodyTypeMandates: {} }).nodes, false);
  assert.equal('roleTypeJobDescriptions' in scenarioFromFiles({ nodes: { nodes: [] } }), false);
});

test('a nodes file whose document map is not an object is refused', () => {
  assert.deepEqual(validateFileContent('nodes', { roleTypeJobDescriptions: { Rektor: { text: 'x' } }, nodes: [] }), []);
  for (const bad of [[], 'x', 3, null]) {
    assert.deepEqual(validateFileContent('nodes', { bodyTypeMandates: bad, nodes: [] }).map((e) => e.code), ['invalid-file']);
  }
});
