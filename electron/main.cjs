const { app, BrowserWindow, desktopCapturer, dialog, globalShortcut, ipcMain, powerSaveBlocker, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const macroBridge = require('./macroBridge.cjs');
const scannerLauncher = require('./scannerLauncher.cjs');

// 매크로는 디스키 창이 게임 뒤에 가려진 동안에도 타이머와 캡처 루프를 정상 속도로 돌려야 한다.
// 크로미움의 백그라운드 타이머 제한과 가려진 창 우선순위 낮춤을 끈다.
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

// 매크로 두 개가 동시에 마우스를 움직이지 않도록 앱을 하나만 실행한다.
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
}

// file://에서는 ES 모듈·Web Worker를 불러올 수 없어 로컬 OCR이 CDN으로
// 폴백된다. 패키지 안의 dist를 보안 프로토콜로 제공해 오프라인 엔진을 유지한다.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    try {
      const rel = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '') || 'index.html';
      let file = path.resolve(DIST_DIR, rel);
      if (file !== DIST_DIR && !file.startsWith(`${DIST_DIR}${path.sep}`)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        // 확장자가 있는 파일(스크립트·WASM·모델)은 index.html로 바꾸지 않고 404로 돌려준다.
        // HTML을 JS/WASM 대신 돌려주면 원인을 찾기 어려운 로딩 오류가 난다.
        if (path.extname(rel)) return new Response('Not found', { status: 404 });
        file = path.join(DIST_DIR, 'index.html');
      }
      const data = await fs.promises.readFile(file);
      return new Response(data, {
        headers: { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' },
      });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

/**
   * Diski Windows companion.
 *
 * The renderer is the existing web app. Electron only supplies a
 * user-selected window/screen source for getDisplayMedia.
 *
 * Capturing starts only after the user selects a source and then presses the web
 * app's 화면/창 공유 button, so Electron does not silently capture a desktop.
 */
let mainWindow = null;
let selectedSourceId = null;
let macroRunning = false;
let macroPowerBlockerId = null;
const knownSourceIds = new Set();
const MACRO_STOP_SHORTCUT = 'Control+Shift+C';

// 두 번째 실행이 들어오면 기존 창을 앞으로 가져온다.
app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

/** 매크로가 도는 동안 화면 절전으로 캡처가 검게 변하지 않게 한다. */
function setMacroPowerBlocker(active) {
  if (active) {
    if (macroPowerBlockerId == null || !powerSaveBlocker.isStarted(macroPowerBlockerId)) {
      macroPowerBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    }
    return;
  }
  if (macroPowerBlockerId != null) {
    if (powerSaveBlocker.isStarted(macroPowerBlockerId)) powerSaveBlocker.stop(macroPowerBlockerId);
    macroPowerBlockerId = null;
  }
}

function appUrl() {
  if (process.env.DISKI_DEV_SERVER) return process.env.DISKI_DEV_SERVER;
  return 'app://diski/index.html';
}

/** 패키지 앱(app:)과 개발 서버만 신뢰한다. */
function isTrustedOrigin(url) {
  if (typeof url !== 'string' || !url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'app:') return parsed.hostname === 'diski';
    if (process.env.DISKI_DEV_SERVER) return parsed.origin === new URL(process.env.DISKI_DEV_SERVER).origin;
  } catch {
    // 해석할 수 없는 주소는 신뢰하지 않는다.
  }
  return false;
}

// 카메라·전체 화면·클립보드 쓰기만 허용한다. 나머지 권한 요청은 거부한다.
const TRUSTED_PERMISSIONS = new Set(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write']);

/** 외부 링크는 http(s)만 연다. */
function safeOpenExternal(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
    void shell.openExternal(parsed.href);
  } catch {
    // 잘못된 URL은 무시한다.
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1680,
    height: 1050,
    minWidth: 1024,
    minHeight: 720,
    title: 'Diski',
    backgroundColor: '#f6faf3',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // 게임 창을 앞으로 두면 디스키 창은 가려진다. 이때 타이머가 1초 단위로 묶이면
      // 매크로의 패널·스크롤 확인 루프가 시간 안에 끝나지 못하고 멈춘다.
      backgroundThrottling: false,
    },
  });
  let retriedLoad = false;
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    console.error('Diski load failed:', errorCode, errorDescription);
    // 일시적인 로딩 실패라면 한 번만 다시 시도한다. 반복 실패 시 무한 새로고침을 막는다.
    if (!retriedLoad) {
      retriedLoad = true;
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.loadURL(appUrl());
      }, 500);
    }
  });
  mainWindow.loadURL(appUrl());
  mainWindow.maximize();
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    safeOpenExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url === mainWindow.webContents.getURL()) return;
    event.preventDefault();
    safeOpenExternal(url);
  });
}

