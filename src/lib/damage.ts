// 데미지·강습 계산 엔진.
// 기준: 사용자가 공유한 '데미지/강습 계산기(10-15 수정)' 스프레드시트의 강공/명파/단조/이상/노말/절망 시트.
// 모든 % 입력은 UI에서 퍼센트 숫자(예: 3850, 233.4)로 받고, 계산 시 /100 한다.

import {
  CHAOS_TABLE,
  NANGAE_TABLE,
  TURBULENCE_TABLE,
  calcNanGae,
  glimmerCoefficientPct,
  type AnomalyAttributeWithFrost,
  type GlimmerSkillKey,
  type NanGaeCharacterName,
} from './data/anomalyTables';

export type DamageFormat = 'num' | 'x' | 'pct';

export interface DamageLine {
  label: string;
  value: number;
  format: DamageFormat;
  note?: string;
}

export interface DamageResult {
  /** Math.ceil 처리한 표기 데미지 */
  damage: number;
  /** 올림 전 최종 데미지 */
  raw: number;
  /** 계산의 기준이 되는 대표 수치(강공=컴뱃공격력, 명파=관입력, 단조=컴뱃방어력, 이상=이상마) */
  mainLabel: string;
  mainValue: number;
  breakdown: DamageLine[];
  notes: string[];
  /** 치명타가 터졌을 때의 올림 전/표기 데미지(강공 등 치명타 기대치 계산용) */
  critRaw?: number;
  critDamage?: number;
  /** 치명타가 터지지 않았을 때의 올림 전/표기 데미지 */
  nonCritRaw?: number;
  nonCritDamage?: number;
  critRatePct?: number;
  critDmgPct?: number;
}

export const pct = (v: number): number => v / 100;

/** 시트의 FLOOR(x,1)은 1의 자리 내림, CEILING(x,1)은 1의 자리 올림이다. */
export const floor1 = (v: number): number => Math.floor(v);
export const ceil1 = (v: number): number => Math.ceil(v);

/** 최종 표기 데미지: 소수점이 있으면 올림. 부동소수 오차는 6자리에서 정리한다. */
export const ceilDamage = (raw: number): number => Math.ceil(Number(raw.toFixed(6)));

/** 직접 입력값이 0보다 크면 자동 계산값 대신 사용한다. 0·미입력은 자동 계산. */
const manualOrAuto = (manual: number | undefined, auto: number): number =>
  manual != null && Number.isFinite(manual) && manual > 0 ? manual : auto;

export function defenseMultiplier({
  enemyDef,
  defIncreasePct = 0,
  defDecreasePct = 0,
  penRatePct = 0,
  penFlat = 0,
}: {
  enemyDef: number;
  defIncreasePct?: number;
  defDecreasePct?: number;
  penRatePct?: number;
  penFlat?: number;
}): { effectiveDef: number; multiplier: number } {
  const effectiveDef = Math.max(
    0,
    enemyDef *
      (1 + pct(defIncreasePct)) *
      (1 - pct(defDecreasePct)) *
      (1 - pct(penRatePct)) -
      penFlat,
  );
  return { effectiveDef, multiplier: 794 / (794 + effectiveDef) };
}

/** baseResPct: 약점 -20 / 일반 0 / 저항 +20. resDown·resIgnore는 양수 % 입력. */
export function resistanceMultiplier(baseResPct: number, resDownPct = 0, resIgnorePct = 0): number {
  const effectiveRes = pct(baseResPct) - pct(resDownPct) - pct(resIgnorePct);
  return 1 - effectiveRes;
}

/** 치명타 기대 계수: 1 + (치명타 확률/100) × (치명타 피해/100). 확률 100%면 1 + 치명타 피해/100. */
export function critMultiplier(critRatePct: number, critDmgPct: number): number {
  // 치명타 확률은 100%에서 상한이다. 100%를 넘는 치명타 확률이 절상으로
  // 환산되는 것은 단조(방어) 직군의 별도 계산에서만 처리한다.
  const rate = Math.min(100, Math.max(0, critRatePct));
  return 1 + pct(rate) * pct(critDmgPct);
}

/** 기본 그로기 약화 배율+추가 그로기 약화 배율은 각각 % 숫자(150, 60)로 받는다. */
export function grompyMultiplier(basePct = 150, addPct = 0): number {
  return pct(basePct + addPct);
}

export function receivedMultiplier(receivedIncreasePct = 0, receivedDecreasePct = 0): number {
  return 1 + pct(receivedIncreasePct) - pct(receivedDecreasePct);
}

function baseResult(lines: DamageLine[], notes: string[], mainLabel: string, mainValue: number, raw: number): DamageResult {
  return { damage: ceilDamage(raw), raw, mainLabel, mainValue, breakdown: lines, notes };
}

// ============================================================
// 1. 강공
// ============================================================

export interface AssaultInput {
  charAtk: number;
  engineAtk: number;
  engineAtkPct: number;
  diskAtkPct: number;
  diskFlatAtkLines: number;
  atkPctBuff: number;
  flatAtkBuff: number;
  skillPct: number;
  critRatePct: number;
  selfCritDmgPct: number;
  support1CritDmgPct: number;
  support2CritDmgPct: number;
  critDmgReductionPct: number;
  assaultCritDmgPct: number;
  gimmickCritDmgPct: number;
  enemyDef: number;
  defIncreasePct: number;
  defDecreasePct: number;
  penRatePct: number;
  penFlat: number;
  selfDmgPct: number;
  support1DmgPct: number;
  support2DmgPct: number;
  assaultDmgPct: number;
  otherDmgPct: number;
  baseResPct: number;
  resDownPct: number;
  resIgnorePct: number;
  baseGrompyPct: number;
  addGrompyPct: number;
  receivedIncreasePct: number;
  receivedDecreasePct: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualTownAtk?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualCombatAtk?: number;
}

