import { SLOT_MAIN_STATS, SUBSTATS, mainStatLabel, substatLabel } from './defs';
import { MAIN_STAT_MAX } from './damageImport';
import { findSetByName, findSetByNameFuzzy, SET_CATALOG, normalizeSearch } from './catalog';
import { parseOcrText, type ParsedRow, type ParseResult } from './ocr';
import { STAT_RULES } from './validation/statRules';
import { validateStatValue } from './validation/statValidator';
import type { ValidationStatus } from './validation/validationTypes';
import type { DiskState, MainStatId, SubstatEntry, SubstatId } from './types';

/**
 * 플랫폼 공통 인식 결과.
 *
 * OCR 텍스트/행 파서는 기존 ocr.ts를 그대로 사용하고, 이 모듈은
 *  - 화면이 디스크 상세 화면인지에 대한 이미지·텍스트 교차 신호
 *  - 슬롯/레벨/주옵션/부옵션의 도메인 검증
 *  - 필드별 신뢰도와 전체 신뢰도
 *  - 동일 디스크 중복 방지용 fingerprint
 * 를 담당한다. 계산 공식·추천 알고리즘은 포함하지 않는다.
 */

export type RecognitionSource = 'camera' | 'screen';

export interface DiskMeta {
  slot: number | null;
  level: number | null;
  grade: string | null;
  name: string | null;
  setId: string | null;
}

export interface RecognizedSubstat {
  id: SubstatId;
  label: string;
  value: number;
  rolls: number;
  confidence: number;
  needsReview: boolean;
  validation: ValidationStatus;
}

export interface RecognitionConfidence {
  overall: number;
  text: number;
  layout: number;
  metadata: number;
}

export interface RecognizedDisk {
  detected: boolean;
  disk: DiskState | null;
  source: RecognitionSource;
  slot: number | null;
  level: number;
  grade: string | null;
  name: string | null;
  /** OCR이 읽은 세트 id. 부옵션이 3개 미만이라 disk가 null이어도 세트를 보존한다. */
  setId: string | null;
  mainStat: MainStatId | null;
  mainValue: number | null;
  substats: RecognizedSubstat[];
  confidence: RecognitionConfidence;
  fieldConfidence: Record<string, number>;
  warnings: string[];
  needsReview: boolean;
  validation: ValidationStatus;
  rawText: string;
  fingerprint: string;
  reasons: string[];
}

export interface DetailFrameResult {
  detected: boolean;
  score: number;
  edge: number;
  contrast: number;
  textLike: number;
  reasons: string[];
}

export interface FrameMemo {
  hash: number;
  at: number;
}

/**
 * 레벨과 인식된 부옵션 줄 수가 실제 디스크 규칙에 맞는지 확인한다.
 * 0레벨은 3줄, +3 이상은 4줄이다. 2줄 이하는 OCR이 한 줄 이상 놓친 것이다.
 */
