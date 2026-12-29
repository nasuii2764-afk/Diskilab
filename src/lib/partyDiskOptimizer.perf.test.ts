import { describe, expect, it } from 'vitest';
import { defaultBuild } from './build';
import {
  generateMemberCandidates,
  runPartyDiskSearch,
  iterativeOptimize,
  calcPartyDamage,
  estimatePartyCombos,
} from './partyDiskOptimizer';
import type { PartyMemberInput } from './partyDiskOptimizer';

function makeMember(index: number, charId: string): PartyMemberInput {
  return {
    index: index as 0 | 1 | 2,
    characterId: charId,
    role: '강공',
    build: defaultBuild(charId),
    myDisks: [],
    guide: { four: [], two: [], mains: { 4: [], 5: [], 6: [] }, targets: [], validSubstats: [], notes: '', name: '', className: '', targetText: '', id: '' } as any,
    enemyDef: 952.8,
  };
}

describe('partyDiskOptimizer perf', () => {
  it('calcPartyDamage cost baseline', () => {
    const builds = [defaultBuild('nekomata'), defaultBuild('miyabi'), defaultBuild('anby')];
    const ids = ['nekomata', 'miyabi', 'anby'];
    const N = 50;
    const start = performance.now();
    for (let i = 0; i < N; i++) calcPartyDamage(builds, ids, 952.8);
    const msPerCall = (performance.now() - start) / N;
    console.log(`calcPartyDamage: ${msPerCall.toFixed(3)}ms/call`);
    expect(msPerCall).toBeLessThan(5); // sanity bound
  });

  it('runPartyDiskSearch with 3x1 candidates completes', async () => {
    const cand = {
      memberIndex: 0 as const, characterId: 'anby', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: [], singleDamage: 0,
    };
    const members = [makeMember(0, 'anby'), makeMember(1, 'anby'), makeMember(2, 'anby')];
    const start = performance.now();
    const result = await runPartyDiskSearch(members, [[cand], [cand], [cand]], {
      mode: 'fast', k: 1, timeLimitMs: 10000,
    });
    const elapsed = performance.now() - start;
    console.log(`3x1 search: ${elapsed.toFixed(1)}ms, evaluated=${result.evaluated}`);
    expect(result.completed).toBe(true);
    expect(result.evaluated).toBe(1);
  });

  it('cancellation stops early', async () => {
    // Use larger candidate sets to ensure cancellation triggers.
    const makeCand = (i: number) => ({
      memberIndex: 0 as const, characterId: 'anby', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: [`d-${i}`], singleDamage: i,
    });
    const cands = Array.from({ length: 100 }, (_, i) => makeCand(i));
    const members = [makeMember(0, 'anby'), makeMember(1, 'anby'), makeMember(2, 'anby')];

    let cancelled = false;
    const cancelAfter = 50; // cancel after 50ms
    setTimeout(() => { cancelled = true; }, cancelAfter);

    const start = performance.now();
    const result = await runPartyDiskSearch(members, [cands, cands, cands], {
      mode: 'fast', k: 100, timeLimitMs: 60000,
      shouldCancel: () => cancelled,
      chunkSize: 10,
    });
    const elapsed = performance.now() - start;
    console.log(`cancelled search: ${elapsed.toFixed(1)}ms, evaluated=${result.evaluated}/${result.total}, cancelled=${result.cancelled}`);
    expect(result.cancelled).toBe(true);
    expect(result.evaluated).toBeLessThan(result.total);
  });

  it('time limit stops early', async () => {
    const makeCand = (i: number) => ({
      memberIndex: 0 as const, characterId: 'anby', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: [`d-${i}`], singleDamage: i,
    });
    const cands = Array.from({ length: 200 }, (_, i) => makeCand(i));
    const members = [makeMember(0, 'anby'), makeMember(1, 'anby'), makeMember(2, 'anby')];

    const start = performance.now();
    const result = await runPartyDiskSearch(members, [cands, cands, cands], {
      mode: 'fast', k: 200, timeLimitMs: 200, // 200ms limit
      chunkSize: 10,
    });
    const elapsed = performance.now() - start;
    console.log(`time-limited search: ${elapsed.toFixed(1)}ms, evaluated=${result.evaluated}/${result.total}, completed=${result.completed}`);
    expect(result.completed).toBe(false);
    expect(elapsed).toBeLessThan(5000); // should not hang
  });

  it('estimatePartyCombos accuracy', () => {
    const est = estimatePartyCombos([20, 20, 20]);
    console.log(`estimate 20^3: total=${est.total}, estimatedMs=${est.estimatedMs.toFixed(0)}`);
    expect(est.total).toBe(8000);
  });

  it('iterativeOptimize completes on small sets', async () => {
    const makeCand = (i: number) => ({
      memberIndex: 0 as const, characterId: 'anby', role: '강공',
      build: defaultBuild('anby'), disks: [], diskIds: [`d-${i}`], singleDamage: i,
    });
    const cands = Array.from({ length: 5 }, (_, i) => makeCand(i));
    const members = [makeMember(0, 'anby'), makeMember(1, 'anby'), makeMember(2, 'anby')];
    const start = performance.now();
    const result = await iterativeOptimize(members, [cands, cands, cands], { maxIterations: 2 });
    const elapsed = performance.now() - start;
    console.log(`iterativeOptimize 5^3 x2: ${elapsed.toFixed(1)}ms, iterations=${result.iterations}`);
    expect(result.combo).not.toBeNull();
  });
});