export const ASSAULT_SAMPLE: AssaultInput = {
  charAtk: 938,
  engineAtk: 743,
  engineAtkPct: 0,
  diskAtkPct: 78,
  diskFlatAtkLines: 2,
  atkPctBuff: 30,
  flatAtkBuff: 1100,
  skillPct: 3850,
  critRatePct: 100,
  selfCritDmgPct: 233.4,
  support1CritDmgPct: 60,
  support2CritDmgPct: 0,
  critDmgReductionPct: 0,
  assaultCritDmgPct: 0,
  gimmickCritDmgPct: 0,
  enemyDef: 952.8,
  defIncreasePct: 0,
  defDecreasePct: 41,
  penRatePct: 0,
  penFlat: 36,
  selfDmgPct: 100,
  support1DmgPct: 55,
  support2DmgPct: 43,
  assaultDmgPct: 0,
  otherDmgPct: 0,
  baseResPct: 0,
  resDownPct: 35,
  resIgnorePct: 0,
  baseGrompyPct: 150,
  addGrompyPct: 60,
  receivedIncreasePct: 0,
  receivedDecreasePct: 0,
};

export function calcAssault(i: AssaultInput): DamageResult {
  const baseAtk = i.charAtk + i.engineAtk;
  const autoTownAtk = floor1(baseAtk * (1 + pct(i.engineAtkPct) + pct(i.diskAtkPct)) + 19 * i.diskFlatAtkLines + 316);
  const townAtk = manualOrAuto(i.manualTownAtk, autoTownAtk);
  const autoCombatAtk = townAtk * (1 + pct(i.atkPctBuff)) + i.flatAtkBuff;
  const combatAtk = manualOrAuto(i.manualCombatAtk, autoCombatAtk);
  const critDmgPct =
    i.selfCritDmgPct +
    i.support1CritDmgPct +
    i.support2CritDmgPct +
    i.assaultCritDmgPct +
    i.gimmickCritDmgPct -
    i.critDmgReductionPct;
  const crit = critMultiplier(i.critRatePct, critDmgPct);
  const dmgIncrease = 1 + pct(i.selfDmgPct + i.support1DmgPct + i.support2DmgPct + i.assaultDmgPct + i.otherDmgPct);
  const def = defenseMultiplier(i);
  const res = resistanceMultiplier(i.baseResPct, i.resDownPct, i.resIgnorePct);
  const grompy = grompyMultiplier(i.baseGrompyPct, i.addGrompyPct);
  const received = receivedMultiplier(i.receivedIncreasePct, i.receivedDecreasePct);
  const raw = combatAtk * pct(i.skillPct) * def.multiplier * dmgIncrease * crit * res * grompy * received;
  const nonCritRaw = crit > 0 ? raw / crit : raw;
  const critRaw = nonCritRaw * (1 + pct(critDmgPct));

  return {
    ...baseResult(
    [
      { label: '기본 공격력', value: baseAtk, format: 'num' },
      { label: '마을 공격력', value: townAtk, format: 'num', note: i.manualTownAtk ? '직접 입력' : '자동 계산' },
      { label: '전투 공격력(컴뱃)', value: combatAtk, format: 'num', note: i.manualCombatAtk ? '직접 입력' : '자동 계산' },
      { label: '스킬 계수', value: pct(i.skillPct), format: 'x' },
      { label: '방어 계수', value: def.multiplier, format: 'x', note: `유효 방어력 ${def.effectiveDef.toFixed(1)}` },
      { label: '피해 증가', value: dmgIncrease, format: 'x' },
      { label: '치명타 계수', value: crit, format: 'x', note: `치명타 피해 ${critDmgPct.toFixed(1)}%` },
      { label: '저항 계수', value: res, format: 'x' },
      { label: '그로기 약화 배율', value: grompy, format: 'x' },
      { label: '받는 피해', value: received, format: 'x' },
    ],
    [
      '마을 공격력은 기본 공격력에 엔진·디스크의 공격력%와 고정 공격력, 디스크 주옵션을 합쳐 계산합니다.',
      '표기 데미지는 최종값을 올림합니다.',
    ],
    '전투 공격력(컴뱃)',
    combatAtk,
    raw,
    ),
    critRaw,
    critDamage: ceilDamage(critRaw),
    nonCritRaw,
    nonCritDamage: ceilDamage(nonCritRaw),
    critRatePct: i.critRatePct,
    critDmgPct,
  };
}

// ============================================================
// 2. 명파
// ============================================================

export interface MyeongpaInput {
  charAtk: number;
  engineAtk: number;
  engineAtkPct: number;
  diskAtkPct: number;
  diskFlatAtkLines: number;
  atkPctBuff: number;
  flatAtkBuff: number;
  charHp: number;
  engineHpPct: number;
  diskHpPct: number;
  diskFlatHpLines: number;
  hpPctBuff: number;
  penBuff: number;
  skillPct: number;
  critRatePct: number;
  selfCritDmgPct: number;
  support1CritDmgPct: number;
  support2CritDmgPct: number;
  critDmgReductionPct: number;
  assaultCritDmgPct: number;
  gimmickCritDmgPct: number;
  selfDmgPct: number;
  support1DmgPct: number;
  support2DmgPct: number;
  assaultDmgPct: number;
  otherDmgPct: number;
  penDmgIncreasePct: number;
  baseResPct: number;
  resDownPct: number;
  resIgnorePct: number;
  baseGrompyPct: number;
  addGrompyPct: number;
  receivedIncreasePct: number;
  receivedDecreasePct: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualTownAtk?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualCombatAtk?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualTownHp?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualCombatHp?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualPenetration?: number;
}

export const MYEONGPA_SAMPLE: MyeongpaInput = {
  charAtk: 872,
  engineAtk: 743,
  engineAtkPct: 0,
  diskAtkPct: 3,
  diskFlatAtkLines: 3,
  atkPctBuff: 0,
  flatAtkBuff: 0,
  charHp: 8373,
  engineHpPct: 30,
  diskHpPct: 76,
  diskFlatHpLines: 1,
  hpPctBuff: 20,
  penBuff: 900,
  skillPct: 2932.5,
  critRatePct: 100,
  selfCritDmgPct: 221.2,
  support1CritDmgPct: 60,
  support2CritDmgPct: 30,
  critDmgReductionPct: 0,
  assaultCritDmgPct: 0,
  gimmickCritDmgPct: 0,
  selfDmgPct: 106,
  support1DmgPct: 55,
  support2DmgPct: 63,
  assaultDmgPct: 0,
  otherDmgPct: 0,
  penDmgIncreasePct: 45,
  baseResPct: -20,
  resDownPct: 33,
  resIgnorePct: 0,
  baseGrompyPct: 150,
  addGrompyPct: 50,
  receivedIncreasePct: 0,
  receivedDecreasePct: 0,
};

