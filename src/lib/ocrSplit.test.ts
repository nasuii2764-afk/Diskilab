import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  alignSubstatValue,
  buildOcrParts,
  chooseLevelReading,
  chooseMainValueText,
  chooseSlotReading,
  chooseSubReadings,
  impliedSubstatValue,
  readLastNumberText,
  readLevelPart,
  readNamePart,
  readRollCount,
  readSetNamePart,
  readSlotPart,
  readStripRollHint,
  recognizeSplit,
  subIdForValue,
  valueReadEnough,
} from './ocrSplit';
import { clearOcrCorrections, recordOcrCorrection } from './ocrCorrections';
import { normalizeDisk } from './build';

describe('readRollCount', () => {
  it('+N 표시에서 1~5만 읽는다', () => {
    expect(readRollCount('+3')).toBe(3);
    expect(readRollCount('5')).toBe(5);
  });

  it('범위를 벗어나면 null이다', () => {
    expect(readRollCount('7')).toBeNull();
    expect(readRollCount('')).toBeNull();
  });

  it('Tesseract가 5를 S, 1을 l로 읽어도 1~5 안에서 보정한다', () => {
    expect(readRollCount('S')).toBe(5);
    expect(readRollCount('+l')).toBe(1);
    expect(readRollCount('b')).toBeNull();
    expect(readRollCount('S급')).toBeNull();
  });
});

describe('readStripRollHint', () => {
  it("'+N' 표시가 있을 때만 강화 횟수로 쓴다", () => {
    expect(readStripRollHint('+1')).toBe(1);
    expect(readStripRollHint('4 +2')).toBe(2);
    expect(readStripRollHint('+%')).toBeNull();
    expect(readStripRollHint('8 1')).toBeNull();
    expect(readStripRollHint('4')).toBeNull();
  });
});

describe('impliedSubstatValue', () => {
  it('첫 등장이 1롤이므로 (N+1)배다', () => {
    expect(impliedSubstatValue('critDmg', 1)).toBe(9.6);
    expect(impliedSubstatValue('critRate', 0)).toBe(2.4);
    expect(impliedSubstatValue('atkFlat', 2)).toBe(57);
  });
});

describe('alignSubstatValue', () => {
  it('9.0%는 치명타 피해 2롤 값 9.6%로 보정한다', () => {
    const out = alignSubstatValue('critDmg', { value: 9.0 }, 1);
    expect(out).toMatchObject({ value: 9.6, rolls: 1, corrected: true, valid: true });
  });

  it('96은 공격력 95(5롤)로 보정한다', () => {
    const out = alignSubstatValue('atkFlat', { value: 96 }, null);
    expect(out).toMatchObject({ value: 95, rolls: 4, corrected: true, valid: true });
  });

  it('수치가 없으면 +N으로 계산한다', () => {
    const out = alignSubstatValue('atkPct', null, 5);
    expect(out).toMatchObject({ value: 18, rolls: 5, valid: true, corrected: true });
  });

  it('수치도 +N도 없으면 무효다', () => {
    expect(alignSubstatValue('atkPct', null, null).valid).toBe(false);
  });

  it('범위를 벗어난 +N은 무시한다', () => {
    const out = alignSubstatValue('atkPct', { value: 3 }, 9);
    expect(out.rolls).toBeLessThanOrEqual(5);
  });
});

describe('readLastNumberText', () => {
  it('줄의 마지막 숫자를 쓰고 천 단위 쉼표를 유지한다', () => {
    expect(readLastNumberText('+2 9.6%')).toBe('9.6');
    expect(readLastNumberText('치명타 확률 2.4%')).toBe('2.4');
    expect(readLastNumberText('HP 2,200')).toBe('2200');
    expect(readLastNumberText('없음')).toBe('');
  });
});

