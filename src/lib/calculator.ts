// 스프레드시트 강공/명파/단조/이상 계산기를 앱 빌드에서 자동 채움하고 실행한다.
// 모든 입력은 시트와 같은 단위(%)를 쓴다. 스킬 계수만 Nanoka main/growth에서 계산한 % 숫자다.

import { buildWithSets, characterById, statsForBuild } from './account';
import {
  calcAnomaly,
  ANOMALY_SAMPLE_A,
  ANOMALY_SAMPLE_B,
  ASSAULT_SAMPLE,
  DANJO_SAMPLE,
  MYEONGPA_SAMPLE,
  calcAnomalyHelper,
  calcAssault,
  calcDanjo,
  calcMyeongpa,
  type AnomalyHelperInput,
  type AnomalyHelperMode,
  type AnomalyInput,
  type AssaultInput,
  type DanjoInput,
  type DamageResult,
  type MyeongpaInput,
} from './damage';
import {
  ADDITIONAL_CHARACTERS,
  NANGAE_TABLE,
  additionalOptions,
  calcAdditionalMultiplier,
  glimmerCoefficientPct,
  remielEngineAnomalyPct,
  type AdditionalCharacter,
  type AnomalyAttribute,
  type AnomalyAttributeWithFrost,
  type GlimmerSkillKey,
  type NanGaeCharacterName,
} from './data/anomalyTables';
import { ASSAULT_STAGES, assaultStageById, type AssaultStage } from './data/assaultStages';
import { CHARACTER_BASE_STATS } from './data/characterBaseStats';
import { characterEffects, engineEffects } from './data/characterEffects';
import { CHARACTER_SKILLS, SKILL_CATEGORY_LABELS, type CharacterSkillEntry, type SkillCategory } from './data/characterSkills';
import { ENGINE_BASE_STATS } from './data/engineBaseStats';
import { potentialSelfMods } from './data/potential';
import type { PartyBuffMods } from './data/partyBuffs';
import { MAIN_STAT_MAX, mainStatAtLevel } from './damageImport';
import { SUBSTATS } from './defs';
import type { PresetBuild } from './types';

export type CalculatorMode = 'assault' | 'myeongpa' | 'danjo' | 'anomaly';

export const CALCULATOR_MODE_LABELS: Record<CalculatorMode, string> = {
  assault: '강공',
  myeongpa: '명파',
  danjo: '단조',
  anomaly: '이상',
};

export type AnomalyKind = '속성이상' | '혼돈' | '서리' | '난류' | '난개' | '광휘';
export const ANOMALY_KIND_LABELS: Record<AnomalyKind, string> = {
  속성이상: '속성 이상(1틱)',
  혼돈: '혼돈',
  서리: '서리',
  난류: '난류',
  난개: '난개',
  광휘: '광휘(레미엘)',
};

/** 스킬 레벨 기본 최대 12. 돌파 3에서 +2, 돌파 5에서 +2. */
export function maxSkillLevel(mindscape = 0): number {
  return 12 + (mindscape >= 3 ? 2 : 0) + (mindscape >= 5 ? 2 : 0);
}

/** Nanoka 스킬 계수(%) = main/100 + growth/100 × (레벨 - 1). */
export function skillCoefficientPct(entry: CharacterSkillEntry, level: number): number {
  const lv = Math.max(1, Math.min(16, Math.round(level || 1)));
  return entry.main / 100 + (entry.growth / 100) * (lv - 1);
}

/** 그로기 배율(%). 참고 표시용. */
export function skillStunPct(entry: CharacterSkillEntry, level: number): number {
  const lv = Math.max(1, Math.min(16, Math.round(level || 1)));
  return entry.stunRatio / 100 + (entry.stunGrowth / 100) * (lv - 1);
}

export function skillsForCharacter(characterId?: string | null): CharacterSkillEntry[] {
  return (characterId && CHARACTER_SKILLS[characterId]) || [];
}

const CATEGORY_PRIORITY: SkillCategory[] = ['chain', 'special', 'basic', 'dodge', 'assist'];

/** 스킬 목록에서 가장 계수가 큰 항목을 고른다. 같으면 연계·특수·일반·회피·지원 순. */
export function defaultSkillFor(characterId: string | null | undefined, level = 12): CharacterSkillEntry | null {
  const entries = skillsForCharacter(characterId);
  if (entries.length === 0) return null;
  let best: CharacterSkillEntry | null = null;
  let bestValue = -Infinity;
  for (const entry of entries) {
    const value = skillCoefficientPct(entry, level);
    if (value > bestValue + 1e-9) {
      best = entry;
      bestValue = value;
      continue;
    }
    if (Math.abs(value - bestValue) <= 1e-9 && best) {
      const a = CATEGORY_PRIORITY.indexOf(entry.category);
      const b = CATEGORY_PRIORITY.indexOf(best.category);
      if (a >= 0 && (b < 0 || a < b)) best = entry;
    }
  }
  return best;
}

export function findSkill(characterId: string | null | undefined, skillId?: string | null): CharacterSkillEntry | null {
  const entries = skillsForCharacter(characterId);
  if (entries.length === 0) return null;
  return entries.find((e) => e.id === skillId) ?? defaultSkillFor(characterId, 12);
}

export function skillLabel(entry: CharacterSkillEntry | null): string {
  if (!entry) return '스킬 없음';
  const cat = SKILL_CATEGORY_LABELS[entry.category] ?? entry.category;
  return `${cat} · ${entry.skillName} · ${entry.name}`;
}

// ============================================================
// 이상계수 도우미 옵션
// ============================================================

