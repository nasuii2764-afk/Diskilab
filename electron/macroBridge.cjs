const { spawn } = require('node:child_process');
const path = require('node:path');
const readline = require('node:readline');

/**
 * Windows 자동화 도우미(macro.ps1)를 앱이 켜져 있는 동안 하나만 띄워 둔다.
 * PowerShell을 매번 새로 실행하면 C# 컴파일 때문에 느리므로, 표준 입출력으로
 * 한 줄씩 JSON 명령을 주고받는다.
 */
let child = null;
let ready = false;
let pending = [];
let stderrTail = '';

function rejectAll(error) {
  const list = pending;
  pending = [];
  for (const item of list) {
    clearTimeout(item.timer);
    item.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

function start() {
  if (child && !child.killed) return child;
  if (process.platform !== 'win32') {
    throw new Error('windows_only');
  }
  const script = path.join(__dirname, 'macro.ps1');
  stderrTail = '';
  ready = false;
  child = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script],
    {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  const lines = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  lines.on('line', (line) => {
    if (!line.trim()) return;
    const item = pending.shift();
    if (!item) return;
    clearTimeout(item.timer);
    try {
      item.resolve(JSON.parse(line));
    } catch (error) {
      item.reject(new Error(`macro_bridge_bad_json: ${line.slice(0, 200)}`));
    }
  });
  child.stderr.on('data', (chunk) => {
    stderrTail = `${stderrTail}${chunk}`.slice(-2000);
  });
  child.on('error', (error) => {
    child = null;
    ready = false;
    rejectAll(error);
  });
  child.on('exit', (code) => {
    child = null;
    ready = false;
    rejectAll(new Error(`macro_bridge_exit_${code}${stderrTail ? `: ${stderrTail.trim().slice(-400)}` : ''}`));
  });
  child.stdin.on('error', () => {
    // 종료 중 파이프 오류는 exit 이벤트에서 처리한다.
  });
  ready = true;
  return child;
}

function call(request, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      resolve({ ok: false, error: 'windows_only' });
      return;
    }
    let proc;
    try {
      proc = start();
    } catch (error) {
      resolve({ ok: false, error: error instanceof Error ? error.message : String(error) });
      return;
    }
    const timer = setTimeout(() => {
      const index = pending.findIndex((item) => item.timer === timer);
      if (index >= 0) pending.splice(index, 1);
      reject(new Error('macro_bridge_timeout'));
    }, timeoutMs);
    pending.push({ resolve, reject, timer });
    try {
      proc.stdin.write(`${JSON.stringify(request)}\n`);
    } catch (error) {
      const index = pending.findIndex((item) => item.timer === timer);
      if (index >= 0) pending.splice(index, 1);
      clearTimeout(timer);
      reject(error);
    }
  });
}

function dispose() {
  const proc = child;
  child = null;
  ready = false;
  rejectAll(new Error('macro_bridge_disposed'));
  if (proc && !proc.killed) {
    try {
      proc.stdin.end();
    } catch {
      // ignore
    }
    try {
      proc.kill();
    } catch {
      // ignore
    }
  }
}

module.exports = { call, dispose, isRunning: () => !!child && !child.killed && ready };
