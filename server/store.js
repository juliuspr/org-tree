// The data folder: reading the Scenario index and Scenario files.
// Layout and file contents are described in docs/data-format.md.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  SCENARIO_FILES,
  duplicateScenario,
  emptyScenario,
  filesFromScenario,
  newScenarioId,
  scenarioFromFiles,
  validateFileContent,
  validateScenario,
} from '../app/model/index.js';
import { t } from '../app/strings.js';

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
     * Create a new, empty Scenario at the end of the index. Its id is derived
     * from its name. Returns the index entry { id, name, description }.
     */
    async createScenario({ name, description = '' }) {
      const index = await readIndex();
      const entry = { id: newScenarioId(name, index.map((s) => s.id)), name, description };
      await writeScenarioFiles(entry.id, emptyScenario());
      await writeIndex([...index, entry]);
      return entry;
    },

    /**
     * Copy Scenario `id` into a new Scenario that keeps every Node id. The
     * name defaults to `defaultName(original name)`, the description to the
     * original's. Returns the new index entry, { errors } for unreadable
     * files, or null for an unknown id.
     */
    async duplicateScenario(id, { name, description }, defaultName) {
      const original = await this.readScenario(id);
      if (!original) return null;
      const errors = Object.values(original.files).flatMap((file) => file.error ? [file.error] : []);
      if (errors.length > 0) return { errors };

      const scenario = scenarioFromFiles(
        Object.fromEntries(Object.entries(original.files).map(([file, f]) => [file, f.content])),
      );
      const index = await readIndex();
      const copyName = name ?? defaultName(original.name);
      const entry = {
        id: newScenarioId(copyName, index.map((s) => s.id)),
        name: copyName,
        description: description ?? original.description,
      };
      await writeScenarioFiles(entry.id, duplicateScenario(scenario));
      await writeIndex([...index, entry]);
      return entry;
    },

    /**
     * Change a Scenario's name and/or description; its id stays. Returns the
     * updated index entry, or null for an unknown id.
     */
    async updateScenario(id, changes) {
      const index = await readIndex();
      const position = index.findIndex((s) => s.id === id);
      if (position === -1) return null;
      const entry = { description: '', ...index[position], ...changes };
      await writeIndex(index.with(position, entry));
      return { id: entry.id, name: entry.name, description: entry.description };
    },

    /**
     * Remove a Scenario from the index and delete its folder. Only ids in the
     * index are deleted. Returns false for an unknown id.
     */
    async deleteScenario(id) {
      const index = await readIndex();
      if (!index.some((s) => s.id === id)) return false;
      await writeIndex(index.filter((s) => s.id !== id));
      await rm(scenarioFolder(id), { recursive: true, force: true });
      return true;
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
   *   { outcome: 'invalid', errors }  the Scenario would be invalid; errors
   *                                  as from the model's validateScenario
   */
  async function writeScenarioFile(id, file, content, baseVersion) {
    if (!SCENARIO_FILES.includes(file)) return { outcome: 'not-found' };
    if (!(await readIndex()).some((s) => s.id === id)) return { outcome: 'not-found' };

    const currentVersion = await readFile(filePath(id, file)).then(versionOf, missingAs(null));
    if (currentVersion !== baseVersion) {
      return { outcome: 'conflict', current: await readScenarioFile(id, file) };
    }

    const errors = await validateWith(id, file, content);
    if (errors.length > 0) return { outcome: 'invalid', errors };

    await mkdir(scenarioFolder(id), { recursive: true });
    const bytes = await writeJson(filePath(id, file), content);
    return { outcome: 'saved', version: versionOf(bytes) };
  }

  /** The errors in Scenario `id` once `file` is replaced by `content`. */
  async function validateWith(id, file, content) {
    const shapeErrors = validateFileContent(file, content);
    if (shapeErrors.length > 0) return shapeErrors;

    const contents = { [file]: content };
    const errors = [];
    for (const other of SCENARIO_FILES.filter((f) => f !== file)) {
      const read = await readScenarioFile(id, other);
      if (read.error) errors.push(read.error);
      contents[other] = read.content;
      errors.push(...(contents[other] == null ? [] : validateFileContent(other, contents[other])));
    }
    if (errors.length > 0) return errors;
    return validateScenario(scenarioFromFiles(contents));
  }

  /**
   * One file's { version, content }; both null if the file is missing. A
   * file that is not valid JSON (e.g. after a broken hand edit) has content
   * null and a readable `error` { code, params, message }, but its version
   * still guards writes over it.
   */
  async function readScenarioFile(id, file) {
    const bytes = await readFile(filePath(id, file)).catch(missingAs(null));
    if (bytes === null) return { version: null, content: null };
    const version = versionOf(bytes);
    try {
      return { version, content: JSON.parse(bytes.toString('utf8')) };
    } catch {
      const params = { file };
      return { version, content: null, error: { code: 'unreadable-file', params, message: t('error.unreadableFile', params) } };
    }
  }

  async function writeScenarioFiles(id, scenario) {
    await mkdir(scenarioFolder(id), { recursive: true });
    for (const [file, content] of Object.entries(filesFromScenario(scenario))) {
      await writeJson(filePath(id, file), content);
    }
  }

  function writeIndex(entries) {
    return writeJson(join(dataDir, INDEX_FILE), { scenarios: entries });
  }
}

/**
 * Write JSON readably, replacing the file in one step so readers never see
 * half of it. Returns the bytes written.
 */
async function writeJson(path, value) {
  const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`, 'utf8');
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, bytes);
  await rename(temp, path);
  return bytes;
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
