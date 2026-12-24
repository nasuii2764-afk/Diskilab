// 프리셋의 디스크 하나를 다른 디스크로 바꿨을 때의 스탯·피해 지수를 계산한다.
// 피해는 기존 강습전 계산기와 같은 공식에 프리셋의 현재 전투 스탯을 넣은 비교용 지수다.
// 스킬 계수와 파티 버프는 양쪽에 같은 상수를 쓰므로, 두 값의 차이는 디스크 교체 효과만 반영한다.

import { buildWithSets, characterById, statsForBuild } from './account';
import { calcAnomaly, calcAssault, calcDanjo, calcMyeongpa, type DamageResult } from './damage';
import { normalizeDisk } from './build';
import { potentialSelfMods } from './data/potential';
import { characterEffects, engineEffects } from './data/characterEffects';
import type { MyDisk } from './account';
import type { PartyBuffMods } from './data/partyBuffs';
import type { DiskState, PresetBuild } from './types';
import type { TotalStats } from './totalStats';

export const DEALER_ROLES = ['단조', '강공', '명파', '이상'] as const;
export type DealerRole = (typeof DEALER_ROLES)[number];

export function isDealerRole(role?: string | null): role is DealerRole {
  return role != null && (DEALER_ROLES as readonly string[]).includes(role);
}

export interface DealerDamage {
  role: DealerRole;
  label: string;
  /** 올림한 비교용 피해 지수. */
  damage: number;
  /** 올림 전 값. 아주 작은 차이까지 비교할 때 쓴다. */
  raw: number;
  result: DamageResult;
}

function mergeMods(a?: PartyBuffMods, b?: PartyBuffMods): PartyBuffMods | undefined {
  if (!a) return b;
  if (!b) return a;
  return {
    dmgPct: (a.dmgPct ?? 0) + (b.dmgPct ?? 0),
    defShredPct: (a.defShredPct ?? 0) + (b.defShredPct ?? 0),
    resShredPct: (a.resShredPct ?? 0) + (b.resShredPct ?? 0),
    resIgnorePct: (a.resIgnorePct ?? 0) + (b.resIgnorePct ?? 0),
    receivedIncreasePct: (a.receivedIncreasePct ?? 0) + (b.receivedIncreasePct ?? 0),
    stunDmgPct: (a.stunDmgPct ?? 0) + (b.stunDmgPct ?? 0),
    anomalyDmgMultPct: (a.anomalyDmgMultPct ?? 0) + (b.anomalyDmgMultPct ?? 0),
    disorderDmgMultPct: (a.disorderDmgMultPct ?? 0) + (b.disorderDmgMultPct ?? 0),
  };
}

function sharedDamageInput(build: PresetBuild, mods?: PartyBuffMods, precomputedStats?: TotalStats) {
  const stats = precomputedStats ?? statsForBuild(build);
  const raw = stats.raw;
  const modDmg = mods?.dmgPct ?? 0;
  const modResIgnore = mods?.resIgnorePct ?? 0;
  // 빌드에 적은 파티 방어력 감소도 함께 적용한다.
  const defShred = (mods?.defShredPct ?? 0) + (build.defShred ?? 0);
  return {
    stats,
    raw,
    base: {
      charAtk: 0,
      engineAtk: 0,
      engineAtkPct: 0,
      diskAtkPct: 0,
      diskFlatAtkLines: 0,
      atkPctBuff: 0,
      flatAtkBuff: 0,
      skillPct: 100,
      critRatePct: Math.min(100, raw.critRate),
      selfCritDmgPct: raw.critDmg,
      support1CritDmgPct: 0,
      support2CritDmgPct: 0,
      critDmgReductionPct: 0,
      assaultCritDmgPct: 0,
      gimmickCritDmgPct: 0,
      enemyDef: 952.8,
      defIncreasePct: 0,
      defDecreasePct: defShred,
      penRatePct: raw.penRate,
      penFlat: raw.penFlat,
      // 일반 공격 피해 보너스도 피해 증가에 합산한다.
      selfDmgPct: stats.offense.dmgPct + stats.offense.elementDmg + stats.offense.normalDmgPct + modDmg,
      support1DmgPct: 0,
      support2DmgPct: 0,
      assaultDmgPct: 0,
      otherDmgPct: 0,
      baseResPct: 0,
      resDownPct: mods?.resShredPct ?? 0,
      resIgnorePct: modResIgnore,
      baseGrompyPct: 150,
      addGrompyPct: mods?.stunDmgPct ?? 0,
      receivedIncreasePct: mods?.receivedIncreasePct ?? 0,
      receivedDecreasePct: 0,
      manualTownAtk: raw.atk,
      manualCombatAtk: raw.atk,
    },
  };
}

