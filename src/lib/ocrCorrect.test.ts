import { describe, expect, it } from 'vitest';
import { decomposeToJamo, normalizeOcrNumberText, ocrSimilarity, parseOcrNumberText } from './ocrCorrect';
import { matchName, parseOcrText } from './ocr';
import {
  alignMainValue,
  alignSubstatValue,
  chooseMainName,
  chooseSubReadings,
  mainIdForValue,
  readLevelPart,
  readNamePart,
  readNumberPart,
  readSetNamePart,
  readSlotPart,
  recognizeSplit,
} from './ocrSplit';

describe('OCR 자모 유사도 보정', () => {
  it('한글을 초성·중성·종성 자모로 나눈다', () => {
    expect(decomposeToJamo('치명')).toEqual(['ㅊ', 'ㅣ', 'ㅁ', 'ㅕ', 'ㅇ']);
    expect(decomposeToJamo('확률')).toEqual(['ㅎ', 'ㅘ', 'ㄱ', 'ㄹ', 'ㅠ', 'ㄹ']);
  });

  it('한 글자 오인식은 높은 유사도, 다른 옵션 이름은 낮은 유사도다', () => {
    expect(ocrSimilarity('치묭타학룰', '치명타확률')).toBeGreaterThan(0.85);
    expect(ocrSimilarity('치명타확률', '치명타피해')).toBeLessThan(0.7);
    expect(ocrSimilarity('방어력', '공격력')).toBeLessThan(0.7);
  });

  it('치묭타학룰처럼 잘못 읽은 이름을 표준 옵션으로 보정한다', () => {
    const match = matchName('치묭타학룰 2.4%');
    expect(match?.id).toBe('critRate');
    expect(match?.correctedFrom).toBe('치묭타학룰');
    expect(match?.score).toBeGreaterThan(0.8);
  });

  it('자주 틀리는 이름을 보정하되 다른 옵션과 섞지 않는다', () => {
    expect(matchName('치명타 피해 9.6%')?.id).toBe('critDmg');
    expect(matchName('치명타학률 2.4%')?.id).toBe('critRate');
    expect(matchName('공갹력 19')?.id).toBe('atkFlat');
    expect(matchName('공격력 3%')?.id).toBe('atkPct');
    expect(matchName('방어려 15')?.id).toBe('defFlat');
    expect(matchName('관동수치 9')?.id).toBe('penFlat');
    expect(matchName('이상마스타리 9')?.id).toBe('anomalyMastery');
  });

  it('세트 이름은 옵션 이름으로 잘못 보정하지 않는다', () => {
    expect(matchName('얼음 조각의 노래')).toBeNull();
    expect(matchName('불지옥 메탈')).toBeNull();
    expect(matchName('물빛 노랫소리')).toBeNull();
  });

  it('줄바꿈이 섞인 이름 조각과 +N을 함께 읽는다', () => {
    const reading = readNamePart('치묭타학룰\n+1');
    expect(reading?.id).toBe('critRate');
    expect(reading?.rollHint).toBe(1);
    expect(reading?.correctedFrom).toBe('치묭타학룰');
  });

  it('잘못 읽은 이름도 텍스트 파서에서 보정 이유를 남긴다', () => {
    const parsed = parseOcrText('4번\n+15\n치명타 피해 48%\n치묭타학룰 2.4%');
    const row = parsed.rows.find((r) => r.statId === 'critRate');
    expect(row?.value).toBe(2.4);
    expect(row?.reason).toContain('이름 보정');
    expect(row?.reason).toContain('치명타 확률');
  });
});

