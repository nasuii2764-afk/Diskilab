import { MAIN_STAT_LABEL, SLOT_MAIN_STATS, SUBSTATS, substatLabel } from './defs';
import { MAIN_STAT_MAX } from './damageImport';
import { STAT_RULES, validationStatusForValue } from './validation/statRules';
import { OCR_FUZZY_THRESHOLD, ocrSimilarity } from './ocrCorrect';
import { lookupOcrCorrection, type OcrCorrectionKind } from './ocrCorrections';
import type { BaseStats, MainStatId, SubstatId } from './types';

export interface ParsedRow {
  raw: string;
  statId: SubstatId | MainStatId | null;
  value: number | null;
  isPercent: boolean | null;
  confidence: number;
  needsReview: boolean;
  reason: string;
  alternatives: { statId: SubstatId | MainStatId; value: number; label: string; confidence: number }[];
}

export interface ParseResult {
  rows: ParsedRow[];
  mainCandidate: ParsedRow | null;
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* 정규화                                                              */
/* ------------------------------------------------------------------ */

const norm = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[％]/g, '%')
    .replace(/[，]/g, ',')
    .replace(/[．]/g, '.')
    .replace(/[：]/g, ':')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '')
    .replace(/[·:：\-_/\\|()[\]{}%+]/g, '')
    .toLowerCase();

const CONFUSIONS: [RegExp, string][] = [
  [/[0oO](?=[%])/g, '0'],
  [/[ilI](?=\d)/g, '1'],
  // 값 끝 글자 오인식: 1S→15, 9O→90, 1l→11.
  [/(\d)\s*[sS](?![A-Za-z])/g, '$15'],
  [/(\d)\s*[oO](?![A-Za-z])/g, '$10'],
  [/(\d)\s*[lI](?![A-Za-z])/g, '$11'],
  [/[ㅣ丨]/g, '1'],
  [/[ㅇ]/g, '0'],
  // 자주 틀리는 숫자: 8↔B, 2↔Z, 6↔G, 5↔S, 9↔g/q.
  [/[Bb](?=\d)/g, '8'],
  [/(\d)\s*[Bb](?![A-Za-z])/g, '$18'],
  [/[Zz](?=\d)/g, '2'],
  [/(\d)\s*[Zz](?![A-Za-z])/g, '$12'],
  [/[Gg](?=\d)/g, '6'],
  [/(\d)\s*G(?![A-Za-z])/g, '$16'],
  [/[Ss](?=\d)/g, '5'],
  [/(\d)\s*[gq](?![A-Za-z])/g, '$19'],
  // % 기호 오인식
  [/[％%]/g, '%'],
  [/[&]/g, '%'],
  // 소수점 오인식: 천 단위 쉼표(2,200)는 건드리지 않고, '2 . 4' 같은 띄어진 소수점만 붙인다.
  [/(\d)\s*\.\s*(\d)/g, '$1.$2'],
];

