import type { BuildStatId } from '../types';
import type { PartyBuffMods } from './partyBuffs';
import { potentialSelfEffects } from './potential';
import { CHARACTER_PASSIVES } from './characterPassives';
import { ENGINE_PASSIVES, type PassiveEffectBundle, type PassiveStatEntry } from './enginePassives';

/**
 * Nanoka 3.5.2 데이터 기준으로 확인한 캐릭터·W-엔진 효과.
 * 스탯이 아닌 메커니즘은 notes로만 안내한다.
 */
export type EffectStats = Partial<Record<BuildStatId, number>>;

export interface CharacterEffectInput {
  characterId: string;
  mindscape: number;
  coreLevel: number;
  /** 잠재력 영상 0~6. 가장 높은 단계 하나만 적용한다. */
  potential?: number;
  /** 잠재력 계산용 현재 에너지 자동 회복. */
  energyRegen?: number;
  additionalAbility: boolean;
  /** 디스크까지 포함한, 코어·추가 능력 적용 전 치명타 확률. */
  critRate: number;
  /** 조건부(치명타 초과분 등) 효과 포함 여부. false면 마을 기준. */
  includeConditional?: boolean;
  /** 착용 캐릭터 속성(한국어 표기). 엔진·캐릭터 속성 한정 효과를 거른다. */
  element?: string;
  /** 초기 치명타 피해(%). 선브링어·클라렛 핵심 패시브의 치확 환산에 쓴다. */
  critDmg?: number;
}

const EMPTY_BUNDLE: PassiveEffectBundle = {
  always: [],
  conditional: [],
  modsAlways: [],
  modsConditional: [],
};

const STAT_LABELS: Record<string, string> = {
  atkPct: '공격력%',
  atkFlat: '공격력',
  hpPct: 'HP%',
  hpFlat: 'HP',
  defPct: '방어력%',
  defFlat: '방어력',
  impactPct: '충격력%',
  impactFlat: '충격력',
  critRate: '치명타 확률',
  critDmg: '치명타 피해',
  penRate: '관통률',
  anomalyMastery: '이상 장악력',
  anomalyProficiency: '이상 마스터리',
  energyPct: '에너지 자동 회복%',
  energyFlat: '에너지 자동 회복',
  dmgPct: '피해 증가',
  normalDmgPct: '일반 공격 피해',
  lacerationPct: '절상 피해',
  sharpDmgPct: '예리 피해 보너스',
  sheerDmgPct: '관입 피해',
  dazePct: '그로기 수치',
  elementDmg: '속성 피해 보너스',
};

const MOD_LABELS: Record<keyof PartyBuffMods, string> = {
  dmgPct: '피해 증가',
  defShredPct: '방어력 무시',
  resShredPct: '저항 감소',
  resIgnorePct: '저항 무시',
  receivedIncreasePct: '받는 피해 증가',
  stunDmgPct: '그로기 피해 배율',
  anomalyDmgMultPct: '이상 피해 배율',
  disorderDmgMultPct: '혼돈 피해 배율',
};

const normalizeElement = (element?: string): string | undefined => {
  if (!element) return undefined;
  if (element === '서리') return '얼음';
  if (element === '현묵') return '에테르';
  if (element === '요원') return '불';
  if (element === '서슬') return '물리';
  return element;
};

function filterEntries<T extends { elements?: string[] }>(
  entries: T[],
  element: string | undefined,
  engineMode: boolean,
  keyOf: (entry: T) => string,
): T[] {
  if (!element) {
    if (engineMode) return entries;
    // 캐릭터 자신의 키트는 속성 표기가 카탈로그와 다를 수 있다.
    // 같은 효과가 여러 속성으로 중복 표기된 경우(예: 얼음/불 피해 +25%) 하나만 고른다.
    const plain: T[] = [];
    const groups = new Map<string, T[]>();
    for (const entry of entries) {
      if (!entry.elements?.length) {
        plain.push(entry);
        continue;
      }
      const key = keyOf(entry);
      const list = groups.get(key) ?? [];
      list.push(entry);
      groups.set(key, list);
    }
    for (const group of groups.values()) plain.push(group[0]);
    return plain;
  }
  const normalized = normalizeElement(element);
  if (engineMode) {
    return entries.filter(
      (entry) =>
        !entry.elements?.length ||
        entry.elements.some((candidate) => normalizeElement(candidate) === normalized),
    );
  }
  const plain: T[] = [];
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    if (!entry.elements?.length) {
      plain.push(entry);
      continue;
    }
    const key = keyOf(entry);
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }
  for (const group of groups.values()) {
    if (group.length === 1) {
      plain.push(group[0]);
      continue;
    }
    const hit = group.find((entry) =>
      entry.elements!.some((candidate) => normalizeElement(candidate) === normalized),
    );
    plain.push(hit ?? group[0]);
  }
  return plain;
}