describe('OCR 숫자 보정', () => {
  it('숫자 자리에 잘못 읽은 글자를 되돌린다', () => {
    expect(readNumberPart('2,4%')).toMatchObject({ value: 2.4, hasPercent: true });
    expect(readNumberPart('lS%')).toMatchObject({ value: 15, hasPercent: true });
    expect(readNumberPart('2B%')).toMatchObject({ value: 28, hasPercent: true });
    expect(readNumberPart('1 O%')).toMatchObject({ value: 10, hasPercent: true });
    expect(readNumberPart('A.2%')).toMatchObject({ value: 4.2, hasPercent: true });
    expect(normalizeOcrNumberText('2,4%')).toBe('2.4%');
  });

  it('소수점·천 단위 쉼표를 구분하고 일반 글자 잡음은 숫자로 바꾸지 않는다', () => {
    expect(readNumberPart('2,200')).toMatchObject({ value: 2200, hasPercent: false, leadingZero: false });
    expect(readNumberPart('S급 lS%')).toMatchObject({ value: 15, hasPercent: true });
    expect(parseOcrNumberText('0.5')?.leadingZero).toBe(false);
    expect(parseOcrNumberText('05')?.leadingZero).toBe(true);
  });

  it('소수 0.5는 앞자리 누락으로 표시하지 않고 05만 표시한다', () => {
    const decimal = parseOcrText('4번\n+15\n치명타 피해 48%\n치명타 확률 0.5%');
    expect(decimal.rows.find((r) => r.statId === 'critRate')?.reason ?? '').not.toContain('앞자리');
    const missing = parseOcrText('4번\n+15\n치명타 피해 48%\n치명타 확률 05%');
    expect(missing.rows.find((r) => r.statId === 'critRate')?.reason).toContain('앞자리');
  });

  it('Tesseract가 읽은 번호와 레벨을 허용 값 목록으로 보정한다', () => {
    expect(readSlotPart('l')).toMatchObject({ value: 1, corrected: true });
    expect(readSlotPart('S')).toMatchObject({ value: 5, corrected: true });
    expect(readSlotPart('b')).toMatchObject({ value: 6, corrected: true });
    expect(readSlotPart('9')).toMatchObject({ value: 6, corrected: true });
    expect(readSlotPart('3번')).toMatchObject({ value: 3, corrected: false });
    expect(readLevelPart('lS')).toMatchObject({ value: 15, corrected: true });
    expect(readLevelPart('l2')).toMatchObject({ value: 12, corrected: true });
    expect(readLevelPart('l4')).toMatchObject({ value: 15, corrected: true });
    expect(readLevelPart('7')).toMatchObject({ value: 6, corrected: true });
    expect(readLevelPart('8')).toMatchObject({ value: 9, corrected: true });
    expect(readLevelPart('0')).toMatchObject({ value: 0, corrected: false });
  });

  it('부옵션 수치를 실제 롤 값 중 읽은 글자와 가까운 값으로 맞춘다', () => {
    const out = alignSubstatValue('critRate', { value: 4.2, text: 'A.2%' }, null);
    expect(out).toMatchObject({ value: 4.8, corrected: true, valid: true });
  });

  it('주옵션 수치를 종류와 레벨에서 나올 수 있는 값으로 보정한다', () => {
    expect(alignMainValue('critDmg', 15, { value: 47 })).toMatchObject({ value: 48, corrected: true, valid: true });
    expect(alignMainValue('critDmg', 0, { value: 11 })).toMatchObject({ value: 12, corrected: true, valid: true });
    expect(alignMainValue('critRate', 15, null)).toMatchObject({ value: 24, corrected: true, valid: true });
    expect(alignMainValue('atkFlat', 15, { value: 310 })).toMatchObject({ value: 316, corrected: true, valid: true });
  });
});

describe('PaddleOCR 이름 보정 (세트·옵션 목록)', () => {
  it('세트 이름을 카탈로그 이름과 자모 유사도로 보정한다', () => {
    const reading = readSetNamePart('딱따구리 일렉뜨로');
    expect(reading?.setId).toBe('woodpecker-electro');
    expect(reading?.name).toBe('딱따구리 일렉트로');
    expect(reading?.correctedFrom).toBe('딱따구리 일렉뜨로');
    expect(readSetNamePart('딱따구리 일렉트로')?.setId).toBe('woodpecker-electro');
  });

  it('주옵션·부옵션 칸에 맞는 이름 후보만 사용한다', () => {
    expect(readNamePart('치명타 확률', { kind: 'main', slot: 2 })).toBeNull();
    expect(readNamePart('에너지 자동 회복', { kind: 'sub' })).toBeNull();
    expect(readNamePart('치묭타학률', { kind: 'sub' })?.id).toBe('critRate');
    expect(readNamePart('치묭타학률', { kind: 'main', slot: 4 })?.id).toBe('critRate');
  });

  it('주옵션 문맥에서는 슬롯에 맞는 %/고정 이름을 고른다', () => {
    expect(readNamePart('공격력', { kind: 'main', slot: 4 })).toMatchObject({ id: 'atkPct', label: '공격력%' });
    expect(readNamePart('공격력', { kind: 'main', slot: 2 })).toMatchObject({ id: 'atkFlat', label: '공격력' });
    expect(readNamePart('공격력 3%', { kind: 'main', slot: 2 })?.id).toBe('atkFlat');
  });

  it('분업 인식에서 번호·레벨·세트 보정 결과를 남긴다', () => {
    const rec = recognizeSplit({
      source: 'screen',
      setName: '딱따구리 일렉뜨로',
      slot: 'S',
      level: 'l4',
      mainName: '치명타 피해',
      mainValue: '48%',
      mainValueMode: 'fixed',
      subs: [
        { name: '치묭타학룰', value: '2.4%' },
        { name: '공격력', value: '19' },
        { name: '관통 수치', value: '9' },
      ],
    });
    expect(rec.slot).toBe(5);
    expect(rec.level).toBe(15);
    expect(rec.setId).toBe('woodpecker-electro');
    expect(rec.warnings.some((w) => w.includes('디스크 번호 보정'))).toBe(true);
    expect(rec.warnings.some((w) => w.includes('강화 레벨 보정'))).toBe(true);
    expect(rec.warnings.some((w) => w.includes('세트 이름 보정'))).toBe(true);
  });

  it('번호도 수치도 없으면 공격력/HP 이름만으로 번호나 %/고정을 단정하지 않는다', () => {
    const base = {
      source: 'screen' as const,
      setName: '딱따구리',
      slot: '',
      level: '+15',
      mainValueMode: 'auto' as const,
      subs: [
        { name: '치명타 확률', value: '2.4%' },
        { name: '공격력', value: '19' },
        { name: '관통 수치', value: '9' },
        { name: '방어력', value: '15' },
      ],
      fallbackDisk: null,
      substatsOnly: false,
    };
    const empty = recognizeSplit({ ...base, mainName: '공격력', mainValue: '' });
    expect(empty.slot).toBeNull();
    expect(empty.mainStat).toBeNull();
    expect(empty.disk).toBeNull();
    const hpEmpty = recognizeSplit({ ...base, mainName: 'HP', mainValue: '' });
    expect(hpEmpty.slot).toBeNull();
    // 수치에 %가 있으면 공격력% → 번호 후보 4·5·6이라 정하지 않는다.
    const pct = recognizeSplit({ ...base, mainName: '공격력', mainValue: '30%' });
    expect(pct.slot).toBeNull();
    expect(pct.mainStat).toBe('atkPct');
    // % 없는 30은 30%일 수도 있어 정하지 않는다. 316은 퍼센트 최대(30)를 넘으므로 고정 공격력 → 2번.
    const thirty = recognizeSplit({ ...base, mainName: '공격력', mainValue: '30' });
    expect(thirty.slot).toBeNull();
    const flat = recognizeSplit({ ...base, mainName: '공격력', mainValue: '316' });
    expect(flat.slot).toBe(2);
    expect(flat.mainStat).toBe('atkFlat');
  });
});