const cleanLine = (s: string): string => {
  let out = s.normalize('NFKC');
  for (const [re, rep] of CONFUSIONS) out = out.replace(re, rep);
  // OCR이 자주 끼워 넣는 키보드/특수문자 잡음을 제거한다 (# * ( ) ₩ < , > & 등).
  out = out.replace(/[#*₩<>()\[\]{}&^~`|\\/@$!?%]/g, (ch) => (ch === '%' ? '%' : ' '));
  return out.replace(/\s+/g, ' ').trim();
};

/**
 * ZZZ 상세 화면에는 옵션과 무관한 UI 텍스트가 섞인다.
 * 레벨·등급·슬롯·강화 표시를 먼저 제거해야 옵션명 매칭이 흔들리지 않는다.
 */
function stripUiNoise(line: string): string {
  let out = line;
  // 'Lv.15 S급'처럼 잡음이 연속으로 붙는 경우가 있어 안정될 때까지 반복한다.
  for (let i = 0; i < 3; i += 1) {
    const next = out
      .replace(/^\s*[SAB]\s*급\s*/i, '')
      .replace(/^\s*Lv\.?\s*\d+\s*/i, '')
      .replace(/^\s*\d+\s*번\s*/i, '')
      .replace(/^\s*\d+\s*성\s*/i, '')
      .replace(/^\s*(?:디스크|드라이브\s*디스크)\s*/i, '')
      .replace(/^\s*(?:레벨|강화)\s*\+?\s*\d+\s*$/i, '')
      .replace(/^\s*\+\s*\d{1,2}\s*$/, '')
      .replace(/^\s*(?:주옵션|부옵션|옵션|장착|세트)\s*$/i, '')
      .trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

/** '2 . 4 %'처럼 OCR이 숫자 사이를 띄운 경우를 붙인다. */
function normalizeNumberSpacing(line: string): string {
  return line
    .replace(/(\d)\s*([.,])\s*(\d)/g, '$1$2$3')
    .replace(/(\d)\s*%/g, '$1%');
}

/* ------------------------------------------------------------------ */
/* 이름 매칭 (정확 + 편집거리 퍼지)                                     */
/* ------------------------------------------------------------------ */

const PERCENT_ONLY: SubstatId[] = SUBSTATS.filter((s) => s.kind === 'percent').map((s) => s.id);
const FLAT_ONLY: SubstatId[] = SUBSTATS.filter((s) => s.kind === 'flat').map((s) => s.id);

/**
 * 부옵션 최대값. 0레벨 1롤 + 강화 5회 = 6롤이다.
 * STAT_RULES와 같은 규칙에서 계산해 두 값이 어긋나지 않게 한다.
 */
const SUBSTAT_MAX: Record<SubstatId, number> = Object.fromEntries(
  SUBSTATS.map((s) => {
    const values = STAT_RULES[s.id]?.possibleValues ?? [];
    return [s.id, values.length ? values[values.length - 1] : s.roll * 6];
  }),
) as Record<SubstatId, number>;

interface Alias {
  id: SubstatId | MainStatId;
  keys: string[];
  percentHint: boolean | null;
  isSub: boolean;
}

const SUB_ALIASES: Record<SubstatId, string[]> = {
  // 게임 글꼴을 OCR이 자주 틀리는 표기(확율·방어려·관동 등)도 이름으로 인정한다.
  critRate: ['치명타확률', '치명타확율', '치명확률', '치명확율', '치확률', '치확율', '치확', '크리확률', 'critrate', 'crit'],
  critDmg: ['치명타피해', '치피해', '치피', '크리피해', '치명피해', '치명타피헤', 'critdmg', 'critdamage'],
  atkPct: ['공격력%', '공격력퍼센트', '공퍼', '공%', 'atk%'],
  atkFlat: ['공격력', '공격려', '공격', 'atk'],
  hpPct: ['hp%', '체력%', '생명력%', 'hp퍼센트'],
  hpFlat: ['hp', '체력', '생명', '생명력', '제력'],
  defPct: ['방어력%', '방어력율', '방퍼', '방%', 'def%'],
  defFlat: ['방어력', '방어려', '방어', 'def'],
  anomalyMastery: ['이상마스터리', '이상마스터리수치', '마스터리', '이상마', 'anomalyproficiency', 'proficiency'],
  penFlat: ['관통', '관통수치', '관통숫치', '관동수치', 'pen', 'penetration'],
};

const MAIN_ALIASES: { id: MainStatId; keys: string[]; percentHint?: boolean }[] = [
  { id: 'penRate', keys: ['관통률', '관통율', 'penrate', 'penratio'], percentHint: true },
  { id: 'impactPct', keys: ['충격력', '충격력%', 'impact'], percentHint: true },
  // 한국어 명칭: 이상 장악력 = 이상 축적 효율(6번 주옵션, %), 이상 마스터리 = 이상 피해량(4번 주옵션·부옵션, 고정 수치).
  { id: 'anomalyProficiencyPct', keys: ['이상장악력', '이상장악력%', '장악력', '이상장악', 'anomalymastery'], percentHint: true },
  { id: 'energyRegenPct', keys: ['에너지자동회복', '에너지회복', '에너지', 'energyregen'] },
  { id: 'dmgPhysical', keys: ['물리속성피해보너스', '물리피해', '물리속성', '물리'] },
  { id: 'dmgFire', keys: ['불속성피해보너스', '화염피해', '불속성', '불'] },
  { id: 'dmgIce', keys: ['얼음속성피해보너스', '냉기피해', '얼음속성', '얼음'] },
  { id: 'dmgElectric', keys: ['전기속성피해보너스', '번개피해', '전기속성', '전기'] },
  { id: 'dmgEther', keys: ['에테르속성피해보너스', '에테르피해', '에테르속성', '에테르'] },
  { id: 'dmgWind', keys: ['바람속성피해보너스', '바람피해', '바람속성', '바람'] },
];

const ALIASES: Alias[] = [
  ...SUBSTATS.map((s) => ({ id: s.id, keys: SUB_ALIASES[s.id] ?? [], percentHint: s.kind === 'percent' ? true : null, isSub: true })),
  ...MAIN_ALIASES.map((m) => ({ id: m.id, keys: m.keys, percentHint: m.percentHint ?? null, isSub: false })),
];

export interface NameMatch {
  id: SubstatId | MainStatId;
  score: number;
  percentHint: boolean | null;
  isSub: boolean;
  /** OCR이 잘못 읽은 이름을 표준 이름으로 보정했을 때의 읽은 글자. */
  correctedFrom?: string;
  /** 보정 전 자모 유사도(0~1). */
  similarity?: number;
}

export interface NameMatchOptions {
  /** 'main'은 주옵션 이름, 'sub'는 부옵션 이름만 후보로 본다. */
  kind?: 'main' | 'sub' | 'any';
  /** 슬롯을 알면 그 슬롯에 나올 수 있는 주옵션 이름만 후보로 본다. */
  slot?: number | null;
}

/** '공격력%'/'공격력'처럼 이름이 같은 %·고정 쌍. */
export type PctFlatId = 'atkPct' | 'atkFlat' | 'hpPct' | 'hpFlat' | 'defPct' | 'defFlat';
export const PCT_FLAT_PAIRS: [PctFlatId, PctFlatId][] = [
  ['atkPct', 'atkFlat'],
  ['hpPct', 'hpFlat'],
  ['defPct', 'defFlat'],
];

/** 숫자·단위를 제거한 텍스트 부분으로 옵션명을 찾는다. */
export function matchName(line: string, opts: NameMatchOptions = {}): NameMatch | null {
  const hasPercent = /[%％]|퍼센트/.test(line);
  const raw = norm(line.replace(/[\d.,%]/g, ''));
  if (!raw) return null;
  // 줄에서 수치를 뽑아, 공격력%/공격력처럼 이름이 같은 쌍을 값으로 구분한다.
  const valueMatch = line.match(/(-?\d+(?:[.,]\d+)?)/);
  const lineValue = valueMatch ? Number(valueMatch[1].replace(',', '.')) : NaN;
  const kind = opts.kind ?? 'any';
  const slotAllowed = kind === 'main' && opts.slot != null ? SLOT_MAIN_STATS[opts.slot] ?? [] : [];
  const aliasAllowed = (a: Alias): boolean => {
    if (kind === 'any') return true;
    if (kind === 'sub') return a.isSub;
    const id = a.id as MainStatId;
    // 주옵션으로 나올 수 있는 옵션만 후보로 둔다(관통 수치 등은 제외).
    if ((MAIN_STAT_MAX[id] ?? 0) <= 0) return false;
    if (slotAllowed.length === 0) return true;
    if (slotAllowed.includes(id)) return true;
    // '공격력'처럼 %가 빠진 이름은 짝(% 옵션)이 슬롯에 허용되면 남긴다. 나중에 수치로 구분한다.
    const pair = PCT_FLAT_PAIRS.find((p) => p.includes(id as PctFlatId));
    return pair ? pair.some((p) => slotAllowed.includes(p)) : false;
  };
  // 사용자가 이전에 고친 같은 오인식 글자가 있으면 표준 이름보다 먼저 적용한다.
  const learnedKinds: OcrCorrectionKind[] =
    kind === 'main' ? ['mainName'] : kind === 'sub' ? ['subName'] : ['subName', 'mainName'];
  for (const learnedKind of learnedKinds) {
    const learned = lookupOcrCorrection(learnedKind, raw);
    if (!learned) continue;
    const alias = ALIASES.find((a) => a.id === learned && aliasAllowed(a));
    if (alias) {
      return {
        id: alias.id,
        score: 0.99,
        percentHint: alias.percentHint ?? null,
        isSub: alias.isSub,
        correctedFrom: raw,
        similarity: 1,
      };
    }
  }
  let best: NameMatch | null = null;
  for (const a of ALIASES) {
    if (!aliasAllowed(a)) continue;
    for (const key of a.keys) {
      const k = norm(key);
      if (!k) continue;
      let score = 0;
      let similarity = 0;
      let corrected = false;
      if (raw === k) score = 1;
      // 2글자 이하 이름은 정확히 일치할 때만 인정한다. 세트 이름 속 '불', '얼음' 같은
      // 글자가 옵션명으로 잡히면 이름/수치 짝이 밀리기 때문이다.
      else if (k.length >= 3 && raw.includes(k)) score = 0.97;
      else {
        // 자모 단위 비교: '치묭타학률' → '치명타확률', '공갹력' → '공격력'.
        if (raw.length >= 3 && k.length >= 2) {
          similarity = ocrSimilarity(raw, k);
          if (similarity >= OCR_FUZZY_THRESHOLD) {
            score = similarity * 0.92;
            corrected = similarity < 0.999;
          }
        }
        // OCR이 이름 뒤를 잘라 먹은 경우만 허용한다(예: '치명타' → '치명타 확률').
        if (score === 0 && raw.length >= 3 && k.startsWith(raw)) score = 0.6;
      }
      // '공격력%'와 '공격력'처럼 정규화 후 같은 이름은 단위(%) 유무로 구분한다.
      if (score > 0) {
        if (hasPercent && a.percentHint === true) score += 0.03;
        if (!hasPercent && a.percentHint === null && a.isSub) score += 0.02;
      }
      if (score > 0 && (!best || score > best.score)) {
        best = { id: a.id, score, percentHint: a.percentHint, isSub: a.isSub };
        if (corrected) {
          best.correctedFrom = raw;
          best.similarity = similarity;
        }
      }
    }
  }
  if (!best || best.score < 0.6) return null;

  // 주옵션은 슬롯이 정해져 있으므로 '공격력'처럼 %가 빠진 이름도 슬롯에 맞춘다.
  const bestId = best.id as MainStatId;
  if (kind === 'main' && slotAllowed.length > 0 && !slotAllowed.includes(bestId)) {
    const pair = PCT_FLAT_PAIRS.find((p) => p.includes(bestId as PctFlatId));
    if (pair) {
      const other = pair[0] === bestId ? pair[1] : pair[0];
      if (slotAllowed.includes(other)) {
        best = { ...best, id: other, percentHint: other === pair[0] ? true : null };
      }
    }
  }

  // 부옵션 '공격력%'/'공격력'은 이름이 같고 %가 빠질 수 있어 값으로 구분한다.
  // OCR이 %를 놓치면 flat(공격력)이 기본으로 선택되는데, 값이 percent 롤 값이면
  // percent(공격력%)로 바로잡는다. 반대도 마찬가지.
  // 단, 앞자리가 빠진 숫자(0012)는 값이 우연히 percent 롤과 맞아도 믿지 않는다.
  const valueHasLeadingZero = valueMatch != null && /^0\d/.test(valueMatch[1]);
  if (kind !== 'main' && !Number.isNaN(lineValue) && lineValue > 0 && !valueHasLeadingZero) {
    for (const [pctId, flatId] of PCT_FLAT_PAIRS) {
      if (best.id !== pctId && best.id !== flatId) continue;
      const pctRule = STAT_RULES[pctId];
      const flatRule = STAT_RULES[flatId];
      const isPctRoll = pctRule?.possibleValues.some((v) => Math.abs(v - lineValue) < 0.5) ?? false;
      const isFlatRoll = flatRule?.possibleValues.some((v) => Math.abs(v - lineValue) < 0.5) ?? false;
      if (best.id === flatId && isPctRoll && !isFlatRoll) {
        best = { id: pctId, score: best.score, percentHint: true, isSub: best.isSub };
      } else if (best.id === pctId && isFlatRoll && !isPctRoll) {
        best = { id: flatId, score: best.score, percentHint: null, isSub: best.isSub };
      }
    }
  }

  return best;
}

/* ------------------------------------------------------------------ */
/* 숫자 파싱                                                           */
/* ------------------------------------------------------------------ */

interface NumberInfo {
  value: number;
  hasPercent: boolean;
  corrected: boolean;
  /** '0012'처럼 앞자리를 놓쳐 0이 붙은 숫자. 값을 그대로 믿으면 안 된다. */
  leadingZero: boolean;
}

function parseNumber(line: string): NumberInfo | null {
  const m = line.match(/(-?\d+(?:[.,]\d+)?)\s*(%|％)?/);
  if (!m) return null;
  // '2,200'은 소수 2.2가 아니라 2200이다. 천 단위 쉼표를 먼저 처리한다.
  const raw = m[1];
  const value = /^\d{1,3}(,\d{3})+$/.test(raw)
    ? Number(raw.replace(/,/g, ''))
    : Number(raw.replace(',', '.'));
  if (!Number.isFinite(value)) return null;
  const hasPercent = Boolean(m[2]);
  // 소수('0.5')가 아니라 정수 앞에 0이 더 붙은 경우만 표시한다.
  const leadingZero = /^0\d/.test(raw);
  return { value, hasPercent, corrected: false, leadingZero };
}

/** 옵션별 상한을 넘는 값은 소수점 누락으로 보고 10으로 나눈다(검토 필요 표시). */
function fixDecimal(id: SubstatId | MainStatId, value: number, isPercent: boolean): { value: number; corrected: boolean } {
  const max = SUBSTAT_MAX[id as SubstatId];
  if (max == null) return { value, corrected: false };
  // 최대값 바로 위의 작은 오차는 자릿수 누락이 아니라 읽기 오차다.
  // 예: 치명타 피해 29.5% → 28.8% (10으로 나누면 2.95%가 되어 버린다).
  const rule = STAT_RULES[id as SubstatId];
  if (rule && rule.possibleValues.length) {
    const nearest = rule.possibleValues.reduce(
      (best, next) => (Math.abs(next - value) < Math.abs(best - value) ? next : best),
      rule.possibleValues[0],
    );
    const tolerance = rule.kind === 'percent' ? 0.9 : 3.0;
    if (Math.abs(nearest - value) <= tolerance + rule.baseValue * 0.3) return { value, corrected: false };
  }
  if (value > max * 1.02) {
    const scaled = value / 10;
    if (scaled >= 0.1 && scaled <= max * 1.02) return { value: scaled, corrected: true };
  }
  if (!isPercent && value < 1) return { value, corrected: true };
  return { value, corrected: false };
}

/** 값을 가장 가까운 실제 롤 값으로 맞춘다. 머지/투표용. */
export function snapToNearestRoll(id: SubstatId, value: number): number {
  const rule = STAT_RULES[id];
  if (!rule || !rule.possibleValues.length || !Number.isFinite(value)) return value;
  const nearest = rule.possibleValues.reduce(
    (best, next) => (Math.abs(next - value) < Math.abs(best - value) ? next : best),
    rule.possibleValues[0],
  );
  const tol = rule.kind === 'percent' ? 0.9 : 3.0;
  if (Math.abs(nearest - value) <= tol * 2) return nearest;
  return value;
}

/** 값이 그 옵션의 실제 롤 값(1~6롤)인지 확인한다. */
function isRollValue(id: SubstatId, value: number): boolean {
  const base = SUBSTATS.find((s) => s.id === id)?.roll ?? 0;
  if (!base) return false;
  const steps = value / base;
  return Number.isFinite(steps) && steps >= 1 && steps <= 6 && Math.abs(steps - Math.round(steps)) < 0.02;
}

const labelOf = (id: SubstatId | MainStatId): string =>
  SUBSTATS.find((s) => s.id === id)?.label ?? MAIN_STAT_LABEL[id as MainStatId] ?? String(id);

function resolveType(
  id: SubstatId | MainStatId,
  value: number,
  hasPercent: boolean,
  namePercent: boolean | null,
): { ok: boolean; needsReview: boolean; reason: string } {
  const sub = SUBSTATS.find((s) => s.id === id);
  if (!sub) return { ok: true, needsReview: false, reason: '주옵션 후보' };
  if (PERCENT_ONLY.includes(sub.id)) {
    if (!hasPercent) {
      return { ok: true, needsReview: true, reason: '단위(%) 미검출 — 수치를 확인하세요' };
    }
    return { ok: true, needsReview: false, reason: namePercent === true ? 'percent 전용 옵션' : '' };
  }
  if (FLAT_ONLY.includes(sub.id)) {
    if (hasPercent) return { ok: false, needsReview: true, reason: '정수 옵션에 %가 검출됨' };
    if (!Number.isInteger(value)) {
      return { ok: true, needsReview: true, reason: '정수 옵션인데 소수 값 — 확인 필요' };
    }
    return { ok: true, needsReview: false, reason: 'flat 전용 옵션' };
  }
  return { ok: true, needsReview: false, reason: '' };
}

/** 한 줄에 옵션 두 개가 붙어 있으면 옵션명이 시작하는 곳에서 나눈다. */
const SPLIT_KEYS = Array.from(
  new Set(
    ALIASES.flatMap((alias) => alias.keys)
      .map((key) => key.replace(/[^\p{L}\p{N}%]/gu, ''))
      .filter((key) => key.length >= 3),
  ),
)
  .map((key) =>
    [...key]
      .map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .map((ch) => `${ch}\\s*`)
      .join('')
      .replace(/\\s\*$/, ''),
  )
  .sort((a, b) => b.length - a.length);
const STAT_NAME_SPLIT_RE = new RegExp(SPLIT_KEYS.join('|'), 'gi');

function splitStatLine(line: string): string[] {
  const matches = [...line.matchAll(STAT_NAME_SPLIT_RE)];
  if (matches.length < 2) return [line];
  const out: string[] = [];
  for (let i = 0; i < matches.length; i += 1) {
    const start = i === 0 ? 0 : matches[i].index ?? 0;
    const end = i + 1 < matches.length ? matches[i + 1].index ?? line.length : line.length;
    const segment = line.slice(start, end).trim();
    if (segment) out.push(segment);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 메인 파서                                                           */
/* ------------------------------------------------------------------ */

export function parseOcrText(
  text: string,
  opts: { mainStat?: MainStatId | null; existing?: SubstatId[] } = {},
): ParseResult {
  const warnings: string[] = [];
  const rows: ParsedRow[] = [];
  let mainCandidate: ParsedRow | null = null;
  const existing = new Set(opts.existing ?? []);

  // cleanLine이 공백을 하나로 줄이기 전에, OCR이 한 줄에 붙여 놓은
  // '공격력 19    치명타 확률 2.4%' 같은 구간을 먼저 나눈다.
  const rawLines = text
    .split(/\r?\n/)
    .flatMap((line) => line.split(/\s{2,}|\t|\|/))
    .map(cleanLine)
    .map(stripUiNoise)
    .flatMap(splitStatLine)
    .map(normalizeNumberSpacing)
    .filter((line) => {
      if (!line) return false;
      // 특수문자만 남은 잡음 줄(예: "#*(#₩<,)₩&")은 버린다.
      const meaningful = line.replace(/[^\p{L}\p{N}%]/gu, '');
      // '9' 같은 한 자리 부옵션 수치도 남긴다.
      return meaningful.length >= 2 || /\d/.test(line);
    });
  const lines = rawLines;

  const push = (name: NameMatch, num: NumberInfo, raw: string) => {
    const isSub = name.isSub;
    let statId = name.id;
    let value = num.value;
    let decimalFixed = false;

    // '치명타 확률 144'처럼 소수점을 빠뜨린 % 값을 먼저 되돌린다.
    if (isSub && PERCENT_ONLY.includes(statId as SubstatId) && value > 100) {
      const scaled = value / 10;
      if (scaled <= (SUBSTAT_MAX[statId as SubstatId] ?? Infinity) * 1.02) {
        value = scaled;
        decimalFixed = true;
      }
    }
    // 잘못 붙은 %를 값 범위로 바로잡는다. 공격력%는 18%가 최대라 19 이상은 공격력 고정값이다.
    // 단, 30%처럼 % 주옵션으로 나올 수 있는 값은 그대로 둔다.
    if (isSub) {
      // 값이 flat 롤 값이면 pct→flat으로 전환한다.
      if (statId === 'atkPct' && value > SUBSTAT_MAX.atkPct * 1.02 && value <= SUBSTAT_MAX.atkFlat && isRollValue('atkFlat', value)) statId = 'atkFlat';
      else if (statId === 'hpPct' && value > SUBSTAT_MAX.hpPct * 1.02 && value <= SUBSTAT_MAX.hpFlat && isRollValue('hpFlat', value)) statId = 'hpFlat';
      else if (statId === 'defPct' && value > SUBSTAT_MAX.defPct * 1.02 && value <= SUBSTAT_MAX.defFlat && isRollValue('defFlat', value)) statId = 'defFlat';
      // 반대: 값이 percent 롤 값이면 flat→pct로 전환한다 (OCR이 %를 놓친 경우).
      // 앞자리가 빠진 숫자(0012)는 값이 우연히 percent 롤과 맞아도 믿지 않는다.
      else if (!num.leadingZero && statId === 'atkFlat' && isRollValue('atkPct', value) && !isRollValue('atkFlat', value)) statId = 'atkPct';
      else if (!num.leadingZero && statId === 'hpFlat' && isRollValue('hpPct', value) && !isRollValue('hpFlat', value)) statId = 'hpPct';
      else if (!num.leadingZero && statId === 'defFlat' && isRollValue('defPct', value) && !isRollValue('defFlat', value)) statId = 'defPct';
    }
    const unitFixed = isSub && statId !== name.id;
    const maxSub = SUBSTAT_MAX[statId as SubstatId];
    const mainMax = MAIN_STAT_MAX[statId as MainStatId] ?? 0;
    // 주옵션으로 나올 수 있는지: 주옵션 최대값 안에 있는 값만 가능하다.
    // 96%처럼 주옵션 최대(24%)를 넘는 값은 소수점이 빠진 부옵션 9.6%다.
    const canBeMain = isSub && mainMax > 0 && value <= mainMax * 1.05;
    // 주옵션을 이미 찾은 뒤에 나온 10배 값은 부옵션의 소수점 누락으로 본다.
    if (isSub && canBeMain && mainCandidate && statId !== mainCandidate.statId) {
      const scaled = value / 10;
      if (isRollValue(statId as SubstatId, scaled)) {
        value = scaled;
        decimalFixed = true;
      }
    }
    // 부옵션 상한을 넘어야 주옵션 후보다. 1.05는 읽기 오차 허용이다.
    const mainLike = isSub && maxSub != null && canBeMain && value > maxSub * 1.05;
    const fixedBase = isSub && !mainLike ? fixDecimal(statId, value, num.hasPercent) : { value, corrected: false };
    const fixed = {
      value: fixedBase.value,
      corrected: fixedBase.corrected || decimalFixed || num.leadingZero,
    };
    const finalValue = fixed.value;
    const type = resolveType(statId, finalValue, num.hasPercent, name.percentHint);
    const numberScore = num.hasPercent ? 1 : name.percentHint === false ? 1 : 0.85;
    const rangeScore = finalValue > 0 && finalValue <= 1000 ? 1 : 0.5;
    const confidence = Math.min(1, 0.45 * name.score + 0.35 * numberScore + 0.2 * rangeScore);
    // 단위는 고친 옵션 종류를 따른다. 공격력 19%처럼 %가 붙어도 고정값이면 %가 아니다.
    const isPercent = PERCENT_ONLY.includes(statId as SubstatId);

    const alternatives: ParsedRow['alternatives'] = [];
    if (statId === 'atkFlat' && num.hasPercent) alternatives.push({ statId: 'atkPct', value: finalValue, label: '공격력%', confidence: 0.7 });
    if (statId === 'hpFlat' && num.hasPercent) alternatives.push({ statId: 'hpPct', value: finalValue, label: 'HP%', confidence: 0.7 });
    if (statId === 'defFlat' && num.hasPercent) alternatives.push({ statId: 'defPct', value: finalValue, label: '방어력%', confidence: 0.7 });
    if (statId === 'penFlat' && num.hasPercent) alternatives.push({ statId: 'penRate', value: finalValue, label: '관통률', confidence: 0.6 });

    const reasons: string[] = [];
    if (name.correctedFrom) {
      const correctedLabel = labelOf(statId);
      if (name.correctedFrom !== norm(correctedLabel)) {
        reasons.push(`이름 보정: '${name.correctedFrom}' → ${correctedLabel}`);
      }
    }
    if (type.reason) reasons.push(type.reason);
    if (num.leadingZero) reasons.push('앞자리 숫자를 놓쳤을 수 있습니다 — 값을 확인하세요');
    if (decimalFixed) reasons.push('소수점 위치를 보정했습니다');
    if (unitFixed) reasons.push('단위를 값에 맞게 보정했습니다');
    if (reasons.length) reasons.push('확인 필요');

    const row: ParsedRow = {
      raw,
      statId,
      value: finalValue,
      isPercent,
      confidence: Math.round(confidence * 100) / 100,
      needsReview:
        !type.ok ||
        type.needsReview ||
        confidence < 0.8 ||
        fixed.corrected ||
        unitFixed ||
        (statId === 'penRate' && isSub === false && opts.mainStat != null),
      reason: reasons.join(' · '),
      alternatives,
    };

    if (!isSub || mainLike) {
      if (mainLike) {
        row.reason = `${row.reason ? `${row.reason} · ` : ''}부옵션 범위를 넘는 수치 — 주옵션 후보로 분류`;
        // 앞자리를 놓친 숫자는 주옵션이어도 그대로 믿지 않는다.
        if (!num.leadingZero) row.needsReview = false;
      }
      if (!mainCandidate || row.confidence >= mainCandidate.confidence) mainCandidate = row;
      return;
    }

    const subId = statId as SubstatId;
    if (existing.has(subId)) {
      warnings.push(`이미 입력된 옵션과 중복: ${substatLabel(subId)} — 무시됨`);
      return;
    }
    if (opts.mainStat && (subId as string) === (opts.mainStat as string)) {
      warnings.push(`주옵션과 같은 옵션: ${substatLabel(subId)} — 무시됨`);
      return;
    }
    rows.push(row);
    existing.add(subId);
  };

  // 이름 줄과 수치 줄이 따로 읽혀도 순서대로 짝을 맞춘다.
  // 예: 이름 4줄 뒤에 수치 4줄이 오는 표 형태.
  const pendingNames: { name: NameMatch; raw: string }[] = [];
  const orphanNumbers: { num: NumberInfo; raw: string }[] = [];
  const isValueLine = (num: NumberInfo, line: string) =>
    num.hasPercent || /[.,]/.test(line.replace(/[^\d.,]/g, '')) || num.value >= 9;
  /** 이름-수치 짝의 품질 점수. 실제 롤 값이면 높다. */
  const pairQuality = (name: NameMatch, num: NumberInfo): number => {
    let score = name.score * 0.5;
    const sub = SUBSTATS.find((s) => s.id === name.id);
    if (sub) {
      if (validationStatusForValue(name.id as SubstatId, num.value, num.hasPercent) === 'VALID') score += 1;
      else {
        const pv: number[] = STAT_RULES[name.id as SubstatId]?.possibleValues ?? [];
        if (pv.length) {
          const nearest = pv.reduce((a, b) => (Math.abs(b - num.value) < Math.abs(a - num.value) ? b : a), pv[0]);
          const tol = sub.kind === 'percent' ? 0.9 : 3.0;
          if (Math.abs(nearest - num.value) <= tol * 2) score += 0.4;
        }
      }
    } else {
      const mm = MAIN_STAT_MAX[name.id as MainStatId] ?? 0;
      if (mm > 0 && num.value <= mm * 1.05) score += 0.6;
    }
    if (num.hasPercent === (name.percentHint === true)) score += 0.2;
    return score;
  };

  /** 남은 이름과 수치를 모든 짝 조합 중 가장 품질이 높은 조합으로 맞춘다. */
  const optimalPair = (names: { name: NameMatch; raw: string }[], nums: { num: NumberInfo; raw: string }[]) => {
    const n = Math.min(names.length, nums.length);
    if (n === 0) return;
    const usedNum = new Set<number>();
    // 순열 탐색 (최대 4! = 24회)
    let bestOrder: number[] = nums.map((_, i) => i).slice(0, n);
    let bestScore = -1;
    const permute = (start: number, current: number[]) => {
      if (start === n) {
        const s = current.reduce((a, numIdx, i) => a + pairQuality(names[i].name, nums[numIdx].num), 0);
        if (s > bestScore) {
          bestScore = s;
          bestOrder = [...current];
        }
        return;
      }
      for (let i = 0; i < nums.length; i += 1) {
        if (usedNum.has(i)) continue;
        usedNum.add(i);
        current.push(i);
        permute(start + 1, current);
        current.pop();
        usedNum.delete(i);
      }
    };
    permute(0, []);
    for (let i = 0; i < n; i += 1) {
      const name = names[i];
      const number = nums[bestOrder[i]];
      push(name.name, number.num, `${name.raw} ${number.raw}`.trim());
    }
  };

  const pairPending = () => {
    optimalPair(pendingNames.splice(0), orphanNumbers.splice(0));
  };

  for (const line of lines) {
    const name = matchName(line);
    const num = parseNumber(line);

    if (!num && name) {
      // 수치 열이 이름 열보다 먼저 읽힌 표는 기다리지 않고 바로 짝을 맞춘다.
      const before = orphanNumbers.shift();
      if (before) push(name, before.num, `${before.raw} ${line}`.trim());
      else pendingNames.push({ name, raw: line });
      continue;
    }
    if (num && !name) {
      const next = pendingNames.shift();
      if (next && isValueLine(num, line)) {
        push(next.name, num, `${next.raw} ${line}`.trim());
        continue;
      }
      if (next) pendingNames.unshift(next);
      if (isValueLine(num, line)) orphanNumbers.push({ num, raw: line });
      else warnings.push(`옵션명 미인식: "${line.slice(0, 40)}"`);
      continue;
    }
    if (!num) {
      if (line.replace(/[^\p{L}]/gu, '').length >= 2) warnings.push(`수치 미인식: "${line.slice(0, 40)}"`);
      continue;
    }
    if (!name) {
      warnings.push(`옵션명 미인식: "${line.slice(0, 40)}"`);
      continue;
    }
    push(name, num, line);
  }

  // 수치가 이름보다 먼저 읽힌 경우에도 순서대로 짝을 맞춘다.
  pairPending();

  // 행 단위 중복 제거: 같은 옵션은 신뢰도 높은 행만 유지
  const best = new Map<string, ParsedRow>();
  for (const r of rows) {
    const key = String(r.statId);
    const cur = best.get(key);
    if (!cur || r.confidence > cur.confidence) best.set(key, r);
  }

  return { rows: Array.from(best.values()), mainCandidate, warnings };
}

/** 여러 전처리 결과 중 더 잘 읽힌 파싱을 고른다. */
export function pickBestParse(results: ParseResult[]): ParseResult {
  const score = (r: ParseResult) =>
    r.rows.reduce((a, row) => a + row.confidence, 0) +
    r.rows.length * 0.6 +
    (r.mainCandidate ? 0.4 : 0) -
    r.warnings.length * 0.05;
  let best = results[0];
  for (const r of results) if (score(r) > score(best)) best = r;
  return best;
}

const isSubstatRow = (row: ParsedRow): boolean =>
  !!row.statId && SUBSTATS.some((s) => s.id === row.statId);

/** 값이 그 옵션의 실제 롤 값인지 확인한다. 엔진끼리 값이 갈릴 때 유효한 값을 우선한다. */
const isValidSubstatRow = (row: ParsedRow): boolean =>
  isSubstatRow(row) &&
  row.value != null &&
  validationStatusForValue(row.statId as SubstatId, Number(row.value), row.isPercent) === 'VALID';

/**
 * 상세 패널/중앙 크롭처럼 여러 영역의 결과를 합친다.
 * 같은 옵션은 신뢰도가 높은 행을 남기고, 서로 다른 옵션은 모두 살린다.
 */
export function mergeParseResults(results: ParseResult[]): ParseResult {
  const warnings: string[] = [];
  const mainCandidates: ParsedRow[] = [];
  const groups = new Map<string, ParsedRow[]>();

  for (const result of results) {
    for (const row of result.rows) {
      const key = String(row.statId);
      const list = groups.get(key) ?? [];
      list.push(row);
      groups.set(key, list);
    }
    if (result.mainCandidate) mainCandidates.push(result.mainCandidate);
    for (const warning of result.warnings) {
      if (!warnings.includes(warning)) warnings.push(warning);
    }
  }

  const rows: ParsedRow[] = [];
  for (const list of groups.values()) {
    // 같은 값을 낸 읽기가 몇 번인지 센다. 여러 번/두 엔진이 같은 값을 내면 신뢰한다.
    // 값이 약간 어긋나도(9.5 vs 9.6) 가장 가까운 롤 값으로 묶어 투표한다.
    const byValue = new Map<string, ParsedRow[]>();
    for (const row of list) {
      const raw = Number(row.value);
      const snapped =
        row.statId && SUBSTATS.some((s) => s.id === row.statId)
          ? snapToNearestRoll(row.statId as SubstatId, raw)
          : raw;
      const vk = String(Math.round(snapped * 10) / 10);
      const bucket = byValue.get(vk) ?? [];
      bucket.push(row);
      byValue.set(vk, bucket);
    }
    // 실제 롤 값이 아닌 후보(예: 공격력 9)는 유효한 후보(공격력 19)가 있으면 버린다.
    const buckets = [...byValue.entries()];
    const validBuckets = buckets.filter(([, bucket]) => bucket.every(isValidSubstatRow));
    const candidates = validBuckets.length ? validBuckets : buckets;
    let bestKey = '';
    let bestScore = -1;
    for (const [vk, bucket] of candidates) {
      const maxConf = bucket.reduce((a, r) => Math.max(a, r.confidence), 0);
      const score = bucket.length + maxConf;
      if (score > bestScore) {
        bestScore = score;
        bestKey = vk;
      }
    }
    const chosenBucket = byValue.get(bestKey) ?? list;
    const chosen = chosenBucket.reduce((a, b) => (b.confidence > a.confidence ? b : a), chosenBucket[0]);
    const agreeing = chosenBucket.length;
    const total = list.length;
    // 서로 다른 값이 갈렸고 표가 적게 모이면 확인 필요로 남긴다.
    const conflict = byValue.size > 1 && agreeing < total * 0.6;
    const lowSupport = total >= 3 && agreeing === 1;
    // 읽은 값이 롤 값으로 보정된 경우 확인 필요로 남긴다.
    const valueSnapped = Math.abs(Number(chosen.value) - Number(bestKey)) > 0.001;
    const boosted = Math.min(1, chosen.confidence + (agreeing > 1 ? 0.09 * Math.min(3, agreeing - 1) : 0));
    rows.push({
      ...chosen,
      confidence: Math.round(boosted * 100) / 100,
      needsReview: chosen.needsReview || conflict || lowSupport || valueSnapped,
      reason: conflict
        ? `${chosen.reason ? `${chosen.reason} · ` : ''}읽은 값이 갈려 가장 많이 나온 값으로 정했습니다(확인 필요)`
        : valueSnapped
          ? `${chosen.reason ? `${chosen.reason} · ` : ''}롤 값으로 보정(확인 필요)`
          : chosen.reason,
    });
  }

  let mainCandidate: ParsedRow | null = null;
  if (mainCandidates.length) {
    // 부옵션과 같이 주옵션도 여러 번 읽은 값을 투표한다.
    const byStat = new Map<string, ParsedRow[]>();
    for (const row of mainCandidates) {
      const key = String(row.statId);
      const list = byStat.get(key) ?? [];
      list.push(row);
      byStat.set(key, list);
    }
    let bestKey = '';
    let bestScore = -1;
    for (const [key, list] of byStat) {
      const maxConf = list.reduce((a, r) => Math.max(a, r.confidence), 0);
      const score = list.length + maxConf;
      if (score > bestScore) {
        bestScore = score;
        bestKey = key;
      }
    }
    const picked = byStat.get(bestKey) ?? mainCandidates;
    mainCandidate = picked.reduce((a, b) => (b.confidence >= a.confidence ? b : a), picked[0]);
    if (byStat.size > 1) {
      warnings.push('주옵션 후보가 여러 개로 갈렸습니다 — 확인 필요');
      mainCandidate = {
        ...mainCandidate,
        needsReview: true,
        reason: `${mainCandidate.reason ? `${mainCandidate.reason} · ` : ''}주옵션 후보가 갈렸습니다(확인 필요)`,
      };
    }
  }
  // 같은 옵션이 한 크롭에서는 주옵션, 다른 크롭에서는 부옵션으로 읽히면
  // 주옵션 판정을 우선하고 부옵션 목록에서는 제거한다(한 디스크에 동시에 존재할 수 없음).
  const mainId = mainCandidate?.statId;
  return {
    rows: mainId ? rows.filter((row) => row.statId !== mainId) : rows,
    mainCandidate,
    warnings,
  };
}

export const OCR_PROVIDER_NOTE =
  '이미지/카메라 인식은 이름은 PaddleOCR(한국어 모델), 숫자는 Tesseract로 나눠 읽습니다. PaddleOCR이 읽은 이름은 디스크 세트·옵션 이름 목록과 자모 유사도로 보정하고(예: 치묭타학률 → 치명타 확률, 딱따구리 일렉뜨로 → 딱따구리 일렉트로), Tesseract가 읽은 숫자는 실제로 나올 수 있는 값(번호 1~6, 레벨 0/3/6/9/12/15, 레벨별 주옵션 수치, 부옵션 1~6롤 수치)에 맞춰 보정합니다. 정밀 읽기에서는 한글 Tesseract로 불확실한 이름을 한 번 더 확인합니다. 디스크 이미지는 기기 밖으로 보내지 않습니다. 텍스트 붙여넣기 분석은 항상 동작합니다.';


/** 캐릭터 스펙 화면 OCR 텍스트에서 기본 수치를 읽는다. */
export function parseCharacterSpec(text: string): Partial<BaseStats> {
  const out: Partial<BaseStats> = {};
  const combined = text.replace(/\r?\n/g, ' ');
  const find = (labels: string[]): number | undefined => {
    for (const label of labels) {
      const re = new RegExp(label + '\\s*[:：]?\\s*(-?\\d+(?:[.,]\\d+)?)', 'i');
      const m = combined.match(re);
      if (m) {
        const v = Number(m[1].replace(',', '.'));
        if (Number.isFinite(v)) return v;
      }
    }
    return undefined;
  };
  const atk = find(['공격력', 'ATK', 'Attack']);
  if (atk !== undefined) out.atk = atk;
  const def = find(['방어력', 'DEF', 'Defense']);
  if (def !== undefined) out.def = def;
  const hp = find(['HP', '체력', '생명력', 'Health']);
  if (hp !== undefined) out.hp = hp;
  const critRate = find(['치명타\\s*확률', '치확', 'Crit\\s*Rate']);
  if (critRate !== undefined) out.critRate = critRate;
  const critDmg = find(['치명타\\s*피해', '치피', 'Crit\\s*Dmg', 'Crit\\s*Damage']);
  if (critDmg !== undefined) out.critDmg = critDmg;
  const penRate = find(['관통률', '관통율', 'Pen\\s*Rate', 'Penetration\\s*Rate']);
  if (penRate !== undefined) out.penRate = penRate;
  const impact = find(['충격력', 'Impact']);
  if (impact !== undefined) out.impact = impact;
  const anomalyProficiency = find(['이상\\s*마스터리', '이상마스터리', 'Anomaly\\s*Proficiency']);
  if (anomalyProficiency !== undefined) out.anomalyProficiency = anomalyProficiency;
  const anomalyMastery = find(['이상\\s*장악력', '이상장악력', 'Anomaly\\s*Mastery']);
  if (anomalyMastery !== undefined) out.anomalyMastery = anomalyMastery;
  const energyRegen = find(['에너지\\s*자동\\s*회복', '에너지회복', 'Energy\\s*Regen']);
  if (energyRegen !== undefined) out.energyRegen = energyRegen;
  return out;
}