export interface AnomalyHelperOptions {
  mode: AnomalyHelperMode;
  attribute: AnomalyAttributeWithFrost;
  seconds: number;
  bonusSeconds: number;
  extraPct: number;
  fourSet: boolean;
  nanGaeCharacter: NanGaeCharacterName | '직접 입력';
  nanGaeItem: string;
  nanGaeStat: number;
  nanGaeCoefPct: number;
  glimmerSkill: GlimmerSkillKey;
  glimmerLevel: number;
  glimmerMastery: number;
  additionalCharacter: AdditionalCharacter | null;
  additionalKey: string | null;
  /** 아리아 1돌 기대값용 초기 이상 장악력(마을 스펙). */
  additionalMastery?: number;
  /** 제인 강타 치명타 기대값용 이상 마스터리. */
  additionalProficiency?: number;
  /** 레미엘 전용 엔진 재련(0=대체 엔진, 1~5). */
  remielEngineRank: number;
  /** 레미엘 전용 계산기의 추가 이상피증 보정(%)과 강습 이상피증(%). */
  anomalyBonusPct: number;
  assaultAnomalyPct: number;
  /** 3이상 편성 시 변이 +10%p. */
  threeAnomaly: boolean;
}

export const CHARACTER_ANOMALY_ATTRIBUTE: Record<string, AnomalyAttribute> = {
  물리: '강타',
  서슬: '강타',
  불: '연소',
  요원: '연소',
  얼음: '쇄빙',
  서리: '쇄빙',
  전기: '감전',
  에테르: '침식',
  현묵: '침식',
  바람: '풍화',
  루멘: '쇄빙',
};

export function elementToAnomalyAttribute(element?: string | null): AnomalyAttribute {
  return (element && CHARACTER_ANOMALY_ATTRIBUTE[element]) || '쇄빙';
}

const NANGAE_NAME_BY_CHARACTER: Record<string, NanGaeCharacterName> = {
  belina: '벨리나',
  promia: '프로미아',
  'nangong-wu': '남궁우',
  aria: '아리아',
  grace: '그레이스',
  burnice: '버니스',
  vivian: '비비안',
};

const ADDITIONAL_BY_CHARACTER: Record<string, AdditionalCharacter> = {
  aria: '아리아',
  'nangong-wu': '남궁우',
  jane: '제인',
  belina: '벨리나',
  alice: '앨리스',
};

export function autoAdditionalKey(build: PresetBuild, groggy = true): string | null {
  const characterId = build.characterId ?? '';
  const character = ADDITIONAL_BY_CHARACTER[characterId];
  if (!character) return null;
  const mindscape = build.mindscape ?? 0;
  if (character === '아리아') return `${mindscape >= 1 ? 'c1' : 'c0'}-${groggy ? 'groggy' : 'nogroggy'}`;
  if (character === '남궁우') return `${mindscape >= 2 ? 'm2-' : ''}s4`;
  if (character === '제인') {
    const as = (build.potential ?? 0) >= 5;
    return `${mindscape >= 2 ? 'c2' : 'c0'}${as ? '-as' : ''}`;
  }
  if (character === '벨리나') return mindscape >= 6 ? '10s' : '1s';
  return '10s';
}

/** 빌드에서 이상계수 도우미 기본값을 만든다. */
export function defaultAnomalyHelperOptions(build: PresetBuild): AnomalyHelperOptions {
  const effective = buildWithSets(build);
  const stats = statsForBuild(effective);
  const catalog = characterById(effective.characterId);
  const characterId = effective.characterId ?? '';
  const nanGaeCharacter = NANGAE_NAME_BY_CHARACTER[characterId] ?? '직접 입력';
  const attribute = elementToAnomalyAttribute(catalog?.element);
  const mindscape = effective.mindscape ?? 0;
  const remielEngineRank = effective.engineId === '14158' ? Math.max(1, Math.min(5, effective.engineRank ?? 1)) : 0;
  const additionalCharacter = ADDITIONAL_BY_CHARACTER[characterId] ?? null;
  const additional = additionalCharacter ? autoAdditionalKey(effective, true) : null;
  const additionalMastery = additionalCharacter === '아리아' ? stats.townBase.anomalyMastery : 0;
  const additionalProficiency = additionalCharacter === '제인' ? stats.raw.anomalyProficiency : 0;
  const stat =
    nanGaeCharacter === '아리아'
      ? stats.townBase.anomalyMastery
      : nanGaeCharacter === '비비안'
        ? stats.raw.anomalyProficiency
        : 0;
  return {
    mode: characterId === 'remiel' ? '광휘' : '속성이상',
    attribute,
    seconds: 10,
    bonusSeconds: 0,
    extraPct: 0,
    fourSet: mindscape >= 4,
    nanGaeCharacter,
    nanGaeItem: attribute,
    nanGaeStat: stat,
    nanGaeCoefPct: 635,
    glimmerSkill: 'ultimate',
    glimmerLevel: Math.max(11, Math.min(16, maxSkillLevel(mindscape))),
    glimmerMastery: stats.raw.anomalyProficiency,
    additionalCharacter,
    additionalKey: additional,
    additionalMastery,
    additionalProficiency,
    remielEngineRank,
    anomalyBonusPct: 0,
    assaultAnomalyPct: 0,
    threeAnomaly: false,
  };
}

export interface ResolvedAnomalyHelper {
  coefficientPct: number;
  coefficientNote: string;
  additionalMultiplier: number;
  additionalLabel: string;
  additionalNote: string;
  helperResult: ReturnType<typeof calcAnomalyHelper>;
}

