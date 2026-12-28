/**
 * 디스크매크로 창고 사전 점검과 입력 전 안전 검사.
 *
 * ZZZ-Scanner.Next의 WarehousePreflightEvaluator / WarehouseRecovery /
 * WarehouseContextGuard / ScrollTopResetCoordinator / 안전 행 순회 로직을
 * Diski의 오프라인 한국어 PaddleOCR에 맞춰 옮겼다.
 * 클릭·휠을 보내기 전에 "이 화면이 정말 드라이브 디스크 창고인가"를 확인하고,
 * 스캔 중에도 매 입력 전에 같은 화면인지 확인한다.
 */
import { SLOT_MAIN_STATS } from './defs';
import { paddleOcrRead, paddleOcrReadBoxes } from './paddleOcr';
import { readNamePart, readSetNamePart, readSlotPart } from './ocrSplit';
import {
  SCAN_PROFILE,
  panelRoiBoxes,
  scalePoint,
  scaleRect,
  type ClientRect,
} from './diskMacroProfile';
import type { MacroDesktop, MacroResult } from './diskMacroRunner';
import type { MainStatId } from './types';
import {
  readScrollbarThumb,
  scrollbarAtTop,
  scrollbarTopCenterY,
  type ScrollbarThumb,
} from './diskMacroVision';

export interface MacroPixelResult extends MacroResult {
  r?: number;
  g?: number;
  b?: number;
}

export interface MacroSignatureResult extends MacroResult {
  samples?: number[];
}

export interface PixelSource {
  width: number;
  height: number;
  pixel(x: number, y: number): readonly [number, number, number];
}

export interface CaptureHealthResult {
  passed: boolean;
  score: number;
  meanLuminance: number;
  luminanceStandardDeviation: number;
  darkPixelPercent: number;
  brightPixelPercent: number;
  edgeDensityPermille: number;
}

export interface HeaderProbeResult {
  headerDetected: boolean;
  headerScore: number;
  titleEditDistance: number;
  confidence: number;
  inventoryCount: number | null;
  inventoryCapacity: number | null;
  inventoryCountDetected: boolean;
  usedNormalizedImage: boolean;
  normalizedText: string;
  separateCount: boolean;
  exactTitle: boolean;
  wrongCategory: boolean;
}

export interface StructureProbeResult {
  gridStructureScore: number;
  layoutScore: number;
  recognizedGridCells: number;
  gridEdgeDensityPermille: number;
  layoutEdgeDensityPermille: number;
  verticalLineScore: number;
  horizontalLineScore: number;
}

export interface PreflightLayout {
  clientWidth: number;
  clientHeight: number;
  headerRect: ClientRect;
  gridRect: ClientRect;
  panelRect: ClientRect;
  probeRect: ClientRect;
  localHeader: ClientRect;
  localGrid: ClientRect;
  localPanel: ClientRect;
  offsetLocal: { x: number; y: number };
  step: { width: number; height: number };
  roiBoxes: { x: number; y: number; width: number; height: number }[];
  monitorRect: ClientRect;
}

const POLICY = SCAN_PROFILE.preflight;

/** Scanner의 WarehouseTitles와 같은 제목 목록. */
export const WAREHOUSE_TITLES = [
  '디스크창고',
  '디스크보관함',
  '드라이브디스크',
  '드라이브디스크창고',
  '드라이브디스크보관함',
] as const;

const WRONG_CATEGORY_TEXTS = [
  '音擎',
  '邦布',
  '材料仓库',
  'W-엔진',
  'W엔진',
  '뱅부',
  '재료창고',
  '재료보관함',
  '아이템창고',
  '아이템보관함',
] as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const luminance = (r: number, g: number, b: number) => Math.trunc((r * 299 + g * 587 + b * 114) / 1000);

const emptyHeaderResult = (): HeaderProbeResult => ({
  headerDetected: false,
  headerScore: 0,
  titleEditDistance: 4,
  confidence: 0,
  inventoryCount: null,
  inventoryCapacity: null,
  inventoryCountDetected: false,
  usedNormalizedImage: false,
  normalizedText: '',
  separateCount: false,
  exactTitle: false,
  wrongCategory: false,
});

export const zeroStructureResult = (): StructureProbeResult => ({
  gridStructureScore: 0,
  layoutScore: 0,
  recognizedGridCells: 0,
  gridEdgeDensityPermille: 0,
  layoutEdgeDensityPermille: 0,
  verticalLineScore: 0,
  horizontalLineScore: 0,
});

export function normalizeHeaderText(text: string | null | undefined): string {
  if (!text || !text.trim()) return '';
  let out = '';
  for (const character of text.normalize('NFKC')) {
    if (/\s/.test(character)) continue;
    if (character === '【' || character === '〔' || character === '（' || character === '(') out += '[';
    else if (character === '】' || character === '〕' || character === '）' || character === ')') out += ']';
    else if (character === '／' || character === '｜' || character === '|' || character === '\\') out += '/';
    else out += character;
  }
  return out;
}

function levenshteinDistance(left: string, right: string): number {
  const previous = new Array<number>(right.length + 1);
  const current = new Array<number>(right.length + 1);
  for (let column = 0; column <= right.length; column += 1) previous[column] = column;
  for (let row = 1; row <= left.length; row += 1) {
    current[0] = row;
    for (let column = 1; column <= right.length; column += 1) {
      const substitution = previous[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1);
      current[column] = Math.min(previous[column] + 1, current[column - 1] + 1, substitution);
    }
    for (let column = 0; column <= right.length; column += 1) previous[column] = current[column];
  }
  return previous[right.length];
}

function bestTitleEditDistance(text: string, expected: string): number {
  if (!text) return expected.length;
  let best = expected.length;
  const minimumLength = Math.max(1, expected.length - 1);
  const maximumLength = Math.min(text.length, expected.length + 1);
  for (let length = minimumLength; length <= maximumLength; length += 1) {
    for (let start = 0; start + length <= text.length; start += 1) {
      best = Math.min(best, levenshteinDistance(text.slice(start, start + length), expected));
    }
  }
  return best;
}

function bestTitleMatch(text: string, maximumEditDistance: number) {
  let bestDistance = Number.MAX_SAFE_INTEGER;
  let exact = false;
  let matched = false;
  for (const title of WAREHOUSE_TITLES) {
    if (text.includes(title)) {
      exact = true;
      matched = true;
      bestDistance = 0;
      break;
    }
    const distance = bestTitleEditDistance(text, title);
    if (distance < bestDistance) bestDistance = distance;
    const allowed = clamp(maximumEditDistance, 0, title.length - 1);
    if (distance <= allowed) matched = true;
  }
  if (bestDistance === Number.MAX_SAFE_INTEGER) bestDistance = 0;
  return { distance: bestDistance, exact, matched };
}

export function wrongCategoryText(normalized: string): boolean {
  return WRONG_CATEGORY_TEXTS.some((text) => normalized.includes(text));
}

function parseCountFrom(normalized: string): { count: number; capacity: number } | null {
  const matches = [...normalized.matchAll(/(?<!\d)(\d{1,4})\s*\/\s*(\d{2,4})(?!\d)/g)];
  if (matches.length !== 1) return null;
  const current = Number(matches[0][1]);
  const capacity = Number(matches[0][2]);
  if (!Number.isFinite(current) || !Number.isFinite(capacity)) return null;
  // 잘린 /300 이나 /30 은 네 자리 창고 용량으로 인정하지 않는다.
  if (capacity < Math.max(1000, POLICY.minimumInventoryCapacity)) return null;
  if (capacity > POLICY.maximumInventoryCapacity) return null;
  const allowedOverflow = Math.min(Math.max(0, POLICY.maximumInventoryOverflow), Math.floor(capacity / 2));
  const maxAllowedCurrent = Math.min(POLICY.maximumInventoryCapacity, capacity + allowedOverflow);
  if (current < 0 || current > maxAllowedCurrent) return null;
  return { count: current, capacity };
}

function extractInventoryCount(normalized: string): { count: number; capacity: number } | null {
  const direct = parseCountFrom(normalized);
  if (direct) return direct;
  // OCR이 숫자 0/1을 글자로 읽은 경우만 보정한다.
  const corrected = normalized.replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
  return corrected === normalized ? null : parseCountFrom(corrected);
}

