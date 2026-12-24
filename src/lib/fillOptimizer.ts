// 프리셋 6칸 채우기 — 이잘키 추천 4세트+2세트 조합을 고르면,
// 마이 디스크에서 낄 수 있는 모든 조합을 빠짐없이 계산해 목표 스펙과 피해량이 가장 좋은 세팅을 찾는다.

import { defaultValid, statsForBuild } from './account';
import { findSetEffect, normalizeDisk } from './build';
import { damageForBuild, isDealerRole, myDiskState, type DealerDamage } from './diskCompare';
import { SUBSTATS, SUBSTAT_IDS, SLOT_MAIN_STATS } from './defs';
import type { CharacterGuide, GuideTarget, GuideTargetStat } from './guideCatalog';
import type { BaseStats, DiskState, MainStatId, PresetBuild, SubstatId } from './types';
import type { TotalStats } from './totalStats';
import type { MyDisk } from './account';

const ALL_SLOTS = [1, 2, 3, 4, 5, 6] as const;

/** 4세트를 낄 4개 슬롯 조합 15가지. 나머지 2개 슬롯에 2세트를 낀다. */
export const FILL_PARTITIONS: { four: number[]; two: number[] }[] = [];
for (let mask = 0; mask < 64; mask += 1) {
  const four = ALL_SLOTS.filter((slot) => (mask & (1 << (slot - 1))) !== 0);
  if (four.length !== 4) continue;
  FILL_PARTITIONS.push({ four, two: ALL_SLOTS.filter((slot) => !four.includes(slot)) });
}

export interface FillCombo {
  key: string;
  fourName: string;
  twoName: string;
  fourId: string;
  twoId: string;
  sameSet: boolean;
  owned4: number;
  owned2: number;
  /** 같은 세트 4+2면 6개, 아니면 각각 4개·2개가 필요하다. */
  need: number;
  available: boolean;
  reason: string | null;
}

function hasSlot(disks: MyDisk[], slot: number): boolean {
  return disks.some((d) => d.slot === slot);
}