function resolveBundle(
  bundle: PassiveEffectBundle,
  element: string | undefined,
  includeConditional: boolean,
  engineMode: boolean,
): { stats: EffectStats; mods: PartyBuffMods } {
  const stats: EffectStats = {};
  const mods: PartyBuffMods = {};
  const statEntries: PassiveStatEntry[] = [
    ...bundle.always,
    ...(includeConditional ? bundle.conditional : []),
  ];
  for (const entry of filterEntries(statEntries, element, engineMode, (item) => item.stat)) {
    if (!(entry.stat in STAT_LABELS)) continue;
    const stat = entry.stat as BuildStatId;
    stats[stat] = (stats[stat] ?? 0) + entry.value;
  }
  const modEntries = [...bundle.modsAlways, ...(includeConditional ? bundle.modsConditional : [])];
  for (const entry of filterEntries(modEntries, element, engineMode, (item) => item.mod)) {
    if (!(entry.mod in MOD_LABELS)) continue;
    const mod = entry.mod as keyof PartyBuffMods;
    mods[mod] = (mods[mod] ?? 0) + entry.value;
  }
  return { stats, mods };
}

const fmt = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, ''));

function summarizeEffect(payload: { stats: EffectStats; mods: PartyBuffMods }): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(payload.stats)) {
    if (value) parts.push(`${STAT_LABELS[key] ?? key} +${fmt(value)}`);
  }
  for (const [key, value] of Object.entries(payload.mods)) {
    if (value) parts.push(`${MOD_LABELS[key as keyof PartyBuffMods] ?? key} +${fmt(value)}`);
  }
  return [...new Set(parts)].join(', ');
}

function accumulate(target: EffectStats, source: EffectStats): void {
  for (const [key, value] of Object.entries(source)) {
    if (!Number.isFinite(value)) continue;
    const stat = key as BuildStatId;
    target[stat] = (target[stat] ?? 0) + (value as number);
  }
}

function accumulateMods(target: PartyBuffMods, source: PartyBuffMods): void {
  for (const [key, value] of Object.entries(source)) {
    if (!Number.isFinite(value)) continue;
    const mod = key as keyof PartyBuffMods;
    target[mod] = (target[mod] ?? 0) + (value as number);
  }
}

