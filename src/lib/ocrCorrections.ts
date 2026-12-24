/**
 * OCR 로컬 보정 통계.
 *
 * 사용자가 미리보기에서 고친 값만 이 기기의 localStorage에 저장한다.
 * 원문 OCR 글자(보정 전)를 키로, 사용자가 확정한 표준 값을 대상으로 기억한다.
 * 정확히 표준 값으로 읽힌 경우는 호출자가 exact로 표시해 기록하지 않는다.
 */

export type OcrCorrectionKind = 'setName' | 'mainName' | 'subName' | 'slot' | 'level' | 'subValue';

export interface OcrCorrectionInput {
  kind: OcrCorrectionKind;
  /** 보정 전 OCR 원문. */
  raw: string;
  /** 사용자가 확정한 표준 값(세트 id, 옵션 id, 번호, 레벨, 롤 수). */
  target: string;
  /** 부옵션 수치처럼 문맥(옵션 id)이 필요한 경우. */
  context?: string;
  /** OCR이 이미 표준 값으로 정확히 읽은 경우 true. 기록하지 않는다. */
  exact?: boolean;
}

export interface OcrCorrectionEntry {
  kind: OcrCorrectionKind;
  key: string;
  target: string;
  count: number;
  updatedAt: number;
}

export const OCR_CORRECTION_STORAGE_KEY = 'diski.ocrCorrections.v1';
export const MAX_OCR_CORRECTIONS = 300;
const MAX_KEY_LENGTH = 64;

const NAMES = new Set<OcrCorrectionKind>(['setName', 'mainName', 'subName']);

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** 원문을 종류별로 정규화해 같은 오인식이 다시 와도 찾을 수 있게 한다. */
export function normalizeCorrectionRaw(kind: OcrCorrectionKind, raw: string): string {
  const base = raw.normalize('NFKC').toLowerCase();
  if (NAMES.has(kind)) {
    // 옵션/세트 이름은 글자만 남긴다. 숫자·+N·기호·공백은 OCR마다 달라진다.
    return base.replace(/[^\p{L}]/gu, '').slice(0, MAX_KEY_LENGTH);
  }
  // 숫자/수치 원문은 글자 오인식(S, l 등)도 키에 남긴다. %는 표기 차이만 있으므로 뺀다.
  return base
    .replace(/\s+/g, '')
    .replace(/[^\p{L}\p{N}.,+\-]/gu, '')
    .slice(0, 32);
}

export function correctionKey(kind: OcrCorrectionKind, raw: string, context = ''): string {
  const key = normalizeCorrectionRaw(kind, raw);
  if (!key) return '';
  const ctx = context.trim().toLowerCase();
  return ctx ? `${ctx}|${key}` : key;
}

function isEntry(value: unknown): value is OcrCorrectionEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Partial<OcrCorrectionEntry>;
  return (
    typeof e.kind === 'string' &&
    (e.kind === 'setName' ||
      e.kind === 'mainName' ||
      e.kind === 'subName' ||
      e.kind === 'slot' ||
      e.kind === 'level' ||
      e.kind === 'subValue') &&
    typeof e.key === 'string' &&
    e.key.length > 0 &&
    typeof e.target === 'string' &&
    e.target.length > 0 &&
    typeof e.count === 'number' &&
    Number.isFinite(e.count) &&
    typeof e.updatedAt === 'number' &&
    Number.isFinite(e.updatedAt)
  );
}

function readEntries(): OcrCorrectionEntry[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(OCR_CORRECTION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).map((e) => ({
      kind: e.kind,
      key: e.key,
      target: e.target,
      count: Math.max(1, Math.min(99, Math.round(e.count))),
      updatedAt: e.updatedAt,
    }));
  } catch {
    return [];
  }
}

function writeEntries(entries: OcrCorrectionEntry[]): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(OCR_CORRECTION_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // 저장 공간이 막히면 다음 읽기에도 적용하지 못한다. 앱 동작은 계속한다.
  }
}

/** 저장된 보정 대상을 찾는다. 없으면 null. */
export function lookupOcrCorrection(kind: OcrCorrectionKind, raw: string, context = ''): string | null {
  const key = correctionKey(kind, raw, context);
  if (!key) return null;
  return readEntries().find((entry) => entry.kind === kind && entry.key === key)?.target ?? null;
}

/** 사용자가 고친 값을 기록한다. exact=true이거나 빈 키/대상이면 무시한다. */
export function recordOcrCorrection(input: OcrCorrectionInput): boolean {
  if (input.exact) return false;
  const key = correctionKey(input.kind, input.raw, input.context);
  const target = input.target.trim().slice(0, 64);
  if (!key || !target) return false;
  const entries = readEntries();
  const now = Date.now();
  const index = entries.findIndex((entry) => entry.kind === input.kind && entry.key === key);
  if (index >= 0) {
    const prev = entries[index];
    entries[index] = {
      kind: prev.kind,
      key,
      target,
      count: prev.target === target ? Math.min(99, prev.count + 1) : 1,
      updatedAt: now,
    };
  } else {
    entries.push({ kind: input.kind, key, target, count: 1, updatedAt: now });
  }
  if (entries.length > MAX_OCR_CORRECTIONS) {
    entries.sort((a, b) => b.count - a.count || b.updatedAt - a.updatedAt);
    entries.length = MAX_OCR_CORRECTIONS;
  }
  writeEntries(entries);
  return true;
}

export function getOcrCorrectionCount(): number {
  return readEntries().length;
}

export function clearOcrCorrections(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(OCR_CORRECTION_STORAGE_KEY);
  } catch {
    // 무시한다.
  }
}
