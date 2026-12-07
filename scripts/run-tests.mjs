import { spawnSync } from 'node:child_process';
import path from 'node:path';

const res = spawnSync(
  process.execPath,
  [path.resolve(process.cwd(), 'node_modules/vitest/vitest.mjs'), 'run'],
  { stdio: 'inherit' }
);
if (res.status !== 0) {
  process.exit(res.status ?? 1);
}
console.log('TESTS_OK');
