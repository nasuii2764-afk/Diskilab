/**
 * 디스크매크로 실행기.
 *
 * ZZZ-Scanner.Next의 검증된 화면 좌표·클릭·휠·캡처·사전 점검·안전 행 순회를
 * Electron 메인 프로세스와 Diski의 오프라인 OCR로 실행한다.
 * 클릭·스크롤을 보내기 전에 드라이브 디스크 창고인지 확인하고,
 * 스캔 중에도 매 입력 전에 같은 화면·창 크기인지 확인한다.
 */
import { DISC_SET_EFFECTS } from './data/discSetEffects';
import { substatMeta } from './defs';
import { normalizeDisk } from './build';
import { inferInitialLines } from './hits';
import { myDiskIssue, saveMyDisk } from './myDisks';
import { paddleOcrReadBoxes } from './paddleOcr';
import { recognizeSplit, type SplitReadings } from './ocrSplit';
import type { MyDisk } from './account';
import type { DiskState, SubstatId } from './types';
import type { RecognizedDisk } from './recognition';
import {
  SCAN_PROFILE,
  scalePoint,
  scaleRect,
  type ClientRect,
} from './diskMacroProfile';
import {
  buildPreflightLayout,
  buildViewportCandidates,
  decodeCapture,
  imageDataPixelSource,
  parseDetailLevel,
  WarehouseSession,
  type MacroPixelResult,
  type MacroSignatureResult,
} from './diskMacroPreflight';
import {
  LIST_STABLE_TOLERANCE,
  PANEL_STRONG_CHANGE_TOLERANCE,
  SELECTION_CHANGE_TOLERANCE,
  averageLumaDistance,
  arePanelProbesStable,
  buildVisualRowSignatureRects,
  createGridLumaSignature,
  createPanelProbeSignatures,
  createRowSignatures,
  createSelectionSamples,
  evaluateRowAdvance,
  hasPanelSignal,
  panelProbeChangeDistance,
  relativePanelProbeRect,
  selectionLocalizedMovement,
  selectionProbeRect,
  verifyOneRowDown,
  type PanelRoiBox,
  type RowAdvanceEvidence,
  type RowSignature,
  type VisionPixels,
} from './diskMacroVision';

export type { MacroPixelResult, MacroSignatureResult };

export interface MacroGameWindow {
  found: boolean;
  error?: string;
  pid?: number;
  clientLeft?: number;
  clientTop?: number;
  clientWidth?: number;
  clientHeight?: number;
  minimized?: boolean;
  foreground?: boolean;
}

export interface MacroResult {
  ok: boolean;
  error?: string;
}

export interface MacroGeometryResult extends MacroResult {
  clientLeft?: number;
  clientTop?: number;
  clientWidth?: number;
  clientHeight?: number;
  minimized?: boolean;
  foreground?: boolean;
}

export interface MacroScrollRowParams {
  x: number;
  y: number;
  delta: number;
  maxTicks: number;
  delayMs: number;
  settleMs: number;
  gridX: number;
  gridY: number;
  gridWidth: number;
  gridHeight: number;
  /** Scanner가 함께 감시하는 rowAlignProbeRect. */
  alignX?: number;
  alignY?: number;
  alignWidth?: number;
  alignHeight?: number;
}

export interface MacroScrollRowResult extends MacroResult {
  moved?: boolean;
  ticks?: number;
  distance?: number;
}

export interface MacroCaptureResult extends MacroResult {
  image?: string;
  width?: number;
  height?: number;
}

/** preload가 노출하는 Electron 자동화 API. */
export interface MacroDesktop {
  isElectron?: boolean;
  macroFind?: (processName: string) => Promise<MacroGameWindow>;
  macroFocus?: () => Promise<MacroResult & { foreground?: boolean }>;
  macroGeometry?: () => Promise<MacroGeometryResult>;
  macroClick?: (x: number, y: number) => Promise<MacroResult>;
  macroDrag?: (x1: number, y1: number, x2: number, y2: number, durationMs?: number) => Promise<MacroResult>;
  macroWheel?: (
    x: number,
    y: number,
    delta: number,
    count: number,
    delayMs: number,
  ) => Promise<MacroResult>;
  macroScrollRow?: (params: MacroScrollRowParams) => Promise<MacroScrollRowResult>;
  macroKey?: (key: string, count?: number) => Promise<MacroResult>;
  macroCapture?: (x: number, y: number, width: number, height: number) => Promise<MacroCaptureResult>;
  macroPixel?: (x: number, y: number) => Promise<MacroPixelResult>;
  macroSignature?: (x: number, y: number, width: number, height: number) => Promise<MacroSignatureResult>;
  macroSetRunning?: (running: boolean) => Promise<boolean>;
  onMacroStop?: (callback: () => void) => () => void;
}

