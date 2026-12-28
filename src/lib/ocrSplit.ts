/**
 * 디스크 OCR 분업.
 *
 * - 한글(디스크 이름·주옵션 이름·부옵션 이름)은 PaddleOCR이 읽는다.
 * - 숫자(디스크 번호·레벨·주옵션 수치·부옵션 수치)는 Tesseract가 읽는다.
 *
 * 각 좌표 영역을 왼쪽(이름)과 오른쪽(수치)으로 나눠 서로 다른 엔진에 준다.
 * 이름 칸에 붙은 '+1'(강화 횟수)은 Paddle 결과에서 먼저 찾는다.
 * 이름이 흐리면 Tesseract가 왼쪽 칸만 다시 읽어 '+N'만 꺼낸다.
 * '+1'은 '9.6%'보다 짧아서 더 안정적으로 읽히기 때문이다.
 * 수치가 흔들렸을 때는 '+N'으로 값을 계산하고, 그 외에는 읽은 수치를 보정해 쓴다.
 */
import { SLOT_MAIN_STATS, SUBSTATS, mainStatLabel, substatLabel, substatMeta } from './defs';
import { MAIN_STAT_MAX, mainStatAtLevel } from './damageImport';
import { STAT_RULES } from './validation/statRules';
import { validateStatValue } from './validation/statValidator';
import {
  PCT_FLAT_PAIRS,
  matchName,
  parseOcrText,
  type NameMatchOptions,
  type ParsedRow,
  type ParseResult,
  type PctFlatId,
} from './ocr';
import {
  collectAllowedNumberCandidates,
  correctAllowedNumber,
  normalizeOcrNumberText,
  parseOcrNumberText,
  pickClosestNumber,
  type AllowedNumberReading,
} from './ocrCorrect';
import { lookupOcrCorrection } from './ocrCorrections';
import {
  SCREEN_OCR_CROPS,
  getOcrBaseResolution,
  getOcrSplit,
  getScreenOcrCrops,
  type OcrCrop,
} from './ocrLayout';
import { SET_CATALOG, findSetByName, findSetByNameFuzzy } from './catalog';
import { recognizeParsed, type RecognitionSource, type RecognizedDisk } from './recognition';
import type { DiskState, MainStatId, SubstatId } from './types';

export type OcrEngine = 'paddle' | 'tesseract';
export type OcrPartKind = 'name' | 'value' | 'full';

export interface OcrPart {
  /** 'sub1:name'처럼 영역과 조각을 합친 id. */
  id: string;
  cropId: OcrCrop['id'];
  kind: OcrPartKind;
  engine: OcrEngine;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 보조 조각. 첫 읽기가 실패했을 때만 쓴다. */
  backup?: boolean;
}

interface PartSpec {
  id: OcrCrop['id'];
  engine: OcrEngine;
  /** 값이 있으면 이름/수치로 나눈다. */
  nameShare?: number;
  /** 첫 읽기가 실패했을 때만 읽는 보조 조각. */
  backup?: boolean;
  /** 보조 조각이 볼 곳. 이름(왼쪽), 수치(줄 전체), 수치 조각(오른쪽만). */
  target?: 'name' | 'value' | 'valuePart';
}

/**
 * 기본 분업. 숫자 영역(번호·레벨)은 Tesseract가, 이름은 PaddleOCR이 맡는다.
 * 나누는 위치는 설정에서 바꿀 수 있다.
 */
const PART_SPECS: PartSpec[] = [
  { id: 'setName', engine: 'paddle' },
  { id: 'slot', engine: 'tesseract' },
  { id: 'level', engine: 'tesseract' },
  { id: 'mainName', engine: 'paddle', nameShare: 1 },
  { id: 'sub1', engine: 'paddle', nameShare: 1 },
  { id: 'sub2', engine: 'paddle', nameShare: 1 },
  { id: 'sub3', engine: 'paddle', nameShare: 1 },
  { id: 'sub4', engine: 'paddle', nameShare: 1 },
  // 첫 읽기 실패용 보조 조각. 평소에는 엔진을 돌리지 않는다.
  { id: 'slot', engine: 'paddle', backup: true },
  { id: 'level', engine: 'paddle', backup: true },
  { id: 'sub1', engine: 'tesseract', nameShare: 1, backup: true },
  { id: 'sub2', engine: 'tesseract', nameShare: 1, backup: true },
  { id: 'sub3', engine: 'tesseract', nameShare: 1, backup: true },
  { id: 'sub4', engine: 'tesseract', nameShare: 1, backup: true },
  // Tesseract가 한 자리 숫자를 잘못 읽을 때 Paddle로 수치 조각만 다시 본다.
  { id: 'sub1', engine: 'paddle', nameShare: 1, backup: true, target: 'valuePart' },
  { id: 'sub2', engine: 'paddle', nameShare: 1, backup: true, target: 'valuePart' },
  { id: 'sub3', engine: 'paddle', nameShare: 1, backup: true, target: 'valuePart' },
  { id: 'sub4', engine: 'paddle', nameShare: 1, backup: true, target: 'valuePart' },
  // 이름을 잘못 읽었을 때 왼쪽 조각에서 '+N'만 다시 읽는다. 9.6%보다 짧고 쉽다.
  { id: 'sub1', engine: 'tesseract', nameShare: 1, backup: true, target: 'name' },
  { id: 'sub2', engine: 'tesseract', nameShare: 1, backup: true, target: 'name' },
  { id: 'sub3', engine: 'tesseract', nameShare: 1, backup: true, target: 'name' },
  { id: 'sub4', engine: 'tesseract', nameShare: 1, backup: true, target: 'name' },
];