export function substatCountIssue(level: number, count: number): string | null {
  if (count <= 2) {
    return '부옵션을 2개 이하로 읽었습니다. 다시 인식해 주세요.';
  }
  if (level >= 3 && count < 4) {
    return `+${level} 디스크는 부옵션이 4개여야 합니다. 다시 인식해 주세요.`;
  }
  return null;
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** OCR 결과에서 슬롯/레벨/등급을 보수적으로 추출한다. 못 찾으면 null. */
export function parseDiskMeta(text: string): DiskMeta {
  const meta: DiskMeta = { slot: null, level: null, grade: null, name: null, setId: null };
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  // 디스크 이름 옆에 붙는 [1]만 읽는다. 예: '깃털에 얽힌 맹세 [1]'.
  // 세트 이름도 '디스크' 표시도 없는 줄의 [1]은 수치일 수 있어 쓰지 않는다.
  const bracketLine =
    lines.find((l) => /\[\s*[1-6]\s*\]/.test(l) && (findSetByName(l) || /디스크|세트/.test(l))) ??
    lines.find((l) => /^\s*\[\s*[1-6]\s*\]\s*$/.test(l));
  const bracketSlot = bracketLine?.match(/\[\s*([1-6])\s*\]/);
  if (bracketSlot) meta.slot = Number(bracketSlot[1]);
  for (const line of lines) {
    if (meta.grade == null) {
      const grade = line.match(/^\s*([SABCD])\s*급/i);
      if (grade) meta.grade = grade[1].toUpperCase();
    }
    if (meta.slot == null) {
      // '4번', '4번 슬롯', '4번 디스크', '슬롯 4'를 인정한다.
      // 세트 이름 뒤에 붙은 '깃털에 얽힌 맹세[1] 1번디스크'도 읽는다.
      const slot =
        line.match(/^\s*(?:슬롯\s*)?([1-6])\s*번(?:\s*(?:슬롯|디스크))?\s*$/i) ??
        line.match(/^\s*슬롯\s*([1-6])\s*$/i) ??
        line.match(/(?:^|\s)([1-6])\s*번\s*디스크\s*$/i) ??
        line.match(/(?:^|\s)디스크\s*([1-6])\s*$/i);
      if (slot) meta.slot = Number(slot[1]);
    }
    if (meta.level == null) {
      // OCR은 15를 l5, 1S, lS처럼 자주 읽는다. 숫자 자리에 온 글자만 숫자로 되돌린다.
      const readLevelNumber = (raw: string): number =>
        Number(raw.replace(/[lI]/g, '1').replace(/[Oo]/g, '0').replace(/[sS]/g, '5'));
      const plus = line.match(/^\s*\+\s*([0-9lIOS]{1,2})\s*$/);
      const lv =
        line.match(/^\s*Lv\.?\s*([0-9lIOS]{1,2})\s*(?:급)?\s*$/i) ??
        line.match(/(?:Lv|레벨)\.?\s*([0-9lIOS]{1,2})\b/i);
      const n = plus ? readLevelNumber(plus[1]) : lv ? readLevelNumber(lv[1]) : null;
      if (n != null && Number.isFinite(n) && n >= 0 && n <= 15) meta.level = n;
    }
    if (meta.name == null) {
      // 디스크 이름은 옵션명·UI 라벨과 구분하기 어렵기 때문에 명시적인 '디스크' 라벨 뒤만 사용한다.
      const name = line.match(/^(?:디스크|드라이브\s*디스크)\s*[:：]\s*(.+)$/i);
      if (name && name[1].trim().length >= 2) meta.name = name[1].trim().slice(0, 60);
    }
    if (meta.setId == null) {
      const found =
        findSetByName(line) ??
        SET_CATALOG.find(
          (s) =>
            normalizeSearch(line).includes(normalizeSearch(s.name)) ||
            (s.aliases ?? []).some((a) => normalizeSearch(line).includes(normalizeSearch(a))),
        );
      if (found) {
        meta.name = found.name;
        meta.setId = found.id;
      }
    }
  }
  if (meta.setId == null) {
    // 정확/부분 일치가 실패하면 줄 전체에서 가장 비슷한 세트 이름을 고른다.
    let fuzzy: { entry: typeof SET_CATALOG[number]; score: number } | undefined;
    for (const line of lines) {
      const found = findSetByNameFuzzy(line);
      if (found && (!fuzzy || found.score > fuzzy.score)) fuzzy = found;
    }
    if (fuzzy) {
      meta.name = fuzzy.entry.name;
      meta.setId = fuzzy.entry.id;
    }
  }
  return meta;
}

/** 픽셀을 읽지 않고 OCR 텍스트만으로 상세 화면일 가능성을 판정한다. */
export function textDetailSignal(parsed: ParseResult, meta: DiskMeta): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  const rows = parsed.rows.filter((r) => r.statId && SUBSTATS.some((s) => s.id === r.statId));
  let score = 0;
  if (rows.length >= 4) {
    score += 0.42;
    reasons.push('부옵션 4줄 인식');
  } else if (rows.length === 3) {
    score += 0.3;
    reasons.push('부옵션 3줄 인식');
  } else if (rows.length > 0) {
    score += 0.1;
    reasons.push(`부옵션 ${rows.length}줄만 인식`);
  }
  if (parsed.mainCandidate?.statId) {
    score += 0.22;
    reasons.push('주옵션 후보 인식');
  }
  if (meta.slot != null) {
    score += 0.12;
    reasons.push(`슬롯 ${meta.slot} 인식`);
  }
  if (meta.level != null) {
    score += 0.1;
    reasons.push(`레벨 +${meta.level} 인식`);
  }
  if (meta.grade) {
    score += 0.04;
    reasons.push(`${meta.grade}급 인식`);
  }
  return { score: clamp01(score), reasons };
}

