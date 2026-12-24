// 디스크 세트의 파티 전체 버프. discSetEffects.ts는 착용 캐릭터 자신에게 적용되는 스탯만 담고,
// 이 파일은 파티 전체에 적용되는 효과를 담는다.
// 조건부 효과(역할/트리거)는 conditional로 표시한다.

import type { BuildStatId } from '../types';

export interface DiskTeamBuffEffect {
  stat: BuildStatId;
  value: number;
  /** 착용 캐릭터 역할 조건 (없으면 무관). */
  wearerRole?: string;
  /** 조건부 효과 여부. */
  conditional: boolean;
}

export interface DiskTeamBuff {
  name: string;
  effects: DiskTeamBuffEffect[];
}

export const DISK_TEAM_BUFFS: Record<string, DiskTeamBuff> = {
  '31600': { name: '스윙 재즈', effects: [{ stat: 'dmgPct', value: 15, conditional: true }] },
  '31900': { name: '원시 펑크', effects: [{ stat: 'dmgPct', value: 15, conditional: true }] },
  '32800': { name: '고요 속의 별', effects: [{ stat: 'dmgPct', value: 8, conditional: true }] }, // max 3 stacks (24%) but simplified to 1 stack
  '33200': { name: '산림의 왕', effects: [{ stat: 'critDmg', value: 15, conditional: true, wearerRole: '격파' }] },
  '33400': { name: '달빛 기사의 칭송', effects: [{ stat: 'dmgPct', value: 18, conditional: true, wearerRole: '지원' }] },
  '33700': { name: '이상한 나라의 눈토끼', effects: [{ stat: 'dmgPct', value: 6, conditional: true, wearerRole: '방어' }] }, // max 3 stacks (18%) simplified
  '34400': { name: '붉은 날개의 야상곡', effects: [{ stat: 'sharpDmgPct', value: 8, conditional: true, wearerRole: '격파' }] },
};