/**
 * OCR 보정 공통 엔진.
 *
 * - 글자(PaddleOCR): 한글을 초성·중성·종성 자모로 나눠 비교해 가장 가까운
 *   표준 옵션/세트 이름을 찾는다. 예: '치묭타학률' → '치명타 확률'.
 * - 숫자(Tesseract): 숫자 자리에 잘못 읽힌 글자를 숫자로 되돌리고,
 *   디스크에서 나올 수 있는 값 목록 중 가장 그럴듯한 값으로 맞춘다.
 */

const HANGUL_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const HANGUL_JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const HANGUL_JONG = [
  '',
  'ㄱ',
  'ㄲ',
  'ㄳ',
  'ㄴ',
  'ㄵ',
  'ㄶ',
  'ㄷ',
  'ㄹ',
  'ㄺ',
  'ㄻ',
  'ㄼ',
  'ㄽ',
  'ㄾ',
  'ㄿ',
  'ㅀ',
  'ㅁ',
  'ㅂ',
  'ㅄ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
];

const VOWELS = new Set([...HANGUL_JUNG]);
const CONSONANTS = new Set([...HANGUL_CHO, ...HANGUL_JONG.filter(Boolean)]);

const pairKey = (a: string, b: string): string => (a < b ? a + b : b + a);
const makePairSet = (pairs: string[]): Set<string> =>
  new Set(pairs.flatMap((pair) => [pairKey(pair[0], pair[1]), pairKey(pair[1], pair[0])]));

/** OCR에서 자주 섞이는 모음 쌍. */
const VOWEL_CONFUSIONS = makePairSet([
  'ㅛㅕ',
  'ㅏㅗ',
  'ㅜㅠ',
  'ㅡㅜ',
  'ㅓㅗ',
  'ㅏㅓ',
  'ㅐㅔ',
  'ㅒㅖ',
  'ㅘㅝ',
  'ㅏㅘ',
  'ㅗㅘ',
  'ㅓㅝ',
  'ㅙㅞ',
  'ㅚㅙ',
  'ㅕㅑ',
  'ㅣㅓ',
  'ㅗㅜ',
  'ㅡㅓ',
]);

/** OCR에서 자주 섞이는 자음 쌍. */
const CONSONANT_CONFUSIONS = makePairSet(['ㄱㅋ', 'ㄷㅌ', 'ㅂㅍ', 'ㅅㅆ', 'ㅈㅊ', 'ㅁㅇ', 'ㄹㄴ', 'ㅎㅇ']);

/** 글자 하나를 고치는 비용. 작을수록 비슷한 글자다. */
function substitutionCost(a: string, b: string): number {
  if (a === b) return 0;
  const key = pairKey(a, b);
  if (VOWELS.has(a) && VOWELS.has(b)) return VOWEL_CONFUSIONS.has(key) ? 0.3 : 0.55;
  if (CONSONANTS.has(a) && CONSONANTS.has(b)) return CONSONANT_CONFUSIONS.has(key) ? 0.4 : 0.85;
  return 1;
}

/** 한글 음절을 초성·중성·종성 자모로 나눈다. 한글이 아닌 글자는 그대로 둔다. */
export function decomposeToJamo(text: string): string[] {
  const out: string[] = [];
  for (const ch of text.normalize('NFC')) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0xac00 && code <= 0xd7a3) {
      const index = code - 0xac00;
      out.push(HANGUL_CHO[Math.floor(index / 588)]);
      out.push(HANGUL_JUNG[Math.floor((index % 588) / 28)]);
      const jong = index % 28;
      if (jong > 0) out.push(HANGUL_JONG[jong]);
    } else if (ch.trim()) {
      out.push(ch.toLowerCase());
    }
  }
  return out;
}

function jamoDistance(a: string[], b: string[]): number {
  const n = a.length;
  const m = b.length;
  let prev = new Float64Array(m + 1);
  let cur = new Float64Array(m + 1);
  for (let j = 0; j <= m; j += 1) prev[j] = j;
  for (let i = 1; i <= n; i += 1) {
    cur[0] = i;
    for (let j = 1; j <= m; j += 1) {
      const replace = prev[j - 1] + substitutionCost(a[i - 1], b[j - 1]);
      const remove = prev[j] + 1;
      const insert = cur[j - 1] + 1;
      cur[j] = Math.min(replace, remove, insert);
    }
    const swap = prev;
    prev = cur;
    cur = swap;
  }
  return prev[m];
}