/**
 * 이미지에서 상세 패널의 질감/에지/대비를 계산한다.
 * OCR을 돌리기 전에 화면 변화와 상세 화면 후보를 거르는 용도이며,
 * 디스크 종류를 분류하는 모델은 아니다.
 */
export function analyzeFramePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  source: RecognitionSource,
): DetailFrameResult {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const stepX = Math.max(1, Math.floor(w / 96));
  const stepY = Math.max(1, Math.floor(h / 54));
  const sw = Math.max(2, Math.floor(w / stepX));
  const sh = Math.max(2, Math.floor(h / stepY));
  const gray = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const i = (Math.min(h - 1, y * stepY) * w + Math.min(w - 1, x * stepX)) * 4;
      const g = 0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
      gray[y * sw + x] = g;
    }
  }
  let min = 255;
  let max = 0;
  let sum = 0;
  for (const g of gray) {
    min = Math.min(min, g);
    max = Math.max(max, g);
    sum += g;
  }
  const contrast = max - min;
  const mean = sum / gray.length;
  const region = source === 'screen'
    ? { x0: Math.floor(sw * 0.66), x1: sw - 1, y0: Math.floor(sh * 0.15), y1: Math.floor(sh * 0.8) }
    : { x0: 0, x1: sw - 1, y0: 0, y1: sh - 1 };
  let edges = 0;
  let samples = 0;
  let bright = 0;
  for (let y = Math.max(1, region.y0); y < Math.min(sh, region.y1); y += 1) {
    for (let x = Math.max(1, region.x0); x < Math.min(sw, region.x1); x += 1) {
      const i = y * sw + x;
      const dx = Math.abs(gray[i] - gray[i - 1]);
      const dy = Math.abs(gray[i] - gray[i - sw]);
      if (dx + dy > 34) edges += 1;
      if (gray[i] > Math.max(145, mean + 35)) bright += 1;
      samples += 1;
    }
  }
  const edge = samples ? edges / samples : 0;
  const textLike = samples ? bright / samples : 0;
  // 상세 패널은 어두운 바탕에 밝은 글자가 많고, 화면 전체보다 에지가 촘촘하다.
  const score = clamp01(edge * 5.2 + Math.min(0.42, contrast / 240) * 0.7 + Math.min(0.25, textLike * 1.4) * 0.5);
  const reasons: string[] = [];
  if (edge < 0.025) reasons.push('화면 질감이 너무 단조로움');
  if (contrast < 28) reasons.push('명암 대비 부족');
  if (source === 'screen' && textLike < 0.008) reasons.push('상세 패널 텍스트 밀도 낮음');
  const detected = score >= 0.34 && edge >= 0.012 && contrast >= 24;
  if (detected && reasons.length === 0) reasons.push('상세 패널 후보');
  return { detected, score: round2(score), edge: round2(edge), contrast: Math.round(contrast), textLike: round2(textLike), reasons };
}