export function resolveAnomalyHelper(options: AnomalyHelperOptions): ResolvedAnomalyHelper {
  const helperInput: AnomalyHelperInput = {
    mode: options.mode,
    attribute: options.attribute,
    seconds: options.seconds,
    bonusSeconds: options.bonusSeconds,
    extraPct: options.extraPct,
    fourSet: options.fourSet,
    nanGaeCoefPct: options.nanGaeCoefPct,
    nanGaeCharacter: options.nanGaeCharacter,
    nanGaeAttribute: options.attribute === '서리' ? '침식' : options.attribute,
    nanGaeItem: options.nanGaeItem,
    nanGaeStat: options.nanGaeStat,
    glimmerSkill: options.glimmerSkill,
    glimmerLevel: options.glimmerLevel,
    glimmerMastery: options.glimmerMastery,
  };
  const helperResult = calcAnomalyHelper(helperInput);
  let additionalMultiplier = 1;
  let additionalLabel = '없음';
  let additionalNote = '';
  if (options.additionalCharacter && options.additionalKey) {
    const option = calcAdditionalMultiplier(options.additionalCharacter, options.additionalKey);
    additionalMultiplier = option.multiplier;
    additionalLabel = `${options.additionalCharacter} · ${option.label}`;
    additionalNote = option.note ?? '';
    // 아리아 1돌: 초기 이상 장악력 100 초과 1pt당 치명타 확률 +0.5%(기본 25%),
    // 250 이상에서 100%가 되어 표의 1.25가 된다. 미만이면 기대값으로 계산한다.
    if (options.additionalCharacter === '아리아' && options.additionalKey.startsWith('c1') && options.additionalMastery != null) {
      const am = Math.max(0, Math.floor(options.additionalMastery));
      const critRate = Math.max(0, Math.min(1, 0.25 + Math.max(0, am - 100) * 0.005));
      const critFactor = 1 + critRate * 0.25;
      const groggyFactor = options.additionalKey.endsWith('-groggy') ? 1.5 : 1;
      additionalMultiplier = groggyFactor * critFactor;
      additionalNote = `초기 이상 장악력 ${am} → 치명타 확률 ${(critRate * 100).toFixed(1)}% · 치명타 피해 25% 기대값${groggyFactor > 1 ? ' × 그로기 1.5' : ''} (250 이상에서 100%${groggyFactor > 1 ? ' → 1.875' : ' → 1.25'})`;
    }
    // 제인: 치명타 확률 40% + 이상 마스터리 1pt당 0.16%(375 이상 100%).
    // 기본 치명타 피해 50%, (as)=잠재력 각성 P6 +30%(제인 본인 강타), 2돌 +50%.
    if (options.additionalCharacter === '제인' && options.additionalProficiency != null) {
      const ap = Math.max(0, options.additionalProficiency);
      const critRate = Math.max(0, Math.min(1, 0.4 + 0.0016 * ap));
      const as = options.additionalKey.endsWith('-as');
      const c2 = options.additionalKey.startsWith('c2');
      const critDmg = 0.5 + (as ? 0.3 : 0) + (c2 ? 0.5 : 0);
      additionalMultiplier = 1 + critRate * critDmg;
      additionalNote = `이상 마스터리 ${Math.round(ap)} → 치명타 확률 ${(critRate * 100).toFixed(1)}% · 치명타 피해 ${Math.round(critDmg * 100)}%${as ? ' (잠재력 각성 P6 +30%는 제인 본인 강타 한정)' : ''}${c2 ? ' (2돌 +50%)' : ''} (375 이상에서 100%)`;
    }
  }
  return {
    coefficientPct: helperResult.coefficientPct,
    coefficientNote: helperResult.note,
    additionalMultiplier,
    additionalLabel,
    additionalNote,
    helperResult,
  };
}

// ============================================================
// 빌드 분해
// ============================================================

interface DiskTotals {
  atkPct: number;
  atkFlat: number;
  hpPct: number;
  hpFlat: number;
  defPct: number;
  defFlat: number;
  critRate: number;
  critDmg: number;
  penRate: number;
  penFlat: number;
}

function diskTotals(disks: NonNullable<PresetBuild['disks']>): DiskTotals {
  const total: DiskTotals = {
    atkPct: 0,
    atkFlat: 0,
    hpPct: 0,
    hpFlat: 0,
    defPct: 0,
    defFlat: 0,
    critRate: 0,
    critDmg: 0,
    penRate: 0,
    penFlat: 0,
  };
  for (const disk of disks) {
    const mainValue = mainStatAtLevel(MAIN_STAT_MAX[disk.mainStat] ?? 0, disk.level);
    switch (disk.mainStat) {
      case 'atkPct': total.atkPct += mainValue; break;
      case 'atkFlat': total.atkFlat += mainValue; break;
      case 'hpPct': total.hpPct += mainValue; break;
      case 'hpFlat': total.hpFlat += mainValue; break;
      case 'defPct': total.defPct += mainValue; break;
      case 'defFlat': total.defFlat += mainValue; break;
      case 'critRate': total.critRate += mainValue; break;
      case 'critDmg': total.critDmg += mainValue; break;
      case 'penRate': total.penRate += mainValue; break;
      default: break;
    }
    for (const sub of disk.substats) {
      const meta = SUBSTATS.find((s) => s.id === sub.id);
      if (!meta) continue;
      const value = meta.roll * (Math.max(0, sub.rolls) + 1);
      switch (sub.id) {
        case 'atkPct': total.atkPct += value; break;
        case 'atkFlat': total.atkFlat += value; break;
        case 'hpPct': total.hpPct += value; break;
        case 'hpFlat': total.hpFlat += value; break;
        case 'defPct': total.defPct += value; break;
        case 'defFlat': total.defFlat += value; break;
        case 'critRate': total.critRate += value; break;
        case 'critDmg': total.critDmg += value; break;
        case 'penFlat': total.penFlat += value; break;
        default: break;
      }
    }
  }
  return total;
}

function mergeMods(a?: PartyBuffMods, b?: PartyBuffMods): PartyBuffMods | undefined {
  if (!a) return b;
  if (!b) return a;
  const out: PartyBuffMods = { ...a };
  for (const [key, value] of Object.entries(b)) {
    if (!Number.isFinite(value)) continue;
    const k = key as keyof PartyBuffMods;
    out[k] = (out[k] ?? 0) + (value as number);
  }
  return out;
}

