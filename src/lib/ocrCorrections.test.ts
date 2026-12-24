import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearOcrCorrections,
  correctionKey,
  getOcrCorrectionCount,
  lookupOcrCorrection,
  MAX_OCR_CORRECTIONS,
  OCR_CORRECTION_STORAGE_KEY,
  recordOcrCorrection,
} from './ocrCorrections';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  } satisfies Storage;
}

beforeEach(() => {
  vi.stubGlobal('localStorage', makeStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('normalize / correctionKey', () => {
  it('이름은 글자만 남기고 숫자·기호·공백을 지운다', () => {
    expect(correctionKey('subName', '치묭타 학률 +1')).toBe('치묭타학률');
    expect(correctionKey('setName', '딱따구리 일렉뜨로')).toBe('딱따구리일렉뜨로');
  });

  it('수치는 글자 오인식과 소수점을 유지하고 문맥을 붙인다', () => {
    expect(correctionKey('subValue', ' A.2% ', 'critRate')).toBe('critrate|a.2');
    expect(correctionKey('slot', ' lS ')).toBe('ls');
  });
});

describe('record / lookup', () => {
  it('저장한 보정을 같은 원문에서 찾는다', () => {
    expect(recordOcrCorrection({ kind: 'subName', raw: '치묭타 학률 +1', target: 'critRate' })).toBe(true);
    expect(lookupOcrCorrection('subName', '치묭타학률')).toBe('critRate');
    expect(getOcrCorrectionCount()).toBe(1);
  });

  it('정확히 표준으로 읽힌 경우는 기록하지 않는다', () => {
    expect(recordOcrCorrection({ kind: 'subName', raw: '치명타 확률', target: 'critDmg', exact: true })).toBe(false);
    expect(lookupOcrCorrection('subName', '치명타 확률')).toBeNull();
  });

  it('빈 원문이나 대상은 무시한다', () => {
    expect(recordOcrCorrection({ kind: 'slot', raw: '  ', target: '3' })).toBe(false);
    expect(recordOcrCorrection({ kind: 'slot', raw: 'S', target: '' })).toBe(false);
    expect(getOcrCorrectionCount()).toBe(0);
  });

  it('같은 키를 다른 값으로 다시 고치면 마지막 대상으로 바뀌고 횟수는 1이 된다', () => {
    recordOcrCorrection({ kind: 'slot', raw: 'S', target: '5' });
    recordOcrCorrection({ kind: 'slot', raw: 'S', target: '5' });
    expect(lookupOcrCorrection('slot', 's')).toBe('5');
    recordOcrCorrection({ kind: 'slot', raw: 'S', target: '6' });
    expect(lookupOcrCorrection('slot', 's')).toBe('6');
  });

  it('부옵션 수치는 옵션 id 문맥별로 따로 기억한다', () => {
    recordOcrCorrection({ kind: 'subValue', raw: '9.0%', target: '0', context: 'critDmg' });
    expect(lookupOcrCorrection('subValue', '9.0', 'critDmg')).toBe('0');
    expect(lookupOcrCorrection('subValue', '9.0', 'critRate')).toBeNull();
  });

  it('상한을 넘으면 개수 많은 기록을 남긴다', () => {
    for (let i = 0; i < MAX_OCR_CORRECTIONS + 5; i += 1) {
      recordOcrCorrection({ kind: 'slot', raw: `x${i}`, target: String((i % 6) + 1) });
    }
    expect(getOcrCorrectionCount()).toBeLessThanOrEqual(MAX_OCR_CORRECTIONS);
    expect(getOcrCorrectionCount()).toBe(MAX_OCR_CORRECTIONS);
  });

  it('지우면 모두 사라진다', () => {
    recordOcrCorrection({ kind: 'level', raw: 'l5', target: '15' });
    clearOcrCorrections();
    expect(getOcrCorrectionCount()).toBe(0);
    expect(lookupOcrCorrection('level', 'l5')).toBeNull();
    expect(localStorage.getItem(OCR_CORRECTION_STORAGE_KEY)).toBeNull();
  });

  it('깨진 저장 값은 무시한다', () => {
    localStorage.setItem(OCR_CORRECTION_STORAGE_KEY, '{broken');
    expect(getOcrCorrectionCount()).toBe(0);
    localStorage.setItem(OCR_CORRECTION_STORAGE_KEY, JSON.stringify([{ kind: 'slot', key: 's', target: '5' }]));
    expect(getOcrCorrectionCount()).toBe(0);
  });
});
