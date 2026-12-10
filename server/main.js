// Start the Org Tree server: `npm start` or `node server/main.js`.
//
//   --data <folder>   data folder (default: ./data, or $ORG_TREE_DATA)
//   --port <number>   port (default: 3000, or $PORT)
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createServer } from './app.js';

const { values } = parseArgs({
  options: {
    data: { type: 'string' },
    port: { type: 'string' },
  },
});

const dataDir =
  values.data ?? process.env.ORG_TREE_DATA ?? fileURLToPath(new URL('../data', import.meta.url));
const port = Number(values.port ?? process.env.PORT ?? 3000);

createServer({ dataDir }).listen(port, '127.0.0.1', () => {
  console.log(`Org Tree running at http://localhost:${port} (data: ${dataDir})`);
});
