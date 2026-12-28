import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Button, Card, Chip, Stat, Toggle } from '../components/ui';
import type { OcrMethod } from '../components/DiskOcrDialog';
// OCR 창은 열 때 불러온다. 첫 화면에 OCR 엔진(1MB)을 함께 싣지 않는다.
const DiskOcrDialog = lazy(() => import('../components/DiskOcrDialog'));
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { SUBSTATS, SUBSTAT_IDS, mainStatLabel, substatLabel } from '../lib/defs';
import { analyze } from '../lib/prob';
import { defaultValid, type Account } from '../lib/account';
import { saveMyDisk as saveMyDiskToList } from '../lib/myDisks';
import { useToast } from '../lib/toast';
import { detectPlatform } from '../lib/menuMode';
import { recognitionMethodsFor } from '../lib/ocrMethods';
import type { DiskState, SubstatId } from '../lib/types';

/** 마지막 강화 판단은 앱을 닫아도 남긴다. */
const ENHANCE_LAST_KEY = 'diski.enhanceLast.v1';
/** 강화확률 탭의 직접 목표 명중은 앱을 닫아도 남긴다. */
const ENHANCE_MANUAL_TARGET_KEY = 'diski.enhanceManualTarget.v1';
/** 강화확률 탭 전용 유효 옵션. 프리셋 유효 옵션과 따로 저장한다. */
const ENHANCE_VALID_KEY = 'diski.enhanceValid.v1';
/** 확률만 구하기 토글. 처리 속도를 위해 번호·이름·주옵션을 읽지 않는다. */
const ENHANCE_PROB_ONLY_KEY = 'diski.enhanceProbOnly.v1';

function clampTarget(value: number): number {
  return Math.max(1, Math.min(9, Math.round(value)));
}

function readManualTarget(): number {
  try {
    const raw = localStorage.getItem(ENHANCE_MANUAL_TARGET_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n)) return clampTarget(n);
  } catch {
    // ignore
  }
  return 3;
}

/** 강화확률 탭 전용 유효 옵션. 저장 값이 없으면 기본 유효 옵션으로 시작한다. */
function readEnhanceValid(): SubstatId[] {
  try {
    const raw = localStorage.getItem(ENHANCE_VALID_KEY);
    if (raw != null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const list = Array.from(
          new Set(parsed.filter((id): id is SubstatId => SUBSTAT_IDS.includes(id as SubstatId))),
        );
        if (list.length > 0) return list;
      }
    }
  } catch {
    // ignore
  }
  return defaultValid();
}

function readProbOnly(): boolean {
  try {
    return localStorage.getItem(ENHANCE_PROB_ONLY_KEY) === '1';
  } catch {
    return false;
  }
}

type ReadSource = 'camera' | 'screen' | 'manual';

function readLastEnhance(): { disk: DiskState; below15: boolean; source: ReadSource } | null {
  try {
    const raw = localStorage.getItem(ENHANCE_LAST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.disk || typeof parsed.disk !== 'object') return null;
    return {
      disk: parsed.disk as DiskState,
      below15: Boolean(parsed.below15),
      source: parsed.source === 'screen' ? 'screen' : parsed.source === 'manual' ? 'manual' : 'camera',
    };
  } catch {
    return null;
  }
}

function writeLastEnhance(disk: DiskState, below15: boolean, source: ReadSource): void {
  try {
    localStorage.setItem(ENHANCE_LAST_KEY, JSON.stringify({ disk, below15, source }));
  } catch {
    // 저장이 막힌 환경에서는 이번 화면에서만 동작한다.
  }
}

type Verdict = { label: string; tone: 'ok' | 'warn' | 'bad' };
type StartMethod = Exclude<OcrMethod, 'choice'>;

function analysisFor(disk: DiskState, valid: SubstatId[], targetInput: number) {
  const target = clampTarget(targetInput);
  const analysis = analyze({ disk, valid, target });
  let verdict: Verdict;
  if (analysis.hits >= analysis.target) {
    verdict = { label: '목표 달성', tone: 'ok' };
  } else if (analysis.eventsLeft <= 0) {
    verdict = { label: '달성 불가', tone: 'bad' };
  } else if (analysis.successProb >= 0.7) {
    verdict = { label: '계속 강화 추천', tone: 'ok' };
  } else if (analysis.successProb >= 0.4) {
    verdict = { label: '신중히 강화', tone: 'warn' };
  } else {
    verdict = { label: '중지 추천', tone: 'bad' };
  }
  return { analysis, verdict, target };
}

