const { app, BrowserWindow, desktopCapturer, globalShortcut, ipcMain, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const macroBridge = require('./macroBridge.cjs');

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
const knownSourceIds = new Set();
const MACRO_STOP_SHORTCUT = 'Control+Shift+C';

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
  ipcMain.handle('macro:scrollRow', (_event, payload = {}) =>
    macroBridge.call(
      {
        cmd: 'scrollRow',
        x: num(payload.x),
        y: num(payload.y),
        delta: num(payload.delta, -30),
        maxTicks: Math.max(1, Math.min(80, num(payload.maxTicks, 25))),
        delayMs: Math.max(1, Math.min(1000, num(payload.delayMs, 80))),
        settleMs: Math.max(0, Math.min(2000, num(payload.settleMs, 500))),
        gridX: num(payload.gridX),
        gridY: num(payload.gridY),
        gridWidth: num(payload.gridWidth),
        gridHeight: num(payload.gridHeight),
        alignX: num(payload.alignX),
        alignY: num(payload.alignY),
        alignWidth: num(payload.alignWidth),
        alignHeight: num(payload.alignHeight),
      },
      30000,
    ),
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
  ipcMain.handle('macro:key', (_event, key, count) =>
    macroBridge.call({
      cmd: 'key',
      key: typeof key === 'string' ? key.slice(0, 32) : '',
      count: Math.max(1, Math.min(20, num(count, 1))),
    }),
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

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  macroBridge.dispose();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
