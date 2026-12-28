import { CHARACTER_BASE_STATS } from './data/characterBaseStats';
import { ENGINE_BASE_STATS } from './data/engineBaseStats';
import { DISC_SET_EFFECTS } from './data/discSetEffects';
import { MAIN_STAT_MAX, mainStatAtLevel } from './damageImport';
import { SUBSTATS, emptyBase } from './defs';
import { characterEffects, engineEffects, type EffectStats } from './data/characterEffects';
import { buildForPreset, findSetEffect, normalizeDisks } from './build';
import { CHARACTER_CATALOG, findCharacterByName } from './catalog';
import type { BaseStats, BuildStatId, DiskState, MainStatId, Preset, PresetBuild } from './types';

export interface TotalStatLine {
  label: string;
  value: number;
  unit?: string;
  note?: string;
}

export interface TotalStats {
  characterId: string;
  characterName: string;
  engineName: string;
  set4Name: string;
  set2Name: string;
  /** 디스크 6개를 포함한 최종 표시값 (전투 기준). */
  base: BaseStats;
  /** 마을(비전투) 기준 최종 표시값. 조건부 전투 버프를 제외한다. */
  townBase: BaseStats;
  /** 반올림 전 값. */
  raw: BaseStats;
  /** 디스크를 제외한 값. 기존 계산기의 기준값으로 쓴다. */
  preDiskBase: BaseStats;
  initialCritRate: number;
  offense: {
    dmgPct: number;
    normalDmgPct: number;
    dazePct: number;
    shieldPct: number;
    elementDmg: number;
    /** 명파 절상(관입) 피해 보너스(%). */
    sheerDmgPct: number;
    /** 단조 절상 피해 보너스(%p). 기본 절상 피해는 base.sheerDmg에 있다. */
    lacerationPct: number;
    /** 단조 예리 피해 보너스(%). */
    sharpDmgPct: number;
    /** 루멘 전용 세트 등 속성 이상 피해에만 붙는 증가율(%). */
    anomalyDmgPct: number;
    energyPct: number;
  };
  /** 마을(비전투) 기준 offense. 조건부 효과를 제외한다. */
  townOffense: {
    dmgPct: number;
    normalDmgPct: number;
    dazePct: number;
    shieldPct: number;
    elementDmg: number;
    sheerDmgPct: number;
    lacerationPct: number;
    sharpDmgPct: number;
    anomalyDmgPct: number;
    energyPct: number;
  };
  notes: string[];
  lines: TotalStatLine[];
  legacy: boolean;
}

interface Collector {
  hpPct: number;
  hpFlat: number;
  atkPct: number;
  atkFlat: number;
  defPct: number;
  defFlat: number;
  impactPct: number;
  impactFlat: number;
  critRate: number;
  critDmg: number;
  penRate: number;
  penFlat: number;
  anomalyMasteryFlat: number;
  anomalyMasteryPct: number;
  anomalyProficiencyFlat: number;
  energyPct: number;
  energyFlat: number;
  dmgPct: number;
  normalDmgPct: number;
  lacerationPct: number;
  sharpDmgPct: number;
  dazePct: number;
  shieldPct: number;
  elementDmg: number;
  anomalyDmgPct: number;
  /** 명파 관입 피해 증가(%). */
  sheerDmg: number;
  impulsePower: number;
}

const emptyCollector = (): Collector => ({
  hpPct: 0,
  hpFlat: 0,
  atkPct: 0,
  atkFlat: 0,
  defPct: 0,
  defFlat: 0,
  impactPct: 0,
  impactFlat: 0,
  critRate: 0,
  critDmg: 0,
  penRate: 0,
  penFlat: 0,
  anomalyMasteryFlat: 0,
  anomalyMasteryPct: 0,
  anomalyProficiencyFlat: 0,
  energyPct: 0,
  energyFlat: 0,
  dmgPct: 0,
  normalDmgPct: 0,
  lacerationPct: 0,
  sharpDmgPct: 0,
  dazePct: 0,
  shieldPct: 0,
  elementDmg: 0,
  anomalyDmgPct: 0,
  sheerDmg: 0,
  impulsePower: 0,
});

const add = (target: Collector, stats: EffectStats): void => {
  for (const [key, value] of Object.entries(stats)) {
    if (!Number.isFinite(value)) continue;
    switch (key as BuildStatId) {
      case 'hpPct': target.hpPct += value as number; break;
      case 'hpFlat': target.hpFlat += value as number; break;
      case 'atkPct': target.atkPct += value as number; break;
      case 'atkFlat': target.atkFlat += value as number; break;
      case 'defPct': target.defPct += value as number; break;
      case 'defFlat': target.defFlat += value as number; break;
      case 'impactPct': target.impactPct += value as number; break;
      case 'impactFlat': target.impactFlat += value as number; break;
      case 'critRate': target.critRate += value as number; break;
      case 'critDmg': target.critDmg += value as number; break;
      case 'penRate': target.penRate += value as number; break;
      case 'anomalyMastery': target.anomalyMasteryFlat += value as number; break;
      case 'anomalyProficiency': target.anomalyProficiencyFlat += value as number; break;
      case 'energyPct': target.energyPct += value as number; break;
      case 'energyFlat': target.energyFlat += value as number; break;
      case 'dmgPct': target.dmgPct += value as number; break;
      case 'normalDmgPct': target.normalDmgPct += value as number; break;
      case 'lacerationPct': target.lacerationPct += value as number; break;
      case 'sharpDmgPct': target.sharpDmgPct += value as number; break;
      case 'sheerDmgPct': target.sheerDmg += value as number; break;
      case 'dazePct': target.dazePct += value as number; break;
      case 'elementDmg': target.elementDmg += value as number; break;
      default: break;
    }
  }
};

