// Reading a request's JSON body.
import { t } from '../app/strings.js';

const MAX_BYTES = 5 * 1024 * 1024;

/** An error the server answers with `status` and a readable message. */
export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

/** Parse the request body as JSON; an empty body reads as {}. */
export async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw httpError(413, t('api.bodyTooLarge'));
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    throw httpError(400, t('api.invalidJson'));
  }
}