export function evaluateHeaderText(
  text: string | null | undefined,
  confidence: number,
  usedNormalizedImage = false,
): HeaderProbeResult {
  const normalized = normalizeHeaderText(text);
  const wrong = wrongCategoryText(normalized);
  const titleMatch = bestTitleMatch(normalized, POLICY.maximumTitleEditDistance);
  const headerDetected = titleMatch.exact
    ? confidence >= POLICY.exactTitleMinimumConfidence
    : titleMatch.matched && confidence >= POLICY.fuzzyTitleMinimumConfidence;
  const confidenceScore = clamp(Math.round(confidence * 100), 0, 100);
  const headerScore = headerDetected
    ? clamp(confidenceScore - titleMatch.distance * 15, 0, 100)
    : clamp(confidenceScore - 40 - titleMatch.distance * 10, 0, 69);
  const count = extractInventoryCount(normalized);
  return {
    headerDetected,
    headerScore,
    titleEditDistance: titleMatch.distance,
    confidence,
    inventoryCount: count?.count ?? null,
    inventoryCapacity: count?.capacity ?? null,
    inventoryCountDetected: count != null,
    usedNormalizedImage,
    normalizedText: normalized,
    separateCount: false,
    exactTitle: titleMatch.exact,
    wrongCategory: wrong,
  };
}

export function chooseHeaderResult(original: HeaderProbeResult, normalized: HeaderProbeResult): HeaderProbeResult {
  if (normalized.headerDetected && !original.headerDetected) return normalized;
  if (normalized.headerDetected === original.headerDetected && normalized.inventoryCountDetected && !original.inventoryCountDetected) {
    return normalized;
  }
  return normalized.headerScore > original.headerScore ? normalized : original;
}

/** Scanner의 WarehouseRecovery.MergeReadings와 같은 규칙으로 제목/개수 읽기를 합친다. */
export function mergeHeaderReadings(best: HeaderProbeResult, candidate: HeaderProbeResult): HeaderProbeResult {
  if (best.wrongCategory) return best;
  if (candidate.wrongCategory) return candidate;
  if (candidate.headerDetected && candidate.inventoryCountDetected) return candidate;
  if (best.headerDetected && best.inventoryCountDetected) return best;
  const title = chooseHeaderResult(best, candidate);
  const number =
    candidate.inventoryCountDetected && (!best.inventoryCountDetected || candidate.confidence > best.confidence) ? candidate : best;
  if (!number.inventoryCountDetected || number.confidence < 0.85) return title;
  if (!title.headerDetected) return number;
  return {
    ...title,
    inventoryCount: number.inventoryCount,
    inventoryCapacity: number.inventoryCapacity,
    inventoryCountDetected: true,
    confidence: Math.min(number.confidence, title.confidence),
    separateCount: true,
  };
}

export function imageDataPixelSource(data: ImageData): PixelSource {
  return {
    width: data.width,
    height: data.height,
    pixel(x, y) {
      const index = (y * data.width + x) * 4;
      return [data.data[index], data.data[index + 1], data.data[index + 2]] as const;
    },
  };
}

/** 전체 화면이 검게/하얗게 덮였거나 단색인지 검사한다. */
export function evaluateCaptureHealthPixels(source: PixelSource): CaptureHealthResult {
  const { width, height } = source;
  if (width <= 0 || height <= 0) {
    return {
      passed: false,
      score: 0,
      meanLuminance: 0,
      luminanceStandardDeviation: 0,
      darkPixelPercent: 100,
      brightPixelPercent: 0,
      edgeDensityPermille: 0,
    };
  }
  const stepX = Math.max(1, Math.floor(width / 192));
  const stepY = Math.max(1, Math.floor(height / 108));
  const columns = Math.floor((width - 1) / stepX) + 1;
  const values: number[] = [];
  let dark = 0;
  let bright = 0;
  let edges = 0;
  let edgePairs = 0;
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const [r, g, b] = source.pixel(x, y);
      const current = luminance(r, g, b);
      if (current <= 4) dark += 1;
      else if (current >= 251) bright += 1;
      if (x > 0) {
        edgePairs += 1;
        if (Math.abs(current - values[values.length - 1]) >= 18) edges += 1;
      }
      if (y > 0) {
        edgePairs += 1;
        if (Math.abs(current - values[values.length - columns]) >= 18) edges += 1;
      }
      values.push(current);
    }
  }
  const total = values.length;
  let sum = 0;
  for (const value of values) sum += value;
  const mean = total === 0 ? 0 : sum / total;
  let varianceSum = 0;
  for (const value of values) varianceSum += (value - mean) * (value - mean);
  const standardDeviation = total === 0 ? 0 : Math.sqrt(varianceSum / total);
  const percent = (count: number) => (total <= 0 ? 0 : clamp(Math.round((count * 100) / total), 0, 100));
  const permille = (count: number, pairs: number) => (pairs <= 0 ? 0 : clamp(Math.round((count * 1000) / pairs), 0, 1000));
  const darkPercent = percent(dark);
  const brightPercent = percent(bright);
  const edgeDensity = permille(edges, edgePairs);
  const flat = standardDeviation < 2 && edgeDensity < 1;
  const passed = darkPercent < 98 && brightPercent < 98 && !flat;
  const dynamicScore = clamp(Math.round((standardDeviation / 24) * 60), 0, 60);
  const edgeScore = clamp(edgeDensity, 0, 40);
  const score = passed ? clamp(dynamicScore + edgeScore, 1, 100) : 0;
  return {
    passed,
    score,
    meanLuminance: Math.round(mean),
    luminanceStandardDeviation: Math.round(standardDeviation),
    darkPixelPercent: darkPercent,
    brightPixelPercent: brightPercent,
    edgeDensityPermille: edgeDensity,
  };
}

