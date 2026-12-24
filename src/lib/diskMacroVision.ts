/**
 * ZZZ-Scanner.Next의 화면 판정 순수 로직을 Diski용으로 옮긴 모듈.
 *
 * - RowVisualSignature / VerifyOneRowDown / RowAdvanceEvaluator: 휠 한 번에 정확히 한 줄만
 *   내려갔는지 행 서명으로 확인한다.
 * - 패널 ROI 서명·선택 테두리 표본: 클릭 뒤 상세 패널이 실제로 바뀌고 안정됐는지 확인한다.
 * - 스크롤바 썸 탐지: 맨 위 색만 아니라 스크롤바 손잡이 위치로 맨 위를 확인한다.
 */
import { type ClientRect } from './diskMacroProfile';

export const MAX_SIGNATURE_DISTANCE = 2_147_483_647;
export const PANEL_CHANGE_TOLERANCE = 8;
export const PANEL_STRONG_CHANGE_TOLERANCE = 16;
export const PANEL_STABLE_TOLERANCE = 4;
export const LIST_STABLE_TOLERANCE = 4;
export const ROW_MATCH_TOLERANCE = 48;
export const ROW_CLEAR_MARGIN = 12;
export const ROW_STRONG_MARGIN = 18;
export const ROW_MOVEMENT_TOLERANCE = 6;
export const SELECTION_CHANGE_TOLERANCE = 8;
export const SCROLLBAR_TOP_TOLERANCE = 2;

export interface VisionPixels {
  width: number;
  height: number;
  pixel(x: number, y: number): readonly [number, number, number];
}

const luma = (r: number, g: number, b: number) => Math.floor((r * 299 + g * 587 + b * 114) / 1000);

function clampInt(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, value));
}

