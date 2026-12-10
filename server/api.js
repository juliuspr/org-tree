// The JSON HTTP API over the data folder. Each route is
// { method, path, handler } where `path` may contain `:param` segments and
// the handler receives ({ params, req }) and returns { status, body }.
import { t } from '../app/strings.js';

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
        if (body === undefined) return badRequest(t('write.badJson'));
        const { id, file } = params;
        const result = await store.writeScenarioFile(id, file, body.content, body.version ?? null);
        switch (result.outcome) {
          case 'saved':
            return { status: 200, body: { version: result.version } };
          case 'conflict':
            return {
              status: 409,
              body: { code: 'conflict', error: t('write.conflict', { file }), current: result.current },
            };
          default:
            return notFound(t('write.notFound', { id, file }));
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