function engineSecondary(engineId: string | null | undefined) {
  const engine = ENGINE_BASE_STATS.find((e) => e.id === engineId);
  if (!engine) return { engine: null, atk: 0, def: 0, atkPct: 0, hpPct: 0, defPct: 0 };
  const value = engine.secondary.value * (1 + engine.randRate / 10000);
  const isPct = engine.secondary.format.includes('%');
  const atk = engine.baseStat === 'def' ? 0 : Math.max(0, engine.baseAtk);
  const def = engine.baseStat === 'def' ? Math.max(0, engine.baseAtk) : 0;
  const pctValue = isPct ? value : 0;
  return {
    engine,
    atk,
    def,
    atkPct: engine.secondary.name === 'ATK' ? pctValue : 0,
    hpPct: engine.secondary.name === 'HP' ? pctValue : 0,
    defPct: engine.secondary.name === 'DEF' ? pctValue : 0,
  };
}

interface BuildContext {
  effective: PresetBuild;
  stats: ReturnType<typeof statsForBuild>;
  raw: ReturnType<typeof statsForBuild>['raw'];
  town: ReturnType<typeof statsForBuild>['townBase'];
  offense: ReturnType<typeof statsForBuild>['offense'];
  base: Partial<ReturnType<typeof statsForBuild>['base']>;
  character: ReturnType<typeof characterById>;
  disks: DiskTotals;
  totalAtk: number;
  totalDef: number;
  selfMods: PartyBuffMods;
  stage: AssaultStage | undefined;
  enemyDef: number;
  baseResPct: number;
  resDownPct: number;
  resIgnorePct: number;
  defDecreasePct: number;
  receivedIncreasePct: number;
  baseResNote: string;
}

function buildContext(build: PresetBuild, options: AutoFillOptions): BuildContext {
  const effective = buildWithSets(build);
  const stats = statsForBuild(effective);
  const catalog = characterById(effective.characterId);
  const characterId = effective.characterId ?? '';
  const element = catalog?.element ?? '';
  const base = (CHARACTER_BASE_STATS[characterId] ?? {}) as BuildContext['base'];
  const disks = diskTotals(effective.disks ?? []);
  const sec = engineSecondary(effective.engineId);
  const totalAtk = (base.atk ?? 0) + sec.atk;
  const totalDef = (base.def ?? 0) + sec.def;
  const critDmgForEffects = stats.raw.critDmg;
  const includeConditional = effective.conditional !== false;
  const charFx = characterEffects({
    characterId,
    mindscape: effective.mindscape ?? 0,
    coreLevel: effective.coreLevel ?? 6,
    potential: effective.potential ?? 0,
    energyRegen: stats.raw.energyRegen,
    additionalAbility: effective.additionalAbility !== false,
    critRate: stats.raw.critRate,
    includeConditional,
    element,
    critDmg: critDmgForEffects,
  });
  const engFx = engineEffects(
    effective.engineId,
    effective.engineRank ?? 1,
    characterId,
    includeConditional,
    element,
    stats.raw.critRate,
  );
  const selfMods =
    mergeMods(
      mergeMods(mergeMods(options.partyMods, potentialSelfMods(characterId, effective.potential, effective.additionalAbility !== false)), charFx.mods),
      engFx.mods,
    ) ?? {};
  const stage = options.stageId ? assaultStageById(options.stageId) : undefined;
  const enemyDef = options.enemyDefOverride ?? stage?.defense ?? 952.8;
  let baseResPct = 0;
  let baseResNote = '적 속성 정보 없음(중립 0%)';
  if (stage && catalog) {
    const canon = catalog.element === '서슬' ? '물리' : catalog.element === '서리' ? '얼음' : catalog.element === '현묵' ? '에테르' : catalog.element === '요원' ? '불' : catalog.element;
    if ((stage.weakness as string[]).includes(canon)) {
      baseResPct = -20;
      baseResNote = `보스 약점(${canon}) → 저항 계수 +20%`;
    } else if ((stage.resistance as string[]).includes(canon)) {
      baseResPct = 20;
      baseResNote = `보스 저항(${canon}) → 저항 계수 -20%`;
    } else {
      baseResPct = 0;
      baseResNote = `보스 ${stage.name}: ${canon} 약점/저항 아님(중립 0%)`;
    }
  }
  if (options.baseResPctOverride != null) {
    baseResPct = options.baseResPctOverride;
    baseResNote = `저항 직접 지정(${baseResPct > 0 ? '저항' : baseResPct < 0 ? '약점' : '중립'} ${Math.abs(baseResPct)}%)`;
  }
  return {
    effective,
    stats,
    raw: stats.raw,
    town: stats.townBase,
    offense: stats.offense,
    base,
    character: catalog,
    disks,
    totalAtk,
    totalDef,
    selfMods,
    stage,
    enemyDef,
    baseResPct,
    resDownPct: selfMods.resShredPct ?? 0,
    resIgnorePct: selfMods.resIgnorePct ?? 0,
    defDecreasePct: (selfMods.defShredPct ?? 0) + (effective.defShred ?? 0),
    receivedIncreasePct: selfMods.receivedIncreasePct ?? 0,
    baseResNote,
  };
}

// ============================================================
// 자동 채움
// ============================================================

export interface AutoFillOptions {
  mode: CalculatorMode;
  skillId?: string | null;
  /** 없으면 돌파에 맞춘 최대 레벨. */
  skillLevel?: number | null;
  stageId?: string | null;
  enemyDefOverride?: number | null;
  baseResPctOverride?: number | null;
  anomalyType?: AnomalyKind;
  helper?: AnomalyHelperOptions;
  partyMods?: PartyBuffMods;
  groggy?: boolean;
  receivedIncreasePct?: number;
  receivedDecreasePct?: number;
  addGrompyPct?: number;
  /** 루멘 편성(변이) 여부. 없으면 레미엘만 true. */
  lumenEnabled?: boolean;
  lumenMastery?: number;
  threeAnomaly?: boolean;
  /** 이상 계수·추가배율 직접 덮어쓰기(상세 모드). */
  anomalyCoefPctOverride?: number | null;
  additionalMultiplierOverride?: number | null;
  anomalyDmgMultOverride?: number | null;
  /** 내부용: 선택한 스킬 분류 전달. */
  _skillCategory?: SkillCategory;
}

