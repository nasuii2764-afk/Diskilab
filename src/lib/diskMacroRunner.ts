/**
 * 디스크매크로 실행기.
 *
 * ZZZ-Scanner.Next의 검증된 화면 좌표·클릭·휠·캡처 방식을 Electron 메인 프로세스에
 * 맡기고, 캡처한 상세 패널을 Diski의 한국어 PaddleOCR + 인식 파이프라인으로 읽는다.
 */
import { DISC_SET_EFFECTS } from './data/discSetEffects';
import { substatMeta } from './defs';
import { normalizeDisk } from './build';
import { inferInitialLines } from './hits';
import { myDiskIssue, saveMyDisk } from './myDisks';
import { paddleOcrRead, paddleOcrReadBoxes } from './paddleOcr';
import { recognizeSplit, type SplitReadings } from './ocrSplit';
import type { MyDisk } from './account';
import type { DiskState, SubstatId } from './types';
import type { RecognizedDisk } from './recognition';
import {
  SCAN_PROFILE,
  panelRoiBoxes,
  scalePoint,
  scaleRect,
  type ClientRect,
} from './diskMacroProfile';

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

function parseInventoryText(text: string): number | null {
  const normalized = text
    .normalize('NFKC')
    .replace(/[Oo]/g, '0')
    .replace(/[lI|]/g, '1')
    .replace(/,/g, '')
    .replace(/\s+/g, ' ');
  const match = normalized.match(/(\d{1,4})\s*[/]\s*(\d{2,4})/);
  if (!match) return null;
  const current = Number(match[1]);
  const capacity = Number(match[2]);
  if (!Number.isFinite(current) || !Number.isFinite(capacity)) return null;
  if (current < 0 || current > 9999 || capacity < 100 || capacity > 9999 || current > capacity * 2) return null;
  return current;
}

