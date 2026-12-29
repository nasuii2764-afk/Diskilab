import { describe, expect, it } from 'vitest';
import { draftBuild, statsForBuild, type MyDisk } from './account';
import { findSetEffect } from './build';
import { damageForBuild, myDiskState, townDamageForBuild } from './diskCompare';
import {
  PER_COMBO_MS,
  chooseDiskSearchGroupPlan,
  chooseDiskSearchPlan,
  prepareDiskSearch,
  prepareDiskSearchGroup,
  runDiskSearch,
  runDiskSearchGroup,
  type DiskSearchResult,
  type DiskSearchSetup,
} from './diskSearch';
import { evaluateGuideTargets } from './fillOptimizer';
import type { CharacterGuide, GuideTarget } from './guideCatalog';
import type { DiskState, MainStatId, PresetBuild, SubstatEntry, SubstatId } from './types';

const SET4_NAME = '딱따구리 일렉트로';
const SET2_NAME = '자유의 블루스';
const SET4 = findSetEffect(SET4_NAME)!.id;
const SET2 = findSetEffect(SET2_NAME)!.id;

let seq = 0;
function mkDisk(
  slot: number,
  setId: string,
  mainStat: MainStatId,
  substats: SubstatEntry[],
  id?: string,
): MyDisk {
  seq += 1;
  return {
    id: id ?? `d${seq}`,
    name: null,
    slot,
    setId,
    mainStat,
    level: 15,
    initialLines: 4,
    substats,
    source: 'manual',
    createdAt: seq,
  };
}

function subs(...pairs: [SubstatEntry['id'], number][]): SubstatEntry[] {
  return pairs.map(([id, rolls]) => ({ id, rolls }));
}

function guideFor(targets: GuideTarget[], over: Partial<CharacterGuide> = {}): CharacterGuide {
  return {
    id: 'miyabi',
    name: '미야비',
    className: '이상',
    four: [SET4_NAME],
    two: [SET2_NAME],
    mains: { 4: [], 5: [], 6: [] },
    targets,
    targetText: '',
    validSubstats: ['critRate', 'critDmg', 'atkPct', 'atkFlat'],
    notes: '',
    ...over,
  };
}

