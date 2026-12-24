import { describe, expect, it } from 'vitest';
import { makeDisk } from './defs';
import type { SubstatId } from './types';
import { matchName, mergeParseResults, parseOcrText } from './ocr';
import { normalizeDisk } from './build';
import {
  analyzeFramePixels,
  estimateRolls,
  frameHash,
  isNewRecognition,
  parseDiskMeta,
  recognitionFingerprint,
  substatCountIssue,
  recognizeText,
  shouldAnalyzeFrame,
} from './recognition';

function checkerboard(width: number, height: number, rightOnly = false): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inRight = x >= width * 0.66;
      const on = rightOnly ? inRight && (x + y) % 2 === 0 : (x + y) % 2 === 0;
      const v = on ? 235 : 18;
      const i = (y * width + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  return data;
}

describe('공통 디스크 인식 엔진', () => {
  it('슬롯/레벨/등급을 보수적으로 읽고 옵션 숫자를 슬롯으로 오인하지 않는다', () => {
    const meta = parseDiskMeta('S급\n4번\n+15\n치명타 확률 2.4%');
    expect(meta).toMatchObject({ slot: 4, level: 15, grade: 'S' });
    expect(parseDiskMeta('치명타 확률 2.4%\n공격력 19')).toMatchObject({ slot: null, level: null });
  });

  it('레벨 15를 Lv.l5나 Lv.1S로 읽어도 15로 복원한다', () => {
    expect(parseDiskMeta('4번\nLv.l5\n치명타 피해 48%').level).toBe(15);
    expect(parseDiskMeta('4번\nLv.1S\n치명타 피해 48%').level).toBe(15);
    expect(parseDiskMeta('4번\n+l5').level).toBe(15);
  });

  it('이미지의 에지·대비가 충분한 상세 패널 후보를 감지한다', () => {
    const blank = analyzeFramePixels(new Uint8ClampedArray(96 * 54 * 4).fill(20), 96, 54, 'camera');
    const detail = analyzeFramePixels(checkerboard(96, 54, true), 96, 54, 'screen');
    expect(blank.detected).toBe(false);
    expect(detail.detected).toBe(true);
    expect(detail.score).toBeGreaterThan(blank.score);
  });

  it('OCR 결과를 기존 DiskState로 변환하되 없는 부옵션을 임의 생성하지 않는다', () => {
    const fallback = makeDisk(null);
    fallback.slot = 4;
    fallback.mainStat = 'critDmg';
    const rec = recognizeText(
      '4번\n+15\n치명타 확률 2.4%\n공격력 19\n관통 9\n방어력 15',
      { source: 'screen', fallbackDisk: fallback, layoutScore: 0.7, layoutDetected: true },
    );
    expect(rec.detected).toBe(true);
    expect(rec.disk?.slot).toBe(4);
    expect(rec.disk?.mainStat).toBe('critDmg');
    expect(rec.disk?.level).toBe(15);
    expect(rec.disk?.substats.map((s) => s.id)).toEqual(['critRate', 'atkFlat', 'penFlat', 'defFlat']);
    expect(rec.substats.find((s) => s.id === 'critRate')?.value).toBe(2.4);
    expect(rec.substats.find((s) => s.id === 'critRate')?.rolls).toBe(0);
    expect(rec.needsReview).toBe(false);
  });

  it('슬롯과 맞지 않는 주옵션은 확정하지 않고 경고한다', () => {
    const fallback = makeDisk(null);
    fallback.slot = 1;
    fallback.mainStat = 'hpFlat';
    const rec = recognizeText('1번\n+15\n공격력 30%\n치명타 확률 2.4%\n공격력 19\n관통 9', {
      source: 'screen',
      fallbackDisk: fallback,
      layoutScore: 0.7,
    });
    expect(rec.mainStat).toBe('hpFlat');
    expect(rec.warnings.join(' ')).toContain('1번 슬롯');
    expect(rec.needsReview).toBe(true);
  });

  it('번호와 주옵션이 모순되면 주옵션에 맞는 번호로 정정한다', () => {
    const rec = recognizeText('1번\n+15\n치명타 피해 48%\n치명타 확률 2.4%\n공격력 19\n관통 9', {
      source: 'screen',
      layoutScore: 0.7,
      layoutDetected: true,
    });
    expect(rec.slot).toBe(4);
    expect(rec.disk?.slot).toBe(4);
    expect(rec.warnings.join(' ')).toContain('정정');
    expect(rec.needsReview).toBe(true);
  });

  it('현재 계산기 주옵션과 다른 주옵션을 읽어도 부옵션을 버리지 않는다', () => {
    const fallback = makeDisk(null);
    fallback.slot = 4;
    fallback.mainStat = 'critRate';
    const rec = recognizeText(
      '4번\n+15\n치명타 피해 48%\n치명타 확률 2.4%\n공격력 19\n관통 9\n방어력 23',
      { source: 'screen', fallbackDisk: fallback, layoutScore: 0.7, layoutDetected: true },
    );
    expect(rec.mainStat).toBe('critDmg');
    expect(rec.disk?.mainStat).toBe('critDmg');
    expect(rec.substats.map((s) => s.id)).toContain('critRate');
  });

  it('동일 fingerprint와 동일 프레임을 중복 처리하지 않는다', () => {
    const a = recognitionFingerprint({ slot: 4, mainStat: 'critDmg', level: 15, substats: [{ id: 'critRate', value: 2.4 }] });
    const b = recognitionFingerprint({ slot: 4, mainStat: 'critDmg', level: 15, substats: [{ id: 'critRate', value: 2.4 }] });
    expect(a).toBe(b);
    expect(isNewRecognition([{ fingerprint: a }], { fingerprint: b })).toBe(false);
    const hash = frameHash(checkerboard(32, 32));
    expect(shouldAnalyzeFrame({ hash, at: 1000 }, hash, 1200, 1000).allowed).toBe(false);
    expect(shouldAnalyzeFrame({ hash, at: 1000 }, hash + 1, 2400, 1000).allowed).toBe(true);
  });

  it('세트 이름이 한 글자 틀려도 가장 비슷한 세트를 찾는다', () => {
    const meta = parseDiskMeta('4번\nLv.15\n나뭇가지 검으 노래');
    expect(meta.setId).toBe('branch-blade-song');
    expect(meta.name).toBe('나뭇가지 검의 노래');
  });

  it('디스크 번호가 이름이나 디스크 글자와 함께 있어도 읽는다', () => {
    expect(parseDiskMeta('4번 디스크\n+15').slot).toBe(4);
    expect(parseDiskMeta('깃털에 얽힌 맹세[1] 1번디스크').slot).toBe(1);
  });

  it('세트 이름과 무관한 수치 [1]은 슬롯으로 쓰지 않는다', () => {
    expect(parseDiskMeta('치명타 확률 [1]\n공격력 19').slot).toBeNull();
  });

  it('번호를 못 읽으면 주옵션으로 슬롯을 추정한다', () => {
    const rec = recognizeText('+15\n치명타 피해 48%\n치명타 확률 2.4%\n공격력 19\n관통 9', {
      source: 'screen',
      layoutScore: 0.7,
      layoutDetected: true,
    });
    expect(rec.slot).toBe(4);
    expect(rec.disk?.slot).toBe(4);
    expect(rec.fieldConfidence.slot).toBeGreaterThanOrEqual(0.6);
    expect(rec.warnings.join(' ')).toContain('주옵션');
  });

  it('부옵션 줄 수가 레벨 규칙에 맞지 않으면 다시 읽게 한다', () => {
    expect(substatCountIssue(15, 3)).toContain('4개');
    expect(substatCountIssue(15, 2)).toContain('2개 이하');
    expect(substatCountIssue(0, 3)).toBeNull();
    expect(substatCountIssue(0, 4)).toBeNull();
    expect(substatCountIssue(15, 4)).toBeNull();
  });

  it('+1처럼 강화 횟수만 읽힌 부옵션을 실제 값으로 복원한다', () => {
    const fallback = makeDisk(null);
    fallback.slot = 4;
    fallback.mainStat = 'critRate';
    const rec = recognizeText(
      '4번\nLv.15\n나뭇가지 검의 노래\n치명타 피해 +1\n공격력 19\n관통 9\n방어력 15',
      { source: 'screen', fallbackDisk: fallback, layoutScore: 0.7, layoutDetected: true },
    );
    expect(rec.substats.find((s) => s.id === 'critDmg')?.value).toBe(9.6);
    expect(rec.substats.find((s) => s.id === 'critDmg')?.rolls).toBe(1);
    expect(rec.level).toBe(15);
  });

  it('주옵션 수치가 그 옵션 최대를 넘면 주옵션 확인을 요구한다', () => {
    const rec = recognizeText(
      '깃털에 얽힌 맹세 [4]\nLv.15\n불 속성 피해 보너스 60%\n치명타 확률 2.4%\n공격력 19\n관통 9\n방어력 15',
      { source: 'screen', layoutScore: 0.7, layoutDetected: true },
    );
    expect(rec.warnings.join(' ')).toContain('주옵션 수치');
    expect(rec.fieldConfidence.mainStat).toBeLessThan(0.6);
    expect(rec.needsReview).toBe(true);
  });

  it('천 단위 쉼표가 있는 주옵션 수치를 2200으로 읽는다', () => {
    const rec = recognizeText('+15\nHP 2,200\n치명타 확률 2.4%\n공격력 19\n관통 9', {
      source: 'screen',
      layoutScore: 0.7,
      layoutDetected: true,
    });
    expect(rec.mainStat).toBe('hpFlat');
    expect(rec.mainValue).toBe(2200);
    expect(rec.disk?.slot).toBe(1);
  });

  it('수치에서 강화 롤을 추정한다', () => {
    const cases: [SubstatId, number, number][] = [
      ['critRate', 2.4, 0],
      ['critRate', 9.6, 3],
      ['atkFlat', 19, 0],
      ['atkFlat', 76, 3],
      ['penFlat', 18, 1],
    ];
    for (const [id, value, rolls] of cases) expect(estimateRolls(id, value)).toBe(rolls);
  });

  it('5회 강화된 부옵션 수치를 주옵션으로 착각하지 않는다', () => {
    const rec = recognizeText(
      '4번\n+15\n치명타 피해 48%\n치명타 확률 14.4%\n공격력 114\n관통 수치 54\n방어력 90',
      { source: 'screen', layoutScore: 0.7, layoutDetected: true },
    );
    expect(rec.mainStat).toBe('critDmg');
    expect(rec.disk?.substats.find((s) => s.id === 'critRate')?.rolls).toBe(5);
    expect(rec.substats.find((s) => s.id === 'critRate')?.value).toBe(14.4);
    expect(rec.substats.map((s) => s.id)).toContain('critRate');
  });

  it('공격력 19%처럼 %가 잘못 붙어도 고정 공격력 19로 읽는다', () => {
    const parsed = parseOcrText('4번\n+15\n치명타 피해 48%\n공격력 19%');
    const row = parsed.rows.find((r) => r.statId === 'atkFlat');
    expect(row?.value).toBe(19);
    expect(row?.isPercent).toBe(false);
    expect(parsed.rows.some((r) => r.statId === 'atkPct')).toBe(false);
  });

  it('옵션 이름과 수치가 따로 읽혀도 순서대로 짝을 맞춘다', () => {
    const rec = recognizeText(
      '4번\n+15\n치명타 피해 48%\n치명타 확률\n공격력\n관통 수치\n방어력\n2.4%\n19\n9\n15',
      { source: 'screen', layoutScore: 0.7, layoutDetected: true },
    );
    expect(rec.disk?.substats.map((s) => s.id)).toEqual(['critRate', 'atkFlat', 'penFlat', 'defFlat']);
    expect(rec.substats.find((s) => s.id === 'atkFlat')?.value).toBe(19);
  });

  it('소수점이 빠진 144%를 14.4% 부옵션으로 되돌린다', () => {
    const parsed = parseOcrText('4번\n+15\n치명타 피해 48%\n치명타 확률 144%');
    expect(parsed.rows.find((r) => r.statId === 'critRate')?.value).toBe(14.4);
  });

  it('한 줄에 붙은 여러 부옵션을 나눠 읽는다', () => {
    const parsed = parseOcrText(
      '4번\n+15\n치명타 피해 48%\n치명타 확률 2.4% 공격력 19 관통 수치 9 방어력 15',
    );
    expect(parsed.rows.map((r) => String(r.statId))).toEqual(['critRate', 'atkFlat', 'penFlat', 'defFlat']);
  });

  it('주옵션 최대를 넘는 부옵션 수치는 소수점을 복원한다', () => {
    const parsed = parseOcrText('4번\n+15\n치명타 피해 48%\n치명타 확률 96%');
    expect(parsed.mainCandidate?.statId).toBe('critDmg');
    expect(parsed.rows.find((r) => r.statId === 'critRate')?.value).toBe(9.6);
  });

  it('주옵션 뒤에 나온 10배 부옵션 값을 되돌린다', () => {
    const parsed = parseOcrText('4번\n+15\n치명타 피해 48%\n방어력 48%');
    expect(parsed.rows.find((r) => r.statId === 'defPct')?.value).toBe(4.8);
  });

  it('주옵션 최대를 넘는 공격력%는 부옵션 3.6%로 읽는다', () => {
    const parsed = parseOcrText('4번\n+15\n공격력 36%');
    expect(parsed.mainCandidate).toBeNull();
    expect(parsed.rows.find((r) => r.statId === 'atkPct')?.value).toBe(3.6);
  });

  it('최대값 바로 위의 작은 오차는 10으로 나누지 않는다', () => {
    const rec = recognizeText('4번\n+15\n치명타 피해 48%\n방어력 29.5%', {
      source: 'screen',
      layoutScore: 0.7,
      layoutDetected: true,
    });
    expect(rec.substats.find((s) => s.id === 'defPct')?.value).toBe(28.8);
  });

  it('관통 수치 90처럼 자릿수가 붙은 고정값은 9로 되돌린다', () => {
    const parsed = parseOcrText('4번\n+15\n치명타 피해 48%\n관통 수치 90');
    expect(parsed.rows.find((r) => r.statId === 'penFlat')?.value).toBe(9);
  });

  it('줄임말과 퍼센트 표기도 옵션명으로 읽는다', () => {
    expect(matchName('치확률 2.4%')?.id).toBe('critRate');
    expect(matchName('치피해 9.6%')?.id).toBe('critDmg');
    expect(matchName('방어력 퍼센트')?.id).toBe('defPct');
  });

  it('수치가 이름보다 먼저 와도 순서대로 짝을 맞춘다', () => {
    const parsed = parseOcrText(
      '4번\n+15\n치명타 피해 48%\n2.4%\n치명타 확률\n19\n공격력\n9\n관통 수치\n15\n방어력',
    );
    expect(parsed.rows.map((r) => r.statId)).toEqual(['critRate', 'atkFlat', 'penFlat', 'defFlat']);
    expect(parsed.rows.map((r) => r.value)).toEqual([2.4, 19, 9, 15]);
  });

  it('세트 이름 속 불/얼음 글자를 옵션명으로 읽지 않는다', () => {
    expect(matchName('불지옥 메탈')).toBeNull();
    expect(matchName('얼음 조각의 노래')).toBeNull();
    const parsed = parseOcrText(
      '불지옥 메탈\n4번\n+15\n치명타 피해 48%\n치명타 확률\n공격력\n관통 수치\n방어력\n2.4%\n19\n9\n15',
    );
    expect(parsed.rows.map((r) => r.statId)).toEqual(['critRate', 'atkFlat', 'penFlat', 'defFlat']);
  });

  it('두 엔진의 값이 갈리면 실제 가능한 값을 고른다', () => {
    const a = parseOcrText('4번\n+15\n치명타 피해 48%\n공격력 9');
    const b = parseOcrText('4번\n+15\n치명타 피해 48%\n공격력 19');
    const merged = mergeParseResults([a, b]);
    expect(merged.rows.find((r) => r.statId === 'atkFlat')?.value).toBe(19);
  });

  it('자동 보정한 부옵션은 확인 필요로 표시한다', () => {
    const rec = recognizeText('4번\n+15\n치명타 피해 48%\n공격력 20\n관통 9\n방어력 15', {
      source: 'screen',
      layoutScore: 0.7,
      layoutDetected: true,
    });
    const atk = rec.substats.find((s) => s.id === 'atkFlat');
    expect(atk?.value).toBe(19);
    expect(atk?.needsReview).toBe(true);
  });

  it('OCR 미리보기는 강화 횟수 합계를 5로 숨기지 않는다', () => {
    const raw = {
      slot: 4,
      mainStat: 'critDmg',
      level: 15,
      initialLines: 4,
      setId: null,
      substats: [
        { id: 'critRate', rolls: 5 },
        { id: 'atkFlat', rolls: 1 },
      ],
    };
    const clamped = normalizeDisk(raw, 4);
    expect(clamped.substats.reduce((sum, s) => sum + s.rolls, 0)).toBe(5);
    const exact = normalizeDisk(raw, 4, { clampTotalRolls: false });
    expect(exact.substats.reduce((sum, s) => sum + s.rolls, 0)).toBe(6);
  });

  it('앞자리를 놓친 0012 같은 숫자는 확인 필요로 남긴다', () => {
    const parsed = parseOcrText('4번\n+15\nHP 0012');
    const row = parsed.rows.find((r) => r.statId === 'hpFlat');
    expect(row?.value).toBe(12);
    expect(row?.needsReview).toBe(true);
    expect(row?.reason).toContain('앞자리');

    const main = parseOcrText('4번\n+15\nHP 02200').mainCandidate;
    expect(main?.value).toBe(2200);
    expect(main?.needsReview).toBe(true);
    expect(main?.reason).toContain('앞자리');
  });

  it('1S·9O처럼 끝 글자를 잘못 읽은 수치를 복원한다', () => {
    const fifteen = parseOcrText('4번\n+15\n치명타 피해 48%\n방어력 1S');
    expect(fifteen.rows.find((r) => r.statId === 'defFlat')?.value).toBe(15);
    const ninety = parseOcrText('4번\n+15\n치명타 피해 48%\n방어력 9O');
    expect(ninety.rows.find((r) => r.statId === 'defFlat')?.value).toBe(90);
  });
});
