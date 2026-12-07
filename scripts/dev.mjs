import { spawn } from 'node:child_process';
import path from 'node:path';

const server = spawn(
  process.execPath,
  [path.resolve(process.cwd(), 'node_modules/tsx/dist/cli.mjs'), 'watch', 'src/server/index.ts'],
  { stdio: 'inherit' }
);
const client = spawn(
  process.execPath,
  [path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js')],
  { stdio: 'inherit' }
);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