/**
 * 두 글자열의 OCR 자모 유사도(0~1).
 * 1이면 자모까지 같고, 0.72 이상이면 한두 글자 오인식으로 본다.
 */
export function ocrSimilarity(a: string, b: string): number {
  const ja = decomposeToJamo(a);
  const jb = decomposeToJamo(b);
  if (!ja.length || !jb.length) return 0;
  const distance = jamoDistance(ja, jb);
  return Math.max(0, 1 - distance / Math.max(ja.length, jb.length));
}

/** 이 값 이상이면 OCR 오인식 이름을 표준 이름으로 보정한다. */
export const OCR_FUZZY_THRESHOLD = 0.72;

/* ------------------------------------------------------------------ */
/* 숫자 OCR 보정 (Tesseract용)                                         */
/* ------------------------------------------------------------------ */

/**
 * Tesseract가 숫자 자리에 잘못 읽기 쉬운 글자를 숫자로 되돌린다.
 * 예: 'lS%' → '15%', '2B%' → '28%', '2,4%' → '2.4%', 'A.2%' → '4.2%'.
 */
const DIGIT_LOOKALIKES: [RegExp, string][] = [
  [/[gqQ]/g, '9'],
  [/[OoD]/g, '0'],
  [/[lI|丨!]/g, '1'],
  [/[Zz]/g, '2'],
  [/A/g, '4'],
  [/[Ss]/g, '5'],
  [/[Gg]/g, '6'],
  [/b/g, '6'],
  [/T/g, '7'],
  [/\?/g, '7'],
  [/B/g, '8'],
];

const DIGIT_LOOKALIKE_CHAR = /[gqQOoDlI|丨!ZzASsGgbT?B]/;
const LETTER_CHAR = /[A-Za-z\u3131-\u318E\uAC00-\uD7A3]/;

/**
 * 토큰이 숫자/숫자 유사 글자로만 이루어졌는지 확인한다.
 * 'S급'이나 'Slot'처럼 일반 글자가 섞인 토큰은 숫자로 바꾸지 않는다.
 */
function isNumericLookalikeToken(token: string): boolean {
  for (const ch of token) {
    if (LETTER_CHAR.test(ch) && !DIGIT_LOOKALIKE_CHAR.test(ch)) return false;
  }
  return true;
}

/** 숫자 OCR 결과에서 글자 혼동·띄어쓰기·천 단위 쉼표를 정리한다. */
export function normalizeOcrNumberText(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[%％&]/g, '%')
    .replace(/\S+/g, (token) => {
      if (!isNumericLookalikeToken(token)) return token;
      let out = token;
      for (const [re, rep] of DIGIT_LOOKALIKES) out = out.replace(re, rep);
      return out;
    })
    .replace(/(\d)\s*([.,])\s*(\d)/g, '$1$2$3')
    .replace(/\d{1,3}(?:,\d{3})+(?!\d)/g, (m) => m.replace(/,/g, ''))
    .replace(/,/g, '.')
    .replace(/(\d)\s+(\d)/g, '$1$2')
    .replace(/\s*%/g, '%')
    .replace(/[^0-9.%]/g, ' ')
    .trim();
}

export interface OcrNumberToken {
  token: string;
  value: number;
  hasPercent: boolean;
  leadingZero: boolean;
}

/** 정리한 숫자 글자에서 첫 숫자를 꺼낸다. 레벨 0도 허용한다. */
export function parseOcrNumberText(text: string): OcrNumberToken | null {
  const cleaned = normalizeOcrNumberText(text);
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const token = match[1];
  const value = Number(token);
  if (!Number.isFinite(value) || value < 0) return null;
  return {
    token,
    value,
    hasPercent: cleaned.includes('%'),
    leadingZero: /^0\d/.test(token),
  };
}