export interface MacroProgress {
  running: boolean;
  phase: string;
  message: string;
  scanned: number;
  total: number | null;
  saved: number;
  duplicates: number;
  skipped: number;
  failed: number;
}

export interface MacroSummary {
  stopped: boolean;
  scanned: number;
  total: number | null;
  saved: number;
  duplicates: number;
  skipped: number;
  failed: number;
}

export interface RunDiskMacroOptions {
  desktop: MacroDesktop;
  existingDisks: MyDisk[];
  onDisksChange: (list: MyDisk[]) => void;
  onProgress: (progress: MacroProgress) => void;
  onLog: (line: string) => void;
  shouldStop: () => boolean;
}

class MacroStopped extends Error {}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)));

/** Scanner의 VerifiedScrollTransactionLimit. 한 줄 이동에 표준 휠 -120을 최대 2틱만 보낸다. */
const SCROLL_TICK_LIMIT_PER_ROW = 2;
/** Scanner의 GDI 안전 모드 최소 패널 대기(180ms)와 패널 안정 프레임(2). */
const PANEL_MINIMUM_ACCEPT_MS = 180;
const PANEL_REQUIRED_STABLE_FRAMES = 2;
const PANEL_POLL_MS = 45;
const LIST_POLL_MS = 50;
const LIST_STABLE_TIMEOUT_MS = 700;
const SCROLL_SETTLE_TIMEOUT_MS = 750;

function valuesForDisk(disk: DiskState): Partial<Record<SubstatId, number>> {
  return Object.fromEntries(
    disk.substats.map((s) => [
      s.id,
      Math.round(substatMeta(s.id).roll * (s.rolls + 1) * 10) / 10,
    ]),
  ) as Partial<Record<SubstatId, number>>;
}

function diskFromRecognition(rec: RecognizedDisk): DiskState | null {
  if (!rec.disk || rec.slot == null) return null;
  const disk = normalizeDisk(rec.disk, rec.slot, { clampTotalRolls: false });
  return { ...disk, level: rec.level };
}

function setDisplayName(disk: DiskState, rec: RecognizedDisk): string | null {
  return DISC_SET_EFFECTS.find((entry) => entry.id === disk.setId)?.name ?? rec.name ?? null;
}

function foregroundStopped(error?: string): never {
  if (error === 'game_not_foreground') {
    throw new MacroStopped('게임 창이 앞에 있지 않아 매크로를 멈췄습니다.');
  }
  throw new Error(error ? `게임 창을 제어하지 못했습니다: ${error}` : '게임 창을 제어하지 못했습니다.');
}

interface ScanRowResult {
  recognized: number;
  saved: number;
  duplicates: number;
  skipped: number;
  failed: number;
}

interface DecodedPixels {
  imageBase64: string;
  source: VisionPixels;
}

async function captureDecoded(
  desktop: MacroDesktop,
  rect: ClientRect,
): Promise<DecodedPixels> {
  const captured = await desktop.macroCapture!(rect.x, rect.y, rect.width, rect.height);
  if (!captured?.ok || !captured.image) foregroundStopped(captured?.error);
  const imageBase64 = captured.image as string;
  const canvas = await decodeCapture(imageBase64);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('캡처한 화면을 분석하지 못했습니다.');
  return { imageBase64, source: imageDataPixelSource(ctx.getImageData(0, 0, canvas.width, canvas.height)) };
}

interface GridState {
  rowSignatures: RowSignature[];
  gridLuma: number[];
}

async function captureGridState(
  desktop: MacroDesktop,
  gridRect: ClientRect,
  rowRects: readonly ClientRect[],
): Promise<GridState> {
  const captured = await captureDecoded(desktop, gridRect);
  const localRows = rowRects.map((rect) => ({
    x: rect.x - gridRect.x,
    y: rect.y - gridRect.y,
    width: rect.width,
    height: rect.height,
  }));
  return {
    rowSignatures: createRowSignatures(captured.source, localRows),
    gridLuma: createGridLumaSignature(captured.source, {
      x: 0,
      y: 0,
      width: captured.source.width,
      height: captured.source.height,
    }),
  };
}