export interface CalculatorMeta {
  mode: CalculatorMode;
  characterId: string;
  characterName: string;
  element: string;
  role: string;
  skill: CharacterSkillEntry | null;
  skillLabel: string;
  skillLevel: number;
  maxSkillLevel: number;
  skillPct: number;
  skillStunPct: number;
  stage: AssaultStage | null;
  enemyDef: number;
  baseResPct: number;
  baseResNote: string;
  helper?: ResolvedAnomalyHelper;
  anomalyType?: AnomalyKind;
  notes: string[];
}

export interface AssaultDraft extends AssaultInput {
  mode: 'assault';
}
export interface MyeongpaDraft extends MyeongpaInput {
  mode: 'myeongpa';
}
export interface DanjoDraft extends DanjoInput {
  mode: 'danjo';
}
export interface AnomalyDraft extends AnomalyInput {
  mode: 'anomaly';
  anomalyType: AnomalyKind;
}
export type CalculatorDraft = AssaultDraft | MyeongpaDraft | DanjoDraft | AnomalyDraft;

export interface AutoFillResult {
  draft: CalculatorDraft;
  meta: CalculatorMeta;
}

function noteText(notes: string[], value: string): void {
  if (value && !notes.includes(value)) notes.push(value);
}

function baseCommon(ctx: BuildContext, options: AutoFillOptions) {
  const notes: string[] = [];
  const effective = ctx.effective;
  const baseAtk = ctx.totalAtk;
  const sec = engineSecondary(effective.engineId);
  const engineAtkPct = sec.atkPct;
  const diskAtkPct = ctx.disks.atkPct;
  const diskFlatAtkLines = (ctx.disks.atkFlat - 316) / 19;
  const preDiskAtk = ctx.stats.preDiskBase.atk;
  const atkPctBuff = baseAtk > 0 ? Math.max(0, ((preDiskAtk - baseAtk) / baseAtk) * 100) : 0;
  const townAtk = Math.floor(
    baseAtk * (1 + (engineAtkPct + diskAtkPct) / 100) + 19 * diskFlatAtkLines + 316,
  );
  const flatAtkBuff = ctx.raw.atk - townAtk * (1 + atkPctBuff / 100);
  noteText(
    notes,
    '디스크 밖 공격력%·공격력 고정값(세트·패시브·Buff)은 공% 버프·깡공 버프로 합산했습니다.',
  );
  return {
    baseAtk,
    engineAtkPct,
    diskAtkPct,
    diskFlatAtkLines,
    atkPctBuff,
    flatAtkBuff,
    notes,
  };
}

function selfDmgPct(ctx: BuildContext, category: SkillCategory | undefined, includeNormal: boolean): number {
  return (
    ctx.offense.dmgPct +
    ctx.offense.elementDmg +
    (includeNormal && category === 'basic' ? ctx.offense.normalDmgPct : 0) +
    (ctx.selfMods.dmgPct ?? 0)
  );
}

function resolvedSkill(
  characterId: string,
  options: AutoFillOptions,
  mindscape: number,
): { entry: CharacterSkillEntry | null; level: number; maxLevel: number; pct: number; stun: number } {
  const maxLevel = maxSkillLevel(mindscape);
  const level = Math.max(1, Math.min(16, Math.round(options.skillLevel ?? maxLevel)));
  const entry = findSkill(characterId, options.skillId);
  return {
    entry,
    level,
    maxLevel,
    pct: entry ? skillCoefficientPct(entry, level) : 100,
    stun: entry ? skillStunPct(entry, level) : 0,
  };
}

function fillAssault(ctx: BuildContext, options: AutoFillOptions, meta: CalculatorMeta): AssaultDraft {
  const skillPct = meta.skillPct;
  const common = baseCommon(ctx, { ...options, _skillCategory: meta.skill?.category });
  const sec = engineSecondary(ctx.effective.engineId);
  const notes = [...common.notes, '치명타 확률은 전투 최종 치확입니다(마을 치확 아님). 앱 계산은 치명타 확률 100%에서 상한 처리합니다.'];
  meta.notes.push(...notes);
  return {
    mode: 'assault',
    charAtk: ctx.base.atk ?? 0,
    engineAtk: sec.atk,
    engineAtkPct: common.engineAtkPct,
    diskAtkPct: common.diskAtkPct,
    diskFlatAtkLines: common.diskFlatAtkLines,
    atkPctBuff: common.atkPctBuff,
    flatAtkBuff: common.flatAtkBuff,
    skillPct,
    critRatePct: ctx.raw.critRate,
    selfCritDmgPct: ctx.raw.critDmg,
    support1CritDmgPct: 0,
    support2CritDmgPct: 0,
    critDmgReductionPct: 0,
    assaultCritDmgPct: 0,
    gimmickCritDmgPct: 0,
    enemyDef: ctx.enemyDef,
    defIncreasePct: 0,
    defDecreasePct: ctx.defDecreasePct,
    penRatePct: ctx.raw.penRate,
    penFlat: ctx.raw.penFlat,
    selfDmgPct: selfDmgPct(ctx, meta.skill?.category, true),
    support1DmgPct: 0,
    support2DmgPct: 0,
    assaultDmgPct: 0,
    otherDmgPct: 0,
    baseResPct: ctx.baseResPct,
    resDownPct: ctx.resDownPct,
    resIgnorePct: ctx.resIgnorePct,
    baseGrompyPct: 150,
    addGrompyPct: options.addGrompyPct ?? 0,
    receivedIncreasePct: options.receivedIncreasePct ?? ctx.receivedIncreasePct,
    receivedDecreasePct: options.receivedDecreasePct ?? 0,
  };
}

