import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Chip, Field, Modal, Segment, Stat, Toggle } from '../components/ui';
import { TutorialButton, TutorialModal } from '../components/TutorialModal';
import { autoDetectOcrCrops } from '../lib/ocrAutoDetect';
import { clearOcrCorrections, getOcrCorrectionCount } from '../lib/ocrCorrections';
import { createAccount, normalizeAccount, type Account } from '../lib/account';
import {
  cropFromPx,
  cropToPx,
  getOcrBaseResolution,
  getOcrResolutionOptions,
  getOcrSplit,
  getScreenOcrCrops,
  hasOcrProfile,
  resetOcrSplit,
  resetScreenOcrCrops,
  setOcrBaseResolution,
  setOcrSplit,
  setScreenOcrCrops,
  type OcrCrop,
} from '../lib/ocrLayout';
import { MENU_MODE_OPTIONS, supportsScreenShare, type MenuMode, type Platform } from '../lib/menuMode';
import { saveJsonFile } from '../lib/download';
import { APP_VERSION } from '../lib/version';
import type { Settings } from '../lib/types';

const LAST_BACKUP_KEY = 'diski.lastBackupAt';
const RESET_SNAPSHOT_KEY = 'diski.resetSnapshot.v1';

const MAIN_THEME: { value: Settings['theme']; label: string; hint: string; swatch: string } = {
  value: 'lightgreen',
  label: '화이트 그린',
  hint: '연한 그린 + 흰색',
  swatch: 'lightgreen',
};

const SUB_THEMES: { value: Settings['theme']; label: string; hint: string; swatch: string }[] = [
  { value: 'indigo', label: '인디고', hint: '어두운 남보라', swatch: 'indigo' },
  { value: 'white', label: '화이트', hint: '밝은 회백색 · 청록', swatch: 'white' },
  { value: 'black', label: '블랙', hint: '검정 · 민트', swatch: 'black' },
  { value: 'green', label: '그린', hint: '어두운 초록', swatch: 'green' },
];

type ResetScope = 'presets' | 'myDisks' | 'all';

interface CoordRow {
  id: OcrCrop['id'];
  label: string;
  x: string;
  y: string;
  w: string;
  h: string;
}

/** 좌표를 지금 화질의 px 문자열로 바꾼다. */
function coordRowsFromCrops(crops: OcrCrop[], base: { width: number; height: number }): CoordRow[] {
  return crops.map((c) => {
    const p = cropToPx(c, base);
    return { id: c.id, label: c.label, x: String(p.x), y: String(p.y), w: String(p.w), h: String(p.h) };
  });
}

function bytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtDateTime(value: number): string {
  return new Date(value).toLocaleString('ko-KR');
}

