// The data folder: reading the Scenario index and Scenario files.
// Layout and file contents are described in docs/data-format.md.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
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
  const serialise = createQueue();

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
      for (const file of SCENARIO_FILES) files[file] = await readScenarioFile(id, file);
      return { id, name: entry.name, description: entry.description ?? '', files };
    },

    /**
     * Write one Scenario file. The only way the server changes a Scenario
     * file: see writeScenarioFile below for the outcomes.
     */
    writeScenarioFile: (id, file, content, baseVersion) =>
      serialise(() => writeScenarioFile(id, file, content, baseVersion)),
  };

  /**
   * Replace `file` of Scenario `id` with `content`, given the version token
   * the change was based on (null for a file that does not exist yet).
   * Returns one of:
   *   { outcome: 'saved', version }
   *   { outcome: 'not-found' }                       unknown Scenario or file
   *   { outcome: 'conflict', current: { version, content } }
   *                                  the file changed since `baseVersion`
   */
  async function writeScenarioFile(id, file, content, baseVersion) {
    if (!SCENARIO_FILES.includes(file)) return { outcome: 'not-found' };
    if (!(await readIndex()).some((s) => s.id === id)) return { outcome: 'not-found' };

    const current = await readScenarioFile(id, file);
    if (current.version !== baseVersion) return { outcome: 'conflict', current };

    const bytes = Buffer.from(`${JSON.stringify(content, null, 2)}\n`, 'utf8');
    await mkdir(scenarioFolder(id), { recursive: true });
    const target = filePath(id, file);
    const temp = `${target}.${process.pid}.tmp`;
    await writeFile(temp, bytes);
    await rename(temp, target);
    return { outcome: 'saved', version: versionOf(bytes) };
  }

  /** One file's { version, content }; both null if the file is missing. */
  async function readScenarioFile(id, file) {
    const bytes = await readFile(filePath(id, file)).catch(missingAs(null));
    if (bytes === null) return { version: null, content: null };
    return { version: versionOf(bytes), content: JSON.parse(bytes.toString('utf8')) };
  }
}

/**
 * Run tasks one at a time, in call order. Writes go through one queue so a
 * version check and its write cannot interleave with another write.
 */
function createQueue() {
  let tail = Promise.resolve();
  return (task) => {
    const result = tail.then(task);
    tail = result.catch(() => {});
    return result;
  };
}

function missingAs(value) {
  return (error) => {
    if (error.code === 'ENOENT') return value;
    throw error;
  };
}