/** 같은 프레임을 연속 OCR하지 않도록 하는 저비용 해시. */
export function frameHash(data: Uint8ClampedArray, size = 64): number {
  let h = 2166136261;
  const stride = Math.max(4, Math.floor(data.length / size) * 4);
  for (let i = 0; i < data.length; i += stride) {
    h ^= data[i] ^ (data[i + 1] << 3) ^ (data[i + 2] << 6);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 프레임 중복/간격 가드. 화면이 바뀌었더라도 최소 간격 안에서는
 * 같은 해시를 재분석하지 않는다.
 */
export function shouldAnalyzeFrame(
  prev: FrameMemo | null,
  hash: number,
  now: number,
  minIntervalMs: number,
): { allowed: boolean; reason: string } {
  if (!prev) return { allowed: true, reason: '첫 프레임' };
  if (prev.hash === hash && now - prev.at < Math.max(minIntervalMs, 800)) {
    return { allowed: false, reason: '동일 프레임 중복' };
  }
  if (now - prev.at < Math.max(250, minIntervalMs / 2)) {
    return { allowed: false, reason: '분석 간격 대기' };
  }
  return { allowed: true, reason: '새 프레임' };
}

export function estimateRolls(id: SubstatId, value: number): number {
  const roll = SUBSTATS.find((s) => s.id === id)?.roll ?? 1;
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(0, Math.min(5, Math.round(value / roll) - 1));
}

/**
 * OCR 숫자를 실제로 나올 수 있는 롤 값에 맞춘다.
 * '+1'처럼 강화 횟수만 읽힌 경우 그 옆의 실제 수치를 복원한다.
 */
function snapSubstatValue(
  id: SubstatId,
  value: number,
  row: ParsedRow,
): { value: number; corrected: boolean } {
  const rule = STAT_RULES[id];
  if (!rule || rule.possibleValues.length === 0 || !Number.isFinite(value)) {
    return { value, corrected: false };
  }
  const nearest = rule.possibleValues.reduce(
    (best, next) => (Math.abs(next - value) < Math.abs(best - value) ? next : best),
    rule.possibleValues[0],
  );
  const tolerance = rule.kind === 'percent' ? 0.9 : 3.0;
  const status = validateStatValue(id, value, row.isPercent).status;
  if (status === 'VALID') return { value, corrected: false };

  if (Math.abs(nearest - value) <= tolerance) {
    return { value: nearest, corrected: true };
  }
  // 값이 가까운 유효 롤 값에 30% 이내면 가장 가까운 값으로 보정한다.
  if (Math.abs(nearest - value) <= rule.baseValue * 0.3 + tolerance) {
    return { value: nearest, corrected: true };
  }

  // '치명타 피해 +1' → 1롤 강화된 실제 값(9.6%)을 복원한다.
  const plus = row.raw.match(/\+\s*([0-5])(?!\d)/);
  if (plus) {
    const inferred = rule.baseValue * (Number(plus[1]) + 1);
    const inferredNear = rule.possibleValues.reduce(
      (best, next) => (Math.abs(next - inferred) < Math.abs(best - inferred) ? next : best),
      rule.possibleValues[0],
    );
    if (Math.abs(inferredNear - inferred) < 0.01) {
      return { value: inferredNear, corrected: true };
    }
  }

  // 9.6을 96으로 읽은 경우 소수점을 복원한다.
  if (value > 0) {
    const scaled = value / 10;
    const scaledNear = rule.possibleValues.reduce(
      (best, next) => (Math.abs(next - scaled) < Math.abs(best - scaled) ? next : best),
      rule.possibleValues[0],
    );
    if (Math.abs(scaledNear - scaled) <= tolerance * 2) {
      return { value: scaledNear, corrected: true };
    }
  }
  return { value, corrected: false };
}

function normalizeSubstats(rows: ParsedRow[], mainStat: MainStatId | null): { entries: SubstatEntry[]; recognized: RecognizedSubstat[]; dropped: string[] } {
  const entries: SubstatEntry[] = [];
  const recognized: RecognizedSubstat[] = [];
  const dropped: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row.statId) continue;
    if (!SUBSTATS.some((s) => s.id === row.statId)) continue;
    const id = row.statId as SubstatId;
    if (id === (mainStat as string)) {
      dropped.push(`${substatLabel(id)}: 주옵션과 중복`);
      continue;
    }
    if (seen.has(id)) {
      dropped.push(`${substatLabel(id)}: 중복 행`);
      continue;
    }
    if (entries.length >= 4) {
      dropped.push(`${substatLabel(id)}: 부옵션 4줄 초과`);
      continue;
    }
    seen.add(id);
    const rawValue = Math.max(0, Number(row.value ?? 0));
    const snapped = snapSubstatValue(id, rawValue, row);
    const value = snapped.value;
    const rolls = estimateRolls(id, value);
    const validation = validateStatValue(id, value, row.isPercent).status;
    if (snapped.corrected) {
      const unit = STAT_RULES[id]?.kind === 'percent' ? '%' : '';
      dropped.push(`${substatLabel(id)}: ${value}${unit}로 보정`);
    }
    entries.push({ id, rolls });
    recognized.push({
      id,
      label: substatLabel(id),
      value: round2(value),
      rolls,
      confidence: row.confidence,
      needsReview: row.needsReview || snapped.corrected || row.confidence < 0.78 || validation !== 'VALID',
      validation,
    });
  }
  return { entries, recognized, dropped };
}