function fillMyeongpa(ctx: BuildContext, options: AutoFillOptions, meta: CalculatorMeta): MyeongpaDraft {
  const common = baseCommon(ctx, { ...options, _skillCategory: meta.skill?.category });
  const role = ctx.character?.role ?? '';
  if (role !== '명파') {
    meta.notes.push('현재 캐릭터는 명파 역할이 아닙니다. 관입력은 공격력 30% + HP 10%로 계산됩니다.');
  }
  const baseHp = ctx.base.hp ?? 0;
  const sec = engineSecondary(ctx.effective.engineId);
  const engineHpPct = sec.hpPct;
  const diskHpPct = ctx.disks.hpPct;
  const diskFlatHpLines = (ctx.disks.hpFlat - 2200) / 112;
  const preDiskHp = ctx.stats.preDiskBase.hp;
  const hpPctBuff = baseHp > 0 ? Math.max(0, ((preDiskHp - baseHp) / baseHp) * 100) : 0;
  meta.notes.push(...common.notes, '명파는 방어력을 무시합니다. 관입력 = floor(마을 공격력×0.3 + 마을 HP×0.1)에 컴뱃 증가분을 더합니다.');
  return {
    mode: 'myeongpa',
    charAtk: ctx.base.atk ?? 0,
    engineAtk: sec.atk,
    engineAtkPct: common.engineAtkPct,
    diskAtkPct: common.diskAtkPct,
    diskFlatAtkLines: common.diskFlatAtkLines,
    atkPctBuff: common.atkPctBuff,
    flatAtkBuff: common.flatAtkBuff,
    charHp: baseHp,
    engineHpPct,
    diskHpPct,
    diskFlatHpLines,
    hpPctBuff,
    penBuff: 0,
    skillPct: meta.skillPct,
    critRatePct: ctx.raw.critRate,
    selfCritDmgPct: ctx.raw.critDmg,
    support1CritDmgPct: 0,
    support2CritDmgPct: 0,
    critDmgReductionPct: 0,
    assaultCritDmgPct: 0,
    gimmickCritDmgPct: 0,
    selfDmgPct: selfDmgPct(ctx, meta.skill?.category, true),
    support1DmgPct: 0,
    support2DmgPct: 0,
    assaultDmgPct: 0,
    otherDmgPct: 0,
    penDmgIncreasePct: ctx.offense.sheerDmgPct,
    baseResPct: ctx.baseResPct,
    resDownPct: ctx.resDownPct,
    resIgnorePct: ctx.resIgnorePct,
    baseGrompyPct: 150,
    addGrompyPct: options.addGrompyPct ?? 0,
    receivedIncreasePct: options.receivedIncreasePct ?? ctx.receivedIncreasePct,
    receivedDecreasePct: options.receivedDecreasePct ?? 0,
  };
}

function fillDanjo(ctx: BuildContext, options: AutoFillOptions, meta: CalculatorMeta): DanjoDraft {
  const common = baseCommon(ctx, { ...options, _skillCategory: meta.skill?.category });
  const characterId = ctx.effective.characterId ?? '';
  if (ctx.character?.role !== '단조') {
    meta.notes.push('현재 캐릭터는 단조 역할이 아닙니다. 단조 계산식(절상)으로 계산합니다.');
  }
  const baseDef = ctx.totalDef;
  const sec = engineSecondary(ctx.effective.engineId);
  const engineDefPct = sec.defPct;
  const diskDefPct = ctx.disks.defPct;
  const diskFlatDefLines = (ctx.disks.defFlat - 184) / 15;
  const preDiskDef = ctx.stats.preDiskBase.def;
  const defPctBuff = baseDef > 0 ? Math.max(0, ((preDiskDef - baseDef) / baseDef) * 100) : 0;
  const townDef = Math.floor(184 + baseDef * (1 + (engineDefPct + diskDefPct) / 100) + 15 * diskFlatDefLines);
  const flatDefBuff = ctx.raw.def - townDef * (1 + defPctBuff / 100);
  const convertsCrit = characterId === 'sunbringer' || characterId === 'claret';
  meta.notes.push(
    ...common.notes,
    convertsCrit
      ? '선브링어·클라렛 핵심 패시브의 초기 치명타 피해 35% → 치명타 확률 환산은 총스탯(raw.critRate)에 이미 포함되어 있어 중복 적용하지 않았습니다.'
      : '단조 절상은 전투 치명타 확률 100% 초과분을 2차 절상으로 계산합니다. 이 캐릭터는 치명타 피해→치확 환산이 없습니다.',
  );
  return {
    mode: 'danjo',
    charDef: ctx.base.def ?? 0,
    engineDef: sec.def,
    engineDefPct,
    diskDefPct,
    diskFlatDefLines,
    defPctBuff,
    flatDefBuff,
    townCritPct: ctx.raw.critRate,
    selfCritBuffPct: 0,
    partyCritBuffPct: 0,
    assaultCritBuffPct: 0,
    townCritDmgPct: 0,
    critRateNote: convertsCrit
      ? '핵심 패시브의 초기 치명타 피해 35% 환산을 총스탯에 포함'
      : '치명타 피해 환산 없음(전투 치확 그대로)',
    baseBreakPct: (ctx.raw.sheerDmg ?? 0) + ctx.offense.lacerationPct,
    partyBreakPct: 0,
    otherBreakPct: 0,
    sharpPct: ctx.offense.sharpDmgPct,
    skillPct: meta.skillPct,
    enemyDef: ctx.enemyDef,
    defIncreasePct: 0,
    defDecreasePct: ctx.defDecreasePct,
    penRatePct: ctx.raw.penRate,
    penFlat: ctx.raw.penFlat,
    selfDmgPct: selfDmgPct(ctx, meta.skill?.category, true),
    support1DmgPct: 0,
    support2DmgPct: 0,
    assaultDmgPct: 0,
    otherDmgPct: 0,
    baseResPct: ctx.baseResPct,
    resDownPct: ctx.resDownPct,
    resIgnorePct: ctx.resIgnorePct,
    baseGrompyPct: 150,
    addGrompyPct: options.addGrompyPct ?? 0,
    receivedIncreasePct: options.receivedIncreasePct ?? ctx.receivedIncreasePct,
    receivedDecreasePct: options.receivedDecreasePct ?? 0,
  };
}

