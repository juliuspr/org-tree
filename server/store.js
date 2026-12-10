// The data folder: reading the Scenario index and Scenario files.
// Layout and file contents are described in docs/data-format.md.
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { SCENARIO_FILES } from '../app/model/index.js';

export const INDEX_FILE = 'scenarios.json';
export const SCENARIOS_DIR = 'scenarios';

/** The version token of a file's content: changes whenever the bytes do. */
export function versionOf(bytes) {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 16);
}

export function createStore(dataDir) {
  const scenarioFolder = (id) => join(dataDir, SCENARIOS_DIR, id);
  const filePath = (id, file) => join(scenarioFolder(id), `${file}.json`);

  async function readIndex() {
    const raw = await readFile(join(dataDir, INDEX_FILE), 'utf8').catch(missingAs(null));
    return raw === null ? [] : (JSON.parse(raw).scenarios ?? []);
  }

  async function lastChanged(id) {
    const times = await Promise.all(
      SCENARIO_FILES.map((file) =>
        stat(filePath(id, file)).then((s) => s.mtimeMs, missingAs(0)),
      ),
    );
    const latest = Math.max(...times);
    return latest > 0 ? new Date(latest).toISOString() : null;
  }

  return {
    /** All Scenarios in index order: { id, name, description, lastChanged }. */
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
     * One Scenario with each file's parsed content and version token:
     * { id, name, description, files: { nodes: { version, content }, ... } }.
     * A missing file has version and content null. Returns null for an
     * id that is not in the index.
     */
    async readScenario(id) {
      const entry = (await readIndex()).find((s) => s.id === id);
      if (!entry) return null;
      const files = {};
      for (const file of SCENARIO_FILES) {
        const bytes = await readFile(filePath(id, file)).catch(missingAs(null));
        files[file] =
          bytes === null
            ? { version: null, content: null }
            : { version: versionOf(bytes), content: JSON.parse(bytes.toString('utf8')) };
      }
      return { id, name: entry.name, description: entry.description ?? '', files };
    },
  };
}

function missingAs(value) {
  return (error) => {
    if (error.code === 'ENOENT') return value;
    throw error;
  };
}