const ELEMENT_BY_MAIN: Partial<Record<MainStatId, string>> = {
  dmgPhysical: '물리',
  dmgFire: '불',
  dmgIce: '얼음',
  dmgElectric: '전기',
  dmgEther: '에테르',
  dmgWind: '바람',
};

const ELEMENT_KEY_BY_NAME: Record<string, string> = {
  '물리': 'physical',
  '불': 'fire',
  '얼음': 'ice',
  '서리': 'ice',
  '전기': 'electric',
  '에테르': 'ether',
  '현묵': 'ether',
  '바람': 'wind',
  '루멘': 'lumen',
};

// 게임 표기 속성과 주옵션·세트 속성 이름을 맞춘다.
const canonicalElement = (element: string): string => {
  if (element === '서리') return '얼음';
  if (element === '현묵') return '에테르';
  if (element === '요원') return '불';
  if (element === '서슬') return '물리';
  return element;
};

const addMain = (target: Collector, disk: DiskState, element: string): void => {
  // 빈 슬롯의 충격력(6번, 곱연산)은 0 기여. 레벨 0 디스크와 구분.
  const isEmptyImpactSlot = disk.mainStat === 'impactPct' && disk.setId == null && disk.level === 0 && (disk.substats?.length ?? 0) === 0;
  if (isEmptyImpactSlot) return;
  const max = MAIN_STAT_MAX[disk.mainStat] ?? 0;
  const value = mainStatAtLevel(max, disk.level);
  switch (disk.mainStat) {
    case 'hpFlat': target.hpFlat += value; break;
    case 'atkFlat': target.atkFlat += value; break;
    case 'defFlat': target.defFlat += value; break;
    case 'hpPct': target.hpPct += value; break;
    case 'atkPct': target.atkPct += value; break;
    case 'defPct': target.defPct += value; break;
    case 'critRate': target.critRate += value; break;
    case 'critDmg': target.critDmg += value; break;
    case 'penRate': target.penRate += value; break;
    case 'impactPct': target.impactPct += value; break;
    case 'energyRegenPct': target.energyPct += value; break;
    case 'anomalyProficiencyPct': target.anomalyMasteryPct += value; break;
    // 4번 주옵션의 '이상 마스터리'는 이상 피해를 올리는 고정 수치다.
    case 'anomalyMastery': target.anomalyProficiencyFlat += value; break;
    case 'dmgPhysical':
    case 'dmgFire':
    case 'dmgIce':
    case 'dmgElectric':
    case 'dmgEther':
    case 'dmgWind':
      // 착용자 속성과 다른 속성 피해 보너스는 총스탯에 넣지 않는다.
      if (element && ELEMENT_BY_MAIN[disk.mainStat] === canonicalElement(element)) target.elementDmg += value;
      break;
    default: break;
  }
};

const addDiscs = (target: Collector, disks: DiskState[], element: string): void => {
  for (const disk of disks) {
    addMain(target, disk, element);
    for (const sub of disk.substats) {
      const meta = SUBSTATS.find((s) => s.id === sub.id);
      if (!meta) continue;
      const value = meta.roll * (Math.max(0, sub.rolls) + 1);
      switch (sub.id) {
        case 'hpPct': target.hpPct += value; break;
        case 'hpFlat': target.hpFlat += value; break;
        case 'atkPct': target.atkPct += value; break;
        case 'atkFlat': target.atkFlat += value; break;
        case 'defPct': target.defPct += value; break;
        case 'defFlat': target.defFlat += value; break;
        case 'critRate': target.critRate += value; break;
        case 'critDmg': target.critDmg += value; break;
        case 'penFlat': target.penFlat += value; break;
        // 저장 호환 id. 실제 표시는 이상 마스터리(이상 피해)다.
        case 'anomalyMastery': target.anomalyProficiencyFlat += value; break;
        default: break;
      }
    }
  }
};

/** 난개를 직접 발동할 수 있는 캐릭터. */
const ABLOOM_CHARACTERS = new Set([
  'grace',
  'burnice',
  'vivian',
  'aria',
  'nangong-wu',
  'promia',
  'belina',
]);