// 레벨을 포함해 강화 전후 디스크를 구분한다. 중복 제거는 같은 상태의 반복 스캔에만 적용한다.
export function recognitionFingerprint(input: {
  slot: number | null;
  mainStat: MainStatId | null;
  level: number;
  substats: { id: string; value: number }[];
  rawText?: string;
}): string {
  const sub = input.substats
    .map((s) => `${s.id}:${Number(s.value.toFixed(2))}`)
    .sort()
    .join('|');
  return `${input.slot ?? '?'}/${input.mainStat ?? '?'}/${input.level}/${sub}`;
}

/**
 * OCR/이미지 신호를 도메인 결과로 교차 검증한다.
 * 3줄 미만이거나 슬롯·주옵션을 전혀 확정할 수 없으면 disk=null로 남긴다.
 */
export function recognizeParsed(
  parsed: ParseResult,
  opts: {
    text: string;
    source: RecognitionSource;
    layoutScore?: number;
    layoutDetected?: boolean;
    fallbackDisk?: DiskState | null;
    now?: number;
    /** 주옵션 수치를 확인하지 않는다(강화확률은 주옵션 종류만 씁니다). */
    ignoreMainValue?: boolean;
    /** 확률만 구하기: 번호·주옵션 없이 부옵션만으로 결과를 만든다. */
    substatsOnly?: boolean;
  },
): RecognizedDisk {
  const meta = parseDiskMeta(opts.text);
  const textSignal = textDetailSignal(parsed, meta);
  const layout = clamp01(opts.layoutScore ?? (opts.layoutDetected ? 0.7 : 0));
  const textConf = parsed.rows.length
    ? parsed.rows.reduce((a, r) => a + r.confidence, 0) / parsed.rows.length
    : 0;
  const fallback = opts.fallbackDisk ?? null;
  const rawMain = parsed.mainCandidate?.statId as MainStatId | undefined;
  // 번호를 못 읽었으면 주옵션으로 슬롯을 추정한다. 주옵션은 슬롯마다 정해져 있다.
  let slot = meta.slot ?? fallback?.slot ?? null;
  let slotInferred = false;
  let slotCorrected = false;
  if (rawMain) {
    const candidates = [1, 2, 3, 4, 5, 6].filter((n) => (SLOT_MAIN_STATS[n] ?? []).includes(rawMain));
    if (meta.slot == null && candidates.length === 1) {
      slot = candidates[0];
      slotInferred = true;
    }
    // 읽은 번호와 주옵션이 모순되면 주옵션 쪽을 믿는다. 작은 [1] 숫자보다 옵션 이름이 크다.
    if (meta.slot != null && !(SLOT_MAIN_STATS[meta.slot] ?? []).includes(rawMain) && candidates.length === 1) {
      slot = candidates[0];
      slotCorrected = true;
    }
  }
  const slotKnown = meta.slot != null || slotInferred;
  const allowed = slot ? SLOT_MAIN_STATS[slot] ?? [] : [];
  let mainStat: MainStatId | null = rawMain && (allowed.length === 0 || allowed.includes(rawMain)) ? rawMain : null;
  if (!mainStat && fallback && (allowed.length === 0 || allowed.includes(fallback.mainStat))) mainStat = fallback.mainStat;
  if (!mainStat && rawMain && allowed.length > 0) {
    mainStat = null;
  }
  const level = meta.level ?? fallback?.level ?? 0;
  // 주옵션 수치가 그 옵션의 최대값을 넘으면 이름을 잘못 읽은 것이다.
  const mainValue = opts.ignoreMainValue ? null : parsed.mainCandidate?.value ?? null;
  const mainMax = rawMain ? MAIN_STAT_MAX[rawMain] : undefined;
  // 레벨을 알 때는 그 레벨에서 나올 수 있는 주옵션 범위도 함께 본다.
  // 낮은 레벨인데 주옵션 값이 너무 높으면 부옵션을 주옵션으로 잘못 읽은 것이다.
  const levelKnown = meta.level != null;
  const levelAdjustedMax =
    levelKnown && mainMax != null ? mainMax * Math.max(0.35, level / 15) * 1.1 : (mainMax ?? 0) * 1.05;
  const mainValueInvalid =
    mainMax != null &&
    mainValue != null &&
    (mainValue > mainMax * 1.05 ||
      (levelKnown && mainValue > levelAdjustedMax) ||
      (level === 15 && mainValue < mainMax * 0.55));
  const { entries, recognized, dropped } = normalizeSubstats(parsed.rows, opts.substatsOnly ? null : mainStat);
  const warnings = [...parsed.warnings, ...dropped];
  if (slotCorrected && rawMain && meta.slot != null) {
    warnings.push(`번호 [${meta.slot}]와 주옵션(${mainStatLabel(rawMain)})이 맞지 않아 ${slot}번으로 정정`);
  } else if (meta.slot == null && slot != null && slotInferred && rawMain) {
    warnings.push(`슬롯 번호를 주옵션(${mainStatLabel(rawMain)})에서 추정 — ${slot}번`);
  } else if (meta.slot == null && slot != null) {
    if (!opts.substatsOnly) warnings.push(`슬롯 번호 미확인 — 현재 계산기 슬롯 ${slot}을(를) 임시 사용`);
  }
  if (mainValueInvalid && rawMain && mainMax != null && mainValue != null) {
    const flatMain = rawMain === 'hpFlat' || rawMain === 'atkFlat' || rawMain === 'defFlat' || rawMain === 'anomalyMastery';
    warnings.push(
      `주옵션 수치 ${mainValue}${flatMain ? '' : '%'}가 ${mainStatLabel(rawMain)} 최대 ${mainMax}${flatMain ? '' : '%'}와 맞지 않습니다 — 주옵션을 확인하세요`,
    );
  }
  if (meta.level == null) warnings.push(`레벨 미확인 — +${level}은(는) 임시값`);
  const mainConf = parsed.mainCandidate?.confidence ?? 0;
  const metadata = clamp01(
    (slotKnown ? 0.35 : 0) + (meta.level != null ? 0.35 : 0) + (meta.grade ? 0.15 : 0) + (meta.name ? 0.15 : 0),
  );
  const fieldConfidence: Record<string, number> = {
    slot: meta.slot != null ? (slotCorrected ? 0.85 : 0.95) : slotInferred ? 0.72 : fallback ? 0.45 : 0.2,
    level: meta.level != null ? 0.95 : fallback ? 0.35 : 0.2,
    // 주옵션을 읽었어도 슬롯과 맞지 않거나 수치가 옵션 최대와 맞지 않으면 낮게 본다.
    mainStat: mainStat
      ? rawMain
        ? mainStat === rawMain && !mainValueInvalid
          ? mainConf
          : 0.45
        : 0.55
      : 0.2,
    substats: textConf,
  };
  for (const sub of recognized) fieldConfidence[`sub.${sub.id}`] = sub.confidence;
  const conflicts: string[] = [];
  if (rawMain && allowed.length > 0 && !allowed.includes(rawMain)) {
    conflicts.push(`주옵션 ${mainStatLabel(rawMain)}은 ${slot}번 슬롯에 올 수 없음`);
  }
  if (meta.slot != null && fallback && meta.slot !== fallback.slot && rawMain && !allowed.includes(rawMain)) {
    conflicts.push('슬롯과 주옵션 정보가 서로 맞지 않음');
  }
  const overall = clamp01(
    0.48 * textConf +
      0.2 * textSignal.score +
      0.18 * layout +
      0.14 * metadata -
      (conflicts.length ? 0.16 : 0) -
      (entries.length < 3 ? 0.18 : 0),
  );
  const detected = textSignal.score >= 0.3 && (layout >= 0.3 || opts.source === 'camera' || entries.length >= 3);
  const disk = entries.length >= 3 && mainStat && slot
    ? {
        slot,
        mainStat,
        level,
        initialLines: (entries.length >= 4 ? 4 : 3) as 3 | 4,
        setId: meta.setId ?? fallback?.setId ?? null,
        substats: entries,
      }
    : null;
  const fingerprint = recognitionFingerprint({
    slot,
    mainStat,
    level,
    substats: recognized.map((s) => ({ id: s.id, value: s.value })),
  });
  return {
    detected,
    disk,
    source: opts.source,
    slot,
    level,
    grade: meta.grade,
    name: meta.name,
    setId: meta.setId ?? fallback?.setId ?? null,
    mainStat,
    mainValue: opts.ignoreMainValue ? null : parsed.mainCandidate?.value ?? null,
    substats: recognized,
    confidence: {
      overall: round2(overall),
      text: round2(textConf),
      layout: round2(layout),
      metadata: round2(metadata),
    },
    fieldConfidence,
    warnings: [...warnings, ...conflicts],
    needsReview:
      !disk ||
      overall < 0.72 ||
      conflicts.length > 0 ||
      recognized.some((s) => s.needsReview) ||
      parsed.mainCandidate?.needsReview ||
      mainValueInvalid ||
      slotCorrected ||
      (!slotKnown && !opts.substatsOnly) ||
      meta.level == null,
    validation: !disk
      ? 'NEEDS_REVIEW'
      : recognized.some((s) => s.validation === 'INVALID')
        ? 'INVALID'
        : recognized.some((s) => s.validation === 'UNKNOWN')
          ? 'UNKNOWN'
          : recognized.some((s) => s.validation !== 'VALID') || overall < 0.72 || conflicts.length > 0 || (!slotKnown && !opts.substatsOnly) || meta.level == null
            ? 'NEEDS_REVIEW'
            : 'VALID',
    rawText: opts.text,
    fingerprint,
    reasons: [...textSignal.reasons, ...(layout >= 0.34 ? ['이미지 상세 패널 신호'] : []), ...conflicts],
  };
}

