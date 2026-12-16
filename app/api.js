// Client for the server's JSON API. Every call throws an Error with a
// readable message on failure. In read-only mode (see read-only.js) reads
// come straight from the data files and every write is refused.
import { createStaticSource } from './data-source.js';
import { dataUrl, isReadOnly } from './read-only.js';
import { t } from './strings.js';

let staticSource;
const files = () => (staticSource ??= createStaticSource(dataUrl()));

async function request(path, options) {
  if (isReadOnly() && (options?.method ?? 'GET') !== 'GET') throw new Error(t('readOnly.refused'));
  const res = await fetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // `status` and `body` let callers tell a conflict (409) or invalid data
    // (422, with body.errors) from other failures.
    throw Object.assign(new Error(body.error ?? `${res.status} ${res.statusText}`), { status: res.status, body });
  }
  return body;
}

/** [{ id, name, description, lastChanged }] */
export async function listScenarios() {
  if (isReadOnly()) return files().listScenarios();
  return (await request('/api/scenarios')).scenarios;
}

/** { id, name, description, files: { nodes|relationships|signals|areas: { version, content } } } */
export function readScenario(id) {
  if (isReadOnly()) return files().readScenario(id);
  return request(`/api/scenarios/${encodeURIComponent(id)}`);
}

// Managing Scenarios. Each resolves to the Scenario's { id, name, description }.

const json = (method, body) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

/** Create a new, empty Scenario. */
export function createScenario({ name, description }) {
  return request('/api/scenarios', json('POST', { name, description }));
}

/** Copy a Scenario, keeping its Node ids. */
export function duplicateScenario(id, { name, description }) {
  return request(`/api/scenarios/${encodeURIComponent(id)}/duplicate`, json('POST', { name, description }));
}

/** Rename a Scenario and/or change its description. */
export function updateScenario(id, { name, description }) {
  return request(`/api/scenarios/${encodeURIComponent(id)}`, json('PATCH', { name, description }));
}

/** Delete a Scenario and its data. */
export function deleteScenario(id) {
  return request(`/api/scenarios/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/**
 * Write one Scenario file (nodes, relationships or signals), based on the
 * file's version token from when it was read (null for a missing file).
 * Resolves to { version }, the new token. Fails with status 409 (the file
 * changed meanwhile; body.current is the file now) or 422 (the Scenario
 * would be invalid; body.errors lists readable messages).
 */
export function writeScenarioFile(id, file, content, version) {
  return request(
    `/api/scenarios/${encodeURIComponent(id)}/files/${encodeURIComponent(file)}`,
    json('PUT', { version, content }),
  );
}