describe('이름·수치 교차 선택', () => {
  it('이름 후보가 갈리면 슬롯과 수치 최대값으로 주옵션을 고른다', () => {
    const main = chooseMainName(['치명타 확률', '치명타 피해'], { slot: 4, valueTexts: ['48%'] });
    expect(main?.reading.id).toBe('critDmg');
  });

  it('%가 빠진 주옵션 이름을 슬롯과 수치 단위로 맞춘다', () => {
    expect(chooseMainName(['공격력'], { slot: 4, valueTexts: ['30%'] })?.reading.id).toBe('atkPct');
    expect(chooseMainName(['공격력'], { slot: 2, valueTexts: ['316'] })?.reading.id).toBe('atkFlat');
    expect(mainIdForValue('hpFlat', 6, { value: 30, hasPercent: true })).toBe('hpPct');
    expect(mainIdForValue('defFlat', 3, { value: 184, hasPercent: false })).toBe('defFlat');
    // 슬롯을 모르면 수치가 있을 때만 %/고정을 가른다. 수치가 없거나 둘 다 될 수 있으면 정하지 않는다.
    expect(mainIdForValue('atkFlat', null, null)).toBeNull();
    expect(mainIdForValue('atkFlat', null, { value: 30, hasPercent: false })).toBeNull();
    expect(mainIdForValue('atkFlat', null, { value: 30, hasPercent: true })).toBe('atkPct');
    expect(mainIdForValue('atkFlat', null, { value: 316, hasPercent: false })).toBe('atkFlat');
  });

  it('부옵션 이름과 수치를 함께 점수화해 잘못 읽은 이름을 보정한다', () => {
    const [row] = chooseSubReadings([
      { nameTexts: ['치묭타학룰', '치명타 확률'], valueTexts: ['2.4%'] },
    ]);
    expect(row.statId).toBe('critRate');
    expect(row.aligned?.value).toBe(2.4);
    expect(row.aligned?.valid).toBe(true);
  });

  it('실제로 나올 수 있는 수치를 읽은 후보를 우선한다', () => {
    const [row] = chooseSubReadings([
      { nameTexts: ['치명타 확률'], valueTexts: ['24%', '2.4%'] },
    ]);
    expect(row.value).toBe('2.4%');
    expect(row.aligned?.corrected).toBe(false);
  });

  it('두 줄이 같은 옵션으로 읽히면 다른 후보를 골라 중복을 피한다', () => {
    const rows = chooseSubReadings([
      { nameTexts: ['치명타 확률'], valueTexts: ['2.4%'] },
      { nameTexts: ['치명타 확률', '치명타 피해'], valueTexts: ['9.6%'] },
    ]);
    expect(rows.map((r) => r.statId)).toEqual(['critRate', 'critDmg']);
  });

  it('주옵션과 같은 옵션은 부옵션 후보에서 뺀다', () => {
    const [row] = chooseSubReadings(
      [{ nameTexts: ['치명타 확률'], valueTexts: ['2.4%'] }],
      { mainStatId: 'critRate' },
    );
    expect(row.statId).toBeNull();
  });

  it('분업 인식에서도 보정한 이름과 보정 이유를 남긴다', () => {
    const rec = recognizeSplit({
      source: 'screen',
      setName: '',
      slot: '4',
      level: '15',
      mainName: '치명타 피해',
      mainValue: '48%',
      mainValueMode: 'fixed',
      subs: [
        { name: '치묭타학룰', value: '2.4%' },
        { name: '공격력', value: '19' },
        { name: '관통 수치', value: '9' },
      ],
    });
    const crit = rec.substats.find((s) => s.id === 'critRate');
    expect(crit?.value).toBe(2.4);
    expect(rec.disk?.substats.map((s) => s.id)).toContain('critRate');
  });
});
