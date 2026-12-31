#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const launcherPath = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(launcherPath), '..');
const isWindows = process.platform === 'win32';
const colorEnabled = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const ansi = (code, text) => (colorEnabled ? `\x1b[${code}m${text}\x1b[0m` : String(text));
const amber = (text) => ansi('38;5;214', text);
const cyan = (text) => ansi('38;5;81', text);
const dim = (text) => ansi('2', text);
const bold = (text) => ansi('1', text);
const red = (text) => ansi('38;5;203', text);
const green = (text) => ansi('38;5;114', text);

const LOGO = [
  ' ██████╗██╗  ██╗██╗   ██╗███╗   ███╗███╗   ███╗██╗   ██╗',
  '██╔════╝██║  ██║██║   ██║████╗ ████║████╗ ████║╚██╗ ██╔╝',
  '██║     ███████║██║   ██║██╔████╔██║██╔████╔██║ ╚████╔╝ ',
  '██║     ██╔══██║██║   ██║██║╚██╔╝██║██║╚██╔╝██║  ╚██╔╝  ',
  '╚██████╗██║  ██║╚██████╔╝██║ ╚═╝ ██║██║ ╚═╝ ██║   ██║   ',
  ' ╚═════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝     ╚═╝╚═╝     ╚═╝   ╚═╝   '
];

const HELP = `Chummy launcher

Usage:
  node scripts/launcher.mjs [options]

Options:
  --mode local|lan   Start local (127.0.0.1) or LAN (0.0.0.0) server. Default: local.
  --port <number>    Port to use. Default: 4848 or PORT.
  --pin              Also launch the Tauri desktop pinned chat window.
  --no-browser       Do not open the dashboard in the default browser.
  --console          Force the classic Node terminal host instead of the Tauri controller.
  --rebuild          Force a production rebuild before starting.
  --menu             Open the interactive Chummy Control Deck.
  --doctor           Show environment, build, port and desktop diagnostics.
  --status           Show whether Chummy is running and basic counts.
  --help             Show this help.

Double-click launchers:
  start-chummy.bat       Local dashboard
  start-chummy-lan.bat   LAN dashboard + LAN OBS URL
  start-chummy-pin.bat   Local server + desktop pinned chat`;

function parseArgs(argv) {
  const options = {
    mode: 'local',
    port: Number(process.env.PORT || 4848),
    pin: false,
    noBrowser: false,
    console: false,
    rebuild: false,
    menu: false,
    doctor: false,
    status: false,
    help: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--mode' || arg === '-m') {
      options.mode = String(argv[++i] || 'local').toLowerCase() === 'lan' ? 'lan' : 'local';
    } else if (arg === '--port' || arg === '-p') {
      const value = Number(argv[++i]);
      if (Number.isFinite(value) && value > 0 && value < 65536) options.port = Math.round(value);
    } else if (arg === '--pin') options.pin = true;
    else if (arg === '--no-browser') options.noBrowser = true;
    else if (arg === '--console' || arg === '--no-controller') options.console = true;
    else if (arg === '--rebuild') options.rebuild = true;
    else if (arg === '--menu') options.menu = true;
    else if (arg === '--doctor') options.doctor = true;
    else if (arg === '--status') options.status = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
  }
  return options;
}

function printBanner(subtitle = 'MULTI-CHAT CONTROL DECK') {
  console.log('');
  for (const line of LOGO) console.log(`  ${amber(line)}`);
  console.log(`  ${dim('CHUMMY //')} ${cyan(subtitle)}`);
  console.log('');
}

function printRule() {
  console.log(dim('  ' + '─'.repeat(62)));
}

function printPanel(title, rows) {
  console.log('');
  console.log(`  ${amber('┌─')} ${bold(amber(title))}`);
  for (const [label, value] of rows) {
    if (value === undefined || value === null) continue;
    console.log(`  ${dim('│')} ${cyan(label.padEnd(14))} ${value}`);
  }
  console.log(`  ${amber('└' + '─'.repeat(62))}`);
  console.log('');
}

function runNpm(args, options = {}) {
  const command = isWindows ? 'npm.cmd' : 'npm';
  return spawnSync(command, args, {
    cwd: root,
    stdio: options.stdio ?? 'inherit',
    shell: isWindows,
    env: { ...process.env, ...(options.env ?? {}) },
    timeout: options.timeout ?? 1_800_000
  });
}