const addSet = (
  target: Collector,
  id: string | null | undefined,
  kind: 'two' | 'four',
  element: string,
  role: string,
  includeConditional: boolean,
  characterId: string,
): void => {
  const set = findSetEffect(id ?? undefined);
  if (!set) return;
  let s = kind === 'two' ? set.twoPieceStats : set.fourPieceStats;
  if (kind === 'four' && !includeConditional && set.fourPieceConditional) {
    // 조건부 토글이 꺼져 있어도 4세트의 항상 적용 수치(예: 34200 주는 피해 15%)는 마을 스펙에 남긴다.
    if (!set.fourPieceUnconditional) return;
    if (set.id === '34000' && canonicalElement(element) !== '에테르') return;
    s = set.fourPieceUnconditional;
  }
  add(target, s);
  // add()가 이미 dmgPct/normalDmgPct/dazePct를 더한다. 여기서는 나머지만 처리한다.
  if (s.energyRegenPct) target.energyPct += s.energyRegenPct;
  if (s.anomalyMasteryPct) target.anomalyMasteryPct += s.anomalyMasteryPct;
  if (s.shieldPct) target.shieldPct += s.shieldPct;
  const elementKey = ELEMENT_KEY_BY_NAME[canonicalElement(element)];
  if (elementKey && s.elementalDmg?.[elementKey as keyof typeof s.elementalDmg]) {
    target.elementDmg += s.elementalDmg[elementKey as keyof typeof s.elementalDmg] ?? 0;
  }

  if (kind === 'two') return;
  if (!includeConditional) return;
  // 역할·속성이 맞을 때만 발동하는 4세트 추가분.
  switch (set.id) {
    case '33300': // 여명의 꽃: 강공 캐릭터의 추가 일반 공격 피해
      if (role === '강공') target.normalDmgPct += 20;
      break;
    case '33500': // 물빛 노랫소리: 강공 캐릭터의 추가 치확·공격력
      if (role === '강공') {
        target.critRate += 10;
        target.atkPct += 10;
      }
      break;
    case '33700': // 이상한 나라의 눈토끼: 방어 캐릭터가 파티 피해 버프를 받는 것으로 계산
      if (role === '방어') target.dmgPct += 18;
      break;
    case '34000': // 새벽녘 여행기: 에테르(현묵 포함) 캐릭터
      if (canonicalElement(element) === '에테르') target.critDmg += 30;
      break;
    case '33100': // 운규 이야기: 3스택 시 명파 관입 피해 +10%
      if (role === '명파') target.sheerDmg += 10;
      break;
    case '33800': // 수감자 수기: 난개 발동 시 이상 마스터리 +48, 빙결 발동 시 16%
      if (ABLOOM_CHARACTERS.has(characterId)) target.anomalyProficiencyFlat += 48;
      if (canonicalElement(element) === '얼음') target.anomalyDmgPct += 16;
      break;
    case '33900': // 울부짖는 살롱: 바람 속성만 풍화를 발동할 수 있어 피해 +18%를 받는다.
      if (canonicalElement(element) === '바람') target.dmgPct += 18;
      break;
    case '34100': // 깃털에 얽힌 맹세: 루멘 속성만 속성 이상 피해 +15%
      if (canonicalElement(element) === '루멘') target.anomalyDmgPct += 15;
      break;
    default:
      break;
  }
};

function characterBase(preset: Preset, characterId: string): BaseStats {
  const data = CHARACTER_BASE_STATS[characterId];
  if (data) return { ...emptyBase(), ...data };
  return { ...emptyBase(), ...preset.base };
}

function engineBaseStats(engineId: string | null | undefined): { atk: number; def: number } {
  const engine = ENGINE_BASE_STATS.find((e) => e.id === engineId);
  if (!engine) return { atk: 0, def: 0 };
  // 엔진 데이터는 게임 표시값(버림)이라 그대로 쓴다. 684 엔진처럼 1을 빼면 안 되는 값이 있다.
  const value = Math.max(0, engine.baseAtk);
  return engine.baseStat === 'def' ? { atk: 0, def: value } : { atk: value, def: 0 };
}

function addEngineSecondary(target: Collector, build: PresetBuild): void {
  const engine = ENGINE_BASE_STATS.find((e) => e.id === build.engineId);
  if (!engine) return;
  // 보조 스탯은 엔진 레벨·등급으로 정해지고 중첩(재련)으로 오르지 않는다.
  const value = engine.secondary.value * (1 + engine.randRate / 10000);
  const isPct = engine.secondary.format.includes('%');
  switch (engine.secondary.name) {
    case 'ATK':
      if (isPct) target.atkPct += value / 100;
      else target.atkFlat += value;
      break;
    case 'HP':
      if (isPct) target.hpPct += value / 100;
      else target.hpFlat += value;
      break;
    case 'DEF':
      if (isPct) target.defPct += value / 100;
      else target.defFlat += value;
      break;
    case 'Impact':
      target.impactPct += value / 100;
      break;
    case 'CRIT Rate': target.critRate += value / 100; break;
    case 'CRIT DMG': target.critDmg += value / 100; break;
    case 'PEN Ratio': target.penRate += value / 100; break;
    case 'Energy Regen': target.energyPct += value / 100; break;
    case 'Anomaly Mastery': target.anomalyMasteryPct += value / 100; break;
    case 'Anomaly Proficiency': target.anomalyProficiencyFlat += value; break;
    default: break;
  }
}

const floorInt = (n: number) => Math.floor(Number.isFinite(n) ? n : 0);
const one = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;
const two = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

