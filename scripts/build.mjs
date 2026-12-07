import { spawnSync } from 'node:child_process';
import path from 'node:path';

function runNode(binRelPath, args) {
  const res = spawnSync(process.execPath, [path.resolve(process.cwd(), binRelPath), ...args], {
    stdio: 'inherit'
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

runNode('node_modules/typescript/bin/tsc', ['--noEmit']);
runNode('node_modules/typescript/bin/tsc', ['-p', 'tsconfig.server.json']);
runNode('node_modules/vite/bin/vite.js', ['build']);
console.log('BUILD_OK');
