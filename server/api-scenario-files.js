// API routes for writing a Scenario's files. Route shape as in api.js.
import { t } from '../app/strings.js';
import { httpError, readJsonBody } from './body.js';

export function scenarioFileRoutes(store) {
  return [
    {
      // Write one Scenario file (nodes, relationships or signals).
      // Body: { version, content } where `version` is the token the change
      // was based on, from reading the Scenario (null for a missing file).
      // Answers:
      //   200 { version }                       saved; the new token
      //   409 { code: 'conflict', error, current: { version, content } }
      //                                         the file changed since `version`
      //   422 { code: 'invalid', error, errors: [{ code, params, message }] }
      //                                         the Scenario would be invalid
      method: 'PUT',
      path: '/api/scenarios/:id/files/:file',
      async handler({ params, req }) {
        const { id, file } = params;
        const body = await readJsonBody(req);
        const result = await store.writeScenarioFile(id, file, body.content, body.version ?? null);
        switch (result.outcome) {
          case 'saved':
            return { status: 200, body: { version: result.version } };
          case 'conflict':
            return {
              status: 409,
              body: { code: 'conflict', error: t('write.conflict', { file }), current: result.current },
            };
          case 'invalid':
            return {
              status: 422,
              body: { code: 'invalid', error: t('write.invalid'), errors: result.errors },
            };
          default:
            throw httpError(404, t('write.notFound', { id, file }));
        }
      },
    },
  ];
}
