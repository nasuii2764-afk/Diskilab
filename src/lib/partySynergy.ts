// 파티 시너지 점수 계산.
// 추가 능력 발동, 역할 구성, 속성/진영 겹침, 피해 지수를 합산해 0~100 점수를 만든다.

import { characterById, statsForBuild } from './account';
import { damageForBuild, isDealerRole, roleOfPreset } from './diskCompare';
import {
  MINDSCAPE_PARTY_BUFFS,
  PARTY_BUFFS,
  type BuffGate,
  type PartyBuff,
  type PartyBuffMods,
} from './data/partyBuffs';
import { POTENTIAL_BUFF_CAP, POTENTIAL_BUFF_SCALE, potentialPartyBuffs } from './data/potential';
import { ENGINE_TEAM_BUFFS } from './data/engineTeamBuffs';
import { DISK_TEAM_BUFFS } from './data/diskTeamBuffs';
import { POSITIONAL_RULES, ruleMatches } from './data/positionalSynergy';
import { scalingOf } from './data/characterScaling';
import type { Account, AccountPreset } from './account';
import type { PresetBuild, BuildStatId } from './types';
import type { PresetBuff } from './types';

export interface SynergyMember {
  preset: AccountPreset | null;
  characterName: string;
  role: string;
  additionalAbility: boolean;
  active: boolean;
  reason: string;
  /** 팀 버프 적용 전 기본 피해 지수. */
  damageRaw: number;
  /** 파티원 모두의 팀 버프(수치 효과)를 합산해 다시 계산한 피해 지수. */
  teamDamageRaw: number;
  /** 팀 버프 적용 후 피해 지수 증가율(%). */
  teamGainPct: number;
  /** 이 파티원에게 적용 대상인 팀 버프 이름 목록. */
  teamBuffNames: string[];
  /** 이 파티원이 다른 팀원에게 주는 버프 이름 목록. */
  providedBuffNames: string[];
  /** 기본(코어) 팀 버프 이름 목록. */
  teamBaseBuffNames: string[];
  /** 돌파 팀 버프 이름 목록. */
  teamMindscapeBuffNames: string[];
  /** 잠재력 팀 버프 이름 목록. */
  teamPotentialBuffNames: string[];
}

export interface SynergyResult {
  score: number;
  abilityScore: number;
  buffScore: number;
  /** 돌파로 얻는 파티 버프 점수. */
  mindscapeBuffScore: number;
  /** 잠재력 영상으로 얻는 파티 버프 점수. */
  potentialBuffScore: number;
  overlapScore: number;
  orderScore: number;
  roleScore: number;
  damageScore: number;
  /** 이 파티에서 피해 점수에 적용되는 상한. */
  damageScoreCap: number;
  /** 팀 버프 적용 전 딜러 피해 지수 합. */
  teamBaseDamageRaw: number;
  /** 팀 버프 적용 후 딜러 피해 지수 합. */
  teamDamageRaw: number;
  /** 팀 버프 적용 후 피해 지수 증가율(%). */
  teamGainPct: number;
  activeCount: number;
  members: SynergyMember[];
  /** 실제로 반영된 돌파 버프 목록. */
  mindscapeNotes: string[];
  /** 실제로 반영된 잠재력 파티 버프 목록. */
  potentialNotes: string[];
  notes: string[];
}

/** 돌파 파티 버프 점수의 상한. */
export const MINDSCAPE_BUFF_CAP = 32;
/** 돌파 버프 원점수를 최종 점수에 반영하는 배율. */
const MINDSCAPE_BUFF_SCALE = 0.5;
/** 피해 지수 점수 곡선의 기준값. 일반적인 딜러 피해 지수 규모에 맞춘다. */
export const DAMAGE_SCORE_SCALE = 100_000;

const ATTRIBUTE_BASE: Record<string, string> = {
  '서리': '얼음',
  '현묵': '에테르',
  '요원': '불',
  '서슬': '물리',
};

function baseAttr(element: string): string {
  return ATTRIBUTE_BASE[element] ?? element;
}

