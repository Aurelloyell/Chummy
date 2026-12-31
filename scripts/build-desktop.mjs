#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const wantBundle = process.argv.includes('--bundle');
const cargoBin = path.join(process.env.USERPROFILE || '', '.cargo', 'bin');
const env = { ...process.env };
if (fs.existsSync(cargoBin)) {
  env.PATH = `${cargoBin}${path.delimiter}${env.PATH || ''}`;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: options.shell ?? isWindows,
    env: { ...env, ...(options.env ?? {}) },
    timeout: options.timeout ?? 3_600_000
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log('Building Chummy web production build...');
const tmpDir = path.join(root, '.tmp');
fs.mkdirSync(tmpDir, { recursive: true });
run(process.execPath, ['scripts/build.mjs'], {
  shell: false,
  env: { TEMP: tmpDir, TMP: tmpDir }
});

if (!fs.existsSync(path.join(root, 'dist', 'client', 'index.html'))) {
  console.error('dist/client is missing. Web build did not complete.');
  process.exit(1);
}

console.log(`Building Tauri desktop companion${wantBundle ? ' + NSIS installer' : ''}...`);
const tauriArgs = ['tauri', 'build'];
const tauriCommand = path.join(
  root,
  'node_modules',
  '@tauri-apps',
  'cli',
  'tauri.js'
);
const cliArgs = ['build'];
if (!wantBundle) cliArgs.push('--no-bundle');
run(process.execPath, [tauriCommand, ...cliArgs], { shell: false });

const releaseExe = path.join(root, 'src-tauri', 'target', 'release', 'chummy-desktop.exe');
if (!fs.existsSync(releaseExe)) {
  console.error(`Expected Tauri binary not found: ${releaseExe}`);
  process.exit(1);
}
const binDir = path.join(root, 'bin');
fs.mkdirSync(binDir, { recursive: true });
const outExe = path.join(binDir, 'Chummy.exe');
fs.copyFileSync(releaseExe, outExe);

if (wantBundle) {
  const bundleDir = path.join(root, 'src-tauri', 'target', 'release', 'bundle', 'nsis');
  if (fs.existsSync(bundleDir)) {
    const installer = fs
      .readdirSync(bundleDir)
      .filter((name) => name.toLowerCase().endsWith('.exe'))
      .map((name) => ({ name, mtime: fs.statSync(path.join(bundleDir, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)
      .map((entry) => entry.name)[0];
    if (installer) {
      const dest = path.join(binDir, installer);
      fs.copyFileSync(path.join(bundleDir, installer), dest);
      console.log(`Installer ready: ${dest}`);
    }
  }
}

console.log(`DESKTOP_BUILD_OK ${outExe}`);
