// 파티 디스크 최적화 — 3명이 서로 다른 디스크를 사용하면서 파티 전체 피해를 최대화하는 배치를 찾는다.

import { buildWithSets, statsForBuild, type MyDisk } from './account';
import { damageForBuild, isDealerRole } from './diskCompare';
import { prepareDiskSearch, runDiskSearch, type DiskSearchCandidate } from './diskSearch';
import { computeSynergy } from './partySynergy';
import { findSetEffect } from './build';
import type { Account, AccountPreset } from './account';
import type { PresetBuild, DiskState } from './types';
import type { PartyBuffMods } from './data/partyBuffs';

export interface PartyMemberInput {
  index: 0 | 1 | 2;
  characterId: string;
  role: string;
  build: PresetBuild;
  myDisks: MyDisk[];
  guide: import('./guideCatalog').CharacterGuide;
  enemyDef: number;
}

export interface CandidateBuild {
  memberIndex: 0 | 1 | 2;
  characterId: string;
  role: string;
  build: PresetBuild;
  disks: DiskState[];
  diskIds: string[];
  singleDamage: number;
}

export interface PartyCombo {
  builds: [CandidateBuild, CandidateBuild, CandidateBuild];
  partyDamage: number;
  memberDamages: [number, number, number];
}

export type PartyDiskMode = 'fast' | 'precise' | 'exact';

export interface PartyDiskSearchOptions {
  mode: PartyDiskMode;
  k: number;
  timeLimitMs: number;
  chunkSize?: number;
  shouldCancel?: () => boolean;
  onProgress?: (evaluated: number, total: number, elapsedMs: number) => void;
  onResult?: (best: PartyCombo) => void;
}

export interface PartyDiskSearchResult {
  best: PartyCombo | null;
  top: PartyCombo[];
  evaluated: number;
  total: number;
  completed: boolean;
  cancelled: boolean;
  elapsedMs: number;
}

export interface IterativeOptimizeOptions {
  maxIterations: number;
  onProgress?: (iteration: number, improved: boolean) => void;
}

export interface IterativeOptimizeResult {
  combo: PartyCombo;
  iterations: number;
  improved: boolean;
}

function currentBuildCandidate(member: PartyMemberInput): CandidateBuild {
  const disks = (member.build.disks ?? []).map((d, i) =>
    d ? { ...d, slot: i + 1 } : d,
  ) as DiskState[];
  return {
    memberIndex: member.index,
    characterId: member.characterId,
    role: member.role,
    build: member.build,
    disks,
    diskIds: (member.build.disks ?? []).map((d: any) => d?.id ?? ''),
    singleDamage: 0,
  };
}

export async function generateMemberCandidates(
  member: PartyMemberInput,
  k: number,
  timeLimitMs: number,
  onProgress?: (done: number, total: number) => void,
): Promise<CandidateBuild[]> {
  if (!isDealerRole(member.role)) {
    return [currentBuildCandidate(member)];
  }

  const combos: { fourName: string; twoName: string }[] = [];
  for (const fourName of member.guide.four ?? []) {
    for (const twoName of member.guide.two ?? []) {
      combos.push({ fourName, twoName });
    }
  }
  if (combos.length === 0) {
    const effective = buildWithSets(member.build);
    const fourSet = effective.set4Id;
    const twoSet = effective.set2Id;
    if (fourSet && twoSet) {
      const fourName = findSetEffect(fourSet)?.name ?? '';
      const twoName = findSetEffect(twoSet)?.name ?? '';
      if (fourName && twoName) combos.push({ fourName, twoName });
    }
  }
  if (combos.length === 0) {
    return [currentBuildCandidate(member)];
  }

  const allCandidates: CandidateBuild[] = [];
  const seenBuilds = new Set<string>();

  for (const combo of combos) {
    if (allCandidates.length >= k) break;

    const prepResult = prepareDiskSearch({
      baseBuild: member.build,
      myDisks: member.myDisks,
      guide: member.guide,
      fourName: combo.fourName,
      twoName: combo.twoName,
      characterRole: member.role,
      enemyDef: member.enemyDef,
    });

    if (!prepResult.ok) continue;

    const searchResult = await runDiskSearch({
      baseBuild: member.build,
      myDisks: member.myDisks,
      guide: member.guide,
      fourName: combo.fourName,
      twoName: combo.twoName,
      characterRole: member.role,
      enemyDef: member.enemyDef,
      prepared: prepResult.prepared,
      timeLimitMs,
      preferDamage: true,
      onProgress,
    });

    if (!searchResult.ok) continue;

    const candidates: DiskSearchCandidate[] = [...(searchResult.top ?? [])];
    if (searchResult.build) {
      const isDuplicate = candidates.some(
        (c) => JSON.stringify(c.build.disks) === JSON.stringify(searchResult.build.disks),
      );
      if (!isDuplicate) {
        candidates.unshift({
          build: searchResult.build,
          picks: searchResult.picks,
          disks: searchResult.disks,
          stats: searchResult.stats,
          damage: searchResult.damage,
          rawDamage: searchResult.damage?.raw ?? 0,
          met: searchResult.met,
          targetRows: searchResult.targetRows,
          deficit: searchResult.deficit,
          excess: searchResult.excess,
          quality: 0,
        } as DiskSearchCandidate);
      }
    }

    for (const cand of candidates) {
      if (allCandidates.length >= k) break;
      const key = JSON.stringify(cand.build.disks);
      if (seenBuilds.has(key)) continue;
      seenBuilds.add(key);

      allCandidates.push({
        memberIndex: member.index,
        characterId: member.characterId,
        role: member.role,
        build: cand.build,
        disks: cand.disks,
        diskIds: cand.picks.map((p) => p.id),
        singleDamage: cand.rawDamage,
      });
    }
  }

  if (allCandidates.length === 0) {
    return [currentBuildCandidate(member)];
  }

  allCandidates.sort((a, b) => b.singleDamage - a.singleDamage);
  return allCandidates.slice(0, k);
}