/** 슬롯 1~3은 고정, 4·5·6번은 각각 2개씩 → 8가지 조합. */
function miyabiDisks(): MyDisk[] {
  return [
    mkDisk(1, SET4, 'hpFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['atkFlat', 0])),
    mkDisk(2, SET4, 'atkFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['penFlat', 0])),
    mkDisk(3, SET4, 'defFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0])),
    mkDisk(4, SET4, 'critRate', subs(['critDmg', 4], ['atkPct', 1], ['atkFlat', 0], ['hpFlat', 0]), 's4-a'),
    mkDisk(4, SET4, 'critRate', subs(['critDmg', 0], ['atkPct', 4], ['atkFlat', 1], ['hpFlat', 0]), 's4-b'),
    mkDisk(5, SET2, 'dmgIce', subs(['critRate', 4], ['critDmg', 0], ['atkPct', 1], ['hpFlat', 0]), 's5-a'),
    mkDisk(5, SET2, 'dmgIce', subs(['critRate', 0], ['critDmg', 4], ['atkFlat', 1], ['hpFlat', 0]), 's5-b'),
    mkDisk(6, SET2, 'atkPct', subs(['critRate', 4], ['critDmg', 0], ['atkFlat', 1], ['hpFlat', 0]), 's6-a'),
    mkDisk(6, SET2, 'atkPct', subs(['critRate', 0], ['critDmg', 4], ['atkFlat', 1], ['hpFlat', 0]), 's6-b'),
  ];
}

/**
 * 6번 슬롯(atkPct) 4개: t6-a > {t6-tie-a = t6-tie-b} > t6-b.
 * 동점 두 개는 hpPct 0롤·defPct 0롤만 다르고 피해 계산에 쓰이지 않아 성능이 같다.
 * 5번 슬롯(dmgIce)은 2개 → 0%에서 2×4 = 8가지 조합.
 */
function tieDisks(): MyDisk[] {
  return [
    mkDisk(1, SET4, 'hpFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['atkFlat', 0])),
    mkDisk(2, SET4, 'atkFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['penFlat', 0])),
    mkDisk(3, SET4, 'defFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0])),
    mkDisk(4, SET4, 'critRate', subs(['critDmg', 3], ['atkPct', 2], ['atkFlat', 0], ['hpFlat', 0])),
    mkDisk(5, SET2, 'dmgIce', subs(['critRate', 4], ['critDmg', 0], ['atkPct', 1], ['hpFlat', 0]), 't5-a'),
    mkDisk(5, SET2, 'dmgIce', subs(['critRate', 0], ['critDmg', 4], ['atkPct', 1], ['hpFlat', 0]), 't5-b'),
    mkDisk(6, SET2, 'atkPct', subs(['critRate', 4], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0]), 't6-a'),
    mkDisk(6, SET2, 'atkPct', subs(['critRate', 1], ['critDmg', 4], ['atkPct', 1], ['hpPct', 0]), 't6-tie-a'),
    mkDisk(6, SET2, 'atkPct', subs(['critRate', 1], ['critDmg', 4], ['atkPct', 1], ['defPct', 0]), 't6-tie-b'),
    mkDisk(6, SET2, 'atkPct', subs(['critRate', 0], ['critDmg', 0], ['atkPct', 0], ['hpPct', 5]), 't6-b'),
  ];
}

/** 6번 슬롯에 같은 주옵션·4개 부옵션의 롤 분배 20가지를 둔다. 서로 열등하지 않다. */
function twentyVariantDisks(): MyDisk[] {
  const disks: MyDisk[] = [
    mkDisk(1, SET4, 'hpFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0])),
    mkDisk(2, SET4, 'atkFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['penFlat', 0])),
    mkDisk(3, SET4, 'defFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0])),
    mkDisk(4, SET4, 'critRate', subs(['critDmg', 3], ['atkPct', 2], ['atkFlat', 0], ['hpFlat', 0])),
    mkDisk(5, SET2, 'dmgIce', subs(['critRate', 3], ['critDmg', 2], ['atkPct', 0], ['hpFlat', 0])),
  ];
  const stats: SubstatId[] = ['critRate', 'critDmg', 'atkFlat', 'hpPct'];
  let count = 0;
  for (let a = 0; a <= 5 && count < 20; a += 1) {
    for (let b = 0; b + a <= 5 && count < 20; b += 1) {
      for (let c = 0; c + b + a <= 5 && count < 20; c += 1) {
        const d = 5 - a - b - c;
        disks.push(
          mkDisk(
            6,
            SET2,
            'atkPct',
            subs([stats[0], a], [stats[1], b], [stats[2], c], [stats[3], d]),
            `v6-${count}`,
          ),
        );
        count += 1;
      }
    }
  }
  return disks;
}

/** 6슬롯 모두 4가지 변형 → 4^6 = 4,096가지 조합. */
function manyComboDisks(): MyDisk[] {
  const mains: Record<number, { setId: string; main: MainStatId }> = {
    1: { setId: SET4, main: 'hpFlat' },
    2: { setId: SET4, main: 'atkFlat' },
    3: { setId: SET4, main: 'defFlat' },
    4: { setId: SET4, main: 'critRate' },
    5: { setId: SET2, main: 'dmgIce' },
    6: { setId: SET2, main: 'energyRegenPct' },
  };
  const pool: SubstatId[] = ['critRate', 'critDmg', 'atkPct', 'atkFlat', 'hpPct', 'defPct'];
  const patterns = [
    [5, 0, 0, 0],
    [0, 5, 0, 0],
    [0, 0, 5, 0],
    [0, 0, 0, 5],
  ];
  const disks: MyDisk[] = [];
  for (let slot = 1; slot <= 6; slot += 1) {
    const { setId, main } = mains[slot];
    const ids = pool.filter((id) => id !== main).slice(0, 4);
    patterns.forEach((pattern, i) => {
      disks.push(
        mkDisk(
          slot,
          setId,
          main,
          ids.map((id, k) => ({ id, rolls: pattern[k] })),
          `many-${slot}-${i}`,
        ),
      );
    });
  }
  return disks;
}

function baseSetup(over: Partial<DiskSearchSetup> = {}): DiskSearchSetup {
  return {
    baseBuild: draftBuild('miyabi'),
    myDisks: miyabiDisks(),
    guide: guideFor([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }]),
    fourName: SET4_NAME,
    twoName: SET2_NAME,
    characterRole: '이상',
    enemyDef: 952.8,
    ...over,
  };
}

interface BruteCombo {
  ids: string[];
  raw: number;
  deficit: number;
  excess: number;
  met: boolean;
  atk: number;
}

function bruteForce(
  baseBuild: PresetBuild,
  disks: MyDisk[],
  role: string,
  targets: GuideTarget[],
  enemyDef = 952.8,
): BruteCombo[] {
  const bySlot = new Map<number, MyDisk[]>();
  for (const disk of disks) bySlot.set(disk.slot, [...(bySlot.get(disk.slot) ?? []), disk]);
  const out: BruteCombo[] = [];
  const chosen: MyDisk[] = [];
  const walk = (slot: number) => {
    if (slot === 7) {
      const build: PresetBuild = { ...baseBuild, disks: chosen.map((d) => myDiskState(d)) };
      const stats = statsForBuild(build);
      const ev = evaluateGuideTargets(targets, stats.townBase);
      out.push({
        ids: chosen.map((d) => d.id),
        raw: townDamageForBuild(build, role, enemyDef, stats)?.raw ?? 0,
        deficit: ev.deficit,
        excess: ev.excess,
        met: ev.met,
        atk: stats.townBase.atk,
      });
      return;
    }
    for (const disk of bySlot.get(slot) ?? []) {
      chosen.push(disk);
      walk(slot + 1);
      chosen.pop();
    }
  };
  walk(1);
  return out;
}

function expectOk(result: Awaited<ReturnType<typeof runDiskSearch>>): DiskSearchResult {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.reason ?? 'search failed');
  return result;
}

describe('prepareDiskSearch', () => {
  it('디스크를 실제 피해 기여도로 정렬하고, 유효하지 않은 옵션은 낮게 평가한다', () => {
    const base = miyabiDisks();
    const disks: MyDisk[] = [
      ...base.filter((d) => d.slot !== 6),
      mkDisk(6, SET2, 'atkPct', subs(['critRate', 5], ['critDmg', 0], ['hpFlat', 0], ['defFlat', 0]), 'crit'),
      mkDisk(6, SET2, 'atkPct', subs(['critRate', 0], ['critDmg', 0], ['hpFlat', 5], ['defFlat', 0]), 'tank'),
    ];
    const result = prepareDiskSearch(baseSetup({ myDisks: disks }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const group = result.prepared.groups.find((g) => g.slot === 6 && g.mainStat === 'atkPct')!;
    expect(group.cands).toHaveLength(2);
    expect(group.cands[0].disk.id).toBe('crit');
    expect(group.cands[0].score).toBeGreaterThan(group.cands[1].score);
    // 점수는 정리 전 원본 수와 별개로 기록된다.
    expect(result.prepared.originalCount).toBe(9);
    expect(result.prepared.dedupedCount).toBe(9);
  });

  it('같은 부옵션이어도 디스크 레벨이 높은 쪽을 열등 정리에서 남긴다', async () => {
    const base = miyabiDisks().filter((d) => d.slot !== 6);
    const sameSubs = subs(['critRate', 4], ['critDmg', 1], ['atkFlat', 0], ['hpFlat', 0]);
    const high = { ...mkDisk(6, SET2, 'atkPct', sameSubs, 'lvl15'), level: 15, createdAt: 1 };
    const low = { ...mkDisk(6, SET2, 'atkPct', sameSubs, 'lvl0'), level: 0, createdAt: 9999 };
    const disks = [...base, high, low];
    const setup = baseSetup({ myDisks: disks, guide: guideFor([]) });
    const prep = prepareDiskSearch(setup);
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    const group = prep.prepared.groups.find((g) => g.slot === 6 && g.mainStat === 'atkPct')!;
    expect(group.cands.map((c) => c.disk.id)).toEqual(['lvl15']);
    expect(prep.prepared.exactRemoved).toBe(1);

    const result = expectOk(
      await runDiskSearch({
        ...setup,
        timeLimitMs: Number.POSITIVE_INFINITY,
        sliceMs: 2,
        preferDamage: true,
        allowExclusion: false,
      }),
    );
    expect(result.picks[5].id).toBe('lvl15');
    const brute = bruteForce(setup.baseBuild, disks, '이상', setup.guide.targets);
    expect(result.damage?.raw).toBeCloseTo(Math.max(...brute.map((c) => c.raw)), 6);
  });

  it('하위 X% 제외는 그룹마다 최소 1개를 보호하고, 제외 비율에 따라 후보·조합 수가 줄어든다', () => {
    const result = prepareDiskSearch(baseSetup({ myDisks: twentyVariantDisks() }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const prepared = result.prepared;
    expect(prepared.originalCount).toBe(25);
    expect(prepared.dedupedCount).toBe(25);
    expect(prepared.unprunedCombos).toBe(20);
    const slot6 = prepared.groups.find((g) => g.slot === 6)!;
    expect(slot6.cands).toHaveLength(20);

    // 기본 0%: 제외 없이 전체 후보를 쓴다.
    const basePlan = chooseDiskSearchPlan(prepared, 1_000_000, 10);
    expect(basePlan.appliedPct).toBe(0);
    expect(basePlan.fits).toBe(true);
    expect(basePlan.raisedExclusion).toBe(false);
    expect(basePlan.keptCount).toBe(25);
    expect(basePlan.excludedCount).toBe(0);
    expect(basePlan.excludedPct).toBe(0);
    expect(basePlan.scoreExcludedCount).toBe(0);
    expect(basePlan.totalCombos).toBe(20);

    // 150ms 안에 끝내려면 제외 비율이 25%까지 1%씩 올라간다(15조합 × 10ms = 150ms).
    const raised = chooseDiskSearchPlan(prepared, 150, 10);
    expect(raised.appliedPct).toBe(25);
    expect(raised.raisedExclusion).toBe(true);
    expect(raised.fits).toBe(true);
    expect(raised.keptCount).toBe(20);
    expect(raised.excludedCount).toBe(5);
    expect(raised.totalCombos).toBe(15);

    // 1ms 안에는 어떤 단계도 맞지 않지만, 슬롯별 최소 1개 보호로 후보가 남는다.
    const tooFast = chooseDiskSearchPlan(prepared, 1, 10);
    expect(tooFast.appliedPct).toBe(90);
    expect(tooFast.fits).toBe(false);
    expect(tooFast.keptCount).toBe(7);
    expect(tooFast.excludedCount).toBe(18);
    expect(tooFast.totalCombos).toBe(2);
    expect(tooFast.excludedPct).toBeCloseTo(72, 6);
  });

  it('예상 시간은 조합 1개당 고정 시간으로 계산해 같은 조건이면 항상 같다', () => {
    const setup = baseSetup({ myDisks: twentyVariantDisks() });
    const first = prepareDiskSearch(setup);
    const second = prepareDiskSearch(setup);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.prepared.perComboMs).toBe(PER_COMBO_MS);
    expect(second.prepared.perComboMs).toBe(PER_COMBO_MS);

    // 0%면 20조합 × 0.06ms = 1.2ms. 1.0ms 안에 맞추려면 제외 비율을 올려야 한다.
    const limit = 1.0;
    const a = chooseDiskSearchPlan(first.prepared, limit);
    const b = chooseDiskSearchPlan(second.prepared, limit);
    expect(a).toEqual(b);
    expect(a.appliedPct).toBe(20);
    expect(a.fits).toBe(true);
    expect(a.totalCombos).toBe(16);
    expect(a.excludedCount).toBe(4);
    expect(a.estimatedMs).toBeCloseTo(PER_COMBO_MS * a.totalCombos, 9);
    expect(a.estimatedMs).toBeLessThanOrEqual(limit);
    // 시간 제한을 바꾸지 않으면 여러 번 계산해도 같은 제외 결과가 나온다.
    const again = chooseDiskSearchPlan(first.prepared, limit);
    expect(again).toEqual(a);
  });

  it('제외하지 않는 계산에서는 허용 시간을 넘어도 제외 비율을 올리지 않는다', () => {
    const result = prepareDiskSearch(baseSetup({ myDisks: twentyVariantDisks() }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const plan = chooseDiskSearchPlan(result.prepared, 1.0, undefined, false);
    expect(plan.appliedPct).toBe(0);
    expect(plan.raisedExclusion).toBe(false);
    expect(plan.fits).toBe(false);
    expect(plan.totalCombos).toBe(20);
    expect(plan.excludedCount).toBe(0);
    expect(plan.estimatedMs).toBeCloseTo(PER_COMBO_MS * 20, 9);
  });

  it('하위 X% 컷이 성능 동점 묶음을 가르면, 묶음 전체가 허용 시간 안에 들 때만 모두 남긴다', () => {
    const result = prepareDiskSearch(baseSetup({ myDisks: tieDisks() }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const prepared = result.prepared;
    expect(prepared.unprunedCombos).toBe(8);
    const slot6 = prepared.groups.find((g) => g.slot === 6)!;
    expect(slot6.cands.map((c) => c.disk.id)).toEqual(['t6-a', 't6-tie-b', 't6-tie-a', 't6-b']);
    expect(slot6.cands[1].score).toBeCloseTo(slot6.cands[2].score, 9);
    expect(slot6.cands[0].score).toBeGreaterThan(slot6.cands[1].score);
    expect(slot6.cands[2].score).toBeGreaterThan(slot6.cands[3].score);

    // 30ms 안: 50% 컷의 기본 후보 [t6-a, t6-tie-b]는 동점 묶음 {t6-tie-b, t6-tie-a}를 가른다.
    // 묶음 전체를 넣으면 3조합 × 10ms = 30ms로 허용 시간 안에 들므로 둘 다 남긴다.
    const keepAll = chooseDiskSearchPlan(prepared, 30, 10);
    expect(keepAll.appliedPct).toBe(50);
    expect(keepAll.fits).toBe(true);
    expect(keepAll.keptCount).toBe(8);
    expect(keepAll.excludedCount).toBe(2);
    expect(keepAll.totalCombos).toBe(3);
    expect(keepAll.estimatedMs).toBeCloseTo(30, 9);

    // 25ms 안: 묶음 전체를 넣으면 30ms로 넘치므로 50% 컷은 쓰지 않는다.
    // 75% 컷은 1조합 × 10ms = 10ms로 시간 안에 들고 동점 묶음을 가르지 않으므로 그쪽을 쓴다.
    const skipSplit = chooseDiskSearchPlan(prepared, 25, 10);
    expect(skipSplit.appliedPct).toBe(75);
    expect(skipSplit.fits).toBe(true);
    expect(skipSplit.keptCount).toBe(6);
    expect(skipSplit.excludedCount).toBe(4);
    expect(skipSplit.totalCombos).toBe(1);
    expect(skipSplit.estimatedMs).toBeCloseTo(10, 9);

    // 제외하지 않는 계산에서는 동점 묶음 확장도 하지 않는다.
    const noExclusion = chooseDiskSearchPlan(prepared, 30, 10, false);
    expect(noExclusion.appliedPct).toBe(0);
    expect(noExclusion.fits).toBe(false);
    expect(noExclusion.keptCount).toBe(10);
    expect(noExclusion.totalCombos).toBe(8);
  });

  it('추천 주옵션에 맞는 디스크가 없으면 주옵션 제한을 풀고 후보에 넣는다', () => {
    const guide = guideFor([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }], {
      mains: { 4: ['critRate'], 5: ['dmgIce'], 6: ['atkPct'] },
    });
    const matching = prepareDiskSearch(baseSetup({ guide }));
    expect(matching.ok).toBe(true);
    if (matching.ok) expect(matching.prepared.usedFallbackMains).toBe(false);

    const changed = miyabiDisks().map((d) => (d.slot === 4 ? { ...d, mainStat: 'hpFlat' as MainStatId } : d));
    const fallback = prepareDiskSearch(baseSetup({ guide, myDisks: changed }));
    expect(fallback.ok).toBe(true);
    if (!fallback.ok) return;
    expect(fallback.prepared.usedFallbackMains).toBe(true);
    expect(fallback.prepared.originalCount).toBe(9);
  });

  it('딜러가 아니면 최적화를 거부하고, 디스크가 부족하면 이유를 돌려준다', () => {
    const support = prepareDiskSearch(baseSetup({ characterRole: '지원' }));
    expect(support.ok).toBe(false);
    if (!support.ok) expect(support.reason).toContain('딜러');

    const empty = prepareDiskSearch(baseSetup({ myDisks: [] }));
    expect(empty.ok).toBe(false);
  });
});

describe('runDiskSearch', () => {
  it('후보 축소가 없으면 전체 후보의 최적 조합을 찾고 실제 공식의 피해량·스탯을 기록한다', async () => {
    const setup = baseSetup();
    const targetList = setup.guide.targets;
    const brute = bruteForce(setup.baseBuild, setup.myDisks, '이상', targetList, 952.8);
    const metBest = [...brute.filter((c) => c.met)].sort(
      (a, b) => b.raw - a.raw || a.excess - b.excess,
    )[0];
    expect(metBest).toBeDefined();
    const baselineRaw = townDamageForBuild(setup.baseBuild, '이상', 952.8)!.raw;
    const prep = prepareDiskSearch(setup);
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    const progress: [number, number][] = [];

    const result = expectOk(
      await runDiskSearch({
        ...setup,
        timeLimitMs: 180_000,
        sliceMs: 2,
        prepared: prep.prepared,
        onProgress: (done, total) => progress.push([done, total]),
      }),
    );
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.pruned).toBe(false);
    expect(result.appliedPct).toBe(0);
    expect(result.originalCount).toBe(9);
    expect(result.keptCount).toBe(9);
    expect(result.excludedCount).toBe(0);
    expect(result.excludedPct).toBe(0);
    expect(result.evaluated).toBe(8);
    expect(result.total).toBe(8);
    expect(result.metCount).toBe(8);
    expect(result.met).toBe(true);
    expect(result.strategy).toBe('damage');
    expect(result.setOk).toBe(true);
    expect(result.picks.map((p) => p.id)).toEqual(metBest.ids);
    expect(result.damage?.raw).toBeCloseTo(metBest.raw, 6);
    expect(result.damage?.raw).toBeCloseTo(townDamageForBuild(result.build, '이상', 952.8)!.raw, 6);
    expect(result.stats.base.atk).toBe(statsForBuild(result.build).base.atk);
    expect(result.stats.townBase.critRate).toBe(statsForBuild(result.build).townBase.critRate);
    expect(result.targetRows[0].actual).toBe(result.stats.townBase.critRate);
    expect(result.targetRows[0].ok).toBe(true);
    expect(result.baseline.raw).toBeCloseTo(baselineRaw, 6);
    expect(result.damageDeltaPct).toBeCloseTo(((metBest.raw - baselineRaw) / baselineRaw) * 100, 6);
    expect(result.enemyDef).toBe(952.8);

    // 차순위까지 최고 피해 순으로 최대 3개를 제공한다.
    expect(result.top).toHaveLength(3);
    expect(result.top[0].rawDamage).toBeCloseTo(metBest.raw, 6);
    expect(result.top[0].met).toBe(true);
    expect(result.top[1].rawDamage).toBeGreaterThanOrEqual(result.top[2].rawDamage);
    expect(result.top[0].rawDamage).toBeGreaterThanOrEqual(result.top[1].rawDamage);
    expect(progress[progress.length - 1]).toEqual([8, 8]);
  });

  it('적 방어력(전투 조건)을 바꾸면 같은 조합을 그 조건으로 다시 계산한다', async () => {
    const setup = baseSetup({ enemyDef: 476.4 });
    const result = expectOk(await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2 }));
    expect(result.enemyDef).toBe(476.4);
    expect(result.damage?.raw).toBeCloseTo(townDamageForBuild(result.build, '이상', 476.4)!.raw, 6);
  });

  it('목표를 넘긴 조합이 없으면 목표에 가장 가까운 조합을 고르고 피해량도 기록한다', async () => {
    const guide = guideFor([{ stat: 'atk', value: 99_999, label: '공격력', unit: '' }]);
    const setup = baseSetup({ guide });
    const brute = bruteForce(setup.baseBuild, setup.myDisks, '이상', guide.targets);
    const minDeficit = Math.min(...brute.map((c) => c.deficit));
    const closest = brute.filter((c) => Math.abs(c.deficit - minDeficit) < 1e-9);
    const bestRaw = Math.max(...closest.map((c) => c.raw));
    const maxAtk = Math.max(...brute.map((c) => c.atk));

    const result = expectOk(await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2 }));
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.met).toBe(false);
    expect(result.metCount).toBe(0);
    expect(result.strategy).toBe('closest');
    expect(result.deficit).toBeCloseTo(minDeficit, 9);
    expect(result.damage).not.toBeNull();
    expect(result.damage?.raw).toBeCloseTo(bestRaw, 6);
    expect(result.stats.townBase.atk).toBe(maxAtk);
    expect(result.top[0].met).toBe(false);
    expect(result.setOk).toBe(true);
  });

  it('피해 지수 최고 우선 옵션을 켜면 목표를 못 맞춰도 피해량이 가장 높은 조합을 고른다', async () => {
    const guide = guideFor([{ stat: 'atk', value: 99_999, label: '공격력', unit: '' }]);
    const setup = baseSetup({ guide });
    const brute = bruteForce(setup.baseBuild, setup.myDisks, '이상', guide.targets);
    const maxRaw = Math.max(...brute.map((c) => c.raw));
    const minDeficit = Math.min(...brute.map((c) => c.deficit));
    const closestRaw = Math.max(...brute.filter((c) => Math.abs(c.deficit - minDeficit) < 1e-9).map((c) => c.raw));

    const normal = expectOk(await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2 }));
    expect(normal.strategy).toBe('closest');
    expect(normal.damage?.raw).toBeCloseTo(closestRaw, 6);

    const result = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, preferDamage: true }),
    );
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.met).toBe(false);
    expect(result.metCount).toBe(0);
    expect(result.strategy).toBe('damage-first');
    expect(result.damage?.raw).toBeCloseTo(maxRaw, 6);
    expect(result.damage?.raw).toBeGreaterThanOrEqual(closestRaw);
    expect(result.top).toHaveLength(3);
    expect(result.top.every((c) => !c.met)).toBe(true);
    expect(result.top[0].rawDamage).toBeCloseTo(maxRaw, 6);
  });

  it('피해 지수 최고 우선 옵션을 켜면 목표를 맞춘 조합이 있어도 전체에서 피해량이 가장 높은 조합을 고른다', async () => {
    const guide = guideFor([{ stat: 'critRate', value: 82.6, label: '치명타 확률', unit: '%' }]);
    const setup = baseSetup({ guide });
    const brute = bruteForce(setup.baseBuild, setup.myDisks, '이상', guide.targets);
    const met = brute.filter((c) => c.met);
    const maxRaw = Math.max(...brute.map((c) => c.raw));
    const metBest = [...met].sort((a, b) => b.raw - a.raw)[0];
    expect(met.length).toBeGreaterThan(0);
    expect(metBest.raw).toBeLessThan(maxRaw);

    // 기본값(피해 지수 최고 우선): 목표를 못 맞춰도 전체 최고 피해 조합을 고른다.
    const damageFirst = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, preferDamage: true }),
    );
    expect(damageFirst.damage?.raw).toBeCloseTo(maxRaw, 6);
    expect(damageFirst.met).toBe(false);
    expect(damageFirst.picks.map((p) => p.id)).toEqual(brute.find((c) => Math.abs(c.raw - maxRaw) < 1e-6)?.ids);

    // 옵션을 끄면 목표를 맞춘 조합 중 최고 피해 조합을 고른다.
    const targetFirst = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, preferDamage: false }),
    );
    expect(targetFirst.damage?.raw).toBeCloseTo(metBest.raw, 6);
    expect(targetFirst.met).toBe(true);
    expect(targetFirst.picks.map((p) => p.id)).toEqual(metBest.ids);
  });

  it('목표를 맞춘 조합만 있으면 피해 지수 최고 우선 옵션에서도 그중 피해량이 가장 높은 조합을 고른다', async () => {
    const setup = baseSetup();
    const brute = bruteForce(setup.baseBuild, setup.myDisks, '이상', setup.guide.targets);
    const metBest = [...brute.filter((c) => c.met)].sort((a, b) => b.raw - a.raw)[0];
    const result = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, preferDamage: true }),
    );
    expect(result.met).toBe(true);
    expect(result.strategy).toBe('damage');
    expect(result.damage?.raw).toBeCloseTo(metBest.raw, 6);
  });

  it('현재 세팅보다 낮은 조합 추천 금지 옵션을 켜면 낮은 조합은 건너뛰고, 끄면 원래대로 가장 가까운 조합을 고른다', async () => {
    const fixed1 = mkDisk(1, SET4, 'hpFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpPct', 0]), 'f1');
    const fixed2 = mkDisk(2, SET4, 'atkFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['penFlat', 0]), 'f2');
    const fixed3 = mkDisk(3, SET4, 'defFlat', subs(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0]), 'f3');
    const fixed5 = mkDisk(5, SET2, 'dmgIce', subs(['critRate', 4], ['critDmg', 0], ['atkPct', 1], ['hpFlat', 0]), 'f5');
    const cand6 = mkDisk(6, SET2, 'atkPct', subs(['critRate', 4], ['critDmg', 0], ['atkFlat', 0], ['hpFlat', 0]), 'cand6');
    const s4Crit = mkDisk(4, SET4, 'critRate', subs(['critDmg', 5], ['atkPct', 0], ['atkFlat', 0], ['hpFlat', 0]), 's4-crit');
    const s4Atk = mkDisk(4, SET4, 'critRate', subs(['critDmg', 0], ['atkPct', 0], ['atkFlat', 2], ['hpPct', 0]), 's4-atk');
    const candDisks = [fixed1, fixed2, fixed3, s4Crit, s4Atk, fixed5, cand6];
    // 현재 세팅: 4번은 atk(목표에 더 가깝지만 피해는 낮음), 6번은 후보보다 치명타 피해 1롤 높다.
    const cur4 = myDiskState(mkDisk(4, SET4, 'critRate', subs(['critDmg', 0], ['atkPct', 0], ['atkFlat', 2], ['hpPct', 0]), 'cur4'));
    const cur6 = myDiskState(mkDisk(6, SET2, 'atkPct', subs(['critRate', 4], ['critDmg', 1], ['atkFlat', 0], ['hpFlat', 0]), 'cur6'));
    const curDisks: DiskState[] = [
      myDiskState(fixed1),
      myDiskState(fixed2),
      myDiskState(fixed3),
      cur4,
      myDiskState(fixed5),
      cur6,
    ];
    const currentBuild: PresetBuild = { ...draftBuild('miyabi'), disks: curDisks };
    const baselineRaw = townDamageForBuild(currentBuild, '이상', 952.8)!.raw;
    const guide = guideFor([{ stat: 'atk', value: 99_999, label: '공격력', unit: '' }]);
    const setup = baseSetup({ baseBuild: currentBuild, myDisks: candDisks, guide });
    const brute = bruteForce(currentBuild, candDisks, '이상', guide.targets);
    const critCombo = brute.find((c) => c.ids[3] === 's4-crit')!;
    const atkCombo = brute.find((c) => c.ids[3] === 's4-atk')!;
    expect(atkCombo.atk).toBeGreaterThan(critCombo.atk);
    expect(atkCombo.raw).toBeLessThan(baselineRaw);
    expect(critCombo.raw).toBeGreaterThan(baselineRaw);

    const normal = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, forbidLowerDamage: true }),
    );
    // 현재보다 낮은 s4-atk(목표에 가장 가까움)는 건너뛰고, 현재보다 높은 s4-crit을 고른다.
    expect(normal.completed).toBe(true);
    expect(normal.strategy).toBe('closest');
    expect(normal.met).toBe(false);
    expect(normal.evaluated).toBe(2);
    expect(normal.picks[3].id).toBe('s4-crit');
    expect(normal.damage?.raw).toBeCloseTo(critCombo.raw, 6);
    expect(normal.damage?.raw).toBeGreaterThan(baselineRaw);
    expect(normal.damageDeltaPct).toBeGreaterThan(0);
    expect(normal.top).toHaveLength(1);
    expect(normal.top[0].rawDamage).toBeGreaterThanOrEqual(baselineRaw - 1e-6);

    // 옵션을 끄면 원래대로 현재 세팅보다 낮은 조합도 후보에 넣는다.
    const ungated = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, forbidLowerDamage: false }),
    );
    expect(ungated.completed).toBe(true);
    expect(ungated.strategy).toBe('closest');
    expect(ungated.evaluated).toBe(2);
    expect(ungated.picks[3].id).toBe('s4-atk');
    expect(ungated.damage?.raw).toBeCloseTo(atkCombo.raw, 6);
    expect(ungated.damage?.raw).toBeLessThan(baselineRaw);
    expect(ungated.damageDeltaPct).toBeLessThan(0);
    expect(ungated.top).toHaveLength(2);
  });

  it('현재 세팅보다 낮은 조합 추천 금지 옵션을 켜고 모든 조합이 낮으면 현재 세팅을 유지한다', async () => {
    const strongDisks: MyDisk[] = [
      mkDisk(1, SET4, 'hpFlat', subs(['critRate', 5], ['atkPct', 0], ['critDmg', 0], ['atkFlat', 0]), 'cur-1'),
      mkDisk(2, SET4, 'atkFlat', subs(['critRate', 5], ['atkPct', 0], ['critDmg', 0], ['penFlat', 0]), 'cur-2'),
      mkDisk(3, SET4, 'defFlat', subs(['critRate', 5], ['atkPct', 0], ['critDmg', 0], ['hpFlat', 0]), 'cur-3'),
      mkDisk(4, SET4, 'critRate', subs(['critDmg', 5], ['atkPct', 0], ['atkFlat', 0], ['hpFlat', 0]), 'cur-4'),
      mkDisk(5, SET2, 'dmgIce', subs(['critRate', 0], ['critDmg', 5], ['atkPct', 0], ['hpFlat', 0]), 'cur-5'),
      mkDisk(6, SET2, 'atkPct', subs(['critRate', 4], ['critDmg', 1], ['atkFlat', 0], ['hpFlat', 0]), 'cur-6'),
    ];
    const weakDisks: MyDisk[] = [
      mkDisk(1, SET4, 'hpFlat', subs(['critRate', 0], ['atkPct', 0], ['critDmg', 0], ['hpPct', 0]), 'weak-1'),
      mkDisk(2, SET4, 'atkFlat', subs(['critRate', 0], ['atkPct', 0], ['critDmg', 0], ['penFlat', 0]), 'weak-2'),
      mkDisk(3, SET4, 'defFlat', subs(['critRate', 0], ['atkPct', 0], ['critDmg', 0], ['hpFlat', 0]), 'weak-3'),
      mkDisk(4, SET4, 'critRate', subs(['critDmg', 0], ['atkPct', 0], ['atkFlat', 0], ['hpFlat', 0]), 'weak-4'),
      mkDisk(5, SET2, 'dmgIce', subs(['critRate', 0], ['critDmg', 0], ['atkPct', 0], ['hpFlat', 0]), 'weak-5'),
      mkDisk(6, SET2, 'atkPct', subs(['critRate', 0], ['critDmg', 0], ['atkFlat', 0], ['hpFlat', 0]), 'weak-6'),
    ];
    const currentBuild: PresetBuild = {
      ...draftBuild('miyabi'),
      disks: strongDisks.map((d) => myDiskState(d)),
    };
    const baselineRaw = townDamageForBuild(currentBuild, '이상', 952.8)!.raw;
    const guide = guideFor([{ stat: 'atk', value: 99_999, label: '공격력', unit: '' }]);
    const setup = baseSetup({ baseBuild: currentBuild, myDisks: weakDisks, guide });
    const brute = bruteForce(currentBuild, weakDisks, '이상', guide.targets);
    expect(brute).toHaveLength(1);
    expect(brute[0].raw).toBeLessThan(baselineRaw);

    const result = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, forbidLowerDamage: true }),
    );
    expect(result.evaluated).toBe(1);
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.strategy).toBe('keep-current');
    expect(result.build).toBe(currentBuild);
    expect(result.top).toHaveLength(0);
    expect(result.metCount).toBe(0);
    expect(result.damage?.raw).toBeCloseTo(baselineRaw, 6);
    expect(result.baseline.raw).toBeCloseTo(baselineRaw, 6);
    expect(result.damageDeltaPct).toBe(0);
    expect(result.picks.map((p) => p.id)).toEqual([
      'current-1',
      'current-2',
      'current-3',
      'current-4',
      'current-5',
      'current-6',
    ]);
    expect(result.disks.map((d) => d.setId)).toEqual([SET4, SET4, SET4, SET4, SET2, SET2]);
    expect(result.targetRows[0].actual).toBe(statsForBuild(currentBuild).townBase.atk);

    // 옵션을 끄면 원래대로 현재 세팅보다 낮아도 계산한 조합을 추천한다.
    const ungated = expectOk(
      await runDiskSearch({ ...setup, timeLimitMs: 180_000, sliceMs: 2, forbidLowerDamage: false }),
    );
    expect(ungated.strategy).not.toBe('keep-current');
    expect(ungated.picks.map((p) => p.id)).toEqual(['weak-1', 'weak-2', 'weak-3', 'weak-4', 'weak-5', 'weak-6']);
    expect(ungated.damage?.raw).toBeCloseTo(brute[0].raw, 6);
    expect(ungated.damage?.raw).toBeLessThan(baselineRaw);
    expect(ungated.damageDeltaPct).toBeLessThan(0);
    expect(ungated.top).toHaveLength(1);
  });

  it('후보를 줄였으면 축소 범위 안의 최적만 보장하고 그 사실을 표시한다', async () => {
    const setup = baseSetup({ myDisks: twentyVariantDisks(), startExcludePct: 5 });
    const prep = prepareDiskSearch(setup);
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    const kept = prep.prepared.groups.find((g) => g.slot === 6)!.cands.slice(0, 19);
    const keptDisks = setup.myDisks.filter((d) => d.slot !== 6).concat(kept.map((c) => c.disk));
    const brute = bruteForce(setup.baseBuild, keptDisks, '이상', setup.guide.targets);
    const best = [...brute].sort((a, b) => b.raw - a.raw || a.excess - b.excess)[0];

    const result = expectOk(
      await runDiskSearch({
        ...setup,
        timeLimitMs: 600_000,
        sliceMs: 2,
        prepared: prep.prepared,
      }),
    );
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('pruned');
    expect(result.pruned).toBe(true);
    expect(result.appliedPct).toBe(5);
    expect(result.keptCount).toBe(24);
    expect(result.excludedCount).toBe(1);
    expect(result.scoreExcludedCount).toBe(1);
    expect(result.evaluated).toBe(19);
    expect(result.total).toBe(19);
    expect(result.picks.map((p) => p.id)).toEqual(best.ids);
    expect(result.damage?.raw).toBeCloseTo(best.raw, 6);
    expect(result.top).toHaveLength(3);
  });

  it('허용 시간을 넘기면 일부 조합만 계산하고 최적 보장을 표시하지 않는다', async () => {
    // 제외 비율을 더 올릴 수 없는 설정에서도, 시간 안에 못 끝내면 미완료로 표시해야 한다.
    const setup = baseSetup({ myDisks: manyComboDisks(), excludeSteps: [5] });
    const result = expectOk(await runDiskSearch({ ...setup, timeLimitMs: 5, sliceMs: 1 }));
    expect(result.total).toBe(4096);
    expect(result.completed).toBe(false);
    expect(result.optimality).toBe('time-limited');
    expect(result.evaluated).toBeGreaterThan(0);
    expect(result.evaluated).toBeLessThan(result.total);
    expect(result.picks).toHaveLength(6);
    expect(result.damage).not.toBeNull();
    expect(result.damage?.raw).toBeCloseTo(townDamageForBuild(result.build, '이상', 952.8)!.raw, 6);
    expect(result.setOk).toBe(true);
  });

  it('중간에 취소하면 cancelled를 돌려준다', async () => {
    const setup = baseSetup({ myDisks: manyComboDisks() });
    const result = await runDiskSearch({
      ...setup,
      timeLimitMs: 600_000,
      sliceMs: 1,
      shouldCancel: () => true,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.cancelled).toBe(true);
    expect(result.total).toBe(4096);
    expect(result.evaluated).toBeGreaterThan(0);
    expect(result.evaluated).toBeLessThan(result.total);
  });

  it('같은 세트 4+2도 6칸을 모두 채워 계산한다', async () => {
    const guide = guideFor([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }], {
      four: [SET4_NAME],
      two: [SET4_NAME],
    });
    const disks: MyDisk[] = [1, 2, 3, 4, 5, 6].map((slot) => {
      const main: MainStatId =
        slot === 1 ? 'hpFlat' : slot === 2 ? 'atkFlat' : slot === 3 ? 'defFlat' : slot === 4 ? 'critRate' : slot === 5 ? 'dmgIce' : 'atkPct';
      return mkDisk(
        slot,
        SET4,
        main,
        subs(['critRate', 1], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0]),
        `same-${slot}`,
      );
    });
    const result = expectOk(
      await runDiskSearch({
        ...baseSetup({ guide, myDisks: disks, twoName: SET4_NAME }),
        timeLimitMs: 180_000,
        sliceMs: 2,
      }),
    );
    expect(result.sameSet).toBe(true);
    expect(result.setOk).toBe(true);
    expect(result.originalCount).toBe(6);
    expect(result.total).toBe(1);
    expect(result.evaluated).toBe(1);
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.picks).toHaveLength(6);
    expect(new Set(result.picks.map((p) => p.slot)).size).toBe(6);
    expect(result.stats.set4Name).toBe(SET4_NAME);
    expect(result.damage?.raw).toBeCloseTo(townDamageForBuild(result.build, '이상', 952.8)!.raw, 6);
  });

  it('추천된 디스크 종류 모두 포함: 추천 조합 전부의 경우의 수를 더해 계산하고 그중 피해량이 가장 높은 세트를 고른다', async () => {
    const SET2B_NAME = '나뭇가지 검의 노래';
    const SET2B = findSetEffect(SET2B_NAME)!.id;
    const disks: MyDisk[] = [
      ...miyabiDisks(),
      // 두 번째 2세트(나뭇가지) 슬롯 5·6: 첫 번째 2세트보다 강하게 만든다.
      mkDisk(5, SET2B, 'dmgIce', subs(['critRate', 5], ['critDmg', 5], ['atkPct', 5], ['hpFlat', 0]), 'b5'),
      mkDisk(6, SET2B, 'atkPct', subs(['critRate', 5], ['critDmg', 5], ['atkFlat', 5], ['hpFlat', 0]), 'b6'),
    ];
    const guide = guideFor([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }], {
      four: [SET4_NAME],
      two: [SET2_NAME, SET2B_NAME],
    });
    const base = baseSetup({ myDisks: disks, guide });
    const prepA = prepareDiskSearch({ ...base, twoName: SET2_NAME });
    const prepB = prepareDiskSearch({ ...base, twoName: SET2B_NAME });
    expect(prepA.ok).toBe(true);
    expect(prepB.ok).toBe(true);
    if (!prepA.ok || !prepB.ok) return;

    const group = prepareDiskSearchGroup({
      baseBuild: base.baseBuild,
      myDisks: disks,
      guide,
      characterRole: '이상',
      enemyDef: 952.8,
      combos: [
        { fourName: SET4_NAME, twoName: SET2_NAME },
        { fourName: SET4_NAME, twoName: SET2B_NAME },
      ],
    });
    expect(group.ok).toBe(true);
    if (!group.ok) return;
    expect(group.prepared.parts).toHaveLength(2);
    expect(group.prepared.skipped).toHaveLength(0);

    const plan = chooseDiskSearchGroupPlan(group.prepared.parts, 180_000);
    const singleA = chooseDiskSearchPlan(prepA.prepared, 180_000);
    const singleB = chooseDiskSearchPlan(prepB.prepared, 180_000);
    expect(plan.totalCombos).toBe(singleA.totalCombos + singleB.totalCombos);
    expect(plan.estimatedMs).toBeCloseTo(plan.totalCombos * PER_COMBO_MS, 6);
    expect(plan.fits).toBe(true);
    expect(plan.combos.map((c) => c.twoName)).toEqual([SET2_NAME, SET2B_NAME]);

    const runA = expectOk(
      await runDiskSearch({ ...base, twoName: SET2_NAME, timeLimitMs: 180_000, sliceMs: 2, preferDamage: true }),
    );
    const runB = expectOk(
      await runDiskSearch({ ...base, twoName: SET2B_NAME, timeLimitMs: 180_000, sliceMs: 2, preferDamage: true }),
    );
    expect(runA.met).toBe(true);
    expect(runB.met).toBe(true);
    expect(runB.damage!.raw).toBeGreaterThan(runA.damage!.raw);

    const progress: [number, number][] = [];
    const result = expectOk(
      await runDiskSearchGroup({
        prepared: group.prepared,
        timeLimitMs: 180_000,
        sliceMs: 2,
        preferDamage: true,
        onProgress: (done, total) => progress.push([done, total]),
      }),
    );
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.evaluated).toBe(plan.totalCombos);
    expect(result.total).toBe(plan.totalCombos);
    expect(result.strategy).toBe('damage');
    expect(result.met).toBe(true);
    // 두 조합 중 피해량이 가장 높은 나뭇가지 조합을 고른다.
    expect(result.fourName).toBe(SET4_NAME);
    expect(result.twoName).toBe(SET2B_NAME);
    expect(result.damage?.raw).toBeCloseTo(runB.damage!.raw, 6);
    expect(result.damageDeltaPct).toBeGreaterThan(0);
    expect(result.setOk).toBe(true);
    expect(result.picks.filter((p) => p.setId === SET4)).toHaveLength(4);
    expect(result.picks.filter((p) => p.setId === SET2B)).toHaveLength(2);
    expect(result.comparedCombos).toHaveLength(2);
    expect(result.comparedCombos?.map((c) => c.twoName)).toEqual([SET2_NAME, SET2B_NAME]);
    expect(progress[0]).toEqual([0, plan.totalCombos]);
    expect(progress[progress.length - 1]).toEqual([plan.totalCombos, plan.totalCombos]);
  });
});

