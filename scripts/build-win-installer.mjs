// electron-builder --dir 결과(win-unpacked)로 Windows 설치 프로그램(installer.nsi)을 만든다.
// makensis는 환경 변수 MAKENSIS, PATH, Windows 기본 설치 경로, electron-builder 캐시 순서로 찾는다.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const unpacked = path.join(root, 'release', 'win-unpacked', 'DISKI BETA.exe');
if (!fs.existsSync(unpacked)) {
  console.error(`Missing ${unpacked}. Run "npx electron-builder --win --dir --x64" first.`);
  process.exit(1);
}

function cacheDirs() {
  const home = os.homedir();
  return [
    process.env.ELECTRON_BUILDER_CACHE,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache'),
    process.env.XDG_CACHE_HOME && path.join(process.env.XDG_CACHE_HOME, 'electron-builder'),
    path.join(home, 'Library', 'Caches', 'electron-builder'),
    path.join(home, '.cache', 'electron-builder'),
  ].filter(Boolean);
}

function findMakensis() {
  const names = process.platform === 'win32' ? ['makensis.exe', 'makensis.cmd'] : ['makensis'];
  const explicit = [
    process.env.MAKENSIS,
    process.platform === 'win32' ? 'C:\\Program Files (x86)\\NSIS\\makensis.exe' : null,
    process.platform === 'win32' ? 'C:\\Program Files\\NSIS\\makensis.exe' : null,
  ];
  for (const candidate of explicit) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  // electron-builder가 내려받은 NSIS 번들에서 찾는다 (예: <cache>/nsis@1.2.1/nsis-bundle-3.12-xxxx/nsis-bundle/makensis).
  const search = (dir, depth) => {
    for (const name of names) {
      const hit = path.join(dir, name);
      if (fs.existsSync(hit)) return hit;
    }
    if (depth <= 0) return null;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const hit = search(path.join(dir, entry.name), depth - 1);
      if (hit) return hit;
    }
    return null;
  };
  for (const base of cacheDirs()) {
    if (!fs.existsSync(base)) continue;
    for (const release of fs.readdirSync(base)) {
      if (!release.startsWith('nsis')) continue;
      const releaseDir = path.join(base, release);
      if (!fs.statSync(releaseDir).isDirectory()) continue;
      const hit = search(releaseDir, 3);
      if (hit) return hit;
    }
  }
  return names[0];
}

const makensis = findMakensis();
const script = path.join(root, 'electron', 'installer.nsi');
// POSIX용 makensis는 '-' 접두사만 옵션으로 인식한다. Windows에서도 '-'를 받는다.
const result = spawnSync(makensis, [`-DAPP_VERSION=${version}`, script], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(makensis),
});
if (result.error) {
  console.error(`Could not run ${makensis}: ${result.error.message}`);
  console.error('Install NSIS (https://nsis.sourceforge.io) or set MAKENSIS to its path.');
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
const out = path.join(root, 'release', `DISKI-BETA-${version}-setup.exe`);
if (!fs.existsSync(out)) {
  console.error(`Installer was not created at ${out}`);
  process.exit(1);
}
console.log(`Created ${out}`);