async function readInventoryCount(desktop: MacroDesktop, header: ClientRect): Promise<number | null> {
  const captured = await desktop.macroCapture?.(header.x, header.y, header.width, header.height);
  if (!captured?.ok || !captured.image) {
    if (captured?.error) foregroundStopped(captured.error);
    return null;
  }
  const dataUrl = `data:image/png;base64,${captured.image}`;
  const reading = await paddleOcrRead(dataUrl);
  let count = reading?.text ? parseInventoryText(reading.text) : null;
  if (count == null) {
    const boxes = await paddleOcrReadBoxes(dataUrl, [
      { x: 0, y: 0, width: captured.width ?? header.width, height: captured.height ?? header.height },
    ]);
    if (boxes?.[0]?.text) count = parseInventoryText(boxes[0].text);
  }
  return count;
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
    !desktop.macroCapture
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

  let stopped = false;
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

    const tabPoint = scalePoint(SCAN_PROFILE.points.driveDiscTab, clientWidth, clientHeight);
    const tabClick = await desktop.macroClick(tabPoint.x, tabPoint.y);
    if (!tabClick?.ok) foregroundStopped(tabClick?.error);
    await sleep(Math.max(300, SCAN_PROFILE.clickDelayMs + 240));
    checkStop();

    const wheelPoint = scalePoint(SCAN_PROFILE.points.listWheelArea, clientWidth, clientHeight);
    progress({ phase: '맨 위로', message: '드라이브 디스크 목록을 맨 위로 올리는 중...' });
    const reset = await desktop.macroWheel(
      wheelPoint.x,
      wheelPoint.y,
      120,
      SCAN_PROFILE.resetToTopWheelTicks,
      SCAN_PROFILE.resetToTopWheelDelayMs,
    );
    if (!reset?.ok) foregroundStopped(reset?.error);
    await sleep(SCAN_PROFILE.wheelDelayMs);
    checkStop();

    const headerRect = scaleRect(SCAN_PROFILE.rectangles.inventoryCount, clientWidth, clientHeight);
    const panelRect = scaleRect(SCAN_PROFILE.rectangles.detailPanel, clientWidth, clientHeight);
    const gridRect = scaleRect(SCAN_PROFILE.rectangles.listGridRect, clientWidth, clientHeight);
    const roiBoxes = panelRoiBoxes(clientWidth, clientHeight).map((entry) => entry.box);

    progress({ phase: '개수 확인', message: '보유 디스크 개수를 읽는 중...' });
    const count = await readInventoryCount(desktop, headerRect);
    totals.total = count;
    if (count != null) {
      onLog(`보유 디스크 ${count}개를 읽었습니다.`);
    } else {
      onLog('개수를 읽지 못했습니다. 목록 끝까지 확인하며 읽습니다.');
    }
    checkStop();

    if (count === 0) {
      progress({
        phase: '완료',
        running: false,
        message: '보유한 드라이브 디스크가 없습니다.',
      });
      return { stopped: false, ...totals };
    }

    const columns = SCAN_PROFILE.visibleColumns;
    const totalRows = count != null ? Math.max(1, Math.ceil(count / columns)) : null;
    const lastRowColumns = count != null ? count % columns || columns : columns;
    const offset = SCAN_PROFILE.points.driveDiscOffset;
    const step = SCAN_PROFILE.points.driveDiscStep;

    const scanRow = async (visualRow: number, logicalRow: number, maxColumns: number): Promise<ScanRowResult> => {
      const rowResult: ScanRowResult = { recognized: 0, saved: 0, duplicates: 0, skipped: 0, failed: 0 };
      for (let col = 1; col <= maxColumns; col += 1) {
        checkStop();
        progress({
          phase: '읽기',
          message: `${logicalRow}번째 줄 · ${col}/${maxColumns} 디스크 읽는 중`,
        });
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
        progress({ message: `${logicalRow}번째 줄 · ${col}/${maxColumns} 등록 완료 (${setDisplayName(checkedDisk, rec) ?? ''} [${checkedDisk.slot}])` });
      }
      onLog(
        `${logicalRow}번째 줄 완료: 읽음 ${rowResult.recognized + rowResult.skipped} · 등록 ${rowResult.saved} · 중복 ${rowResult.duplicates} · 건너뜀 ${rowResult.skipped} · 실패 ${rowResult.failed}`,
      );
      return rowResult;
    };

    const initialRows = totalRows != null ? Math.min(SCAN_PROFILE.visibleRows, totalRows) : SCAN_PROFILE.visibleRows;
    for (let visualRow = 1; visualRow <= initialRows; visualRow += 1) {
      checkStop();
      const isLast = totalRows != null && visualRow === totalRows;
      const result = await scanRow(visualRow, visualRow, isLast ? lastRowColumns : columns);
      if (totalRows == null && result.recognized + result.skipped === 0 && result.failed >= columns) {
        break;
      }
    }

    if (totalRows != null) {
      for (let logicalRow = SCAN_PROFILE.visibleRows + 1; logicalRow <= totalRows; logicalRow += 1) {
        checkStop();
        progress({
          phase: '스크롤',
          message: `${logicalRow}/${totalRows}번째 줄로 한 줄 내리는 중...`,
        });
        const scrolled = await desktop.macroScrollRow({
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
        });
        if (!scrolled?.ok) foregroundStopped(scrolled?.error);
        if (!scrolled.moved) {
          onLog('목록 끝에 도달해 스크롤을 멈췄습니다.');
          break;
        }
        await sleep(Math.max(120, SCAN_PROFILE.listStableTimeoutMs - SCAN_PROFILE.wheelDelayMs));
        checkStop();
        const isLast = logicalRow === totalRows;
        await scanRow(SCAN_PROFILE.visibleRows, logicalRow, isLast ? lastRowColumns : columns);
      }
    } else {
      let logicalRow = initialRows;
      let emptyRows = 0;
      while (true) {
        checkStop();
        logicalRow += 1;
        progress({ phase: '스크롤', message: `${logicalRow}번째 줄로 한 줄 내리는 중...` });
        const scrolled = await desktop.macroScrollRow({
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
        });
        if (!scrolled?.ok) foregroundStopped(scrolled?.error);
        if (!scrolled.moved) {
          onLog('목록 끝에 도달해 스크롤을 멈췄습니다.');
          break;
        }
        await sleep(Math.max(120, SCAN_PROFILE.listStableTimeoutMs - SCAN_PROFILE.wheelDelayMs));
        checkStop();
        const result = await scanRow(SCAN_PROFILE.visibleRows, logicalRow, columns);
        if (result.recognized + result.skipped + result.duplicates + result.saved === 0) {
          emptyRows += 1;
          if (emptyRows >= 2) {
            onLog('빈 줄이 이어져 목록 끝으로 판단했습니다.');
            break;
          }
        } else {
          emptyRows = 0;
        }
      }
    }

    progress({
      phase: '완료',
      running: false,
      message: `완료: ${totals.saved}개 등록 · ${totals.duplicates}개 중복 · ${totals.skipped}개 건너뜀 · ${totals.failed}개 읽기 실패`,
    });
    return { stopped: false, ...totals };
  } catch (error) {
    if (error instanceof MacroStopped) {
      stopped = true;
      onLog(error.message);
      progress({ phase: '중지', running: false, message: error.message });
      return { stopped: true, ...totals };
    }
    progress({ phase: '오류', running: false, message: (error as Error).message });
    throw error;
  }
}
