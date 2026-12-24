import { describe, expect, it } from 'vitest';
import { defenseEfficiencyPoint, efficiencyTable, formatEfficiency } from './efficiency';

const cell = (enemyDef: number, defShredPct: number, penFrom: number) => {
  const row = efficiencyTable(enemyDef).find((r) => r.defShredPct === defShredPct);
  const value = row?.cells.find((c) => c.penFrom === penFrom)?.value ?? 0;
  return formatEfficiency(value);
};

describe('관통·방깎 효율표', () => {
  it('952.8 방어력 표가 공유받은 이미지의 값과 맞는다', () => {
    expect(cell(952.8, 0, 0)).toBe('100.52%');
    expect(cell(952.8, 0, 81)).toBe('100.54%');
    expect(cell(952.8, 95, 45)).toBe('100.33%');
    expect(cell(952.8, 95, 54)).toBe('100.00%');
  });

  it('476.4 방어력 표가 공유받은 이미지의 값과 맞는다', () => {
    expect(cell(476.4, 0, 0)).toBe('100.71%');
    expect(cell(476.4, 0, 81)).toBe('100.76%');
    expect(cell(476.4, 95, 0)).toBe('101.11%');
    expect(cell(476.4, 95, 9)).toBe('101.13%');
  });

  it('방어력이 0이 되면 관통을 더 넣어도 피해가 늘지 않는다', () => {
    const row = efficiencyTable(952.8).find((r) => r.defShredPct === 95);
    const capped = row?.cells.filter((c) => c.penFrom >= 54) ?? [];
    expect(capped.every((c) => formatEfficiency(c.value) === '100.00%')).toBe(true);
  });

  it('현재 값의 방어 계수와 기준 대비 피해를 계산한다', () => {
    const point = defenseEfficiencyPoint(952.8, 41, 36);
    expect(point.effectiveDef).toBeCloseTo(952.8 * 0.59 - 36, 5);
    expect(point.relativeToBaseline).toBeGreaterThan(100);
  });
});