/** 지금 설정된 좌표에서 엔진별 조각 목록을 만든다. */
export function buildOcrParts(crops: OcrCrop[] = SCREEN_OCR_CROPS, forceTesseract = false): OcrPart[] {
  const split = getOcrSplit();
  const out: OcrPart[] = [];
  for (const spec of PART_SPECS) {
    const crop = crops.find((c) => c.id === spec.id);
    if (!crop) continue;
    if (spec.nameShare == null) {
      // 이름/수치를 나누지 않는 영역.
      out.push({
        id: `${spec.id}:${spec.backup ? 'backup' : 'full'}`,
        cropId: spec.id,
        kind: 'full',
        engine: spec.engine,
        label: crop.label,
        x: crop.x,
        y: crop.y,
        w: crop.w,
        h: crop.h,
        backup: spec.backup,
      });
      continue;
    }
    const share = spec.id === 'mainName' ? split.mainShare : split.subShare;
    if (spec.backup) {
      if (spec.target === 'valuePart') {
        // 수치 조각(오른쪽)만 Paddle로 다시 읽는다.
        out.push({
          id: `${spec.id}:valuePaddle`,
          cropId: spec.id,
          kind: 'value',
          engine: spec.engine,
          label: `${crop.label} 수치(Paddle)`,
          x: crop.x + crop.w * share,
          y: crop.y,
          w: crop.w * (1 - share),
          h: crop.h,
          backup: true,
        });
        continue;
      }
      if (spec.target === 'name') {
        // 왼쪽 조각에서 '+N'만 읽는다. 음수 부호·숫자만 남긴다.
        out.push({
          id: `${spec.id}:rolls`,
          cropId: spec.id,
          kind: 'name',
          engine: spec.engine,
          label: `${crop.label} +N`,
          x: crop.x,
          y: crop.y,
          w: crop.w * share,
          h: crop.h,
          backup: true,
        });
        continue;
      }
      // 수치 보조 조각은 줄 전체를 준다. 오른쪽 끝 숫자를 고른다.
      out.push({
        id: `${spec.id}:valueFull`,
        cropId: spec.id,
        kind: 'value',
        engine: spec.engine,
        label: `${crop.label} 수치(전체)`,
        x: crop.x,
        y: crop.y,
        w: crop.w,
        h: crop.h,
        backup: true,
      });
      continue;
    }
    out.push({
      id: `${spec.id}:name`,
      cropId: spec.id,
      kind: 'name',
      engine: 'paddle',
      label: `${crop.label} 이름`,
      x: crop.x,
      y: crop.y,
      w: crop.w * share,
      h: crop.h,
    });
    out.push({
      id: `${spec.id}:value`,
      cropId: spec.id,
      kind: 'value',
      engine: 'tesseract',
      label: `${crop.label} 수치`,
      x: crop.x + crop.w * share,
      y: crop.y,
      w: crop.w * (1 - share),
      h: crop.h,
    });
  }
  if (forceTesseract) {
    return out.map((part) => ({ ...part, engine: 'tesseract' as OcrEngine }));
  }
  return out;
}

export interface OcrDivisionRow {
  area: string;
  role: string;
}

/**
 * 실제 조각 설정에서 분담표를 만든다. 설정 화면에 보여 주기 때문에
 * 표와 실제 동작이 어긋나지 않는다. px는 지금 기준 해상도 값이다.
 */
