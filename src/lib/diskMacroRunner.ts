/**
 * 디스크매크로 실행기.
 *
 * ZZZ-Scanner.Next의 검증된 화면 좌표·클릭·휠·캡처·사전 점검·안전 행 순회를
 * Electron 메인 프로세스와 Diski의 오프라인 OCR로 실행한다.
 * 클릭·스크롤을 보내기 전에 드라이브 디스크 창고인지 확인하고,
 * 스캔 중에도 매 입력 전에 같은 화면인지 확인한다.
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
  WarehouseSession,
  type MacroPixelResult,
  type MacroSignatureResult,
} from './diskMacroPreflight';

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
  macroClick?: (x: number, y: number) => Promise<MacroResult>;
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

const waitPanelMs = Math.max(
  180,
  SCAN_PROFILE.clickDelayMs + SCAN_PROFILE.panelSettleDelayMs + 140,
);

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

export async function runDiskMacro(options: RunDiskMacroOptions): Promise<MacroSummary> {
  const { desktop, existingDisks, onDisksChange, onProgress, onLog, shouldStop } = options;
  if (
    !desktop.macroFind ||
    !desktop.macroFocus ||
    !desktop.macroClick ||
    !desktop.macroWheel ||
    !desktop.macroScrollRow ||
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

    // 사전 점검을 통과한 뒤에만 Scanner와 같은 순서로 입력을 보낸다.
    await session.ensureHealthy(true);
    const tabPoint = scalePoint(SCAN_PROFILE.points.driveDiscTab, clientWidth, clientHeight);
    const tabClick = await desktop.macroClick(tabPoint.x, tabPoint.y);
    if (!tabClick?.ok) foregroundStopped(tabClick?.error);
    await sleep(Math.max(300, SCAN_PROFILE.clickDelayMs + 240));
    checkStop();

    progress({ phase: '맨 위로', message: '스크롤바 맨 위를 확인하며 목록을 올리는 중...' });
    const reset = await session.resetToTop();
    const resetLabel =
      reset.phase === 'initial' ? '이미 맨 위' : reset.phase === 'wheel' ? '휠 스크롤로 도달' : '스크롤바 클릭으로 도달';
    onLog(`목록 맨 위 확인: ${resetLabel} · 휠 ${reset.wheelTicks}회 · 클릭 ${reset.topClicks}회`);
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
    const alignRect = scaleRect(SCAN_PROFILE.rectangles.rowAlignProbeRect, clientWidth, clientHeight);

    const scanRow = async (visualRow: number, logicalRow: number, maxColumns: number): Promise<ScanRowResult> => {
      const rowResult: ScanRowResult = { recognized: 0, saved: 0, duplicates: 0, skipped: 0, failed: 0 };
      for (let col = 1; col <= maxColumns; col += 1) {
        checkStop();
        progress({
          phase: '읽기',
          message: `${logicalRow}/${totalRows}번째 줄 · ${col}/${maxColumns} 디스크 읽는 중`,
        });
        // Scanner의 입력 가드: 클릭 직전에 창고 화면이 그대로인지 확인한다.
        await session.ensureHealthy();
        const standardPoint: readonly [number, number] = [
          offset[0] + step[0] * col,
          offset[1] + step[1] * visualRow,
        ];
        const clickPoint = scalePoint(standardPoint, clientWidth, clientHeight);
        const clicked = await desktop.macroClick!(clickPoint.x, clickPoint.y);
        if (!clicked?.ok) foregroundStopped(clicked?.error);
        await sleep(waitPanelMs);
        checkStop();

        const captured = await desktop.macroCapture!(panelRect.x, panelRect.y, panelRect.width, panelRect.height);
        if (!captured?.ok || !captured.image) foregroundStopped(captured?.error);
        const dataUrl = `data:image/png;base64,${captured.image as string}`;
        const readings = await paddleOcrReadBoxes(dataUrl, roiBoxes);
        totals.scanned += 1;
        if (!readings || readings.length < 12) {
          totals.failed += 1;
          rowResult.failed += 1;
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
      await session.ensureHealthy();
      const scrolled = await desktop.macroScrollRow!({
        x: wheelPoint.x,
        y: wheelPoint.y,
        delta: SCAN_PROFILE.scrollTickDelta,
        maxTicks: SCAN_PROFILE.scrollMaxTicksPerRow,
        delayMs: SCAN_PROFILE.scrollTickDelayMs,
        settleMs: SCAN_PROFILE.wheelDelayMs,
        gridX: gridRect.x,
        gridY: gridRect.y,
        gridWidth: gridRect.width,
        gridHeight: gridRect.height,
        alignX: alignRect.x,
        alignY: alignRect.y,
        alignWidth: alignRect.width,
        alignHeight: alignRect.height,
      });
      if (!scrolled?.ok) foregroundStopped(scrolled?.error);
      if (!scrolled.moved) {
        throw new Error(
          `목록이 한 줄 내려가지 않았는데 아직 읽을 줄이 남아 있어 중지했습니다(${scannedRows.size}/${totalRows}줄 완료). 창고 화면을 확인한 뒤 다시 시도하세요.`,
        );
      }
      await sleep(80);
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
