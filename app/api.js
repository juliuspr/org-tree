// Client for the server's JSON API. Every call throws an Error with a
// readable message on failure.

async function request(path, options) {
  const res = await fetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `${res.status} ${res.statusText}`);
  return body;
}

/** [{ id, name, description, lastChanged }] */
export async function listScenarios() {
  return (await request('/api/scenarios')).scenarios;
}

/** { id, name, description, files: { nodes|relationships|signals: { version, content } } } */
export function readScenario(id) {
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