export function calcMyeongpa(i: MyeongpaInput): DamageResult {
  const baseAtk = i.charAtk + i.engineAtk;
  const autoTownAtk = floor1(baseAtk * (1 + pct(i.engineAtkPct) + pct(i.diskAtkPct)) + 19 * i.diskFlatAtkLines + 316);
  const townAtk = manualOrAuto(i.manualTownAtk, autoTownAtk);
  const autoCombatAtk = townAtk * (1 + pct(i.atkPctBuff)) + i.flatAtkBuff;
  const combatAtk = manualOrAuto(i.manualCombatAtk, autoCombatAtk);
  const autoTownHp = ceil1(i.charHp * (1 + pct(i.engineHpPct) + pct(i.diskHpPct)) + 112 * i.diskFlatHpLines + 2200);
  const townHp = manualOrAuto(i.manualTownHp, autoTownHp);
  const combatHp = manualOrAuto(i.manualCombatHp, townHp * (1 + pct(i.hpPctBuff)));
  const basePen = floor1(townAtk * 0.3 + townHp * 0.1);
  const autoPenetration =
    basePen +
    (townAtk * pct(i.atkPctBuff) + i.flatAtkBuff) * 0.3 +
    townHp * pct(i.hpPctBuff) * 0.1 +
    i.penBuff;
  const penetration = manualOrAuto(i.manualPenetration, autoPenetration);
  const critDmgPct =
    i.selfCritDmgPct +
    i.support1CritDmgPct +
    i.support2CritDmgPct +
    i.assaultCritDmgPct +
    i.gimmickCritDmgPct -
    i.critDmgReductionPct;
  const crit = critMultiplier(i.critRatePct, critDmgPct);
  const dmgIncrease = 1 + pct(i.selfDmgPct + i.support1DmgPct + i.support2DmgPct + i.assaultDmgPct + i.otherDmgPct);
  const penIncrease = 1 + pct(i.penDmgIncreasePct);
  const res = resistanceMultiplier(i.baseResPct, i.resDownPct, i.resIgnorePct);
  const grompy = grompyMultiplier(i.baseGrompyPct, i.addGrompyPct);
  const received = receivedMultiplier(i.receivedIncreasePct, i.receivedDecreasePct);
  const raw = penetration * pct(i.skillPct) * penIncrease * dmgIncrease * crit * res * grompy * received;

  return baseResult(
    [
      { label: '기본 공격력', value: baseAtk, format: 'num' },
      { label: '마을 공격력', value: townAtk, format: 'num', note: i.manualTownAtk ? '직접 입력' : '자동 계산' },
      { label: '전투 공격력(컴뱃)', value: combatAtk, format: 'num', note: i.manualCombatAtk ? '직접 입력' : '자동 계산' },
      { label: '마을 체력', value: townHp, format: 'num', note: i.manualTownHp ? '직접 입력' : '자동 계산' },
      { label: '전투 체력(컴뱃)', value: combatHp, format: 'num', note: i.manualCombatHp ? '직접 입력' : '자동 계산' },
      { label: '관입력', value: penetration, format: 'num', note: i.manualPenetration ? '직접 입력' : `기본 관입력 ${basePen.toLocaleString()}` },
      { label: '관입 피해 증가', value: penIncrease, format: 'x' },
      { label: '피해 증가', value: dmgIncrease, format: 'x' },
      { label: '치명타 계수', value: crit, format: 'x', note: `치명타 피해 ${critDmgPct.toFixed(1)}%` },
      { label: '저항 계수', value: res, format: 'x' },
      { label: '그로기 약화 배율', value: grompy, format: 'x' },
      { label: '받는 피해', value: received, format: 'x' },
    ],
    [
      '명파(관입) 피해는 적의 방어력을 무시합니다. 관통률·관통 수치·방어력 감소도 적용하지 않습니다.',
      '명파 피해에는 치명타가 적용되어 치명타 확률·치명타 피해를 계산합니다.',
      '저항·피해 증가·그로기 배율은 그대로 적용되므로 방어력이 높은 적에게 유리합니다.',
      '표기 데미지는 최종값을 올림합니다.',
    ],
    '관입력',
    penetration,
    raw,
  );
}

// ============================================================
// 3. 단조
// ============================================================

export interface DanjoInput {
  charDef: number;
  engineDef: number;
  engineDefPct: number;
  diskDefPct: number;
  diskFlatDefLines: number;
  defPctBuff: number;
  flatDefBuff: number;
  townCritPct: number;
  selfCritBuffPct: number;
  partyCritBuffPct: number;
  assaultCritBuffPct: number;
  townCritDmgPct: number;
  baseBreakPct: number;
  partyBreakPct: number;
  otherBreakPct: number;
  sharpPct: number;
  skillPct: number;
  enemyDef: number;
  defIncreasePct: number;
  defDecreasePct: number;
  penRatePct: number;
  penFlat: number;
  selfDmgPct: number;
  support1DmgPct: number;
  support2DmgPct: number;
  assaultDmgPct: number;
  otherDmgPct: number;
  baseResPct: number;
  resDownPct: number;
  resIgnorePct: number;
  baseGrompyPct: number;
  addGrompyPct: number;
  receivedIncreasePct: number;
  receivedDecreasePct: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualTownDef?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualCombatDef?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualCombatCrit?: number;
  /** 치명타 확률 설명 문구. 없으면 치명타 피해 환산 문구를 쓴다. */
  critRateNote?: string;
}

