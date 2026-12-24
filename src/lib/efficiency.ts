// 방어력 감소·관통 수치 효율표.
// 표의 각 칸은 같은 방깎 상태에서 관통을 9 더 넣었을 때, 바로 아래 구간 대비 피해 비율이다.
// 예: 952.8 방어력, 방깎 0%, 관통 0→9 = 100.52% (관통 9를 넣으면 피해가 0.52% 늘어난다).

import { defenseMultiplier } from './damage';

export const EFFICIENCY_DEFENSES = [952.8, 476.4, 1588] as const;
export const DEF_SHRED_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
export const PEN_STEPS = [0, 9, 18, 27, 36, 45, 54, 63, 72, 81, 90];

export interface EfficiencyCell {
  penFrom: number;
  penTo: number;
  /** 직전 9 관통 구간 대비 피해 비율. 100.00%면 피해가 늘지 않는다. */
  value: number;
}

export interface EfficiencyRow {
  defShredPct: number;
  cells: EfficiencyCell[];
}

function multiplierAt(enemyDef: number, defShredPct: number, penFlat: number): number {
  return defenseMultiplier({
    enemyDef,
    defDecreasePct: defShredPct,
    penFlat,
  }).multiplier;
}

/** 같은 방깎 상태에서 관통 9를 더 넣었을 때의 피해 비율. */
export function penetrationBracketEfficiency(
  enemyDef: number,
  defShredPct: number,
  penFrom: number,
  penTo: number,
): number {
  const before = multiplierAt(enemyDef, defShredPct, penFrom);
  const after = multiplierAt(enemyDef, defShredPct, penTo);
  return before > 0 ? (after / before) * 100 : 100;
}

export function efficiencyTable(enemyDef: number): EfficiencyRow[] {
  return DEF_SHRED_STEPS.map((defShredPct) => ({
    defShredPct,
    cells: PEN_STEPS.slice(0, -1).map((penFrom, index) => {
      const penTo = PEN_STEPS[index + 1];
      return {
        penFrom,
        penTo,
        value: penetrationBracketEfficiency(enemyDef, defShredPct, penFrom, penTo),
      };
    }),
  }));
}

export interface DefenseEfficiencyPoint {
  enemyDef: number;
  defShredPct: number;
  penFlat: number;
  effectiveDef: number;
  multiplier: number;
  /** 방깎·관통을 전혀 넣지 않았을 때 대비 피해 비율. */
  relativeToBaseline: number;
}

export function defenseEfficiencyPoint(
  enemyDef: number,
  defShredPct: number,
  penFlat: number,
): DefenseEfficiencyPoint {
  const point = defenseMultiplier({
    enemyDef,
    defDecreasePct: defShredPct,
    penFlat,
  });
  const baseline = defenseMultiplier({ enemyDef }).multiplier;
  return {
    enemyDef,
    defShredPct,
    penFlat,
    effectiveDef: point.effectiveDef,
    multiplier: point.multiplier,
    relativeToBaseline: baseline > 0 ? (point.multiplier / baseline) * 100 : 100,
  };
}

export const formatEfficiency = (value: number): string => `${value.toFixed(2)}%`;
