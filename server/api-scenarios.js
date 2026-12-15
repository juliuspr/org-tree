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
    {
      // Body: { name?, description? }; both default from the original.
      // Answers 201 with the new { id, name, description }, or 422 for unreadable files.
      method: 'POST',
      path: '/api/scenarios/:id/duplicate',
      async handler({ params, req }) {
        const details = scenarioDetails(await readJsonBody(req), { partial: true });
        const copy = await store.duplicateScenario(params.id, details, (name) =>
          t('scenario.copyName', { name }),
        );
        if (!copy) throw httpError(404, t('api.scenarioNotFound', params));
        if (copy.errors) {
          const error = copy.errors.map((e) => e.message).join(' ');
          return { status: 422, body: { code: 'invalid', error, errors: copy.errors } };
        }
        return { status: 201, body: copy };
      },
    },
    {
      // Rename and/or describe. Body: { name?, description? }.
      // Answers 200 with the updated { id, name, description }.
      method: 'PATCH',
      path: '/api/scenarios/:id',
      async handler({ params, req }) {
        const changes = scenarioDetails(await readJsonBody(req), { partial: true });
        const updated = await store.updateScenario(params.id, changes);
        if (!updated) throw httpError(404, t('api.scenarioNotFound', params));
        return { status: 200, body: updated };
      },
    },
    {
      // Delete a Scenario and its files. The page confirms first.
      // Answers 200 with { id }.
      method: 'DELETE',
      path: '/api/scenarios/:id',
      async handler({ params }) {
        if (!(await store.deleteScenario(params.id))) {
          throw httpError(404, t('api.scenarioNotFound', params));
        }
        return { status: 200, body: { id: params.id } };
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