export const DANJO_SAMPLE: DanjoInput = {
  charDef: 441,
  engineDef: 431,
  engineDefPct: 48,
  diskDefPct: 102.4,
  diskFlatDefLines: 0,
  defPctBuff: 0,
  flatDefBuff: 468,
  townCritPct: 65.8,
  selfCritBuffPct: 71,
  partyCritBuffPct: 0,
  assaultCritBuffPct: 19.2,
  townCritDmgPct: 88.4,
  baseBreakPct: 175,
  partyBreakPct: 20,
  otherBreakPct: 0,
  sharpPct: 12,
  skillPct: 4707.6,
  enemyDef: 952.8,
  defIncreasePct: 0,
  defDecreasePct: 0,
  penRatePct: 54,
  penFlat: 0,
  selfDmgPct: 45,
  support1DmgPct: 20,
  support2DmgPct: 38.2,
  assaultDmgPct: 0,
  otherDmgPct: 0,
  baseResPct: -20,
  resDownPct: 0,
  resIgnorePct: 0,
  baseGrompyPct: 150,
  addGrompyPct: 30,
  receivedIncreasePct: 18,
  receivedDecreasePct: 0,
};

export function calcDanjo(i: DanjoInput): DamageResult {
  const baseDef = i.charDef + i.engineDef;
  const autoTownDef = floor1(184 + baseDef * (1 + pct(i.engineDefPct) + pct(i.diskDefPct)) + 15 * i.diskFlatDefLines);
  const townDef = manualOrAuto(i.manualTownDef, autoTownDef);
  const autoCombatDef = townDef * (1 + pct(i.defPctBuff)) + i.flatDefBuff;
  const combatDef = manualOrAuto(i.manualCombatDef, autoCombatDef);
  const autoCombatCrit = Math.min(
    i.townCritPct + i.selfCritBuffPct + i.partyCritBuffPct + i.assaultCritBuffPct + 0.35 * i.townCritDmgPct,
    200,
  );
  const combatCrit = Math.min(manualOrAuto(i.manualCombatCrit, autoCombatCrit), 200);
  const breakDmg = i.baseBreakPct + i.partyBreakPct + i.otherBreakPct;
  const rupture1 = combatCrit > 100 ? 1 + pct(breakDmg) : 1 + pct(combatCrit) * pct(breakDmg);
  const rupture2 = combatCrit > 100 ? 1 + pct(combatCrit - 100) * pct(breakDmg) : 1;
  const sharp = 1 + pct(i.sharpPct);
  const def = defenseMultiplier(i);
  const dmgIncrease = 1 + pct(i.selfDmgPct + i.support1DmgPct + i.support2DmgPct + i.assaultDmgPct + i.otherDmgPct);
  const res = resistanceMultiplier(i.baseResPct, i.resDownPct, i.resIgnorePct);
  const grompy = grompyMultiplier(i.baseGrompyPct, i.addGrompyPct);
  const received = receivedMultiplier(i.receivedIncreasePct, i.receivedDecreasePct);
  const raw = combatDef * pct(i.skillPct) * def.multiplier * rupture1 * rupture2 * sharp * dmgIncrease * res * grompy * received;

  return baseResult(
    [
      { label: '기본 방어력', value: baseDef, format: 'num' },
      { label: '마을 방어력', value: townDef, format: 'num', note: i.manualTownDef ? '직접 입력' : '자동 계산' },
      { label: '전투 방어력(컴뱃)', value: combatDef, format: 'num', note: i.manualCombatDef ? '직접 입력' : '자동 계산' },
      {
        label: '전투 치명타 확률(컴뱃)',
        value: combatCrit,
        format: 'pct',
        note: i.manualCombatCrit
          ? '직접 입력'
          : i.critRateNote ??
            `마을 치명타 피해의 35%를 치명타 확률로 환산: +${(0.35 * i.townCritDmgPct).toFixed(1)}%`,
      },
      { label: '전투 절상 피해(컴뱃)', value: breakDmg, format: 'pct' },
      { label: '1차 절상', value: rupture1, format: 'x', note: combatCrit > 100 ? '치명타 확률 100% 초과 → 1+절상 피해%' : '치명타 확률×절상 피해' },
      { label: '2차 절상', value: rupture2, format: 'x', note: combatCrit > 100 ? '100% 초과분×절상 피해' : '1' },
      { label: '예리 피해 증가', value: sharp, format: 'x' },
      { label: '방어 계수', value: def.multiplier, format: 'x', note: `유효 방어력 ${def.effectiveDef.toFixed(1)}` },
      { label: '피해 증가', value: dmgIncrease, format: 'x' },
      { label: '저항 계수', value: res, format: 'x' },
      { label: '그로기 약화 배율', value: grompy, format: 'x' },
      { label: '받는 피해', value: received, format: 'x' },
    ],
    [
      '단조는 마을 치명타 피해의 35%가 전투 치명타 확률(컴뱃)에 더해지고, 100%를 초과한 치명타 확률은 2차 절상으로 환산됩니다.',
      '표기 데미지는 최종값을 올림합니다.',
    ],
    '전투 방어력(컴뱃)',
    combatDef,
    raw,
  );
}

// ============================================================
// 4. 이상
// ============================================================