function newestMtime(dir, recursive = true) {
  if (!fs.existsSync(dir)) return 0;
  let newest = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let stat;
    try { stat = fs.statSync(current); } catch { continue; }
    if (stat.isDirectory()) {
      if (!recursive) continue;
      for (const entry of fs.readdirSync(current)) {
        if (entry === 'node_modules' || entry === '.git') continue;
        stack.push(path.join(current, entry));
      }
    } else {
      newest = Math.max(newest, stat.mtimeMs);
    }
  }
  return newest;
}

function distState() {
  const serverEntry = path.join(root, 'dist', 'server', 'server', 'index.js');
  const clientEntry = path.join(root, 'dist', 'client', 'index.html');
  const exists = fs.existsSync(serverEntry) && fs.existsSync(clientEntry);
  if (!exists) return { exists: false, stale: true, serverEntry, clientEntry };
  const distTime = Math.min(
    fs.statSync(serverEntry).mtimeMs,
    fs.statSync(clientEntry).mtimeMs
  );
  const sourceFiles = [
    'src',
    'package.json',
    'tsconfig.json',
    'tsconfig.server.json',
    'vite.config.ts'
  ];
  let sourceTime = 0;
  for (const item of sourceFiles) {
    sourceTime = Math.max(sourceTime, newestMtime(path.join(root, item)));
  }
  return { exists: true, stale: sourceTime > distTime + 1000, serverEntry, clientEntry };
}

function ensureDependencies() {
  if (fs.existsSync(path.join(root, 'node_modules', 'express', 'package.json'))) return true;
  console.log(`  ${cyan('▸')} Installing dependencies first...`);
  const result = runNpm(['install']);
  return result.status === 0;
}

function ensureBuild(force = false) {
  if (!ensureDependencies()) {
    console.log(red('  ✖ npm dependencies could not be installed.'));
    return false;
  }
  const state = distState();
  if (!force && state.exists && !state.stale) return true;
  const reason = !state.exists
    ? 'No production build found.'
    : force
      ? 'Rebuild requested.'
      : 'Source files are newer than the build.';
  console.log(`  ${cyan('▸')} ${reason} Building Chummy...`);
  const tmpDir = path.join(root, '.tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const result = runNpm(['run', 'build'], {
    env: { TEMP: tmpDir, TMP: tmpDir }
  });
  if (result.status !== 0) {
    console.log(red('  ✖ Build failed.'));
    return false;
  }
  console.log(`  ${green('✔')} Build ready.`);
  return true;
}

async function checkHealth(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(900)
    });
    if (!response.ok) return null;
    const json = await response.json();
    return json && json.ok === true ? json : null;
  } catch {
    return null;
  }
}

async function waitForHealth(port, timeoutMs = 25000, child = null) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (child && child.exitCode !== null) return null;
    const health = await checkHealth(port);
    if (health) return health;
    await new Promise((resolve) => setTimeout(resolve, 220));
  }
  return null;
}

function isPortBusy(port) {
  try {
    const output = spawnSync('netstat', ['-ano'], { encoding: 'utf8', windowsHide: true }).stdout || '';
    const lines = output.split(/\r?\n/);
    return lines.some(
      (line) =>
        line.includes(`:${port} `) &&
        /LISTENING/i.test(line)
    );
  } catch {
    return false;
  }
}

function isLanListening(port) {
  if (!isWindows) return true;
  try {
    const output = spawnSync('netstat', ['-ano'], { encoding: 'utf8', windowsHide: true }).stdout || '';
    return output
      .split(/\r?\n/)
      .some(
        (line) =>
          /LISTENING/i.test(line) &&
          (line.includes(`0.0.0.0:${port} `) || line.includes(`[::]:${port} `))
      );
  } catch {
    return false;
  }
}

function lanAddresses(port) {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses.map((address) => ({
    dashboard: `http://${address}:${port}`,
    overlay: `http://${address}:${port}/overlay`
  }));
}

