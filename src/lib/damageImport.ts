import { mainStatLabel, substatMeta, SUBSTAT_IDS } from './defs';
import type { DiskState, MainStatId, Preset, SubstatId } from './types';
import type { AnomalyInput, AssaultInput, DanjoInput, MyeongpaInput } from './damage';

/**
 * S급 15레벨 주옵션 최대값. 디스크 레벨에 비례해 반영한다.
 * 이상 마스터리(4번)는 고정 수치, 이상 장악력%(6번)는 퍼센트다.
 */
export const MAIN_STAT_MAX: Partial<Record<MainStatId, number>> = {
  hpFlat: 2200,
  atkFlat: 316,
  defFlat: 184,
  atkPct: 30,
  hpPct: 30,
  defPct: 48,
  critRate: 24,
  critDmg: 48,
  anomalyMastery: 92,
  penFlat: 0, // 주옵션으로 등장하지 않음
  penRate: 24,
  dmgPhysical: 30,
  dmgFire: 30,
  dmgIce: 30,
  dmgElectric: 30,
  dmgEther: 30,
  dmgWind: 30,
  impactPct: 18,
  anomalyProficiencyPct: 30,
  energyRegenPct: 60,
};

const clampDiskLevel = (level: number): number => Math.max(0, Math.min(15, Number.isFinite(level) ? level : 0));

/** 디스크 레벨별 주옵션 수치. +0은 최대값의 25%, +15는 100%다. */
export const mainStatAtLevel = (max: number, level: number): number =>
  (max * (clampDiskLevel(level) + 5)) / 20;

export interface DiskContribution {
  sub: Record<SubstatId, number>;
  /** 5번 주옵션 관통률(%) */
  penRate: number;
  /** 6번 주옵션 이상 장악력(%) */
  anomalyMasteryPct: number;
  mainLabel: string;
  mainValue: number;
}

const emptySub = (): Record<SubstatId, number> => {
  const out = {} as Record<SubstatId, number>;
  for (const id of SUBSTAT_IDS) out[id] = 0;
  return out;
};

export function diskContribution(disk: DiskState): DiskContribution {
  const sub = emptySub();
  for (const entry of disk.substats) {
    sub[entry.id] += (entry.rolls + 1) * substatMeta(entry.id).roll;
  }

  let penRate = 0;
  let anomalyMasteryPct = 0;
  const max = MAIN_STAT_MAX[disk.mainStat] ?? 0;
  const mainValue = mainStatAtLevel(max, disk.level);
  if (disk.mainStat === 'penRate') penRate += mainValue;
  else if (disk.mainStat === 'anomalyProficiencyPct') anomalyMasteryPct += mainValue;
  else if ((SUBSTAT_IDS as string[]).includes(disk.mainStat)) sub[disk.mainStat as SubstatId] += mainValue;

  return {
    sub,
    penRate,
    anomalyMasteryPct,
    mainLabel: mainStatLabel(disk.mainStat),
    mainValue,
  };
}

export function applyDiskToAssault(input: AssaultInput, disk: DiskState): AssaultInput {
  const c = diskContribution(disk);
  return {
    ...input,
    diskAtkPct: input.diskAtkPct + c.sub.atkPct,
    diskFlatAtkLines: input.diskFlatAtkLines + c.sub.atkFlat / 19,
    critRatePct: input.critRatePct + c.sub.critRate,
    selfCritDmgPct: input.selfCritDmgPct + c.sub.critDmg,
    penRatePct: input.penRatePct + c.penRate,
    penFlat: input.penFlat + c.sub.penFlat,
  };
}

export function applyDiskToMyeongpa(input: MyeongpaInput, disk: DiskState): MyeongpaInput {
  const c = diskContribution(disk);
  return {
    ...input,
    diskAtkPct: input.diskAtkPct + c.sub.atkPct,
    diskFlatAtkLines: input.diskFlatAtkLines + c.sub.atkFlat / 19,
    diskHpPct: input.diskHpPct + c.sub.hpPct,
    diskFlatHpLines: input.diskFlatHpLines + c.sub.hpFlat / 112,
    critRatePct: input.critRatePct + c.sub.critRate,
    selfCritDmgPct: input.selfCritDmgPct + c.sub.critDmg,
    penBuff: input.penBuff + c.sub.penFlat,
  };
}

export function applyDiskToDanjo(input: DanjoInput, disk: DiskState): DanjoInput {
  const c = diskContribution(disk);
  return {
    ...input,
    diskDefPct: input.diskDefPct + c.sub.defPct,
    diskFlatDefLines: input.diskFlatDefLines + c.sub.defFlat / 15,
    townCritPct: input.townCritPct + c.sub.critRate,
    townCritDmgPct: input.townCritDmgPct + c.sub.critDmg,
    penRatePct: input.penRatePct + c.penRate,
    penFlat: input.penFlat + c.sub.penFlat,
  };
}

export function applyDiskToAnomaly(input: AnomalyInput, disk: DiskState): AnomalyInput {
  const c = diskContribution(disk);
  return {
    ...input,
    diskAtkPct: input.diskAtkPct + c.sub.atkPct,
    diskFlatAtkLines: input.diskFlatAtkLines + c.sub.atkFlat / 19,
    penRatePct: input.penRatePct + c.penRate,
    penFlat: input.penFlat + c.sub.penFlat,
    baseMastery: input.baseMastery + c.sub.anomalyMastery,
    anomalyMasteryPct: (input.anomalyMasteryPct ?? 0) + c.anomalyMasteryPct,
  };
}

/** 활성 프리셋의 최종 스탯을 손실 없이 계산기 입력으로 옮긴다. */
export function applyPresetToAssault(input: AssaultInput, preset: Preset): AssaultInput {
  return {
    ...input,
    manualTownAtk: preset.base.atk || 0,
    critRatePct: preset.base.critRate || input.critRatePct,
    selfCritDmgPct: preset.base.critDmg || input.selfCritDmgPct,
    penRatePct: preset.base.penRate || input.penRatePct,
  };
}

export function applyPresetToMyeongpa(input: MyeongpaInput, preset: Preset): MyeongpaInput {
  return {
    ...input,
    manualTownAtk: preset.base.atk || 0,
    manualTownHp: preset.base.hp || 0,
    critRatePct: preset.base.critRate || input.critRatePct,
    selfCritDmgPct: preset.base.critDmg || input.selfCritDmgPct,
  };
}

export function applyPresetToDanjo(input: DanjoInput, preset: Preset): DanjoInput {
  return {
    ...input,
    manualTownDef: preset.base.def || 0,
    townCritPct: preset.base.critRate || input.townCritPct,
    townCritDmgPct: preset.base.critDmg || input.townCritDmgPct,
    penRatePct: preset.base.penRate || input.penRatePct,
  };
}

export function applyPresetToAnomaly(input: AnomalyInput, preset: Preset): AnomalyInput {
  return {
    ...input,
    manualTownAtk: preset.base.atk || 0,
    baseMastery: preset.base.anomalyProficiency || input.baseMastery,
    baseAnomalyMastery: preset.base.anomalyMastery || input.baseAnomalyMastery,
    penRatePct: preset.base.penRate || input.penRatePct,
  };
}