export function characterEffects(input: CharacterEffectInput): {
  stats: EffectStats;
  mods: PartyBuffMods;
  notes: string[];
} {
  const stats: EffectStats = {};
  const mods: PartyBuffMods = {};
  const notes: string[] = [];
  const { characterId, mindscape, coreLevel, additionalAbility, critRate, element } = input;
  const includeConditional = input.includeConditional !== false;

  if (characterId === 'secillia') {
    // 3.5 베타 코어 패시브는 아군 전체 공격력 버프다. 자신의 총스탯에 더하지 않고
    // 파티 시너지의 팀 버프 목록·점수에만 반영한다.
    if (coreLevel > 0) {
      notes.push(
        `세실리아 코어 패시브: 아군 공격력 +400, 초기 치확 50% 초과 1%당 +24 (최대 1600)${
          mindscape >= 2 ? ' · 2돌 팀 공격력 보너스 +35%' : ''
        } — 파티 시너지 팀 버프에 반영`,
      );
    }
    // 추가 능력: 치확 50% 초과분 1%당 이상 장악력 +2, 최대 +100. (조건부)
    if (additionalAbility && includeConditional) {
      const mastery = Math.min(100, Math.max(0, critRate - 50) * 2);
      stats.anomalyMastery = (stats.anomalyMastery ?? 0) + mastery;
      if (mastery > 0) notes.push(`세실리아 추가 능력: 이상 장악력 +${mastery.toFixed(1)}`);
    }
    // 1돌: 아군 모든 속성 저항 무시는 총스탯이 아니라 시너지 계산에서 다룬다.
    if (mindscape >= 1) notes.push('세실리아 1돌: 아군 모든 속성 저항 무시 15%는 파티 시너지 계산에 반영합니다.');
  }

  if (characterId === 'zero-anby') {
    if (additionalAbility && includeConditional) {
      stats.critRate = (stats.critRate ?? 0) + 10;
      notes.push('0호·엔비 추가 능력: 치명타 확률 +10%');
    }
    if (mindscape >= 2 && includeConditional) {
      stats.critRate = (stats.critRate ?? 0) + 12;
      notes.push('0호·엔비 2돌: 치명타 확률 +12%');
    }
  }

  if (characterId === 'orphie') {
    const core = Math.max(0, Math.min(6, Math.round(coreLevel || 0)));
    if (core > 0 && includeConditional) {
      // 핵심 패시브 1~6단계: 게임 코어 스킬 A~F의 치명타 확률 증가값.
      const value = [14.6, 16.7, 18.8, 20.8, 22.9, 25][core - 1];
      stats.critRate = (stats.critRate ?? 0) + value;
      notes.push(`오피 핵심 패시브: 치명타 확률 +${value}%`);
    }
  }

  // 노르마 핵심 패시브: 초기 치확 50% 초과분 1%당 치명타 피해 증가(단계별 배율/상한).
  if (characterId === 'norma' && coreLevel > 0 && includeConditional) {
    const idx = Math.max(1, Math.min(6, Math.round(coreLevel))) - 1;
    const per = [1, 1.14, 1.28, 1.42, 1.56, 1.7][idx];
    const cap = [50, 57, 64, 71, 78, 85][idx];
    const bonus = Math.min(cap, Math.max(0, critRate - 50) * per);
    if (bonus > 0) {
      stats.critDmg = (stats.critDmg ?? 0) + bonus;
      notes.push(`노르마 핵심 패시브: 치명타 확률 50% 초과분으로 치명타 피해 +${bonus.toFixed(1)}%`);
    }
  }

  // 선브링어·클라렛 핵심 패시브: 초기 치명타 피해 1%당 초기 치명타 확률 +0.35%.
  // '초기' 수치라 마을 스펙에도 포함하고, 전투 중 치명타 피해 버프는 환산하지 않는다.
  if (
    (characterId === 'sunbringer' || characterId === 'claret') &&
    coreLevel > 0 &&
    input.critDmg != null
  ) {
    const bonus = Math.round(Math.max(0, input.critDmg) * 0.35 * 10) / 10;
    if (bonus > 0) {
      stats.critRate = (stats.critRate ?? 0) + bonus;
      notes.push(
        `${characterId === 'sunbringer' ? '선브링어' : '클라렛'} 핵심 패시브: 초기 치명타 피해의 35%를 초기 치명타 확률로 환산 +${fmt(bonus)}%`,
      );
    }
  }

  // 선브링어·클라렛 추가 능력: 아군 단조 캐릭터의 절상 피해 +25%.
  if ((characterId === 'sunbringer' || characterId === 'claret') && additionalAbility && includeConditional) {
    stats.lacerationPct = (stats.lacerationPct ?? 0) + 25;
    notes.push(
      `${characterId === 'sunbringer' ? '선브링어' : '클라렛'} 추가 능력: 단조 절상 피해 +25% (아군 단조 포함)`,
    );
  }

  // 휴기(3.5 베타): 추가 능력은 얼음 피해 +15%, 6돌은 관입 피해 +25%다.
  // 핵심 패시브의 HP 비례 치명타 확률은 totalStats에서 초기 HP로 계산한다.
  if (characterId === 'hugie') {
    if (additionalAbility && includeConditional) {
      stats.elementDmg = (stats.elementDmg ?? 0) + 15;
      notes.push('휴기 추가 능력: 얼음 피해 +15%');
    }
    if (mindscape >= 1) notes.push('휴기 1돌: EX 특수 스킬 사용 시 얼음 저항 무시 18% (20초)');
    if (mindscape >= 2) notes.push('휴기 2돌: EX 특수 스킬 피해 +25%, EX 특수 ALT 적중 시 데시벨 +200 (20초마다)');
    if (mindscape >= 4) notes.push('휴기 4돌: 마무리 공격이 그로기 상태 적에게 관입력 1600% 추가 피해 (그로기당 1회)');
    if (mindscape >= 6) {
      stats.sheerDmgPct = (stats.sheerDmgPct ?? 0) + 25;
      notes.push('휴기 6돌: 관입 피해 +25%');
    }
  }

  const data = CHARACTER_PASSIVES[characterId];
  if (data) {
    const applyBundle = (label: string, bundle: PassiveEffectBundle | undefined) => {
      if (!bundle) return;
      const resolved = resolveBundle(bundle, element, includeConditional, false);
      accumulate(stats, resolved.stats);
      accumulateMods(mods, resolved.mods);
      const summary = summarizeEffect(resolved);
      if (summary) notes.push(`${label}: ${summary}`);
    };
    const core = Math.max(0, Math.min(6, Math.round(coreLevel || 0)));
    if (core > 0) {
      applyBundle('핵심 패시브', data.core[core] ?? EMPTY_BUNDLE);
    }
    if (additionalAbility) {
      applyBundle('추가 능력', data.additional);
    }
    const ms = Math.max(0, Math.min(6, Math.round(mindscape || 0)));
    for (let i = 0; i < ms; i++) {
      applyBundle(`${i + 1}돌`, data.mindscapes[i] ?? EMPTY_BUNDLE);
    }
  }

  if (includeConditional) {
    const potential = potentialSelfEffects({
      characterId,
      potential: input.potential,
      additionalAbility,
      energyRegen: input.energyRegen,
    });
    accumulate(stats, potential.stats as EffectStats);
    notes.push(...potential.notes);
  }

  return { stats, mods, notes };
}

