import { describe, expect, it } from 'vitest';
import { draftBuild, statsForBuild, type MyDisk } from './account';
import { findSetEffect } from './build';
import { buildFillCombos, searchBestFill, type SearchFillOptions } from './fillOptimizer';
import { damageForBuild, myDiskState } from './diskCompare';
import { getGuideCatalog, type CharacterGuide } from './guideCatalog';
import type { DiskState, MainStatId, PresetBuild, SubstatEntry } from './types';

const SET4 = findSetEffect('나뭇가지 검의 노래')!.id;
const SET2 = findSetEffect('딱따구리 일렉트로')!.id;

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

function substats(...pairs: [SubstatEntry['id'], number][]): SubstatEntry[] {
  return pairs.map(([id, rolls]) => ({ id, rolls }));
}

/** 슬롯 4·5·6에 후보를 2개씩 둔 8가지 조합을 만든다. 4세트는 1~4번, 2세트는 5~6번에만 있다. */
function miyabiDisks(): MyDisk[] {
  const fixed: MyDisk[] = [
    mkDisk(1, SET4, 'hpFlat', substats(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['atkFlat', 0])),
    mkDisk(2, SET4, 'atkFlat', substats(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['penFlat', 0])),
    mkDisk(3, SET4, 'defFlat', substats(['critRate', 2], ['critDmg', 2], ['atkPct', 1], ['hpFlat', 0])),
  ];
  const variants: MyDisk[] = [
    // 4번: 치명타 피해 vs 공격력%
    mkDisk(4, SET4, 'critRate', substats(['critDmg', 4], ['atkPct', 1], ['atkFlat', 0], ['hpFlat', 0]), 's4-a'),
    mkDisk(4, SET4, 'critRate', substats(['critDmg', 0], ['atkPct', 4], ['atkFlat', 1], ['hpFlat', 0]), 's4-b'),
    // 5번: 얼음 피해 vs 공격력%
    mkDisk(5, SET2, 'dmgIce', substats(['critRate', 4], ['critDmg', 0], ['atkPct', 1], ['hpFlat', 0]), 's5-a'),
    mkDisk(5, SET2, 'atkPct', substats(['critRate', 0], ['critDmg', 4], ['atkFlat', 1], ['hpFlat', 0]), 's5-b'),
    // 6번: 공격력% vs 이상 장악력%
    mkDisk(6, SET2, 'atkPct', substats(['critRate', 4], ['critDmg', 0], ['atkFlat', 1], ['hpFlat', 0]), 's6-a'),
    mkDisk(6, SET2, 'anomalyProficiencyPct', substats(['critRate', 0], ['critDmg', 4], ['atkFlat', 1], ['hpFlat', 0]), 's6-b'),
  ];
  return [...fixed, ...variants];
}

function miyabiGuide(targets: CharacterGuide['targets']): CharacterGuide {
  return {
    id: 'miyabi',
    name: '미야비',
    className: '이상',
    four: ['나뭇가지 검의 노래'],
    two: ['딱따구리 일렉트로'],
    mains: { 4: [], 5: [], 6: [] },
    targets,
    targetText: '',
    validSubstats: ['critRate', 'critDmg', 'atkPct'],
    notes: '',
  };
}

function allCombos(base: PresetBuild, disks: MyDisk[]): { build: PresetBuild; ids: string[] }[] {
  const bySlot = new Map<number, MyDisk[]>();
  for (const d of disks) bySlot.set(d.slot, [...(bySlot.get(d.slot) ?? []), d]);
  const out: { build: PresetBuild; ids: string[] }[] = [];
  for (const d1 of bySlot.get(1)!) for (const d2 of bySlot.get(2)!) for (const d3 of bySlot.get(3)!)
    for (const d4 of bySlot.get(4)!) for (const d5 of bySlot.get(5)!) for (const d6 of bySlot.get(6)!) {
      const picks = [d1, d2, d3, d4, d5, d6];
      out.push({
        build: { ...base, disks: picks.map((d) => myDiskState(d)) },
        ids: picks.map((d) => d.id),
      });
    }
  return out;
}