export interface AnomalyInput {
  charAtk: number;
  engineAtk: number;
  engineAtkPct: number;
  diskAtkPct: number;
  diskFlatAtkLines: number;
  atkPctBuff: number;
  flatAtkBuff: number;
  enemyDef: number;
  defIncreasePct: number;
  defDecreasePct: number;
  penRatePct: number;
  penFlat: number;
  selfDmgPct: number;
  support1DmgPct: number;
  support2DmgPct: number;
  assaultDmgPct: number;
  otherDmgPct: number;
  /** 시트의 이상 피해 증가 배율(예: 풍화·난개 2.443). %가 아닌 배율이다. */
  anomalyDmgMult: number;
  baseResPct: number;
  resDownPct: number;
  resIgnorePct: number;
  /** 강습 전용 속성 저항 감소. 일반 속성 저항 감소와 합산한다. */
  assaultResDownPct: number;
  baseMastery: number;
  selfMastery: number;
  partyMastery: number;
  assaultMastery: number;
  anomalyCoefPct: number;
  additionalMultiplier: number;
  level: number;
  lumenEnabled: boolean;
  lumenMastery: number;
  masteryPerPoint: number;
  extraVariationPct: number;
  groggy: boolean;
  baseGrompyPct: number;
  addGrompyPct: number;
  receivedIncreasePct: number;
  receivedDecreasePct: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualTownAtk?: number;
  /** 0 또는 미입력이면 자동 계산. */
  manualCombatAtk?: number;
  /** 이상 피해 유형별 추가 피해 증가(%). 최종 이상 피해 증가 배율과 별도로 합산한다. */
  bonusAnomalyPct?: number;
  bonusChaosPct?: number;
  bonusAssaultAnomalyPct?: number;
  bonusAssaultChaosPct?: number;
  bonusNanGaePct?: number;
  bonusNanRyuPct?: number;
  bonusBurnPct?: number;
  bonusCorrosionPct?: number;
  bonusShockPct?: number;
  bonusShatterPct?: number;
  bonusWindPct?: number;
  bonusStrikePct?: number;
  /** 이상 장악력(축적 효율) 입력. 피해 계산에는 쓰지 않고 참고 수치로 표시한다. */
  baseAnomalyMastery?: number;
  anomalyMasteryPct?: number;
  selfAnomalyMastery?: number;
  partyAnomalyMastery?: number;
  assaultAnomalyMastery?: number;
}

export const ANOMALY_SAMPLE_A: AnomalyInput = {
  charAtk: 872,
  engineAtk: 713,
  engineAtkPct: 0,
  diskAtkPct: 54,
  diskFlatAtkLines: 1,
  atkPctBuff: 0,
  flatAtkBuff: 1600,
  enemyDef: 952.8,
  defIncreasePct: 0,
  defDecreasePct: 0,
  penRatePct: 24,
  penFlat: 27,
  selfDmgPct: 63,
  support1DmgPct: 0,
  support2DmgPct: 48,
  assaultDmgPct: 0,
  otherDmgPct: 0,
  anomalyDmgMult: 2.443,
  baseResPct: 0,
  resDownPct: 0,
  resIgnorePct: 0,
  assaultResDownPct: 0,
  baseMastery: 365,
  selfMastery: 180,
  partyMastery: 0,
  assaultMastery: 70,
  anomalyCoefPct: 635,
  additionalMultiplier: 1,
  level: 60,
  lumenEnabled: true,
  lumenMastery: 703,
  masteryPerPoint: 0.02,
  extraVariationPct: 10,
  baseAnomalyMastery: 112,
  anomalyMasteryPct: 0,
  selfAnomalyMastery: 84,
  partyAnomalyMastery: 0,
  assaultAnomalyMastery: 0,
  groggy: true,
  baseGrompyPct: 150,
  addGrompyPct: 0,
  receivedIncreasePct: 0,
  receivedDecreasePct: 15,
};

export const ANOMALY_SAMPLE_B: AnomalyInput = {
  ...ANOMALY_SAMPLE_A,
  diskAtkPct: 48,
  diskFlatAtkLines: 5,
  penRatePct: 0,
  penFlat: 18,
  selfDmgPct: 80,
  support2DmgPct: 48,
  anomalyDmgMult: 1.99,
  baseResPct: -20,
  baseMastery: 350,
  selfMastery: 195,
  partyMastery: 60,
  assaultMastery: 70,
  anomalyCoefPct: 1397.5,
};