/**
 * Scanner의 WaitForListStableAsync: 연속 두 화면의 격자 표본 차이가 4 이하일 때만
 * 목록이 멈춘 것으로 본다.
 */
async function waitForListStable(
  desktop: MacroDesktop,
  gridRect: ClientRect,
  rowRects: readonly ClientRect[],
  checkStop: () => void,
): Promise<GridState> {
  checkStop();
  let previous = await captureGridState(desktop, gridRect, rowRects);
  const deadline = Date.now() + LIST_STABLE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    checkStop();
    await sleep(LIST_POLL_MS);
    const current = await captureGridState(desktop, gridRect, rowRects);
    const distance = averageLumaDistance(previous.gridLuma, current.gridLuma);
    if (distance <= LIST_STABLE_TOLERANCE) return current;
    previous = current;
  }
  throw new Error('목록이 계속 움직여 현재 위치를 확인하지 못해 다음 입력 없이 중지했습니다. 게임 화면을 확인한 뒤 다시 시도하세요.');
}

/** 선택한 칸 주변 테두리 표본을 캡처한다. */
async function captureSelection(desktop: MacroDesktop, rect: ClientRect): Promise<number[]> {
  const captured = await captureDecoded(desktop, rect);
  return createSelectionSamples(captured.source);
}

interface PanelClickDeps {
  desktop: MacroDesktop;
  clickPoint: { x: number; y: number };
  panelRect: ClientRect;
  panelProbeLocal: ClientRect;
  roiBoxes: readonly PanelRoiBox[];
  selectionRect: ClientRect;
  checkStop: () => void;
  onLog: (line: string) => void;
}

/**
 * Scanner의 CaptureStablePanelWithRetryAsync 중 핵심 조건만 옮긴 셀 캡처.
 *
 * 1. 클릭 전 패널 ROI 서명과 선택 테두리 표본을 찍는다.
 * 2. 클릭 뒤 ROI가 강하게 바뀌거나(>16) 선택 테두리가 바뀐 것을 확인한다.
 * 3. 검은 화면이 아닌 프레임이 2번 연속 안정되고 180ms가 지나야 그 이미지를 돌려준다.
 * 4. 1200ms 안에 변화를 확인하지 못하면 같은 칸을 한 번 더 누르고, 그래도 안 되면 중지한다.
 */
