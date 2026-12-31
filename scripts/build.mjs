import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { buildSync } from 'esbuild';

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

// Bundle server dependencies so the installed desktop app only needs Node.js.
buildSync({
  entryPoints: [path.resolve(process.cwd(), 'src/server/index.ts')],
  outfile: path.resolve(process.cwd(), 'dist/server/server/index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: false,
  external: ['bufferutil', 'utf-8-validate'],
  banner: {
    js: "import { createRequire as __chummyCreateRequire } from 'node:module'; const require = __chummyCreateRequire(import.meta.url);"
  },
  logLevel: 'warning'
});
console.log('BUILD_OK');