function fillAnomaly(ctx: BuildContext, options: AutoFillOptions, meta: CalculatorMeta): AnomalyDraft {
  const common = baseCommon(ctx, { ...options, _skillCategory: meta.skill?.category });
  const characterId = ctx.effective.characterId ?? '';
  const mindscape = ctx.effective.mindscape ?? 0;
  const helper = options.helper ?? defaultAnomalyHelperOptions(ctx.effective);
  const resolvedHelper = resolveAnomalyHelper(helper);
  const anomalyType = options.anomalyType ?? (characterId === 'remiel' ? '광휘' : helper.mode === '광휘' ? '속성이상' : helper.mode);
  meta.helper = resolvedHelper;
  meta.anomalyType = anomalyType;
  const anomalyCoefPct = options.anomalyCoefPctOverride ?? resolvedHelper.coefficientPct;
  const additionalMultiplier = options.additionalMultiplierOverride ?? resolvedHelper.additionalMultiplier;

  const groggy = options.groggy ?? true;
  const addGrompyPct = options.addGrompyPct ?? (groggy ? (ctx.selfMods.stunDmgPct ?? 0) : 0);
  const offenseAnomalyPct = ctx.offense.anomalyDmgPct + (ctx.selfMods.anomalyDmgMultPct ?? 0);
  let anomalyDmgMult: number;
  if (characterId === 'remiel') {
    const engineRank = ctx.effective.engineId === '14158' ? Math.max(1, Math.min(5, ctx.effective.engineRank ?? 1)) : 0;
    anomalyDmgMult =
      1 +
      (offenseAnomalyPct + remielEngineAnomalyPct(engineRank) + helper.assaultAnomalyPct + helper.anomalyBonusPct) / 100;
    meta.notes.push(
      '레미엘: 이상피증 = 1 + (세트·패시브 이상피해 + 전용엔진 재련값 + 강습 이상피증 + 추가 보정)%로 계산했습니다.',
    );
  } else {
    anomalyDmgMult = 1 + offenseAnomalyPct / 100;
  }
  if (options.anomalyDmgMultOverride != null) anomalyDmgMult = options.anomalyDmgMultOverride;

  const lumenEnabled = options.lumenEnabled ?? characterId === 'remiel';
  const lumenMastery = options.lumenMastery ?? (characterId === 'remiel' ? ctx.raw.anomalyProficiency : 0);
  const threeAnomaly = options.threeAnomaly ?? helper.threeAnomaly;
  const extraVariationPct = (threeAnomaly ? 10 : 0) + (characterId === 'remiel' && mindscape >= 2 ? 20 : 0);
  const noCritNote =
    characterId === 'aria' || characterId === 'phoenix' || characterId === 'jane'
      ? '이 캐릭터는 이상 피해에 치명타가 적용됩니다. 추가배율 값에 반영되어 있으니 확인하세요.'
      : null;
  meta.notes.push(
    ...common.notes,
    resolvedHelper.coefficientNote,
    `추가배율: ${resolvedHelper.additionalLabel} ×${resolvedHelper.additionalMultiplier}${resolvedHelper.additionalNote ? ` (${resolvedHelper.additionalNote})` : ''}`,
    '이상 피해 증가 배율은 이상 유형별 피해 보너스(속성/혼돈/난개 등)를 합산한 배율입니다.',
    lumenEnabled
      ? `변이 계수: 1 + (${lumenMastery}×0.02 + ${extraVariationPct})% = ${(1 + (lumenMastery * 0.02 + extraVariationPct) / 100).toFixed(4)}`
      : '변이 계수 1 (루멘 미편성 기준)',
  );
  if (noCritNote) meta.notes.push(noCritNote);
  meta.notes.push(
    '받피감 기본값은 0입니다. 15% 받피감은 강습 보스(피의 청소부) 비그로기 상태의 직접 피해 전용이라 이상 피해에는 적용하지 않습니다. 그로기 중 이상 피해 +15%는 받피증 입력으로 넣습니다.',
  );

  return {
    mode: 'anomaly',
    anomalyType,
    charAtk: ctx.base.atk ?? 0,
    engineAtk: engineSecondary(ctx.effective.engineId).atk,
    engineAtkPct: common.engineAtkPct,
    diskAtkPct: common.diskAtkPct,
    diskFlatAtkLines: common.diskFlatAtkLines,
    atkPctBuff: common.atkPctBuff,
    flatAtkBuff: common.flatAtkBuff,
    enemyDef: ctx.enemyDef,
    defIncreasePct: 0,
    defDecreasePct: ctx.defDecreasePct,
    penRatePct: ctx.raw.penRate,
    penFlat: ctx.raw.penFlat,
    selfDmgPct: selfDmgPct(ctx, undefined, false),
    support1DmgPct: 0,
    support2DmgPct: 0,
    assaultDmgPct: 0,
    otherDmgPct: 0,
    anomalyDmgMult,
    baseResPct: ctx.baseResPct,
    resDownPct: ctx.resDownPct,
    resIgnorePct: ctx.resIgnorePct,
    assaultResDownPct: 0,
    baseMastery: ctx.raw.anomalyProficiency,
    selfMastery: 0,
    partyMastery: 0,
    assaultMastery: 0,
    anomalyCoefPct,
    additionalMultiplier,
    level: 60,
    lumenEnabled,
    lumenMastery,
    masteryPerPoint: 0.02,
    extraVariationPct,
    groggy,
    baseGrompyPct: 150,
    addGrompyPct,
    receivedIncreasePct: options.receivedIncreasePct ?? ctx.receivedIncreasePct,
    receivedDecreasePct: options.receivedDecreasePct ?? 0,
    baseAnomalyMastery: ctx.raw.anomalyMastery,
    anomalyMasteryPct: 0,
    selfAnomalyMastery: 0,
    partyAnomalyMastery: 0,
    assaultAnomalyMastery: 0,
  };
}

