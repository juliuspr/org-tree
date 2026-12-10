// API routes for managing Scenarios: create, duplicate, rename, delete.
// Route shape as in api.js.
import { t } from '../app/strings.js';
import { httpError, readJsonBody } from './body.js';

export function scenarioManagementRoutes(store) {
  return [
    {
      // Body: { name, description? }. Answers 201 with { id, name, description }.
      method: 'POST',
      path: '/api/scenarios',
      async handler({ req }) {
        const { name, description } = scenarioDetails(await readJsonBody(req));
        return { status: 201, body: await store.createScenario({ name, description }) };
      },
    },
  ];
}

/** Check and tidy the { name, description } of a request body. */
function scenarioDetails(body, { partial = false } = {}) {
  const details = {};
  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim() === '') {
      throw httpError(400, t('api.scenarioNameRequired'));
    }
    details.name = body.name.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      throw httpError(400, t('api.scenarioDescriptionInvalid'));
    }
    details.description = body.description.trim();
  }
  return details;
}