export function calcAnomaly(i: AnomalyInput): DamageResult {
  const baseAtk = i.charAtk + i.engineAtk;
  const autoTownAtk = floor1(baseAtk * (1 + pct(i.engineAtkPct) + pct(i.diskAtkPct)) + 19 * i.diskFlatAtkLines + 316);
  const townAtk = manualOrAuto(i.manualTownAtk, autoTownAtk);
  const autoCombatAtk = townAtk * (1 + pct(i.atkPctBuff)) + i.flatAtkBuff;
  const combatAtk = manualOrAuto(i.manualCombatAtk, autoCombatAtk);
  const def = defenseMultiplier(i);
  const dmgIncrease = 1 + pct(i.selfDmgPct + i.support1DmgPct + i.support2DmgPct + i.assaultDmgPct + i.otherDmgPct);
  const mastery = Math.max(0, i.baseMastery + i.selfMastery + i.partyMastery + i.assaultMastery);
  const masteryMult = pct(mastery);
  const typeBonusPct =
    (i.bonusAnomalyPct ?? 0) +
    (i.bonusChaosPct ?? 0) +
    (i.bonusAssaultAnomalyPct ?? 0) +
    (i.bonusAssaultChaosPct ?? 0) +
    (i.bonusNanGaePct ?? 0) +
    (i.bonusNanRyuPct ?? 0) +
    (i.bonusBurnPct ?? 0) +
    (i.bonusCorrosionPct ?? 0) +
    (i.bonusShockPct ?? 0) +
    (i.bonusShatterPct ?? 0) +
    (i.bonusWindPct ?? 0) +
    (i.bonusStrikePct ?? 0);
  const typeBonus = 1 + pct(typeBonusPct);
  const initialAnomalyMastery = floor1((i.baseAnomalyMastery ?? 0) * (1 + pct(i.anomalyMasteryPct ?? 0)));
  const combatAnomalyMastery =
    initialAnomalyMastery + (i.selfAnomalyMastery ?? 0) + (i.partyAnomalyMastery ?? 0) + (i.assaultAnomalyMastery ?? 0);
  const levelCoeff = 1 + (i.level - 1) / 59;
  const res = resistanceMultiplier(i.baseResPct, i.resDownPct + (i.assaultResDownPct ?? 0), i.resIgnorePct);
  const variation = i.lumenEnabled ? 1 + pct(i.lumenMastery * i.masteryPerPoint + i.extraVariationPct) : 1;
  const grompy = i.groggy ? grompyMultiplier(i.baseGrompyPct, i.addGrompyPct) : 1;
  const received = receivedMultiplier(i.receivedIncreasePct, i.receivedDecreasePct);
  const coefficient = pct(i.anomalyCoefPct);
  const raw =
    combatAtk *
    def.multiplier *
    dmgIncrease *
    masteryMult *
    levelCoeff *
    i.anomalyDmgMult *
    res *
    variation *
    grompy *
    received *
    coefficient *
    i.additionalMultiplier *
    typeBonus;

  return baseResult(
    [
      { label: '마을 공격력', value: townAtk, format: 'num', note: i.manualTownAtk ? '직접 입력' : '자동 계산' },
      { label: '전투 공격력(컴뱃)', value: combatAtk, format: 'num', note: i.manualCombatAtk ? '직접 입력' : '자동 계산' },
      { label: '방어 계수', value: def.multiplier, format: 'x', note: `유효 방어력 ${def.effectiveDef.toFixed(1)}` },
      { label: '피해 증가', value: dmgIncrease, format: 'x' },
      { label: '이상 마스터리', value: mastery, format: 'num', note: `피해 배율 ${masteryMult.toFixed(4)}` },
      { label: '이상 장악력(축적)', value: combatAnomalyMastery, format: 'num', note: `초기 ${initialAnomalyMastery}` },
      { label: '레벨 계수', value: levelCoeff, format: 'x', note: `공격자 레벨 ${i.level}` },
      { label: '이상 피해 증가 배율', value: i.anomalyDmgMult, format: 'x' },
      { label: '저항 계수', value: res, format: 'x' },
      { label: '변이 계수', value: variation, format: 'x' },
      { label: '유형별 추가 피해', value: typeBonus, format: 'x', note: `${typeBonusPct.toFixed(2)}%` },
      { label: '그로기 약화 배율', value: grompy, format: 'x' },
      { label: '받는 피해', value: received, format: 'x' },
      { label: '이상 계수', value: coefficient, format: 'x', note: `계수 ${i.anomalyCoefPct}%` },
      { label: '추가 배율', value: i.additionalMultiplier, format: 'x' },
    ],
    [
      '이상 피해 증가 배율은 선택한 이상 유형의 최종 배율(예: 풍화·난개 2.443)입니다.',
      '유형별 추가 피해는 입력한 경우에만 최종 배율과 별도로 합산합니다.',
      '이상 계수는 백분율을 배율로 바꿔 적용합니다(예: 635% → 6.35).',
      '표기 데미지는 최종값을 올림합니다.',
    ],
    '이상 마스터리',
    mastery,
    raw,
  );
}

// ============================================================
// 5. 강습전 점수
// ============================================================

const NORMAL_THRESHOLDS = [
  12, 24, 36, 48, 65, 82, 99, 116, 138, 160, 182, 204, 229, 254, 279, 304, 334, 364, 394, 424, 474, 524, 574, 624, 674, 724,
  774, 824, 874,
];
const NORMAL_SCORES = [
  1000, 2000, 3000, 4000, 5200, 6400, 7600, 8800, 10600, 12400, 14200, 16000, 18400, 20800, 23200, 25600, 28200, 30800,
  33400, 36000, 38600, 41200, 43800, 46500, 49200, 51900, 54600, 57300, 60000,
];
const DESPAIR_THRESHOLDS = [
  36, 72, 108, 144, 180, 216, 252, 288, 324, 360, 420, 480, 540, 600, 680, 780, 880, 980, 1080, 1180, 1280, 1380, 1480,
  1580,
];
const DESPAIR_SCORES = [
  750, 1500, 2250, 3000, 4000, 5000, 6000, 7000, 8500, 10000, 13500, 17000, 20500, 24000, 27500, 31000, 34500, 38000,
  41500, 45000, 48500, 52000, 56000, 60000,
];

export type AssaultMode = 'normal' | 'despair';

export interface AssaultBand {
  thresholdPct: number;
  score: number;
}

export function assaultBands(mode: AssaultMode): AssaultBand[] {
  const thresholds = mode === 'normal' ? NORMAL_THRESHOLDS : DESPAIR_THRESHOLDS;
  const scores = mode === 'normal' ? NORMAL_SCORES : DESPAIR_SCORES;
  const total = mode === 'normal' ? 874 : 1580;
  return thresholds.map((t, idx) => ({ thresholdPct: t / total, score: scores[idx] }));
}

/** 시트의 누적 체력% 구간별 점수표를 선형 보간한다. */
export function assaultDamageScore(damagePct: number, mode: AssaultMode = 'normal'): number {
  if (!Number.isFinite(damagePct) || damagePct <= 0) return 0;
  const bands = assaultBands(mode);
  if (damagePct >= 1) return 60000;
  if (damagePct <= bands[0].thresholdPct) return 0;
  for (let idx = 0; idx < bands.length - 1; idx += 1) {
    const a = bands[idx];
    const b = bands[idx + 1];
    if (damagePct > a.thresholdPct && damagePct <= b.thresholdPct) {
      return a.score + ((damagePct - a.thresholdPct) / (b.thresholdPct - a.thresholdPct)) * (b.score - a.score);
    }
  }
  return 60000;
}

export interface AssaultScoreResult {
  damagePct: number;
  damageScore: number;
  totalScore: number;
  /** 1~10000 사이로 환산한 종합 점수. totalScore를 6으로 나눈 값(최소 1). */
  normalizedScore: number;
}

export function calcAssaultScore({
  bossHp,
  currentDamage,
  operationScore,
  mode,
}: {
  bossHp: number;
  currentDamage: number;
  operationScore: number;
  mode: AssaultMode;
}): AssaultScoreResult {
  const damagePct = bossHp > 0 ? currentDamage / bossHp : 0;
  const damageScore = assaultDamageScore(damagePct, mode);
  // 피해 점수는 표시·합산 단계에서 정수로 반올림한다. 구간 보간값이 39,999.99999처럼
  // 내려가도 시트의 40,000점 표기와 총점이 어긋나지 않게 한다.
  const totalScore = Math.round(damageScore) + Math.round(Math.max(0, operationScore));
  const normalizedScore = Math.max(1, Math.min(10000, Math.round(totalScore / 6)));
  return { damagePct, damageScore, totalScore, normalizedScore };
}