/** OCR 텍스트를 바로 공통 인식 결과로 만든다(텍스트 붙여넣기·업로드·플랫폼 공통). */
export function recognizeText(
  text: string,
  opts: {
    source: RecognitionSource;
    existing?: SubstatId[];
    fallbackDisk?: DiskState | null;
    layoutScore?: number;
    layoutDetected?: boolean;
    ignoreMainValue?: boolean;
    /** 확률만 구하기: 번호·주옵션 없이 부옵션만으로 결과를 만든다. */
    substatsOnly?: boolean;
  },
): RecognizedDisk {
  // fallbackDisk.mainStat를 파서에 넘기면 화면에서 읽은 주옵션과 다를 때
  // 실제 부옵션 한 줄이 '주옵션 중복'으로 제거된다. 주옵션은 OCR이 직접 읽고,
  // 읽지 못했을 때만 recognizeParsed가 fallback을 사용한다.
  const parsed = parseOcrText(text, {
    mainStat: null,
    existing: opts.existing ?? [],
  });
  return recognizeParsed(parsed, { ...opts, text, ignoreMainValue: opts.ignoreMainValue });
}

/** 인식 이력에 넣을지 판단한다. 같은 fingerprint는 새 이력으로 만들지 않는다. */
export function isNewRecognition(history: { fingerprint: string }[], next: { fingerprint: string }): boolean {
  return !history.some((h) => h.fingerprint === next.fingerprint);
}

export const RECOGNITION_MODEL = 'diski-recognition@1.0';