/** 여러 파티 버프의 수치 수정치를 하나로 합친다. */
function mergeModsList(list: PartyBuffMods[]): PartyBuffMods | undefined {
  if (list.length === 0) return undefined;
  const merged: PartyBuffMods = {};
  for (const mods of list) {
    for (const key of [
      'dmgPct',
      'defShredPct',
      'resShredPct',
      'resIgnorePct',
      'receivedIncreasePct',
      'stunDmgPct',
      'anomalyDmgMultPct',
      'disorderDmgMultPct',
    ] as const) {
      const value = mods[key];
      if (value != null) merged[key] = (merged[key] ?? 0) + value;
    }
  }
  return merged;
}

function gateMet(gate: BuffGate, providerId: string, all: (AccountPreset | null)[]): boolean {
  const pc = characterById(providerId);
  const others = all
    .filter((p): p is AccountPreset => !!p && p.characterId !== providerId)
    .map((p) => characterById(p.characterId))
    .filter((c): c is NonNullable<typeof c> => !!c);
  if (gate.type === 'none') return true;
  if (gate.type === 'roles') return others.some((c) => gate.roles.includes(c.role));
  if (gate.type === 'faction') return !!pc && others.some((c) => c.faction === pc.faction);
  if (gate.type === 'attribute') return !!pc && others.some((c) => baseAttr(c.element) === baseAttr(pc.element));
  if (gate.type === 'or') return gate.gates.some((g) => gateMet(g, providerId, all));
  return false;
}

// 기본 규칙(같은 진영 또는 같은 속성)과 다른 추가 능력 발동 조건.
// 역할 조건과 진영·속성 조건을 OR로 함께 본다.
const ADDITIONAL_GATES: Record<string, BuffGate> = {
  qingyi: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }] },
  'zhu-yuan': { type: 'or', gates: [{ type: 'roles', roles: ['지원'] }, { type: 'faction' }] },
  jane: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }] },
  miyabi: { type: 'or', gates: [{ type: 'roles', roles: ['지원', '이상'] }, { type: 'faction' }] },
  'nangong-wu': { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'faction' }] },
  belina: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'attribute' }] },
  yixuan: { type: 'roles', roles: ['격파', '지원', '방어'] },
  'ye-shining': { type: 'roles', roles: ['지원', '방어'] },
  kafka: { type: 'roles', roles: ['지원', '이상'] },
};

function baseBuffsFor(characterId: string): PartyBuff[] {
  return (PARTY_BUFFS[characterId] ?? []).filter(
    (buff) => buff.kind !== 'mindscape' && buff.kind !== 'potential' && !buff.selfOnly,
  );
}

function mindscapeBuffsFor(characterId: string): PartyBuff[] {
  return MINDSCAPE_PARTY_BUFFS[characterId] ?? [];
}

function buffMatchesTarget(
  buff: PartyBuff,
  character: { element: string; role: string } | null | undefined,
): boolean {
  if (
    buff.elements &&
    (!character ||
      (!buff.elements.includes(character.element) &&
        !buff.elements.includes(baseAttr(character.element))))
  ) {
    return false;
  }
  // 특수 속성(요원·서슬 등)은 기본 속성(불·물리)으로 바꿔서 비교한다.
  if (buff.roles && (!character || !buff.roles.includes(character.role))) return false;
  return true;
}

// 추가 능력 발동 조건. 따로 적은 캐릭터는 그 조건을 쓰고,
// 나머지는 추가 능력 버프에 적힌 게이트를 재사용한다. 게이트가 없으면 같은 진영·속성을 본다.
function additionalGateFor(characterId: string): BuffGate {
  const explicit = ADDITIONAL_GATES[characterId];
  if (explicit) return explicit;
  const additional = baseBuffsFor(characterId).find((buff) => buff.kind === 'additional');
  if (additional) return additional.gate;
  return { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] };
}

function isActive(memberPreset: AccountPreset | null, all: (AccountPreset | null)[]): boolean {
  if (!memberPreset) return false;
  const ch = characterById(memberPreset.characterId);
  if (!ch) return false;
  return gateMet(additionalGateFor(memberPreset.characterId), memberPreset.characterId, all);
}