function clampRect(rect: ClientRect, width: number, height: number): ClientRect | null {
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(width, Math.floor(rect.x + rect.width));
  const y1 = Math.min(height, Math.floor(rect.y + rect.height));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function intersectClientRects(a: ClientRect, b: ClientRect): ClientRect | null {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.width, b.x + b.width);
  const y1 = Math.min(a.y + a.height, b.y + b.height);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function unionClientRects(a: ClientRect, b: ClientRect): ClientRect {
  const x0 = Math.min(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const x1 = Math.max(a.x + a.width, b.x + b.width);
  const y1 = Math.max(a.y + a.height, b.y + b.height);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

function relativeIntersection(child: ClientRect, parent: ClientRect): ClientRect | null {
  const intersection = intersectClientRects(child, parent);
  if (!intersection) return null;
  return { x: intersection.x - parent.x, y: intersection.y - parent.y, width: intersection.width, height: intersection.height };
}

function measureRegionPixels(source: PixelSource, rectRaw: ClientRect) {
  const rect = clampRect(rectRaw, source.width, source.height);
  if (!rect) return { standardDeviation: 0, edgeDensityPermille: 0 };
  const stepX = Math.max(1, Math.floor(rect.width / 48));
  const stepY = Math.max(1, Math.floor(rect.height / 32));
  const values: number[] = [];
  let edges = 0;
  let pairs = 0;
  const lumAt = (x: number, y: number) => {
    const [r, g, b] = source.pixel(x, y);
    return luminance(r, g, b);
  };
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  for (let y = rect.y; y < bottom; y += stepY) {
    for (let x = rect.x; x < right; x += stepX) {
      const current = lumAt(x, y);
      values.push(current);
      if (x + stepX < right) {
        pairs += 1;
        if (Math.abs(current - lumAt(x + stepX, y)) >= 18) edges += 1;
      }
      if (y + stepY < bottom) {
        pairs += 1;
        if (Math.abs(current - lumAt(x, y + stepY)) >= 18) edges += 1;
      }
    }
  }
  const total = values.length;
  let sum = 0;
  for (const value of values) sum += value;
  const mean = total === 0 ? 0 : sum / total;
  let varianceSum = 0;
  for (const value of values) varianceSum += (value - mean) * (value - mean);
  const standardDeviation = total === 0 ? 0 : Math.sqrt(varianceSum / total);
  const edgeDensityPermille = pairs <= 0 ? 0 : clamp(Math.round((edges * 1000) / pairs), 0, 1000);
  return { standardDeviation: Math.round(standardDeviation), edgeDensityPermille };
}

function strongestLineScorePixels(source: PixelSource, rectRaw: ClientRect, vertical: boolean): number {
  const rect = clampRect(rectRaw, source.width, source.height);
  if (!rect || rect.width < 2 || rect.height < 2) return 0;
  const lineCandidates = clamp(vertical ? rect.width - 1 : rect.height - 1, 2, 256);
  const samplesPerLine = 40;
  let strongest = 0;
  const lumAt = (x: number, y: number) => {
    const [r, g, b] = source.pixel(x, y);
    return luminance(r, g, b);
  };
  for (let line = 0; line < lineCandidates; line += 1) {
    let matches = 0;
    for (let sample = 0; sample < samplesPerLine; sample += 1) {
      const x = vertical
        ? rect.x + Math.min(rect.width - 2, Math.round((line * (rect.width - 1)) / (lineCandidates - 1)))
        : rect.x + Math.min(rect.width - 2, Math.round(((sample + 0.5) * (rect.width - 1)) / samplesPerLine));
      const y = vertical
        ? rect.y + Math.min(rect.height - 2, Math.round(((sample + 0.5) * (rect.height - 1)) / samplesPerLine))
        : rect.y + Math.min(rect.height - 2, Math.round((line * (rect.height - 1)) / (lineCandidates - 1)));
      const current = lumAt(x, y);
      const adjacent = vertical ? lumAt(x + 1, y) : lumAt(x, y + 1);
      if (Math.abs(current - adjacent) >= 18) matches += 1;
    }
    strongest = Math.max(strongest, matches / samplesPerLine);
  }
  return clamp(Math.round((strongest / 0.55) * 100), 0, 100);
}

/** Scanner의 EvaluateStructure와 같은 기준으로 디스크 격자와 상세 패널을 확인한다. */
export function evaluateStructurePixels(
  source: PixelSource,
  listGridRect: ClientRect,
  detailPanelRect: ClientRect,
  driveDiscOffset: { x: number; y: number },
  driveDiscStep: { width: number; height: number },
  maximumCells = 6,
): StructureProbeResult {
  const gridRect = clampRect(listGridRect, source.width, source.height);
  const panelRect = clampRect(detailPanelRect, source.width, source.height);
  if (!gridRect || !panelRect) return zeroStructureResult();
  let recognizedCells = 0;
  const cellEdgeDensities: number[] = [];
  const stepWidth = Math.max(8, driveDiscStep.width);
  const stepHeight = Math.max(8, driveDiscStep.height);
  const halfWidth = Math.max(8, Math.round(stepWidth * 0.4));
  const halfHeight = Math.max(8, Math.round(stepHeight * 0.4));
  for (let column = 0; column < Math.max(1, maximumCells); column += 1) {
    const center = {
      x: driveDiscOffset.x + stepWidth * (column + 1),
      y: driveDiscOffset.y + stepHeight,
    };
    const rawCell = clampRect(
      { x: center.x - halfWidth, y: center.y - halfHeight, width: halfWidth * 2, height: halfHeight * 2 },
      source.width,
      source.height,
    );
    if (!rawCell) continue;
    const cellRect = intersectClientRects(rawCell, gridRect);
    if (!cellRect) continue;
    const metrics = measureRegionPixels(source, cellRect);
    cellEdgeDensities.push(metrics.edgeDensityPermille);
    if (metrics.standardDeviation >= 8 && metrics.edgeDensityPermille >= 12) recognizedCells += 1;
  }
  const gridStructureScore = clamp(recognizedCells * 50, 0, 100);
  const gridEdgeDensityPermille =
    cellEdgeDensities.length === 0
      ? 0
      : Math.round(cellEdgeDensities.reduce((sum, value) => sum + value, 0) / cellEdgeDensities.length);
  const layoutMetrics = measureRegionPixels(source, panelRect);
  const verticalLineScore = strongestLineScorePixels(source, panelRect, true);
  const horizontalLineScore = strongestLineScorePixels(source, panelRect, false);
  const layoutEdgeScore = clamp(Math.round((layoutMetrics.edgeDensityPermille / 60) * 100), 0, 100);
  const layoutScore = clamp(Math.round(verticalLineScore * 0.4 + horizontalLineScore * 0.35 + layoutEdgeScore * 0.25), 0, 100);
  return {
    gridStructureScore,
    layoutScore,
    recognizedGridCells: recognizedCells,
    gridEdgeDensityPermille,
    layoutEdgeDensityPermille: layoutMetrics.edgeDensityPermille,
    verticalLineScore,
    horizontalLineScore,
  };
}

function normalizeSamples(values: number[]): number[] {
  if (values.length === 0) return values;
  const ordered = [...values].sort((a, b) => a - b);
  const low = ordered[Math.floor((ordered.length - 1) * 0.02)];
  const high = ordered[Math.ceil((ordered.length - 1) * 0.98)];
  if (high - low < 12) return values.map(() => 128);
  return values.map((value) => clamp(Math.round(((value - low) * 255) / (high - low)), 0, 255));
}

/** 입력 전 빠른 점검에 쓰는 48개 밝기 표본(12열 × 4행). PowerShell의 signature 명령과 같은 계산. */
export function createMonitorSignature(source: PixelSource, rectRaw: ClientRect): number[] {
  const rect = clampRect(rectRaw, source.width, source.height);
  if (!rect) return [];
  const samples: number[] = [];
  for (let row = 0; row < 4; row += 1) {
    const y = rect.y + Math.min(rect.height - 1, Math.round(((row + 0.5) * rect.height) / 4));
    for (let col = 0; col < 12; col += 1) {
      const x = rect.x + Math.min(rect.width - 1, Math.round(((col + 0.5) * rect.width) / 12));
      const [r, g, b] = source.pixel(x, y);
      samples.push(luminance(r, g, b));
    }
  }
  return normalizeSamples(samples);
}

export function compareMonitorSignatures(baseline: readonly number[], current: readonly number[]): number {
  if (baseline.length === 0 || baseline.length !== current.length) return 0;
  let difference = 0;
  for (let index = 0; index < baseline.length; index += 1) {
    difference += Math.abs(baseline[index] - current[index]);
  }
  const averageDifference = difference / baseline.length;
  return clamp(Math.round(100 - (averageDifference / 80) * 100), 0, 100);
}

export function buildPreflightLayout(clientWidth: number, clientHeight: number): PreflightLayout {
  const headerRect = scaleRect(SCAN_PROFILE.rectangles.inventoryCount, clientWidth, clientHeight);
  const gridRect = scaleRect(SCAN_PROFILE.rectangles.listGridRect, clientWidth, clientHeight);
  const panelRect = scaleRect(SCAN_PROFILE.rectangles.detailPanel, clientWidth, clientHeight);
  const headerSearch: ClientRect = {
    x: headerRect.x - Math.floor(headerRect.width / 16),
    y: headerRect.y - Math.floor(headerRect.height / 3),
    width: headerRect.width + Math.floor(headerRect.width / 16) * 2,
    height: headerRect.height + Math.floor(headerRect.height / 3) * 2,
  };
  const client: ClientRect = { x: 0, y: 0, width: clientWidth, height: clientHeight };
  const union = unionClientRects(unionClientRects(headerSearch, gridRect), panelRect);
  const probeRect = intersectClientRects(union, client) ?? client;
  const fallback: ClientRect = { x: 0, y: 0, width: 1, height: 1 };
  const offsetScreen = scalePoint(SCAN_PROFILE.points.driveDiscOffset, clientWidth, clientHeight);
  const step = {
    width: Math.max(1, Math.round((SCAN_PROFILE.points.driveDiscStep[0] * clientWidth) / SCAN_PROFILE.standardScreen[0])),
    height: Math.max(1, Math.round((SCAN_PROFILE.points.driveDiscStep[1] * clientHeight) / SCAN_PROFILE.standardScreen[1])),
  };
  return {
    clientWidth,
    clientHeight,
    headerRect,
    gridRect,
    panelRect,
    probeRect,
    localHeader: relativeIntersection(headerRect, probeRect) ?? fallback,
    localGrid: relativeIntersection(gridRect, probeRect) ?? fallback,
    localPanel: relativeIntersection(panelRect, probeRect) ?? fallback,
    offsetLocal: { x: offsetScreen.x - probeRect.x, y: offsetScreen.y - probeRect.y },
    step,
    roiBoxes: panelRoiBoxes(clientWidth, clientHeight).map((entry) => entry.box),
    monitorRect: headerRect,
  };
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)));

export async function decodeCapture(imageBase64: string): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('캡처한 화면 이미지를 해석하지 못했습니다.'));
    image.src = `data:image/png;base64,${imageBase64}`;
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('캡처한 화면을 처리할 수 없습니다.');
  ctx.drawImage(image, 0, 0);
  return canvas;
}