export function describeOcrDivision(crops: OcrCrop[] = getScreenOcrCrops()): OcrDivisionRow[] {
  const split = getOcrSplit();
  const base = getOcrBaseResolution();
  const px = (ratio: number) => Math.max(1, Math.round(ratio * base.width));
  const pct = (share: number) => `${Math.round(share * 100)}%`;
  const find = (id: OcrCrop['id']): OcrCrop =>
    crops.find((c) => c.id === id) ?? SCREEN_OCR_CROPS.find((c) => c.id === id) ?? crops[0];

  const rows: OcrDivisionRow[] = [];
  const name = find('setName');
  rows.push({ area: `${name.label} · ${px(name.w)}px`, role: 'PaddleOCR · 칸 전체' });
  for (const id of ['slot', 'level'] as const) {
    const crop = find(id);
    rows.push({ area: `${crop.label} · ${px(crop.w)}px`, role: 'Tesseract · 칸 전체 · 실패 시 Paddle' });
  }
  const main = find('mainName');
  rows.push({
    area: main.label,
    role: `PaddleOCR 이름 ${pct(split.mainShare)} ${px(main.w * split.mainShare)}px · Tesseract 수치 ${pct(1 - split.mainShare)} ${px(main.w * (1 - split.mainShare))}px`,
  });
  for (const id of ['sub1', 'sub2', 'sub3', 'sub4'] as const) {
    const crop = find(id);
    rows.push({
      area: crop.label,
      role: `PaddleOCR 이름 ${pct(split.subShare)} ${px(crop.w * split.subShare)}px · Tesseract 수치 ${pct(1 - split.subShare)} ${px(crop.w * (1 - split.subShare))}px · +N은 왼쪽에서`,
    });
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* 글자 읽기                                                           */
/* ------------------------------------------------------------------ */

export interface NameReading {
  id: SubstatId | MainStatId;
  isSub: boolean;
  label: string;
  score: number;
  /** 이름 옆에 붙은 '+1'. 강화 횟수 참고 값이다. */
  rollHint: number | null;
  /** OCR이 잘못 읽은 이름을 표준 이름으로 보정했을 때의 읽은 글자. */
  correctedFrom?: string;
  /** 보정 전 자모 유사도(0~1). */
  similarity?: number;
}

/**
 * 이름 조각에서 옵션 이름과 '+N'을 읽는다. 숫자 수치는 쓰지 않는다.
 * opts.kind로 주옵션/부옵션 이름 후보를 좁히면 PaddleOCR 오인식을 더 잘 고친다.
 */
export function readNamePart(text: string, opts: NameMatchOptions = {}): NameReading | null {
  const cleaned = text.replace(/[|丨]/g, ' ').trim();
  if (!cleaned) return null;
  // PaddleOCR은 이름을 여러 줄로 돌려줄 때가 있다. 줄마다 시도해 가장 잘 맞는 이름을 쓴다.
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const candidates = lines.length > 1 ? [cleaned, ...lines] : [cleaned];
  let best: ReturnType<typeof matchName> = null;
  for (const line of candidates) {
    const match = matchName(line, opts);
    if (match && (!best || match.score > best.score)) best = match;
  }
  if (!best) return null;
  const match = best;
  const isSub = SUBSTATS.some((s) => s.id === match.id);
  // '+N'은 이름 줄에 붙거나 따로 한 줄로 올 수 있어 원문 전체에서 찾는다.
  const roll = cleaned.match(/\+\s*([1-5])(?![\d.])/);
  return {
    id: match.id,
    isSub,
    label: isSub
      ? substatLabel(match.id as SubstatId)
      : mainStatLabel(match.id as MainStatId),
    score: match.score,
    rollHint: roll ? Number(roll[1]) : null,
    correctedFrom: match.correctedFrom,
    similarity: match.similarity,
  };
}

/** 수치 조각에서 숫자를 읽는다(Tesseract 숫자 보정 공통 규칙 사용). 단위(%)는 옵션 종류를 따른다. */
export function readNumberPart(text: string): { value: number; hasPercent: boolean; leadingZero: boolean } | null {
  const parsed = parseOcrNumberText(text);
  if (!parsed || parsed.value <= 0) return null;
  return { value: parsed.value, hasPercent: parsed.hasPercent, leadingZero: parsed.leadingZero };
}

export interface AlignedValue {
  value: number;
  rolls: number;
  /** 실제 롤 값으로 고쳤는지. */
  corrected: boolean;
  valid: boolean;
  note: string;
}

/**
 * 이름 조각을 더 읽을지 판단한다.
 * 확실한 이름이 나왔거나 두 장이 같은 옵션을 가리키면 다음 장을 생략한다.
 */
export function nameReadEnough(texts: string[], precise: boolean, opts: NameMatchOptions = {}): boolean {
  const last = texts[texts.length - 1] ?? '';
  if (!last) return false;
  if (!precise) return true;
  const parsed = readNamePart(last, opts);
  if (!parsed) return texts.length >= 4;
  if (parsed.score >= 0.88) return true;
  const ids = texts.map((t) => readNamePart(t, opts)?.id).filter(Boolean) as string[];
  return (ids.length >= 2 && ids.every((id) => id === ids[0])) || texts.length >= 4;
}

/** 수치 조각을 더 읽을지 판단한다. 두 장 이상이 같은 숫자면 다음 장을 생략한다. */
export function valueReadEnough(texts: string[], precise: boolean): boolean {
  const last = texts[texts.length - 1] ?? '';
  if (!last) return false;
  if (!precise) return true;
  // 표기가 달라도 같은 숫자로 보정되면 같은 값으로 센다. 세 장이 모두 다르면 네 번째까지 본다.
  if (texts.length >= 2) {
    const counts = new Map<string, number>();
    for (const text of texts) {
      const key = normalizeOcrNumberText(text) || text.trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (Math.max(...counts.values()) >= 2) return true;
  }
  return texts.length >= 4;
}

/**
 * 왼쪽 조각에서 읽은 글자에서 '+N'의 숫자만 꺼낸다.
 * 부옵션 강화 횟수는 1~5뿐이다. 범위를 벗어나거나 자릿수가 여러 개면 버린다.
 */
export function readRollCount(text: string): number | null {
  const parsed = parseOcrNumberText(text);
  if (!parsed || !Number.isInteger(parsed.value) || parsed.value < 1 || parsed.value > 5) return null;
  return parsed.value;
}

/**
 * 왼쪽 조각을 Tesseract로 다시 읽은 강화 횟수 후보.
 * 이름 글자를 숫자로 잘못 읽은 잡음과 구분하려고 '+N' 표시가 있는 것만 쓴다.
 * 예: '+1', '4 +2' → 값. '8 1', '4', '+%' → null.
 */
export function readStripRollHint(text: string): number | null {
  for (const match of text.matchAll(/[+＋]\s*([0-9lISs])(?![0-9A-Za-z])/g)) {
    const n = readRollCount(`+${match[1]}`);
    if (n != null) return n;
  }
  return null;
}

/** '+N'에서 실제 부옵션 값을 계산한다. 첫 등장이 1롤이므로 (N+1)배다. */
export function impliedSubstatValue(id: SubstatId, rolls: number): number {
  const rule = STAT_RULES[id];
  const base = rule?.baseValue ?? substatMeta(id).roll;
  const factor = Math.max(1, Math.min(6, rolls + 1));
  return rule?.kind === 'percent' ? Math.round(base * factor * 10) / 10 : Math.round(base * factor);
}

/**
 * 부옵션 수치를 실제로 나올 수 있는 값에 맞춘다.
 * 예: 9.0% → 9.6%(치명타 피해 2롤), 96 → 9.6. 수치가 없으면 '+N'으로 계산한다.
 * preferRolls가 참이고 수치가 흔들렸다면 '+N'으로 계산한 값을 쓴다.
 */
export function alignSubstatValue(
  id: SubstatId,
  read: { value: number; text?: string } | null,
  rollHint: number | null,
  preferRolls = false,
): AlignedValue {
  // 강화 횟수는 1~5뿐이다. 범위를 벗어난 힌트는 무시한다.
  if (rollHint != null && (!Number.isInteger(rollHint) || rollHint < 1 || rollHint > 5)) rollHint = null;
  const rule = STAT_RULES[id];
  const base = rule?.baseValue ?? substatMeta(id).roll;
  const possible = rule?.possibleValues ?? [];
  const max = possible.length ? possible[possible.length - 1] : base * 6;
  const tolerance = rule?.kind === 'percent' ? 0.9 : 3;

  if (read == null) {
    if (rollHint == null) return { value: 0, rolls: 0, corrected: false, valid: false, note: '수치를 읽지 못했습니다' };
    const value = impliedSubstatValue(id, rollHint);
    return { value, rolls: rollHint, corrected: true, valid: true, note: `수치를 못 읽어 '+${rollHint}'로 계산` };
  }

  // 사용자가 이전에 같은 원문 수치를 다른 롤 수로 고쳤으면 그 기록을 먼저 쓴다.
  if (read.text) {
    const learned = lookupOcrCorrection('subValue', read.text, id);
    if (learned != null && /^[0-5]$/.test(learned.trim())) {
      const learnedRolls = Number(learned);
      const learnedValue = impliedSubstatValue(id, learnedRolls);
      if (validateStatValue(id, learnedValue, rule?.kind === 'percent').status === 'VALID') {
        return {
          value: learnedValue,
          rolls: learnedRolls,
          corrected: true,
          valid: true,
          note: `로컬 보정 기록으로 '${read.text}'를 ${learnedValue}로 보정`,
        };
      }
    }
  }

  let value = read.value;
  let note = '';
  let corrected = false;
  // 소수점을 놓친 값(96 → 9.6)을 먼저 되돌린다.
  while (value > max * 1.02 && value / 10 >= 0.1) {
    value /= 10;
    corrected = true;
  }
  // 실제로 나올 수 있는 롤 값(1~6롤) 중 읽은 글자 모양과 가장 가까운 값으로 맞춘다.
  const snapTolerance = tolerance + base * 0.3;
  const nearest = pickClosestNumber(value, possible.length ? possible : [value], {
    rawText: read.text,
    tolerance: snapTolerance,
  }).value;
  if (Math.abs(nearest - value) <= snapTolerance) {
    if (Math.abs(nearest - value) > 0.001) {
      corrected = true;
      note = `${read.value}${rule?.kind === 'percent' ? '%' : ''}처럼 읽어 ${nearest}로 보정`;
    }
    value = nearest;
  }
  const rolls = Math.max(0, Math.min(5, Math.round(value / base) - 1));
  if (rollHint != null && rollHint !== rolls) {
    const implied = impliedSubstatValue(id, rollHint);
    const impliedValid = validateStatValue(id, implied, rule?.kind === 'percent').status === 'VALID';
    if (preferRolls && corrected && impliedValid) {
      // 수치를 정확히 읽지 못했다면 짧고 선명한 '+N'을 믿는다.
      return {
        value: implied,
        rolls: rollHint,
        corrected: true,
        valid: true,
        note: `수치 ${read.value} 대신 '+${rollHint}'로 ${implied} 계산`,
      };
    }
    note = `${note ? `${note} · ` : ''}'+${rollHint}'와 수치가 달라 수치를 따름`;
  }
  const valid = validateStatValue(id, value, rule?.kind === 'percent').status === 'VALID';
  if (!valid && rollHint != null) {
    // 읽은 수치가 그 옵션에 나올 수 없는 값이면 '+N'으로 다시 계산한다.
    const implied = impliedSubstatValue(id, rollHint);
    if (validateStatValue(id, implied, rule?.kind === 'percent').status === 'VALID') {
      return {
        value: implied,
        rolls: rollHint,
        corrected: true,
        valid: true,
        note: `수치 ${read.value}이(가) 맞지 않아 '+${rollHint}'로 ${implied} 계산`,
      };
    }
  }
  return { value, rolls, corrected: corrected || !valid, valid, note };
}

/** 주옵션 종류별 고정 수치(+15 기준). 디스크 주옵션은 종류가 같으면 값도 같다. */
export function fixedMainValue(id: MainStatId): number | null {
  const max = MAIN_STAT_MAX[id];
  return max != null && max > 0 ? max : null;
}

const FLAT_MAIN: MainStatId[] = ['hpFlat', 'atkFlat', 'defFlat', 'anomalyMastery'];
const isPercentMain = (id: MainStatId): boolean => !FLAT_MAIN.includes(id);

export interface AlignedMainValue {
  value: number;
  corrected: boolean;
  valid: boolean;
  note: string;
}

/** 디스크 강화 레벨로 실제 나올 수 있는 레벨(3레벨 단위). */
export const DISK_LEVEL_VALUES = [0, 3, 6, 9, 12, 15];
export const DISK_SLOT_VALUES = [1, 2, 3, 4, 5, 6];

/**
 * Tesseract가 읽은 주옵션 수치를 주옵션 종류·레벨에서 나올 수 있는 값에 맞춘다.
 * 예: 치명타 피해 +15는 48%, +0은 12%다. 수치를 못 읽어도 레벨을 알면 바로 계산한다.
 */
export function alignMainValue(
  id: MainStatId,
  level: number | null,
  read: { value: number; text?: string } | null,
): AlignedMainValue {
  const max = MAIN_STAT_MAX[id] ?? 0;
  if (!(max > 0)) return { value: read?.value ?? 0, corrected: false, valid: false, note: '' };
  const levels = level != null && DISK_LEVEL_VALUES.includes(level) ? [level] : DISK_LEVEL_VALUES;
  const candidates = Array.from(
    new Set(levels.map((l) => Math.round(mainStatAtLevel(max, l) * 10) / 10)),
  );
  const unit = FLAT_MAIN.includes(id) ? '' : '%';
  if (!read) {
    if (levels.length === 1) {
      return {
        value: candidates[0],
        corrected: true,
        valid: true,
        note: `수치를 못 읽어 +${level} 기준 ${candidates[0]}${unit} 적용`,
      };
    }
    return { value: 0, corrected: false, valid: false, note: '주옵션 수치를 읽지 못했습니다' };
  }
  const tolerance = (FLAT_MAIN.includes(id) ? 3 : 0.9) + max * 0.01;
  let value = read.value;
  let corrected = false;
  // 소수점을 놓친 값(480 → 48)을 먼저 되돌린다.
  const maxCandidate = Math.max(...candidates);
  while (value > maxCandidate * 1.05 && value / 10 >= 0.1) {
    value /= 10;
    corrected = true;
  }
  const choice = pickClosestNumber(value, candidates, { rawText: read.text, tolerance });
  const diff = Math.abs(choice.value - value);
  if (diff <= tolerance) {
    const changed = diff > 0.001 || corrected;
    return {
      value: choice.value,
      corrected: changed,
      valid: true,
      note: changed ? `주옵션 수치 ${read.value}${unit}를 ${choice.value}${unit}로 보정` : '',
    };
  }
  return { value, corrected: false, valid: false, note: '' };
}

/**
 * 주옵션 수치 후보 여러 개 중 주옵션·레벨에서 실제로 나올 수 있는 값을 고른다.
 * 예: 치명타 피해 +15 후보 ['4.8%', '48%'] → 48%.
 */
export function chooseMainValueText(
  texts: string[],
  opts: { id?: MainStatId | null; level?: number | null } = {},
): string {
  const items: { text: string; read: NonNullable<ReturnType<typeof readNumberPart>>; key: string }[] = [];
  const seen = new Set<string>();
  for (const raw of texts) {
    const text = raw.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    const read = readNumberPart(text);
    if (!read) continue;
    items.push({ text, read, key: normalizeOcrNumberText(text) || text });
  }
  if (!items.length) return texts.find((text) => text.trim())?.trim() ?? '';
  const votes = new Map<string, number>();
  for (const item of items) votes.set(item.key, (votes.get(item.key) ?? 0) + 1);
  let best = items[0];
  let bestScore = -Infinity;
  for (const item of items) {
    let score = (votes.get(item.key) ?? 0) + 0.1;
    if (opts.id) {
      const aligned = alignMainValue(opts.id, opts.level ?? null, { ...item.read, text: item.text });
      if (aligned.valid) score += aligned.corrected ? 1.8 : 3;
      else score -= 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best.text;
}

function learnedAllowedReading(
  kind: 'slot' | 'level',
  text: string,
  allowed: number[],
): AllowedNumberReading | null {
  if (!text.trim()) return null;
  const learned = lookupOcrCorrection(kind, text);
  if (learned == null || !/^\d+$/.test(learned.trim())) return null;
  const value = Number(learned);
  if (!allowed.includes(value)) return null;
  return { value, corrected: true, raw: text.normalize('NFKC').trim() };
}

/** Tesseract가 읽은 디스크 번호를 1~6 중 하나로 보정한다. */
export function readSlotPart(text: string): AllowedNumberReading | null {
  return learnedAllowedReading('slot', text, DISK_SLOT_VALUES) ?? correctAllowedNumber(text, DISK_SLOT_VALUES);
}

/** Tesseract가 읽은 강화 레벨을 0/3/6/9/12/15 중 하나로 보정한다. */
export function readLevelPart(text: string): AllowedNumberReading | null {
  return learnedAllowedReading('level', text, DISK_LEVEL_VALUES) ?? correctAllowedNumber(text, DISK_LEVEL_VALUES);
}

/**
 * 줄 전체에서 마지막 숫자를 꺼낸다. 수치는 오른쪽 끝에 있기 때문에
 * 앞에 '+1'이 붙어도 마지막 숫자가 실제 값이다.
 */
export function readLastNumberText(text: string): string {
  const cleaned = text
    .normalize('NFKC')
    .replace(/\d{1,3}(?:,\d{3})+(?!\d)/g, (m) => m.replace(/,/g, ''))
    .replace(/,/g, '.')
    .replace(/[^\d.]+/g, ' ');
  const matches = cleaned.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return '';
  return matches[matches.length - 1];
}


/* ------------------------------------------------------------------ */
/* 후보 고르기 (이름 + 수치 교차 검증)                                 */
/* ------------------------------------------------------------------ */

/**
 * '공격력'처럼 %가 빠진 이름을 슬롯과 수치 단위로 % 옵션/고정 옵션에 맞춘다.
 * 4·6번 슬롯에는 공격력%/HP%/방어력%만, 1~3번 슬롯에는 고정 수치만 올 수 있다.
 */
export function mainIdForValue(
  id: MainStatId,
  slot: number | null,
  value: { value: number; hasPercent: boolean } | null,
): MainStatId | null {
  const pair = PCT_FLAT_PAIRS.find((p) => p.includes(id as PctFlatId));
  if (!pair) return id;
  const other = pair[0] === id ? pair[1] : pair[0];
  const allowed = slot != null ? SLOT_MAIN_STATS[slot] ?? [] : [];
  const idAllowed = allowed.length === 0 || allowed.includes(id);
  const otherAllowed = allowed.length === 0 || allowed.includes(other);
  if (!idAllowed && otherAllowed) return other;
  if (idAllowed && !otherAllowed) return id;
  // 슬롯을 모르면 수치로 %/고정을 가른다. 근거가 없으면 정하지 않는다(null).
  // '공격력'처럼 % 표시가 없는 이름을 수치 없이 고정값으로 단정하면 2번으로 잘못 추정한다.
  if (slot == null) {
    if (!value) return null;
    const otherIsPct = !FLAT_MAIN.includes(other);
    const pct = otherIsPct ? other : id;
    const flat = otherIsPct ? id : other;
    if (value.hasPercent) return pct;
    const maxPct = MAIN_STAT_MAX[pct] ?? 0;
    const maxFlat = MAIN_STAT_MAX[flat] ?? 0;
    const fitsFlat = maxFlat > 0 && value.value <= maxFlat * 1.1;
    const fitsPct = maxPct > 0 && value.value <= maxPct * 1.1;
    // % 기호가 없어도 퍼센트 최대값 안이면 %일 수 있다(예: 30 = 30%). 둘 다 되면 정하지 않는다.
    if (fitsFlat && !fitsPct) return flat;
    return null;
  }
  if (value) {
    const otherIsPct = !FLAT_MAIN.includes(other);
    const idIsPct = !FLAT_MAIN.includes(id);
    const otherUnit = value.hasPercent === otherIsPct;
    const idUnit = value.hasPercent === idIsPct;
    if (otherUnit && !idUnit) return other;
    if (idUnit && !otherUnit) return id;
    const maxId = MAIN_STAT_MAX[id] ?? 0;
    const maxOther = MAIN_STAT_MAX[other] ?? 0;
    const fitsId = value.value <= maxId * 1.1;
    const fitsOther = value.value <= maxOther * 1.1;
    if (!fitsId && fitsOther) return other;
  }
  return id;
}

export interface MainNameChoice {
  name: string;
  reading: NameReading;
  score: number;
  /** 슬롯·수치 제약으로 탈락한 다른 주옵션 후보. */
  alternatives: { id: MainStatId; score: number }[];
}

/**
 * 주옵션 이름 후보(여러 장·두 엔진) 중 슬롯과 수치에 가장 맞는 것을 고른다.
 * '치명타 확률'을 '치명타 피해'로 잘못 읽은 경우처럼 후보가 갈리면
 * 슬롯 제한과 주옵션 수치 최대값으로 가려낸다.
 */
export function chooseMainName(
  nameTexts: string[],
  opts: { slot?: number | null; valueTexts?: string[] } = {},
): MainNameChoice | null {
  const slot = opts.slot ?? null;
  const allowed = slot != null ? SLOT_MAIN_STATS[slot] ?? [] : [];
  const values = (opts.valueTexts ?? [])
    .map((text) => readNumberPart(text))
    .filter((v): v is NonNullable<ReturnType<typeof readNumberPart>> => v != null);
  let best: Omit<MainNameChoice, 'alternatives'> | null = null;
  const scored = new Map<MainStatId, number>();
  const seenTexts = new Set<string>();
  for (const rawText of nameTexts) {
    const text = rawText.trim();
    if (!text || seenTexts.has(text)) continue;
    seenTexts.add(text);
    const base = readNamePart(text, { kind: 'main', slot });
    if (!base) continue;
    const baseId = base.id as MainStatId;
    const candidateIds: MainStatId[] = [baseId];
    const pair = PCT_FLAT_PAIRS.find((p) => p.includes(baseId as PctFlatId));
    if (pair) {
      const other = pair[0] === baseId ? pair[1] : pair[0];
      if (!candidateIds.includes(other)) candidateIds.push(other);
    }
    for (const id of candidateIds) {
      const max = MAIN_STAT_MAX[id];
      // 주옵션으로 나올 수 없는 옵션(관통 수치 등)은 제외한다.
      if (max == null || max <= 0) continue;
      let score = base.score;
      if (id !== baseId) score -= 0.05;
      if (allowed.length) score += allowed.includes(id) ? 0.45 : -0.6;
      if (values.length) {
        const expectsPct = !FLAT_MAIN.includes(id);
        if (values.some((v) => v.hasPercent === expectsPct)) score += 0.22;
        else score -= 0.08;
        if (values.some((v) => v.value <= max * 1.1 && v.value >= max * 0.15)) score += 0.2;
        else if (values.every((v) => v.value > max * 1.1)) score -= 0.25;
      }
      const prevScore = scored.get(id);
      if (prevScore == null || score > prevScore) scored.set(id, score);
      if (!best || score > best.score) {
        best = {
          name: text,
          reading: {
            ...base,
            id,
            label: mainStatLabel(id),
            isSub: SUBSTATS.some((s) => s.id === id),
          },
          score,
        };
      }
    }
  }
  if (!best) return null;
  const chosenId = best.reading.id as MainStatId;
  const alternatives = [...scored.entries()]
    .filter(([id]) => id !== chosenId)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id, score]) => ({ id, score }));
  return { ...best, alternatives };
}

export interface NumberCandidateAlternative {
  value: number;
  votes: number;
  corrected: boolean;
}

export interface NumberCandidateChoice {
  value: number;
  raw: string;
  corrected: boolean;
  votes: number;
  /** 다른 번호·레벨 후보. 제약 조건으로 하나를 고르기 전 후보를 보존한다. */
  alternatives: NumberCandidateAlternative[];
  uncertain: boolean;
}

function allowedChoiceFromGroups(
  groups: ReturnType<typeof collectAllowedNumberCandidates>,
  read: (text: string) => AllowedNumberReading | null,
  scoreOf: (group: ReturnType<typeof collectAllowedNumberCandidates>[number]) => number,
): NumberCandidateChoice | null {
  if (!groups.length) return null;
  const ranked = groups
    .map((group) => ({ group, score: scoreOf(group) }))
    .sort((a, b) => b.score - a.score || b.group.votes - a.group.votes || b.group.exactVotes - a.group.exactVotes);
  const top = ranked[0].group;
  const exactRaw = top.raws.find((raw) => {
    const parsed = read(raw);
    return parsed?.value === top.value && !parsed.corrected;
  });
  const raw = exactRaw ?? top.raws[0] ?? '';
  const chosenRead = raw ? read(raw) : null;
  const alternatives = ranked.slice(1).map(({ group }) => {
    const exact = group.raws.some((candidate) => {
      const parsed = read(candidate);
      return parsed?.value === group.value && !parsed.corrected;
    });
    return { value: group.value, votes: group.votes, corrected: !exact };
  });
  return {
    value: top.value,
    raw,
    corrected: chosenRead?.corrected ?? false,
    votes: top.votes,
    alternatives,
    uncertain: alternatives.length > 0,
  };
}

/**
 * 번호 후보 여러 개를 투표 수와 주옵션 호환성으로 고른다.
 * 주옵션 이름/수치가 있으면 그 슬롯에 올 수 있는 주옵션과 맞는 후보에 점수를 더한다.
 */
export function chooseSlotReading(
  texts: string[],
  opts: { mainTexts?: string[]; mainValueTexts?: string[] } = {},
): NumberCandidateChoice | null {
  const groups = collectAllowedNumberCandidates(texts, DISK_SLOT_VALUES);
  const mainTexts = opts.mainTexts ?? [];
  return allowedChoiceFromGroups(groups, readSlotPart, (group) => {
    let score = group.votes + group.exactVotes * 0.6;
    if (mainTexts.length) {
      const main = chooseMainName(mainTexts, { slot: group.value, valueTexts: opts.mainValueTexts });
      if (main) {
        const allowed = SLOT_MAIN_STATS[group.value] ?? [];
        const id = main.reading.id as MainStatId;
        if (allowed.includes(id)) score += 0.35 + Math.max(0, Math.min(1, main.score)) * 0.35;
        else score -= 0.5;
      }
    }
    return score;
  });
}

function levelRollConsistency(level: number, count: number, totalRolls: number): number {
  const events = Math.max(0, Math.round(level / 3));
  if (count <= 0) return 0;
  if (totalRolls > events) return -0.9;
  if (level === 0) return totalRolls === 0 ? 0.45 : -0.6;
  if (count >= 4 && level >= 3) {
    if (totalRolls === events) return 0.5;
    if (totalRolls === events - 1) return 0.45;
    if (totalRolls === events - 2) return 0.05;
  }
  if (count === 3 && totalRolls === 0 && level <= 3) return 0.4;
  return 0;
}

/**
 * 레벨 후보 여러 개를 투표 수와 부옵션 롤 합계 제약으로 고른다.
 * +15 4줄이면 롤 합계 5, 3줄이면 4처럼 레벨에서 나올 수 있는 범위를 본다.
 */
export function chooseLevelReading(
  texts: string[],
  opts: { totalRolls?: number; substatCount?: number } = {},
): NumberCandidateChoice | null {
  const groups = collectAllowedNumberCandidates(texts, DISK_LEVEL_VALUES);
  const hasConstraint = opts.totalRolls != null && opts.substatCount != null;
  return allowedChoiceFromGroups(groups, readLevelPart, (group) => {
    let score = group.votes + group.exactVotes * 0.6;
    if (hasConstraint) {
      score += levelRollConsistency(group.value, opts.substatCount ?? 0, opts.totalRolls ?? 0);
    }
    return score;
  });
}

export interface SubReadingRow {
  nameTexts: string[];
  valueTexts: string[];
}

export interface ChosenSubReading {
  name: string;
  reading: NameReading | null;
  statId: SubstatId | null;
  value: string;
  aligned: AlignedValue | null;
  score: number;
  /** 같은 줄에서 탈락한 다른 옵션·수치 후보. */
  alternatives: { statId: SubstatId; name: string; value: string; score: number }[];
  /** 이름/수치를 읽지 못해 빈 값이 된 경우에도 원문 OCR을 남긴다. */
  sourceName: string;
  sourceValue: string;
}

interface SubCandidate {
  name: string;
  reading: NameReading;
  statId: SubstatId;
  value: string;
  aligned: AlignedValue;
  score: number;
}

function uniqueTrimmed(texts: string[]): string[] {
  const out: string[] = [];
  for (const raw of texts) {
    const text = raw.trim();
    if (text && !out.includes(text)) out.push(text);
  }
  return out;
}

function subCandidates(row: SubReadingRow, mainStatId: string | null): SubCandidate[] {
  const names = uniqueTrimmed(row.nameTexts);
  const values = uniqueTrimmed(row.valueTexts);
  const valueOptions = values.length ? [...values, ''] : [''];
  const byStat = new Map<string, SubCandidate[]>();
  for (const nameText of names) {
    const reading = readNamePart(nameText, { kind: 'sub' });
    if (!reading || !reading.isSub) continue;
    const baseId = reading.id as SubstatId;
    // 게임 표시는 '공격력 6%'처럼 %를 수치 쪽에만 붙인다. 이름만으로 고정/퍼센트를
    // 가르지 못하므로 같은 이름의 반대 짝(공격력 ↔ 공격력%)도 후보로 넣는다.
    const candidateIds: SubstatId[] = [baseId];
    const pair = PCT_FLAT_PAIRS.find((p) => p.includes(baseId as PctFlatId));
    if (pair) {
      const other = (pair[0] === baseId ? pair[1] : pair[0]) as SubstatId;
      if (!candidateIds.includes(other)) candidateIds.push(other);
    }
    for (const statId of candidateIds) {
      if (mainStatId && statId === mainStatId) continue;
      const rule = STAT_RULES[statId];
      if (!rule) continue;
      const statScore = reading.score - (statId === baseId ? 0 : 0.05);
      for (const valueText of valueOptions) {
        const read = valueText ? readNumberPart(valueText) : null;
        const aligned = alignSubstatValue(
          statId,
          read ? { ...read, text: valueText } : null,
          reading.rollHint,
          false,
        );
        let score = statScore;
        score += aligned.valid ? 0.9 : -0.5;
        if (aligned.valid && !aligned.corrected) score += 0.3;
        if (read) {
          if (read.hasPercent === (rule.kind === 'percent')) score += 0.12;
        } else if (reading.rollHint == null) {
          score -= 0.2;
        }
        if (aligned.valid && reading.rollHint != null && aligned.rolls === reading.rollHint) score += 0.08;
        const list = byStat.get(statId) ?? [];
        const candidate: SubCandidate = {
          name: nameText,
          reading: statId === baseId ? reading : { ...reading, id: statId, label: substatLabel(statId) },
          statId,
          value: valueText,
          aligned,
          score,
        };
        const existing = list.findIndex((item) => item.value === valueText);
        if (existing >= 0) {
          if (score > list[existing].score) list[existing] = candidate;
        } else {
          list.push(candidate);
        }
        list.sort((a, b) => b.score - a.score);
        // 같은 옵션이라도 수치 후보를 두 개까지 남겨 제약 조건과 함께 다시 고르게 한다.
        byStat.set(statId, list.slice(0, 2));
      }
    }
  }
  return [...byStat.values()].flat().sort((a, b) => b.score - a.score);
}

/**
 * 부옵션 줄마다 이름 후보와 수치 후보를 함께 점수화한다.
 * 이름 점수만 보지 않고 그 옵션에서 실제로 나올 수 있는 수치인지, 보정 없이 읽혔는지,
 * '+N'과 맞는지를 같이 본다. 같은 옵션이 두 줄에 겹치면 다른 후보를 골라 중복을 피한다.
 */
export function chooseSubReadings(
  rows: SubReadingRow[],
  opts: { mainStatId?: string | null; level?: number | null } = {},
): ChosenSubReading[] {
  const mainStatId = opts.mainStatId ?? null;
  const level = opts.level ?? null;
  const candidatesByRow = rows.map((row) => subCandidates(row, mainStatId));
  const picked: (SubCandidate | null)[] = new Array(rows.length).fill(null);
  const bestPicked: (SubCandidate | null)[] = new Array(rows.length).fill(null);
  let bestScore = -Infinity;
  const used = new Set<string>();
  const perRowLimit = 6;
  const search = (index: number, score: number, rollSum: number) => {
    if (index === rows.length) {
      let adjusted = score;
      if (level != null) {
        const count = picked.reduce<number>((n, candidate) => n + (candidate ? 1 : 0), 0);
        adjusted += levelRollConsistency(level, count, rollSum);
      }
      if (adjusted > bestScore) {
        bestScore = adjusted;
        for (let i = 0; i < rows.length; i += 1) bestPicked[i] = picked[i];
      }
      return;
    }
    picked[index] = null;
    search(index + 1, score, rollSum);
    for (const candidate of candidatesByRow[index].slice(0, perRowLimit)) {
      if (used.has(candidate.statId)) continue;
      used.add(candidate.statId);
      picked[index] = candidate;
      const rolls = candidate.aligned.valid ? candidate.aligned.rolls : 0;
      search(index + 1, score + candidate.score, rollSum + rolls);
      used.delete(candidate.statId);
    }
    picked[index] = null;
  };
  search(0, 0, 0);
  return bestPicked.map((candidate, index) => {
    const rawNames = uniqueTrimmed(rows[index]?.nameTexts ?? []);
    const rawValues = uniqueTrimmed(rows[index]?.valueTexts ?? []);
    if (!candidate) {
      return {
        name: '',
        reading: null,
        statId: null,
        value: '',
        aligned: null,
        score: 0,
        alternatives: candidatesByRow[index].slice(0, 3).map((item) => ({
          statId: item.statId,
          name: item.name,
          value: item.value,
          score: item.score,
        })),
        sourceName: rawNames[0] ?? '',
        sourceValue: rawValues[0] ?? '',
      };
    }
    const alternatives = candidatesByRow[index]
      .filter((item) => !(item.statId === candidate.statId && item.value === candidate.value))
      .slice(0, 3)
      .map((item) => ({ statId: item.statId, name: item.name, value: item.value, score: item.score }));
    return {
      name: candidate.name,
      reading: candidate.reading,
      statId: candidate.statId,
      value: candidate.value,
      aligned: candidate.aligned,
      score: candidate.score,
      alternatives,
      sourceName: candidate.name || rawNames[0] || '',
      sourceValue: candidate.value || rawValues[0] || '',
    };
  });
}

/* ------------------------------------------------------------------ */
/* 인식 결과 조립                                                       */
/* ------------------------------------------------------------------ */

export interface SplitReadings {
  source: RecognitionSource;
  setName: string;
  slot: string;
  level: string;
  mainName: string;
  mainValue: string;
  /**
   * 주옵션 수치 처리.
   * - auto: +15이거나 레벨을 모르면 고정값, 아니면 읽은 값 (마이디스크)
   * - fixed: 항상 +15 고정값 (프리셋)
   * - none: 수치를 쓰지 않는다 (강화확률)
   */
  mainValueMode?: 'auto' | 'fixed' | 'none';
  /** rolls는 왼쪽 조각을 Tesseract로 따로 읽은 '+N'이다. */
  subs: { name: string; value: string; rolls?: number | null; statId?: SubstatId | null }[];
  fallbackDisk?: DiskState | null;
  /** 확률만 구하기: 번호·세트·주옵션을 읽지 않고 레벨·부옵션만 쓴다. */
  substatsOnly?: boolean;
}

export interface SetNameReading {
  setId: string;
  name: string;
  /** OCR이 잘못 읽은 경우의 원문. */
  correctedFrom?: string;
  similarity?: number;
}

/** PaddleOCR이 읽은 디스크(세트) 이름을 카탈로그 이름과 자모 유사도로 보정한다. */
export function readSetNamePart(text: string): SetNameReading | null {
  const line = text.trim();
  if (!line) return null;
  const direct = findSetByName(line);
  if (direct) return { setId: direct.id, name: direct.name };
  // 사용자가 고친 세트 이름 기록은 자모 유사도보다 먼저 적용한다.
  const learned = lookupOcrCorrection('setName', line);
  if (learned) {
    const entry = SET_CATALOG.find((s) => s.id === learned);
    if (entry) {
      return { setId: entry.id, name: entry.name, correctedFrom: line, similarity: 1 };
    }
  }
  const fuzzy = findSetByNameFuzzy(line);
  if (!fuzzy) return null;
  return {
    setId: fuzzy.entry.id,
    name: fuzzy.entry.name,
    ...(fuzzy.correctedFrom ? { correctedFrom: fuzzy.correctedFrom } : {}),
    similarity: fuzzy.score,
  };
}

/**
 * 분업해서 읽은 글자를 하나의 디스크 결과로 만든다.
 * 수치는 Tesseract를 믿고, 이름은 Paddle을 믿는다.
 */
/**
 * '공격력 6%'처럼 이름에 %가 없는 부옵션을 수치 단위로 공격력%/공격력에 맞춘다.
 * 게임 화면은 퍼센트 수치의 이름도 '공격력'으로 표시한다.
 */
export function subIdForValue(
  id: SubstatId,
  value: { value: number; hasPercent: boolean } | null,
): SubstatId {
  const pair = PCT_FLAT_PAIRS.find((p) => p.includes(id as PctFlatId));
  if (!pair) return id;
  const other = (pair[0] === id ? pair[1] : pair[0]) as SubstatId;
  if (!STAT_RULES[other] || !SUBSTATS.some((s) => s.id === other)) return id;
  if (!value) return id;
  const idIsPct = STAT_RULES[id]?.kind === 'percent';
  const otherIsPct = STAT_RULES[other]?.kind === 'percent';
  if (value.hasPercent === otherIsPct && value.hasPercent !== idIsPct) return other;
  return id;
}

export function recognizeSplit(input: SplitReadings): RecognizedDisk {
  const slotRead = readSlotPart(input.slot);
  // 이름 줄 끝 [1]이 번호 배지보다 안정적으로 읽힌다. 있으면 그 번호를 쓴다.
  const nameSlot = input.setName.match(/\[\s*([1-6])\s*\]/);
  const slot = nameSlot ? Number(nameSlot[1]) : slotRead?.value ?? null;
  const levelRead = readLevelPart(input.level);
  const level = levelRead?.value ?? null;
  const setRead = readSetNamePart(input.setName);
  const warnings: string[] = [];
  const rows: ParsedRow[] = [];
  const seen = new Set<string>();
  if (slotRead?.corrected) warnings.push(`디스크 번호 보정: '${slotRead.raw}' → ${slotRead.value}`);
  if (levelRead?.corrected) warnings.push(`강화 레벨 보정: '${levelRead.raw}' → +${levelRead.value}`);

  // 주옵션: 이름은 Paddle(보조로 한글 Tesseract), 수치는 고정값을 쓴다.
  let mainCandidate: ParsedRow | null = null;
  const mainName = readNamePart(input.mainName, { kind: 'main', slot });
  if (mainName) {
    const rawMainId = mainName.id as MainStatId;
    const mainRead = readNumberPart(input.mainValue);
    // '공격력'처럼 %가 빠진 이름은 슬롯과 수치 단위로 공격력%/공격력에 맞춘다.
    // 슬롯도 수치도 없으면 정하지 않는다(고정값으로 단정하면 번호를 잘못 추정한다).
    const id = mainIdForValue(rawMainId, slot, mainRead);
    if (id == null) {
      warnings.push('주옵션의 %/고정 구분을 확인하지 못했습니다');
    } else {
      const adjusted = id !== rawMainId;
      const label = mainStatLabel(id);
      const allowed = slot ? SLOT_MAIN_STATS[slot] ?? [] : [];
      if (allowed.length === 0 || allowed.includes(id)) {
        const mode = input.mainValueMode ?? 'auto';
        const read = mainRead ? { ...mainRead, text: input.mainValue } : null;
        const fixed = fixedMainValue(id);
        // +15(또는 레벨 미확인)면 주옵션 수치는 고정값이 맞다. 프리셋은 항상 +15다.
        const useFixed = fixed != null && (mode === 'fixed' || (mode === 'auto' && (level == null || level >= 15)));
        // 강화확률은 수치가 필요 없다. 종류만 알면 된다.
        const alignedMain = mode === 'none' || useFixed ? null : alignMainValue(id, level, read);
        const value = mode === 'none' ? (fixed ?? 0) : useFixed ? (fixed as number) : alignedMain?.value ?? fixed ?? 0;
        const nameNote = mainName.correctedFrom
          ? `이름 보정: '${mainName.correctedFrom}' → ${label}`
          : adjusted
            ? `이름 보정: '${mainName.label}' → ${label}`
            : '';
        const mainReason = [
          nameNote,
          mode === 'none' ? '주옵션 종류만 사용' : useFixed ? '주옵션 고정 수치 적용' : alignedMain?.note ?? '',
        ]
          .filter(Boolean)
          .join(' · ');
        mainCandidate = {
          raw: `${input.mainName} ${input.mainValue}`.trim(),
          statId: id,
          value,
          isPercent: isPercentMain(id),
          confidence: Math.min(1, 0.55 + mainName.score * 0.45),
          needsReview:
            mainName.score < 0.8 || (alignedMain != null && (!alignedMain.valid || alignedMain.corrected)),
          reason: mainReason,
          alternatives: [],
        };
      } else if (allowed.length > 0) {
        warnings.push(`주옵션 ${label}이(가) ${slot}번에 올 수 없습니다`);
      }
    }
  }
  if (!mainCandidate && !input.substatsOnly) warnings.push('주옵션 이름을 읽지 못했습니다');

  // 부옵션 4줄: 이름은 Paddle, 수치는 Tesseract.
  for (const sub of input.subs) {
    const name = readNamePart(sub.name, { kind: 'sub' });
    if (!name || !name.isSub) continue;
    // '+N'은 Paddle 이름에서 먼저 찾고, 없으면 Tesseract가 왼쪽에서 읽은 값을 쓴다.
    // 강화 횟수는 1~5뿐이므로 범위를 벗어난 값은 쓰지 않는다.
    const tesseractRolls =
      sub.rolls != null && Number.isInteger(sub.rolls) && sub.rolls >= 1 && sub.rolls <= 5 ? sub.rolls : null;
    const rollHint = name.rollHint ?? tesseractRolls;
    const subRead = readNumberPart(sub.value);
    // 이름·수치를 함께 고른 결과(statId)가 있으면 그걸 쓴다. 없으면 수치 단위로 %/고정을 가른다.
    const id = sub.statId ?? subIdForValue(name.id as SubstatId, subRead);
    if (seen.has(id)) {
      warnings.push(`${substatLabel(id)}: 중복 줄 — 무시`);
      continue;
    }
    if (mainCandidate && id === (mainCandidate.statId as string)) {
      warnings.push(`${substatLabel(id)}: 주옵션과 중복 — 무시`);
      continue;
    }
    const aligned = alignSubstatValue(
      id,
      subRead ? { ...subRead, text: sub.value } : null,
      rollHint,
      sub.rolls != null,
    );
    if (!aligned.valid) {
      warnings.push(`${substatLabel(id)}: ${aligned.note || '값을 확인하지 못했습니다'}`);
      continue;
    }
    seen.add(id);
    const nameNote = name.correctedFrom
      ? `이름 보정: '${name.correctedFrom}' → ${name.label}`
      : '';
    rows.push({
      raw: `${sub.name} ${sub.value}`.trim(),
      statId: id,
      value: aligned.value,
      isPercent: STAT_RULES[id]?.kind === 'percent',
      confidence: Math.min(1, 0.5 + name.score * 0.4 + (aligned.corrected ? 0 : 0.1)),
      needsReview: name.score < 0.8 || aligned.corrected,
      reason: [nameNote, aligned.note].filter(Boolean).join(' · '),
      alternatives: [],
    });
  }

  if (rows.length < 3) {
    warnings.push(`부옵션을 ${rows.length}줄만 읽었습니다`);
  }

  const parsed: ParseResult = { rows, mainCandidate, warnings };

  // 번호·레벨·세트는 텍스트로 넘겨 기존 검증을 그대로 쓴다.
  // 세트 이름은 보정된 카탈로그 이름으로 넘겨 같은 유사도 비교를 두 번 하지 않는다.
  const text = [
    setRead?.name ?? input.setName.trim(),
    slot != null ? `[${slot}]` : '',
    level != null ? `+${level}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const result = recognizeParsed(parsed, {
    text,
    source: input.source,
    layoutScore: 0.85,
    layoutDetected: true,
    fallbackDisk: input.fallbackDisk ?? null,
    ignoreMainValue: input.mainValueMode === 'none',
    substatsOnly: input.substatsOnly,
  });

  const setId = setRead?.setId ?? result.setId;
  if (setRead?.correctedFrom) {
    warnings.push(`세트 이름 보정: '${setRead.correctedFrom.slice(0, 40)}' → ${setRead.name}`);
  }
  const merged = Array.from(new Set([...result.warnings, ...warnings]));
  return {
    ...result,
    setId,
    disk: result.disk ? { ...result.disk, setId } : null,
    warnings: merged,
    rawText: [input.setName, input.slot, input.level, input.mainName, input.mainValue]
      .concat(input.subs.flatMap((s) => [s.name, s.value]))
      .join('\n'),
  };
}

/** 분업 결과가 비었을 때 쓰는 마지막 보루. 지금까지의 통합 파서를 그대로 돌린다. */
export function recognizeSplitFallback(
  text: string,
  source: RecognitionSource,
  fallbackDisk?: DiskState | null,
  substatsOnly = false,
): RecognizedDisk {
  const parsed = parseOcrText(text, { mainStat: null });
  return recognizeParsed(parsed, {
    text,
    source,
    layoutScore: 0.8,
    layoutDetected: true,
    fallbackDisk: fallbackDisk ?? null,
    substatsOnly,
  });
}