function intersectVisionRect(rect: ClientRect, width: number, height: number): ClientRect | null {
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(width, Math.floor(rect.x + rect.width));
  const y1 = Math.min(height, Math.floor(rect.y + rect.height));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Scanner의 BuildVisualRowSignatureRects와 같은 4개 줄 영역. */
export function buildVisualRowSignatureRects(
  gridRect: ClientRect,
  visibleRows = 4,
): ClientRect[] {
  const count = Math.max(1, visibleRows);
  const rowHeight = gridRect.height / count;
  const rects: ClientRect[] = [];
  for (let index = 0; index < count; index += 1) {
    const top = gridRect.y + Math.round(rowHeight * index);
    const bottom = gridRect.y + Math.round(rowHeight * (index + 1));
    rects.push({
      x: gridRect.x + 8,
      y: top + 6,
      width: Math.max(1, gridRect.width - 16),
      height: Math.max(1, Math.max(top + 7, bottom - 6) - (top + 6)),
    });
  }
  return rects;
}

export interface RowSignature {
  /** 중앙값을 뺀 24×8 밝기 표본. */
  samples: number[];
}

/** Scanner의 RowVisualSignatureExtractor.Create와 같은 24열×8행 밝기 표본. */
export function createRowSignature(source: VisionPixels, rectRaw: ClientRect): RowSignature {
  const rect = intersectVisionRect(rectRaw, source.width, source.height);
  if (!rect) return { samples: [] };
  const columns = 24;
  const rows = 8;
  const luminance = new Array<number>(columns * rows);
  let index = 0;
  for (let row = 0; row < rows; row += 1) {
    const y = rect.y + Math.min(rect.height - 1, Math.floor(((row * 2 + 1) * rect.height) / (rows * 2)));
    for (let column = 0; column < columns; column += 1) {
      const x = rect.x + Math.min(rect.width - 1, Math.floor(((column * 2 + 1) * rect.width) / (columns * 2)));
      const [r, g, b] = source.pixel(x, y);
      luminance[index++] = luma(r, g, b);
    }
  }
  const ordered = [...luminance].sort((a, b) => a - b);
  const median = Math.floor((ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2);
  return { samples: luminance.map((value) => value - median) };
}

export function createRowSignatures(
  source: VisionPixels,
  rects: readonly ClientRect[],
): RowSignature[] {
  return rects.map((rect) => createRowSignature(source, rect));
}

/** Scanner의 RowVisualSignatureExtractor.Distance: 하위 10%를 버린 평균 차이. */
export function rowSignatureDistance(left: RowSignature, right: RowSignature): number {
  if (left.samples.length === 0 || right.samples.length === 0) {
    return left.samples.length === 0 && right.samples.length === 0 ? 0 : MAX_SIGNATURE_DISTANCE;
  }
  if (left.samples.length !== right.samples.length) return MAX_SIGNATURE_DISTANCE;
  const differences = left.samples.map((value, index) => Math.abs(value - right.samples[index]));
  differences.sort((a, b) => a - b);
  const dropped = Math.floor((differences.length * 10) / 100);
  const retained = Math.max(1, differences.length - dropped);
  let sum = 0;
  for (let index = 0; index < retained; index += 1) sum += differences[index];
  return Math.min(MAX_SIGNATURE_DISTANCE, Math.floor(sum / retained));
}

function averagePairDistance(
  before: readonly RowSignature[],
  after: readonly RowSignature[],
  pairs: readonly (readonly [number, number])[],
): number {
  let sum = 0;
  let count = 0;
  for (const [beforeIndex, afterIndex] of pairs) {
    if (beforeIndex >= before.length || afterIndex >= after.length) continue;
    const distance = rowSignatureDistance(before[beforeIndex], after[afterIndex]);
    if (distance >= MAX_SIGNATURE_DISTANCE) return MAX_SIGNATURE_DISTANCE;
    sum += distance;
    count += 1;
  }
  return count === 0 ? MAX_SIGNATURE_DISTANCE : Math.floor(sum / count);
}

export interface RowScrollVerification {
  noMove: number;
  oneRow: number;
  twoRows: number;
}

/** Scanner의 VerifyOneRowDown과 같은 점수. 값이 작을수록 그 이동과 비슷하다. */
export function verifyOneRowDown(
  before: readonly RowSignature[],
  after: readonly RowSignature[],
): RowScrollVerification {
  return {
    noMove: averagePairDistance(before, after, [[0, 0], [1, 1], [2, 2], [3, 3]]),
    oneRow: averagePairDistance(before, after, [[1, 0], [2, 1], [3, 2]]),
    twoRows: averagePairDistance(before, after, [[2, 0], [3, 1]]),
  };
}

/** 전체 격자의 8×4 밝기 표본. PowerShell의 RowSignature와 같은 32개 값. */
export function createGridLumaSignature(source: VisionPixels, rectRaw: ClientRect): number[] {
  const rect = intersectVisionRect(rectRaw, source.width, source.height);
  if (!rect) return [];
  const samples: number[] = [];
  for (let row = 0; row < 4; row += 1) {
    const y = rect.y + Math.min(rect.height - 1, Math.round(((row + 0.5) * rect.height) / 4));
    for (let column = 0; column < 8; column += 1) {
      const x = rect.x + Math.min(rect.width - 1, Math.round(((column + 0.5) * rect.width) / 8));
      const [r, g, b] = source.pixel(x, y);
      samples.push(luma(r, g, b));
    }
  }
  return samples;
}

export function averageLumaDistance(before: readonly number[], after: readonly number[]): number {
  if (before.length === 0 || after.length === 0) {
    return before.length === 0 && after.length === 0 ? 0 : MAX_SIGNATURE_DISTANCE;
  }
  if (before.length !== after.length) return MAX_SIGNATURE_DISTANCE;
  let sum = 0;
  for (let index = 0; index < before.length; index += 1) {
    sum += Math.abs(before[index] - after[index]);
  }
  return Math.min(MAX_SIGNATURE_DISTANCE, Math.floor(sum / before.length));
}

export type RowAdvanceDecision = 'none' | 'one' | 'two' | 'ambiguous';

export interface RowAdvanceEvidence {
  decision: RowAdvanceDecision;
  bestRows: number;
  bestScore: number;
  secondScore: number;
  margin: number;
  strong: boolean;
  noMoveScore: number;
  oneRowScore: number;
  twoRowScore: number;
  movedDistance: number;
  reason: string;
}

/** Scanner의 RowAdvanceEvaluator.Evaluate를 그대로 옮긴 판정. */
export function evaluateRowAdvance(
  noMoveScore: number,
  oneRowScore: number,
  twoRowScore: number,
  movedDistance: number,
): RowAdvanceEvidence {
  const ordered = [
    { rows: 0, score: noMoveScore },
    { rows: 1, score: oneRowScore },
    { rows: 2, score: twoRowScore },
  ].sort((a, b) => a.score - b.score || a.rows - b.rows);
  const best = ordered[0];
  const secondScore = ordered[1].score;
  const margin =
    secondScore === MAX_SIGNATURE_DISTANCE || best.score === MAX_SIGNATURE_DISTANCE
      ? 0
      : Math.max(0, secondScore - best.score);
  const strong = best.score <= ROW_MATCH_TOLERANCE && margin >= ROW_STRONG_MARGIN;
  const build = (decision: RowAdvanceDecision, reason: string): RowAdvanceEvidence => ({
    decision,
    bestRows: best.rows,
    bestScore: best.score,
    secondScore,
    margin,
    strong,
    noMoveScore,
    oneRowScore,
    twoRowScore,
    movedDistance,
    reason,
  });
  if (best.score > ROW_MATCH_TOLERANCE) return build('ambiguous', 'no_structural_match');
  if (margin < ROW_CLEAR_MARGIN) return build('ambiguous', 'insufficient_margin');
  if (best.rows === 0) return build('none', 'no_move_structurally_confirmed');
  if (movedDistance <= ROW_MOVEMENT_TOLERANCE) return build('ambiguous', 'positive_shift_without_grid_movement');
  return build(best.rows === 1 ? 'one' : 'two', best.rows === 1 ? 'one_row_structurally_confirmed' : 'two_rows_structurally_confirmed');
}

/** 패널 캡처 이미지 안에서 변화 감시 영역(panelChangeProbeRect)을 패널 좌표로 바꾼다. */
export function relativePanelProbeRect(panelRect: ClientRect, probeRect: ClientRect): ClientRect {
  const x = Math.max(0, probeRect.x - panelRect.x);
  const y = Math.max(0, probeRect.y - panelRect.y);
  const right = Math.min(panelRect.width, probeRect.x + probeRect.width - panelRect.x);
  const bottom = Math.min(panelRect.height, probeRect.y + probeRect.height - panelRect.y);
  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
  };
}

export interface PanelRoiBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function createPanelSampleSignature(source: VisionPixels, rect: ClientRect): number[] {
  const samples: number[] = [];
  const columns = 8;
  const rows = 4;
  for (let row = 0; row < rows; row += 1) {
    const y = rect.y + Math.min(rect.height - 1, Math.round(((row + 0.5) * rect.height) / rows));
    for (let column = 0; column < columns; column += 1) {
      const x = rect.x + Math.min(rect.width - 1, Math.round(((column + 0.5) * rect.width) / columns));
      const [r, g, b] = source.pixel(x, y);
      samples.push(luma(r, g, b));
    }
  }
  return samples;
}

/**
 * Scanner의 CreateSignatures(panelChangeProbeRect + 12개 ROI)와 같은 변화 감시 서명.
 * 반환값은 ROI마다 8×4 밝기 표본이다.
 */
export function createPanelProbeSignatures(
  source: VisionPixels,
  panelWidth: number,
  panelHeight: number,
  roiBoxes: readonly PanelRoiBox[],
  panelProbeLocal: ClientRect,
): number[][] {
  const probe = intersectVisionRect(panelProbeLocal, panelWidth, panelHeight);
  if (!probe) return [createPanelSampleSignature(source, { x: 0, y: 0, width: panelWidth, height: panelHeight })];
  const signatures: number[][] = [];
  for (const box of roiBoxes) {
    const intersection: ClientRect = {
      x: Math.max(box.x, probe.x),
      y: Math.max(box.y, probe.y),
      width: Math.min(box.x + box.width, probe.x + probe.width) - Math.max(box.x, probe.x),
      height: Math.min(box.y + box.height, probe.y + probe.height) - Math.max(box.y, probe.y),
    };
    const rect = intersectVisionRect(intersection, source.width, source.height);
    if (!rect) continue;
    signatures.push(createPanelSampleSignature(source, rect));
  }
  if (signatures.length === 0) {
    const rect = intersectVisionRect(probe, source.width, source.height);
    if (rect) signatures.push(createPanelSampleSignature(source, rect));
  }
  return signatures;
}

/** Scanner의 ProbeChangeDistance: 가장 크게 바뀐 ROI의 평균 밝기 차이. */
export function panelProbeChangeDistance(previous: readonly number[][], current: readonly number[][]): number {
  if (previous.length === 0 || previous.length !== current.length) return MAX_SIGNATURE_DISTANCE;
  let maximum = 0;
  for (let index = 0; index < previous.length; index += 1) {
    maximum = Math.max(maximum, averageLumaDistance(previous[index], current[index]));
  }
  return maximum;
}

/** Scanner의 AreProbesStable: 모든 ROI 표본이 허용 오차 이내인지 확인한다. */
export function arePanelProbesStable(previous: readonly number[][], current: readonly number[][]): boolean {
  return panelProbeChangeDistance(previous, current) <= PANEL_STABLE_TOLERANCE;
}

/** 선택된 칸 주변의 테두리 표본. Scanner의 SelectionProbeRect와 같은 크기다. */
export function selectionProbeRect(
  clickPoint: { x: number; y: number },
  clientWidth: number,
  clientHeight: number,
): ClientRect {
  const halfWidth = Math.round((72 * clientWidth) / 1920);
  const halfHeight = Math.round((84 * clientHeight) / 1080);
  const left = clampInt(clickPoint.x - halfWidth, 0, Math.max(0, clientWidth - 1));
  const top = clampInt(clickPoint.y - halfHeight, 0, Math.max(0, clientHeight - 1));
  const right = clampInt(clickPoint.x + halfWidth, left + 1, clientWidth);
  const bottom = clampInt(clickPoint.y + halfHeight, top + 1, clientHeight);
  return { x: left, y: top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

/** Scanner의 SelectionVisualProbe.CreateSamples: 테두리 띠의 밝기와 노란기 표본. */
export function createSelectionSamples(source: VisionPixels): number[] {
  const { width, height } = source;
  if (width <= 0 || height <= 0) return [];
  const bandX = Math.min(24, Math.max(1, Math.floor(width / 3)));
  const bandY = Math.min(24, Math.max(1, Math.floor(height / 3)));
  const steps = (length: number) => Math.ceil(length / 2);
  const interior = (length: number, band: number) => Math.max(0, steps(length - band) - steps(band));
  const samples = new Array<number>(2 * (steps(width) * steps(height) - interior(width, bandX) * interior(height, bandY)));
  let index = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (x >= bandX && x < width - bandX && y >= bandY && y < height - bandY) continue;
      const [r, g, b] = source.pixel(x, y);
      samples[index++] = luma(r, g, b);
      samples[index++] = Math.max(0, Math.floor((r + g) / 2) - b);
    }
  }
  return samples;
}

/** Scanner의 SelectionVisualProbe.MeasureLocalizedMovement: 상위 25% 차이의 평균. */
export function selectionLocalizedMovement(before: readonly number[], after: readonly number[]): number {
  if (before.length === 0 || after.length === 0 || before.length !== after.length) {
    return MAX_SIGNATURE_DISTANCE;
  }
  const differences: number[] = [];
  for (let index = 0; index < before.length; index += 1) {
    const delta = Math.abs(before[index] - after[index]);
    if (delta > 255) return MAX_SIGNATURE_DISTANCE;
    differences.push(delta);
  }
  differences.sort((a, b) => a - b);
  const retained = Math.max(1, Math.floor(differences.length / 4));
  let sum = 0;
  for (let index = differences.length - retained; index < differences.length; index += 1) {
    sum += differences[index];
  }
  return Math.floor(sum / retained);
}

/** Scanner의 CellObservation.HasPanelSignal: 검은 화면(캡처 실패)을 거른다. */
export function hasPanelSignal(source: VisionPixels): boolean {
  if (source.width <= 0 || source.height <= 0) return false;
  for (let y = 1; y <= 5; y += 1) {
    for (let x = 1; x <= 5; x += 1) {
      const [r, g, b] = source.pixel(
        Math.min(source.width - 1, Math.floor((source.width * x) / 6)),
        Math.min(source.height - 1, Math.floor((source.height * y) / 6)),
      );
      if (r > 8 || g > 8 || b > 8) return true;
    }
  }
  return false;
}

export interface ScrollbarThumb {
  found: boolean;
  /** 클라이언트 기준 Y 좌표. */
  startY: number;
  endY: number;
  centerX: number;
  centerY: number;
}

function isColorClose(
  actual: readonly [number, number, number],
  expected: readonly [number, number, number],
  tolerance: number,
): boolean {
  return (
    Math.abs(actual[0] - expected[0]) <= tolerance &&
    Math.abs(actual[1] - expected[1]) <= tolerance &&
    Math.abs(actual[2] - expected[2]) <= tolerance
  );
}

/**
 * Scanner의 ReadScrollbarThumb: 스크롤바 기둥 띠 이미지에서 회색 손잡이의 가장 긴 구간을 찾는다.
 * bounds는 띠 이미지의 클라이언트 사각형이다.
 */
export function readScrollbarThumb(
  source: VisionPixels,
  bounds: ClientRect,
  expected: readonly [number, number, number],
  tolerance: number,
): ScrollbarThumb {
  let bestStart = -1;
  let bestEnd = -1;
  let bestCenterX = bounds.x + Math.floor(bounds.width / 2);
  let currentStart = -1;
  const currentXCounts = new Array<number>(bounds.width).fill(0);
  const completeRun = (endY: number) => {
    if (currentStart < 0) return;
    if (bestStart < 0 || endY - currentStart > bestEnd - bestStart) {
      bestStart = currentStart;
      bestEnd = endY;
      let weightedX = 0;
      let matchedPixels = 0;
      for (let x = 0; x < currentXCounts.length; x += 1) {
        weightedX += x * currentXCounts[x];
        matchedPixels += currentXCounts[x];
      }
      bestCenterX =
        bounds.x + (matchedPixels > 0 ? Math.round(weightedX / matchedPixels) : Math.floor(bounds.width / 2));
    }
    currentStart = -1;
    currentXCounts.fill(0);
  };
  const height = Math.min(bounds.height, source.height);
  const width = Math.min(bounds.width, source.width);
  for (let localY = 0; localY < height; localY += 1) {
    let matched = false;
    for (let localX = 0; localX < width; localX += 1) {
      const color = source.pixel(localX, localY);
      if (isColorClose(color, expected, tolerance)) {
        matched = true;
        currentXCounts[localX] += 1;
      }
    }
    if (matched) {
      if (currentStart < 0) currentStart = localY;
    } else {
      completeRun(localY - 1);
    }
  }
  completeRun(height - 1);
  if (bestStart < 0) return { found: false, startY: 0, endY: 0, centerX: 0, centerY: 0 };
  return {
    found: true,
    startY: bounds.y + bestStart,
    endY: bounds.y + bestEnd,
    centerX: bestCenterX,
    centerY: bounds.y + Math.floor((bestStart + bestEnd) / 2),
  };
}

/** Scanner의 ScrollbarTopResetPlanner.IsAtTop. */
export function scrollbarAtTop(thumb: ScrollbarThumb, trackTopY: number): boolean {
  return thumb.found && Math.abs(thumb.startY - trackTopY) <= SCROLLBAR_TOP_TOLERANCE;
}

/** Scanner의 ScrollbarTopResetPlanner.GetTopCenterY: 손잡이를 끌어 올릴 맨 위 중심 Y. */
export function scrollbarTopCenterY(trackTopY: number, trackBottomY: number, thumb: ScrollbarThumb): number {
  const trackStart = Math.min(trackTopY, trackBottomY);
  const trackEnd = Math.max(trackTopY, trackBottomY);
  const trackHeight = Math.max(1, trackEnd - trackStart + 1);
  const thumbHeight = clampInt(Math.abs(thumb.endY - thumb.startY) + 1, 1, trackHeight);
  return trackStart + Math.floor((thumbHeight - 1) / 2);
}

/** Scanner의 ObservedInventory.IsEmptyTile: 검은 바탕 위 흐린 X 표시만 빈 칸으로 인정한다. */
export function isEmptyTile(source: VisionPixels, center: { x: number; y: number }, scale: number): boolean {
  const maxChannel = (x: number, y: number) => {
    const [r, g, b] = source.pixel(x, y);
    return Math.max(r, g, b);
  };
  const step = Math.max(1, Math.round(3 * scale));
  const radius = Math.max(4, Math.round(32 * scale));
  if (
    center.x - radius - 2 * step < 0 ||
    center.x + radius + 2 * step >= source.width ||
    center.y - radius - 2 * step < 0 ||
    center.y + radius + 2 * step >= source.height
  ) {
    return false;
  }
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dy = -2; dy <= 2; dy += 1) {
      const x = center.x + dx * step;
      const y = center.y + dy * step;
      let matches = 0;
      let minBackground = 255;
      let maxBackground = 0;
      for (const signX of [-1, 1]) {
        for (const signY of [-1, 1]) {
          for (let i = 2; i <= 4; i += 1) {
            const distance = Math.floor((radius * i) / 4);
            const stroke = maxChannel(x + signX * distance, y + signY * distance);
            const background = Math.max(
              maxChannel(x + signX * distance, y),
              maxChannel(x, y + signY * distance),
            );
            minBackground = Math.min(minBackground, background);
            maxBackground = Math.max(maxBackground, background);
            const difference = stroke - background;
            if (difference >= 12 && difference <= 90) matches += 1;
          }
        }
      }
      if (matches >= 10 && maxBackground - minBackground <= 15) return true;
    }
  }
  return false;
}

/** Scanner의 CellObservation.HasCardFeatures: 카드 무늬가 있는 칸인지 확인한다. */
export function hasCardFeatures(source: VisionPixels, center: { x: number; y: number }, radius: number): boolean {
  const left = center.x - radius;
  const top = center.y - radius;
  const size = radius * 2 + 1;
  if (left < 0 || top < 0 || left + size > source.width || top + size > source.height) return false;
  const brightness = (x: number, y: number) => {
    const [r, g, b] = source.pixel(x, y);
    return Math.max(r, g, b) / 255;
  };
  const step = Math.max(1, Math.floor(size / 24));
  let edges = 0;
  let samples = 0;
  for (let y = step; y < size; y += step) {
    for (let x = step; x < size; x += step) {
      const value = brightness(left + x, top + y);
      if (
        Math.abs(value - brightness(left + x - step, top + y)) > 0.08 ||
        Math.abs(value - brightness(left + x, top + y - step)) > 0.08
      ) {
        edges += 1;
      }
      samples += 1;
    }
  }
  return samples === 0 || edges * 100 >= samples * 2;
}