/**
 * 원본 캡처의 일부를 잘라 OCR용 PNG data URL로 만든다.
 * normalize=true면 Scanner의 NormalizeLuminance처럼 밝기 2~98% 구간을 펼친다.
 */
function cropToDataUrl(
  source: HTMLCanvasElement,
  rectRaw: ClientRect,
  scale: number,
  normalize: boolean,
): { dataUrl: string; width: number; height: number } | null {
  const rect = clampRect(rectRaw, source.width, source.height);
  if (!rect) return null;
  const output = document.createElement('canvas');
  output.width = Math.max(1, Math.round(rect.width * scale));
  output.height = Math.max(1, Math.round(rect.height * scale));
  const outputCtx = output.getContext('2d');
  if (!outputCtx) return null;
  outputCtx.imageSmoothingEnabled = true;
  outputCtx.imageSmoothingQuality = 'high';
  let drawSource: HTMLCanvasElement = source;
  let sx = rect.x;
  let sy = rect.y;
  if (normalize) {
    const sourceCtx = source.getContext('2d', { willReadFrequently: true });
    if (sourceCtx) {
      const imageData = sourceCtx.getImageData(rect.x, rect.y, rect.width, rect.height);
      const data = imageData.data;
      const values: number[] = [];
      for (let index = 0; index < data.length; index += 4) {
        values.push(luminance(data[index], data[index + 1], data[index + 2]));
      }
      const ordered = [...values].sort((a, b) => a - b);
      const low = ordered[Math.min(ordered.length - 1, Math.max(0, Math.floor((ordered.length - 1) * 0.02)))];
      const high = ordered[Math.min(ordered.length - 1, Math.max(0, Math.ceil((ordered.length - 1) * 0.98)))];
      if (high - low >= 48) {
        for (let pixelIndex = 0, valueIndex = 0; pixelIndex < data.length; pixelIndex += 4, valueIndex += 1) {
          const current = values[valueIndex];
          const target = clamp(((current - low) * 255) / (high - low), 0, 255);
          const factor = current <= 0.5 ? 0 : target / current;
          data[pixelIndex] = clamp(Math.round(data[pixelIndex] * factor), 0, 255);
          data[pixelIndex + 1] = clamp(Math.round(data[pixelIndex + 1] * factor), 0, 255);
          data[pixelIndex + 2] = clamp(Math.round(data[pixelIndex + 2] * factor), 0, 255);
        }
        const temp = document.createElement('canvas');
        temp.width = rect.width;
        temp.height = rect.height;
        const tempCtx = temp.getContext('2d');
        if (tempCtx) {
          tempCtx.putImageData(imageData, 0, 0);
          drawSource = temp;
          sx = 0;
          sy = 0;
        }
      }
    }
  }
  outputCtx.drawImage(drawSource, sx, sy, rect.width, rect.height, 0, 0, output.width, output.height);
  return { dataUrl: output.toDataURL('image/png'), width: output.width, height: output.height };
}

interface OcrReading {
  text: string;
  confidence: number;
}

async function ocrCrop(
  source: HTMLCanvasElement,
  rect: ClientRect,
  scale: number,
  normalize: boolean,
): Promise<OcrReading | null> {
  const crop = cropToDataUrl(source, rect, scale, normalize);
  if (!crop) return null;
  const readings = await paddleOcrReadBoxes(crop.dataUrl, [
    { x: 0, y: 0, width: crop.width, height: crop.height },
  ]);
  const first = readings?.[0];
  if (!first || !first.text?.trim()) return null;
  return {
    text: first.text.trim(),
    confidence: Number.isFinite(first.confidence) ? first.confidence : 0.6,
  };
}

async function ocrDetectCrop(source: HTMLCanvasElement, rect: ClientRect, scale: number): Promise<OcrReading | null> {
  const crop = cropToDataUrl(source, rect, scale, false);
  if (!crop) return null;
  const reading = await paddleOcrRead(crop.dataUrl);
  if (!reading || !reading.text?.trim()) return null;
  return { text: reading.text.trim(), confidence: reading.confidence };
}

/**
 * 창고 제목 영역을 읽는다. Scanner의 ReadWarehouseHeader/Refine처럼
 * 원본 → 밝기 정규화 → 2배 확대(위아래 이동) → 숫자 영역 → 자동 검출 순으로 시도한다.
 */
async function readHeaderFromFrame(source: HTMLCanvasElement, headerRaw: ClientRect): Promise<HeaderProbeResult> {
  const header = clampRect(headerRaw, source.width, source.height);
  if (!header) return emptyHeaderResult();
  let best = emptyHeaderResult();
  const accept = (reading: OcrReading | null, normalized: boolean) => {
    if (!reading) return;
    best = mergeHeaderReadings(best, evaluateHeaderText(reading.text, reading.confidence, normalized));
  };
  const complete = () => best.wrongCategory || (best.headerDetected && best.inventoryCountDetected);

  accept(await ocrCrop(source, header, 1, false), false);
  if (complete()) return best;
  accept(await ocrCrop(source, header, 1, true), true);
  if (complete()) return best;
  // Diski의 Paddle 자동 검출은 제목과 개수를 각각 찾을 때가 있어 한 번 더 시도한다.
  const detected = await ocrDetectCrop(source, header, 2);
  accept(detected, false);
  if (complete()) return best;

  for (const dy of [0, -1, 1]) {
    const area: ClientRect = {
      x: header.x - Math.floor(header.width / 20),
      y: header.y + Math.floor((dy * header.height) / 4),
      width: header.width + Math.floor(header.width / 10),
      height: header.height,
    };
    accept(await ocrCrop(source, area, 2, false), false);
    if (complete()) return best;
  }

  if (!best.inventoryCountDetected) {
    const start = header.x + Math.floor(header.width / 3);
    const digits: ClientRect = { x: start, y: header.y, width: Math.max(1, header.x + header.width - start), height: header.height };
    const reading = (await ocrCrop(source, digits, 1, false)) ?? (await ocrCrop(source, digits, 1, true));
    if (reading) {
      const number = evaluateHeaderText(reading.text, reading.confidence, false);
      if (
        number.confidence >= 0.85 &&
        number.inventoryCountDetected &&
        /\[\d{1,4}\/\d{4}\]/.test(number.normalizedText)
      ) {
        best = {
          ...best,
          inventoryCount: number.inventoryCount,
          inventoryCapacity: number.inventoryCapacity,
          inventoryCountDetected: true,
          confidence: Math.min(number.confidence, best.headerDetected ? best.confidence : 1),
          separateCount: true,
        };
      }
    }
  }
  return best;
}

/**
 * 상세 패널의 레벨 영역은 '15/15' 같은 현재/최대 표기이거나 '+15' 표기다.
 * Scanner의 DriveDiscLevel.Parse처럼 최대 등급(9/12/15)과 현재 레벨 범위를 엄격히 확인한다.
 */
export function parseDetailLevel(text: string): number | null {
  // OCR이 레벨을 l5, 1S, lS처럼 읽는 경우를 먼저 숫자로 되돌린다.
  const normalized = text
    .normalize('NFKC')
    .replace(/[lI]/g, '1')
    .replace(/[Oo]/g, '0')
    .replace(/[sS]/g, '5')
    .replace(/\s+/g, '');
  if (!normalized) return null;
  const slash = normalized.match(/^(?:레벨|Lv\.?)?([0-9]{1,2})\/([0-9]{1,2})$/i);
  if (slash) {
    const current = Number(slash[1]);
    const maximum = Number(slash[2]);
    if ([9, 12, 15].includes(maximum) && current >= 0 && current <= maximum) return current;
    return null;
  }
  const single = normalized.match(/^(?:\+|레벨|Lv\.?)?(0|3|6|9|12|15)$/i);
  return single ? Number(single[1]) : null;
}

export interface SlotNeighbor {
  setId: string;
  slot: number;
}