export interface SeasonBoss {
  name: string;
  hp: number;
}

export const ASSAULT_SEASONS: { season: number; bosses: SeasonBoss[] }[] = [
  {
    season: 1,
    bosses: [
      { name: '새크리파이스·브랑그', hp: 76362803 },
      { name: '노토리우스·폼페이', hp: 58395085 },
      { name: '노토리우스·마리오네트', hp: 58049652 },
    ],
  },
  {
    season: 2,
    bosses: [
      { name: '새크리파이스·브랑그', hp: 76362803 },
      { name: '자율 강습 유닛·티폰·디스트로이어', hp: 58889396 },
      { name: '죽음의 도살자', hp: 59700536 },
    ],
  },
  {
    season: 3,
    bosses: [
      { name: '죽음의 도살자', hp: 85970436 },
      { name: '미지의 복합 침식체', hp: 75669077 },
      { name: '노토리우스·폼페이', hp: 70074102 },
    ],
  },
  {
    season: 4,
    bosses: [
      { name: '죽음의 도살자', hp: 85970436 },
      { name: '자율 강습 유닛·티폰·디스트로이어', hp: 64522295 },
      { name: '노토리우스·마리오네트', hp: 69659582 },
    ],
  },
  {
    season: 5,
    bosses: [
      { name: '노토리우스·폼페이', hp: 70074102 },
      { name: '새크리파이스·브랑그', hp: 89838592 },
      { name: '죽음의 도살자', hp: 71640643 },
    ],
  },
  {
    season: 6,
    bosses: [
      { name: '미지의 복합 침식체', hp: 75669077 },
      { name: '새크리파이스·브랑그', hp: 89838592 },
      { name: '노토리우스·폼페이', hp: 77261189 },
    ],
  },
  {
    season: 7,
    bosses: [
      { name: '미지의 복합 침식체', hp: 75669077 },
      { name: '노토리우스·폼페이', hp: 78608768 },
      { name: '자율 강습 유닛·티폰·디스트로이어', hp: 79372665 },
    ],
  },
  {
    season: 8,
    bosses: [
      { name: '노토리우스·마리오네트', hp: 78367030 },
      { name: '자율 강습 유닛·티폰·디스트로이어', hp: 79372665 },
      { name: '노토리우스·폼페이', hp: 78608768 },
    ],
  },
  {
    season: 9,
    bosses: [
      { name: '죽음의 도살자', hp: 65297461 },
      { name: '새크리파이스·브랑그', hp: 103314381 },
      { name: '미지의 복합 침식체', hp: 75669077 },
    ],
  },
  {
    season: 10,
    bosses: [
      { name: '새크리파이스·브랑그', hp: 110501469 },
      { name: '미지의 복합 침식체', hp: 84885182 },
      { name: '노토리우스·폼페이', hp: 78608768 },
    ],
  },
  {
    season: 11,
    bosses: [
      { name: '노토리우스·마리오네트', hp: 84171995 },
      { name: '죽음의 도살자', hp: 102985418 },
      { name: '자율 강습 유닛·티폰·디스트로이어', hp: 82445155 },
    ],
  },
  {
    season: 12,
    bosses: [
      { name: '노토리우스·마리오네트', hp: 84171995 },
      { name: '새크리파이스·브랑그', hp: 110501469 },
      { name: '노토리우스·폼페이', hp: 84672873 },
    ],
  },
];

// ============================================================
// 6. 이상계수/추가배율 도우미
// ============================================================

export type AnomalyHelperMode = '속성이상' | '혼돈' | '서리' | '난류' | '난개' | '광휘';

export const ANOMALY_ATTRIBUTES = ['연소', '침식', '감전', '쇄빙', '강타', '풍화'] as const;
export type AnomalyAttribute = (typeof ANOMALY_ATTRIBUTES)[number];

export const ANOMALY_ATTRIBUTE_BASE: Record<AnomalyAttribute, number> = {
  연소: 50,
  침식: 62.5,
  감전: 125,
  쇄빙: 500,
  강타: 713,
  풍화: 1250,
};

export const CHAOS_TIME_COEFF: Record<AnomalyAttribute, number> = {
  연소: 100,
  침식: 125,
  감전: 125,
  쇄빙: 7.5,
  강타: 7.5,
  풍화: 0,
};

export const TURBULENCE_BASE: Record<AnomalyAttribute | '서리', number> = {
  연소: 900,
  침식: 650,
  감전: 650,
  쇄빙: 1300,
  강타: 800,
  풍화: 0,
  서리: 0,
};

export const TURBULENCE_TIME_COEFF: Record<AnomalyAttribute | '서리', number> = {
  연소: 100,
  침식: 125,
  감전: 125,
  쇄빙: 7.5,
  강타: 7.5,
  풍화: 0,
  서리: 75,
};

export const NANGAE_PRESETS: { name: string; coefficientPct: number }[] = [
  { name: '벨리나 광역', coefficientPct: 255 },
  { name: '프로미아', coefficientPct: 635 },
  { name: '남궁우', coefficientPct: 450 },
  { name: '아리아', coefficientPct: 17.1875 },
  { name: '비비안', coefficientPct: 5.3475 },
];

export type NanGaeCharacter = '직접 입력' | '벨리나' | '프로미아' | '남궁우' | '아리아' | '그레이스' | '버니스' | '비비안';

export const NANGAE_CHARACTERS: NanGaeCharacter[] = [
  '직접 입력',
  '벨리나',
  '프로미아',
  '남궁우',
  '아리아',
  '그레이스',
  '버니스',
  '비비안',
];