function finishRaw(
  base: BaseStats,
  c: Collector,
  engineAtk: number,
  engineDef: number,
  role: string,
): BaseStats {
  const masteryBase = base.anomalyMastery ?? 0;
  const hp = (base.hp ?? 0) * (1 + c.hpPct / 100) + c.hpFlat;
  const atk = ((base.atk ?? 0) + engineAtk) * (1 + c.atkPct / 100) + c.atkFlat;
  return {
    ...base,
    hp,
    atk,
    def: ((base.def ?? 0) + engineDef) * (1 + c.defPct / 100) + c.defFlat,
    impact: (base.impact ?? 0) * (1 + c.impactPct / 100) + c.impactFlat,
    critRate: (base.critRate ?? 0) + c.critRate,
    critDmg: (base.critDmg ?? 0) + c.critDmg,
    penRate: (base.penRate ?? 0) + c.penRate,
    penFlat: (base.penFlat ?? 0) + c.penFlat,
    anomalyMastery: masteryBase * (1 + c.anomalyMasteryPct / 100) + c.anomalyMasteryFlat,
    anomalyProficiency: (base.anomalyProficiency ?? 0) + c.anomalyProficiencyFlat,
    energyRegen: (base.energyRegen ?? 0) * (1 + c.energyPct / 100) + c.energyFlat,
    sheerDmg: base.sheerDmg,
    // 명파 관입력: 공격력 30% + 체력 10%.
    impulsePower: role === '명파' ? Math.floor(atk * 0.3 + hp * 0.1) : base.impulsePower,
  };
}

/** 화면·저장에 보여 주는 표시값. HP·공격력 등은 버림, 확률은 소수 첫째 자리 반올림. */
function roundStats(raw: BaseStats): BaseStats {
  return {
    ...raw,
    hp: floorInt(raw.hp),
    atk: floorInt(raw.atk),
    def: floorInt(raw.def),
    impact: floorInt(raw.impact),
    critRate: one(raw.critRate),
    critDmg: one(raw.critDmg),
    penRate: one(raw.penRate),
    penFlat: floorInt(raw.penFlat),
    anomalyMastery: floorInt(raw.anomalyMastery),
    anomalyProficiency: floorInt(raw.anomalyProficiency),
    energyRegen: two(raw.energyRegen),
  };
}

function collectorFor(
  build: PresetBuild,
  disks: DiskState[],
  charId: string,
  finalCrit: number,
  element: string,
  role: string,
  includeConditional: boolean,
  baseEnergyRegen: number,
  baseCritRate: number,
  baseCritDmg: number,
  extraCritRate = 0,
  extraCritDmg = 0,
): Collector {
  const c = emptyCollector();
  addEngineSecondary(c, build);
  addSet(c, build.set4Id, 'two', element, role, includeConditional, charId);
  const twoIds = build.set2Ids && build.set2Ids.length ? build.set2Ids : build.set2Id ? [build.set2Id] : [];
  for (const sid of twoIds) {
    if (sid && sid !== build.set4Id) addSet(c, sid, 'two', element, role, includeConditional, charId);
  }
  addDiscs(c, disks, element);
  // 선브링어·클라렛의 치명타 피해→확률 환산은 '초기(마을)' 치명타 피해만 쓴다.
  // 엔진 보조·디스크·2세트와 4세트의 항상 적용 수치는 포함하고, 조건부 전투 치명타 피해·동적 수치는 제외한다.
  let initialCritDmg = baseCritDmg + c.critDmg;
  const set4Effect = findSetEffect(build.set4Id);
  if (set4Effect?.fourPieceUnconditional && set4Effect.id !== '34000') {
    initialCritDmg += set4Effect.fourPieceUnconditional.critDmg ?? 0;
  } else if (set4Effect?.id === '34000' && canonicalElement(element) === '에테르') {
    initialCritDmg += set4Effect.fourPieceUnconditional?.critDmg ?? 0;
  }
  if (build.conditional !== false) addSet(c, build.set4Id, 'four', element, role, includeConditional, charId);
  c.critRate += extraCritRate;
  c.critDmg += extraCritDmg;
  if (includeConditional && build.elementDmgBonus) c.elementDmg += build.elementDmgBonus;
  if (includeConditional) for (const buff of build.buffs ?? []) add(c, { [buff.stat]: buff.value });
  const effects = characterEffects({
    characterId: charId,
    mindscape: build.mindscape ?? 0,
    coreLevel: build.coreLevel ?? 6,
    potential: build.potential ?? 0,
    energyRegen: baseEnergyRegen * (1 + c.energyPct / 100),
    additionalAbility: build.additionalAbility !== false,
    critRate: finalCrit,
    includeConditional,
    element,
    critDmg: initialCritDmg,
  });
  add(c, effects.stats);
  // 마을 스탯에는 엔진 패시브의 항상 적용 효과도 포함한다. 조건부 효과는 includeConditional로 거른다.
  const engine = engineEffects(
    build.engineId,
    build.engineRank ?? 1,
    charId,
    includeConditional,
    element,
    baseCritRate + c.critRate,
  );
  add(c, engine.stats);
  return c;
}

function engineName(id: string | null | undefined): string {
  return ENGINE_BASE_STATS.find((e) => e.id === id)?.name ?? '엔진 없음';
}

