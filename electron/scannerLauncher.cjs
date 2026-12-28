const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

let scannerChild = null;

/** 설치된/개발 폴더에서 스캐너 실행 파일 위치를 찾는다. */
function findScannerExe() {
  const candidates = [
    // 패키지된 앱: extraResources로 복사된 위치
    path.join(process.resourcesPath || '', 'scanner-app', 'Diskiscanner.exe'),
    // 개발 실행: 저장소의 scanner-app 폴더
    path.join(__dirname, '..', 'scanner-app', 'Diskiscanner.exe'),
    path.join(process.cwd(), 'scanner-app', 'Diskiscanner.exe'),
  ];
  for (const candidate of candidates) {
    try {
      if (candidate && fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore
    }
  }
  return null;
}

/** 스캐너 프로세스가 이미 실행 중인지 확인한다. */
function isScannerRunning() {
  if (process.platform !== 'win32') return false;
  try {
    const result = spawnSync('tasklist', ['/FI', 'IMAGENAME eq Diskiscanner.exe', '/NH'], {
      windowsHide: true,
      encoding: 'utf8',
    });
    const out = String(result.stdout || '');
    return /Diskiscanner\.exe/i.test(out);
  } catch {
    return false;
  }
}

/** 스캐너 앱을 실행한다. 이미 실행 중이면 다시 띄우지 않는다. */
function launch() {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'windows_only' };
  }
  const exe = findScannerExe();
  if (!exe) {
    return { ok: false, error: 'scanner_not_found' };
  }
  if (isScannerRunning()) {
    return { ok: true, alreadyRunning: true, path: exe };
  }
  const dir = path.dirname(exe);
  try {
    const child = spawn(exe, [], {
      cwd: dir,
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    child.unref();
    scannerChild = child;
    return { ok: true, launched: true, path: exe };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function stop() {
  // 외부에서 띄운 스캐너까지 끄지 않도록, 이 프로세스가 직접 띄운 것만 정리한다.
  if (scannerChild && !scannerChild.killed) {
    try { scannerChild.kill(); } catch { /* ignore */ }
    scannerChild = null;
  }
  return { ok: true };
}

function pathOf() {
  return findScannerExe();
}

module.exports = { launch, stop, isScannerRunning, pathOf, findScannerExe };