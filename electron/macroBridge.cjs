const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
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
let tempScript = '';

/**
 * 패키지된 앱에서는 electron/macro.ps1이 app.asar 안에 들어 있어 PowerShell이
 * 직접 읽지 못한다. Node fs로 읽어 실제 파일로 한 번 풀어 둔다.
 */
function materializeScript() {
  const source = path.join(__dirname, 'macro.ps1');
  const target = path.join(os.tmpdir(), `diski-macro-${process.pid}.ps1`);
  const content = fs.readFileSync(source);
  // 이미 같은 파일이 있어도 종료할 때 지울 수 있게 항상 기억한다.
  tempScript = target;
  try {
    if (fs.existsSync(target) && fs.readFileSync(target).equals(content)) return target;
  } catch {
    // 다시 쓴다.
  }
  fs.writeFileSync(target, content, { mode: 0o600 });
  return target;
}

function rejectAll(error) {
  const list = pending;
  pending = [];
  for (const item of list) {
    clearTimeout(item.timer);
    item.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * 응답 순서가 어긋난 도우미를 끝내고 대기 중인 요청을 모두 실패시킨다.
 * 다음 요청이 오면 새 PowerShell 프로세스를 띄운다.
 */
function restartAfterFault(error) {
  const proc = child;
  child = null;
  ready = false;
  rejectAll(error);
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

function start() {
  if (child && !child.killed) return child;
  if (process.platform !== 'win32') {
    throw new Error('windows_only');
  }
  const script = materializeScript();
  stderrTail = '';
  ready = false;
  const spawned = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script],
    {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  child = spawned;
  spawned.stdout.setEncoding('utf8');
  spawned.stderr.setEncoding('utf8');
  const lines = readline.createInterface({ input: spawned.stdout, crlfDelay: Infinity });
  lines.on('line', (line) => {
    if (child !== spawned || !line.trim()) return;
    const item = pending.shift();
    if (!item) return;
    clearTimeout(item.timer);
    try {
      item.resolve(JSON.parse(line));
    } catch (error) {
      item.reject(new Error(`macro_bridge_bad_json: ${line.slice(0, 200)}`));
    }
  });
  spawned.stderr.on('data', (chunk) => {
    if (child !== spawned) return;
    stderrTail = `${stderrTail}${chunk}`.slice(-2000);
  });
  spawned.on('error', (error) => {
    if (child !== spawned) return;
    child = null;
    ready = false;
    rejectAll(error);
  });
  spawned.on('exit', (code) => {
    if (child !== spawned) return;
    child = null;
    ready = false;
    rejectAll(new Error(`macro_bridge_exit_${code}${stderrTail ? `: ${stderrTail.trim().slice(-400)}` : ''}`));
  });
  spawned.stdin.on('error', () => {
    // 종료 중 파이프 오류는 exit 이벤트에서 처리한다.
  });
  ready = true;
  return spawned;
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
      const error = new Error('macro_bridge_timeout');
      reject(error);
      // 늦게 도착한 응답이 다음 명령의 응답으로 잘못 연결되지 않게 도우미를 재시작한다.
      restartAfterFault(error);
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
  restartAfterFault(new Error('macro_bridge_disposed'));
  if (tempScript) {
    try {
      fs.unlinkSync(tempScript);
    } catch {
      // ignore
    }
    tempScript = '';
  }
}

module.exports = { call, dispose, isRunning: () => !!child && !child.killed && ready };