export function hasDiskOverlap(builds: CandidateBuild[]): boolean {
  const ids = new Set<string>();
  for (const b of builds) {
    for (const id of b.diskIds) {
      if (id && ids.has(id)) return true;
      if (id) ids.add(id);
    }
  }
  return false;
}

export function calcPartyDamage(
  builds: PresetBuild[],
  characterIds: string[],
  enemyDef: number,
): number {
  const presets: AccountPreset[] = builds.map((build, i) => ({
    id: `opt-${i}`,
    name: `member-${i}`,
    characterId: characterIds[i],
    build,
    valid: [],
    goals: { mode: 'auto', perDisk: [], total: 0 },
    createdAt: 0,
    updatedAt: 0,
  }));

  const account = {
    presets,
    myDisks: [],
    settings: {} as any,
    meta: {} as any,
    version: 1,
  } as unknown as Account;

  const synergy = computeSynergy(account, presets);
  return synergy.teamDamageRaw;
}

export function estimatePartyCombos(candidateCounts: number[]): {
  total: number;
  estimatedMs: number;
} {
  const total = candidateCounts.reduce((acc, c) => acc * c, 1);
  const msPerCombo = 1.18;
  return { total, estimatedMs: total * msPerCombo };
}

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function insertTopCombo(list: PartyCombo[], item: PartyCombo, max: number): void {
  let idx = list.findIndex((existing) => item.partyDamage > existing.partyDamage);
  if (idx === -1) idx = list.length;
  if (idx >= max) return;
  list.splice(idx, 0, item);
  if (list.length > max) list.length = max;
}