/** 추천 4세트×2세트 조합 목록. 보유량과 슬롯 조건으로 낄 수 있는지 표시한다. */
export function buildFillCombos(myDisks: MyDisk[], guide: CharacterGuide): FillCombo[] {
  const combos: FillCombo[] = [];
  const seen = new Set<string>();
  for (const fourName of guide.four) {
    const fourSet = findSetEffect(fourName);
    if (!fourSet) continue;
    for (const twoName of guide.two) {
      const twoSet = findSetEffect(twoName);
      if (!twoSet) continue;
      const key = `${fourSet.id}|${twoSet.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const sameSet = fourSet.id === twoSet.id;
      const disks4 = myDisks.filter((d) => d.setId === fourSet.id);
      const disks2 = sameSet ? disks4 : myDisks.filter((d) => d.setId === twoSet.id);
      const owned4 = disks4.length;
      const owned2 = disks2.length;
      let available: boolean;
      let reason: string | null = null;
      if (sameSet) {
        const slotsOk = ALL_SLOTS.every((slot) => hasSlot(disks4, slot));
        available = owned4 >= 6 && slotsOk;
        if (owned4 < 6) reason = '보유량 부족';
        else if (!slotsOk) reason = '번호 겹침';
      } else {
        const slotsOk = FILL_PARTITIONS.some(
          (p) => p.four.every((slot) => hasSlot(disks4, slot)) && p.two.every((slot) => hasSlot(disks2, slot)),
        );
        available = owned4 >= 4 && owned2 >= 2 && slotsOk;
        if (owned4 < 4 || owned2 < 2) reason = '보유량 부족';
        else if (!slotsOk) reason = '번호 겹침';
      }
      combos.push({
        key,
        fourName,
        twoName,
        fourId: fourSet.id,
        twoId: twoSet.id,
        sameSet,
        owned4,
        owned2,
        need: sameSet ? 6 : 4,
        available,
        reason,
      });
    }
  }
  return combos;
}

export interface FillTargetRow {
  stat: GuideTargetStat;
  label: string;
  unit: string;
  target: number;
  actual: number;
  ok: boolean;
}

export type FillStrategy = 'damage' | 'spec-fit' | 'closest';

export interface FillSearchResult {
  ok: true;
  build: PresetBuild;
  picks: MyDisk[];
  disks: DiskState[];
  stats: TotalStats;
  damage: DealerDamage | null;
  met: boolean;
  strategy: FillStrategy;
  targetRows: FillTargetRow[];
  deficit: number;
  excess: number;
  evaluated: number;
  total: number;
  metCount: number;
  elapsedMs: number;
  fourName: string;
  twoName: string;
  usedFallbackMains: boolean;
}

export interface FillSearchFailure {
  ok: false;
  cancelled?: boolean;
  reason?: string;
  evaluated: number;
  total: number;
}

export type FillSearchOutcome = FillSearchResult | FillSearchFailure;

export interface SearchFillOptions {
  baseBuild: PresetBuild;
  myDisks: MyDisk[];
  guide: CharacterGuide;
  fourName: string;
  twoName: string;
  /** 캐릭터 역할(강공·이상·명파·단조·지원·격파·방어). */
  characterRole: string;
  shouldCancel?: () => boolean;
  onProgress?: (done: number, total: number) => void;
  /** 한 번에 계산한 뒤 화면에 양보할 최대 시간(ms). */
  sliceMs?: number;
}

interface Cand {
  disk: MyDisk;
  state: DiskState;
  quality: number;
  values: number[];
}

function actualFor(stat: GuideTargetStat, b: BaseStats): number {
  switch (stat) {
    case 'atk': return b.atk;
    case 'hp': return b.hp;
    case 'def': return b.def;
    case 'critRate': return b.critRate;
    case 'critDmg': return b.critDmg;
    case 'anomalyProficiency': return b.anomalyProficiency;
    case 'anomalyMastery': return b.anomalyMastery;
  }
}

interface TargetEval {
  rows: FillTargetRow[];
  met: boolean;
  deficit: number;
  excess: number;
}

export function evaluateGuideTargets(targets: GuideTarget[], town: BaseStats): TargetEval {
  const rows: FillTargetRow[] = [];
  let deficit = 0;
  let excess = 0;
  for (const t of targets) {
    const actual = actualFor(t.stat, town);
    const diff = actual - t.value;
    const ok = diff >= -1e-9;
    if (diff < 0) deficit += -diff / Math.max(1, t.value);
    else excess += diff / Math.max(1, t.value);
    rows.push({ stat: t.stat, label: t.label, unit: t.unit, target: t.value, actual, ok });
  }
  return { rows, met: rows.every((r) => r.ok), deficit, excess };
}

function diskValues(disk: DiskState): number[] {
  const rolls = new Map<SubstatId, number>();
  for (const s of disk.substats) rolls.set(s.id, SUBSTATS.find((m) => m.id === s.id)?.roll ?? 0);
  // 부옵션 수치는 roll × (강화 횟수 + 1). totalStats의 addDiscs와 같은 식이다.
  return SUBSTAT_IDS.map((id) => {
    const sub = disk.substats.find((s) => s.id === id);
    if (!sub) return 0;
    return (rolls.get(id) ?? 0) * (Math.max(0, sub.rolls) + 1);
  });
}

/** 같은 슬롯·세트·주옵션 안에서 열등한 디스크를 걸러 낸다. 모든 스탯이 더 나쁘면 절대 뽑히지 않는다. */
function pruneCandidates(myDisks: MyDisk[], setId: string, slot: number, mains: MainStatId[], valid: SubstatId[]): Cand[] {
  const groups = new Map<MainStatId, Cand[]>();
  for (const disk of myDisks) {
    if (disk.setId !== setId || disk.slot !== slot) continue;
    if (mains.length > 0 && !mains.includes(disk.mainStat)) continue;
    const state: DiskState = myDiskState(disk);
    let quality = 0;
    for (const s of state.substats) {
      if (!valid.includes(s.id)) continue;
      const meta = SUBSTATS.find((m) => m.id === s.id);
      quality += (meta?.roll ?? 0) * (s.rolls + 1);
    }
    const cand: Cand = { disk, state, quality, values: diskValues(state) };
    const group = groups.get(state.mainStat) ?? [];
    // 같은 부옵션 구성(중복 디스크)은 하나만 남긴다.
    const signature = state.substats.map((s) => `${s.id}:${s.rolls}`).sort().join(',');
    const duplicate = group.some(
      (g) => g.state.substats.map((s) => `${s.id}:${s.rolls}`).sort().join(',') === signature,
    );
    if (!duplicate) group.push(cand);
    groups.set(state.mainStat, group);
  }
  const out: Cand[] = [];
  for (const group of groups.values()) {
    const kept: Cand[] = [];
    for (const cand of group) {
      let dominated = false;
      for (const other of kept) {
        let ge = true;
        for (let i = 0; i < cand.values.length; i += 1) {
          if (other.values[i] + 1e-9 < cand.values[i]) { ge = false; break; }
        }
        if (ge) { dominated = true; break; } // 같거나 모든 면에서 낫다.
      }
      if (dominated) continue;
      // 새 후보가 기존 후보를 지배하면 기존 후보를 뺀다.
      for (let i = kept.length - 1; i >= 0; i -= 1) {
        let ge = true;
        for (let j = 0; j < cand.values.length; j += 1) {
          if (cand.values[j] + 1e-9 < kept[i].values[j]) { ge = false; break; }
        }
        if (ge) kept.splice(i, 1);
      }
      kept.push(cand);
    }
    out.push(...kept);
  }
  // 결과 순서를 안정적으로 유지한다(최근 등록이 앞).
  return out.sort((a, b) => b.disk.createdAt - a.disk.createdAt || a.disk.id.localeCompare(b.disk.id));
}

interface Evaluated {
  build: PresetBuild;
  picks: MyDisk[];
  disks: DiskState[];
  stats: TotalStats;
  damage: DealerDamage | null;
  targetRows: FillTargetRow[];
  met: boolean;
  deficit: number;
  excess: number;
  quality: number;
  rawDamage: number;
}

function makeYield(): () => Promise<void> {
  return () => new Promise<void>((resolve) => setTimeout(resolve, 0));
}

/**
 * 선택한 4세트+2세트 조합으로 낄 수 있는 디스크 6개의 모든 조합을 계산한다.
 * - 목표(마을 스펙)를 넘긴 조합이 있으면: 딜러는 피해 지수가 가장 높은 조합, 지원은 목표에 가장 가까운(초과가 적은) 조합.
 * - 넘긴 조합이 없으면: 목표와 차이가 가장 작은 조합.
 */
export async function searchBestFill(opts: SearchFillOptions): Promise<FillSearchOutcome> {
  const { baseBuild, myDisks, guide, fourName, twoName, characterRole } = opts;
  const fourSet = findSetEffect(fourName);
  const twoSet = findSetEffect(twoName);
  const startedAt = Date.now();
  if (!fourSet || !twoSet) {
    return { ok: false, reason: '추천 세트 정보를 찾지 못했습니다.', evaluated: 0, total: 0 };
  }
  const sameSet = fourSet.id === twoSet.id;
  const isSupport = characterRole === '지원';
  const dealer = isDealerRole(characterRole);
  const valid = guide.validSubstats.length > 0 ? guide.validSubstats : defaultValid(characterRole);
  const hasMainPrefs = (guide.mains[4]?.length ?? 0) + (guide.mains[5]?.length ?? 0) + (guide.mains[6]?.length ?? 0) > 0;
  const allowedMains = (slot: number): MainStatId[] =>
    slot >= 4 && slot <= 6 ? SLOT_MAIN_STATS[slot] ?? [] : [];

  type Pools = Record<number, Cand[]>;
  const makePools = (setId: string, restrict: boolean): Pools => {
    const pools: Pools = {};
    for (const slot of ALL_SLOTS) {
      pools[slot] = pruneCandidates(myDisks, setId, slot, restrict ? allowedMains(slot) : [], valid);
    }
    return pools;
  };
  const layoutsFor = (p4: Pools, p2: Pools): number[][] => {
    if (sameSet) return ALL_SLOTS.every((slot) => p4[slot].length > 0) ? [[1, 2, 3, 4, 5, 6]] : [];
    return FILL_PARTITIONS
      .filter((p) => p.four.every((s) => p4[s].length > 0) && p.two.every((s) => p2[s].length > 0))
      .map((p) => [...p.four, ...p.two]);
  };

  let usedFallbackMains = false;
  let pool4 = makePools(fourSet.id, hasMainPrefs);
  let pool2 = sameSet ? pool4 : makePools(twoSet.id, hasMainPrefs);
  let layouts = layoutsFor(pool4, pool2);
  if (layouts.length === 0 && hasMainPrefs) {
    // 추천 주옵션에 맞는 디스크가 부족하면 주옵션 제한을 풀고 보유 디스크 전체로 찾는다.
    usedFallbackMains = true;
    pool4 = makePools(fourSet.id, false);
    pool2 = sameSet ? pool4 : makePools(twoSet.id, false);
    layouts = layoutsFor(pool4, pool2);
  }
  if (layouts.length === 0) {
    return { ok: false, reason: '이 조합으로 낄 수 있는 디스크가 부족합니다.', evaluated: 0, total: 0 };
  }

  // 각 배치(layout)마다 슬롯 1~6에 들어갈 후보 배열과 전체 경우의 수를 구한다.
  interface Plan {
    arrays: Cand[][]; // index 0..5 → slot 1..6
    total: number;
  }
  const plans: Plan[] = [];
  let total = 0;
  const fourSlotSet = new Set<number>();
  for (const layout of layouts) {
    const arrays: Cand[][] = [];
    if (sameSet) {
      for (const slot of ALL_SLOTS) arrays.push(pool4[slot]);
    } else {
      // layout 앞 4개가 4세트 슬롯, 뒤 2개가 2세트 슬롯이다.
      fourSlotSet.clear();
      for (let i = 0; i < 4; i += 1) fourSlotSet.add(layout[i]);
      for (const slot of ALL_SLOTS) arrays.push(fourSlotSet.has(slot) ? pool4[slot] : pool2[slot]);
    }
    const count = arrays.reduce((acc, arr) => acc * arr.length, 1);
    if (count <= 0) continue;
    plans.push({ arrays, total: count });
    total += count;
  }
  if (plans.length === 0 || total <= 0) {
    return { ok: false, reason: '이 조합으로 낄 수 있는 디스크가 부족합니다.', evaluated: 0, total: 0 };
  }

  const targets = guide.targets;
  const sliceMs = opts.sliceMs ?? 16;
  const yieldNow = makeYield();
  let evaluated = 0;
  let metCount = 0;
  let lastYield = performance.now();
  let bestMet: Evaluated | null = null;
  let bestClose: Evaluated | null = null;

  const betterMet = (cand: Evaluated, best: Evaluated): boolean => {
    if (dealer) {
      if (Math.abs(cand.rawDamage - best.rawDamage) > 1e-6) return cand.rawDamage > best.rawDamage;
      if (Math.abs(cand.excess - best.excess) > 1e-9) return cand.excess < best.excess;
      return cand.quality > best.quality;
    }
    if (Math.abs(cand.excess - best.excess) > 1e-9) return cand.excess < best.excess;
    return cand.quality > best.quality;
  };
  const betterClose = (cand: Evaluated, best: Evaluated): boolean => {
    if (Math.abs(cand.deficit - best.deficit) > 1e-9) return cand.deficit < best.deficit;
    return cand.quality > best.quality;
  };

  opts.onProgress?.(0, total);
  for (const plan of plans) {
    const lens = plan.arrays.map((arr) => arr.length);
    const idx = [0, 0, 0, 0, 0, 0];
    for (let n = 0; n < plan.total; n += 1) {
      const picks: Cand[] = new Array(7);
      for (let s = 1; s <= 6; s += 1) picks[s] = plan.arrays[s - 1][idx[s - 1]];
      const disks: DiskState[] = ALL_SLOTS.map((slot) => picks[slot].state);
      const build: PresetBuild = { ...baseBuild, disks };
      const stats = statsForBuild(build);
      const evalResult = evaluateGuideTargets(targets, stats.townBase);
      evaluated += 1;
      if (evalResult.met) {
        metCount += 1;
        let damage: DealerDamage | null = null;
        if (dealer) damage = damageForBuild(build, characterRole, undefined, undefined, stats);
        const entry: Evaluated = {
          build,
          picks: ALL_SLOTS.map((slot) => picks[slot].disk),
          disks,
          stats,
          damage,
          targetRows: evalResult.rows,
          met: true,
          deficit: evalResult.deficit,
          excess: evalResult.excess,
          quality: ALL_SLOTS.reduce((sum, slot) => sum + picks[slot].quality, 0),
          rawDamage: damage?.raw ?? 0,
        };
        if (!bestMet || betterMet(entry, bestMet)) bestMet = entry;
      } else if (bestMet == null) {
        // 목표를 넘긴 조합이 아직 없을 때만 '가장 가까운 후보'를 추적한다.
        const entry: Evaluated = {
          build,
          picks: ALL_SLOTS.map((slot) => picks[slot].disk),
          disks,
          stats,
          damage: null,
          targetRows: evalResult.rows,
          met: false,
          deficit: evalResult.deficit,
          excess: evalResult.excess,
          quality: ALL_SLOTS.reduce((sum, slot) => sum + picks[slot].quality, 0),
          rawDamage: 0,
        };
        if (!bestClose || betterClose(entry, bestClose)) bestClose = entry;
      }

      // 다음 조합으로 넘어간다(6번 슬롯이 가장 빠르게 돈다).
      for (let s = 5; s >= 0; s -= 1) {
        idx[s] += 1;
        if (idx[s] < lens[s]) break;
        idx[s] = 0;
      }
      if ((evaluated & 31) === 0 || evaluated === total) {
        const now = performance.now();
        if (now - lastYield >= sliceMs || evaluated === total) {
          opts.onProgress?.(evaluated, total);
          if (evaluated < total) {
            await yieldNow();
            lastYield = performance.now();
          }
          if (opts.shouldCancel?.()) {
            return { ok: false, cancelled: true, evaluated, total };
          }
        }
      }
    }
  }

  const chosen = bestMet ?? bestClose;
  if (!chosen) {
    return { ok: false, reason: '조건에 맞는 디스크 조합을 찾지 못했습니다.', evaluated, total };
  }
  const strategy: FillStrategy = chosen.met ? (dealer && chosen.damage ? 'damage' : 'spec-fit') : 'closest';
  // 지원 포지션은 "이잘키 스펙만 맞추면" 되므로 피해량을 붙이지 않는다.
  const damage = isSupport ? null : chosen.damage;
  return {
    ok: true,
    build: chosen.build,
    picks: chosen.picks,
    disks: chosen.disks,
    stats: chosen.stats,
    damage,
    met: chosen.met,
    strategy,
    targetRows: chosen.targetRows,
    deficit: chosen.deficit,
    excess: chosen.excess,
    evaluated,
    total,
    metCount,
    elapsedMs: Date.now() - startedAt,
    fourName,
    twoName,
    usedFallbackMains,
  };
}

/** 프리셋의 6칸을 고른 디스크로 바꾼 빌드를 만든다. */
export function buildWithPickedDisks(base: PresetBuild, disks: DiskState[]): PresetBuild {
  return {
    ...base,
    disks: ALL_SLOTS.map((slot) => normalizeDisk(disks[slot - 1], slot)),
  };
}