async function listSources() {
  // 썸네일·아이콘은 목록에서 쓰지 않으므로 빼서 열거 속도를 높인다.
  // 젠레스 창이 늦게 뜨는 경우도 더 빨리 잡힌다.
  const sources = await desktopCapturer.getSources({
    types: ['window', 'screen'],
  });
  knownSourceIds.clear();
  for (const s of sources) knownSourceIds.add(s.id);
  return sources.map((s) => ({
    id: s.id,
    name: s.name,
    kind: s.id.startsWith('screen:') ? 'screen' : 'window',
    thumbnail: s.thumbnail?.toDataURL?.() ?? null,
  }));
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  registerAppProtocol();
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const origin = details?.requestingUrl || webContents?.getURL?.() || '';
    callback(TRUSTED_PERMISSIONS.has(permission) && isTrustedOrigin(origin));
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    return TRUSTED_PERMISSIONS.has(permission) && isTrustedOrigin(requestingOrigin);
  });
  // 사용자가 명시적으로 선택한 소스만 캡처한다. 선택이 없거나 목록에 없으면
  // 자동으로 첫 화면을 잡지 않고 빈 결과를 돌려 캡처를 시작하지 않는다.
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['window', 'screen'] });
      let chosen = selectedSourceId ? sources.find((s) => s.id === selectedSourceId && knownSourceIds.has(s.id)) : null;
      if (!chosen) {
        callback({});
        return;
      }
      callback({ video: chosen });
    } catch {
      callback({});
    }
  });

  ipcMain.handle('sources:list', listSources);
  ipcMain.handle('sources:select', (_event, id) => {
    if (typeof id !== 'string' || !id || !knownSourceIds.has(id)) return false;
    selectedSourceId = id;
    return true;
  });
  ipcMain.handle('app:version', () => app.getVersion());

  registerMacroIpc();
  registerScannerIpc();

  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

function registerMacroIpc() {
  const num = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.trunc(n) : fallback;
  };

  ipcMain.handle('macro:find', (_event, processName) =>
    macroBridge.call({ cmd: 'find', process: typeof processName === 'string' ? processName.slice(0, 80) : 'ZenlessZoneZero' }),
  );
  ipcMain.handle('macro:focus', () => macroBridge.call({ cmd: 'focus' }));
  ipcMain.handle('macro:geometry', () => macroBridge.call({ cmd: 'geometry' }, 10000));
  ipcMain.handle('macro:is-elevated', () => macroBridge.call({ cmd: 'elevated' }, 20000));
  ipcMain.handle('macro:click', (_event, x, y) =>
    macroBridge.call({ cmd: 'click', x: num(x), y: num(y) }),
  );
  ipcMain.handle('macro:drag', (_event, payload = {}) =>
    macroBridge.call({
      cmd: 'drag',
      x1: num(payload.x1),
      y1: num(payload.y1),
      x2: num(payload.x2),
      y2: num(payload.y2),
      durationMs: Math.max(40, Math.min(2000, num(payload.durationMs, 160))),
    }),
  );
  ipcMain.handle('macro:wheel', (_event, payload = {}) =>
    macroBridge.call({
      cmd: 'wheel',
      x: num(payload.x),
      y: num(payload.y),
      delta: num(payload.delta, -120),
      count: Math.max(1, Math.min(240, num(payload.count, 1))),
      delayMs: Math.max(0, Math.min(1000, num(payload.delayMs, 50))),
    }),
  );
  ipcMain.handle('macro:pixel', (_event, x, y) =>
    macroBridge.call({ cmd: 'pixel', x: num(x), y: num(y) }, 10000),
  );
  ipcMain.handle('macro:signature', (_event, payload = {}) =>
    macroBridge.call(
      {
        cmd: 'signature',
        x: num(payload.x),
        y: num(payload.y),
        width: Math.max(1, Math.min(4096, num(payload.width, 1))),
        height: Math.max(1, Math.min(4096, num(payload.height, 1))),
      },
      10000,
    ),
  );
  ipcMain.handle('macro:capture', (_event, payload = {}) =>
    macroBridge.call({
      cmd: 'capture',
      x: num(payload.x),
      y: num(payload.y),
      width: Math.max(1, Math.min(4096, num(payload.width, 1))),
      height: Math.max(1, Math.min(4096, num(payload.height, 1))),
    }),
  );
  ipcMain.handle('macro:set-running', (_event, running) => {
    const next = !!running;
    setMacroPowerBlocker(next);
    if (next) {
      if (!globalShortcut.isRegistered(MACRO_STOP_SHORTCUT)) {
        const registered = globalShortcut.register(MACRO_STOP_SHORTCUT, () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('macro:stop-requested');
          }
        });
        if (!registered) {
          // 다른 프로그램이 단축키를 쓰고 있으면 앱 중지 버튼으로 멈출 수 있다.
          console.warn('Diski macro stop shortcut could not be registered.');
        }
      }
    } else {
      if (globalShortcut.isRegistered(MACRO_STOP_SHORTCUT)) {
        globalShortcut.unregister(MACRO_STOP_SHORTCUT);
      }
      if (macroRunning && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    }
    macroRunning = next;
    return true;
  });
}

function registerScannerIpc() {
  ipcMain.handle('scanner:launch', () => scannerLauncher.launch());
  ipcMain.handle('scanner:stop', () => scannerLauncher.stop());
  ipcMain.handle('scanner:running', () => scannerLauncher.isScannerRunning());
  ipcMain.handle('scanner:path', () => scannerLauncher.pathOf());
  ipcMain.handle('scanner:pickFolder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '스캐너 JSON 폴더 선택',
      properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });
  ipcMain.handle('scanner:readFolder', async (_event, folderPath) => {
    if (typeof folderPath !== 'string' || !folderPath) return [];
    const out = [];
    const walk = async (dir) => {
      let entries = [];
      try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(full);
        } else if (entry.isFile()) {
          const lower = entry.name.toLowerCase();
          if (!lower.endsWith('.json') && !lower.endsWith('.jsonl') && !lower.endsWith('.txt')) continue;
          try {
            const stat = await fs.promises.stat(full);
            if (stat.size > 10 * 1024 * 1024) continue;
            const text = await fs.promises.readFile(full, 'utf8');
            out.push({ name: entry.name, relativePath: path.relative(folderPath, full), text });
          } catch {
            // skip unreadable files
          }
        }
      }
    };
    await walk(folderPath);
    return out;
  });
}

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  setMacroPowerBlocker(false);
  macroBridge.dispose();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