function opts(over: Partial<SearchFillOptions>): SearchFillOptions {
  return {
    baseBuild: draftBuild('miyabi'),
    myDisks: miyabiDisks(),
    guide: miyabiGuide([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }]),
    fourName: '나뭇가지 검의 노래',
    twoName: '딱따구리 일렉트로',
    characterRole: '이상',
    sliceMs: 2,
    ...over,
  };
}

describe('buildFillCombos', () => {
  it('보유량이 부족한 조합은 회색 처리하고, 충분하면 선택할 수 있다', () => {
    const guide = getGuideCatalog().guides.sunbringer;
    const star = findSetEffect('별의 비석')!.id;
    const rose = findSetEffect('가시 돋친 장미')!.id;
    const wood = findSetEffect('딱따구리 일렉트로')!.id;
    const disks: MyDisk[] = [
      mkDisk(1, star, 'hpFlat', substats(['critRate', 1])),
      mkDisk(2, star, 'atkFlat', substats(['critRate', 1])),
      mkDisk(3, star, 'defFlat', substats(['critRate', 1])),
      mkDisk(4, star, 'critRate', substats(['critDmg', 1])),
      mkDisk(5, rose, 'dmgFire', substats(['critRate', 1])),
      mkDisk(6, rose, 'defPct', substats(['critRate', 1])),
      mkDisk(6, wood, 'defPct', substats(['critRate', 1])),
    ];
    const combos = buildFillCombos(disks, guide);
    const starRose = combos.find((c) => c.fourName === '별의 비석' && c.twoName === '가시 돋친 장미')!;
    expect(starRose.available).toBe(true);
    expect(starRose.owned4).toBe(4);
    expect(starRose.owned2).toBe(2);
    const starWood = combos.find((c) => c.fourName === '별의 비석' && c.twoName === '딱따구리 일렉트로')!;
    expect(starWood.available).toBe(false);
    expect(starWood.reason).toBe('보유량 부족');
    const rose4 = combos.find((c) => c.fourName === '가시 돋친 장미' && c.twoName === '딱따구리 일렉트로')!;
    expect(rose4.available).toBe(false);
    expect(rose4.owned4).toBe(2);
  });

  it('보유 개수가 충분해도 디스크 번호가 겹치면 낄 수 없다', () => {
    const guide = getGuideCatalog().guides.sunbringer;
    const star = findSetEffect('별의 비석')!.id;
    const rose = findSetEffect('가시 돋친 장미')!.id;
    const disks: MyDisk[] = [
      mkDisk(1, star, 'hpFlat', substats(['critRate', 1])),
      mkDisk(1, star, 'hpFlat', substats(['critRate', 2])),
      mkDisk(1, star, 'hpFlat', substats(['critRate', 3])),
      mkDisk(1, star, 'hpFlat', substats(['critRate', 4])),
      mkDisk(5, rose, 'dmgFire', substats(['critRate', 1])),
      mkDisk(6, rose, 'defPct', substats(['critRate', 1])),
    ];
    const combo = buildFillCombos(disks, guide).find(
      (c) => c.fourName === '별의 비석' && c.twoName === '가시 돋친 장미',
    )!;
    expect(combo.owned4).toBe(4);
    expect(combo.owned2).toBe(2);
    expect(combo.available).toBe(false);
    expect(combo.reason).toBe('번호 겹침');
  });
});