function statLines(base: BaseStats, c: Collector): TotalStatLine[] {
  return [
    { label: 'HP', value: base.hp, unit: '' },
    { label: '공격력', value: base.atk, unit: '' },
    { label: '방어력', value: base.def, unit: '' },
    { label: '충격력', value: base.impact, unit: '' },
    { label: '치명타 확률', value: base.critRate, unit: '%' },
    { label: '치명타 피해', value: base.critDmg, unit: '%' },
    { label: '관통률', value: base.penRate, unit: '%' },
    { label: '관통 수치', value: base.penFlat, unit: '' },
    { label: '이상 장악력', value: base.anomalyMastery, unit: '' },
    { label: '이상 마스터리', value: base.anomalyProficiency, unit: '' },
    { label: '에너지 자동 회복', value: base.energyRegen, unit: '' },
    { label: '속성 피해 보너스', value: c.elementDmg, unit: '%' },
    { label: '피해 증가', value: c.dmgPct, unit: '%' },
    { label: '일반 공격 피해', value: c.normalDmgPct, unit: '%' },
    { label: '속성 이상 피해', value: c.anomalyDmgPct, unit: '%' },
    { label: '그로기 수치', value: c.dazePct, unit: '%' },
    { label: '에너지 자동 회복 보너스', value: c.energyPct, unit: '%' },
    ...(c.shieldPct ? [{ label: '보호막 강화', value: c.shieldPct, unit: '%' }] : []),
    ...((base.sheerDmg ?? 0) > 0 || c.lacerationPct
      ? [{
          label: '절상 피해',
          value: (base.sheerDmg ?? 0) + c.lacerationPct,
          unit: '%',
          note: c.lacerationPct ? `기본 ${base.sheerDmg ?? 0} + 보너스 ${c.lacerationPct}` : undefined,
        }]
      : []),
    ...(c.sharpDmgPct ? [{ label: '예리 피해 보너스', value: c.sharpDmgPct, unit: '%' }] : []),
    ...((base.impulsePower ?? 0) > 0 ? [{ label: '관입력', value: base.impulsePower, unit: '' }] : []),
    ...(c.sheerDmg ? [{ label: '관입 피해 증가', value: c.sheerDmg, unit: '%' }] : []),
  ];
}

interface SetExtras {
  critRate: number;
  critDmg: number;
}

/** 최종 스탯을 기준으로 판정해야 하는 4세트 조건부 수치. */
function dynamicSetExtras(
  build: PresetBuild,
  role: string,
  includeConditional: boolean,
  raw: BaseStats,
): SetExtras {
  if (!includeConditional || build.conditional === false) return { critRate: 0, critDmg: 0 };
  let critRate = 0;
  let critDmg = 0;
  switch (build.set4Id) {
    case '32700': // 이상 장악력 115 이상일 때 치명타 피해 +30%
      critDmg = raw.anomalyMastery >= 115 ? 30 : 0;
      break;
    case '33200': // 격파 캐릭터: 파티 치피 +15%, 자신의 치확 50% 이상이면 +15% 추가
      if (role === '격파') critDmg = 15 + (raw.critRate >= 50 ? 15 : 0);
      break;
    case '34200': // 초기 방어력 1000/1800 이상일 때 치확 +8/16%
      critRate = raw.def >= 1800 ? 16 : raw.def >= 1000 ? 8 : 0;
      break;
    default:
      break;
  }
  return { critRate, critDmg };
}

interface ResolvedStats {
  c: Collector;
  raw: BaseStats;
  initialCritRaw: number;
}