describe('valueReadEnough', () => {
  it('표기가 달라도 같은 숫자로 보정되면 두 장에서 멈춘다', () => {
    expect(valueReadEnough(['lS%', '15%'], true)).toBe(true);
    expect(valueReadEnough(['2.4%', '24%'], true)).toBe(false);
    expect(valueReadEnough(['2.4%'], true)).toBe(false);
    expect(valueReadEnough(['2.4%', '24%'], false)).toBe(true);
  });
});

describe('buildOcrParts', () => {
  it('이름은 Paddle, 숫자는 Tesseract가 맡는다', () => {
    const parts = buildOcrParts();
    const engineOf = (id: string) => parts.find((p) => p.id === id)?.engine;
    expect(engineOf('setName:full')).toBe('paddle');
    expect(engineOf('mainName:name')).toBe('paddle');
    expect(engineOf('sub1:name')).toBe('paddle');
    expect(engineOf('slot:full')).toBe('tesseract');
    expect(engineOf('level:full')).toBe('tesseract');
    expect(engineOf('sub1:value')).toBe('tesseract');
  });

  it('보조 조각은 실패했을 때만 쓰도록 따로 둔다', () => {
    const parts = buildOcrParts();
    expect(parts.some((p) => p.backup)).toBe(true);
    expect(parts.find((p) => p.id === 'sub1:valueFull')?.backup).toBe(true);
    expect(parts.find((p) => p.id === 'sub1:valuePaddle')).toMatchObject({ engine: 'paddle', kind: 'value', backup: true });
    expect(parts.find((p) => p.id === 'sub1:rolls')?.backup).toBe(true);
  });
});

describe('번호·레벨 후보 여러 개와 제약 선택', () => {
  it('번호 후보가 갈리면 주옵션과 맞는 번호를 고른다', () => {
    const choice = chooseSlotReading(['4', '2'], {
      mainTexts: ['치명타 확률'],
      mainValueTexts: ['24%'],
    });
    expect(choice?.value).toBe(4);
    expect(choice?.uncertain).toBe(true);
    expect(choice?.alternatives.map((item) => item.value)).toContain(2);
  });

  it('번호 후보가 여러 개면 투표 수와 다른 후보를 함께 남긴다', () => {
    const choice = chooseSlotReading(['4', 'S', '4']);
    expect(choice?.value).toBe(4);
    expect(choice?.alternatives.map((item) => item.value)).toContain(5);
  });

  it('레벨 후보가 갈리면 부옵션 롤 합계 제약으로 고른다', () => {
    const choice = chooseLevelReading(['12', '15'], { totalRolls: 5, substatCount: 4 });
    expect(choice?.value).toBe(15);
    expect(choice?.uncertain).toBe(true);
  });

  it('주옵션 수치 후보가 갈리면 주옵션·레벨에서 나올 수 있는 값을 고른다', () => {
    expect(chooseMainValueText(['4.8%', '48%'], { id: 'critDmg', level: 15 })).toBe('48%');
    expect(chooseMainValueText(['48%', '4.8%'], { id: 'critDmg', level: 15 })).toBe('48%');
  });

  it('부옵션 선택은 수치 후보를 여러 개 남기고 레벨 롤 합계를 넘기지 않는다', () => {
    const rows = [
      { nameTexts: ['치명타 피해'], valueTexts: ['14.4%', '4.8%'] },
      { nameTexts: ['치명타 확률'], valueTexts: ['4.8%', '2.4%'] },
      { nameTexts: ['공격력%'], valueTexts: ['6%', '3%'] },
      { nameTexts: ['공격력'], valueTexts: ['38', '19'] },
    ];
    const chosen = chooseSubReadings(rows, { level: 3 });
    const total = chosen.reduce((sum, row) => sum + (row.aligned?.rolls ?? 0), 0);
    expect(total).toBe(1);
    expect(chosen[0].alternatives.some((item) => item.value === '14.4%' || item.value === '4.8%')).toBe(true);
  });
});

