// W-엔진의 파티 전체 버프(팀 DMG/ATK/CRIT 등). enginePassives.ts는 장착 캐릭터 자신에게만
// 적용되는 패시브를 담고, 이 파일은 파티 전체에 적용되는 효과를 담는다.
// values 배열은 재련 1~5단계(R1~R5) 값이다. conditional이 true면 조건부 효과로 간주한다.

import type { BuildStatId } from '../types';

export interface EngineTeamBuffEffect {
  stat: BuildStatId;
  /** 재련 1~5단계 값. */
  values: number[];
  /** 조건부 효과 여부 (false면 항상 적용). */
  conditional: boolean;
  /** 적용 대상이 'all other members' (장착자 제외) 인 경우 true. */
  othersOnly?: boolean;
  /** 원소 한정 (있으면 해당 원소 캐릭터에게만 적용). */
  elements?: string[];
}

export interface EngineTeamBuff {
  name: string;
  effects: EngineTeamBuffEffect[];
}

export const ENGINE_TEAM_BUFFS: Record<string, EngineTeamBuff> = {
  // S급 서포트
  '14121': { name: 'Weeping Cradle', effects: [{ stat: 'dmgPct', values: [20, 25, 30, 35, 40], conditional: true }] },
  '14131': { name: 'Elegant Vanity', effects: [{ stat: 'dmgPct', values: [20, 22, 25, 27, 32], conditional: true }] },
  '14145': { name: 'Dreamlit Hearth', effects: [{ stat: 'dmgPct', values: [25, 29, 32, 36, 40], conditional: true }, { stat: 'hpPct', values: [15, 17, 20, 22, 24], conditional: true }] },
  '14149': { name: 'Thoughtbop', effects: [{ stat: 'dmgPct', values: [25, 29, 32, 36, 40], conditional: true }, { stat: 'atkPct', values: [10, 11, 13, 14, 16], conditional: true }] },
  '14141': { name: 'Metanukimorphosis', effects: [{ stat: 'anomalyProficiency', values: [60, 69, 78, 87, 96], conditional: true }] },
  // S급 타 클래스
  '14134': { name: 'Half-Sugar Bunny', effects: [{ stat: 'atkPct', values: [10, 11, 13, 14, 16], conditional: false }, { stat: 'hpPct', values: [10, 11, 13, 14, 16], conditional: false }, { stat: 'critDmg', values: [30, 34, 39, 43, 48], conditional: true }] },
  '14107': { name: 'Tusks of Fury', effects: [{ stat: 'dmgPct', values: [18, 22, 27, 31, 36], conditional: true }, { stat: 'dazePct', values: [12, 14, 18, 21, 24], conditional: true }] },
  '14166': { name: 'Iridescent Starsong', effects: [{ stat: 'lacerationPct', values: [15, 17, 20, 22, 24], conditional: true }, { stat: 'dmgPct', values: [17, 20, 23, 25, 27], conditional: true }] },
  '14157': { name: 'Chief Sidekick', effects: [{ stat: 'dmgPct', values: [25, 29, 32, 36, 40], conditional: true }] },
  '14162': { name: 'Crimson Moon Casket', effects: [{ stat: 'dmgPct', values: [20, 23, 26, 29, 32], conditional: true, othersOnly: true, elements: ['바람'] }] },
  '14151': { name: 'Neon Fantasies', effects: [{ stat: 'dmgPct', values: [30, 34, 39, 43, 48], conditional: true, elements: ['에테르'] }] },
  '14139': { name: 'Roaring Fur-nace', effects: [{ stat: 'dmgPct', values: [20, 23, 26, 29, 32], conditional: true, elements: ['불'] }] },
  '14125': { name: 'Ice-Jade Teapot', effects: [{ stat: 'dmgPct', values: [20, 23, 26, 29, 32], conditional: true }] },
  '14148': { name: 'Yesterday Calls', effects: [{ stat: 'critDmg', values: [30, 34, 39, 43, 48], conditional: true, elements: ['물리'] }] },
  '14116': { name: 'Blazing Laurel', effects: [{ stat: 'critDmg', values: [30, 34, 39, 43, 48], conditional: true, elements: ['얼음', '불'] }] },
  '14158': { name: 'Ode of Resurrected Wings', effects: [{ stat: 'dmgPct', values: [30, 34, 39, 43, 48], conditional: true }] },
  '14156': { name: 'Joyau Dore', effects: [{ stat: 'anomalyProficiency', values: [60, 69, 78, 87, 96], conditional: true, elements: ['바람'] }] },
  '14167': { name: 'Lost Pearl of the Ocean Heart', effects: [{ stat: 'dmgPct', values: [24, 27.6, 31.2, 34.8, 38.4], conditional: true }, { stat: 'critDmg', values: [30, 34.5, 39, 43.5, 48], conditional: true }] },
  // A급
  '13113': { name: 'Bashful Demon', effects: [{ stat: 'atkPct', values: [8, 9, 10, 11, 12.8], conditional: true, elements: ['얼음'] }] },
  '13115': { name: 'Kaboom the Cannon', effects: [{ stat: 'atkPct', values: [10, 11, 13, 14, 16], conditional: true }] },
  '13103': { name: 'The Vault', effects: [{ stat: 'dmgPct', values: [15, 17, 20, 22, 24], conditional: true, elements: ['에테르'] }] },
  '14002': { name: 'Unfettered Game Ball', effects: [{ stat: 'critRate', values: [12, 14, 16, 18, 20], conditional: true }] },
  // B급
  '12004': { name: '[Reverb] Mark I', effects: [{ stat: 'impactPct', values: [8, 9, 10, 11, 12], conditional: true }] },
  '12005': { name: '[Reverb] Mark II', effects: [{ stat: 'anomalyMastery', values: [10, 11, 13, 14, 16], conditional: true }, { stat: 'anomalyProficiency', values: [10, 11, 13, 14, 16], conditional: true }] },
  '12006': { name: '[Reverb] Mark III', effects: [{ stat: 'atkPct', values: [8, 9, 10, 11, 12], conditional: true }] },
};