export interface PendingSlotCandidate {
  setId: string;
  mainStatId: MainStatId | null;
}

/**
 * 창고 목록은 세트별로 묶여 있고, 한 세트 안에서 디스크 번호가 1→6 순서다(같은 번호 여러 장 허용).
 * 번호를 읽지 못한 칸의 세트와 앞뒤로 확인된 (세트, 번호), 주옵션을 주면 가능한 번호 후보를 돌려준다.
 * - 같은 세트로 이어진 앞/뒤 번호가 범위를 정한다(예: 앞 3, 뒤 4 → 3 또는 4).
 * - 주옵션이 있으면 그 번호에 올 수 없는 후보를 뺀다(예: 공격력%는 4번에만 → 4).
 * 후보가 0개면 앞뒤 순서와 주옵션이 서로 맞지 않는다. 2개 이상이면 아직 하나로 정할 수 없다.
 * 예: 앞 딱따구리 6, 뒤 나뭇가지 1 → 딱따구리 칸은 [6], 나뭇가지 칸은 [1].
 */
export function slotCandidatesFromNeighbors(
  setId: string,
  prev: SlotNeighbor | null,
  next: SlotNeighbor | null,
  mainStatId: MainStatId | null = null,
): number[] {
  const lower = prev && prev.setId === setId ? prev.slot : 1;
  const upper = next && next.setId === setId ? next.slot : 6;
  if (lower > upper) return [];
  const out: number[] = [];
  for (let slot = lower; slot <= upper; slot += 1) {
    if (mainStatId == null || (SLOT_MAIN_STATS[slot] ?? []).includes(mainStatId)) out.push(slot);
  }
  return out;
}

/** 후보가 하나뿐일 때만 그 번호를 돌려준다. 여러 개거나 없으면 null. */
export function inferSlotFromNeighbors(
  setId: string,
  prev: SlotNeighbor | null,
  next: SlotNeighbor | null,
  mainStatId: MainStatId | null = null,
): number | null {
  const candidates = slotCandidatesFromNeighbors(setId, prev, next, mainStatId);
  return candidates.length === 1 ? candidates[0] : null;
}

/**
 * 번호를 못 읽은 칸들이 이어져 있을 때(뒤 칸의 번호도 못 읽은 경우 포함) 후보를 함께 좁힌다.
 * - 앞 기준: 번호가 확인된 마지막 디스크(없으면 null). 맨 앞 대기 칸의 하한이 된다.
 * - 뒤 기준: 대기 칸들 뒤에 처음 나온 번호가 확인된 디스크(없으면 null). 맨 끝 대기 칸의 상한이 된다.
 *   뒤 칸의 번호도 못 읽으면 그 칸도 대기 칸으로 이어 넣고, 번호가 확인되는 첫 디스크까지 기다린다.
 * - 같은 세트로 이어진 이웃 대기 칸은 번호가 내림차순이 될 수 없으므로(세트 안 1→6 순서),
 *   앞 칸 후보의 최솟값과 뒤 칸 후보의 최댓값으로 서로의 후보를 깎는다.
 * 예: 앞 기준 4번, [주옵션 미확인 칸, 치명타 확률 칸], 뒤 기준 6번 → 치명타 확률은 4번뿐이라
 * 앞 칸도 4번 이하가 되어 4번으로 정해진다.
 */
export function narrowPendingSlotCandidates(
  cells: PendingSlotCandidate[],
  prevAnchor: SlotNeighbor | null,
  nextAnchor: SlotNeighbor | null,
): number[][] {
  const ranges: number[][] = cells.map((cell, index) => {
    const lower = index === 0 && prevAnchor && prevAnchor.setId === cell.setId ? prevAnchor.slot : 1;
    const upper =
      index === cells.length - 1 && nextAnchor && nextAnchor.setId === cell.setId ? nextAnchor.slot : 6;
    if (lower > upper) return [];
    const out: number[] = [];
    for (let slot = lower; slot <= upper; slot += 1) {
      if (cell.mainStatId == null || (SLOT_MAIN_STATS[slot] ?? []).includes(cell.mainStatId)) out.push(slot);
    }
    return out;
  });
  let changed = true;
  for (let guard = 0; guard <= cells.length + 1 && changed; guard += 1) {
    changed = false;
    for (let i = 0; i + 1 < cells.length; i += 1) {
      if (cells[i].setId !== cells[i + 1].setId) continue;
      const left = ranges[i];
      const right = ranges[i + 1];
      if (!left.length || !right.length) continue;
      const nextLeft = left.filter((slot) => slot <= right[right.length - 1]);
      const nextRight = right.filter((slot) => slot >= left[0]);
      if (nextLeft.length !== left.length) {
        ranges[i] = nextLeft;
        changed = true;
      }
      if (nextRight.length !== right.length) {
        ranges[i + 1] = nextRight;
        changed = true;
      }
    }
  }
  return ranges;
}

/** 상세 패널의 이름·레벨·주옵션으로 실제 드라이브 디스크가 선택됐는지 확인한다(Scanner ConfirmDetail). */
export function matchesDetailDisc(nameText: string, levelText: string, mainStatText: string): boolean {
  const name = nameText.trim();
  if (!name) return false;
  if (!readSetNamePart(name)) return false;
  const slotMatch = name.match(/\[?\s*([1-6])\s*\]?\s*$/);
  const slot = slotMatch ? Number(slotMatch[1]) : readSlotPart(name)?.value ?? null;
  if (slot == null || slot < 1 || slot > 6) return false;
  if (parseDetailLevel(levelText) == null) return false;
  const main = readNamePart(mainStatText, { kind: 'main', slot });
  if (!main) return false;
  const allowed = SLOT_MAIN_STATS[slot] ?? [];
  return allowed.includes(main.id as MainStatId);
}

async function confirmDetailFromFrame(
  source: HTMLCanvasElement,
  panelLocal: ClientRect,
  roiBoxes: { x: number; y: number; width: number; height: number }[],
): Promise<boolean> {
  const crop = cropToDataUrl(source, panelLocal, 1, false);
  if (!crop) return false;
  const readings = await paddleOcrReadBoxes(crop.dataUrl, roiBoxes);
  if (!readings || readings.length < 3) return false;
  const [name, level, main] = readings;
  if (!name.text || !level.text || !main.text) return false;
  if (name.confidence < 0.8 || level.confidence < 0.85 || main.confidence < 0.85) return false;
  return matchesDetailDisc(name.text, level.text, main.text);
}

/** Scanner의 InventoryVotes와 같은 개수 합의 투표. */
export class InventoryVotes {
  private votes = new Map<string, number>();
  private extraCheck = false;
  best = 0;

  constructor(private readonly required: number) {}

  add(count: number, capacity: number, alternate: boolean): boolean {
    const key = `${count}/${capacity}`;
    const value = (this.votes.get(key) ?? 0) + 1;
    this.votes.set(key, value);
    this.best = Math.max(this.best, value);
    this.extraCheck = this.extraCheck || alternate || count > capacity || capacity !== 3000 || this.votes.size > 1;
    let total = 0;
    for (const votes of this.votes.values()) total += votes;
    return value >= (this.extraCheck ? Math.max(3, this.required) : this.required) && value * 2 > total;
  }

  reset(): void {
    this.votes.clear();
    this.extraCheck = false;
    this.best = 0;
  }
}

/** Scanner의 안전 띠 규칙: 아래쪽 끝 줄은 목록 끝에 도달했을 때만, 나머지는 가운데 줄을 누른다. */
export function isSafeBandClick(visualRow: number, visibleTopLogicalRow: number, maxVisibleTop: number, logicalRow: number): boolean {
  if (visualRow === 3) return true;
  const atTop = visibleTopLogicalRow === 1;
  const atBottom = visibleTopLogicalRow === maxVisibleTop;
  return (
    (visualRow === 1 && atTop && logicalRow === 1) ||
    (visualRow === 2 && atTop && logicalRow === 2) ||
    (visualRow === 4 && atBottom)
  );
}

export interface ScanCandidate {
  logicalRow: number;
  visualRow: number;
  maxColumns: number;
}

