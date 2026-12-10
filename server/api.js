// The JSON HTTP API over the data folder. Each route is
// { method, path, handler } where `path` may contain `:param` segments and
// the handler receives ({ params, req }) and returns { status, body }.
import { scenarioManagementRoutes } from './api-scenarios.js';
import { scenarioFileRoutes } from './api-scenario-files.js';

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
    ...scenarioManagementRoutes(store),
    ...scenarioFileRoutes(store),
  ];
}

export function notFound(message) {
  return { status: 404, body: { error: message } };
}