/** 두 숫자 글자열에서 숫자만 비교한 유사도(0~1). 소수점 위치 차이는 무시한다. */
function ocrDigitSimilarity(a: string, b: string): number {
  const da = normalizeOcrNumberText(a).replace(/[^0-9]/g, '');
  const db = normalizeOcrNumberText(b).replace(/[^0-9]/g, '');
  if (!da.length || !db.length) return 0;
  if (da === db) return 1;
  const n = da.length;
  const m = db.length;
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i += 1) {
    const cur = [i];
    for (let j = 1; j <= m; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (da[i - 1] === db[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return Math.max(0, 1 - prev[m] / Math.max(n, m));
}

export interface NumericChoice {
  value: number;
  corrected: boolean;
  score: number;
}

/**
 * 읽은 숫자를 '나올 수 있는 값' 목록 중 가장 그럴듯한 값으로 맞춘다.
 * 값 차이와 함께 OCR이 읽은 숫자 글자 모양(자리·소수점 무시)을 같이 비교한다.
 * 예: '9.0%'은 치명타 피해 후보 [4.8, 9.6, …] 중 9.6에 가장 가깝다.
 */
export function pickClosestNumber(
  value: number,
  candidates: number[],
  opts: { rawText?: string; tolerance?: number } = {},
): NumericChoice {
  if (!candidates.length) return { value, corrected: false, score: 1 };
  const exact = candidates.find((c) => Math.abs(c - value) < 0.001);
  if (exact != null) return { value: exact, corrected: false, score: 1 };
  const rawText = opts.rawText ?? '';
  const tolerance = Math.max(0.01, opts.tolerance ?? 1);
  let best = candidates[0];
  let bestScore = -Infinity;
  let bestDiff = Infinity;
  for (const c of candidates) {
    const diff = Math.abs(c - value);
    const digitSim = rawText ? ocrDigitSimilarity(rawText, String(c)) : 0;
    const close = Math.max(0, 1 - diff / (tolerance * 2));
    const score = close * 0.55 + digitSim * 0.45;
    if (score > bestScore + 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && diff < bestDiff)) {
      best = c;
      bestScore = score;
      bestDiff = diff;
    }
  }
  return { value: best, corrected: true, score: Math.max(0, bestScore) };
}

export interface AllowedNumberReading {
  value: number;
  corrected: boolean;
  raw: string;
}

export interface AllowedNumberCandidate {
  value: number;
  votes: number;
  exactVotes: number;
  raws: string[];
}

/**
 * 여러 글자 후보를 허용 값별로 묶는다. 번호·레벨처럼 후보가 갈릴 때
 * 투표 수와 정확히 읽힌 횟수를 함께 보고 고르기 위해서다.
 */
export function collectAllowedNumberCandidates(texts: string[], allowed: number[]): AllowedNumberCandidate[] {
  if (!allowed.length) return [];
  const groups = new Map<number, AllowedNumberCandidate>();
  for (const text of texts) {
    const reading = correctAllowedNumber(text, allowed);
    if (!reading) continue;
    const group = groups.get(reading.value) ?? { value: reading.value, votes: 0, exactVotes: 0, raws: [] };
    group.votes += 1;
    if (!reading.corrected) group.exactVotes += 1;
    if (reading.raw && !group.raws.includes(reading.raw)) group.raws.push(reading.raw);
    groups.set(reading.value, group);
  }
  return [...groups.values()].sort((a, b) => b.exactVotes - a.exactVotes || b.votes - a.votes || a.value - b.value);
}

/**
 * 디스크 번호(1~6)·강화 레벨(0/3/6/9/12/15)처럼 정해진 값만 읽는다.
 * 읽은 숫자가 목록 밖이면 가장 가까운 허용 값으로 보정한다.
 */
export function correctAllowedNumber(text: string, allowed: number[]): AllowedNumberReading | null {
  if (!allowed.length) return null;
  const parsed = parseOcrNumberText(text);
  if (!parsed) return null;
  const original = text.normalize('NFKC').trim();
  // 'S'→5, 'lS'→15처럼 글자를 숫자로 되돌린 경우도 보정으로 표시한다.
  const hadLookalike = DIGIT_LOOKALIKE_CHAR.test(original);
  const span = allowed.length > 1 ? allowed[allowed.length - 1] - allowed[0] : 0;
  const tolerance = Math.max(1, span / Math.max(1, allowed.length - 1) / 2);
  const choice = pickClosestNumber(parsed.value, allowed, { rawText: text, tolerance });
  return { value: choice.value, corrected: choice.corrected || hadLookalike, raw: original };
}