async function clickCellAndCapturePanel(deps: PanelClickDeps): Promise<string> {
  const { desktop, clickPoint, panelRect, panelProbeLocal, roiBoxes, selectionRect, checkStop, onLog } = deps;
  const capturePanel = async () => {
    const captured = await captureDecoded(desktop, panelRect);
    return {
      ...captured,
      signatures: createPanelProbeSignatures(
        captured.source,
        captured.source.width,
        captured.source.height,
        roiBoxes,
        panelProbeLocal,
      ),
    };
  };

  const baselineSelection = await captureSelection(desktop, selectionRect);
  const baselinePanel = await capturePanel();
  let lastReason = '상세 패널과 선택 표시가 모두 그대로임';

  for (let clickAttempt = 1; clickAttempt <= 2; clickAttempt += 1) {
    checkStop();
    const clicked = await desktop.macroClick!(clickPoint.x, clickPoint.y);
    if (!clicked?.ok) foregroundStopped(clicked?.error);
    const started = Date.now();
    await sleep(Math.max(1, SCAN_PROFILE.panelSettleDelayMs));

    let sawPanelChange = false;
    let sawSelectionChange = false;
    let previousPanelSignatures: number[][] | null = null;
    let previousSelection: number[] | null = null;
    let panelStableFrames = 0;
    let selectionStableFrames = 0;
    let selectionConfirmed = false;

    while (Date.now() - started < SCAN_PROFILE.loadTimeoutMs) {
      checkStop();
      const elapsed = Date.now() - started;
      const current = await capturePanel();
      if (!hasPanelSignal(current.source)) {
        previousPanelSignatures = null;
        panelStableFrames = 0;
        await sleep(PANEL_POLL_MS);
        continue;
      }

      const changeDistance = panelProbeChangeDistance(baselinePanel.signatures, current.signatures);
      if (changeDistance > PANEL_STRONG_CHANGE_TOLERANCE && elapsed >= 25) {
        sawPanelChange = true;
      }
      panelStableFrames =
        previousPanelSignatures && arePanelProbesStable(previousPanelSignatures, current.signatures)
          ? panelStableFrames + 1
          : 0;
      previousPanelSignatures = current.signatures;

      if (!selectionConfirmed) {
        const samples = await captureSelection(desktop, selectionRect);
        const moved = selectionLocalizedMovement(baselineSelection, samples) > SELECTION_CHANGE_TOLERANCE;
        const stableWithPrevious =
          previousSelection != null &&
          selectionLocalizedMovement(previousSelection, samples) <= LIST_STABLE_TOLERANCE;
        selectionStableFrames = moved ? (stableWithPrevious ? selectionStableFrames + 1 : 1) : 0;
        if (moved && elapsed >= 25) sawSelectionChange = true;
        previousSelection = samples;
        selectionConfirmed = selectionStableFrames >= 2 && elapsed >= 25;
      }

      const stableEnough = panelStableFrames >= PANEL_REQUIRED_STABLE_FRAMES;
      if (
        stableEnough &&
        elapsed >= PANEL_MINIMUM_ACCEPT_MS &&
        (sawPanelChange || selectionConfirmed)
      ) {
        return current.imageBase64;
      }
      lastReason = sawPanelChange
        ? '상세 패널은 바뀌었지만 안정된 화면을 확인하지 못함'
        : '상세 패널 변화와 선택 표시 변화를 확인하지 못함';
      await sleep(PANEL_POLL_MS);
    }

    if (clickAttempt < 2) {
      onLog('상세 패널 변화가 확인되지 않아 같은 칸을 한 번 더 누릅니다.');
      await sleep(70);
    }
  }

  throw new Error(
    `선택한 칸의 상세 패널 변화를 확인하지 못했습니다(${lastReason}). 게임 창이 가려졌거나 목록 위치가 달라졌을 수 있어 클릭·스크롤을 더 진행하지 않고 중지했습니다.`,
  );
}

/**
 * Scanner의 휠 행 이동 검증.
 * 표준 휠(-120)을 최대 2틱 보내고, 전/후 4줄 서명으로 정확히 한 줄만 내려갔는지 확인한다.
 */
async function scrollOneRowVerified(args: {
  desktop: MacroDesktop;
  session: WarehouseSession;
  gridRect: ClientRect;
  rowRects: readonly ClientRect[];
  wheelPoint: { x: number; y: number };
  checkStop: () => void;
}): Promise<void> {
  const { desktop, session, gridRect, rowRects, wheelPoint, checkStop } = args;
  const before = await waitForListStable(desktop, gridRect, rowRects, checkStop);

  for (let tick = 1; tick <= SCROLL_TICK_LIMIT_PER_ROW; tick += 1) {
    checkStop();
    await session.ensureHealthy();
    const wheel = await desktop.macroWheel!(
      wheelPoint.x,
      wheelPoint.y,
      SCAN_PROFILE.scrollWheelDelta,
      1,
      SCAN_PROFILE.scrollTickDelayMs,
    );
    if (!wheel?.ok) foregroundStopped(wheel?.error);

    const started = Date.now();
    let previous: GridState | null = null;
    let stableFrames = 0;
    let stableNoMove = false;
    let lastEvidence: RowAdvanceEvidence | null = null;

    while (Date.now() - started < SCROLL_SETTLE_TIMEOUT_MS) {
      checkStop();
      await sleep(PANEL_POLL_MS);
      const current = await captureGridState(desktop, gridRect, rowRects);
      const frameDistance = previous ? averageLumaDistance(previous.gridLuma, current.gridLuma) : Number.MAX_SAFE_INTEGER;
      const stableWithPrevious = previous != null && frameDistance <= LIST_STABLE_TOLERANCE;
      stableFrames = stableWithPrevious ? stableFrames + 1 : 0;
      previous = current;

      const verification = verifyOneRowDown(before.rowSignatures, current.rowSignatures);
      const movedDistance = averageLumaDistance(before.gridLuma, current.gridLuma);
      const evidence = evaluateRowAdvance(
        verification.noMove,
        verification.oneRow,
        verification.twoRows,
        movedDistance,
      );
      lastEvidence = evidence;

      if (!stableWithPrevious || stableFrames < 1) continue;
      if (evidence.decision === 'one') {
        await sleep(50);
        await waitForListStable(desktop, gridRect, rowRects, checkStop);
        return;
      }
      if (evidence.decision === 'two') {
        throw new Error(
          '휠 한 번에 목록이 두 줄 이상 내려가 정확한 위치를 확정하지 못해 중지했습니다. 창고 목록을 맨 위로 올린 뒤 다시 시도하세요.',
        );
      }
      if (evidence.decision === 'none' && Date.now() - started >= 250) {
        stableNoMove = true;
        break;
      }
    }

    if (!lastEvidence || (!stableNoMove && lastEvidence.decision !== 'one')) {
      throw new Error(
        `스크롤 뒤 목록의 한 줄 이동을 확인하지 못해 중지했습니다(${lastEvidence?.decision ?? 'unknown'}, ${lastEvidence?.reason ?? 'no_evidence'}). 창고 화면을 확인한 뒤 다시 시도하세요.`,
      );
    }
    if (lastEvidence.decision === 'one') {
      throw new Error('목록이 이동했지만 화면이 안정되지 않아 위치를 확정하지 못하고 중지했습니다. 창고 화면을 확인한 뒤 다시 시도하세요.');
    }
    // stableNoMove이고 아직 두 번째 틱이 남았으면 한 번 더 보낸다.
  }

  throw new Error(
    '표준 휠을 두 번 보냈는데 목록이 한 줄 내려가지 않아 중지했습니다. 창고 화면을 확인한 뒤 다시 시도하세요.',
  );
}

