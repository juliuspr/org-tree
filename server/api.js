// The JSON HTTP API over the data folder. Each route is
// { method, path, handler } where `path` may contain `:param` segments and
// the handler receives ({ params, req }) and returns { status, body }.

export function apiRoutes(store) {
  return [
    {
      method: 'GET',
      path: '/api/scenarios',
      async handler() {
        return { status: 200, body: { scenarios: await store.listScenarios() } };
      },
    },
    {
      method: 'GET',
      path: '/api/scenarios/:id',
      async handler({ params }) {
        const scenario = await store.readScenario(params.id);
        if (!scenario) return notFound(`No Scenario with id "${params.id}"`);
        return { status: 200, body: scenario };
      },
    },
    {
      // Write one Scenario file. Body: { version, content } where `version`
      // is the token the change was based on (null for a missing file).
      method: 'PUT',
      path: '/api/scenarios/:id/files/:file',
      async handler({ params, req }) {
        const body = await readJsonBody(req);
        if (body === undefined) return badRequest('The request body is not valid JSON.');
        const result = await store.writeScenarioFile(params.id, params.file, body.content, body.version ?? null);
        switch (result.outcome) {
          case 'saved':
            return { status: 200, body: { version: result.version } };
          default:
            return notFound(`No Scenario file "${params.file}" in Scenario "${params.id}"`);
        }
      },
    },
  ];
}

/** The request body parsed as JSON, or undefined if it is not valid JSON. */
async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}

function badRequest(message) {
  return { status: 400, body: { error: message } };
}

export function notFound(message) {
  return { status: 404, body: { error: message } };
}
