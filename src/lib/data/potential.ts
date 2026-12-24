// 잠재력 영상(포텐셜) 데이터.
// 1단계에서 새 메커니즘이 열리고, 2~6단계는 같은 각성 효과의 수치가 오른다.
// 규칙: 여러 단계가 열려 있어도 "가장 높은 단계"의 값 하나만 적용한다. 단계별 값을 합산하지 않는다.
// 돌파(형상 시네마)와 달리 하위 단계 효과를 더하지 않는다.

import type { BuildStatId, PresetBuild } from '../types';
import type { PartyBuff, PartyBuffMods } from './partyBuffs';

export const POTENTIAL_MAX = 6;
/** 잠재력 파티 버프 점수의 상한. */
export const POTENTIAL_BUFF_CAP = 16;
/** 잠재력 파티 버프 원점수를 최종 점수에 반영하는 배율. */
export const POTENTIAL_BUFF_SCALE = 0.5;

/** 잠재력 영상이 있는 캐릭터. 2026-12-16 기준 3.4까지 확인분. */
export const POTENTIAL_AGENTS: Record<string, { note: string }> = {
  ellen: { note: '1단계 신규 기본 공격/핵심 패시브 확장, 2~6단계 잠재력 각성' },
  'soldier-11': { note: '1단계 기본 공격/특수 스킬 확장, 2~6단계 치명타 피해 증가' },
  grace: { note: '1단계 펄스/신규 스킬, 2~6단계 전기 피해 증가' },
  burnice: { note: '1단계 신규 스킬/연소 간격, 2~6단계 에너지 회복 비례 강화' },
  'zero-anby': { note: '1단계 기본 공격/추가 능력 확장, 2~6단계 아군 여진 피해 증가' },
  harumasa: { note: '1단계 신규 스킬, 2~6단계 공격력/전기 저항 무시 증가' },
  lycaon: { note: '1단계 핵심 패시브 확장, 2~6단계 충격력 증가' },
  jane: { note: '1단계 신규 스킬, 2~6단계 강타 치명타 피해 증가' },
  nekomata: { note: '1단계 신규 스킬/핵심 패시브, 2~6단계 치명타 피해 증가' },
  rina: { note: '1단계 신규 기본 공격, 2~6단계 관통률/아군 공격력·방어력 증가' },
  koleda: { note: '1단계 스킬 확장, 2~6단계 아군 치명타 피해/예리 피해 증가' },
  vivian: { note: '1단계 신규 스킬, 2~6단계 아군 피해/혼돈 피해 증가' },
  jufufu: { note: '1단계 핵심 패시브/추가 능력 확장, 2~6단계 연계·궁극기/그로기 강화' },
};

export function hasPotential(characterId?: string | null): boolean {
  return !!characterId && characterId in POTENTIAL_AGENTS;
}

export function clampPotential(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
  return Math.max(0, Math.min(POTENTIAL_MAX, n));
}

/** 2~6단계 전용 값. 선택한 단계 하나의 값만 돌려준다. 1단계 이하는 null. */
function tier(level: number, values: readonly [number, number, number, number, number]): number | null {
  if (level < 2) return null;
  const idx = Math.max(0, Math.min(4, Math.round(level) - 2));
  return values[idx];
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ''));

const ELEMENTS_EXCEPT_ICE = ['물리', '불', '전기', '에테르', '바람', '서리', '서슬', '현묵', '루멘', '요원'];
const NON_ARMORER_ROLES = ['강공', '격파', '이상', '지원', '방어', '명파'];

interface PotentialInput {
  characterId?: string;
  potential?: number;
  additionalAbility?: boolean;
  /** 최종 에너지 자동 회복. 번사 잠재력 계산에 쓴다. */
  energyRegen?: number;
}