/** Scanner의 BuildOverlapScanCandidates와 같은 순서로 이 화면에서 읽을 줄을 고른다. */
export function buildViewportCandidates(
  visibleTopLogicalRow: number,
  maxVisibleTop: number,
  totalRows: number,
  visibleRows: number,
  scannedRows: ReadonlySet<number>,
  columns: number = SCAN_PROFILE.visibleColumns,
  lastRowColumns: number = columns,
): ScanCandidate[] {
  const atTop = visibleTopLogicalRow === 1;
  const atBottom = visibleTopLogicalRow === maxVisibleTop;
  const preferred = atTop && atBottom ? [1, 2, 3, 4] : atTop ? [1, 2, 3] : atBottom ? [2, 3, 4] : [2, 3];
  const result: ScanCandidate[] = [];
  for (const visualRow of preferred) {
    if (visualRow < 1 || visualRow > visibleRows) continue;
    const logicalRow = visibleTopLogicalRow + visualRow - 1;
    if (logicalRow < 1 || logicalRow > totalRows || scannedRows.has(logicalRow)) continue;
    result.push({
      logicalRow,
      visualRow,
      maxColumns: logicalRow === totalRows ? lastRowColumns : columns,
    });
  }
  return result;
}

export function isColorClose(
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

export interface TopResetResult {
  confirmed: boolean;
  phase: 'initial' | 'wheel' | 'fallback';
  wheelTicks: number;
  topClicks: number;
  lastColor: readonly [number, number, number];
  stableMatches: number;
}

export interface TopResetDeps {
  captureTopPixel: () => Promise<readonly [number, number, number]>;
  /** 맨 위 색이 맞을 때 스크롤바 손잡이 위치까지 확인한다. */
  confirmTopPosition?: () => Promise<boolean>;
  wheelUp: (ticks: number) => Promise<void>;
  clickTop: () => Promise<void>;
  beforeInput?: () => Promise<void>;
  delay: (ms: number) => Promise<void>;
  checkStop?: () => void;
  maximumWheelTicks?: number;
  wheelBatchSize?: number;
  batchSettleMs?: number;
  probeSampleDelayMs?: number;
  fallbackSettleMs?: number;
  probeSamples?: number;
  requiredStableMatches?: number;
  expectedColor?: readonly [number, number, number];
  tolerance?: number;
}

/**
 * Scanner의 ScrollTopResetCoordinator와 같은 순서로 맨 위를 확인한다.
 * 스크롤바 맨 위 픽셀이 검증된 회색(128,128,128 ± 26)으로 2번 연속 맞을 때만 멈춘다.
 */
export async function runTopResetCoordinator(deps: TopResetDeps): Promise<TopResetResult> {
  const expected = deps.expectedColor ?? SCAN_PROFILE.colors.scrollBar;
  const tolerance = deps.tolerance ?? SCAN_PROFILE.colorTolerance;
  const maximumWheelTicks = clamp(deps.maximumWheelTicks ?? SCAN_PROFILE.resetToTopWheelTicks, 0, 120);
  const wheelBatchSize = Math.max(1, deps.wheelBatchSize ?? 4);
  const batchSettleMs = deps.batchSettleMs ?? 160;
  const probeSampleDelayMs = deps.probeSampleDelayMs ?? 40;
  const fallbackSettleMs = deps.fallbackSettleMs ?? 160;
  const probeSamples = Math.max(1, deps.probeSamples ?? 3);
  const requiredStableMatches = Math.max(1, deps.requiredStableMatches ?? 2);
  let lastColor: readonly [number, number, number] = [0, 0, 0];
  let lastStable = 0;
  let wheelTicks = 0;
  let topClicks = 0;

  const probe = async (): Promise<boolean> => {
    let stableMatches = 0;
    let freshSamples = 0;
    const maxAttempts = probeSamples * 3;
    for (let attempt = 1; freshSamples < probeSamples && attempt <= maxAttempts; attempt += 1) {
      deps.checkStop?.();
      lastColor = await deps.captureTopPixel();
      freshSamples += 1;
      const colorMatched = isColorClose(lastColor, expected, tolerance);
      let matched = colorMatched;
      let thumbChecked = false;
      let thumbAtTop = false;
      if (deps.confirmTopPosition) {
        if (!colorMatched) {
          // 맨 위 픽셀 색이 달라도(스크롤바에 마우스를 올려 색이 바뀐 경우 등) 손잡이가 맨 위면 인정한다.
          // Scanner의 ScrollTopResetCoordinator(matched = colorMatched || positionMatched)와 같다.
          thumbChecked = true;
          thumbAtTop = await deps.confirmTopPosition();
          matched = thumbAtTop;
        } else if (stableMatches + 1 >= requiredStableMatches) {
          // 색이 두 번 연속 맞으면 손잡이 위치까지 확인한다.
          thumbChecked = true;
          thumbAtTop = await deps.confirmTopPosition();
        }
      }
      stableMatches = matched ? stableMatches + 1 : 0;
      lastStable = stableMatches;
      if (stableMatches >= requiredStableMatches) {
        if (!deps.confirmTopPosition || (thumbChecked && thumbAtTop)) return true;
        if (!thumbChecked && (await deps.confirmTopPosition())) return true;
        stableMatches = 0;
        lastStable = 0;
      }
      if (freshSamples < probeSamples && attempt < maxAttempts) await deps.delay(probeSampleDelayMs);
    }
    return false;
  };

  if (await probe()) {
    return { confirmed: true, phase: 'initial', wheelTicks: 0, topClicks: 0, lastColor, stableMatches: lastStable };
  }
  while (wheelTicks < maximumWheelTicks) {
    deps.checkStop?.();
    await deps.beforeInput?.();
    const ticksInBatch = Math.min(wheelBatchSize, maximumWheelTicks - wheelTicks);
    await deps.wheelUp(ticksInBatch);
    wheelTicks += ticksInBatch;
    await deps.delay(batchSettleMs);
    if (await probe()) {
      return { confirmed: true, phase: 'wheel', wheelTicks, topClicks, lastColor, stableMatches: lastStable };
    }
  }
  deps.checkStop?.();
  await deps.beforeInput?.();
  await deps.clickTop();
  topClicks += 1;
  await deps.delay(fallbackSettleMs);
  if (await probe()) {
    return { confirmed: true, phase: 'fallback', wheelTicks, topClicks, lastColor, stableMatches: lastStable };
  }
  return { confirmed: false, phase: 'fallback', wheelTicks, topClicks, lastColor, stableMatches: lastStable };
}

interface EvaluatedFrame {
  health: CaptureHealthResult;
  structure: StructureProbeResult;
  header: HeaderProbeResult;
  pageConfirmed: boolean;
  detailConfirmed: boolean;
  headerSignature: number[];
}

export interface WarehouseSessionDeps {
  desktop: MacroDesktop;
  layout: PreflightLayout;
  log: (line: string) => void;
  checkStop: () => void;
  onForegroundLost: (error?: string) => never;
}

function describePreflightFailure(last: EvaluatedFrame | null): string {
  const noInput = ' 클릭·스크롤을 진행하지 않았습니다.';
  if (!last) {
    return `드라이브 디스크 창고 화면을 확인하지 못했습니다. 게임을 한국어로 설정하고 가방의 드라이브 디스크 창고를 연 뒤 다시 시도하세요.${noInput}`;
  }
  if (!last.health.passed) {
    return `게임 화면을 읽을 수 없습니다. 게임을 최소화하지 말고 화면에 보이게 둔 뒤, 가리는 창을 닫고 다시 시도하세요.${noInput}`;
  }
  if (last.header.wrongCategory) {
    return `드라이브 디스크 창고가 아닌 다른 화면입니다(재료·아이템·W-엔진 등). 가방의 드라이브 디스크 창고를 연 뒤 다시 시도하세요.${noInput}`;
  }
  const gridPassed = last.structure.gridStructureScore >= POLICY.gridMinimumScore;
  const layoutPassed = last.structure.layoutScore >= POLICY.layoutMinimumScore;
  if (last.header.headerDetected || gridPassed || layoutPassed) {
    return `창고 일부는 감지했지만 제목과 배치를 함께 확인하지 못했습니다. 가리는 창을 닫고 창고 화면이 전체 보이게 한 뒤 다시 시도하세요.${noInput}`;
  }
  return `드라이브 디스크 창고 화면을 확인하지 못했습니다. 게임을 한국어로 설정하고 가방의 드라이브 디스크 창고를 연 뒤 다시 시도하세요.${noInput}`;
}

/** 창고 사전 점검, 입력 전 유지 검사, 맨 위 확인을 한 세션으로 묶는다. */
export class WarehouseSession {
  private baseline: number[] = [];
  private lastHealthyAt = 0;
  private lastFastScore = 0;

  constructor(private readonly deps: WarehouseSessionDeps) {}

  /** Scanner의 GeometryMatches: 스캔 중 창 크기·최소화·포그라운드가 바뀌면 좌표가 어긋나므로 중지한다. */
  private async checkGeometry(): Promise<void> {
    const { desktop, layout, onForegroundLost } = this.deps;
    if (!desktop.macroGeometry) return;
    const geometry = await desktop.macroGeometry();
    if (!geometry?.ok) {
      if (geometry?.error === 'game_not_foreground') onForegroundLost(geometry.error);
      throw new Error(`게임 창 상태를 확인하지 못했습니다: ${geometry?.error ?? 'unknown'}`);
    }
    if (geometry.minimized || geometry.foreground === false) {
      onForegroundLost('game_not_foreground');
    }
    if (
      Math.round(Number(geometry.clientWidth ?? 0)) !== layout.clientWidth ||
      Math.round(Number(geometry.clientHeight ?? 0)) !== layout.clientHeight
    ) {
      throw new Error(
        `게임 창 크기가 스캔 중에 바뀌었습니다(${geometry.clientWidth ?? 0}×${geometry.clientHeight ?? 0}). 좌표가 어긋날 수 있어 클릭·스크롤을 더 진행하지 않고 중지했습니다.`,
      );
    }
  }

  private async captureRect(rect: ClientRect): Promise<{ canvas: HTMLCanvasElement; source: PixelSource }> {
    const { desktop, onForegroundLost, checkStop } = this.deps;
    checkStop();
    const captured = await desktop.macroCapture?.(rect.x, rect.y, rect.width, rect.height);
    if (!captured?.ok || !captured.image) {
      if (captured?.error === 'game_not_foreground') onForegroundLost(captured.error);
      throw new Error(`게임 화면을 캡처하지 못했습니다: ${captured?.error ?? 'unknown'}`);
    }
    const canvas = await decodeCapture(captured.image);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('캡처한 화면을 분석하지 못했습니다.');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { canvas, source: imageDataPixelSource(data) };
  }

  private async captureProbe(): Promise<{ canvas: HTMLCanvasElement; source: PixelSource }> {
    return this.captureRect(this.deps.layout.probeRect);
  }

  private scrollbarStrip(): { topY: number; bottomY: number; rect: ClientRect } {
    const { layout } = this.deps;
    const topPoint = scalePoint(SCAN_PROFILE.points.scrollBarTop, layout.clientWidth, layout.clientHeight);
    const bottomPoint = scalePoint(SCAN_PROFILE.points.scrollBarBottom, layout.clientWidth, layout.clientHeight);
    const minY = Math.min(topPoint.y, bottomPoint.y);
    const maxY = Math.max(topPoint.y, bottomPoint.y);
    return {
      topY: topPoint.y,
      bottomY: bottomPoint.y,
      rect: { x: topPoint.x - 2, y: minY, width: 5, height: Math.max(1, maxY - minY + 1) },
    };
  }

  /** Scanner의 CaptureScrollbarThumbProbe와 같은 회색 손잡이 탐지. */
  private async captureScrollbarThumb(): Promise<ScrollbarThumb> {
    const strip = this.scrollbarStrip();
    const { source } = await this.captureRect(strip.rect);
    return readScrollbarThumb(
      source,
      strip.rect,
      SCAN_PROFILE.colors.scrollBar,
      SCAN_PROFILE.colorTolerance,
    );
  }

  private async evaluateFrame(): Promise<EvaluatedFrame> {
    const { layout, checkStop } = this.deps;
    await this.checkGeometry();
    const { canvas, source } = await this.captureProbe();
    checkStop();
    const health = evaluateCaptureHealthPixels(source);
    const structure = health.passed
      ? evaluateStructurePixels(source, layout.localGrid, layout.localPanel, layout.offsetLocal, layout.step)
      : zeroStructureResult();
    const headerSignature = health.passed ? createMonitorSignature(source, layout.localHeader) : [];
    let header = emptyHeaderResult();
    let detailConfirmed = false;
    let pageConfirmed = false;
    if (health.passed) {
      header = await readHeaderFromFrame(canvas, layout.localHeader);
      checkStop();
      const gridPassed = structure.gridStructureScore >= POLICY.gridMinimumScore;
      const layoutPassed = structure.layoutScore >= POLICY.layoutMinimumScore;
      const structurePassed = gridPassed || layoutPassed;
      if (!header.wrongCategory && structurePassed) {
        if (header.headerDetected) {
          pageConfirmed = true;
        } else if (gridPassed && layoutPassed && structure.recognizedGridCells >= 2) {
          detailConfirmed = await confirmDetailFromFrame(canvas, layout.localPanel, layout.roiBoxes);
          checkStop();
          pageConfirmed = detailConfirmed;
        }
      }
    }
    return { health, structure, header, pageConfirmed, detailConfirmed, headerSignature };
  }

  /** 클릭·스크롤을 보내기 전에 창고 화면을 확인하고 개수 합의까지 끝낸다. */
  async prepare(): Promise<{ count: number; capacity: number | null }> {
    const { log, checkStop } = this.deps;
    const started = Date.now();
    // Scanner는 네이티브 OCR이라 10초면 충분하지만, Diski는 WASM OCR과 PowerShell 캡처를
    // 거치므로 OCR 준비·프레임 분석에 시간이 더 걸린다. 잘못된 화면에서는 30초 안에
    // 멈추되, 창고 화면으로 확인된 프레임을 받으면 안정 프레임을 더 받을 시간을 준다.
    const waitMs = Math.max(SCAN_PROFILE.waitForBackpackSeconds * 1000, 30_000);
    let deadline = started + waitMs;
    let stableFrames = 0;
    let emptyFrames = 0;
    let last: EvaluatedFrame | null = null;
    while (Date.now() < deadline) {
      checkStop();
      const frame = await this.evaluateFrame();
      last = frame;
      // Scanner의 emptyCandidate: 제목이 정확하고 개수가 0이며 격자에 칸이 없고 스크롤바도 없어야 빈 창고로 본다.
      const emptyBase =
        frame.health.passed &&
        !frame.header.wrongCategory &&
        frame.header.headerDetected &&
        frame.header.exactTitle &&
        frame.header.inventoryCount === 0 &&
        frame.structure.gridStructureScore < POLICY.gridMinimumScore;
      const emptyCandidate = emptyBase && !(await this.captureScrollbarThumb()).found;
      if (emptyCandidate) {
        emptyFrames += 1;
        if (emptyFrames >= 3) {
          this.baseline = frame.headerSignature.slice();
          this.lastHealthyAt = Date.now();
          log('창고 사전 점검 통과: 디스크창고 제목 확인 · 보유 0개 · 빈 목록 확인');
          return { count: 0, capacity: frame.header.inventoryCapacity };
        }
        await sleep(POLICY.pollMs);
        continue;
      }
      emptyFrames = 0;
      const acceptedSignal = frame.health.passed && frame.pageConfirmed;
      stableFrames = acceptedSignal ? stableFrames + 1 : 0;
      if (acceptedSignal) deadline = Math.max(deadline, Date.now() + 5000);
      if (stableFrames >= POLICY.requiredStableFrames) break;
      await sleep(POLICY.pollMs);
    }
    if (!last || stableFrames < POLICY.requiredStableFrames) {
      throw new Error(describePreflightFailure(last));
    }

    // Scanner의 ReadInventoryCountConsensusAsync처럼 새 화면을 다시 찍어 개수를 투표한다.
    // 중간에 페이지 확인이 깨지면 표를 버리고, 이전에 확인한 화면이 있으면 새 표를 더 받는다.
    const required = clamp(POLICY.countConsensusFrames, 2, 3);
    const maximumAttempts = clamp(POLICY.countMaximumAttempts, required, 5);
    const votes = new InventoryVotes(required);
    let consensusFrames = 0;
    let confirmedPages = 0;
    let lastWrong = false;
    let limit = maximumAttempts;
    let accepted: { count: number; capacity: number; frame: EvaluatedFrame } | null = null;
    for (let attempt = 1; attempt <= limit; attempt += 1) {
      checkStop();
      await sleep(POLICY.pollMs);
      const frame = await this.evaluateFrame();
      const wrong = frame.header.wrongCategory;
      if (wrong && lastWrong) break;
      lastWrong = wrong;
      const healthy = frame.health.passed && frame.pageConfirmed && !wrong;
      if (!healthy) {
        votes.reset();
        consensusFrames = 0;
        if (confirmedPages > 0) {
          limit = Math.min(maximumAttempts + required, Math.max(limit, attempt + required));
        }
        confirmedPages = 0;
        continue;
      }
      confirmedPages += 1;
      const header = frame.header;
      if (header.inventoryCountDetected && header.confidence >= POLICY.exactTitleMinimumConfidence) {
        const acceptedVote = votes.add(
          header.inventoryCount as number,
          header.inventoryCapacity as number,
          !header.headerDetected || header.separateCount,
        );
        consensusFrames = votes.best;
        if (acceptedVote) {
          accepted = { count: header.inventoryCount as number, capacity: header.inventoryCapacity as number, frame };
          break;
        }
      } else {
        consensusFrames = votes.best;
      }
    }
    if (!accepted) {
      throw new Error(
        `드라이브 디스크 창고 화면은 확인했지만 보유 개수를 안정적으로 읽지 못했습니다(합의 ${consensusFrames}/${required}). 클릭·스크롤을 진행하지 않았습니다.`,
      );
    }
    if (accepted.count === 0) {
      const emptyProof = accepted.frame.header.exactTitle && accepted.frame.structure.gridStructureScore < POLICY.gridMinimumScore;
      if (!emptyProof) {
        throw new Error(
          '드라이브 디스크 창고 화면은 확인했지만 보유 개수 0개와 빈 목록을 함께 확인하지 못했습니다. 클릭·스크롤을 진행하지 않았습니다.',
        );
      }
    }
    this.baseline = accepted.frame.headerSignature.slice();
    this.lastHealthyAt = Date.now();
    const how = accepted.frame.header.headerDetected ? '디스크창고 제목 확인' : '상세 패널의 드라이브 디스크로 확인';
    log(
      `창고 사전 점검 통과: ${how} · 보유 ${accepted.count}${accepted.frame.header.inventoryCapacity != null ? `/${accepted.frame.header.inventoryCapacity}` : ''}개 · 격자 ${accepted.frame.structure.gridStructureScore} · 패널 ${accepted.frame.structure.layoutScore} · 개수 합의 ${consensusFrames}회 · 안정 ${stableFrames}프레임`,
    );
    return { count: accepted.count, capacity: accepted.frame.header.inventoryCapacity };
  }

  /**
   * Scanner의 WarehouseContextGuard와 같은 입력 전 검사.
   * 제목 영역의 48개 밝기 표본이 기준과 비슷하면 통과하고, 다르면 OCR+구조로 다시 확인한다.
   */
  async ensureHealthy(force = false): Promise<void> {
    const { desktop, layout, checkStop, onForegroundLost, log } = this.deps;
    checkStop();
    if (this.baseline.length === 0) throw new Error('창고 화면 기준이 없습니다. 디스크매크로를 다시 시작하세요.');
    await this.checkGeometry();
    if (!force && Date.now() - this.lastHealthyAt < Math.max(0, POLICY.monitorMaximumAgeMs)) return;
    const fast = await desktop.macroSignature?.(layout.monitorRect.x, layout.monitorRect.y, layout.monitorRect.width, layout.monitorRect.height);
    if (!fast?.ok || !fast.samples?.length) {
      if (fast?.error === 'game_not_foreground') onForegroundLost(fast.error);
      throw new Error(`창고 화면 유지 확인에 실패했습니다: ${fast?.error ?? 'unknown'}`);
    }
    this.lastFastScore = compareMonitorSignatures(this.baseline, fast.samples);
    if (this.lastFastScore >= POLICY.monitorMinimumScore) {
      this.lastHealthyAt = Date.now();
      return;
    }
    log(`창고 화면이 바뀐 것 같아 다시 확인합니다(빠른 점수 ${this.lastFastScore}).`);
    let failures = 0;
    while (true) {
      checkStop();
      const frame = await this.evaluateFrame();
      if (frame.health.passed && frame.pageConfirmed && !frame.header.wrongCategory) {
        this.baseline = frame.headerSignature.slice();
        this.lastHealthyAt = Date.now();
        log(`창고 화면 유지 확인: 격자 ${frame.structure.gridStructureScore} · 패널 ${frame.structure.layoutScore}`);
        return;
      }
      failures += 1;
      if (failures >= Math.max(1, POLICY.monitorFailureFrames)) {
        throw new Error(
          '스캔 중 드라이브 디스크 창고 화면을 더 이상 확인할 수 없어 다음 입력 전에 중지했습니다. 게임 창을 가리거나 화면을 바꾸지 말고 드라이브 디스크 창고에서 다시 시도하세요.',
        );
      }
      await sleep(POLICY.monitorPollMs);
    }
  }

  /** Scanner의 ResetListToTopAsync처럼 스크롤바 맨 위 색과 손잡이 위치를 확인하며 목록을 올린다. */
  async resetToTop(): Promise<TopResetResult> {
    const { desktop, layout, checkStop, onForegroundLost } = this.deps;
    const strip = this.scrollbarStrip();
    const topPoint = scalePoint(SCAN_PROFILE.points.scrollBarTop, layout.clientWidth, layout.clientHeight);
    const wheelPoint = scalePoint(SCAN_PROFILE.points.listWheelArea, layout.clientWidth, layout.clientHeight);
    const result = await runTopResetCoordinator({
      checkStop,
      delay: sleep,
      beforeInput: () => this.ensureHealthy(true),
      expectedColor: SCAN_PROFILE.colors.scrollBar,
      tolerance: SCAN_PROFILE.colorTolerance,
      maximumWheelTicks: SCAN_PROFILE.resetToTopWheelTicks,
      batchSettleMs: 160,
      probeSampleDelayMs: 40,
      fallbackSettleMs: Math.max(160, SCAN_PROFILE.clickDelayMs),
      captureTopPixel: async () => {
        const pixel = await desktop.macroPixel?.(topPoint.x, topPoint.y);
        if (!pixel?.ok) {
          if (pixel?.error === 'game_not_foreground') onForegroundLost(pixel.error);
          throw new Error(`스크롤바 맨 위를 확인하지 못했습니다: ${pixel?.error ?? 'unknown'}`);
        }
        return [pixel.r ?? 0, pixel.g ?? 0, pixel.b ?? 0] as const;
      },
      confirmTopPosition: async () => {
        const thumb = await this.captureScrollbarThumb();
        return scrollbarAtTop(thumb, strip.topY);
      },
      wheelUp: async (ticks) => {
        const wheel = await desktop.macroWheel?.(wheelPoint.x, wheelPoint.y, 120, ticks, SCAN_PROFILE.resetToTopWheelDelayMs);
        if (!wheel?.ok) onForegroundLost(wheel?.error);
      },
      clickTop: async () => {
        // Scanner처럼 손잡이가 보이면 맨 위까지 끌고, 손잡이가 없을 때만 스크롤바 위쪽을 누른다.
        const thumb = await this.captureScrollbarThumb();
        if (thumb.found && desktop.macroDrag) {
          const targetY = scrollbarTopCenterY(strip.topY, strip.bottomY, thumb);
          const drag = await desktop.macroDrag(thumb.centerX, thumb.centerY, thumb.centerX, targetY, 160);
          if (!drag?.ok) onForegroundLost(drag?.error);
          return;
        }
        const click = await desktop.macroClick?.(topPoint.x, topPoint.y);
        if (!click?.ok) onForegroundLost(click?.error);
      },
    });
    if (!result.confirmed) {
      throw new Error(
        `드라이브 디스크 목록 맨 위를 확인하지 못했습니다(휠 ${result.wheelTicks}회, 맨 위 조작 ${result.topClicks}회). 클릭·스크롤을 더 진행하지 않았습니다.`,
      );
    }
    // 다음 입력 전에 제목 영역을 새로 확인하게 한다.
    this.lastHealthyAt = 0;
    return result;
  }
}