/** 프리셋의 실제 전투 스탯으로 딜러 4직군의 피해 지수를 계산한다. */
function selfModsForBuild(build: PresetBuild): PartyBuffMods | undefined {
  const includeConditional = build.conditional !== false;
  const stats = statsForBuild(build);
  const raw = stats.raw;
  const element = characterById(build.characterId)?.element ?? '';
  const charFx = characterEffects({
    characterId: build.characterId ?? '',
    mindscape: build.mindscape ?? 0,
    coreLevel: build.coreLevel ?? 6,
    potential: build.potential ?? 0,
    energyRegen: raw.energyRegen,
    additionalAbility: build.additionalAbility !== false,
    critRate: raw.critRate,
    includeConditional,
    element,
    critDmg: raw.critDmg,
  });
  const engFx = engineEffects(
    build.engineId,
    build.engineRank ?? 1,
    build.characterId,
    includeConditional,
    element,
    raw.critRate,
  );
  return mergeMods(charFx.mods, engFx.mods);
}

export function damageForBuild(
  build: PresetBuild,
  role: string | null | undefined,
  enemyDef = 952.8,
  partyMods?: PartyBuffMods,
  /** 이미 계산해 둔 총스탯. 6칸 탐색처럼 같은 빌드를 반복 계산할 때 쓴다. */
  precomputedStats?: TotalStats,
): DealerDamage | null {
  if (!isDealerRole(role)) return null;
  // 디스크에 저장된 세트 id를 기준으로 계산한다.
  const effectiveBuild = buildWithSets(build);
  // 잠재력·캐릭터 패시브·엔진 패시브의 자체 수정치를 파티 버프와 합산한다.
  const mods = mergeMods(
    mergeMods(
      partyMods,
      potentialSelfMods(effectiveBuild.characterId, effectiveBuild.potential, effectiveBuild.additionalAbility !== false),
    ),
    selfModsForBuild(effectiveBuild),
  );
  const { stats, raw, base } = sharedDamageInput(effectiveBuild, mods, precomputedStats);
  try {
    // 미야비는 '이상' 역할이지만 주력 피해가 치명타·공격력·얼음 피해를 따르는 직접 피해다.
    // 일반 이상 피해 공식만 쓰면 4번 이상 마스터리 주옵션이 치명타보다 크게 이득인 것처럼 계산된다.
    const directMiyabi = role === '이상' && effectiveBuild.characterId === 'miyabi';
    if (role === '강공' || directMiyabi) {
      const rawResult = calcAssault({ ...base, enemyDef });
      const result = directMiyabi
        ? {
            ...rawResult,
            notes: [
              ...rawResult.notes,
              '미야비는 치명타·공격력·얼음 피해를 기준으로 한 직접 피해 지수로 계산합니다. 이상 피해와 혼돈 기여는 따로 보지 않습니다.',
            ],
          }
        : rawResult;
      return {
        role,
        label: directMiyabi ? '이상(직격) 피해 지수' : '강공 피해 지수',
        damage: result.damage,
        raw: result.raw,
        result,
      };
    }
    if (role === '명파') {
      const result = calcMyeongpa({
        ...base,
        charHp: 0,
        engineHpPct: 0,
        diskHpPct: 0,
        diskFlatHpLines: 0,
        hpPctBuff: 0,
        penBuff: 0,
        penDmgIncreasePct: stats.offense.sheerDmgPct,
        manualTownHp: raw.hp,
        manualCombatHp: raw.hp,
        manualPenetration: Math.floor(raw.atk * 0.3 + raw.hp * 0.1),
      });
      return { role, label: '명파 피해 지수', damage: result.damage, raw: result.raw, result };
    }
    if (role === '단조') {
      const characterId = effectiveBuild.characterId ?? '';
      const element = characterById(characterId)?.element ?? '';
      // 핵심 패시브의 치명타 피해→치명타 확률 환산은 totalStats에서 이미 한 번 더해진다.
      // calcDanjo에 치명타 피해를 넘겨 다시 더하지 않는다.
      const convertsCrit =
        (characterId === 'sunbringer' || characterId === 'claret') && (effectiveBuild.coreLevel ?? 6) > 0;
      // 별의 비석 4세트: 불 속성 예리 피해 시 적 방어력 20% 무시.
      const starFireIgnore =
        effectiveBuild.set4Id === '34300' &&
        effectiveBuild.conditional !== false &&
        (element === '불' || element === '요원');
      const result = calcDanjo({
        charDef: 0,
        engineDef: 0,
        engineDefPct: 0,
        diskDefPct: 0,
        diskFlatDefLines: 0,
        defPctBuff: 0,
        flatDefBuff: 0,
        townCritPct: raw.critRate,
        selfCritBuffPct: 0,
        partyCritBuffPct: 0,
        assaultCritBuffPct: 0,
        townCritDmgPct: 0,
        critRateNote: convertsCrit
          ? '핵심 패시브의 치명타 피해 35% 환산을 총 스탯에 포함'
          : '핵심 패시브의 치명타 피해 환산 없음',
        baseBreakPct: (raw.sheerDmg ?? 0) + stats.offense.lacerationPct,
        partyBreakPct: 0,
        otherBreakPct: 0,
        sharpPct: stats.offense.sharpDmgPct,
        skillPct: 100,
        enemyDef,
        defIncreasePct: 0,
        defDecreasePct: (mods?.defShredPct ?? 0) + (effectiveBuild.defShred ?? 0) + (starFireIgnore ? 20 : 0),
        penRatePct: base.penRatePct,
        penFlat: base.penFlat,
        selfDmgPct: base.selfDmgPct,
        support1DmgPct: 0,
        support2DmgPct: 0,
        assaultDmgPct: 0,
        otherDmgPct: 0,
        baseResPct: 0,
        resDownPct: mods?.resShredPct ?? 0,
        resIgnorePct: mods?.resIgnorePct ?? 0,
        baseGrompyPct: 150,
        addGrompyPct: mods?.stunDmgPct ?? 0,
        receivedIncreasePct: mods?.receivedIncreasePct ?? 0,
        receivedDecreasePct: 0,
        manualTownDef: raw.def,
        manualCombatDef: raw.def,
      });
      return { role, label: '단조 피해 지수', damage: result.damage, raw: result.raw, result };
    }
    const result = calcAnomaly({
      ...base,
      // 일반 공격 피해 보너스는 이상 피해에 적용하지 않는다.
      selfDmgPct: base.selfDmgPct - stats.offense.normalDmgPct,
      enemyDef,
      assaultResDownPct: 0,
      baseMastery: raw.anomalyProficiency,
      selfMastery: 0,
      partyMastery: 0,
      assaultMastery: 0,
      anomalyCoefPct: 635,
      anomalyDmgMult: 1 + (mods?.anomalyDmgMultPct ?? 0) / 100 + stats.offense.anomalyDmgPct / 100,
      additionalMultiplier: 1,
      level: 60,
      lumenEnabled: false,
      lumenMastery: 0,
      masteryPerPoint: 0.02,
      extraVariationPct: 0,
      groggy: false,
      baseAnomalyMastery: raw.anomalyMastery,
      anomalyMasteryPct: 0,
      selfAnomalyMastery: 0,
      partyAnomalyMastery: 0,
      assaultAnomalyMastery: 0,
    });
    return { role, label: '이상 피해 지수', damage: result.damage, raw: result.raw, result };
  } catch (error) {
    console.warn('damageForBuild failed', error);
    return null;
  }
}