/** 잠재력으로 생기는 캐릭터 자신의 스탯 변화. */
export function potentialSelfEffects(input: PotentialInput): { stats: Partial<Record<BuildStatId, number>>; notes: string[] } {
  const stats: Partial<Record<BuildStatId, number>> = {};
  const notes: string[] = [];
  const id = input.characterId;
  const p = clampPotential(input.potential);
  const aa = input.additionalAbility !== false;
  if (!id || p < 1) return { stats, notes };
  if (!(id in POTENTIAL_AGENTS)) return { stats, notes };
  const add = (stat: BuildStatId, value: number) => {
    stats[stat] = (stats[stat] ?? 0) + value;
  };

  switch (id) {
    case 'ellen': {
      if (p >= 1) notes.push('엘렌 잠재력 1단계: 추가 능력 조건 확장');
      const crit = tier(p, [16, 24, 32, 40, 48]);
      const ignore = tier(p, [3.3, 5, 6.7, 8.3, 10]);
      if (crit != null && ignore != null && aa) {
        add('critDmg', crit);
        notes.push(`엘렌 잠재력 ${p}단계: 치명타 피해 +${fmt(crit)}% (10중첩), 얼음 저항 무시 ${fmt(ignore)}%`);
      }
      break;
    }
    case 'soldier-11': {
      if (p >= 1) notes.push('「11호」 잠재력 1단계: 기본 공격·특수 스킬·연계/궁극기 확장');
      const crit = tier(p, [16, 24, 32, 40, 48]);
      if (crit != null && aa) {
        add('critDmg', crit);
        notes.push(`「11호」 잠재력 ${p}단계: 추가 능력 치명타 피해 +${fmt(crit)}%`);
      }
      break;
    }
    case 'grace': {
      if (p >= 1) notes.push('그레이스 잠재력 1단계: 펄스·신규 스킬·추가 능력 조건 확장');
      const dmg = tier(p, [10, 15, 20, 25, 30]);
      if (dmg != null) {
        add('elementDmg', dmg);
        notes.push(`그레이스 잠재력 ${p}단계: 전기 피해 +${fmt(dmg)}% (강화 전력)`);
      }
      break;
    }
    case 'burnice': {
      if (p >= 1) notes.push('버니스 잠재력 1단계: 신규 스킬·연소 간격 1.35초');
      const masteryStep = tier(p, [1, 1.3, 1.6, 2, 2.5]);
      const dmgStep = tier(p, [1, 1.25, 1.5, 1.75, 2]);
      if (masteryStep != null && dmgStep != null && input.energyRegen != null) {
        const extra = Math.max(0, input.energyRegen - 1.8);
        const steps = Math.floor(extra / 0.1 + 1e-6);
        const mastery = Math.min(25, steps * masteryStep);
        const dmg = Math.min(20, steps * dmgStep);
        if (mastery > 0) add('anomalyMastery', mastery);
        if (dmg > 0) add('dmgPct', dmg);
        notes.push(
          `버니스 잠재력 ${p}단계: 에너지 회복 ${input.energyRegen.toFixed(2)} 기준 이상 장악력 +${fmt(mastery)}, 피해 +${fmt(dmg)}%`,
        );
      }
      break;
    }
    case 'zero-anby': {
      if (p >= 1) notes.push('0호·엔비 잠재력 1단계: 기본 공격·회피·추가 공격 확장');
      const burst = tier(p, [34, 38, 42, 46, 50]);
      if (burst != null) notes.push(`0호·엔비 잠재력 ${p}단계: 아군 여진(추가 공격) 피해 +${fmt(burst)}% (은별 표식 대상)`);
      break;
    }
    case 'harumasa': {
      if (p >= 1) notes.push('하루마사 잠재력 1단계: 신규 스킬·핵심 패시브 확장');
      const atk = tier(p, [4, 6, 8, 10, 12]);
      const ignore = tier(p, [5, 7.5, 10, 12.5, 15]);
      if (atk != null && ignore != null) {
        add('atkPct', atk);
        notes.push(`하루마사 잠재력 ${p}단계: 공격력 +${fmt(atk)}%, 전기 저항 무시 ${fmt(ignore)}%`);
      }
      break;
    }
    case 'lycaon': {
      if (p >= 1) notes.push('리카온 잠재력 1단계: 얼음 제외 속성 피해 +30% (파티 시너지 반영)');
      const impact = tier(p, [5, 7.5, 10, 12.5, 15]);
      if (impact != null) {
        add('impactPct', impact);
        notes.push(`리카온 잠재력 ${p}단계: 밀착 포위 중 비출전 기본/대시/회피 반격 충격력 +${fmt(impact)}%`);
      }
      break;
    }
    case 'jane': {
      if (p >= 1) notes.push('제인 잠재력 1단계: 신규 기본/특수 스킬 확장');
      const crit = tier(p, [10, 15, 20, 25, 30]);
      if (crit != null) notes.push(`제인 잠재력 ${p}단계: 강타 치명타 피해 +${fmt(crit)}%`);
      break;
    }
    case 'nekomata': {
      if (p >= 1) notes.push('네코미야 잠재력 1단계: 퍼 에너지·신규 스킬·핵심 패시브 확장');
      const crit = tier(p, [20, 30, 40, 50, 60]);
      if (crit != null) {
        add('critDmg', crit);
        notes.push(`네코미야 잠재력 ${p}단계: 앞발 매복 상태 치명타 피해 +${fmt(crit)}%`);
      }
      break;
    }
    case 'rina': {
      if (p >= 1) notes.push('리나 잠재력 1단계: 신규 기본 공격 확장');
      if (p >= 2) {
        add('penRate', 1.6);
        notes.push(`리나 잠재력 ${p}단계: 관통률 +1.6%, 아군 공격력·방어력 증가(파티 시너지 반영)`);
      }
      break;
    }
    case 'koleda': {
      if (p >= 1) notes.push('콜레다 잠재력 1단계: 스킬 확장·노 높은 불씨 강화');
      const crit = tier(p, [11, 17, 23, 29, 35]);
      const sharply = tier(p, [4, 6, 8, 10, 12]);
      if (crit != null && sharply != null) {
        notes.push(`콜레다 잠재력 ${p}단계: 아군 비단조 치명타 피해 +${fmt(crit)}%, 단조 예리 피해 +${fmt(sharply)}%`);
      }
      break;
    }
    case 'vivian': {
      if (p >= 1) notes.push('비비안 잠재력 1단계: 신규 특수 스킬·핵심 패시브 확장');
      const mastery = tier(p, [2, 3, 4, 5, 6]);
      const abloom = tier(p, [20, 31, 42, 53, 65]);
      if (mastery != null && abloom != null) {
        add('anomalyMastery', mastery * 3);
        notes.push(
          `비비안 잠재력 ${p}단계: 이상 장악력 +${fmt(mastery * 3)} (3중첩), 난개 피해 배율 +${fmt(abloom)}%, 아군 피해/혼돈 강화`,
        );
      }
      break;
    }
    case 'jufufu': {
      if (p >= 1) notes.push('귤복복 잠재력 1단계: 공격력 비례 충격력·에너지 회복·추가 능력 그로기 배율 확장');
      const chain = tier(p, [3, 4.75, 6.5, 8.25, 10]);
      const ult = tier(p, [8, 12.25, 16.5, 20.75, 25]);
      const daze = tier(p, [16, 24.5, 33, 41.5, 50]);
      if (chain != null && ult != null && daze != null) {
        notes.push(
          `귤복복 잠재력 ${p}단계: 호랑이 포효 중 연계 피해 +${fmt(chain)}% / 궁극기 피해 +${fmt(ult)}%, 호위 그로기 +${fmt(daze)}%`,
        );
      }
      break;
    }
    default:
      break;
  }
  return { stats, notes };
}