function ScanAnalysis({
  disk,
  valid,
  target,
  probOnly,
  allowMaxLevel = false,
}: {
  disk: DiskState;
  valid: SubstatId[];
  target: number;
  /** 확률만 구하기: 번호·세트·주옵션을 표시하지 않는다. */
  probOnly: boolean;
  /** 라이브에서 15레벨 미만을 먼저 본 뒤 15가 된 경우에만 확률을 보여 준다. */
  allowMaxLevel?: boolean;
}) {
  const setName = DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? `${disk.slot}번 디스크`;
  const [helpOpen, setHelpOpen] = useState(false);
  if (disk.level === 15 && !allowMaxLevel) {
    return (
      <div className="scan-analysis scan-no-upgrade">
        <div className="row-between">
          <div>
            <b>강화 필요가 없는 디스크입니다.</b>
            <div className="small muted">{probOnly ? '+15' : `${setName} · ${disk.slot}번 · +15`}</div>
          </div>
          <Chip tone="ok">+15</Chip>
        </div>
        <p className="field-hint" style={{ margin: 0 }}>
          이미 +15입니다. 더 강화할 수 없어 확률을 계산하지 않습니다. 레벨이 오르는 순간을 보면 다시 계산합니다.
        </p>
      </div>
    );
  }
  const { analysis } = analysisFor(disk, valid, target);
  const shownTarget = clampTarget(target);
  const pct = Math.round(analysis.successProb * 1000) / 10;
  const validLabels = valid.length > 0 ? valid.map(substatLabel).join(', ') : '없음';
  return (
    <div className="scan-analysis">
      <div className="row-between">
        <div>
          {probOnly ? (
            <>
              <b>+{disk.level}</b>
              <div className="small muted">번호·이름·주옵션은 읽지 않습니다.</div>
            </>
          ) : (
            <>
              <b>{setName}</b>
              <div className="small muted">
                {disk.slot}번 · +{disk.level} · {mainStatLabel(disk.mainStat)}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="enhance-prob">
        <span className="enhance-prob-label">확률:</span>
        <span className="enhance-prob-value">{pct}%</span>
        <button
          type="button"
          className="enhance-help-btn"
          aria-label="확률 도움말"
          aria-expanded={helpOpen}
          onClick={() => setHelpOpen((v) => !v)}
        >
          ?
        </button>
      </div>
      {helpOpen ? (
        <div className="hint-box" style={{ margin: 0 }}>
          <b>확률 계산 기준</b>
          <div className="small" style={{ marginTop: 4, lineHeight: 1.6 }}>
            강화확률 탭에서 정한 유효 옵션과 목표 명중을 기준으로 계산했습니다.
            <br />
            현재 명중 {analysis.hits}회, 남은 강화 {analysis.eventsLeft}회입니다. 남은 강화에서 유효 옵션(
            {validLabels})이 붙어 목표 명중 {shownTarget}회에 도달할 확률이 {pct}%입니다.
          </div>
        </div>
      ) : null}
      <div className="stat-grid scan-stats">
        <Stat label="목표 명중" value={`${analysis.hits} / ${shownTarget}`} />
        <Stat label="남은 강화" value={`${analysis.eventsLeft}회`} />
        <Stat label="예상 최종 명중" value={analysis.expectedHits.toFixed(1)} />
      </div>
      <div className="scan-substats">
        {disk.substats.length === 0
          ? '부옵션 없음'
          : disk.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}회`).join(' · ')}
      </div>
      <p className="field-hint" style={{ margin: 0 }}>
        지금 값 기준 추정 · 목표 명중 {shownTarget}회 · 유효 옵션 {validLabels}
      </p>
    </div>
  );
}

export default function DiskEnhanceTab({
  account,
  onChange,
}: {
  account: Account;
  onChange: (next: Partial<Account>) => void;
}) {
  const toast = useToast();
  const platform = detectPlatform();
  const methods = recognitionMethodsFor('enhance', platform);
  const [ocrOpen, setOcrOpen] = useState(false);
  // 읽을 번호는 OCR이 디스크 이름 옆 [1]에서 읽는다. 여기 값은 읽지 못했을 때만 쓴다.
  const slot = 1;
  const [autoScan, setAutoScan] = useState(true);
  const [startMethod, setStartMethod] = useState<StartMethod | undefined>(undefined);
  const remembered = useState(readLastEnhance)[0];
  const [lastDisk, setLastDisk] = useState<DiskState | null>(remembered?.disk ?? null);
  const [lastSource, setLastSource] = useState<ReadSource>(remembered?.source ?? 'camera');
  const [sawBelow15, setSawBelow15] = useState(remembered?.below15 ?? false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [probOnly, setProbOnly] = useState<boolean>(readProbOnly);
  const [offlineOcr, setOfflineOcr] = useState<boolean>(() => {
    try {
      return localStorage.getItem('diski.enhanceOfflineOcr.v1') === '1';
    } catch {
      return false;
    }
  });
  const [manualTarget, setManualTarget] = useState<number>(readManualTarget);
  const [enhanceValid, setEnhanceValid] = useState<SubstatId[]>(readEnhanceValid);
  useEffect(() => {
    try {
      localStorage.setItem(ENHANCE_PROB_ONLY_KEY, probOnly ? '1' : '0');
    } catch {
      // ignore
    }
  }, [probOnly]);
  useEffect(() => {
    try {
      localStorage.setItem('diski.enhanceOfflineOcr.v1', offlineOcr ? '1' : '0');
    } catch {
      // ignore
    }
  }, [offlineOcr]);
  useEffect(() => {
    try {
      localStorage.setItem(ENHANCE_MANUAL_TARGET_KEY, String(manualTarget));
    } catch {
      // ignore
    }
  }, [manualTarget]);
  useEffect(() => {
    try {
      localStorage.setItem(ENHANCE_VALID_KEY, JSON.stringify(enhanceValid));
    } catch {
      // ignore
    }
  }, [enhanceValid]);

  const toggleValid = (id: SubstatId) => {
    if (enhanceValid.includes(id)) {
      if (enhanceValid.length <= 1) {
        toast.show('유효 옵션은 1개 이상 선택해야 합니다.', 'warn');
        return;
      }
      setEnhanceValid(enhanceValid.filter((v) => v !== id));
      return;
    }
    setEnhanceValid([...enhanceValid, id]);
  };

  const saveMyDisk = (
    disk: DiskState,
    extra: { name: string | null; values?: Partial<Record<SubstatId, number>>; source?: ReadSource },
  ): string | null => {
    const list = [...account.myDisks];
    const result = saveMyDiskToList(list, disk, {
      name: extra.name,
      values: extra.values,
      source: extra.source ?? 'camera',
    });
    if (!result.ok) return null;
    if (result.duplicate) {
      toast.show('이미 등록된 디스크입니다.');
      return result.id;
    }
    onChange({ myDisks: list });
    toast.show('디스크를 등록했습니다.');
    return result.id;
  };

  const openRead = (method?: StartMethod) => {
    setStartMethod(method);
    setSawBelow15(false);
    setSaveNotice(null);
    setLastDisk(null);
    setLastSource('camera');
    if (method === 'camera' || method === 'screen') setAutoScan(true);
    setOcrOpen(true);
  };

  const handleRecognition = (disk: DiskState) => {
    if (disk.level < 15) setSawBelow15(true);
  };

  const handleSaveLast = () => {
    if (probOnly) {
      toast.show('확률만 구하기 옵션이 켜져 있으면 마이디스크에 저장할 수 없습니다.', 'warn');
      return;
    }
    if (!lastDisk || lastDisk.level !== 15) return;
    const name = DISC_SET_EFFECTS.find((s) => s.id === lastDisk.setId)?.name ?? null;
    const list = [...account.myDisks];
    const result = saveMyDiskToList(list, lastDisk, { name, source: lastSource });
    if (!result.ok) {
      toast.show(result.error, 'warn');
      setSaveNotice(result.error);
      return;
    }
    if (result.duplicate) {
      toast.show('이미 등록된 디스크입니다.');
      setSaveNotice('이미 등록된 디스크입니다.');
      return;
    }
    onChange({ myDisks: list });
    toast.show('디스크를 등록했습니다.');
    setSaveNotice('디스크를 등록했습니다.');
  };

  return (
    <div className="stack">
      <Card title="디스크 읽기" subtitle="방식을 골라 디스크를 읽거나 직접 입력합니다.">
        <Button variant="primary" onClick={() => openRead()}>
          디스크 읽기
        </Button>
        <div style={{ marginTop: 10 }}>
          <Toggle
            checked={autoScan}
            onChange={setAutoScan}
            label="레벨이 오르면 자동 인식"
            hint="화면 공유·카메라로 읽는 동안 레벨이 오르면 다시 읽습니다."
          />
        </div>
        <div style={{ marginTop: 10 }}>
          <Toggle
            checked={offlineOcr}
            onChange={setOfflineOcr}
            label="오프라인 OCR 사용하기"
            hint="켜면 기존 Tesseract OCR만 씁니다. 끄면 Disk iScanner의 한글 OCR을 씁니다."
          />
        </div>
      </Card>

      <Card title="확률 설정" subtitle="확률만 구하기와 목표 명중을 정합니다.">
        <Toggle
          checked={probOnly}
          onChange={setProbOnly}
          label="확률만 구하기"
          hint="처리 속도가 빨라지지만 마이디스크에 저장이 안됩니다."
        />
        <p className="field-hint" style={{ margin: '4px 0 0' }}>
          {probOnly
            ? '디스크 번호·이름·주옵션은 읽지 않고 레벨과 부옵션만 읽습니다.'
            : '전체 정보를 읽고 마이디스크에 저장할 수 있습니다.'}
        </p>

        <div style={{ marginTop: 14 }}>
          <span className="field-label">유효 옵션 선택</span>
          <div className="chip-row" role="group" aria-label="유효 옵션 선택" style={{ marginTop: 4 }}>
            {SUBSTATS.map((s) => (
              <Chip
                key={s.id}
                active={enhanceValid.includes(s.id)}
                onClick={() => toggleValid(s.id)}
                title="유효 옵션은 강화확률 탭에만 저장됩니다."
              >
                {s.label}
              </Chip>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <label className="field-label" htmlFor="manual-target">
            직접 목표 명중 설정
          </label>
          <input
            id="manual-target"
            type="number"
            min={1}
            max={9}
            value={manualTarget}
            onChange={(e) => setManualTarget(clampTarget(Number(e.target.value) || 1))}
            className="input"
            style={{ width: 80, marginTop: 4 }}
          />
          <p className="field-hint" style={{ margin: '4px 0 0' }}>
            디스크 번호를 구분하지 않고 모든 디스크에 같은 목표 명중을 적용합니다.
          </p>
        </div>
      </Card>

      <Card title="강화 판단" subtitle="목표 명중에 도달할 확률입니다.">
        {lastDisk ? (
          <div className="stack" style={{ gap: 8 }}>
            <ScanAnalysis
              disk={lastDisk}
              valid={enhanceValid}
              target={manualTarget}
              probOnly={probOnly}
              allowMaxLevel={sawBelow15}
            />
            <div className="row" style={{ alignItems: 'center' }}>
              <Button variant="primary" disabled={probOnly || lastDisk.level !== 15} onClick={handleSaveLast}>
                등록
              </Button>
              {probOnly ? (
                <span className="small muted">확률만 구하기 옵션이 켜져 있음</span>
              ) : lastDisk.level !== 15 ? (
                <span className="small muted">+15가 되어야 마이 디스크에 등록할 수 있습니다.</span>
              ) : saveNotice ? (
                <span className="small muted">{saveNotice}</span>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="field-hint" style={{ margin: 0 }}>
            디스크를 읽으면 확률이 여기에 나옵니다.
          </p>
        )}
      </Card>

      {ocrOpen ? (
        <Suspense fallback={<div className="ocr-loading-skeleton">읽기 화면을 불러오는 중…</div>}>
          <DiskOcrDialog
            open={ocrOpen}
            slot={slot}
            initialMethod={startMethod}
            showAutoScan
            levelChangeOnly
            mainStatOnly={!probOnly}
            substatsOnly={probOnly}
            methods={methods}
            autoScan={autoScan}
            offlineOcr={offlineOcr}
            onAutoScanChange={setAutoScan}
            onClose={() => setOcrOpen(false)}
            onRecognition={handleRecognition}
            onApply={(disk, extra) => {
              const source = extra.source ?? 'camera';
              if (disk.level < 15) setSawBelow15(true);
              setLastDisk(disk);
              setLastSource(source);
              writeLastEnhance(disk, disk.level < 15 || sawBelow15, source);
              setSaveNotice(null);
              setOcrOpen(false);
            }}
            onSaveMyDisk={probOnly ? undefined : saveMyDisk}
            applyLabel="이 디스크로 확률 계산"
            renderAnalysis={(disk) => (
              <ScanAnalysis
                disk={disk}
                valid={enhanceValid}
                target={manualTarget}
                probOnly={probOnly}
                allowMaxLevel={sawBelow15}
              />
            )}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