describe('마을 스펙 기준 최적 탐색', () => {
  it('6개 디스크의 마을 스펙을 강습전 계산식에 넣은 값으로 전체 조합 중 최고를 고른다', async () => {
    const S4 = findSetEffect('딱따구리 일렉트로')!.id;
    const S2 = findSetEffect('나뭇가지 검의 노래')!.id;
    const fixed: MyDisk[] = [
      mkDisk(1, S4, 'hpFlat', subs(['critRate', 3], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0]), 'f1'),
      mkDisk(2, S4, 'atkFlat', subs(['critRate', 3], ['critDmg', 2], ['atkPct', 1], ['penFlat', 0]), 'f2'),
      mkDisk(3, S4, 'defFlat', subs(['critRate', 3], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0]), 'f3'),
    ];
    const s4a = mkDisk(4, S4, 'critRate', subs(['critDmg', 4], ['atkPct', 1], ['atkFlat', 0], ['hpFlat', 0]), 's4a');
    const s4b = mkDisk(4, S4, 'critRate', subs(['critDmg', 0], ['atkPct', 4], ['atkFlat', 1], ['hpFlat', 0]), 's4b');
    const s5 = [
      mkDisk(5, S2, 'atkPct', subs(['critRate', 4], ['critDmg', 0], ['atkFlat', 1], ['hpFlat', 0]), 's5a'),
      mkDisk(5, S2, 'atkPct', subs(['critRate', 2], ['critDmg', 2], ['atkFlat', 1], ['hpFlat', 0]), 's5b'),
      mkDisk(5, S2, 'atkPct', subs(['critRate', 0], ['critDmg', 4], ['atkFlat', 1], ['hpFlat', 0]), 's5c'),
    ];
    const s6 = [
      mkDisk(6, S2, 'atkPct', subs(['critRate', 4], ['critDmg', 0], ['atkFlat', 1], ['hpFlat', 0]), 's6a'),
      mkDisk(6, S2, 'atkPct', subs(['critRate', 3], ['critDmg', 1], ['atkFlat', 1], ['hpFlat', 0]), 's6b'),
      mkDisk(6, S2, 'atkPct', subs(['critRate', 0], ['critDmg', 4], ['atkFlat', 1], ['hpFlat', 0]), 's6c'),
    ];
    const disks = [...fixed, s4a, s4b, ...s5, ...s6];
    const setup: DiskSearchSetup = {
      baseBuild: { ...draftBuild('nekomata'), engineId: '14102' },
      myDisks: disks,
      guide: guideFor([{ stat: 'atk', value: 3300, label: '공격력', unit: '' }], { two: ['나뭇가지 검의 노래'] }),
      fourName: '딱따구리 일렉트로',
      twoName: '나뭇가지 검의 노래',
      characterRole: '강공',
      enemyDef: 952.8,
    };

    const prep = prepareDiskSearch(setup);
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    // 시간 제한이 없으면 제외 없이 모든 조합을 계산한다.
    const plan = chooseDiskSearchPlan(prep.prepared, Number.POSITIVE_INFINITY, 10, false);
    expect(plan.fits).toBe(true);
    expect(plan.appliedPct).toBe(0);
    expect(plan.excludedCount).toBe(0);
    expect(plan.totalCombos).toBe(18);
    expect(plan.timeLimitMs).toBe(Number.POSITIVE_INFINITY);

    const result = expectOk(
      await runDiskSearch({
        ...setup,
        timeLimitMs: Number.POSITIVE_INFINITY,
        sliceMs: 2,
        preferDamage: true,
        allowExclusion: false,
      }),
    );
    const brute = bruteForce(setup.baseBuild, disks, '강공', setup.guide.targets);
    const maxRaw = Math.max(...brute.map((c) => c.raw));
    expect(result.completed).toBe(true);
    expect(result.optimality).toBe('absolute');
    expect(result.evaluated).toBe(18);
    expect(result.total).toBe(18);
    expect(result.excludedCount).toBe(0);
    expect(result.timeLimitMs).toBe(Number.POSITIVE_INFINITY);
    expect(result.damage?.raw).toBeCloseTo(maxRaw, 6);
    expect(result.picks.map((p) => p.id)).toEqual(['f1', 'f2', 'f3', 's4a', 's5c', 's6c']);

    // 강공 계산기 시트에 마을 스펙을 넣은 값과 직접 비교한다.
    const runStats = statsForBuild(result.build);
    const town = runStats.townBase;
    const townOffense = runStats.townOffense;
    const defMul = 794 / (794 + Math.max(0, 952.8 * (1 - town.penRate / 100) - town.penFlat));
    const dmgMul = 1 + (townOffense.dmgPct + townOffense.elementDmg + townOffense.normalDmgPct) / 100;
    const critMul = 1 + (Math.min(100, town.critRate) / 100) * (town.critDmg / 100);
    const sheetRaw = town.atk * defMul * dmgMul * critMul * 1.5;
    expect(result.damage?.raw).toBeCloseTo(sheetRaw, 6);
    // 3.5.3 네코마타 기초 공격력 910 기준(기존 3.4 값 911에서는 3202).
    expect(town.atk).toBe(3200);
    expect(result.targetRows[0].actual).toBe(town.atk);
    expect(result.damage?.result.breakdown.find((l) => l.label === '마을 공격력')?.value).toBe(town.atk);
    expect(result.damage?.result.breakdown.find((l) => l.label === '전투 공격력(컴뱃)')?.value).toBe(town.atk);

    // 현재 전투 스탯 기준(4세트 조건부 공격력 +27% 등 포함)과는 다른 값이다.
    const combatRaw = damageForBuild(result.build, '강공', 952.8)!.raw;
    expect(result.damage!.raw).toBeLessThan(combatRaw);
  });
});