function openBrowser(url) {
  try {
    if (isWindows) {
      spawn('cmd.exe', ['/d', '/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    console.log(dim(`  Open manually: ${url}`));
  }
}

function desktopBinary() {
  const candidates = [
    path.join(root, 'bin', 'Chummy.exe'),
    path.join(root, 'bin', 'ChummyPin.exe'),
    path.join(root, 'src-tauri', 'target', 'release', 'chummy-desktop.exe'),
    path.join(root, 'src-tauri', 'target', 'release', 'chummy-pin.exe')
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

/**
 * Copy the built companion into LocalAppData before spawning it.
 * WebView2 rejects low-integrity folders (common after sandboxed builds), and
 * staging also lets a rebuilt Chummy.exe replace a running copy later.
 */
function stagedDesktopBinary() {
  const source = desktopBinary();
  if (!source) return null;
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const stateDir = path.join(base, 'Chummy');
  const destination = path.join(stateDir, 'Chummy.exe');
  try {
    fs.mkdirSync(stateDir, { recursive: true });
    const sourceStat = fs.statSync(source);
    const destStat = fs.existsSync(destination) ? fs.statSync(destination) : null;
    if (
      !destStat ||
      destStat.size !== sourceStat.size ||
      destStat.mtimeMs < sourceStat.mtimeMs
    ) {
      fs.copyFileSync(source, destination);
    }
    return destination;
  } catch {
    if (fs.existsSync(destination)) return destination;
    return source;
  }
}

async function readPinnedSettings(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/state`, {
      signal: AbortSignal.timeout(1200)
    });
    if (!response.ok) return null;
    const state = await response.json();
    return state?.settings?.pinnedChat ?? null;
  } catch {
    return null;
  }
}

async function launchDesktopPin(port) {
  const binary = stagedDesktopBinary();
  if (!binary) {
    console.log(red('  ✖ Tauri desktop pinned chat is not built yet.'));
    console.log(dim('    Build it with: npm run desktop:build'));
    return false;
  }
  const args = [
    '--root',
    root,
    '--port',
    String(port),
    '--mode',
    'local',
    '--node',
    process.execPath,
    '--pin',
    '--no-open-dashboard'
  ];
  try {
    const child = spawn(binary, args, { detached: true, stdio: 'ignore' });
    child.unref();
    console.log(`  ${green('✔')} Launched Chummy Controller with pinned chat.`);
    return true;
  } catch (error) {
    console.log(red(`  ✖ Could not launch desktop pin: ${error.message}`));
    return false;
  }
}

function launchControllerInstance({ port, mode, pin, openDashboard }) {
  const binary = stagedDesktopBinary();
  if (!binary) return false;
  const args = [
    '--root',
    root,
    '--port',
    String(port),
    '--mode',
    mode,
    '--node',
    process.execPath
  ];
  if (pin) args.push('--pin');
  if (!openDashboard) args.push('--no-open-dashboard');
  try {
    const child = spawn(binary, args, { detached: true, stdio: 'ignore' });
    child.unref();
    return true;
  } catch {
    return false;
  }
}

async function printLivePanel(port, mode, health) {
  const pinned = await readPinnedSettings(port);
  const binary = desktopBinary();
  const rows = [
    ['Dashboard', cyan(`http://127.0.0.1:${port}`)],
    ['OBS Overlay', cyan(`http://127.0.0.1:${port}/overlay`)],
    ['Pinned Web', cyan(`http://127.0.0.1:${port}/pin`)],
    ['Desktop App', binary ? green(`ready (${path.relative(root, binary)})`) : dim('build with npm run desktop:build')]
  ];
  if (mode === 'lan') {
    for (const entry of lanAddresses(port)) {
      rows.push(['LAN URL', cyan(entry.dashboard)]);
      rows.push(['LAN OBS', cyan(entry.overlay)]);
    }
    if (lanAddresses(port).length === 0) rows.push(['LAN', dim('no LAN IPv4 address found')]);
  }
  if (pinned) {
    rows.push(['Pin Shortcut', cyan(String(pinned.shortcut || 'Ctrl+Alt+M'))]);
    rows.push(['Pin Lock Shortcut', cyan(String(pinned.lockShortcut || 'Ctrl+Alt+L'))]);
  }
  rows.push(['Channels', String(health.channels ?? 0)]);
  rows.push(['Mode', mode === 'lan' ? amber('LAN') : cyan('LOCAL')]);
  printPanel('CHUMMY IS LIVE', rows);
}

async function startServer(options, { openDashboard = true, launchPin = false } = {}) {
  const { port, mode } = options;
  const probe = await checkHealth(port);
  if (probe) {
    if (mode === 'lan' && !isLanListening(port)) {
      console.log(red('  ✖ Chummy is already running, but only on 127.0.0.1.'));
      console.log(dim('    Close the existing Chummy window, then run LAN mode again.'));
      return 1;
    }
    console.log(`  ${green('✔')} Chummy is already running on port ${port}. Reusing it.`);
    if (openDashboard) openBrowser(`http://127.0.0.1:${port}`);
    if (launchPin) await launchDesktopPin(port);
    await printLivePanel(port, mode, probe);
    return 0;
  }

  if (isPortBusy(port)) {
    console.log(red(`  ✖ Port ${port} is in use by another application.`));
    console.log(dim(`    Try: start-chummy.bat --port ${port + 1}`));
    return 1;
  }

  if (!ensureBuild(options.rebuild)) return 1;

  if (launchPin && !desktopBinary()) {
    console.log(red('  ✖ Tauri desktop pinned chat is not built yet.'));
    console.log(dim('    Run: npm run desktop:build'));
    return 1;
  }

  const host = mode === 'lan' ? '0.0.0.0' : '127.0.0.1';
  const serverEntry = path.join(root, 'dist', 'server', 'server', 'index.js');
  console.log(`  ${cyan('▸')} Starting Chummy server on ${host}:${port}...`);
  const child = spawn(process.execPath, [serverEntry], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, HOST: host, PORT: String(port) }
  });

  let stopping = false;
  const stopChild = () => {
    if (stopping) return;
    stopping = true;
    if (child.exitCode === null) {
      try { child.kill(); } catch { /* ignore */ }
    }
  };
  process.once('SIGINT', () => {
    stopChild();
    setTimeout(() => process.exit(0), 200);
  });
  process.once('SIGTERM', () => {
    stopChild();
    setTimeout(() => process.exit(0), 200);
  });

  const health = await waitForHealth(port, 25000, child);
  if (!health) {
    stopChild();
    console.log(red('  ✖ Chummy server did not answer its health check.'));
    return 1;
  }

  if (openDashboard) openBrowser(`http://127.0.0.1:${port}`);
  if (launchPin) await launchDesktopPin(port);
  await printLivePanel(port, mode, health);
  console.log(dim('  Press Ctrl+C in this window to stop the Chummy server.'));
  console.log('');

  const result = await new Promise((resolve) => {
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });
  if (stopping || result.signal) return 0;
  return result.code ?? 0;
}

async function showHelpOrVersion(options) {
  if (options.help) {
    console.log(HELP);
    return 0;
  }
  return null;
}

function webView2Version() {
  try {
    const output = spawnSync(
      'reg',
      [
        'query',
        'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
        '/v',
        'pv'
      ],
      { encoding: 'utf8', windowsHide: true }
    ).stdout || '';
    const match = output.match(/pv\s+REG_SZ\s+([^\r\n]+)/i);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

async function doctor(options) {
  printBanner('SYSTEM DIAGNOSTICS');
  const state = distState();
  const probe = await checkHealth(options.port);
  const binary = desktopBinary();
  const webview2 = isWindows ? webView2Version() : null;
  printPanel('DIAGNOSTICS', [
    ['Node', process.version],
    ['Platform', `${process.platform} ${process.arch}`],
    ['Project', root],
    ['Dependencies', fs.existsSync(path.join(root, 'node_modules', 'express')) ? green('installed') : red('missing')],
    ['Production', !state.exists ? red('missing') : state.stale ? amber('stale (auto-rebuild on start)') : green('up to date')],
    ['Port ' + options.port, probe ? green('Chummy is running') : isPortBusy(options.port) ? red('in use by another app') : green('free')],
    ['WebView2', webview2 ? green(webview2) : amber('not detected')],
    ['Tauri App', binary ? green(binary) : dim('not built (npm run desktop:build)')],
    ['Launcher', path.relative(root, launcherPath)]
  ]);
  return 0;
}

async function status(options) {
  const health = await checkHealth(options.port);
  if (!health) {
    console.log(`  ${amber('●')} Chummy is not running on port ${options.port}.`);
    return 1;
  }
  printPanel('CHUMMY STATUS', [
    ['Health', green('ok')],
    ['Channels', String(health.channels ?? 0)],
    ['Dashboard', cyan(`http://127.0.0.1:${options.port}`)],
    ['OBS Overlay', cyan(`http://127.0.0.1:${options.port}/overlay`)],
    ['Pinned', cyan(`http://127.0.0.1:${options.port}/pin`)]
  ]);
  return 0;
}

async function runCommandLine(options) {
  const helpResult = await showHelpOrVersion(options);
  if (helpResult !== null) return helpResult;
  if (options.doctor) return doctor(options);
  if (options.status) return status(options);
  printBanner(options.mode === 'lan' ? 'LAN BROADCAST DECK' : 'MULTI-CHAT CONTROL DECK');
  if (options.mode === 'lan') {
    console.log(`  ${amber('LAN mode')} exposes the dashboard and overlay to other devices on this network.`);
    console.log('');
  }
  if (!options.console && desktopBinary()) {
    if (!ensureBuild(options.rebuild)) return 1;
    const launched = launchControllerInstance({
      port: options.port,
      mode: options.mode,
      pin: options.pin,
      openDashboard: !options.noBrowser
    });
    if (launched) {
      console.log(`  ${green('✔')} Chummy Controller launched.`);
      console.log(`  ${dim('The dashboard opens in your default browser. The controller stays in the system tray.')}`);
      if (options.pin) {
        console.log(`  ${dim('Pinned chat opens automatically when the server is ready.')}`);
      }
      console.log(`  ${dim('Use --console to force the terminal host.')}`);
      return 0;
    }
  }
  return startServer(options, {
    openDashboard: !options.noBrowser,
    launchPin: options.pin
  });
}

async function interactiveMenu() {
  printBanner('CONTROL DECK');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let first = true;
  try {
    while (true) {
      if (!first) console.log('');
      first = false;
      printRule();
      console.log(`  ${amber('1')}  Start local dashboard${' '.repeat(26)}${dim('127.0.0.1')}`);
      console.log(`  ${amber('2')}  Start LAN mode${' '.repeat(34)}${dim('share with other devices')}`);
      console.log(`  ${amber('3')}  Launch desktop pinned chat${' '.repeat(14)}${dim('Tauri always-on-top')}`);
      console.log(`  ${amber('4')}  Rebuild production app`);
      console.log(`  ${amber('5')}  Run diagnostics / doctor`);
      console.log(`  ${amber('6')}  Show running status`);
      console.log(`  ${amber('0')}  Exit`);
      printRule();
      const answer = (await rl.question(`  ${cyan('Choose')} › `)).trim().toLowerCase();
      if (answer === '0' || answer === 'q' || answer === 'exit') return 0;
      if (answer === '4') {
        if (ensureBuild(true)) console.log(`  ${green('✔')} Rebuild complete.`);
        continue;
      }
      if (answer === '5') {
        rl.close();
        return doctor(parseArgs([]));
      }
      if (answer === '6') {
        rl.close();
        return status(parseArgs([]));
      }
      rl.close();
      if (answer === '1') return runCommandLine(parseArgs(['--mode', 'local']));
      if (answer === '2') return runCommandLine(parseArgs(['--mode', 'lan']));
      if (answer === '3') return runCommandLine(parseArgs(['--mode', 'local', '--pin']));
      console.log(red('  Unknown choice. Try 0-6.'));
      return interactiveMenu();
    }
  } finally {
    rl.close();
  }
}

async function main() {
  const major = Number(process.versions.node.split('.')[0]);
  if (!Number.isFinite(major) || major < 18) {
    console.error('Chummy requires Node.js 18 or newer.');
    process.exit(1);
  }
  const options = parseArgs(process.argv.slice(2));
  const code = options.menu ? await interactiveMenu() : await runCommandLine(options);
  process.exitCode = code ?? 0;
}

main().catch((error) => {
  console.error(red(`  ✖ ${error instanceof Error ? error.message : String(error)}`));
  process.exitCode = 1;
});