describe('로컬 보정 기록 적용', () => {
  const makeStorage = () => {
    const map = new Map<string, string>();
    return {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
      clear: () => map.clear(),
      key: (i: number) => [...map.keys()][i] ?? null,
      get length() {
        return map.size;
      },
    } satisfies Storage;
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', makeStorage());
    clearOcrCorrections();
  });

  afterEach(() => {
    clearOcrCorrections();
    vi.unstubAllGlobals();
  });

  it('고친 이름·번호·레벨·수치·세트를 다음 읽기에 적용한다', () => {
    recordOcrCorrection({ kind: 'subName', raw: '치묭타 학률', target: 'critDmg' });
    expect(readNamePart('치묭타 학률 +1', { kind: 'sub' })?.id).toBe('critDmg');

    recordOcrCorrection({ kind: 'slot', raw: 'S', target: '6' });
    expect(readSlotPart('S')?.value).toBe(6);

    recordOcrCorrection({ kind: 'level', raw: 'l2', target: '9' });
    expect(readLevelPart('l2')?.value).toBe(9);

    recordOcrCorrection({ kind: 'setName', raw: '딱따구리 일렉트로우', target: 'puffer-electro' });
    expect(readSetNamePart('딱따구리 일렉트로우')?.setId).toBe('puffer-electro');

    recordOcrCorrection({ kind: 'subValue', raw: '9.0%', target: '0', context: 'critDmg' });
    const aligned = alignSubstatValue('critDmg', { value: 9, text: '9.0%' }, 1);
    expect(aligned).toMatchObject({ value: 4.8, rolls: 0, corrected: true, valid: true });
  });
});

describe('부옵션 %/고정 구분', () => {
  it('이름에 %가 없어도 수치가 %면 퍼센트 옵션으로 고른다', () => {
    expect(subIdForValue('atkFlat', { value: 6, hasPercent: true })).toBe('atkPct');
    expect(subIdForValue('atkFlat', { value: 19, hasPercent: false })).toBe('atkFlat');
    expect(subIdForValue('hpFlat', { value: 3, hasPercent: true })).toBe('hpPct');
  });

  it('함께 고른 statId를 recognizeSplit이 그대로 쓴다', () => {
    const rec = recognizeSplit({
      source: 'screen',
      setName: '별의 비석[1]',
      slot: '1',
      level: '15',
      mainName: 'HP',
      mainValue: '2200',
      mainValueMode: 'auto',
      subs: [
        { name: '치명타 피해+1', statId: 'critDmg', value: '9.6%' },
        { name: '치명타 확률+3', statId: 'critRate', value: '9.6%' },
        { name: '관통 수치', statId: 'penFlat', value: '9' },
        { name: '공격력+1', statId: 'atkPct', value: '6%' },
      ],
    });
    expect(rec.disk).not.toBeNull();
    expect(rec.substats.map((s) => [s.id, s.value, s.rolls])).toEqual([
      ['critDmg', 9.6, 1],
      ['critRate', 9.6, 3],
      ['penFlat', 9, 0],
      ['atkPct', 6, 1],
    ]);
  });

  it('확률만 구하기는 번호·주옵션 없이 HP 고정 부옵션까지 살린다', () => {
    const rec = recognizeSplit({
      source: 'screen',
      setName: '',
      slot: '',
      level: '12',
      mainName: '',
      mainValue: '',
      mainValueMode: 'none',
      substatsOnly: true,
      fallbackDisk: normalizeDisk(undefined, 1),
      subs: [
        { name: 'HP+1', statId: 'hpFlat', value: '224' },
        { name: '치명타 확률+2', statId: 'critRate', value: '7.2%' },
        { name: '치명타 피해+1', statId: 'critDmg', value: '9.6%' },
        { name: '공격력%', statId: 'atkPct', value: '3%' },
      ],
    });
    expect(rec.level).toBe(12);
    expect(rec.disk).not.toBeNull();
    expect(rec.substats.map((s) => [s.id, s.rolls])).toEqual([
      ['hpFlat', 1],
      ['critRate', 2],
      ['critDmg', 1],
      ['atkPct', 0],
    ]);
  });
});