describe('마을 스펙 기준 계산 시트 대조', () => {
  function roleTownBuild(
    characterId: string,
    engineId: string | null,
    fourSetName: string,
    twoSetName: string,
    mains: [MainStatId, MainStatId, MainStatId],
    substats: SubstatEntry[],
  ): PresetBuild {
    const four = findSetEffect(fourSetName)!.id;
    const two = findSetEffect(twoSetName)!.id;
    const fixed: MainStatId[] = ['hpFlat', 'atkFlat', 'defFlat'];
    const disks = [1, 2, 3, 4, 5, 6].map((slot) =>
      myDiskState(
        mkDisk(
          slot,
          slot <= 4 ? four : two,
          slot <= 3 ? fixed[slot - 1] : mains[slot - 4],
          substats.map((s) => ({ ...s })),
        ),
      ),
    );
    return { ...draftBuild(characterId), engineId, disks };
  }

  const defMultiplier = (penRate: number, penFlat: number, enemyDef = 952.8) =>
    794 / (794 + Math.max(0, enemyDef * (1 - penRate / 100) - penFlat));
  const critMultiplier = (critRate: number, critDmg: number) =>
    1 + (Math.min(100, Math.max(0, critRate)) / 100) * (critDmg / 100);

  it('명파: 마을 공격력·체력으로 구한 관입력을 시트 공식에 넣은 값과 같다', () => {
    // 스타라이트 빌리: 운규 이야기 4 + 송곳니 메탈 2
    const build = roleTownBuild(
      'starlight-billy',
      '14153',
      '운규 이야기',
      '송곳니 메탈',
      ['critRate', 'dmgPhysical', 'hpPct'],
      subs(['critRate', 2], ['critDmg', 2], ['hpPct', 1], ['hpFlat', 0]),
    );
    const stats = statsForBuild(build);
    const town = stats.townBase;
    const off = stats.townOffense;
    const result = townDamageForBuild(build, '명파', 952.8, stats)!;

    // 시트 '명파 계산기': 관입력 = FLOOR(마을공격력*0.3 + 마을체력*0.1, 1)
    // H10 = 관입력 × (1+관입피해증가%) × (1+피해증가%) × (1+치확%×치피%) × 그로기 150%
    // (스킬 계수 100%, 저항·받는 피해 1, 관입력 버프·체력% 버프 없음)
    const penetration = Math.floor(town.atk * 0.3 + town.hp * 0.1);
    const dmgMul = 1 + (off.dmgPct + off.elementDmg + off.normalDmgPct) / 100;
    const raw =
      penetration *
      (1 + off.sheerDmgPct / 100) *
      dmgMul *
      critMultiplier(town.critRate, town.critDmg) *
      1.5;
    expect(result.raw).toBeCloseTo(raw, 6);
    expect(result.damage).toBe(Math.ceil(Number(raw.toFixed(6))));
    expect(result.result.breakdown.find((l) => l.label === '마을 공격력')?.value).toBe(town.atk);
    expect(result.result.breakdown.find((l) => l.label === '전투 공격력(컴뱃)')?.value).toBe(town.atk);
    expect(result.result.breakdown.find((l) => l.label === '마을 체력')?.value).toBe(town.hp);
    expect(result.result.breakdown.find((l) => l.label === '관입력')?.value).toBe(penetration);
    expect(result.result.breakdown.find((l) => l.label === '관입 피해 증가')?.value).toBe(1);
    expect(result.result.breakdown.find((l) => l.label === '피해 증가')?.value).toBeCloseTo(dmgMul, 6);

    // 운규 이야기 4세트의 조건부 치명타 확률 12%·관입 피해 10%는 마을 스펙에 넣지 않는다.
    expect(off.sheerDmgPct).toBe(0);
    expect(stats.offense.sheerDmgPct).toBe(10);
    expect(damageForBuild(build, '명파', 952.8)!.raw).toBeGreaterThan(result.raw);
  });

  it('단조: 마을 치명타 확률·피해와 핵심 패시브 35% 환산을 시트 공식에 넣은 값과 같다', () => {
    // 선브링어: 별의 비석 4 + 가시 돋친 장미 2
    const build = roleTownBuild(
      'sunbringer',
      '14160',
      '별의 비석',
      '가시 돋친 장미',
      ['critRate', 'dmgFire', 'defPct'],
      subs(['critRate', 2], ['critDmg', 2], ['defPct', 1], ['defFlat', 0]),
    );
    const stats = statsForBuild(build);
    const town = stats.townBase;
    const off = stats.townOffense;
    const result = townDamageForBuild(build, '단조', 952.8, stats)!;

    // 시트 '단조 계산기': 컴뱃치확 = MIN(마을치확 + 자체 치확버프 + ... + 0.35*마을치피, 200)
    // 핵심 패시브 환산(초기 치피 35%)은 마을 치명타 확률(town.critRate)에 이미 포함되어 있다.
    // H12 = 컴뱃방어력 × 방어계수 × 1차 절상 × 2차 절상 × (1+예리피해증가%) × (1+피해증가%) × 그로기 150%
    const combatCrit = Math.min(town.critRate, 200);
    const breakDmg = (town.sheerDmg ?? 0) + off.lacerationPct;
    const rupture1 = combatCrit > 100 ? 1 + breakDmg / 100 : 1 + (combatCrit / 100) * (breakDmg / 100);
    const rupture2 = combatCrit > 100 ? 1 + ((combatCrit - 100) / 100) * (breakDmg / 100) : 1;
    const sharp = 1 + off.sharpDmgPct / 100;
    const dmgMul = 1 + (off.dmgPct + off.elementDmg + off.normalDmgPct) / 100;
    const raw =
      town.def *
      defMultiplier(town.penRate, town.penFlat) *
      rupture1 *
      rupture2 *
      sharp *
      dmgMul *
      1.5;
    expect(combatCrit).toBeGreaterThan(100);
    expect(result.raw).toBeCloseTo(raw, 6);
    expect(result.damage).toBe(Math.ceil(Number(raw.toFixed(6))));
    expect(result.result.breakdown.find((l) => l.label === '마을 방어력')?.value).toBe(town.def);
    expect(result.result.breakdown.find((l) => l.label === '전투 방어력(컴뱃)')?.value).toBe(town.def);
    expect(result.result.breakdown.find((l) => l.label === '전투 치명타 확률(컴뱃)')?.value).toBeCloseTo(
      combatCrit,
      6,
    );
    expect(result.result.breakdown.find((l) => l.label === '전투 절상 피해(컴뱃)')?.value).toBeCloseTo(
      breakDmg,
      6,
    );

    // 별의 비석 4세트의 조건부 치확 12%와 불 예리 방어력 20% 무시는 마을 스펙에 넣지 않는다.
    expect(town.critRate).toBeLessThan(stats.base.critRate);
    expect(damageForBuild(build, '단조', 952.8)!.raw).toBeGreaterThan(result.raw);
  });

  it('이상: 마을 공격력·이상 마스터리를 시트 공식에 넣은 값과 같다', () => {
    // 제인: 송곳니 메탈 4 + 여명의 꽃 2 (2세트 일반 공격 피해 +15%는 이상 피해에 넣지 않는다)
    const build = roleTownBuild(
      'jane',
      null,
      '송곳니 메탈',
      '여명의 꽃',
      ['anomalyMastery', 'dmgPhysical', 'anomalyProficiencyPct'],
      subs(['anomalyMastery', 3], ['atkPct', 2], ['atkFlat', 0], ['critRate', 0]),
    );
    const stats = statsForBuild(build);
    const town = stats.townBase;
    const off = stats.townOffense;
    const result = townDamageForBuild(build, '이상', 952.8, stats)!;

    // 시트 '이상 계산기': 일반 공격 피해를 뺀 피해증가 × 이상마% × 레벨계수 2 × 이상피증 × 이상계수 635%
    // (그로기·루멘 변이·저항·받는 피해 없음, 스킬 계수 100%)
    const dmgMul = 1 + (off.dmgPct + off.elementDmg) / 100;
    const masteryMul = Math.max(0, town.anomalyProficiency) / 100;
    const anomalyMult = 1 + off.anomalyDmgPct / 100;
    // 제인 도: 이상 피해에 치명타가 적용된다 (숙련도 기반 치명타 확률).
    const janeCritRate = Math.min(100, 40 + 0.16 * town.anomalyProficiency);
    const janeCritFactor = 1 + (janeCritRate / 100) * (50 / 100);
    const raw =
      town.atk *
      defMultiplier(town.penRate, town.penFlat) *
      dmgMul *
      masteryMul *
      2 *
      anomalyMult *
      6.35 *
      janeCritFactor;
    expect(result.raw).toBeCloseTo(raw, 6);
    expect(result.damage).toBe(Math.ceil(Number(raw.toFixed(6))));
    expect(result.result.breakdown.find((l) => l.label === '이상 마스터리')?.value).toBe(
      town.anomalyProficiency,
    );
    expect(result.result.breakdown.find((l) => l.label === '레벨 계수')?.value).toBe(2);
    expect(result.result.breakdown.find((l) => l.label === '이상 피해 증가 배율')?.value).toBeCloseTo(
      anomalyMult,
      6,
    );
    expect(result.result.breakdown.find((l) => l.label === '이상 계수')?.value).toBeCloseTo(6.35, 9);
    expect(result.result.breakdown.find((l) => l.label === '그로기 약화 배율')?.value).toBe(1);

    // 송곳니 메탈 4세트의 조건부 피해 증가 35%는 마을 스펙에 넣지 않는다.
    expect(off.normalDmgPct).toBeGreaterThan(0);
    expect(off.dmgPct).toBe(0);
    expect(stats.offense.dmgPct).toBe(35);
    expect(damageForBuild(build, '이상', 952.8)!.raw).toBeGreaterThan(result.raw);
  });
});