/**
 * W-엔진 패시브 중 총스탯·자체 피해 수정치에 직접 닿는 효과.
 * 14167/14130/14138은 기존 수동 구현을 유지한다.
 * 13021은 치명타 확률 100% 초과분을 동적으로 계산한다.
 */
export function engineEffects(
  engineId: string | null | undefined,
  rank: number,
  characterId: string | undefined,
  includeConditional: boolean = true,
  element: string = '',
  critRate: number = 0,
): { stats: EffectStats; mods: PartyBuffMods; notes: string[] } {
  const stats: EffectStats = {};
  const mods: PartyBuffMods = {};
  const notes: string[] = [];
  if (!engineId) return { stats, mods, notes };
  const r = Math.max(1, Math.min(5, Math.round(rank || 1)));
  const legacyStats = ['14130', '14138'].includes(engineId) || (engineId === '14167' && characterId === 'secillia');

  // 3.5 베타 휴기 전용 엔진: 치명타 피해 40%는 enginePassives 데이터에 있고,
  // EX 특수 스킬 3중첩 얼음 관입 피해 +24%만 여기서 더한다.
  if (engineId === '14169' && includeConditional && (!element || normalizeElement(element) === '얼음')) {
    stats.sheerDmgPct = (stats.sheerDmgPct ?? 0) + 24;
    notes.push(`휴기 전용 W-엔진(가칭) ${r}재: EX 특수 스킬 시 얼음 관입 피해 +24% (3중첩, 15초)`);
  }

  if (engineId === '14167' && characterId === 'secillia') {
    const atkPct = [10, 11.5, 13, 14.5, 16][r - 1];
    const teamDmg = [24, 27.6, 31.2, 34.8, 38.4][r - 1];
    const selfDmg = [16, 18.4, 20.8, 23.2, 25.6][r - 1];
    if (includeConditional) {
      stats.atkPct = (stats.atkPct ?? 0) + atkPct;
      // teamDmg는 파티 전체 버프로 별도 적용되므로 여기서는 장착 캐릭터의 selfDmg만 더한다.
      stats.dmgPct = (stats.dmgPct ?? 0) + selfDmg;
      notes.push(
        `바다 심장의 잃어버린 진주 ${r}재: 2스택 공격력 +${atkPct}%, 장착자 피해 +${selfDmg.toFixed(1)}% (파티 전체 DMG +${teamDmg.toFixed(1)}% 별도)`,
      );
    }
  }

  if (engineId === '14130') {
    const critRateValue = [20, 23, 26, 29, 32][r - 1];
    const defShred = [30, 34.4, 39, 43.4, 48][r - 1];
    if (includeConditional) {
      stats.critRate = (stats.critRate ?? 0) + critRateValue;
      mods.defShredPct = (mods.defShredPct ?? 0) + defShred;
      notes.push(`소란한 총성과 화염 ${r}재: 치명타 확률 +${critRateValue}%, 방어력 무시 +${defShred}%(2스택)`);
    } else {
      notes.push(`소란한 총성과 화염 ${r}재: 치명타 확률 +${critRateValue}%`);
    }
  }

  if (engineId === '14138') {
    const base = [30, 34.5, 39, 43.5, 48][r - 1];
    const perStack = [10, 11.5, 13, 14.5, 16][r - 1];
    const electric = [20, 23, 26, 29, 32][r - 1];
    if (includeConditional) {
      stats.critDmg = (stats.critDmg ?? 0) + base + perStack * 3;
      stats.elementDmg = (stats.elementDmg ?? 0) + electric;
      notes.push(
        `순결한 희생 ${r}재: 3스택 치명타 피해 +${(base + perStack * 3).toFixed(1)}%, 전기 피해 +${electric}%`,
      );
    } else {
      notes.push(
        `순결한 희생 ${r}재: 치명타 피해 +${base.toFixed(1)}%, 전기 피해 +${electric}%`,
      );
    }
  }

  const data = ENGINE_PASSIVES[engineId];
  if (data) {
    const bundle = data.ranks[r - 1] ?? data.ranks[0];
    if (legacyStats) {
      // 기존 수동 스탯과 중복되지 않게 수정치만 합산한다. 14130 수정치는 위에서 이미 넣었다.
      if (engineId !== '14130') {
        const resolved = resolveBundle(bundle, element, includeConditional, true);
        accumulateMods(mods, resolved.mods);
      }
    } else {
      const resolved = resolveBundle(bundle, element, includeConditional, true);
      accumulate(stats, resolved.stats);
      accumulateMods(mods, resolved.mods);
      const summary = summarizeEffect(resolved);
      if (summary) notes.push(`${data.name} ${r}재: ${summary}`);
    }
  }

  // 단조 전용 엔진의 예리 피해 보너스. 엔진 패시브 데이터에 없어서 직접 넣는다.
  if (includeConditional && (engineId === '14160' || engineId === '14161')) {
    const sharp = [10, 11.5, 13, 14.5, 16][r - 1];
    const normalized = normalizeElement(element);
    const match = engineId === '14160' ? normalized === '불' : normalized === '전기';
    if (match) {
      stats.sharpDmgPct = (stats.sharpDmgPct ?? 0) + sharp;
      notes.push(
        `${engineId === '14160' ? '몽환의 흑염' : '핏빛 갈망'} ${r}재: ${engineId === '14160' ? '불' : '전기'} 속성 예리 피해 +${sharp}%`,
      );
    }
  }

  if (engineId === '13021' && includeConditional && critRate > 100) {
    const per = [0.48, 0.56, 0.64, 0.72, 0.8][r - 1];
    const cap = [24, 28, 32, 36, 40][r - 1];
    const bonus = Math.min(cap, (critRate - 100) * per);
    if (bonus > 0) {
      stats.dmgPct = (stats.dmgPct ?? 0) + bonus;
      notes.push(`블러드메로우 코퍼 ${r}재: 치명타 확률 100% 초과분으로 피해 +${bonus.toFixed(1)}%`);
    }
  }

  return { stats, mods, notes };
}
