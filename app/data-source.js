// Where the page gets its data. Normally from the server's API; when the
// API is unreachable (e.g. the page sits on a static host), straight from
// the data files laid out as in docs/data-format.md. No DOM here.
//
// A static source returns the same shapes as the API, so views don't care
// which one they read from. It has no version tokens: it cannot write.
import { SCENARIO_FILES } from './model/index.js';
import { t } from './strings.js';

/**
 * Whether our server's API answers at `origin`. A static host answers the
 * probe with a 404 or an HTML page; a dead host doesn't answer at all.
 * Either way: unavailable.
 */
export async function apiAvailable(origin, fetchFn = globalThis.fetch) {
  try {
    const res = await fetchFn(new URL('api/scenarios', origin), { cache: 'no-store' });
    if (!res.ok || !/json/.test(res.headers.get('content-type') ?? '')) return false;
    return Array.isArray((await res.json()).scenarios);
  } catch {
    return false;
  }
}

/**
 * Read Scenarios straight from a data folder served over HTTP.
 * @param {string | URL} dataUrl  the folder holding scenarios.json, ending in '/'
 */
export function createStaticSource(dataUrl, fetchFn = globalThis.fetch) {
  const url = (path) => new URL(path, dataUrl);
  const fileUrl = (id, file) => url(`scenarios/${encodeURIComponent(id)}/${file}.json`);

  /** Latest Last-Modified of the Scenario's files, or null if the host gives none. */
  async function lastChanged(id) {
    const times = await Promise.all(
      SCENARIO_FILES.map(async (file) => {
        const res = await fetchFn(fileUrl(id, file), { method: 'HEAD' }).catch(() => null);
        const header = res?.ok ? res.headers.get('last-modified') : null;
        return header ? Date.parse(header) || 0 : 0;
      }),
    );
    const latest = Math.max(...times);
    return latest > 0 ? new Date(latest).toISOString() : null;
  }

  async function readIndex() {
    const res = await fetchFn(url('scenarios.json'));
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`scenarios.json: ${res.status} ${res.statusText}`);
    return (await res.json()).scenarios ?? [];
  }

  return {
    /** [{ id, name, description, lastChanged }] */
    async listScenarios() {
      const index = await readIndex();
      return Promise.all(
        index.map(async ({ id, name, description = '' }) => ({
          id,
          name,
          description,
          lastChanged: await lastChanged(id),
        })),
      );
    },

    /**
     * { id, name, description, files: { nodes|relationships|signals|areas: { version, content } } }
     * with every version null. A missing file has content null.
     */
    async readScenario(id) {
      const entry = (await readIndex()).find((s) => s.id === id);
      if (!entry) throw new Error(`No Scenario with id "${id}"`);
      const files = {};
      for (const file of SCENARIO_FILES) {
        const res = await fetchFn(fileUrl(id, file));
        if (res.status !== 404 && !res.ok) throw new Error(`${file}.json: ${res.status} ${res.statusText}`);
        files[file] = res.ok ? await parseFile(file, res) : { version: null, content: null };
      }
      return { id, name: entry.name, description: entry.description ?? '', files };
    },
  };
}

/** A file's { version: null, content }, or a readable error if it is not valid JSON (as the API gives it). */
async function parseFile(file, res) {
  const text = await res.text();
  try {
    return { version: null, content: JSON.parse(text) };
  } catch {
    const params = { file };
    return { version: null, content: null, error: { code: 'unreadable-file', params, message: t('error.unreadableFile', params) } };
  }
}