/** 잠재력으로 생기는 자신의 피해 계산용 수정치(적 저항 무시 등). */
export function potentialSelfMods(
  characterId: string | undefined,
  potential: number | undefined,
  additionalAbility = true,
): PartyBuffMods {
  const mods: PartyBuffMods = {};
  const p = clampPotential(potential);
  if (!characterId || p < 2) return mods;
  if (characterId === 'ellen' && additionalAbility) {
    const ignore = tier(p, [3.3, 5, 6.7, 8.3, 10]);
    if (ignore != null) mods.resIgnorePct = ignore;
  }
  if (characterId === 'harumasa') {
    const ignore = tier(p, [5, 7.5, 10, 12.5, 15]);
    if (ignore != null) mods.resIgnorePct = ignore;
  }
  return mods;
}

/** 잠재력으로 생기는 파티 버프. 현재 잠재력 단계의 효과만 반환한다. */
export function potentialPartyBuffs(
  characterId: string,
  potential: number | undefined,
  opts: { additionalAbility?: boolean; penRate?: number } = {},
): PartyBuff[] {
  const p = clampPotential(potential);
  if (p < 1 || !(characterId in POTENTIAL_AGENTS)) return [];
  const aa = opts.additionalAbility !== false;
  const buffs: PartyBuff[] = [];
  const add = (buff: Omit<PartyBuff, 'kind' | 'potential'>) => {
    buffs.push({ ...buff, kind: 'potential', potential: p });
  };

  switch (characterId) {
    case 'lycaon': {
      // 1단계 핵심 패시브 확장: 적이 얼음 외 속성 피해를 30% 더 받는다.
      add({
        name: '얼음 제외 속성 피해 +30%',
        gate: { type: 'none' },
        value: 18,
        stats: ['universal'],
        elements: ELEMENTS_EXCEPT_ICE,
        mods: { receivedIncreasePct: 30 },
        note: '잠재력 1단계 핵심 패시브 확장',
      });
      break;
    }
    case 'zero-anby': {
      const burst = tier(p, [34, 38, 42, 46, 50]);
      if (burst != null && aa) {
        add({
          name: `아군 여진 피해 +${fmt(burst)}%`,
          gate: {
            type: 'or',
            gates: [
              { type: 'roles', roles: ['격파', '지원'] },
              { type: 'attribute' },
              { type: 'faction' },
            ],
          },
          value: Math.round(burst * 0.5),
          stats: ['universal'],
          note: '잠재력: 은이 별표 표식 적 대상, 추가 능력 발동 시',
        });
      }
      break;
    }
    case 'rina': {
      const atkPer = tier(p, [3, 4.2, 5.5, 6.7, 8]);
      const defPer = tier(p, [2.5, 3.5, 4.5, 5.5, 6.5]);
      if (atkPer != null && defPer != null) {
        const pen = Math.max(0, opts.penRate ?? 0);
        const atkFlat = Math.min(576, Math.round(pen * atkPer));
        const defFlat = Math.min(468, Math.round(pen * defPer));
        if (atkFlat > 0 || defFlat > 0) {
          add({
            name: `아군 공격력 +${atkFlat} / 방어력 +${defFlat}`,
            gate: { type: 'none' },
            value: 14,
            stats: ['universal'],
            effects: { atkFlat, defFlat },
            note: `잠재력 ${p}단계: 리나 관통률 ${fmt(pen)}% 기준 (상한 576/468)`,
          });
        }
      }
      break;
    }
    case 'koleda': {
      const crit = tier(p, [11, 17, 23, 29, 35]);
      const laceration = tier(p, [4, 6, 8, 10, 12]);
      if (crit != null && laceration != null) {
        add({
          name: `비단조 아군 치명타 피해 +${fmt(crit)}%`,
          gate: { type: 'none' },
          value: Math.round(crit * 0.5),
          stats: ['universal'],
          roles: NON_ARMORER_ROLES,
          effects: { critDmg: crit },
          note: `잠재력 ${p}단계`,
        });
        add({
          name: `단조 아군 예리 피해 +${fmt(laceration)}%`,
          gate: { type: 'none' },
          value: laceration,
          stats: ['universal'],
          roles: ['단조'],
          effects: { sharpDmgPct: laceration },
          note: `잠재력 ${p}단계`,
        });
      }
      break;
    }
    case 'vivian': {
      const mastery = tier(p, [2, 3, 4, 5, 6]);
      if (mastery != null) {
        add({
          name: '아군 전체 피해 +21%',
          gate: { type: 'none' },
          value: 16,
          stats: ['universal'],
          effects: { dmgPct: 21 },
          note: `잠재력 ${p}단계: 페더블룸 3중첩 기준`,
        });
        add({
          name: '아군 혼돈 피해 +15%',
          gate: { type: 'none' },
          value: 10,
          stats: ['anomaly'],
          mods: { disorderDmgMultPct: 15 },
          note: `잠재력 ${p}단계`,
        });
      }
      break;
    }
    case 'jufufu': {
      if (aa) {
        add({
          name: '그로기 피해 배율 +20%',
          gate: { type: 'roles', roles: ['강공', '명파'] },
          value: 12,
          stats: ['universal'],
          mods: { stunDmgPct: 20 },
          note: '잠재력 1단계 추가 능력 확장: 호랑이 포효 중 적중',
        });
      }
      const chain = tier(p, [3, 4.75, 6.5, 8.25, 10]);
      const ult = tier(p, [8, 12.25, 16.5, 20.75, 25]);
      if (chain != null && ult != null) {
        add({
          name: `연계 피해 +${fmt(chain)}% / 궁극기 피해 +${fmt(ult)}%`,
          gate: { type: 'none' },
          value: Math.round((8 + chain + ult) * 0.4),
          stats: ['universal'],
          note: `잠재력 ${p}단계: 호랑이 포효 중 최종 피해`,
        });
      }
      break;
    }
    default:
      break;
  }
  return buffs;
}

/** 프리셋 빌드의 잠재력 단계. */
export function potentialOfBuild(build: PresetBuild | null | undefined): number {
  return clampPotential(build?.potential);
}
