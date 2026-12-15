// Start a server for a browser check (docs/agents/browser-check.md) on a copy
// of the data, so the check never writes to the live data/ the human edits.
//
//   node scripts/check-server.js <folder>
//
// Copies data/ to <folder>/data (replacing an earlier copy), listens on a free
// port and prints its URL. Stop it with Ctrl-C, or kill the process.
import { cpSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from '../server/app.js';

const folder = process.argv[2];
if (!folder) {
  console.error('Usage: node scripts/check-server.js <folder>');
  process.exit(1);
}
const dataDir = join(resolve(folder), 'data');
rmSync(dataDir, { recursive: true, force: true });
cpSync(fileURLToPath(new URL('../data', import.meta.url)), dataDir, { recursive: true });

const server = createServer({ dataDir }).listen(0, '127.0.0.1', () => {
  console.log(`http://localhost:${server.address().port} (data: ${dataDir})`);
});
