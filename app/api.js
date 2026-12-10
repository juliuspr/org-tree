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