export async function runDiskMacro(options: RunDiskMacroOptions): Promise<MacroSummary> {
  const { desktop, existingDisks, onDisksChange, onProgress, onLog, shouldStop } = options;
  if (
    !desktop.macroFind ||
    !desktop.macroFocus ||
    !desktop.macroGeometry ||
    !desktop.macroClick ||
    !desktop.macroWheel ||
    !desktop.macroCapture ||
    !desktop.macroPixel ||
    !desktop.macroSignature
  ) {
    throw new Error('디스크매크로는 Windows Diski 앱(Electron)에서만 동작합니다.');
  }

  const working = [...existingDisks];
  const totals = {
    scanned: 0,
    total: null as number | null,
    saved: 0,
    duplicates: 0,
    skipped: 0,
    failed: 0,
  };
  const progress = (patch: Partial<MacroProgress>) => {
    onProgress({
      running: true,
      phase: '진행 중',
      message: '',
      ...totals,
      ...patch,
    });
  };
  const checkStop = () => {
    if (shouldStop()) throw new MacroStopped('사용자가 매크로를 중지했습니다.');
  };

  try {
    progress({ phase: '찾기', message: '젠레스 존 제로 게임 창을 찾는 중...' });
    const game = await desktop.macroFind(SCAN_PROFILE.processName);
    if (game?.error === 'windows_only') {
      throw new Error('디스크매크로는 Windows Diski 앱(Electron)에서만 동작합니다.');
    }
    if (!game?.found) {
      throw new Error('게임 창을 찾지 못했습니다. 젠레스 존 제로를 실행한 뒤 다시 시도하세요.');
    }
    const clientWidth = Number(game.clientWidth ?? 0);
    const clientHeight = Number(game.clientHeight ?? 0);
    if (clientWidth < 640 || clientHeight < 360) {
      throw new Error('게임 창이 너무 작습니다. 게임을 실행하고 16:9 창 모드나 전체 화면으로 맞춰 주세요.');
    }
    const aspectRatio = clientWidth / clientHeight;
    if (Math.abs(aspectRatio - 16 / 9) > 0.03) {
      throw new Error(
        `게임 화면이 16:9가 아닙니다(현재 ${clientWidth}×${clientHeight}). 16:9 창 모드(예: 1920×1080 또는 1280×720)로 바꾼 뒤 다시 시도하세요. 클릭·스크롤을 진행하지 않았습니다.`,
      );
    }
    const scaleX = clientWidth / SCAN_PROFILE.standardScreen[0];
    const scaleY = clientHeight / SCAN_PROFILE.standardScreen[1];
    onLog(`게임 창 확인: ${clientWidth}×${clientHeight} (기준 1920×1080의 ${Math.round(scaleX * 100)}%)`);

    checkStop();
    progress({ phase: '포커스', message: '게임 창을 앞으로 가져오는 중...' });
    const focused = await desktop.macroFocus();
    if (!focused?.ok) {
      throw new Error('게임 창을 앞으로 가져오지 못했습니다. 게임 창을 한 번 클릭한 뒤 다시 시도하세요.');
    }
    await sleep(350);
    checkStop();

    const layout = buildPreflightLayout(clientWidth, clientHeight);
    const session = new WarehouseSession({
      desktop,
      layout,
      log: onLog,
      checkStop,
      onForegroundLost: foregroundStopped,
    });

    // Scanner처럼 클릭·휠을 한 번도 보내지 않고 창고 화면인지 먼저 확인한다.
    progress({
      phase: '창고 확인',
      message: '클릭·스크롤 없이 디스크 창고 화면과 보유 개수를 확인하는 중...',
    });
    const prepared = await session.prepare();
    totals.total = prepared.count;
    if (prepared.count === 0) {
      progress({
        phase: '완료',
        running: false,
        message: '보유한 드라이브 디스크가 없습니다.',
      });
      return { stopped: false, ...totals };
    }
    progress({
      phase: '창고 확인',
      message: `창고 확인 완료: 드라이브 디스크 ${prepared.count}개`,
    });
    checkStop();

    const panelRect: ClientRect = layout.panelRect;
    const gridRect = layout.gridRect;
    const roiBoxes = layout.roiBoxes;
    const columns = SCAN_PROFILE.visibleColumns;
    const visibleRows = SCAN_PROFILE.visibleRows;
    const totalRows = Math.max(1, Math.ceil(prepared.count / columns));
    const lastRowColumns = prepared.count % columns || columns;
    const maxVisibleTop = Math.max(1, totalRows - visibleRows + 1);
    const offset = SCAN_PROFILE.points.driveDiscOffset;
    const step = SCAN_PROFILE.points.driveDiscStep;
    const wheelPoint = scalePoint(SCAN_PROFILE.points.listWheelArea, clientWidth, clientHeight);
    const panelProbeLocal = relativePanelProbeRect(
      panelRect,
      scaleRect(SCAN_PROFILE.rectangles.panelChangeProbeRect, clientWidth, clientHeight),
    );
    const rowRects = buildVisualRowSignatureRects(gridRect, visibleRows);
    const panelRoiBoxes: PanelRoiBox[] = roiBoxes;

    // 사전 점검을 통과한 뒤에만 Scanner와 같은 순서로 입력을 보낸다.
    await session.ensureHealthy(true);
    const tabPoint = scalePoint(SCAN_PROFILE.points.driveDiscTab, clientWidth, clientHeight);
    const tabClick = await desktop.macroClick(tabPoint.x, tabPoint.y);
    if (!tabClick?.ok) foregroundStopped(tabClick?.error);
    await sleep(Math.max(300, SCAN_PROFILE.clickDelayMs + 240));
    checkStop();

    const singleViewport = prepared.count <= columns * visibleRows;
    if (singleViewport) {
      onLog('한 화면에 모두 표시되는 수량이라 목록 맨 위 이동과 스크롤바 확인을 생략합니다.');
    } else {
      progress({ phase: '맨 위로', message: '스크롤바 맨 위 색과 손잡이를 확인하며 목록을 올리는 중...' });
      const reset = await session.resetToTop();
      const resetLabel =
        reset.phase === 'initial' ? '이미 맨 위' : reset.phase === 'wheel' ? '휠 스크롤로 도달' : '스크롤바 손잡이/클릭으로 도달';
      onLog(`목록 맨 위 확인: ${resetLabel} · 휠 ${reset.wheelTicks}회 · 맨 위 조작 ${reset.topClicks}회`);
      checkStop();
    }
    await waitForListStable(desktop, gridRect, rowRects, checkStop);

    const readPanelLevel = async (): Promise<number | null> => {
      await sleep(55);
      const captured = await captureDecoded(desktop, panelRect);
      const readings = await paddleOcrReadBoxes(`data:image/png;base64,${captured.imageBase64}`, [roiBoxes[1]]);
      return parseDetailLevel(String(readings?.[0]?.text ?? '').trim());
    };

    const scanRow = async (visualRow: number, logicalRow: number, maxColumns: number): Promise<ScanRowResult> => {
      const rowResult: ScanRowResult = { recognized: 0, saved: 0, duplicates: 0, skipped: 0, failed: 0 };
      for (let col = 1; col <= maxColumns; col += 1) {
        checkStop();
        progress({
          phase: '읽기',
          message: `${logicalRow}/${totalRows}번째 줄 · ${col}/${maxColumns} 디스크 읽는 중`,
        });
        // Scanner의 입력 가드: 클릭 직전에 창고 화면과 창 크기가 그대로인지 확인한다.
        await session.ensureHealthy();
        const standardPoint: readonly [number, number] = [
          offset[0] + step[0] * col,
          offset[1] + step[1] * visualRow,
        ];
        const clickPoint = scalePoint(standardPoint, clientWidth, clientHeight);
        const cellSelectionRect = selectionProbeRect(clickPoint, clientWidth, clientHeight);

        const acceptedImage = await clickCellAndCapturePanel({
          desktop,
          clickPoint,
          panelRect,
          panelProbeLocal,
          roiBoxes: panelRoiBoxes,
          selectionRect: cellSelectionRect,
          checkStop,
          onLog,
        });
        checkStop();
        let dataUrl = `data:image/png;base64,${acceptedImage}`;
        let readings = await paddleOcrReadBoxes(dataUrl, roiBoxes);
        if (!readings || readings.length < 12) {
          // 패널은 안정됐지만 OCR이 비었으면 한 번 더 캡처해 다시 읽는다.
          await sleep(70);
          const recaptured = await captureDecoded(desktop, panelRect);
          if (hasPanelSignal(recaptured.source)) {
            dataUrl = `data:image/png;base64,${recaptured.imageBase64}`;
            readings = await paddleOcrReadBoxes(dataUrl, roiBoxes);
          }
        }
        totals.scanned += 1;
        if (!readings || readings.length < 12) {
          totals.failed += 1;
          rowResult.failed += 1;
          onLog(`${logicalRow}번째 줄 ${col}번째 칸: 상세 정보를 읽지 못해 건너뜁니다.`);
          continue;
        }
        const texts = readings.map((reading) => String(reading.text ?? '').trim());
        const split: SplitReadings = {
          source: 'screen',
          setName: texts[0],
          slot: '',
          level: texts[1],
          mainName: texts[2],
          mainValue: texts[3],
          mainValueMode: 'auto',
          subs: [0, 1, 2, 3].map((index) => ({
            name: texts[4 + index * 2],
            value: texts[5 + index * 2],
          })),
          fallbackDisk: null,
          substatsOnly: false,
        };
        const rec = recognizeSplit(split);
        const disk = diskFromRecognition(rec);
        if (!disk || disk.level !== 15) {
          if (disk && disk.level !== 15) {
            totals.skipped += 1;
            rowResult.skipped += 1;
          } else {
            totals.failed += 1;
            rowResult.failed += 1;
          }
          continue;
        }

        // Scanner의 QualityReadings처럼 레벨은 두 번 독립적으로 확인한다.
        // OCR 보정으로 15가 된 경우와 실제 +15를 구분해 잘못 등록하지 않는다.
        const strictFirst = parseDetailLevel(texts[1]);
        if (strictFirst != null && strictFirst !== 15) {
          totals.skipped += 1;
          rowResult.skipped += 1;
          continue;
        }
        let fifteenVotes = strictFirst === 15 ? 1 : 0;
        let sawLowerLevel = false;
        for (let attempt = 0; attempt < 2 && fifteenVotes < 2 && !sawLowerLevel; attempt += 1) {
          checkStop();
          const nextLevel = await readPanelLevel();
          if (nextLevel == null) continue;
          if (nextLevel === 15) fifteenVotes += 1;
          else sawLowerLevel = true;
        }
        if (sawLowerLevel) {
          totals.skipped += 1;
          rowResult.skipped += 1;
          continue;
        }
        if (fifteenVotes < 2) {
          totals.failed += 1;
          rowResult.failed += 1;
          onLog(`${logicalRow}번째 줄 ${col}번째 칸: 레벨을 두 번 확인하지 못해 건너뜁니다.`);
          continue;
        }

        rowResult.recognized += 1;
        const totalRolls = disk.substats.reduce((sum, stat) => sum + stat.rolls, 0);
        if (disk.substats.length !== 4) {
          totals.skipped += 1;
          rowResult.skipped += 1;
          continue;
        }
        const initialLines = inferInitialLines(disk.level, disk.substats.length, totalRolls);
        if (initialLines == null) {
          totals.skipped += 1;
          rowResult.skipped += 1;
          continue;
        }
        const checkedDisk: DiskState = { ...disk, initialLines };
        const issue = myDiskIssue(checkedDisk);
        if (issue) {
          totals.skipped += 1;
          rowResult.skipped += 1;
          continue;
        }
        const result = saveMyDisk(working, checkedDisk, {
          name: setDisplayName(checkedDisk, rec),
          values: valuesForDisk(checkedDisk),
          source: 'screen',
        });
        if (!result.ok) {
          totals.skipped += 1;
          rowResult.skipped += 1;
          continue;
        }
        if (result.duplicate) {
          totals.duplicates += 1;
          rowResult.duplicates += 1;
          continue;
        }
        totals.saved += 1;
        rowResult.saved += 1;
        onDisksChange([...working]);
        onLog(`등록: ${setDisplayName(checkedDisk, rec) ?? '세트'} [${checkedDisk.slot}] · 부옵션 ${checkedDisk.substats.length}줄`);
        progress({ message: `${logicalRow}/${totalRows}번째 줄 · ${col}/${maxColumns} 등록 완료 (${setDisplayName(checkedDisk, rec) ?? ''} [${checkedDisk.slot}])` });
      }
      onLog(
        `${logicalRow}번째 줄(화면 ${visualRow}행) 완료: 읽음 ${rowResult.recognized + rowResult.skipped} · 등록 ${rowResult.saved} · 중복 ${rowResult.duplicates} · 건너뜀 ${rowResult.skipped} · 실패 ${rowResult.failed}`,
      );
      return rowResult;
    };

    // Scanner의 overlap-signature-page 순회: 처음엔 1~3행, 중간엔 가운데 행, 목록 끝에서만 마지막 행을 누른다.
    const scannedRows = new Set<number>();
    let visibleTop = 1;
    const guardIterations = Math.max(totalRows * 4, 16);
    for (let iteration = 1; scannedRows.size < totalRows && iteration <= guardIterations; iteration += 1) {
      checkStop();
      const candidates = buildViewportCandidates(
        visibleTop,
        maxVisibleTop,
        totalRows,
        visibleRows,
        scannedRows,
        columns,
        lastRowColumns,
      );
      for (const candidate of candidates) {
        checkStop();
        await scanRow(candidate.visualRow, candidate.logicalRow, candidate.maxColumns);
        scannedRows.add(candidate.logicalRow);
      }
      if (scannedRows.size >= totalRows) break;
      if (visibleTop >= maxVisibleTop) {
        throw new Error(
          `보유 개수(${prepared.count}개, ${totalRows}줄)와 실제 목록 끝이 맞지 않아 중지했습니다(${scannedRows.size}/${totalRows}줄 완료). 창고 화면을 확인한 뒤 다시 시도하세요.`,
        );
      }
      progress({
        phase: '스크롤',
        message: `${visibleTop + 1}/${maxVisibleTop} 화면으로 한 줄 내리는 중... (${scannedRows.size}/${totalRows}줄 완료)`,
      });
      await scrollOneRowVerified({
        desktop,
        session,
        gridRect,
        rowRects,
        wheelPoint,
        checkStop,
      });
      visibleTop += 1;
      checkStop();
    }
    if (scannedRows.size < totalRows) {
      throw new Error(
        `목록 끝까지 확인하지 못해 중지했습니다(${scannedRows.size}/${totalRows}줄 완료). 창고 화면을 확인한 뒤 다시 시도하세요.`,
      );
    }

    progress({
      phase: '완료',
      running: false,
      message: `완료: ${totals.saved}개 등록 · ${totals.duplicates}개 중복 · ${totals.skipped}개 건너뜀 · ${totals.failed}개 읽기 실패`,
    });
    return { stopped: false, ...totals };
  } catch (error) {
    if (error instanceof MacroStopped) {
      onLog(error.message);
      progress({ phase: '중지', running: false, message: error.message });
      return { stopped: true, ...totals };
    }
    progress({ phase: '오류', running: false, message: (error as Error).message });
    throw error;
  }
}
