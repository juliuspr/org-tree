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
  if (!res.ok) throw new Error(body.error ?? `${res.status} ${res.statusText}`);
  return body;
}

/** [{ id, name, description, lastChanged }] */
export async function listScenarios() {
  if (isReadOnly()) return files().listScenarios();
  return (await request('/api/scenarios')).scenarios;
}

/** { id, name, description, files: { nodes|relationships|signals: { version, content } } } */
export function readScenario(id) {
  if (isReadOnly()) return files().readScenario(id);
  return request(`/api/scenarios/${encodeURIComponent(id)}`);
}

/**
 * Pinned positions (#9): write one Scenario file based on `version`.
 * PROVISIONAL: written against the spec's API contract before the server's
 * write route (#6) existed; align with #6's client function and drop this.
 * Resolves to { version } (the new token). Throws an Error with `status`:
 * 409 for a stale version (conflict), and `errors` for a validation error.
 */
export async function writePinnedNodesFile(id, content, version) {
  if (isReadOnly()) throw new Error(t('readOnly.refused'));
  const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}/files/nodes`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ version, content }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body;
  const error = new Error(body.error ?? `${res.status} ${res.statusText}`);
  error.status = res.status;
  error.errors = body.errors ?? [];
  throw error;
}
