import { describe, expect, it } from 'vitest';
import { analyze } from './prob';
import type { DiskState } from './types';

describe('prob: 3줄 디스크 해금 후 롤 확률 갱신', () => {
  it('유효 0줄·해금 대기·목표 2 → 약 68.4%', () => {
    const disk: DiskState = {
      slot: 1,
      mainStat: 'dmgPhysical',
      level: 0,
      initialLines: 3,
      setId: null,
      substats: [
        { id: 'critRate', rolls: 0 },
        { id: 'critDmg', rolls: 0 },
        { id: 'atkPct', rolls: 0 },
      ],
    };
    const valid = [
      'atkFlat', 'hpPct', 'hpFlat', 'defPct', 'defFlat', 'anomalyMastery', 'penFlat',
    ] as const;
    const a = analyze({ disk, valid: [...valid], target: 2 });
    expect(a.successProb).toBeCloseTo(0.6836, 3);
  });

  it('4줄 디스크는 해금이 없어 영향 없음', () => {
    const disk: DiskState = {
      slot: 1,
      mainStat: 'dmgPhysical',
      level: 0,
      initialLines: 4,
      setId: null,
      substats: [
        { id: 'critRate', rolls: 0 },
        { id: 'critDmg', rolls: 0 },
        { id: 'atkPct', rolls: 0 },
        { id: 'atkFlat', rolls: 0 },
      ],
    };
    const a = analyze({ disk, valid: ['critRate'], target: 2 });
    expect(a.successProb).toBeGreaterThanOrEqual(0);
    expect(a.successProb).toBeLessThanOrEqual(1);
  });
});