describe('searchBestFill', () => {
  it('목표를 넘긴 조합이 있으면 모든 경우의 수 중 피해량이 가장 높은 조합을 고른다', async () => {
    const base = draftBuild('miyabi');
    const disks = miyabiDisks();
    const guide = miyabiGuide([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }]);

    // 같은 계산을 직접 돌려 기대값을 만든다(8가지).
    const brute = allCombos(base, disks)
      .map(({ build, ids }) => {
        const stats = statsForBuild(build);
        const dmg = damageForBuild(build, '이상', undefined, undefined, stats);
        return { ids, raw: dmg?.raw ?? 0, townCrit: stats.townBase.critRate };
      })
      .filter((c) => c.townCrit >= 5);
    expect(brute).toHaveLength(8);
    const bestRaw = Math.max(...brute.map((c) => c.raw));

    const progress: [number, number][] = [];
    const result = await searchBestFill(
      opts({ baseBuild: base, myDisks: disks, guide, onProgress: (done, total) => progress.push([done, total]) }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.total).toBe(8);
    expect(result.evaluated).toBe(8);
    expect(result.metCount).toBe(8);
    expect(result.met).toBe(true);
    expect(result.strategy).toBe('damage');
    expect(result.damage?.raw).toBeCloseTo(bestRaw, 6);
    expect(result.picks).toHaveLength(6);
    expect(result.picks.map((p) => p.id)).toEqual(brute.find((c) => Math.abs(c.raw - bestRaw) < 1e-6)?.ids);
    expect(result.damage?.raw).toBeGreaterThan(-1);
    expect(progress[progress.length - 1]).toEqual([8, 8]);
  });

  it('목표를 넘긴 조합이 없으면 이잘키 목표에 가장 가까운 조합을 고른다', async () => {
    const base = draftBuild('miyabi');
    const disks = miyabiDisks();
    const guide = miyabiGuide([{ stat: 'atk', value: 99999, label: '공격력', unit: '' }]);
    const brute = allCombos(base, disks).map(({ build }) => statsForBuild(build).townBase.atk);
    const maxAtk = Math.max(...brute);

    const result = await searchBestFill(opts({ baseBuild: base, myDisks: disks, guide }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.met).toBe(false);
    expect(result.metCount).toBe(0);
    expect(result.strategy).toBe('closest');
    expect(result.damage).toBeNull();
    expect(result.evaluated).toBe(8);
    expect(result.stats.townBase.atk).toBe(maxAtk);
    expect(result.targetRows[0].actual).toBe(maxAtk);
    expect(result.targetRows[0].ok).toBe(false);
    expect(result.deficit).toBeGreaterThan(0);
  });

  it('지원 캐릭터는 피해량 대신 이잘키 스펙 충족 여부로 고른다', async () => {
    const moonlight = findSetEffect('달빛 기사의 칭송')!.id;
    const swing = findSetEffect('스윙 재즈')!.id;
    const disks: MyDisk[] = [
      mkDisk(1, moonlight, 'hpFlat', substats(['atkPct', 1])),
      mkDisk(2, moonlight, 'atkFlat', substats(['atkPct', 1])),
      mkDisk(3, moonlight, 'defFlat', substats(['atkPct', 1])),
      mkDisk(4, moonlight, 'atkPct', substats(['atkPct', 2], ['critRate', 0], ['critDmg', 0], ['hpPct', 0])),
      mkDisk(5, swing, 'atkPct', substats(['atkPct', 1], ['critRate', 0], ['critDmg', 0], ['hpPct', 0])),
      mkDisk(6, swing, 'energyRegenPct', substats(['atkPct', 1], ['critRate', 0], ['critDmg', 0], ['hpPct', 0])),
    ];
    const guide: CharacterGuide = {
      id: 'nicole',
      name: '니콜',
      className: '지원',
      four: ['달빛 기사의 칭송'],
      two: ['스윙 재즈'],
      mains: { 4: [], 5: [], 6: [] },
      targets: [{ stat: 'atk', value: 500, label: '공격력', unit: '' }],
      targetText: '',
      validSubstats: ['atkPct'],
      notes: '',
    };
    const result = await searchBestFill({
      baseBuild: draftBuild('nicole'),
      myDisks: disks,
      guide,
      fourName: '달빛 기사의 칭송',
      twoName: '스윙 재즈',
      characterRole: '지원',
      sliceMs: 2,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.met).toBe(true);
    expect(result.strategy).toBe('spec-fit');
    expect(result.damage).toBeNull();
    expect(result.evaluated).toBe(1);
    expect(result.usedFallbackMains).toBe(false);
  });

  it('같은 세트 4+2도 6칸을 모두 채워 계산한다', async () => {
    const rose = findSetEffect('가시 돋친 장미')!.id;
    const guide = getGuideCatalog().guides.sunbringer;
    const disks: MyDisk[] = [
      mkDisk(1, rose, 'hpFlat', substats(['critRate', 2], ['critDmg', 2], ['defPct', 1], ['atkPct', 0])),
      mkDisk(2, rose, 'atkFlat', substats(['critRate', 2], ['critDmg', 2], ['defPct', 1], ['atkPct', 0])),
      mkDisk(3, rose, 'defFlat', substats(['critRate', 2], ['critDmg', 2], ['defPct', 1], ['atkPct', 0])),
      mkDisk(4, rose, 'critRate', substats(['critDmg', 3], ['defPct', 2], ['atkPct', 0], ['hpPct', 0])),
      mkDisk(5, rose, 'dmgFire', substats(['critRate', 2], ['critDmg', 2], ['defPct', 1], ['atkPct', 0])),
      mkDisk(6, rose, 'defPct', substats(['critRate', 2], ['critDmg', 2], ['defFlat', 1], ['atkPct', 0])),
    ];
    const combo = buildFillCombos(disks, guide).find(
      (c) => c.fourName === '가시 돋친 장미' && c.twoName === '가시 돋친 장미',
    )!;
    expect(combo.sameSet).toBe(true);
    expect(combo.available).toBe(true);
    expect(combo.owned4).toBe(6);
    expect(combo.need).toBe(6);

    const searchGuide: CharacterGuide = {
      ...guide,
      targets: [{ stat: 'def', value: 100, label: '방어력', unit: '' }],
    };
    const result = await searchBestFill({
      baseBuild: draftBuild('sunbringer'),
      myDisks: disks,
      guide: searchGuide,
      fourName: '가시 돋친 장미',
      twoName: '가시 돋친 장미',
      characterRole: '단조',
      sliceMs: 2,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.evaluated).toBe(1);
    expect(result.picks).toHaveLength(6);
    expect(new Set(result.picks.map((p) => p.slot)).size).toBe(6);
    expect(result.stats.set4Name).toBe('가시 돋친 장미');
    expect(result.met).toBe(true);
    expect(result.strategy).toBe('damage');
    expect(result.damage).not.toBeNull();
  });

  it('추천 주옵션에 맞는 디스크가 없으면 주옵션 제한을 풀고 찾는다', async () => {
    const base = draftBuild('miyabi');
    const disks = miyabiDisks().map((d) => ({ ...d }));
    // 4번 디스크를 추천하지 않은 주옵션(HP 고정)으로 바꾼다.
    for (const d of disks) if (d.slot === 4) d.mainStat = 'hpFlat';
    const guide: CharacterGuide = {
      ...miyabiGuide([{ stat: 'critRate', value: 5, label: '치명타 확률', unit: '%' }]),
      mains: { 4: ['critRate'], 5: ['dmgIce'], 6: ['atkPct'] },
    };
    const result = await searchBestFill(opts({ baseBuild: base, myDisks: disks, guide }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.usedFallbackMains).toBe(true);
    expect(result.evaluated).toBe(8);
  });

  it('디스크가 없으면 실패 이유를 돌려준다', async () => {
    const result = await searchBestFill(opts({ myDisks: [] }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('디스크');
    expect(result.evaluated).toBe(0);
  });
});

describe('myDiskState', () => {
  it('마이 디스크를 계산용 디스크 상태로 바꾼다', () => {
    const disk = mkDisk(4, SET4, 'critRate', substats(['critDmg', 2], ['atkPct', 1]));
    const state: DiskState = myDiskState(disk);
    expect(state.slot).toBe(4);
    expect(state.setId).toBe(SET4);
    expect(state.level).toBe(15);
    expect(state.substats).toHaveLength(2);
  });
});
