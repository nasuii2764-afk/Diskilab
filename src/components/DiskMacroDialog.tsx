import React, { useEffect, useRef, useState } from 'react';
import { Button, Modal } from './ui';
import { useToast } from '../lib/toast';
import {
  runDiskMacro,
  type MacroDesktop,
  type MacroProgress,
} from '../lib/diskMacroRunner';
import type { MyDisk } from '../lib/account';

const INITIAL_PROGRESS: MacroProgress = {
  running: false,
  phase: '대기',
  message: '시작을 누르면 클릭·스크롤 전에 창고 화면을 먼저 확인한 뒤 디스크를 읽습니다.',
  scanned: 0,
  total: null,
  saved: 0,
  duplicates: 0,
  skipped: 0,
  failed: 0,
  nonLevel15: 0,
};

function desktopApi(): MacroDesktop | undefined {
  return (window as any).diskiDesktop as MacroDesktop | undefined;
}

export default function DiskMacroDialog({
  open,
  onClose,
  disks,
  onDisksChange,
}: {
  open: boolean;
  onClose: () => void;
  disks: MyDisk[];
  onDisksChange: (list: MyDisk[]) => void;
}) {
  const toast = useToast();
  const [progress, setProgress] = useState<MacroProgress>(INITIAL_PROGRESS);
  const [logs, setLogs] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [elevation, setElevation] = useState<'checking' | 'elevated' | 'standard' | 'unknown'>('unknown');
  const stopRef = useRef(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const runningRef = useRef(false);

  const addLog = (line: string) => {
    setLogs((prev) => [...prev.slice(-199), line]);
  };

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(
    () => () => {
      // 탭을 옮기거나 창이 닫히면 진행 중인 매크로를 다음 동작에서 멈춘다.
      stopRef.current = true;
    },
    [],
  );

  /** 단축키 등록 실패 같은 부수 효과 오류가 매크로 실행을 막거나 처리되지 않은 거부로 남지 않게 한다. */
  const setDesktopRunning = (desktop: MacroDesktop, value: boolean) => {
    try {
      const pending = desktop.macroSetRunning?.(value);
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!open) return;
    if (!runningRef.current) {
      setLogs([]);
      setProgress(INITIAL_PROGRESS);
    }
    const desktop = desktopApi();
    let alive = true;
    // 게임 창을 조작하려면 Diski가 관리자 권한으로 실행되어 있어야 한다. 열 때마다 확인한다.
    if (desktop?.macroIsElevated) {
      setElevation('checking');
      desktop
        .macroIsElevated()
        .then((result) => {
          if (!alive) return;
          setElevation(result?.ok ? (result.elevated ? 'elevated' : 'standard') : 'unknown');
        })
        .catch(() => {
          if (alive) setElevation('unknown');
        });
    } else {
      setElevation('unknown');
    }
    const off = desktop?.onMacroStop?.(() => {
      stopRef.current = true;
      addLog('중지 단축키(Ctrl+Shift+C)를 받았습니다.');
      setProgress((prev) => ({ ...prev, message: '중지하는 중...' }));
    });
    return () => {
      alive = false;
      off?.();
    };
  }, [open]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'end' });
  }, [logs]);

  const stop = () => {
    if (!runningRef.current) return;
    stopRef.current = true;
    addLog('중지 요청을 받았습니다. 현재 작업이 끝나면 멈춥니다.');
    setProgress((prev) => ({ ...prev, message: '중지하는 중...' }));
  };

  const start = async () => {
    if (runningRef.current) return;
    const desktop = desktopApi();
    if (!desktop?.macroFind) {
      toast.show('디스크매크로는 Windows Diski 앱(Electron)에서만 동작합니다.', 'warn');
      return;
    }
    if (elevation === 'standard') {
      toast.show('Diski를 관리자 권한으로 실행해야 디스크매크로를 사용할 수 있습니다.', 'warn');
      return;
    }
    stopRef.current = false;
    runningRef.current = true;
    setRunning(true);
    setLogs([]);
    setProgress({ ...INITIAL_PROGRESS, running: true, phase: '시작', message: '게임 창을 찾는 중...' });
    setDesktopRunning(desktop, true);
    try {
      const summary = await runDiskMacro({
        desktop,
        existingDisks: disks,
        onDisksChange,
        onProgress: setProgress,
        onLog: addLog,
        shouldStop: () => stopRef.current,
      });
      if (summary.stopped) {
        toast.show(`매크로를 멈췄습니다. ${summary.saved}개 등록했습니다.`);
      } else {
        toast.show(
          `디스크매크로 완료: 총 ${summary.total ?? 0}개 · 15레벨 아님 ${summary.nonLevel15}개 · 실패 ${summary.failed}개 · 등록 ${summary.saved}개`,
        );
      }
    } catch (error) {
      toast.show((error as Error).message, 'warn');
    } finally {
      runningRef.current = false;
      setRunning(false);
      setDesktopRunning(desktop, false);
    }
  };

  const requestClose = () => {
    if (runningRef.current) {
      stop();
      return;
    }
    onClose();
  };

  const total = progress.total;
  const percent = total && total > 0 ? Math.min(100, Math.round((progress.scanned / total) * 100)) : 0;

  return (
    <Modal
      open={open}
      title="디스크매크로"
      onClose={requestClose}
      footer={
        <div className="row" style={{ marginLeft: 'auto' }}>
          <Button variant="ghost" onClick={requestClose}>
            {running ? '중지' : '닫기'}
          </Button>
          <Button
            variant="primary"
            disabled={running || elevation === 'checking' || elevation === 'standard'}
            onClick={() => void start()}
          >
            {running ? '실행 중...' : '시작'}
          </Button>
        </div>
      }
    >
      <div className="stack">
        <div className="banner">
          <span>⌨</span>
          <div>
            <b>게임에서 드라이브 디스크 창고(디스크창고)를 연 뒤 시작하세요.</b>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              시작 전에 클릭·스크롤 없이 창고 제목·격자·상세 패널·보유 개수를 먼저 확인합니다. 디스크 창고가 아니거나
              16:9 화면이 아니면 진행하지 않습니다. 확인되면 ZZZ-Scanner.Next의 검증된 좌표로 안전한 줄만 클릭·휠
              스크롤·영역 캡처를 하고, Diski의 오프라인 한국어 OCR로 읽어 +15 디스크를 마이 디스크에 자동
              등록합니다. 스캔 중 화면이 바뀌면 다음 입력 전에 멈춥니다. 실행 중에는 게임 창이 앞에 있어야 하며,
              디스키 창을 클릭하거나 <b>Ctrl+Shift+C</b>를 누르면 멈춥니다.
            </p>
          </div>
        </div>

        {elevation === 'standard' ? (
          <div className="banner" role="alert">
            <span>⚠</span>
            <div>
              <b>Diski가 관리자 권한으로 실행되지 않았습니다.</b>
              <p className="small muted" style={{ margin: '4px 0 0' }}>
                디스크매크로는 게임 창을 클릭·스크롤로 조작하므로 Diski를 관리자 권한으로 실행해야 사용할 수
                있습니다. 앱을 완전히 종료한 뒤 Diski 아이콘을 마우스 오른쪽 버튼으로 눌러 [관리자 권한으로
                실행]으로 다시 열어 주세요.
              </p>
            </div>
          </div>
        ) : null}

        <div className="row-between" style={{ gap: 10, flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip">{progress.phase}</span>
            {elevation === 'elevated' ? <span className="chip chip-ok">관리자 권한</span> : null}
            {elevation === 'checking' ? <span className="chip">관리자 권한 확인 중…</span> : null}
            <span className="chip chip-ok">등록 {progress.saved}</span>
            <span className="chip">중복 {progress.duplicates}</span>
            <span className="chip">건너뜀 {progress.skipped}</span>
            <span className="chip chip-warn">실패 {progress.failed}</span>
            <span className="chip">15레벨 아님 {progress.nonLevel15}</span>
          </div>
          <span className="small muted">
            읽음 {progress.scanned}
            {total != null ? ` / ${total}` : ''}
          </span>
        </div>

        {total != null || progress.running ? (
          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: 'rgba(0,0,0,.08)',
              overflow: 'hidden',
            }}
            aria-hidden="true"
          >
            <div
              style={{
                width: `${progress.running && total == null ? 35 : percent}%`,
                height: '100%',
                background: 'var(--accent, #4b9b58)',
                transition: 'width .25s ease',
              }}
            />
          </div>
        ) : null}

        <p style={{ margin: 0 }}>{progress.message}</p>

        <div
          style={{
            maxHeight: 240,
            minHeight: 120,
            overflowY: 'auto',
            background: 'rgba(127,127,127,.08)',
            borderRadius: 10,
            padding: '10px 12px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 12,
            lineHeight: 1.55,
            whiteSpace: 'pre-wrap',
          }}
          aria-label="디스크매크로 기록"
        >
          {logs.length === 0 ? (
            <span className="muted">기록이 여기에 표시됩니다.</span>
          ) : (
            logs.map((line, index) => <div key={`${index}-${line.slice(0, 16)}`}>{line}</div>)
          )}
          <div ref={logEndRef} />
        </div>
      </div>
    </Modal>
  );
}