export function computeTotalStats(preset: Preset): TotalStats {
  const build = buildForPreset(preset);
  if (!build) {
    const base = { ...emptyBase(), ...preset.base };
    return {
      characterId: '',
      characterName: preset.name,
      engineName: '엔진 없음',
      set4Name: '없음',
      set2Name: '없음',
      base,
      townBase: base,
      raw: base,
      preDiskBase: base,
      initialCritRate: base.critRate,
      offense: {
        dmgPct: 0,
        normalDmgPct: 0,
        sheerDmgPct: 0,
        lacerationPct: 0,
        sharpDmgPct: 0,
        dazePct: 0,
        shieldPct: 0,
        elementDmg: 0,
        anomalyDmgPct: 0,
        energyPct: 0,
      },
      townOffense: {
        dmgPct: 0,
        normalDmgPct: 0,
        sheerDmgPct: 0,
        lacerationPct: 0,
        sharpDmgPct: 0,
        dazePct: 0,
        shieldPct: 0,
        elementDmg: 0,
        anomalyDmgPct: 0,
        energyPct: 0,
      },
      notes: ['구버전 프리셋입니다. 빌드 정보를 추가하면 엔진·세트·디스크를 자동 계산합니다.'],
      lines: statLines(base, emptyCollector()),
      legacy: true,
    };
  }

  const catalog =
    (build.characterId ? CHARACTER_CATALOG.find((c) => c.id === build.characterId) : undefined) ??
    findCharacterByName(preset.name);
  const characterId = build.characterId ?? catalog?.id ?? '';
  const element = preset.element ?? catalog?.element ?? '';
  const role = preset.role ?? catalog?.role ?? '';
  const base = characterBase(preset, characterId);
  const disks = normalizeDisks(build.disks);
  const engineBase = engineBaseStats(build.engineId);

  const baseEnergyRegen = base.energyRegen ?? 1.2;
  const baseCritRate = base.critRate ?? 0;
  const baseCritDmg = base.critDmg ?? 0;

  // 32700·33200·34200처럼 최종 스탯을 봐야 하는 4세트 조건은 값을 다시 넣어 수렴시킨다.
  const resolve = (disksForCalc: DiskState[], includeConditional: boolean): ResolvedStats => {
    let extras: SetExtras = { critRate: 0, critDmg: 0 };
    let resolved: ResolvedStats | null = null;
    for (let pass = 0; pass < 4; pass += 1) {
      // 효과 전 치명타 확률. 코어·추가 능력의 조건 판정에 쓴다.
      const partial = emptyCollector();
      addEngineSecondary(partial, build);
      addSet(partial, build.set4Id, 'two', element, role, includeConditional, characterId);
      if (build.conditional !== false) addSet(partial, build.set4Id, 'four', element, role, includeConditional, characterId);
      const partialTwoIds = build.set2Ids && build.set2Ids.length ? build.set2Ids : build.set2Id ? [build.set2Id] : [];
      for (const sid of partialTwoIds) {
        if (sid && sid !== build.set4Id) addSet(partial, sid, 'two', element, role, includeConditional, characterId);
      }
      addDiscs(partial, disksForCalc, element);
      if (includeConditional && build.elementDmgBonus) partial.elementDmg += build.elementDmgBonus;
      if (includeConditional) for (const buff of build.buffs ?? []) add(partial, { [buff.stat]: buff.value });
      partial.critRate += extras.critRate;
      partial.critDmg += extras.critDmg;
      // 노르마·세실리아의 치명타 확률 기준에는 엔진의 항상 적용 치명타 확률도 포함한다.
      let engineAlwaysCrit = 0;
      if (characterId === 'norma' || characterId === 'secillia') {
        engineAlwaysCrit =
          engineEffects(
            build.engineId,
            build.engineRank ?? 1,
            characterId,
            false,
            element,
            baseCritRate + partial.critRate,
          ).stats.critRate ?? 0;
      }
      const initialCritRaw = baseCritRate + partial.critRate + engineAlwaysCrit;
      const c = collectorFor(
        build,
        disksForCalc,
        characterId,
        initialCritRaw,
        element,
        role,
        includeConditional,
        baseEnergyRegen,
        baseCritRate,
        baseCritDmg,
        extras.critRate,
        extras.critDmg,
      );
      const raw = finishRaw(base, c, engineBase.atk, engineBase.def, role);
      resolved = { c, raw, initialCritRaw };
      const next = dynamicSetExtras(build, role, includeConditional, raw);
      if (next.critRate === extras.critRate && next.critDmg === extras.critDmg) break;
      extras = next;
    }
    return resolved!;
  };

  const resolved = resolve(disks, true);
  const c = resolved.c;
  const raw = resolved.raw;
  const initialCritRaw = resolved.initialCritRaw;
  const initialCritRate = one(initialCritRaw);

  // 귤복복 잠재력 1단계: 초기 공격력 2800 초과 100당 충격력 +3.4(최대 +20).
  let fufuImpactBonus = 0;
  if (characterId === 'jufufu' && (build.potential ?? 0) >= 1 && raw.atk > 2800) {
    fufuImpactBonus = Math.min(20, Math.floor((raw.atk - 2800) / 100) * 3.4);
    if (fufuImpactBonus > 0) raw.impact += fufuImpactBonus;
  }

  const townResolved = resolve(disks, false);
  // 디스크를 뺀 기준값. 코어 조건은 최종 치명타 기준으로 유지한다.
  const preResolved = resolve([], true);

  // 자오 핵심 패시브: 초기 최대 HP 1,000당 치명타 확률 증가(1~6단계 0.9~1.4%, 6돌 125%).
  // '초기 최대 HP'는 전투 중 조건부 HP 버프를 제외한 마을 HP다.
  let zhaoCoreCrit = 0;
  if (characterId === 'zhao') {
    const core = Math.max(0, Math.min(6, Math.round(build.coreLevel ?? 6)));
    if (core > 0) {
      const perThousand = [0.9, 1.0, 1.1, 1.2, 1.3, 1.4][core - 1];
      const m6 = (build.mindscape ?? 0) >= 6 ? 1.25 : 1;
      zhaoCoreCrit = (Math.max(0, townResolved.raw.hp) / 1000) * perThousand * m6;
      if (zhaoCoreCrit > 0) {
        raw.critRate += zhaoCoreCrit;
        c.critRate += zhaoCoreCrit;
        townResolved.raw.critRate += zhaoCoreCrit;
        townResolved.c.critRate += zhaoCoreCrit;
      }
    }
  }

  // 자오 추가 능력: 초기 최대 HP 15,000 초과 400당 피해 증가 +1%(기본 10%, 최대 40%).
  // 전투 중 HP 버프를 제외한 마을 HP를 기준으로 실제 피해 증가에만 더한다.
  let zhaoDmgPct = 0;
  if (characterId === 'zhao' && build.additionalAbility !== false) {
    const initialHp = Math.floor(townResolved.raw.hp);
    const extra = Math.min(30, Math.max(0, Math.floor((initialHp - 15000) / 400)));
    zhaoDmgPct = 10 + extra;
    c.dmgPct += zhaoDmgPct;
  }

  // 휴기 핵심 패시브: 초기 HP 12,000 초과 500당 치명타 확률 증가(1~6단계 2.3~4%, 상한 34.5~60%).
  // '초기 HP'는 전투 중 조건부 HP 버프를 제외한 마을 HP다.
  let hugieCoreCrit = 0;
  if (characterId === 'hugie') {
    const core = Math.max(0, Math.min(6, Math.round(build.coreLevel ?? 6)));
    if (core > 0) {
      const perStep = [2.3, 2.7, 3, 3.3, 3.7, 4][core - 1];
      const cap = [34.5, 40.5, 45, 49.5, 55.5, 60][core - 1];
      const steps = Math.floor(Math.max(0, townResolved.raw.hp - 12000) / 500);
      hugieCoreCrit = Math.min(cap, Math.round(steps * perStep * 10) / 10);
      if (hugieCoreCrit > 0) {
        raw.critRate += hugieCoreCrit;
        c.critRate += hugieCoreCrit;
        townResolved.raw.critRate += hugieCoreCrit;
        townResolved.c.critRate += hugieCoreCrit;
      }
    }
  }

  // 벤 핵심 패시브: 초기 방어력의 46~80%를 공격력에 더한다(최종 방어력 기준 근사).
  let benCoreAtk = 0;
  if (characterId === 'ben' && (build.coreLevel ?? 6) > 0) {
    const idx = Math.max(1, Math.min(6, Math.round(build.coreLevel ?? 6))) - 1;
    const ratio = [0.46, 0.52, 0.6, 0.66, 0.72, 0.8][idx];
    benCoreAtk = Math.floor(raw.def * ratio);
    raw.atk += benCoreAtk;
    townResolved.raw.atk += Math.floor(townResolved.raw.def * ratio);
    preResolved.raw.atk += Math.floor(preResolved.raw.def * ratio);
  }

  const baseStats = roundStats(raw);
  const townBase = roundStats(townResolved.raw);
  const preDiskBase = roundStats(preResolved.raw);

  const charFx = characterEffects({
    characterId,
    mindscape: build.mindscape ?? 0,
    coreLevel: build.coreLevel ?? 6,
    potential: build.potential ?? 0,
    energyRegen: raw.energyRegen,
    additionalAbility: build.additionalAbility !== false,
    critRate: initialCritRaw,
    element,
    critDmg: raw.critDmg,
  });
  const engFx = engineEffects(
    build.engineId,
    build.engineRank ?? 1,
    characterId,
    true,
    element,
    raw.critRate,
  );

  const set4 = findSetEffect(build.set4Id);
  const set2 = findSetEffect(build.set2Id);
  const notes = [
    ...charFx.notes,
    ...(zhaoCoreCrit > 0
      ? [
          `자오 핵심 패시브: 초기 최대 HP ${Math.floor(townResolved.raw.hp).toLocaleString('ko-KR')} 기준 치명타 확률 +${zhaoCoreCrit.toFixed(1)}%`,
        ]
      : []),
    ...(zhaoDmgPct > 0
      ? [
          `자오 추가 능력: 초기 최대 HP ${Math.floor(townResolved.raw.hp).toLocaleString('ko-KR')} 기준 피해 증가 +${zhaoDmgPct}% (최대 40%)`,
        ]
      : []),
    ...(hugieCoreCrit > 0
      ? [
          `휴기 핵심 패시브: 초기 HP ${Math.floor(townResolved.raw.hp).toLocaleString('ko-KR')} 기준 치명타 확률 +${hugieCoreCrit.toFixed(1)}%`,
        ]
      : []),
    ...(benCoreAtk > 0 ? [`벤 핵심 패시브: 방어력 비례 공격력 +${benCoreAtk} (근사)`] : []),
    ...(fufuImpactBonus > 0
      ? [`귤복복 잠재력 1단계: 공격력 2800 초과분으로 충격력 +${fufuImpactBonus.toFixed(1)}`]
      : []),
    ...engFx.notes,
    '조건부 세트·엔진 효과는 최대 중첩 발동으로 계산합니다.',
    'HP·공격력·방어력·충격력은 최종 표시에서 버림합니다.',
  ];
  if (set4?.fourPieceConditional) notes.push(`4세트 조건: ${set4.fourPieceCondition ?? '발동 가정'}`);
  if (set4 && build.conditional === false) notes.push('4세트 조건부 효과는 꺼져 있습니다.');

  return {
    characterId,
    characterName: catalog?.name ?? preset.name,
    engineName: engineName(build.engineId),
    set4Name: set4?.name ?? '없음',
    set2Name: set2?.name ?? '없음',
    base: baseStats,
    townBase,
    raw,
    preDiskBase,
    initialCritRate,
    offense: {
      dmgPct: c.dmgPct,
      normalDmgPct: c.normalDmgPct,
      dazePct: c.dazePct,
      shieldPct: c.shieldPct,
      elementDmg: c.elementDmg,
      sheerDmgPct: c.sheerDmg,
      lacerationPct: c.lacerationPct,
      sharpDmgPct: c.sharpDmgPct,
      anomalyDmgPct: c.anomalyDmgPct,
      energyPct: c.energyPct,
    },
    townOffense: {
      dmgPct: townResolved.c.dmgPct,
      normalDmgPct: townResolved.c.normalDmgPct,
      dazePct: townResolved.c.dazePct,
      shieldPct: townResolved.c.shieldPct,
      elementDmg: townResolved.c.elementDmg,
      sheerDmgPct: townResolved.c.sheerDmg,
      lacerationPct: townResolved.c.lacerationPct,
      sharpDmgPct: townResolved.c.sharpDmgPct,
      anomalyDmgPct: townResolved.c.anomalyDmgPct,
      energyPct: townResolved.c.energyPct,
    },
    notes,
    lines: statLines(baseStats, c),
    legacy: false,
  };
}