export async function runPartyDiskSearch(
  members: PartyMemberInput[],
  candidates: CandidateBuild[][],
  options: PartyDiskSearchOptions,
): Promise<PartyDiskSearchResult> {
  const startedAt = performance.now();
  const chunkSize = options.chunkSize ?? 500;
  const topMax = 10;

  if (members.length !== 3) {
    return {
      best: null, top: [], evaluated: 0, total: 0,
      completed: false, cancelled: true, elapsedMs: 0,
    };
  }

  const [c0, c1, c2] = candidates;
  const total = c0.length * c1.length * c2.length;

  let evaluated = 0;
  let cancelled = false;
  let completed = false;
  let best: PartyCombo | null = null;
  const top: PartyCombo[] = [];

  const characterIds = members.map((m) => m.characterId);

  outer: for (let i0 = 0; i0 < c0.length; i0++) {
    for (let i1 = 0; i1 < c1.length; i1++) {
      if (hasDiskOverlap([c0[i0], c1[i1]])) continue;

      for (let i2 = 0; i2 < c2.length; i2++) {
        if (hasDiskOverlap([c0[i0], c1[i1], c2[i2]])) continue;

        const builds = [c0[i0].build, c1[i1].build, c2[i2].build];
        const partyDamage = calcPartyDamage(builds, characterIds, members[0].enemyDef);

        const combo: PartyCombo = {
          builds: [c0[i0], c1[i1], c2[i2]],
          partyDamage,
          memberDamages: [0, 0, 0],
        };

        if (best === null || partyDamage > best.partyDamage) {
          best = combo;
          options.onResult?.(combo);
        }
        insertTopCombo(top, combo, topMax);

        evaluated++;

        if (evaluated % 100 === 0) {
          const elapsed = performance.now() - startedAt;
          options.onProgress?.(evaluated, total, elapsed);
        }

        if (evaluated % chunkSize === 0) {
          if (options.timeLimitMs > 0 && performance.now() - startedAt > options.timeLimitMs) {
            completed = false;
            break outer;
          }
          if (options.shouldCancel?.()) {
            cancelled = true;
            break outer;
          }
          await yieldToUI();
        }
      }
      if (cancelled) break;
    }
    if (cancelled) break;
  }

  if (!cancelled && evaluated >= total) {
    completed = true;
  }

  const elapsedMs = performance.now() - startedAt;
  options.onProgress?.(evaluated, total, elapsedMs);

  return {
    best, top, evaluated, total, completed, cancelled, elapsedMs,
  };
}

// ---------------------------------------------------------------------------
// 반복 최적화 (Phase 3) — coordinate descent
// ---------------------------------------------------------------------------

/**
 * 멤버별로 번갈아 최적화하여 국소 최적에서 탈출한다.
 * 각 반복에서 한 멤버를 고정하지 않고, 나머지 2명을 고정한 채
 * 해당 멤버의 최적 빌드를 후보 중에서 찾는다.
 */
export async function iterativeOptimize(
  members: PartyMemberInput[],
  candidates: CandidateBuild[][],
  options: IterativeOptimizeOptions,
): Promise<IterativeOptimizeResult> {
  const maxIter = options.maxIterations ?? 5;
  const characterIds = members.map((m) => m.characterId);
  const enemyDef = members[0].enemyDef;

  // 초기: 각 멤버의 단일 피해 최고 후보 (또는 현재 빌드).
  let current: [CandidateBuild, CandidateBuild, CandidateBuild] = [
    candidates[0][0] ?? currentBuildCandidate(members[0]),
    candidates[1][0] ?? currentBuildCandidate(members[1]),
    candidates[2][0] ?? currentBuildCandidate(members[2]),
  ];

  // 초기 파티 피해 계산.
  let currentDamage = calcPartyDamage(
    [current[0].build, current[1].build, current[2].build],
    characterIds,
    enemyDef,
  );

  let improved = false;
  let iteration = 0;

  for (let iter = 0; iter < maxIter; iter++) {
    iteration = iter + 1;
    let iterImproved = false;

    // 멤버 0 최적화.
    for (let mi = 0; mi < 3; mi++) {
      const otherIndices = [0, 1, 2].filter((i) => i !== mi) as [number, number];
      const otherBuilds = [current[otherIndices[0]], current[otherIndices[1]]];

      let bestCandidate: CandidateBuild | null = null;
      let bestDamage = currentDamage;

      for (const cand of candidates[mi]) {
        // 디스크 중복 검사.
        if (hasDiskOverlap([cand, otherBuilds[0], otherBuilds[1]])) continue;

        const testBuilds = [...current.map((c) => c.build)] as PresetBuild[];
        testBuilds[mi] = cand.build;

        const testDamage = calcPartyDamage(testBuilds, characterIds, enemyDef);
        if (testDamage > bestDamage + 1e-9) {
          bestDamage = testDamage;
          bestCandidate = cand;
        }
      }

      if (bestCandidate) {
        current[mi] = bestCandidate;
        currentDamage = bestDamage;
        iterImproved = true;
      }
    }

    improved = improved || iterImproved;
    options.onProgress?.(iteration, iterImproved);

    if (!iterImproved) break;
  }

  const combo: PartyCombo = {
    builds: [current[0], current[1], current[2]],
    partyDamage: currentDamage,
    memberDamages: [0, 0, 0],
  };

  return {
    combo,
    iterations: iteration,
    improved,
  };
}