/** 시트의 난개 배율표. 아리아·비비안은 이상 마스터리 10pt당 배율이다. */
export const NANGAE_CHARACTER_RATE: Partial<Record<NanGaeCharacter, Partial<Record<AnomalyAttribute, number>>>> = {
  남궁우: { 연소: 900, 침식: 720, 감전: 360, 쇄빙: 90, 강타: 63, 풍화: 36 },
  아리아: { 연소: 35.7, 침식: 27.5, 감전: 14.3, 쇄빙: 3.6, 강타: 2.5, 풍화: 1.4 },
  그레이스: { 연소: 700, 침식: 560, 감전: 280, 쇄빙: 70, 강타: 50, 풍화: 28 },
  버니스: { 연소: 600, 침식: 480, 감전: 240, 쇄빙: 60, 강타: 40, 풍화: 24 },
  비비안: { 연소: 8, 침식: 6.15, 감전: 3.2, 쇄빙: 1.08, 강타: 0.75, 풍화: 0.32 },
};

export interface AnomalyHelperInput {
  mode: AnomalyHelperMode;
  attribute: AnomalyAttribute | '서리';
  /** 잔여시간(초). 내부에서 Math.floor 한다. */
  seconds: number;
  /** 지속시간 보너스(초). 잔여시간에 더한 뒤 내림한다. */
  bonusSeconds?: number;
  extraPct: number;
  fourSet: boolean;
  /** 난개 모드에서 직접 입력하는 최종 이상계수% */
  nanGaeCoefPct: number;
  /** 난개 캐릭터 보정. '직접 입력'이면 nanGaeCoefPct를 그대로 쓴다. */
  nanGaeCharacter?: NanGaeCharacter;
  nanGaeAttribute?: AnomalyAttribute;
  /** 아리아·비비안의 이상 마스터리 수치. 10pt당 배율 보정에 사용한다. */
  nanGaeStat?: number;
  /** 난개 항목 key(캐릭터별 표). 없으면 속성으로 찾는다. */
  nanGaeItem?: string;
  /** 광휘 모드의 기본배율과 이상 마스터리. */
  glimmerBasePct?: number;
  glimmerMastery?: number;
  /** 광휘 스킬·레벨(11~16). 있으면 시트 광휘 표에서 기본배율을 찾는다. */
  glimmerSkill?: GlimmerSkillKey;
  glimmerLevel?: number;
}

export const ANOMALY_HELPER_SAMPLE: AnomalyHelperInput = {
  mode: '서리',
  attribute: '침식',
  seconds: 17,
  extraPct: 0,
  fourSet: false,
  nanGaeCoefPct: 255,
};

export interface AnomalyHelperResult {
  seconds: number;
  basePct: number;
  coefficientPct: number;
  fourSetBonusPct: number;
  note: string;
}

export function calcAnomalyHelper(i: AnomalyHelperInput): AnomalyHelperResult {
  const seconds = Math.max(0, Math.floor(i.seconds + (i.bonusSeconds ?? 0)));
  let basePct = 0;
  let note = '';
  if (i.mode === '속성이상') {
    basePct = ANOMALY_ATTRIBUTE_BASE[i.attribute as AnomalyAttribute] ?? 0;
    note = `${i.attribute} 1틱 기본 이상 계수`;
  } else if (i.mode === '혼돈') {
    const row = CHAOS_TABLE[i.attribute];
    const usedSeconds = row.maxSeconds != null ? Math.min(row.maxSeconds, seconds) : seconds;
    basePct = row.base + row.timeCoeff * usedSeconds;
    note = `혼돈 ${row.base} + ${i.attribute} 시간 계수 ${row.timeCoeff}×${usedSeconds}초${row.note ? ` · ${row.note}` : ''}`;
  } else if (i.mode === '서리') {
    const row = CHAOS_TABLE['서리'];
    const usedSeconds = Math.min(row.maxSeconds ?? 20, seconds);
    basePct = row.base + row.timeCoeff * usedSeconds;
    note = `서리 ${row.base} + ${row.timeCoeff}×${usedSeconds}초(최대 20초)`;
  } else if (i.mode === '난류') {
    const row = TURBULENCE_TABLE[i.attribute];
    basePct = row.base + row.timeCoeff * seconds;
    note = `난류 ${i.attribute} ${row.base} + ${row.timeCoeff}×${seconds}초${row.note ? ` · ${row.note}` : ''}`;
  } else if (i.mode === '광휘') {
    if (i.glimmerSkill != null && i.glimmerLevel != null) {
      const glimmer = glimmerCoefficientPct(i.glimmerSkill, i.glimmerLevel, i.glimmerMastery ?? 0, false);
      basePct = glimmer.coefficientPct;
      note = glimmer.note;
    } else {
      const base = i.glimmerBasePct ?? i.nanGaeCoefPct;
      basePct = base * (1 + 0.002 * (i.glimmerMastery ?? 0));
      note = `광휘 ${base}% × (1 + 0.002×${i.glimmerMastery ?? 0})`;
    }
  } else {
    const character = i.nanGaeCharacter ?? '직접 입력';
    if (character !== '직접 입력' && NANGAE_TABLE[character as NanGaeCharacterName]) {
      const itemKey = i.nanGaeItem ?? i.nanGaeAttribute ?? i.attribute;
      const result = calcNanGae(character as NanGaeCharacterName, itemKey, i.nanGaeStat ?? 0);
      basePct = result.coefficientPct;
      note = result.note;
    } else {
      basePct = i.nanGaeCoefPct;
      note = `${character} 난개 최종 계수 직접 입력`;
    }
  }
  // 시트의 4돌 +12%는 광휘(레미엘) 계산에만 적용된다. (glimmerCoefficientPct에는 4돌을 넣지 않는다.)
  const fourSetBonusPct = i.fourSet && i.mode === '광휘' ? 12 : 0;
  const coefficientPct = (basePct + i.extraPct) * (1 + fourSetBonusPct / 100);
  return { seconds, basePct, coefficientPct, fourSetBonusPct, note };
}

// ============================================================
// 7. 비교기
// ============================================================

export type CompareSlot = 'A' | 'B' | 'C' | 'D';
export const COMPARE_SLOTS: CompareSlot[] = ['A', 'B', 'C', 'D'];

export function comparePercent(damage: number, a: number): number | null {
  return a > 0 ? (damage / a) * 100 : null;
}