export function myDiskState(disk: MyDisk): DiskState {
  return normalizeDisk(
    {
      slot: disk.slot,
      setId: disk.setId,
      mainStat: disk.mainStat,
      level: disk.level,
      initialLines: disk.initialLines,
      substats: disk.substats,
    },
    disk.slot,
  );
}

/** 프리셋의 디스크 하나를 다른 디스크로 교체한다. 교체 디스크의 슬롯을 그대로 쓴다. */
export function replacePresetDisk(build: PresetBuild, replacement: DiskState): PresetBuild {
  const slot = replacement.slot;
  const disks = [1, 2, 3, 4, 5, 6].map((n) =>
    n === slot ? replacement : normalizeDisk(build.disks?.[n - 1], n),
  );
  return buildWithSets({ ...build, disks });
}

/** 세트·주옵션·레벨·부옵션 id/강화 횟수가 모두 같으면 같은 디스크로 본다. */
export function diskSignature(disk: DiskState): string {
  return [
    disk.slot,
    disk.setId ?? '',
    disk.mainStat,
    disk.level,
    disk.substats
      .map((s) => `${s.id}:${s.rolls}`)
      .sort()
      .join(','),
  ].join('|');
}

export function roleOfPreset(build: PresetBuild): string | undefined {
  return characterById(build.characterId)?.role;
}