/** 빌드 + 선택(스킬·보스·보조 옵션)으로 시트 계산기 입력을 자동 채운다. */
export function autoFillCalculator(build: PresetBuild, options: AutoFillOptions): AutoFillResult {
  const ctx = buildContext(build, options);
  const characterId = ctx.effective.characterId ?? '';
  const mindscape = ctx.effective.mindscape ?? 0;
  const skill = resolvedSkill(characterId, options, mindscape);
  const meta: CalculatorMeta = {
    mode: options.mode,
    characterId,
    characterName: ctx.character?.name ?? characterId,
    element: ctx.character?.element ?? '',
    role: ctx.character?.role ?? '',
    skill: skill.entry,
    skillLabel: skillLabel(skill.entry),
    skillLevel: skill.level,
    maxSkillLevel: skill.maxLevel,
    skillPct: skill.pct,
    skillStunPct: skill.stun,
    stage: ctx.stage ?? null,
    enemyDef: ctx.enemyDef,
    baseResPct: ctx.baseResPct,
    baseResNote: ctx.baseResNote,
    notes: [],
  };
  if (!skill.entry) meta.notes.push('이 캐릭터의 스킬 데이터가 없어 스킬 계수 100%로 채웠습니다.');
  let draft: CalculatorDraft;
  if (options.mode === 'assault') draft = fillAssault(ctx, options, meta);
  else if (options.mode === 'myeongpa') draft = fillMyeongpa(ctx, options, meta);
  else if (options.mode === 'danjo') draft = fillDanjo(ctx, options, meta);
  else draft = fillAnomaly(ctx, options, meta);
  return { draft, meta };
}

// ============================================================
// 시트 예시값 (검증용)
// ============================================================

export interface SheetSampleOptions {
  anomalyType?: AnomalyKind;
  helper?: Partial<AnomalyHelperOptions>;
}

export const SHEET_SAMPLE_LABELS: Record<CalculatorMode, { label: string; expected: number }> = {
  assault: { label: '강공 예시', expected: 4194127 },
  myeongpa: { label: '명파 예시', expected: 6686518 },
  danjo: { label: '단조 예시', expected: 3966180 },
  anomaly: { label: '이상 예시 A', expected: 1483578 },
};

export function sheetSampleAnomalyDraft(variant: 'A' | 'B' = 'A'): AnomalyDraft {
  return {
    mode: 'anomaly',
    anomalyType: variant === 'A' ? '난개' : '난류',
    ...(variant === 'A' ? ANOMALY_SAMPLE_A_DRAFT : ANOMALY_SAMPLE_B_DRAFT),
  };
}

// damage.ts 샘플 입력을 그대로 쓴다.
const ANOMALY_SAMPLE_A_DRAFT: AnomalyInput = ANOMALY_SAMPLE_A;
const ANOMALY_SAMPLE_B_DRAFT: AnomalyInput = ANOMALY_SAMPLE_B;

export function sheetSampleDraft(mode: CalculatorMode): CalculatorDraft {
  if (mode === 'assault') return { mode: 'assault', ...ASSAULT_SAMPLE };
  if (mode === 'myeongpa') return { mode: 'myeongpa', ...MYEONGPA_SAMPLE };
  if (mode === 'danjo') return { mode: 'danjo', ...DANJO_SAMPLE };
  return sheetSampleAnomalyDraft('A');
}

// ============================================================
// 실행
// ============================================================

export function runDraft(draft: CalculatorDraft): DamageResult {
  if (draft.mode === 'assault') {
    const { mode: _mode, ...input } = draft;
    return calcAssault(input);
  }
  if (draft.mode === 'myeongpa') {
    const { mode: _mode, ...input } = draft;
    return calcMyeongpa(input);
  }
  if (draft.mode === 'danjo') {
    const { mode: _mode, ...input } = draft;
    return calcDanjo(input);
  }
  const { mode: _mode, anomalyType: _type, ...input } = draft;
  return calcAnomaly(input);
}

export const ALL_ASSAULT_STAGES = ASSAULT_STAGES;
export { additionalOptions };

// ============================================================
// 최신 계산기(자동 채움 + runDraft)로 비교 화면의 표기 데미지 계산
// ============================================================

export function roleToCalculatorMode(role?: string | null): CalculatorMode | null {
  if (role === '강공') return 'assault';
  if (role === '명파') return 'myeongpa';
  if (role === '단조') return 'danjo';
  if (role === '이상') return 'anomaly';
  return null;
}

export interface LatestDamageForBuild {
  draft: CalculatorDraft;
  meta: CalculatorMeta;
  result: DamageResult;
}

/**
 * 프리셋 빌드를 최신 계산기(autoFillCalculator→runDraft)로 계산한 표기 데미지.
 * 비교 화면의 '최신 계산기' 기준과 감사 테스트에서 쓴다.
 * 기본 조건: 전투 스탯(조건부 자버프 포함), 캐릭 기본 스킬·최대 레벨, 그로기 ON, 보스 저항 0, 이상은 기본 도우미.
 */
export function latestDamageForBuild(
  build: PresetBuild,
  role: string | null | undefined,
  enemyDef = 952.8,
): LatestDamageForBuild | null {
  const mode = roleToCalculatorMode(role);
  if (!mode) return null;
  try {
    const { draft, meta } = autoFillCalculator(build, { mode, enemyDefOverride: enemyDef });
    return { draft, meta, result: runDraft(draft) };
  } catch (error) {
    console.warn('latestDamageForBuild failed', error);
    return null;
  }
}