export interface CompareRow {
  label: string;
  a: number;
  b: number;
  diff: number;
  unit: string;
  /** 차이 열에만 쓰는 단위. 퍼센트 포인트(%p)처럼 값과 다를 때 지정한다. */
  diffUnit?: string;
}

export function compareTotalStats(a: TotalStats, b: TotalStats): CompareRow[] {
  const rows: CompareRow[] = [
    { label: 'HP', a: a.base.hp, b: b.base.hp, diff: b.base.hp - a.base.hp, unit: '' },
    { label: '공격력', a: a.base.atk, b: b.base.atk, diff: b.base.atk - a.base.atk, unit: '' },
    { label: '방어력', a: a.base.def, b: b.base.def, diff: b.base.def - a.base.def, unit: '' },
    { label: '충격력', a: a.base.impact, b: b.base.impact, diff: b.base.impact - a.base.impact, unit: '' },
    { label: '치명타 확률', a: a.base.critRate, b: b.base.critRate, diff: one(b.base.critRate - a.base.critRate), unit: '%', diffUnit: '%p' },
    { label: '치명타 피해', a: a.base.critDmg, b: b.base.critDmg, diff: one(b.base.critDmg - a.base.critDmg), unit: '%', diffUnit: '%p' },
    { label: '관통률', a: a.base.penRate, b: b.base.penRate, diff: one(b.base.penRate - a.base.penRate), unit: '%', diffUnit: '%p' },
    { label: '관통 수치', a: a.base.penFlat, b: b.base.penFlat, diff: b.base.penFlat - a.base.penFlat, unit: '' },
    { label: '속성 피해 보너스', a: a.offense.elementDmg, b: b.offense.elementDmg, diff: one(b.offense.elementDmg - a.offense.elementDmg), unit: '%', diffUnit: '%p' },
    { label: '피해 증가', a: a.offense.dmgPct, b: b.offense.dmgPct, diff: one(b.offense.dmgPct - a.offense.dmgPct), unit: '%', diffUnit: '%p' },
    { label: '일반 공격 피해', a: a.offense.normalDmgPct, b: b.offense.normalDmgPct, diff: one(b.offense.normalDmgPct - a.offense.normalDmgPct), unit: '%', diffUnit: '%p' },
    { label: '속성 이상 피해', a: a.offense.anomalyDmgPct, b: b.offense.anomalyDmgPct, diff: one(b.offense.anomalyDmgPct - a.offense.anomalyDmgPct), unit: '%', diffUnit: '%p' },
    { label: '이상 장악력', a: a.base.anomalyMastery, b: b.base.anomalyMastery, diff: b.base.anomalyMastery - a.base.anomalyMastery, unit: '' },
    { label: '이상 마스터리', a: a.base.anomalyProficiency, b: b.base.anomalyProficiency, diff: b.base.anomalyProficiency - a.base.anomalyProficiency, unit: '' },
    { label: '에너지 자동 회복', a: a.base.energyRegen, b: b.base.energyRegen, diff: two(b.base.energyRegen - a.base.energyRegen), unit: '' },
    { label: '절상 피해', a: (a.base.sheerDmg ?? 0) + a.offense.lacerationPct, b: (b.base.sheerDmg ?? 0) + b.offense.lacerationPct, diff: one(b.offense.lacerationPct - a.offense.lacerationPct), unit: '%', diffUnit: '%p' },
    { label: '예리 피해 보너스', a: a.offense.sharpDmgPct, b: b.offense.sharpDmgPct, diff: one(b.offense.sharpDmgPct - a.offense.sharpDmgPct), unit: '%', diffUnit: '%p' },
    { label: '관입력', a: a.base.impulsePower, b: b.base.impulsePower, diff: b.base.impulsePower - a.base.impulsePower, unit: '' },
    { label: '관입 피해 증가', a: a.offense.sheerDmgPct, b: b.offense.sheerDmgPct, diff: one(b.offense.sheerDmgPct - a.offense.sheerDmgPct), unit: '%', diffUnit: '%p' },
  ];
  return rows;
}