function readLastBackup(): number | null {
  try {
    const raw = localStorage.getItem(LAST_BACKUP_KEY);
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function readResetSnapshot(): Account | null {
  try {
    const raw = localStorage.getItem(RESET_SNAPSHOT_KEY);
    if (!raw) return null;
    return normalizeAccount(JSON.parse(raw));
  } catch {
    return null;
  }
}

export default function SettingsTab({
  account,
  onChange,
  onReplace,
  onReload,
  autoSave,
  onAutoSaveChange,
  platform,
  menuMode,
  onMenuModeChange,
  simpleShake,
  onSimpleShakeDone,
}: {
  account: Account;
  onChange: (patch: Partial<Account>) => void;
  onReplace: (next: Account) => void;
  onReload: () => void;
  autoSave: boolean;
  onAutoSaveChange: (value: boolean) => void;
  platform: Platform;
  menuMode: MenuMode;
  onMenuModeChange: (next: MenuMode) => void;
  simpleShake?: boolean;
  onSimpleShakeDone?: () => void;
}) {
  const [restorePreview, setRestorePreview] = useState<{ data: Account; fileName: string } | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [ocrBase, setOcrBase] = useState(() => getOcrBaseResolution());
  const [ocrOptions, setOcrOptions] = useState(() => getOcrResolutionOptions());
  const [coordCustomOpen, setCoordCustomOpen] = useState(false);
  const [coordCustomW, setCoordCustomW] = useState(() => String(getOcrBaseResolution().width));
  const [coordCustomH, setCoordCustomH] = useState(() => String(getOcrBaseResolution().height));
  const [coordRows, setCoordRows] = useState<CoordRow[]>(() =>
    coordRowsFromCrops(getScreenOcrCrops(), getOcrBaseResolution()),
  );
  const [ocrSplitInput, setOcrSplitInput] = useState<{ main: string; sub: string }>(() => {
    const split = getOcrSplit();
    return { main: String(Math.round(split.mainShare * 100)), sub: String(Math.round(split.subShare * 100)) };
  });
  const [coordNotice, setCoordNotice] = useState<string | null>(null);

  /** 지금 화질의 좌표·분할 비율·화질 목록을 화면에 다시 채운다. */
  const refreshCoordState = (base: { width: number; height: number }) => {
    setOcrBase(base);
    setCoordRows(coordRowsFromCrops(getScreenOcrCrops(), base));
    setOcrOptions(getOcrResolutionOptions());
    const split = getOcrSplit();
    setOcrSplitInput({ main: String(Math.round(split.mainShare * 100)), sub: String(Math.round(split.subShare * 100)) });
  };

  const changeOcrBase = (width: number, height: number) => {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 320 || height < 200) {
      setCoordNotice('화질은 가로 320px, 세로 200px 이상이어야 합니다.');
      return;
    }
    setOcrBaseResolution(width, height);
    const active = getOcrBaseResolution();
    setCoordCustomOpen(false);
    setCoordCustomW(String(active.width));
    setCoordCustomH(String(active.height));
    refreshCoordState(active);
    setCoordNotice(
      hasOcrProfile(active.width, active.height)
        ? `${active.width}×${active.height}에 저장한 인식 좌표를 불러왔습니다.`
        : `${active.width}×${active.height}의 기본 좌표를 불러왔습니다. 화면에 맞지 않으면 직접 고치고 저장하세요.`,
    );
  };

  const saveOcrCoords = () => {
    const next: OcrCrop[] = [];
    for (const row of coordRows) {
      const px = { x: Number(row.x), y: Number(row.y), w: Number(row.w), h: Number(row.h) };
      if (![px.x, px.y, px.w, px.h].every((n) => Number.isFinite(n)) || px.w <= 0 || px.h <= 0) {
        setCoordNotice(`${row.label} 좌표가 올바르지 않습니다.`);
        return;
      }
      next.push(cropFromPx(row.id, row.label, px, ocrBase));
    }
    const mainShare = Math.max(30, Math.min(85, Math.round(Number(ocrSplitInput.main) || 76))) / 100;
    const subShare = Math.max(30, Math.min(85, Math.round(Number(ocrSplitInput.sub) || 76))) / 100;
    setScreenOcrCrops(next);
    setOcrSplit(mainShare, subShare);
    refreshCoordState(getOcrBaseResolution());
    setCoordNotice(`${ocrBase.width}×${ocrBase.height} 인식 좌표를 저장했습니다.`);
  };

  const resetOcrCoords = () => {
    resetScreenOcrCrops();
    resetOcrSplit();
    refreshCoordState(getOcrBaseResolution());
    setCoordNotice(
      `${ocrBase.width}×${ocrBase.height} 인식 좌표를 PNG 표본에서 잰 기본값으로 되돌렸습니다. 다른 화질의 좌표는 그대로입니다.`,
    );
  };
  const [resetOpen, setResetOpen] = useState(false);
  const [resetScope, setResetScope] = useState<ResetScope>('presets');
  const [confirmText, setConfirmText] = useState('');
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(readLastBackup);
  const [canUndo, setCanUndo] = useState<boolean>(() => !!readResetSnapshot());
  const [correctionCount, setCorrectionCount] = useState(() => getOcrCorrectionCount());
  const [notice, setNotice] = useState<string | null>(null);
  const [shakeSimple, setShakeSimple] = useState(false);

  useEffect(() => {
    if (!simpleShake) return;
    setShakeSimple(true);
    const timer = window.setTimeout(() => {
      setShakeSimple(false);
      onSimpleShakeDone?.();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [simpleShake, onSimpleShakeDone]);
  const importRef = useRef<HTMLInputElement>(null);
  const autoDetectRef = useRef<HTMLInputElement>(null);
  const [autoDetectBusy, setAutoDetectBusy] = useState(false);

  const storageBytes = useMemo(() => new Blob([JSON.stringify(account)]).size, [account]);
  const backupName = `diski-backup-${new Date().toISOString().slice(0, 10)}.json`;
  // APK와 화면 공유를 지원하지 않는 브라우저에는 인식 영역 설정이 필요 없다.
  const canEditRegions = supportsScreenShare(platform);
  const settings = account.settings;

  const patchSettings = (patch: Partial<Settings>) => {
    onChange({ settings: { ...settings, ...patch } });
  };

  const handleAutoDetect = async (file: File | undefined) => {
    if (!file) return;
    setAutoDetectBusy(true);
    setNotice(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error('이미지를 읽지 못했습니다.'));
        r.readAsDataURL(file);
      });
      const crops = await autoDetectOcrCrops(dataUrl);
      if (!crops) {
        setNotice('영역을 자동으로 찾지 못했습니다. 화면이 잘 보이는 사진으로 다시 시도하세요.');
        return;
      }
      // 기준 해상도를 이미지 크기로 맞춘 뒤 저장한다.
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('이미지를 열지 못했습니다.'));
        i.src = dataUrl;
      });
      setOcrBaseResolution(img.naturalWidth, img.naturalHeight);
      setScreenOcrCrops(crops);
      setCoordCustomOpen(false);
      setCoordCustomW(String(img.naturalWidth));
      setCoordCustomH(String(img.naturalHeight));
      refreshCoordState(getOcrBaseResolution());
      setNotice(`영역 ${crops.length}개를 찾았습니다. 어긋나면 아래 좌표를 직접 고치고 저장하거나 읽기 화면의 인식 위치 수정에서 맞추세요.`);
    } catch (e) {
      setNotice(`자동 찾기에 실패했습니다: ${(e as Error).message}`);
    } finally {
      setAutoDetectBusy(false);
      if (autoDetectRef.current) autoDetectRef.current.value = '';
    }
  };

  const exportBackup = async () => {
    const result = await saveJsonFile(
      backupName,
      JSON.stringify(
        {
          app: 'diski',
          exportedAt: new Date().toISOString(),
          ...account,
        },
        null,
        2,
      ),
    );
    if (result === 'cancelled') {
      setNotice('백업 내보내기를 취소했습니다.');
      return;
    }
    if (result === 'failed') {
      setNotice('백업 파일을 만들지 못했습니다.');
      return;
    }
    const now = Date.now();
    try {
      localStorage.setItem(LAST_BACKUP_KEY, String(now));
    } catch {
      // 저장이 막힌 브라우저에서는 표시만 한다.
    }
    setLastBackupAt(now);
    setNotice(
      result === 'shared'
        ? '공유 시트로 전체 백업을 내보냈습니다. 이 파일이 유일한 복구 수단입니다.'
        : '전체 백업을 내보냈습니다. 이 파일이 유일한 복구 수단입니다.',
    );
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { app?: unknown; version?: unknown };
      if (parsed?.app !== 'diski') {
        setNotice('Diski 백업 파일이 아닙니다.');
        return;
      }
      if (typeof parsed.version !== 'number') {
        setNotice('백업 버전 정보가 없습니다. 가져올 수 없습니다.');
        return;
      }
      const next = normalizeAccount(parsed);
      setRestorePreview({ data: next, fileName: file.name });
    } catch (error) {
      setNotice(`파일을 읽지 못했습니다: ${(error as Error).message}`);
    }
  };

  const applyRestore = () => {
    if (!restorePreview) return;
    try {
      localStorage.setItem(RESET_SNAPSHOT_KEY, JSON.stringify(account));
      setCanUndo(true);
    } catch {
      // 스냅샷 저장 실패 시 되돌리기 불가.
    }
    onReplace(restorePreview.data);
    setRestorePreview(null);
    setNotice('백업으로 전체 데이터를 교체했습니다.');
  };

  const runReset = () => {
    let saved = false;
    try {
      localStorage.setItem(RESET_SNAPSHOT_KEY, JSON.stringify(account));
      saved = true;
    } catch {
      // 스냅샷을 저장하지 못해도 초기화는 진행한다.
    }
    const next =
      resetScope === 'all'
        ? { ...createAccount(), settings: account.settings }
        : resetScope === 'presets'
          ? { ...account, presets: [], activePresetId: null }
          : { ...account, myDisks: [] };
    onReplace(next);
    if (saved) setCanUndo(true);
    setResetOpen(false);
    setConfirmText('');
    setNotice(
      resetScope === 'all'
        ? '전체 데이터를 초기화했습니다. 설정은 유지했습니다.'
        : resetScope === 'presets'
          ? '프리셋을 모두 삭제했습니다.'
          : '마이 디스크를 모두 삭제했습니다.',
    );
  };

  const undoReset = () => {
    const snapshot = readResetSnapshot();
    if (!snapshot) {
      setCanUndo(false);
      setNotice('되돌릴 스냅샷이 없습니다.');
      return;
    }
    onReplace(snapshot);
    try {
      localStorage.removeItem(RESET_SNAPSHOT_KEY);
    } catch {
      // 무시한다.
    }
    setCanUndo(false);
    setNotice('초기화 직전 상태로 되돌렸습니다.');
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>설정 · 데이터</h1>
          <p>설정과 데이터는 이 기기에만 저장됩니다.</p>
        </div>
        <Chip tone="unconfirmed">저장은 이 기기에</Chip>
      </div>

      {notice ? <div className="banner ok">{notice}</div> : null}

      <Card title="사용 편의" subtitle="처음이면 간단 모드를 켜 두세요.">
        <div className="stack">
          <div style={shakeSimple ? { animation: 'simpleShake 0.6s ease 3', borderRadius: 10, padding: 4 } : undefined}>
            <Toggle
              label="간단 모드 (초보자 추천)"
              hint="탭 수를 줄여 보여 줍니다(홈, 프리셋, 마이 디스크, 나의 파티). 이 설정을 끄면 더 많은 탭을 볼 수 있습니다."
              checked={settings.simpleMode}
              onChange={(value) => patchSettings({ simpleMode: value })}
            />
          </div>
          <Toggle
            label="자동 저장"
            hint="끄면 프리셋과 마이 디스크 변경이 바로 저장되지 않습니다."
            checked={autoSave}
            onChange={onAutoSaveChange}
          />
        </div>
      </Card>

      <Card title="메뉴 접근 방식" subtitle="메뉴를 여는 방법을 고릅니다. 기기마다 고를 수 있는 방법이 다릅니다.">
        <div className="menu-mode-list" role="radiogroup" aria-label="메뉴 접근 방식">
          {MENU_MODE_OPTIONS[platform].map((option) => {
            const checked = menuMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                className={`menu-mode-item ${checked ? 'active' : ''}`}
                onClick={() => onMenuModeChange(option.value)}
              >
                <span className="menu-mode-radio" aria-hidden="true" />
                <span className="menu-mode-text">
                  <b>{option.label}</b>
                  <small>{option.hint}</small>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="화면 · 테마">
        <div className="stack">
          <Field label="테마">
            <div className="theme-picker" role="radiogroup" aria-label="테마">
              <div className="theme-group-title">기본 테마</div>
              <button
                type="button"
                role="radio"
                aria-checked={settings.theme === MAIN_THEME.value}
                className={`theme-card theme-card-main ${settings.theme === MAIN_THEME.value ? 'active' : ''}`}
                onClick={() => patchSettings({ theme: MAIN_THEME.value })}
              >
                <span className={`theme-swatch theme-swatch-${MAIN_THEME.swatch}`} aria-hidden="true" />
                <span className="theme-card-text">
                  <b>{MAIN_THEME.label}</b>
                  <small>{MAIN_THEME.hint}</small>
                </span>
                <span className="theme-badge">기본</span>
              </button>
              <div className="theme-group-title">서브 테마</div>
              <div className="theme-subgrid">
                {SUB_THEMES.map((option) => {
                  const checked = settings.theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      className={`theme-card ${checked ? 'active' : ''}`}
                      onClick={() => patchSettings({ theme: option.value })}
                    >
                      <span className={`theme-swatch theme-swatch-${option.swatch}`} aria-hidden="true" />
                      <span className="theme-card-text">
                        <b>{option.label}</b>
                        <small>{option.hint}</small>
                      </span>
                      <span className="theme-check" aria-hidden="true">✓</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Field>
          <Field label="소수점 자리" hint="주요 수치의 표시 자릿수입니다.">
            <Segment
              ariaLabel="소수점 자리"
              value={settings.decimals}
              options={[
                { value: 0, label: '0자리' },
                { value: 1, label: '1자리' },
                { value: 2, label: '2자리' },
              ]}
              onChange={(value) => patchSettings({ decimals: value as 0 | 1 | 2 })}
            />
          </Field>
          <Field label="글자 크기" hint="화면 글자 크기를 조절합니다.">
            <Segment
              value={settings.fontSize}
              options={[
                { value: 'small', label: '작게' },
                { value: 'medium', label: '보통' },
                { value: 'large', label: '크게' },
              ]}
              onChange={(value) => patchSettings({ fontSize: value as 'small' | 'medium' | 'large' })}
            />
          </Field>
          <Toggle
            label="애니메이션 줄이기"
            hint="차트·전환 애니메이션을 최소화합니다."
            checked={settings.reducedMotion}
            onChange={(value) => patchSettings({ reducedMotion: value })}
          />
          <Toggle
            label="차트 애니메이션"
            checked={settings.chartAnimate}
            onChange={(value) => patchSettings({ chartAnimate: value })}
          />
        </div>
      </Card>

      {canEditRegions ? (
        <Card title="읽기 영역" subtitle="화질을 고르고 인식할 영역의 좌표를 직접 정합니다. 화질마다 따로 저장합니다.">
          <div className="stack">
            <Field
              label="화질 (게임 화면 해상도)"
              hint="화질을 바꾸면 그 화질에 저장한 좌표를 불러옵니다. 없으면 PNG 표본에서 잰 기본 좌표를 씁니다."
            >
              <select
                className="select"
                aria-label="읽기 영역 화질"
                value={coordCustomOpen ? '__custom' : `${ocrBase.width}x${ocrBase.height}`}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '__custom') {
                    setCoordCustomOpen(true);
                    setCoordCustomW(String(ocrBase.width));
                    setCoordCustomH(String(ocrBase.height));
                    return;
                  }
                  setCoordCustomOpen(false);
                  const [w, h] = value.split('x').map(Number);
                  changeOcrBase(w, h);
                }}
              >
                {ocrOptions.map((option) => (
                  <option key={`${option.width}x${option.height}`} value={`${option.width}x${option.height}`}>
                    {option.width} × {option.height}
                  </option>
                ))}
                <option value="__custom">직접 입력…</option>
              </select>
            </Field>
            {coordCustomOpen ? (
              <div className="row" style={{ gap: 6, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <Field label="가로(px)">
                  <input
                    className="input"
                    inputMode="numeric"
                    aria-label="읽기 영역 화질 가로"
                    value={coordCustomW}
                    onChange={(e) => setCoordCustomW(e.target.value.replace(/[^0-9]/g, ''))}
                    style={{ width: 96 }}
                  />
                </Field>
                <span style={{ paddingBottom: 8 }}>×</span>
                <Field label="세로(px)">
                  <input
                    className="input"
                    inputMode="numeric"
                    aria-label="읽기 영역 화질 세로"
                    value={coordCustomH}
                    onChange={(e) => setCoordCustomH(e.target.value.replace(/[^0-9]/g, ''))}
                    style={{ width: 96 }}
                  />
                </Field>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => changeOcrBase(Number(coordCustomW), Number(coordCustomH))}
                >
                  적용
                </Button>
              </div>
            ) : null}

            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button
                size="sm"
                variant="primary"
                disabled={autoDetectBusy}
                onClick={() => autoDetectRef.current?.click()}
              >
                {autoDetectBusy ? '찾는 중…' : '화면 사진으로 영역 자동 찾기'}
              </Button>
              <input
                ref={autoDetectRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleAutoDetect(e.target.files?.[0])}
              />
              <TutorialButton label="인식 영역 맞추는 법" onClick={() => setTutorialOpen(true)} />
            </div>
            <p className="field-hint" style={{ margin: 0 }}>
              게임 화면 사진을 고르면 그 화질의 인식 영역을 자동으로 찾아 아래 좌표에 채웁니다.
            </p>

            <div className="coord-grid" aria-label="인식 영역 좌표">
              <div className="coord-row coord-row-head" aria-hidden="true">
                <span>영역</span>
                <span>x (px)</span>
                <span>y (px)</span>
                <span>가로 (px)</span>
                <span>세로 (px)</span>
              </div>
              {coordRows.map((row, index) => (
                <div className="coord-row" key={row.id}>
                  <span className="small">{row.label}</span>
                  {(['x', 'y', 'w', 'h'] as const).map((key) => (
                    <input
                      key={key}
                      className="input"
                      inputMode="numeric"
                      aria-label={`${row.label} ${key}`}
                      value={row[key]}
                      onChange={(e) =>
                        setCoordRows((prev) =>
                          prev.map((r, i) =>
                            i === index ? { ...r, [key]: e.target.value.replace(/[^0-9]/g, '') } : r,
                          ),
                        )
                      }
                    />
                  ))}
                </div>
              ))}
            </div>
            <p className="field-hint" style={{ margin: 0 }}>
              단위는 px이고 기준 화질은 {ocrBase.width}×{ocrBase.height}입니다.
            </p>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <Field label="주옵션 이름 비율 (%)">
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label="주옵션 이름 비율"
                  style={{ width: 96 }}
                  value={ocrSplitInput.main}
                  onChange={(e) =>
                    setOcrSplitInput((prev) => ({ ...prev, main: e.target.value.replace(/[^0-9]/g, '') }))
                  }
                />
              </Field>
              <Field label="부옵션 이름 비율 (%)">
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label="부옵션 이름 비율"
                  style={{ width: 96 }}
                  value={ocrSplitInput.sub}
                  onChange={(e) =>
                    setOcrSplitInput((prev) => ({ ...prev, sub: e.target.value.replace(/[^0-9]/g, '') }))
                  }
                />
              </Field>
            </div>
            {coordNotice ? (
              <p className="field-hint" style={{ margin: 0 }}>
                {coordNotice}
              </p>
            ) : null}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={saveOcrCoords}>
                좌표 저장
              </Button>
              <Button size="sm" variant="ghost" onClick={resetOcrCoords}>
                기본값으로 재설정
              </Button>
            </div>
            <div className="hint-box" style={{ margin: 0 }}>
              <b>기본값으로 재설정</b>은 지금 고른 화질({ocrBase.width}×{ocrBase.height})의 좌표와 이름 비율을 PNG
              표본에서 잰 기본값으로 되돌립니다. 다른 화질의 좌표는 그대로 둡니다.
            </div>
          </div>
        </Card>
      ) : null}


      <Card
        title="읽기 보정 기록"
        subtitle="OCR이 잘못 읽은 글자와 사용자가 고친 값을 이 기기에만 기억합니다."
      >
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="field-hint" style={{ margin: 0, flex: 1, minWidth: 180 }}>
            저장된 기록 {correctionCount}개 · 최대 300개. 정확히 읽힌 값은 기록하지 않습니다.
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={correctionCount === 0}
            onClick={() => {
              clearOcrCorrections();
              setCorrectionCount(0);
              setNotice('읽기 보정 기록을 지웠습니다.');
            }}
          >
            보정 기록 지우기
          </Button>
        </div>
      </Card>

      <Card title="저장된 데이터" subtitle="이 기기에 저장된 양입니다.">
        <div className="stat-grid">
          <Stat label="프리셋" value={account.presets.length} />
          <Stat label="마이 디스크" value={account.myDisks.length} />
          <Stat label="유효 옵션 묶음" value={account.validBundles.length} />
          <Stat label="데이터 크기" value={bytes(storageBytes)} />
          <Stat label="앱 버전" value={<span className="tiny">v{APP_VERSION}</span>} />
          <Stat
            label="마지막 백업"
            value={<span className="tiny">{lastBackupAt ? fmtDateTime(lastBackupAt) : '없음'}</span>}
          />
        </div>
        <div className="btn-row" style={{ marginTop: 10 }}>
          <Button size="sm" onClick={() => { onReload(); setNotice('저장소에서 다시 읽었습니다.'); }}>
            저장소에서 다시 읽기
          </Button>
        </div>
        {storageBytes > 4 * 1024 * 1024 ? (
          <div className="banner" style={{ marginTop: 8 }}>
            <b>저장 공간이 거의 찼습니다.</b> 백업 후 오래된 데이터를 정리하세요(약 5MB 제한).
          </div>
        ) : null}
        {(() => {
          const stale =
            lastBackupAt == null || Date.now() - lastBackupAt > 7 * 24 * 60 * 60 * 1000;
          return stale ? (
            <div className="banner" style={{ marginTop: 8 }}>
              <b>백업이 오래됐습니다.</b> 마지막 백업:{' '}
              {lastBackupAt ? fmtDateTime(lastBackupAt) : '없음'}. 백업 파일을 내보내세요.
            </div>
          ) : null;
        })()}
      </Card>

      <Card title="내보내기 · 가져오기" subtitle="프리셋·마이 디스크·설정을 한 파일로 백업하거나 복원합니다.">
        <div className="stack">
          <div className="btn-row">
            <Button variant="primary" onClick={() => void exportBackup()}>
              백업 파일로 내보내기
            </Button>
            <Button variant="ghost" onClick={() => importRef.current?.click()}>
              백업 파일에서 가져오기
            </Button>
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                void importBackup(file);
              }}
            />
          </div>
          <p className="field-hint" style={{ margin: 0 }}>
            백업에는 프리셋·마이 디스크·목표·유효 옵션 묶음·화면 설정이 모두 들어갑니다. 복원은 미리보기를 확인한 뒤 실행합니다.
          </p>
        </div>
      </Card>

      <Card title="초기화" subtitle="범위를 선택하고 확인 문구를 입력해야 실행됩니다. 실행 직후 되돌리기가 가능합니다.">
        <div className="stack">
          <Field label="초기화 범위">
            <Segment
              ariaLabel="초기화 범위"
              value={resetScope}
              options={[
                { value: 'presets', label: '프리셋만 삭제' },
                { value: 'myDisks', label: '마이 디스크만 삭제' },
                { value: 'all', label: '전체 초기화' },
              ]}
              onChange={(value) => setResetScope(value as ResetScope)}
            />
          </Field>
          <div className="banner">
            <span>⚠</span>
            <div>
              {resetScope === 'presets'
                ? '프리셋이 모두 삭제됩니다. 마이 디스크와 설정은 유지됩니다.'
                : resetScope === 'myDisks'
                  ? '마이 디스크가 모두 삭제됩니다. 프리셋과 설정은 유지됩니다.'
                  : '프리셋·마이 디스크·목표·유효 옵션 묶음이 모두 초기화됩니다. 테마 등 설정은 유지됩니다.'}
            </div>
          </div>
          <div className="btn-row">
            <Button
              variant="danger"
              onClick={() => {
                setConfirmText('');
                setResetOpen(true);
              }}
            >
              초기화 진행
            </Button>
            <Button variant="ghost" disabled={!canUndo} onClick={undoReset}>
              초기화 되돌리기
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={!!restorePreview}
        title="백업 복원 미리보기"
        onClose={() => setRestorePreview(null)}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setRestorePreview(null)}>
              취소
            </Button>
            <Button variant="primary" onClick={applyRestore}>
              전체 교체
            </Button>
          </>
        }
      >
        {restorePreview ? (
          <div className="stack">
            <div className="kv">
              <span>파일</span>
              <span>{restorePreview.fileName}</span>
            </div>
            <div className="kv">
              <span>프리셋 / 마이 디스크</span>
              <span>
                {restorePreview.data.presets.length} / {restorePreview.data.myDisks.length}
              </span>
            </div>
            <div className="kv">
              <span>유효 옵션 묶음</span>
              <span>{restorePreview.data.validBundles.length}</span>
            </div>
            <div className="banner">
              <span>⚠</span>
              <div>복원은 즉시 실행되며 현재 데이터를 덮어씁니다. 먼저 전체 백업을 내보내는 것을 권장합니다.</div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={resetOpen}
        title="데이터 초기화 확인"
        onClose={() => setResetOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              취소
            </Button>
            <Button variant="danger" disabled={confirmText !== '초기화'} onClick={runReset}>
              초기화 실행
            </Button>
          </>
        }
      >
        <div className="stack">
          <p>
            범위:{' '}
            <strong>
              {resetScope === 'presets' ? '프리셋만' : resetScope === 'myDisks' ? '마이 디스크만' : '전체'}
            </strong>
          </p>
          <p className="small muted">
            방금 초기화를 한 번 되돌릴 수 있습니다. 다른 초기화를 또 실행하면 되돌릴 수 없습니다.
          </p>
          <Field label="확인을 위해 ‘초기화’를 입력하세요">
            <input
              className="input"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder="초기화"
            />
          </Field>
        </div>
      </Modal>
      {canEditRegions ? (
        <TutorialModal
          open={tutorialOpen}
          onClose={() => setTutorialOpen(false)}
          title="인식 영역 맞추는 법"
          image="./tutorial/coordinate-1.jpg"
          steps={[
            '게임 화면에서 디스크 상세가 보이는 사진을 준비합니다.',
            '화면 사진으로 영역 자동 찾기를 누르고 그 사진을 고릅니다.',
            '어긋난 좌표는 아래 표에서 직접 고치고 좌표 저장을 누릅니다. 기본값으로 재설정을 누르면 PNG 표본에서 잰 기본 좌표로 돌아갑니다.',
          ]}
        />
      ) : null}
    </div>
  );
}
