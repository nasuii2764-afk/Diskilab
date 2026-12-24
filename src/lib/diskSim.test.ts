import { describe, expect, it } from 'vitest';
import {
  advance,
  formatStatValue,
  mainStatValue,
  makeDisk,
  mulberry32,
  randomSetup,
  rollsUsed,
  simHits,
  simMaxRolls,
  substatPool,
  substatRows,
} from './diskSim';
import { SUBSTAT_IDS } from './defs';

describe('diskSim', () => {
  it('같은 시드는 같은 디스크를 만든다', () => {
    const a = makeDisk({ slot: 4, mainStat: 'critDmg', initialLines: 4, level: 15 }, mulberry32(7));
    const b = makeDisk({ slot: 4, mainStat: 'critDmg', initialLines: 4, level: 15 }, mulberry32(7));
    expect(a.disk).toEqual(b.disk);
    expect(a.history).toEqual(b.history);
  });

  it('4줄 디스크는 +15에서 강화 5회다', () => {
    const { disk, history } = makeDisk({ slot: 2, mainStat: 'atkFlat', initialLines: 4, level: 15 }, mulberry32(3));
    expect(disk.level).toBe(15);
    expect(history).toHaveLength(5);
    expect(rollsUsed(disk.substats)).toBe(5);
    expect(disk.substats).toHaveLength(4);
  });

  it('3줄 디스크는 +3에서 4번째 줄이 열리고 강화는 4회다', () => {
    const { disk, history } = makeDisk({ slot: 1, mainStat: 'hpFlat', initialLines: 3, level: 15 }, mulberry32(11));
    expect(history[0]).toMatchObject({ level: 3, kind: 'unlock' });
    expect(disk.substats).toHaveLength(4);
    expect(rollsUsed(disk.substats)).toBe(4);
    expect(history.filter((e) => e.kind === 'unlock')).toHaveLength(1);
  });

  it('중간 레벨부터 시작해도 기록과 배정 횟수가 맞는다', () => {
    for (const level of [0, 3, 6, 9, 12, 15]) {
      const { disk } = makeDisk({ slot: 5, mainStat: 'dmgIce', initialLines: 4, level }, mulberry32(21));
      expect(disk.level).toBe(level);
      expect(rollsUsed(disk.substats)).toBe(simMaxRolls(disk));
    }
  });

  it('부옵션은 주옵션과 겹치지 않고 서로 다르다', () => {
    const { disk } = makeDisk({ slot: 6, mainStat: 'atkPct', initialLines: 4, level: 15 }, mulberry32(5));
    const ids = disk.substats.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('atkPct');
    expect(substatPool('atkPct')).not.toContain('atkPct');
    expect(substatPool('atkPct').every((id) => SUBSTAT_IDS.includes(id))).toBe(true);
  });

  it('15레벨에서는 더 이상 강화하지 않는다', () => {
    const { disk } = makeDisk({ slot: 2, mainStat: 'atkFlat', initialLines: 4, level: 15 }, mulberry32(1));
    const step = advance(disk, mulberry32(2));
    expect(step.event).toBeNull();
    expect(step.disk.level).toBe(15);
  });

  it('한 번 강화하면 레벨이 3 오르고 한 줄의 횟수가 1 는다', () => {
    const { disk } = makeDisk({ slot: 4, mainStat: 'critRate', initialLines: 4, level: 0 }, mulberry32(9));
    const before = rollsUsed(disk.substats);
    const step = advance(disk, mulberry32(10));
    expect(step.disk.level).toBe(3);
    expect(rollsUsed(step.disk.substats)).toBe(before + 1);
    expect(step.event?.kind).toBe('roll');
  });

  it('무작위 설정은 규칙 안의 값을 준다', () => {
    for (let i = 1; i <= 30; i += 1) {
      const setup = randomSetup(mulberry32(i), 0);
      expect(setup.slot).toBeGreaterThanOrEqual(1);
      expect(setup.slot).toBeLessThanOrEqual(6);
      expect([3, 4]).toContain(setup.initialLines);
    }
  });

  it('주옵션 수치는 +0에서 25%, +15에서 100%다', () => {
    expect(mainStatValue('atkFlat', 0)).toBe(79);
    expect(mainStatValue('atkFlat', 15)).toBe(316);
    expect(mainStatValue('atkFlat', 9)).toBeCloseTo(221.2, 1);
  });

  it('부옵션 값은 기본 1롤에 강화 횟수를 더한 값이다', () => {
    const rows = substatRows([
      { id: 'critRate', rolls: 2 },
      { id: 'atkFlat', rolls: 1 },
    ]);
    expect(rows[0]).toMatchObject({ label: '치명타 확률', value: 7.2, percent: true });
    expect(rows[1]).toMatchObject({ label: '공격력', value: 38, percent: false });
  });

  it('명중은 유효 줄 수 + 유효 롤 수다', () => {
    const { disk } = makeDisk({ slot: 4, mainStat: 'critDmg', initialLines: 4, level: 15 }, mulberry32(4));
    const all = simHits(disk, disk.substats.map((s) => s.id));
    expect(all.hits).toBe(4 + 5);
    const none = simHits(disk, []);
    expect(none.hits).toBe(0);
  });

  it('값 표기는 소수점 한 자리까지만 쓴다', () => {
    expect(formatStatValue(4.8000001, true)).toBe('4.8%');
    expect(formatStatValue(19, false)).toBe('19');
  });
});
