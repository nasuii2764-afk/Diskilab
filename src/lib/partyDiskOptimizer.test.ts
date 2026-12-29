import { describe, expect, it } from 'vitest';
import { defaultBuild } from './build';
import { calcPartyDamage, hasDiskOverlap, runPartyDiskSearch, iterativeOptimize } from './partyDiskOptimizer';
import type { CandidateBuild } from './partyDiskOptimizer';

describe('partyDiskOptimizer', () => {
  it('calcPartyDamage returns a number for a 3-dealer party', () => {
    const builds = [defaultBuild('nekomata'), defaultBuild('miyabi'), defaultBuild('anby')];
    const ids = ['nekomata', 'miyabi', 'anby'];
    const result = calcPartyDamage(builds, ids, 952.8);
    expect(typeof result).toBe('number');
    expect(result).toBeGreaterThanOrEqual(0);
  });

  it('hasDiskOverlap detects shared disk ids', () => {
    const a: CandidateBuild = {
      memberIndex: 0, characterId: 'a', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: ['disk-1', 'disk-2'], singleDamage: 0,
    };
    const b: CandidateBuild = {
      memberIndex: 1, characterId: 'b', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: ['disk-3', 'disk-4'], singleDamage: 0,
    };
    const c: CandidateBuild = {
      memberIndex: 2, characterId: 'c', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: ['disk-1', 'disk-5'], singleDamage: 0,
    };
    expect(hasDiskOverlap([a, b])).toBe(false);
    expect(hasDiskOverlap([a, b, c])).toBe(true);
  });

  it('runPartyDiskSearch runs on 3 members with single candidate each', async () => {
    const cand: CandidateBuild = {
      memberIndex: 0, characterId: 'anby', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: [], singleDamage: 0,
    };
    const result = await runPartyDiskSearch(
      [
        { index: 0, characterId: 'anby', role: '강공', build: defaultBuild('anby'), myDisks: [], guide: {} as any, enemyDef: 952.8 },
        { index: 1, characterId: 'anby', role: '강공', build: defaultBuild('anby'), myDisks: [], guide: {} as any, enemyDef: 952.8 },
        { index: 2, characterId: 'anby', role: '강공', build: defaultBuild('anby'), myDisks: [], guide: {} as any, enemyDef: 952.8 },
      ],
      [[cand], [cand], [cand]],
      { mode: 'fast', k: 1, timeLimitMs: 10000 },
    );
    expect(result.evaluated).toBe(1);
    expect(result.best).not.toBeNull();
    expect(result.completed).toBe(true);
  });

  it('iterativeOptimize returns a combo', async () => {
    const cand: CandidateBuild = {
      memberIndex: 0, characterId: 'anby', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: [], singleDamage: 0,
    };
    const result = await iterativeOptimize(
      [
        { index: 0, characterId: 'anby', role: '강공', build: defaultBuild('anby'), myDisks: [], guide: {} as any, enemyDef: 952.8 },
        { index: 1, characterId: 'anby', role: '강공', build: defaultBuild('anby'), myDisks: [], guide: {} as any, enemyDef: 952.8 },
        { index: 2, characterId: 'anby', role: '강공', build: defaultBuild('anby'), myDisks: [], guide: {} as any, enemyDef: 952.8 },
      ],
      [[cand], [cand], [cand]],
      { maxIterations: 3 },
    );
    expect(result.combo).not.toBeNull();
    expect(result.iterations).toBeGreaterThanOrEqual(1);
  });
});