export function computeSynergy(account: Account, presets: (AccountPreset | null)[]): SynergyResult {
  const members: SynergyMember[] = presets.map((preset) => {
    const ch = preset ? characterById(preset.characterId) : null;
    const role = ch?.role ?? '';
    const build = preset?.build ?? null;
    const damage = build && isDealerRole(role) ? damageForBuild(build, role)?.raw ?? 0 : 0;
    return {
      preset,
      characterName: ch?.name ?? '빈 슬롯',
      role,
      additionalAbility: !!build?.additionalAbility,
      active: false,
      reason: '',
      damageRaw: damage,
      teamDamageRaw: 0,
      teamGainPct: 0,
      teamBuffNames: [],
      providedBuffNames: [],
      teamBaseBuffNames: [],
      teamMindscapeBuffNames: [],
      teamPotentialBuffNames: [],
    };
  });

  const activeFlags = members.map((m, i) => {
    const preset = m.preset;
    if (!preset) return false;
    const flag = isActive(preset, presets);
    members[i].active = flag;
    members[i].reason = flag ? '추가 능력 발동' : '추가 능력 미발동';
    return flag;
  });

  const activeCount = activeFlags.filter(Boolean).length;
  // 추가 능력 점수: 활성 추가 능력이 여는 'additional' 버프의 가중치 합으로 계산한다.
  // (추가 능력은 대부분 큰 버프를 열기 때문에 균등 점수 대신 버프량을 반영한다.)
  let additionalAbilityValue = 0;
  for (let i = 0; i < presets.length; i++) {
    const preset = presets[i];
    if (!preset || !activeFlags[i]) continue;
    for (const buff of baseBuffsFor(preset.characterId).filter((b) => b.kind === 'additional')) {
      if (buff.gate.type !== 'none' && !gateMet(buff.gate, preset.characterId, presets)) continue;
      additionalAbilityValue += buff.value;
    }
  }
  const abilityScore =
    additionalAbilityValue > 0 ? Math.min(30, additionalAbilityValue) : Math.round((activeCount / 3) * 20);

  const hasBuffs = presets.some((p) => !!p && baseBuffsFor(p.characterId).length > 0);
  // 받을 수 있는 팀 버프 점수. 버프를 받는 파티원이 실제로 이득을 보는지 확인한다.
  let baseBuffPoints = 0;
  let mindscapeBuffPoints = 0;
  let potentialBuffPoints = 0;
  const mindscapeApplied = new Map<string, Set<string>>();
  const potentialApplied = new Map<string, Set<string>>();
  // 파티원별로 실제 적용 대상인 팀 버프를 모아 둔다. 팀 피해 지수는 이걸 한꺼번에 적용해 계산한다.
  const providedBuffs = new Map<string, Set<string>>();
  const teamContrib = new Map<
    string,
    {
      effects: PresetBuff[];
      mods: PartyBuffMods[];
      names: Set<string>;
      baseNames: Set<string>;
      mindscapeNames: Set<string>;
      potentialNames: Set<string>;
    }
  >();
  let teamEffectSeq = 0;
  const memberCount = presets.filter(Boolean).length;
  const scalingMap = new Map<string, string[]>();
  for (const p of presets) {
    if (!p) continue;
    const ch = characterById(p.characterId);
    scalingMap.set(p.characterId, scalingOf(p.characterId, ch?.role));
  }
  for (const preset of presets) {
    if (!preset) continue;
    let buffs = baseBuffsFor(preset.characterId);
    const ch = characterById(preset.characterId);
    if (buffs.length === 0 && (ch?.role === '지원' || ch?.role === '방어')) {
      buffs = [
        {
          name: '지원 버프',
          kind: 'core',
          gate: { type: 'none' },
          value: 8,
          stats: ['universal'],
          note: '역할 기반 추정',
        },
      ];
    }
    const mindscape = preset.build.mindscape ?? 0;
    const potential = preset.build.potential ?? 0;
    const potentialBuffs =
      potential > 0
        ? potentialPartyBuffs(preset.characterId, potential, {
            additionalAbility: preset.build.additionalAbility !== false,
            penRate:
              preset.characterId === 'rina' ? statsForBuild(preset.build).base.penRate : undefined,
          })
        : [];
    const allBuffs = [
      ...buffs,
      ...mindscapeBuffsFor(preset.characterId).filter((buff) => mindscape >= (buff.mindscape ?? 1)),
      ...potentialBuffs,
    ];
    for (const baseBuff of allBuffs) {
      let buff = baseBuff;
      if (buff.coreLevelEffects) {
        const core = Math.max(0, Math.min(6, Math.round(preset.build.coreLevel ?? 6)));
        if (core <= 0) continue;
        const value = buff.coreLevelEffects.values[core - 1];
        buff = {
          ...buff,
          name: buff.name.replace(/\d+/, String(value)),
          effects: { ...(buff.effects ?? {}), [buff.coreLevelEffects.stat]: value },
          coreLevelEffects: undefined,
        };
      }
      if (buff.scaling) {
        const providerStats = statsForBuild(preset.build);
        const statVal =
          buff.scaling.stat === 'atk'
            ? providerStats.base.atk
            : buff.scaling.stat === 'hp'
              ? providerStats.base.hp
              : buff.scaling.stat === 'energyRegen'
                ? providerStats.base.energyRegen
                : buff.scaling.stat === 'penRate'
                  ? providerStats.base.penRate
                  : buff.scaling.stat === 'critRate'
                    ? providerStats.base.critRate
                    : buff.scaling.stat === 'anomalyMastery'
                      ? providerStats.base.anomalyMastery
                      : buff.scaling.stat === 'def'
                        ? providerStats.base.def
                        : providerStats.base.impact;
        const core = Math.max(1, Math.min(7, Math.round(preset.build.coreLevel ?? 7)));
        const threshold = buff.scaling.threshold ?? 0;
        const base = buff.scaling.baseByCore
          ? (buff.scaling.baseByCore[core - 1] ?? buff.scaling.base ?? 0)
          : (buff.scaling.base ?? 0);
        const ratio = buff.scaling.ratioByCore
          ? (buff.scaling.ratioByCore[core - 1] ?? buff.scaling.ratio)
          : buff.scaling.ratio;
        const cap = buff.scaling.capByCore
          ? (buff.scaling.capByCore[core - 1] ?? buff.scaling.cap)
          : buff.scaling.cap;
        const amount = Math.min(
          cap,
          base + Math.max(0, (statVal - threshold) * ratio),
        );
        const scaledEffects = buff.scaling.effectStat
          ? { ...(buff.effects ?? {}), [buff.scaling.effectStat]: Math.round(amount) }
          : buff.effects;
        const factor = buff.scaling.cap > 0 ? amount / buff.scaling.cap : 1;
        buff = { ...buff, effects: scaledEffects, value: Math.max(1, Math.round(buff.value * factor)) };
      }
      if (buff.gate.type !== 'none' && !gateMet(buff.gate, preset.characterId, presets)) continue;
      if (memberCount < 2) continue;
      // 이 버프를 받는 다른 파티원 중 이득을 보는 사람이 있는지 확인한다.
      const beneficiaryList = presets.filter((p): p is AccountPreset => {
        if (!p || p.characterId === preset.characterId) return false;
        if (!buffMatchesTarget(buff, characterById(p.characterId))) return false;
        return (
          buff.stats.includes('universal') ||
          (scalingMap.get(p.characterId) ?? []).some((s) => buff.stats.includes(s))
        );
      });
      const beneficiaries = beneficiaryList.length;
      if (beneficiaries > 0) {
        const pset = providedBuffs.get(preset.id) ?? new Set<string>();
        pset.add(buff.name);
        providedBuffs.set(preset.id, pset);
      }
      for (const bp of beneficiaryList) {
        const entry = teamContrib.get(bp.id) ?? {
          effects: [],
          mods: [],
          names: new Set<string>(),
          baseNames: new Set<string>(),
          mindscapeNames: new Set<string>(),
          potentialNames: new Set<string>(),
        };
        entry.names.add(buff.name);
        if (buff.kind === 'potential') entry.potentialNames.add(buff.name);
        else if (buff.kind === 'mindscape') entry.mindscapeNames.add(buff.name);
        else entry.baseNames.add(buff.name);
        if (buff.effects) {
          for (const [stat, value] of Object.entries(buff.effects)) {
            entry.effects.push({
              id: `team-${teamEffectSeq++}`,
              label: buff.name,
              stat: stat as BuildStatId,
              value: value as number,
            });
          }
        }
        if (buff.mods) entry.mods.push(buff.mods);
        teamContrib.set(bp.id, entry);
      }
      const hasEffect =
        (!!buff.effects && Object.keys(buff.effects).length > 0) ||
        (!!buff.mods && Object.keys(buff.mods).length > 0);
      let points = 0;
      // 효과가 정의된 버프는 현재 스탯 기준으로 피해 변화를 다시 계산한다.
      if (hasEffect && beneficiaries > 0) {
        const effectBuffs: PresetBuff[] = Object.entries(buff.effects ?? {}).map(([stat, value], idx) => ({
          id: `party-${preset.characterId}-${idx}`,
          label: buff.name,
          stat: stat as BuildStatId,
          value: value as number,
        }));
        let impact = 0;
        for (const bp of beneficiaryList) {
          const role = characterById(bp.characterId)?.role ?? '';
          const baseline = damageForBuild(bp.build, role);
          if (!baseline) continue;
          const modifiedBuild: PresetBuild = effectBuffs.length
            ? { ...bp.build, buffs: [...(bp.build.buffs ?? []), ...effectBuffs] }
            : bp.build;
          const modified = damageForBuild(modifiedBuild, role, 952.8, buff.mods);
          if (!modified || baseline.raw <= 0) {
            impact += buff.value;
            continue;
          }
          const gainPct = ((modified.raw - baseline.raw) / baseline.raw) * 100;
          impact += Math.min(buff.value * 2, Math.max(0, Math.round(gainPct)));
        }
        points = impact > 0 ? impact : Math.round(buff.value * 0.3);
      } else if (beneficiaries === 0) {
        // 속성·역할 대상이 없으면 점수를 주지 않는다. 기존 전체 대상 버프는 30%만 인정한다.
        points = buff.elements || buff.roles ? 0 : Math.round(buff.value * 0.3);
      } else {
        points = buff.value;
      }
      if (points <= 0) continue;
      if (buff.kind === 'mindscape') {
        mindscapeBuffPoints += points;
        const key = ch?.name ?? preset.characterId;
        const label = `${buff.mindscape ?? 1}돌 ${buff.name}`;
        const set = mindscapeApplied.get(key) ?? new Set<string>();
        set.add(label);
        mindscapeApplied.set(key, set);
      } else if (buff.kind === 'potential') {
        potentialBuffPoints += points;
        const key = ch?.name ?? preset.characterId;
        const label = `잠재력 ${buff.potential ?? 1}단계 ${buff.name}`;
        const set = potentialApplied.get(key) ?? new Set<string>();
        set.add(label);
        potentialApplied.set(key, set);
      } else {
        baseBuffPoints += points;
      }
    }
  }
  const buffProviderCount = presets.filter((p) => !!p && baseBuffsFor(p.characterId).length > 0).length;
  const buffCap = hasBuffs ? (buffProviderCount >= 2 ? 32 : 30) : 12;
  const buffScore = Math.min(buffCap, baseBuffPoints);
  const mindscapeBuffScore = Math.min(
    MINDSCAPE_BUFF_CAP,
    Math.round(mindscapeBuffPoints * MINDSCAPE_BUFF_SCALE),
  );
  const mindscapeNotes = [...mindscapeApplied.entries()].map(
    ([name, items]) => `${name} ${[...items].join(', ')}`,
  );
  const potentialBuffScore = Math.min(
    POTENTIAL_BUFF_CAP,
    Math.round(potentialBuffPoints * POTENTIAL_BUFF_SCALE),
  );
  const potentialNotes = [...potentialApplied.entries()].map(
    ([name, items]) => `${name} ${[...items].join(', ')}`,
  );

  // 디스크 세트의 파티 전체 버프 (diskTeamBuffs.ts).
  for (const provider of presets) {
    if (!provider) continue;
    const set4Id = provider.build.set4Id;
    if (!set4Id) continue;
    const diskBuff = DISK_TEAM_BUFFS[set4Id];
    if (!diskBuff) continue;
    const providerRole = characterById(provider.characterId)?.role ?? '';
    const includeConditional = provider.build.conditional !== false;
    for (const effect of diskBuff.effects) {
      if (effect.conditional && !includeConditional) continue;
      if (effect.wearerRole && effect.wearerRole !== providerRole) continue;
      for (const m of members) {
        if (!m.preset) continue;
        const memberRole = characterById(m.preset.characterId)?.role ?? '';
        if (!isDealerRole(memberRole)) continue;
        const entry = teamContrib.get(m.preset.id) ?? {
          effects: [],
          mods: [],
          names: new Set<string>(),
          baseNames: new Set<string>(),
          mindscapeNames: new Set<string>(),
          potentialNames: new Set<string>(),
        };
        entry.effects.push({ id: `disk-team-${set4Id}-${effect.stat}`, label: diskBuff.name, stat: effect.stat, value: effect.value });
        entry.names.add(`${diskBuff.name} (파티)`);
        entry.baseNames.add(`${diskBuff.name} (파티)`);
        teamContrib.set(m.preset.id, entry);
      }
    }
    const provided = providedBuffs.get(provider.id) ?? new Set<string>();
    provided.add(`${diskBuff.name} (파티)`);
    providedBuffs.set(provider.id, provided);
  }

  // W-엔진의 파티 전체 버프 (engineTeamBuffs.ts).
  // 장착 캐릭터가 파티에 있을 때 조건에 맞으면 모든 딜러에게 팀 버프를 적용한다.
  for (const provider of presets) {
    if (!provider) continue;
    const engineId = provider.build.engineId;
    if (!engineId) continue;
    const teamBuff = ENGINE_TEAM_BUFFS[engineId];
    if (!teamBuff) continue;
    const r = Math.max(1, Math.min(5, Math.round(provider.build.engineRank ?? 1)));
    const includeConditional = provider.build.conditional !== false;
    const providerCharacter = characterById(provider.characterId);
    const providerElement = providerCharacter?.element ?? '';
    for (const effect of teamBuff.effects) {
      if (effect.conditional && !includeConditional) continue;
      if (effect.elements && effect.elements.length > 0) {
        // 원소 한정: 제공 캐릭터 속성이 일치해야 발동 (간소화: 제공자 속성 기준)
        if (!effect.elements.includes(providerElement)) continue;
      }
      const value = effect.values[r - 1];
      if (value === undefined) continue;
      for (const m of members) {
        if (!m.preset) continue;
        if (effect.othersOnly && m.preset.id === provider.id) continue;
        const memberRole = characterById(m.preset.characterId)?.role ?? '';
        if (!isDealerRole(memberRole)) continue;
        // 원소 한정: 대상 캐릭터 속성이 일치해야 적용
        if (effect.elements && effect.elements.length > 0) {
          const memberElement = characterById(m.preset.characterId)?.element ?? '';
          if (!effect.elements.includes(memberElement)) continue;
        }
        const entry = teamContrib.get(m.preset.id) ?? {
          effects: [],
          mods: [],
          names: new Set<string>(),
          baseNames: new Set<string>(),
          mindscapeNames: new Set<string>(),
          potentialNames: new Set<string>(),
        };
        entry.effects.push({ id: `engine-team-${engineId}-${effect.stat}`, label: teamBuff.name, stat: effect.stat, value: Math.round(value) });
        entry.names.add(`${teamBuff.name} (파티)`);
        entry.baseNames.add(`${teamBuff.name} (파티)`);
        teamContrib.set(m.preset.id, entry);
      }
    }
    const provided = providedBuffs.get(provider.id) ?? new Set<string>();
    provided.add(`${teamBuff.name} (파티)`);
    providedBuffs.set(provider.id, provided);
  }

  // 팀 버프를 모두 합산한 딜러 피해 지수.
  for (const m of members) {
    const preset = m.preset;
    if (!preset) continue;
    const entry = teamContrib.get(preset.id);
    m.teamBuffNames = entry ? [...entry.names] : [];
    m.providedBuffNames = providedBuffs.get(preset.id) ? [...providedBuffs.get(preset.id)!] : [];
    m.teamBaseBuffNames = entry ? [...entry.baseNames] : [];
    m.teamMindscapeBuffNames = entry ? [...entry.mindscapeNames] : [];
    m.teamPotentialBuffNames = entry ? [...entry.potentialNames] : [];
    const memberRole = characterById(preset.characterId)?.role ?? '';
    if (m.damageRaw <= 0 || !isDealerRole(memberRole)) {
      m.teamDamageRaw = 0;
      m.teamGainPct = 0;
      continue;
    }
    if (!entry || (entry.effects.length === 0 && entry.mods.length === 0)) {
      m.teamDamageRaw = m.damageRaw;
      m.teamGainPct = 0;
      continue;
    }
    const modifiedBuild: PresetBuild = entry.effects.length
      ? { ...preset.build, buffs: [...(preset.build.buffs ?? []), ...entry.effects] }
      : preset.build;
    const modified = damageForBuild(modifiedBuild, memberRole, 952.8, mergeModsList(entry.mods));
    if (modified) {
      m.teamDamageRaw = modified.raw;
      m.teamGainPct = ((modified.raw - m.damageRaw) / m.damageRaw) * 100;
    } else {
      m.teamDamageRaw = m.damageRaw;
      m.teamGainPct = 0;
    }
  }
  const teamBaseDamageRaw = members.reduce((sum, m) => sum + m.damageRaw, 0);
  const teamDamageRaw = members.reduce((sum, m) => sum + m.teamDamageRaw, 0);
  const teamGainPct =
    teamBaseDamageRaw > 0 ? ((teamDamageRaw - teamBaseDamageRaw) / teamBaseDamageRaw) * 100 : 0;

  // 속성/진영 겹침 점수.
  let overlapPairs = 0;
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      const a = presets[i] ? characterById(presets[i]!.characterId) : null;
      const b = presets[j] ? characterById(presets[j]!.characterId) : null;
      if (!a || !b) continue;
      if (a.faction === b.faction || baseAttr(a.element) === baseAttr(b.element)) {
        overlapPairs += 1;
      }
    }
  }
  const overlapScore = Math.round((overlapPairs / 3) * 15);

  // 역할 구성 점수.
  const roles = members.map((m) => m.role);
  const hasDealer = roles.some((r) => ['강공', '명파', '이상', '단조'].includes(r));
  const hasStun = roles.some((r) => r === '격파');
  const hasSupport = roles.some((r) => r === '지원' || r === '방어');
  const dealerCount = roles.filter((r) => ['강공', '명파', '이상', '단조'].includes(r)).length;
  const stunCount = roles.filter((r) => r === '격파').length;
  const supportCount = roles.filter((r) => r === '지원' || r === '방어').length;
  const anomalyCount = roles.filter((r) => r === '이상').length;
  const ruptureCount = roles.filter((r) => r === '명파').length;
  let rolePoints = 15;
  // 신규 메타: 이상 2명 이상 + 지원.
  if (anomalyCount >= 2 && supportCount >= 1) {
    rolePoints = 15;
  } else if (anomalyCount >= 2) {
    rolePoints = 11;
  } else if (ruptureCount >= 1 && supportCount >= 1) {
    rolePoints = 14;
  } else if (dealerCount === 0) {
    rolePoints -= 8;
  } else if (dealerCount >= 3 && anomalyCount < 2) {
    rolePoints -= 8;
  } else if (dealerCount === 2) {
    rolePoints -= 3;
  }
  if (!(anomalyCount >= 2)) {
    if (stunCount === 0) rolePoints -= 4;
  }
  if (supportCount === 0 && !(anomalyCount >= 2)) rolePoints -= 4;
  if (dealerCount === 1 && stunCount === 1 && supportCount === 1) rolePoints = 15;
  const roleScore = Math.max(0, Math.min(15, rolePoints));

  // 파티 순서 점수. 슬롯 순서에 따라 효과가 달라지는 캐릭터의 조건 충족 여부로 계산한다.
  let orderPoints = 0;
  const orderNotes: string[] = [];
  for (let i = 0; i < presets.length; i++) {
    const preset = presets[i];
    if (!preset) continue;
    const ch = characterById(preset.characterId);
    if (!ch) continue;
    const rules = POSITIONAL_RULES.filter((r) => r.characterId === preset.characterId);
    for (const rule of rules) {
      let neighborIndex = rule.side === 'prev' ? i - 1 : i + 1;
      if (presets.length === 3) {
        neighborIndex = (neighborIndex + presets.length) % presets.length;
      }
      const neighborPreset = neighborIndex >= 0 && neighborIndex < presets.length ? presets[neighborIndex] : null;
      const neighborChar = neighborPreset ? characterById(neighborPreset.characterId) : null;
      if (!neighborPreset) {
        // 빈 슬롯: 가감 없음.
        continue;
      }
      if (ruleMatches(rule, neighborPreset ? { id: neighborPreset.characterId, role: neighborChar?.role ?? '' } : null)) {
        orderPoints += rule.weight;
        orderNotes.push(`${ch.name}: ${rule.label} 충족 (+${rule.weight})`);
      } else {
        orderPoints -= Math.round(rule.weight / 2);
        orderNotes.push(`${ch.name}: ${rule.label} 미충족 (-${Math.round(rule.weight / 2)})`);
      }
    }
  }
  const orderScore = Math.max(0, Math.min(30, orderPoints));

  // 피해 지수 점수. 딜러가 여러 명이면 중복 기여를 줄인다.
  const dealerDamages = members
    .filter((m) => m.damageRaw > 0)
    .map((m) => m.damageRaw)
    .sort((a, b) => b - a);
  // 딜러 수에 따라 중복 기여 가중치를 자동 조정한다.
  const weights = dealerDamages.length <= 1 ? [1] : dealerDamages.length === 2 ? [1, 0.6] : [1, 0.5, 0.25];
  const weightedDamage = dealerDamages.reduce((sum, d, i) => sum + d * (weights[i] ?? 0.15), 0);
  const damageCap = hasBuffs ? (dealerDamages.length >= 2 ? 18 : 20) : 30;
  const damageScoreCap = damageCap;
  const damageScore = Math.round(damageCap * (1 - Math.exp(-weightedDamage / DAMAGE_SCORE_SCALE)));

  const score = Math.max(
    0,
    Math.min(
      100,
      abilityScore + buffScore + mindscapeBuffScore + potentialBuffScore + overlapScore + orderScore + roleScore + damageScore,
    ),
  );

  const notes: string[] = [];
  notes.push(`추가 능력 ${activeCount}/3 발동`);
  if (buffScore > 0) notes.push(`받을 수 있는 팀 버프 ${buffScore}점`);
  if (mindscapeBuffScore > 0) notes.push(`돌파 파티 버프 ${mindscapeBuffScore}점`);
  if (potentialBuffScore > 0) notes.push(`잠재력 파티 버프 ${potentialBuffScore}점`);
  if (overlapPairs > 0) notes.push(`속성/진영 겹침 ${overlapPairs}쌍`);
  if (orderScore > 0) notes.push(`파티 순서 시너지 ${orderScore}점`);
  if (hasDealer && hasStun && hasSupport) notes.push('역할 구성 양호 (딜러·격파·지원)');
  if (weightedDamage > 0) notes.push(`피해 점수 반영 가중 합 ${Math.round(weightedDamage).toLocaleString('ko-KR')}`);
  for (const n of orderNotes) notes.push(n);
  if (teamBaseDamageRaw > 0 && Math.abs(teamGainPct) >= 0.005) {
    notes.push(
      `팀 버프 적용 후 피해 지수 ${teamGainPct > 0 ? '+' : ''}${teamGainPct.toFixed(2)}%`,
    );
  }

  return {
    score,
    abilityScore,
    buffScore,
    mindscapeBuffScore,
    potentialBuffScore,
    overlapScore,
    orderScore,
    roleScore,
    damageScore,
    damageScoreCap,
    teamBaseDamageRaw,
    teamDamageRaw,
    teamGainPct,
    activeCount,
    members,
    mindscapeNotes,
    potentialNotes,
    notes,
  };
}
