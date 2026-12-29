// 프리셋 6칸 최적 탐색 — 딜러 캐릭터의 최종 피해량을 최대화하는 디스크 조합을 찾는다.
// 1) 디스크를 실제 피해 기여도(피해 지수 증가분)로 평가해 정렬
// 2) 슬롯·주옵션 그룹별 하위 X% 제외(그룹마다 최소 1개는 보호)
// 3) 남은 후보의 조합 수 × 조합 1개당 고정 시간(PER_COMBO_MS)으로 예상 시간 산출
// 4) 허용 시간을 넘으면 제외 비율을 1%씩 올려 맞춘다
// 5) 남은 후보의 모든 유효 조합을 실제 스탯·피해 공식으로 계산한다
//
// 가지치기(Branch and Bound)는 넣지 않는다. 캐릭터 패시브·조건부 세트·전환 효과까지
// 포함한 "정확한 최대 피해 상한"을 모든 캐릭터에서 보장할 수 없기 때문이다.
// 대신 같은 슬롯·세트·주옵션 안의 중복·열등 디스크만 정확하게 제거한다.

import { buildWithSets, defaultValid, deriveSets, statsForBuild, type MyDisk } from './account';
import { findSetEffect, normalizeDisk } from './build';
import { MAIN_STAT_MAX, mainStatAtLevel } from './damageImport';
import { SUBSTATS, SUBSTAT_IDS, SLOT_MAIN_STATS } from './defs';
import { isDealerRole, myDiskState, townDamageForBuild, type DealerDamage } from './diskCompare';
import {
  FILL_PARTITIONS,
  evaluateGuideTargets,
  type FillSearchFailure,
  type FillTargetRow,
} from './fillOptimizer';
import type { GuideTarget, CharacterGuide } from './guideCatalog';
import type { DiskState, MainStatId, PresetBuild, SubstatId } from './types';
import type { TotalStats } from './totalStats';

const ALL_SLOTS = [1, 2, 3, 4, 5, 6] as const;

export const DEFAULT_TIME_LIMIT_MS = 180_000;
export const MIN_TIME_LIMIT_MS = 10_000;
export const MAX_TIME_LIMIT_MS = 30 * 60_000;
export const DEFAULT_EXCLUDE_PCT = 0;
/** 허용 시간에 맞출 때 올려 보는 제외 비율 단계(%). */
export const EXCLUDE_STEPS = [5, 7, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90];
export const TOP_CANDIDATE_COUNT = 3;

/**
 * 조합 1개를 계산하는 데 걸리는 시간(ms). 실제로 재지 않고 이 고정값을 쓴다.
 * 이 환경의 브라우저에서 실측(2026-12-29, 화면 양보 포함):
 * 강공 0.029ms(122,880조합 3.5초), 이상 0.027ms(184,320조합 5.0초),
 * 명파 0.030ms(184,320조합 5.6초). 느린 기기 여유를 약 2배 두고 0.06ms로 정한다.
 * 이 값이 고정이라 같은 조건이면 예상 시간과 제외 디스크 수가 항상 같다.
 */
export const PER_COMBO_MS = 0.06;

export interface DiskSearchSetup {
  baseBuild: PresetBuild;
  myDisks: MyDisk[];
  guide: CharacterGuide;
  fourName: string;
  twoName: string;
  characterRole: string;
  /** 전투 조건: 적 방어력. 기본 952.8. */
  enemyDef?: number;
  /** 첫 제외 비율(%). 기본 0. */
  startExcludePct?: number;
  /** 슬롯 4·5·6에서 추천 주옵션과 무관하게 모든 디스크를 후보에 포함한다. */
  includeAllMains?: boolean;
  /** 목표 충족 여부와 관계없이 피해 지수가 가장 높은 조합을 고른다. */
  preferDamage?: boolean;
  /** 현재 세팅보다 피해 지수가 낮은 조합은 고르지 않는다. 모두 낮으면 현재 세팅을 유지한다. */
  forbidLowerDamage?: boolean;
  /** 제외 비율 단계(%). 기본 EXCLUDE_STEPS. */
  excludeSteps?: number[];
}

export interface ScoredDiskCandidate {
  disk: MyDisk;
  state: DiskState;
  /** 부옵션 기여 수치 벡터(SUBSTAT_IDS 순서). 열등 판정에 쓴다. */
  values: number[];
  /** 유효 부옵션 롤 합계. 동점일 때만 쓴다. */
  quality: number;
  /** 유효하지 않은 옵션도 낮게 평가한 대체 점수(피해 계산 불가 시). */
  fallback: number;
  /** 실제 피해 지수 증가분(또는 대체 점수). 높을수록 좋다. */
  score: number;
  signature: string;
}

export interface CandidateGroup {
  setId: string;
  slot: number;
  mainStat: MainStatId;
  /** 이 그룹에 들어온 원본 디스크 수(정리 전). */
  rawCount: number;
  /** 중복·열등 정리 후, 점수 내림차순. */
  cands: ScoredDiskCandidate[];
}

export interface PreparedLayout {
  four: number[];
  two: number[];
}

export interface PreparedDiskSearch {
  baseBuild: PresetBuild;
  role: string;
  enemyDef: number;
  fourName: string;
  twoName: string;
  fourId: string;
  twoId: string;
  sameSet: boolean;
  targets: GuideTarget[];
  valid: SubstatId[];
  steps: number[];
  startPct: number;
  groups: CandidateGroup[];
  layouts: PreparedLayout[];
  /** 제외 전(정리 후) 후보 디스크 수와 조합 수. */
  dedupedCount: number;
  unprunedCombos: number;
  /** 전체 원본 후보 수(정리 전)와 중복·열등 제거 수. */
  originalCount: number;
  /** 원본 후보에 포함된 디스크 id 목록(조합 간 중복 집계용). */
  originalDiskIds?: string[];
  /** 정리 후 남은 후보 디스크 id 목록(조합 간 중복 집계용). */
  dedupedDiskIds?: string[];
  exactRemoved: number;
  usedFallbackMains: boolean;
  /** 조합당 예상 계산 시간(ms). 고정값 PER_COMBO_MS. */
  perComboMs: number;
  prepareMs: number;
}

export type PreparedDiskSearchResult =
  | { ok: true; prepared: PreparedDiskSearch }
  | { ok: false; reason: string };

export interface DiskSearchPlan {
  appliedPct: number;
  startPct: number;
  raisedExclusion: boolean;
  originalCount: number;
  dedupedCount: number;
  exactRemoved: number;
  keptCount: number;
  excludedCount: number;
  excludedPct: number;
  scoreExcludedCount: number;
  totalCombos: number;
  unprunedCombos: number;
  estimatedMs: number;
  perComboMs: number;
  timeLimitMs: number;
  fits: boolean;
  usedFallbackMains: boolean;
}

export interface DiskSearchCandidate {
  build: PresetBuild;
  picks: MyDisk[];
  disks: DiskState[];
  stats: TotalStats;
  damage: DealerDamage | null;
  rawDamage: number;
  met: boolean;
  targetRows: FillTargetRow[];
  deficit: number;
  excess: number;
  quality: number;
}

export type DiskSearchStrategy = 'damage' | 'closest' | 'damage-first' | 'keep-current';
/** absolute: 원본 후보 전체 탐색, pruned: 후보 축소 후 탐색, time-limited: 시간 제한으로 일부만 탐색. */
export type DiskSearchOptimality = 'absolute' | 'pruned' | 'time-limited';

export interface DiskSearchResult {
  ok: true;
  build: PresetBuild;
  picks: MyDisk[];
  disks: DiskState[];
  stats: TotalStats;
  damage: DealerDamage | null;
  baseline: { damage: DealerDamage | null; raw: number };
  damageDeltaPct: number | null;
  met: boolean;
  strategy: DiskSearchStrategy;
  optimality: DiskSearchOptimality;
  targetRows: FillTargetRow[];
  deficit: number;
  excess: number;
  /** 최고 조합이 [0], 이어서 차순위(최대 2개). */
  top: DiskSearchCandidate[];
  evaluated: number;
  total: number;
  metCount: number;
  elapsedMs: number;
  completed: boolean;
  timeLimitMs: number;
  estimatedMs: number;
  perComboMs: number;
  appliedPct: number;
  startPct: number;
  raisedExclusion: boolean;
  originalCount: number;
  dedupedCount: number;
  exactRemoved: number;
  keptCount: number;
  excludedCount: number;
  excludedPct: number;
  scoreExcludedCount: number;
  unprunedCombos: number;
  pruned: boolean;
  fourName: string;
  twoName: string;
  sameSet: boolean;
  setOk: boolean;
  usedFallbackMains: boolean;
  enemyDef: number;
  role: string;
  /** '추천된 디스크 종류 모두 포함'으로 여러 추천 조합을 함께 계산했을 때 비교한 조합 목록. */
  comparedCombos?: { fourName: string; twoName: string; sameSet: boolean }[];
}

export interface DiskSearchRunOptions extends DiskSearchSetup {
  /** 계산 허용 시간(ms). 기본 3분. */
  timeLimitMs?: number;
  shouldCancel?: () => boolean;
  onProgress?: (done: number, total: number) => void;
  /** 한 번에 계산한 뒤 화면에 양보할 최대 시간(ms). */
  sliceMs?: number;
  /** UI에서 미리 계산해 둔 준비 결과. 같은 설정일 때만 넘긴다. */
  prepared?: PreparedDiskSearch;
  /** false면 허용 시간을 넘어도 제외 비율을 올리지 않는다. '제외하는 디스크 없이 계산'에 쓴다. */
  allowExclusion?: boolean;
}

export type DiskSearchOutcome = DiskSearchResult | FillSearchFailure;

function clampTimeLimit(ms: number | undefined): number {
  if (ms === Number.POSITIVE_INFINITY) return Number.POSITIVE_INFINITY;
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return DEFAULT_TIME_LIMIT_MS;
  return Math.max(0, ms);
}

function sanitizeEnemyDef(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 952.8;
}

function combineSteps(startPct: number, extra?: number[]): number[] {
  const raw = [startPct, ...(extra && extra.length ? extra : EXCLUDE_STEPS)];
  const out: number[] = [];
  for (const p of raw) {
    if (!Number.isFinite(p) || p < 0 || p >= 100) continue;
    const v = Math.floor(p);
    if (!out.includes(v)) out.push(v);
  }
  out.sort((a, b) => a - b);
  return out;
}

function valueVector(state: DiskState): number[] {
  const values = SUBSTAT_IDS.map((id) => {
    const sub = state.substats.find((s) => s.id === id);
    if (!sub) return 0;
    const roll = SUBSTATS.find((m) => m.id === id)?.roll ?? 0;
    return roll * (Math.max(0, sub.rolls) + 1);
  });
  // 같은 주옵션 묶음 안에서는 레벨이 높을수록 주옵션 수치가 크다. 열등 판정에 함께 넣는다.
  values.push(mainStatAtLevel(MAIN_STAT_MAX[state.mainStat] ?? 0, state.level));
  return values;
}

function signatureOf(state: DiskState): string {
  return [
    `${state.level}`,
    ...state.substats.map((s) => `${s.id}:${s.rolls}`).sort(),
  ].join('|');
}

function validQuality(state: DiskState, valid: SubstatId[]): number {
  let sum = 0;
  for (const s of state.substats) {
    if (!valid.includes(s.id)) continue;
    const roll = SUBSTATS.find((m) => m.id === s.id)?.roll ?? 0;
    sum += roll * (Math.max(0, s.rolls) + 1);
  }
  return sum;
}

/** 피해 계산을 쓸 수 없을 때의 대체 점수. 유효하지 않은 옵션은 아주 낮게 본다. */
function fallbackScore(state: DiskState, valid: SubstatId[]): number {
  let sum = 0;
  for (const s of state.substats) {
    const roll = SUBSTATS.find((m) => m.id === s.id)?.roll ?? 0;
    const value = roll * (Math.max(0, s.rolls) + 1);
    sum += value * (valid.includes(s.id) ? 1 : 0.05);
  }
  return sum;
}

function geValues(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] + 1e-9 < b[i]) return false;
  }
  return true;
}

/** 피해 지수 기여도가 이 정도 안이면 같은 성능으로 본다(상대 오차). */
const SCORE_TIE_REL = 1e-6;

/** 두 후보의 성능(피해 지수 기여도)이 같은지. */
function sameScore(a: number, b: number): boolean {
  return Math.abs(a - b) <= SCORE_TIE_REL * Math.max(1, Math.abs(a), Math.abs(b));
}

/** 성능 내림차순. 성능이 정확히 같을 때만 유효 롤·대체 점수·등록 순으로 순서를 고정한다. */
function compareScored(a: ScoredDiskCandidate, b: ScoredDiskCandidate): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.quality !== b.quality) return b.quality - a.quality;
  if (a.fallback !== b.fallback) return b.fallback - a.fallback;
  return b.disk.createdAt - a.disk.createdAt || a.disk.id.localeCompare(b.disk.id);
}

interface RawGroup {
  setId: string;
  slot: number;
  mainStat: MainStatId;
  disks: MyDisk[];
}

function allowedMainsFor(guide: CharacterGuide, slot: number): MainStatId[] {
  if (slot === 4 || slot === 5 || slot === 6) {
    // 캐릭터별 추천 주옵션 외에도 슬롯에서 가능한 모든 주옵션을 허용한다.
    return SLOT_MAIN_STATS[slot] ?? [];
  }
  return [];
}

function collectRawGroups(
  myDisks: MyDisk[],
  setId: string,
  restrictMains: boolean,
  guide: CharacterGuide,
): RawGroup[] {
  const map = new Map<string, RawGroup>();
  for (const disk of myDisks) {
    if (disk.setId !== setId) continue;
    if (disk.slot < 1 || disk.slot > 6) continue;
    if (restrictMains) {
      const mains = allowedMainsFor(guide, disk.slot);
      if (mains.length > 0 && !mains.includes(disk.mainStat)) continue;
    }
    const key = `${disk.slot}|${disk.mainStat}`;
    const existing = map.get(key);
    if (existing) existing.disks.push(disk);
    else map.set(key, { setId, slot: disk.slot, mainStat: disk.mainStat, disks: [disk] });
  }
  return [...map.values()];
}

function feasibleLayouts(
  groupsFour: RawGroup[],
  groupsTwo: RawGroup[],
  sameSet: boolean,
): PreparedLayout[] {
  const has = (groups: RawGroup[], slot: number) => groups.some((g) => g.slot === slot && g.disks.length > 0);
  if (sameSet) {
    return ALL_SLOTS.every((slot) => has(groupsFour, slot)) ? [{ four: [...ALL_SLOTS], two: [] }] : [];
  }
  return FILL_PARTITIONS.filter(
    (p) => p.four.every((slot) => has(groupsFour, slot)) && p.two.every((slot) => has(groupsTwo, slot)),
  ).map((p) => ({ four: [...p.four], two: [...p.two] }));
}

function usedSlotKeys(layouts: PreparedLayout[], fourId: string, twoId: string, sameSet: boolean): Set<string> {
  const keys = new Set<string>();
  if (sameSet) {
    for (const slot of ALL_SLOTS) keys.add(`${fourId}|${slot}`);
    return keys;
  }
  for (const layout of layouts) {
    for (const slot of layout.four) keys.add(`${fourId}|${slot}`);
    for (const slot of layout.two) keys.add(`${twoId}|${slot}`);
  }
  return keys;
}

function exactPruneGroup(raw: MyDisk[], valid: SubstatId[]): { cands: ScoredDiskCandidate[]; removed: number } {
  const sorted = [...raw].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
  const unique: ScoredDiskCandidate[] = [];
  const seen = new Set<string>();
  for (const disk of sorted) {
    const state = myDiskState(disk);
    const signature = signatureOf(state);
    if (seen.has(signature)) continue;
    seen.add(signature);
    unique.push({
      disk,
      state,
      values: valueVector(state),
      quality: validQuality(state, valid),
      fallback: fallbackScore(state, valid),
      score: 0,
      signature,
    });
  }
  // 같은 슬롯·세트·주옵션에서 모든 부옵션이 같거나 더 좋은 디스크만 남긴다.
  const kept: ScoredDiskCandidate[] = [];
  for (const cand of unique) {
    if (kept.some((other) => geValues(other.values, cand.values))) continue;
    for (let i = kept.length - 1; i >= 0; i -= 1) {
      if (geValues(cand.values, kept[i].values)) kept.splice(i, 1);
    }
    kept.push(cand);
  }
  return { cands: kept, removed: raw.length - kept.length };
}

function keptCands(group: CandidateGroup, pct: number): ScoredDiskCandidate[] {
  const n = group.cands.length;
  if (pct <= 0 || n <= 1) return group.cands;
  const drop = Math.min(n - 1, Math.floor((n * pct) / 100 + 1e-9));
  return drop > 0 ? group.cands.slice(0, n - drop) : group.cands;
}

interface PoolSource {
  groups: CandidateGroup[];
  layouts: PreparedLayout[];
  fourId: string;
  twoId: string;
  sameSet: boolean;
}

interface PoolSnapshot {
  pools: Map<string, ScoredDiskCandidate[]>;
  keptCount: number;
  totalCombos: number;
}

/** 그룹별로 남긴 후보 목록에서 슬롯 풀과 조합 수를 만든다. */
function snapshotFromKept(source: PoolSource, keptLists: ScoredDiskCandidate[][]): PoolSnapshot {
  const pools = new Map<string, ScoredDiskCandidate[]>();
  let keptCount = 0;
  for (let i = 0; i < source.groups.length; i += 1) {
    const group = source.groups[i];
    const kept = keptLists[i] ?? [];
    keptCount += kept.length;
    const key = `${group.setId}|${group.slot}`;
    const arr = pools.get(key) ?? [];
    for (const cand of kept) arr.push(cand);
    pools.set(key, arr);
  }
  for (const arr of pools.values()) arr.sort(compareScored);
  let totalCombos = 0;
  for (const layout of source.layouts) {
    let product = 1;
    if (source.sameSet) {
      for (const slot of ALL_SLOTS) product *= pools.get(`${source.fourId}|${slot}`)?.length ?? 0;
    } else {
      for (const slot of layout.four) product *= pools.get(`${source.fourId}|${slot}`)?.length ?? 0;
      for (const slot of layout.two) product *= pools.get(`${source.twoId}|${slot}`)?.length ?? 0;
    }
    totalCombos += product;
  }
  return { pools, keptCount, totalCombos };
}

function buildPoolsAt(source: PoolSource, pct: number): PoolSnapshot {
  return snapshotFromKept(source, source.groups.map((group) => keptCands(group, pct)));
}

interface RunPlan {
  arrays: ScoredDiskCandidate[][];
  count: number;
}

function buildRunPlansFromKept(source: PoolSource, keptLists: ScoredDiskCandidate[][]): RunPlan[] {
  const { pools } = snapshotFromKept(source, keptLists);
  const plans: RunPlan[] = [];
  for (const layout of source.layouts) {
    const arrays: ScoredDiskCandidate[][] = [];
    for (let slot = 1; slot <= 6; slot += 1) {
      const setId = source.sameSet
        ? source.fourId
        : layout.four.includes(slot)
          ? source.fourId
          : source.twoId;
      arrays.push(pools.get(`${setId}|${slot}`) ?? []);
    }
    const count = arrays.reduce((acc, arr) => acc * arr.length, 1);
    if (count > 0) plans.push({ arrays, count });
  }
  return plans;
}

function buildRunPlans(source: PoolSource, pct: number): RunPlan[] {
  return buildRunPlansFromKept(source, source.groups.map((group) => keptCands(group, pct)));
}

/** 슬롯 1~6에 넣을 디스크 후보를 빈 줄 없이(주옵션만 있는 디스크) 만든다. 점수 기준선용. */
function blankDisk(slot: number, setId: string, mainStat: MainStatId): DiskState {
  return normalizeDisk({ slot, setId, mainStat, level: 15, initialLines: 4, substats: [] }, slot);
}

/**
 * 디스크 분류·점수 평가·후보 정리·조합 수 산정까지 미리 계산한다.
 * 시간 제한 값이 바뀔 때는 다시 계산하지 않고 chooseDiskSearchPlan만 다시 부르면 된다.
 */
export function prepareDiskSearch(setup: DiskSearchSetup): PreparedDiskSearchResult {
  const startedAt = performance.now();
  const { baseBuild, myDisks, guide, fourName, twoName, characterRole } = setup;
  if (!isDealerRole(characterRole)) {
    return { ok: false, reason: '피해량 최적화는 딜러 포지션(강공·이상·명파·단조)에서만 쓸 수 있습니다.' };
  }
  const fourSet = findSetEffect(fourName);
  const twoSet = findSetEffect(twoName);
  if (!fourSet || !twoSet) {
    return { ok: false, reason: '선택한 세트 정보를 찾지 못했습니다.' };
  }
  const sameSet = fourSet.id === twoSet.id;
  const enemyDef = sanitizeEnemyDef(setup.enemyDef);
  const valid = guide.validSubstats.length > 0 ? guide.validSubstats : defaultValid(characterRole);
  const startPct = Number.isFinite(setup.startExcludePct)
    ? Math.max(0, Math.min(99, Math.floor(setup.startExcludePct ?? DEFAULT_EXCLUDE_PCT)))
    : DEFAULT_EXCLUDE_PCT;
  const steps = combineSteps(startPct, setup.excludeSteps);
  const hasMainPrefs =
    (guide.mains[4]?.length ?? 0) + (guide.mains[5]?.length ?? 0) + (guide.mains[6]?.length ?? 0) > 0;
  const includeAllMains = setup.includeAllMains === true;

  let restrictMains = hasMainPrefs && !includeAllMains;
  let rawFour = collectRawGroups(myDisks, fourSet.id, restrictMains, guide);
  let rawTwo = sameSet ? rawFour : collectRawGroups(myDisks, twoSet.id, restrictMains, guide);
  let layouts = feasibleLayouts(rawFour, rawTwo, sameSet);
  let usedFallbackMains = false;
  if (layouts.length === 0 && hasMainPrefs && !includeAllMains) {
    // 추천 주옵션에 맞는 디스크가 부족하면 주옵션 제한을 풀고 보유 디스크 전체로 찾는다.
    usedFallbackMains = true;
    restrictMains = false;
    rawFour = collectRawGroups(myDisks, fourSet.id, false, guide);
    rawTwo = sameSet ? rawFour : collectRawGroups(myDisks, twoSet.id, false, guide);
    layouts = feasibleLayouts(rawFour, rawTwo, sameSet);
  }
  if (layouts.length === 0) {
    return { ok: false, reason: '선택한 4세트+2세트 조합으로 낄 수 있는 디스크가 부족합니다.' };
  }
  const usedKeys = usedSlotKeys(layouts, fourSet.id, twoSet.id, sameSet);

  // 1차: 그룹별 중복·열등 정리.
  let originalCount = 0;
  const originalDiskIds: string[] = [];
  let dedupedCount = 0;
  const dedupedDiskIds: string[] = [];
  let exactRemoved = 0;
  const groups: CandidateGroup[] = [];
  for (const raw of [...rawFour, ...(sameSet ? [] : rawTwo)]) {
    if (!usedKeys.has(`${raw.setId}|${raw.slot}`)) continue;
    const { cands, removed } = exactPruneGroup(raw.disks, valid);
    originalCount += raw.disks.length;
    originalDiskIds.push(...raw.disks.map((disk) => disk.id));
    dedupedCount += cands.length;
    dedupedDiskIds.push(...cands.map((cand) => cand.disk.id));
    exactRemoved += removed;
    groups.push({ setId: raw.setId, slot: raw.slot, mainStat: raw.mainStat, rawCount: raw.disks.length, cands });
  }
  if (groups.length === 0 || dedupedCount === 0) {
    return { ok: false, reason: '선택한 세트에 계산할 디스크가 없습니다.' };
  }

  // 기준 빌드: 처음에는 슬롯마다 유효 롤이 가장 많은 디스크를 넣는다.
  const bestByQuality = new Map<string, ScoredDiskCandidate>();
  for (const group of groups) {
    const key = `${group.setId}|${group.slot}`;
    for (const cand of group.cands) {
      const current = bestByQuality.get(key);
      if (
        !current ||
        cand.quality > current.quality + 1e-9 ||
        (Math.abs(cand.quality - current.quality) <= 1e-9 &&
          (cand.fallback > current.fallback + 1e-9 ||
            (Math.abs(cand.fallback - current.fallback) <= 1e-9 &&
              (cand.disk.createdAt > current.disk.createdAt ||
                (cand.disk.createdAt === current.disk.createdAt && cand.disk.id.localeCompare(current.disk.id) < 0)))))
      ) {
        bestByQuality.set(key, cand);
      }
    }
  }
  const setAt = (layout: PreparedLayout, slot: number): string =>
    sameSet ? fourSet.id : layout.four.includes(slot) ? fourSet.id : twoSet.id;
  const layoutForGroup = (group: CandidateGroup): PreparedLayout => {
    if (sameSet) return layouts[0];
    const found =
      group.setId === fourSet.id
        ? layouts.find((l) => l.four.includes(group.slot))
        : layouts.find((l) => l.two.includes(group.slot));
    return found ?? layouts[0];
  };
  const refDisksFor = (
    layout: PreparedLayout,
    targetSlot: number,
    refs: Map<string, ScoredDiskCandidate>,
  ): DiskState[] =>
    ALL_SLOTS.map((slot) => {
      if (slot === targetSlot) return blankDisk(slot, setAt(layout, slot), 'hpFlat');
      const setId = setAt(layout, slot);
      const ref = refs.get(`${setId}|${slot}`);
      return ref ? ref.state : normalizeDisk({ slot, level: 15, initialLines: 4 }, slot);
    });

  // 성능 점수: 후보를 기준 빌드의 제 슬롯에 넣었을 때의 마을 스펙 피해 지수 변화(빈 부옵션 디스크 대비).
  // 기준 빌드의 다른 슬롯은 직전 패스에서 전체 피해가 가장 높았던 디스크를 쓴다.
  // 최종 조합에 가까운 조건에서 다시 채점하므로 성능 순서가 더 정확해진다.
  // 같은 조건이면 항상 같은 결과가 나오도록 패스 수를 고정한다.
  const MAX_SCORE_PASSES = 3;
  let refs = bestByQuality;
  for (let pass = 0; pass < MAX_SCORE_PASSES; pass += 1) {
    const nextRefs = new Map<string, { cand: ScoredDiskCandidate; raw: number }>();
    let damageUsed = false;
    for (const group of groups) {
      const layout = layoutForGroup(group);
      const blank = blankDisk(group.slot, group.setId, group.mainStat);
      const refDisks = refDisksFor(layout, group.slot, refs).map((disk, index) =>
        index + 1 === group.slot ? blank : disk,
      );
      const blankBuild: PresetBuild = { ...baseBuild, disks: refDisks };
      const blankDamage = townDamageForBuild(blankBuild, characterRole, enemyDef);
      const canUseDamage = blankDamage != null && Number.isFinite(blankDamage.raw) && blankDamage.raw > 0;
      const baselineRaw = canUseDamage ? blankDamage.raw : 0;
      for (const cand of group.cands) {
        if (!canUseDamage) {
          cand.score = cand.fallback;
          continue;
        }
        const disks = refDisks.map((disk, index) => (index + 1 === group.slot ? cand.state : disk));
        const candDamage = townDamageForBuild({ ...baseBuild, disks }, characterRole, enemyDef);
        if (!candDamage || !Number.isFinite(candDamage.raw)) {
          cand.score = cand.fallback;
          continue;
        }
        damageUsed = true;
        // 0으로 자르지 않고 부호 있는 실제 피해 지수 변화를 쓴다. 음수 쪽 순서도 정확해진다.
        cand.score = candDamage.raw - baselineRaw;
        // 같은 (세트|슬롯)에서 전체 피해가 가장 높은 디스크를 다음 패스의 기준으로 고른다.
        const key = `${group.setId}|${group.slot}`;
        const best = nextRefs.get(key);
        if (
          !best ||
          candDamage.raw > best.raw + 1e-9 ||
          (Math.abs(candDamage.raw - best.raw) <= 1e-9 && compareScored(cand, best.cand) < 0)
        ) {
          nextRefs.set(key, { cand, raw: candDamage.raw });
        }
      }
      group.cands.sort(compareScored);
    }
    if (!damageUsed) break;
    // 기준 디스크가 그대로면 더 채점해도 순서가 바뀌지 않는다.
    let sameRefs = nextRefs.size === refs.size;
    if (sameRefs) {
      for (const [key, best] of nextRefs) {
        if (refs.get(key)?.disk.id !== best.cand.disk.id) {
          sameRefs = false;
          break;
        }
      }
    }
    if (sameRefs) break;
    const nextMap = new Map<string, ScoredDiskCandidate>();
    for (const [key, best] of nextRefs) nextMap.set(key, best.cand);
    refs = nextMap;
  }

  const source: PoolSource = {
    groups,
    layouts,
    fourId: fourSet.id,
    twoId: twoSet.id,
    sameSet,
  };
  const unprunedCombos = buildPoolsAt(source, 0).totalCombos;

  // 예상 시간은 조합 1개당 고정 시간으로 계산한다. 실행할 때마다 시간을 재지 않으므로
  // 같은 조건이면 예상 시간과 제외 디스크 수가 항상 같다.
  const perComboMs = PER_COMBO_MS;

  const prepared: PreparedDiskSearch = {
    baseBuild,
    role: characterRole,
    enemyDef,
    fourName,
    twoName,
    fourId: fourSet.id,
    twoId: twoSet.id,
    sameSet,
    targets: guide.targets,
    valid,
    steps,
    startPct,
    groups,
    layouts,
    dedupedCount,
    unprunedCombos,
    originalCount,
    originalDiskIds,
    dedupedDiskIds,
    exactRemoved,
    usedFallbackMains,
    perComboMs,
    prepareMs: performance.now() - startedAt,
  };
  return { ok: true, prepared };
}

/** 허용 시간에 맞는 제외 비율을 고른다. 5%부터 시작해 시간을 넘으면 단계적으로 올린다. */
export function chooseDiskSearchPlan(
  prepared: PreparedDiskSearch,
  timeLimitMs?: number,
  /** 테스트용: 조합당 계산 시간을 직접 지정한다. */
  perComboMsOverride?: number,
  /** false면 허용 시간을 넘어도 제외 비율을 올리지 않는다. */
  allowExclusion = true,
): DiskSearchPlan {
  const limit = clampTimeLimit(timeLimitMs);
  const perComboMs =
    perComboMsOverride != null && Number.isFinite(perComboMsOverride) && perComboMsOverride > 0
      ? perComboMsOverride
      : prepared.perComboMs;
  const source: PoolSource = {
    groups: prepared.groups,
    layouts: prepared.layouts,
    fourId: prepared.fourId,
    twoId: prepared.twoId,
    sameSet: prepared.sameSet,
  };
  const MAX_EXCLUDE_PCT = prepared.steps.length > 0 ? prepared.steps[prepared.steps.length - 1] : 90;
  const keepAt = (pct: number) => source.groups.map((group) => keptCands(group, pct));
  /**
   * 하위 pct% 컷으로 남길 후보 목록. 컷이 같은 성능(피해 지수 기여도가 같은) 묶음을 가르면
   * 묶음 전체를 넣은 예상 시간이 허용 시간 안에 들 때만 묶음 전체를 넣는다.
   * 시간이 넘으면 null을 돌려준다(이 비율은 쓸 수 없고, 더 높은 제외 비율로 넘어간다).
   */
  const keepWithTies = (pct: number, base: ScoredDiskCandidate[][]): ScoredDiskCandidate[][] | null => {
    const baseSnapshot = snapshotFromKept(source, base);
    if (perComboMs * baseSnapshot.totalCombos > limit) return null;
    if (pct <= 0) return base;
    let split = false;
    const kept = base.slice();
    for (let i = 0; i < source.groups.length; i += 1) {
      const cands = source.groups[i].cands;
      const n = cands.length;
      const k = base[i].length;
      if (n <= 1 || k <= 0 || k >= n) continue;
      const boundaryScore = cands[k].score;
      if (!sameScore(cands[k - 1].score, boundaryScore)) continue;
      let end = k;
      while (end < n && sameScore(cands[end].score, boundaryScore)) end += 1;
      kept[i] = cands.slice(0, end);
      split = true;
    }
    if (!split) return base;
    const expanded = snapshotFromKept(source, kept);
    return perComboMs * expanded.totalCombos <= limit ? kept : null;
  };

  let appliedPct = Math.min(prepared.startPct, MAX_EXCLUDE_PCT);
  let kept = keepAt(appliedPct);
  if (allowExclusion) {
    // 시작 비율부터 1%씩 올리며, 예상 시간이 허용 시간 안에 들고 동점 묶음을 자르지 않는
    // 첫 비율을 고른다. 동점 묶음을 모두 넣으면 시간이 넘는 비율은 건너뛰고 더 높은 비율로 간다.
    for (let pct = appliedPct; pct <= MAX_EXCLUDE_PCT; pct += 1) {
      const base = keepAt(pct);
      const withTies = keepWithTies(pct, base);
      appliedPct = pct;
      kept = withTies ?? base;
      if (withTies || pct === MAX_EXCLUDE_PCT) break;
    }
  }
  const snapshot = snapshotFromKept(source, kept);
  const fits = perComboMs * snapshot.totalCombos <= limit;
  const estimatedMs = perComboMs * snapshot.totalCombos;
  const keptCount = snapshot.keptCount;
  const excludedCount = Math.max(0, prepared.originalCount - keptCount);
  return {
    appliedPct,
    startPct: prepared.startPct,
    raisedExclusion: appliedPct > prepared.startPct,
    originalCount: prepared.originalCount,
    dedupedCount: prepared.dedupedCount,
    exactRemoved: prepared.exactRemoved,
    keptCount,
    excludedCount,
    excludedPct: prepared.originalCount > 0 ? (excludedCount / prepared.originalCount) * 100 : 0,
    scoreExcludedCount: Math.max(0, prepared.dedupedCount - keptCount),
    totalCombos: snapshot.totalCombos,
    unprunedCombos: prepared.unprunedCombos,
    estimatedMs,
    perComboMs,
    timeLimitMs: limit,
    fits,
    usedFallbackMains: prepared.usedFallbackMains,
  };
}

function betterMet(a: DiskSearchCandidate, b: DiskSearchCandidate): boolean {
  if (Math.abs(a.rawDamage - b.rawDamage) > 1e-6) return a.rawDamage > b.rawDamage;
  if (Math.abs(a.excess - b.excess) > 1e-9) return a.excess < b.excess;
  if (Math.abs(a.quality - b.quality) > 1e-9) return a.quality > b.quality;
  return a.picks.map((p) => p.id).join(',') < b.picks.map((p) => p.id).join(',');
}

function betterClose(a: DiskSearchCandidate, b: DiskSearchCandidate): boolean {
  if (Math.abs(a.deficit - b.deficit) > 1e-9) return a.deficit < b.deficit;
  if (Math.abs(a.rawDamage - b.rawDamage) > 1e-6) return a.rawDamage > b.rawDamage;
  if (Math.abs(a.quality - b.quality) > 1e-9) return a.quality > b.quality;
  return a.picks.map((p) => p.id).join(',') < b.picks.map((p) => p.id).join(',');
}

/** 목표 미달 조합끼리 피해 지수(실제 피해량)가 가장 높은 쪽을 고른다. 동점이면 목표 부족량이 적은 쪽. */
function betterDamage(a: DiskSearchCandidate, b: DiskSearchCandidate): boolean {
  if (Math.abs(a.rawDamage - b.rawDamage) > 1e-6) return a.rawDamage > b.rawDamage;
  if (Math.abs(a.deficit - b.deficit) > 1e-9) return a.deficit < b.deficit;
  if (Math.abs(a.quality - b.quality) > 1e-9) return a.quality > b.quality;
  return a.picks.map((p) => p.id).join(',') < b.picks.map((p) => p.id).join(',');
}

function insertTop(
  list: DiskSearchCandidate[],
  item: DiskSearchCandidate,
  better: (a: DiskSearchCandidate, b: DiskSearchCandidate) => boolean,
): boolean {
  let index = list.findIndex((existing) => better(item, existing));
  if (index === -1) index = list.length;
  if (index >= TOP_CANDIDATE_COUNT) return false;
  list.splice(index, 0, item);
  if (list.length > TOP_CANDIDATE_COUNT) list.length = TOP_CANDIDATE_COUNT;
  return true;
}

function makeYield(): () => Promise<void> {
  return () => new Promise<void>((resolve) => setTimeout(resolve, 0));
}

function sourceOf(prepared: PreparedDiskSearch): PoolSource {
  return {
    groups: prepared.groups,
    layouts: prepared.layouts,
    fourId: prepared.fourId,
    twoId: prepared.twoId,
    sameSet: prepared.sameSet,
  };
}

type DiskSearchBaseFields = Pick<
  DiskSearchResult,
  | 'evaluated'
  | 'total'
  | 'metCount'
  | 'elapsedMs'
  | 'completed'
  | 'timeLimitMs'
  | 'estimatedMs'
  | 'perComboMs'
  | 'appliedPct'
  | 'startPct'
  | 'raisedExclusion'
  | 'originalCount'
  | 'dedupedCount'
  | 'exactRemoved'
  | 'keptCount'
  | 'excludedCount'
  | 'excludedPct'
  | 'scoreExcludedCount'
  | 'unprunedCombos'
  | 'pruned'
  | 'fourName'
  | 'twoName'
  | 'sameSet'
  | 'usedFallbackMains'
  | 'enemyDef'
  | 'role'
  | 'comparedCombos'
>;

function setOkForPicks(prepared: PreparedDiskSearch, picks: MyDisk[]): boolean {
  const setCounts = new Map<string, number>();
  for (const pick of picks) {
    const id = pick.setId ?? '';
    setCounts.set(id, (setCounts.get(id) ?? 0) + 1);
  }
  return prepared.sameSet
    ? (setCounts.get(prepared.fourId) ?? 0) === 6
    : (setCounts.get(prepared.fourId) ?? 0) === 4 && (setCounts.get(prepared.twoId) ?? 0) === 2;
}

/** 현재 세팅보다 피해 지수가 낮은 조합밖에 없을 때, 현재 세팅을 그대로 추천 결과로 만든다. */
function keepCurrentResult(
  prepared: PreparedDiskSearch,
  baseline: DealerDamage | null,
  baselineRaw: number,
  optimality: DiskSearchOptimality,
  base: DiskSearchBaseFields,
): DiskSearchResult {
  const { baseBuild, targets } = prepared;
  const currentDisks = ALL_SLOTS.map((slot) => normalizeDisk(baseBuild.disks?.[slot - 1], slot));
  const currentPicks: MyDisk[] = currentDisks.map((disk) => ({
    id: `current-${disk.slot}`,
    name: null,
    slot: disk.slot,
    setId: disk.setId,
    mainStat: disk.mainStat,
    level: disk.level,
    initialLines: disk.initialLines,
    substats: disk.substats.map((s) => ({ ...s })),
    source: 'manual',
    createdAt: 0,
  }));
  const currentStats = statsForBuild(baseBuild);
  const currentEval = evaluateGuideTargets(targets, currentStats.townBase);
  // 현재 세팅의 실제 세트 조합을 결과에 적는다(탐색한 추천 조합 이름과 다를 수 있다).
  const effective = buildWithSets(baseBuild);
  const currentCounts = deriveSets(effective.disks ?? []).counts;
  const currentFour = findSetEffect(effective.set4Id);
  const currentTwo = findSetEffect(effective.set2Id);
  const currentSameSet = currentFour != null && (currentCounts[currentFour.id] ?? 0) === 6;
  const currentFourName = currentFour?.name ?? prepared.fourName;
  const currentTwoName = currentSameSet ? currentFourName : (currentTwo?.name ?? prepared.twoName);
  const currentSetOk = currentSameSet
    ? true
    : currentFour != null &&
      (currentCounts[currentFour.id] ?? 0) === 4 &&
      currentTwo != null &&
      (currentCounts[currentTwo.id] ?? 0) === 2;
  return {
    ok: true,
    build: baseBuild,
    picks: currentPicks,
    disks: currentDisks,
    stats: currentStats,
    damage: baseline,
    baseline: { damage: baseline, raw: baselineRaw },
    damageDeltaPct: baselineRaw > 0 ? 0 : null,
    met: currentEval.met,
    strategy: 'keep-current',
    optimality,
    targetRows: currentEval.rows,
    deficit: currentEval.deficit,
    excess: currentEval.excess,
    top: [],
    ...base,
    fourName: currentFourName,
    twoName: currentTwoName,
    sameSet: currentSameSet,
    setOk: currentSetOk,
  };
}

/**
 * 남은 후보의 모든 유효 조합을 계산한다.
 * - preferDamage 옵션을 켜면 목표 충족 여부와 관계없이 최종 피해량(실제 피해 지수)이 가장 높은 조합
 * - 끄면 목표를 모두 넘긴 조합 중 최종 피해량이 가장 높은 조합, 없으면 목표 부족량이 가장 적은 조합(동점이면 피해량이 높은 쪽)
 * - forbidLowerDamage 옵션을 켜면 현재 세팅보다 피해 지수가 낮은 조합은 고르지 않는다.
 *   모두 낮으면 현재 세팅을 유지한다(strategy='keep-current', build는 현재 세팅 그대로).
 * - 허용 시간을 넘기면 그때까지 찾은 가장 좋은 조합을 돌려주되, completed=false로 표시한다.
 */
export async function runDiskSearch(opts: DiskSearchRunOptions): Promise<DiskSearchOutcome> {
  const fourSet = findSetEffect(opts.fourName);
  const twoSet = findSetEffect(opts.twoName);
  if (!fourSet || !twoSet) {
    return { ok: false, reason: '선택한 세트 정보를 찾지 못했습니다.', evaluated: 0, total: 0 };
  }
  let prepared = opts.prepared;
  if (!prepared) {
    const result = prepareDiskSearch(opts);
    if (!result.ok) return { ok: false, reason: result.reason, evaluated: 0, total: 0 };
    prepared = result.prepared;
  }
  const plan = chooseDiskSearchPlan(prepared, opts.timeLimitMs, undefined, opts.allowExclusion !== false);
  const source: PoolSource = {
    groups: prepared.groups,
    layouts: prepared.layouts,
    fourId: prepared.fourId,
    twoId: prepared.twoId,
    sameSet: prepared.sameSet,
  };
  const plans = buildRunPlans(source, plan.appliedPct);
  const total = plans.reduce((sum, p) => sum + p.count, 0);
  if (plans.length === 0 || total <= 0) {
    return { ok: false, reason: '조건에 맞는 디스크 조합을 찾지 못했습니다.', evaluated: 0, total: 0 };
  }

  const { baseBuild, role, enemyDef, targets } = prepared;
  const preferDamage = opts.preferDamage === true;
  const forbidLowerDamage = opts.forbidLowerDamage === true;
  const baseline = townDamageForBuild(baseBuild, role, enemyDef);
  const baselineRaw = baseline?.raw ?? 0;
  const hasBaseline = baseline != null && Number.isFinite(baselineRaw) && baselineRaw > 0;
  /** 현재 세팅보다 피해 지수가 낮은 조합인지(작은 부동소수 차이는 같다고 본다). */
  const belowBaseline = (raw: number): boolean =>
    hasBaseline && raw < baselineRaw - 1e-9 * Math.max(1, Math.abs(baselineRaw));
  const sliceMs = opts.sliceMs ?? 16;
  const limitMs = plan.timeLimitMs;
  const yieldNow = makeYield();
  const startedAt = performance.now();
  const deadline = startedAt + limitMs;
  let lastYield = startedAt;
  let evaluated = 0;
  let metCount = 0;
  let completed = false;
  const metTop: DiskSearchCandidate[] = [];
  const closeTop: DiskSearchCandidate[] = [];
  const damageTop: DiskSearchCandidate[] = [];

  opts.onProgress?.(0, total);
  outer: for (const runPlan of plans) {
    const lens = runPlan.arrays.map((arr) => arr.length);
    const idx = [0, 0, 0, 0, 0, 0];
    for (let n = 0; n < runPlan.count; n += 1) {
      const picks: ScoredDiskCandidate[] = new Array(6);
      for (let s = 0; s < 6; s += 1) picks[s] = runPlan.arrays[s][idx[s]];
      const disks = picks.map((p) => p.state);
      const build: PresetBuild = { ...baseBuild, disks };
      const stats = statsForBuild(build);
      const ev = evaluateGuideTargets(targets, stats.townBase);
      const damage = townDamageForBuild(build, role, enemyDef, stats);
      const rawDamage = damage?.raw ?? 0;
      const entry: DiskSearchCandidate = {
        build,
        picks: picks.map((p) => p.disk),
        disks,
        stats,
        damage,
        rawDamage,
        met: ev.met,
        targetRows: ev.rows,
        deficit: ev.deficit,
        excess: ev.excess,
        quality: picks.reduce((sum, p) => sum + p.quality, 0),
      };
      evaluated += 1;
      const lowerThanCurrent = forbidLowerDamage && belowBaseline(rawDamage);
      if (ev.met) metCount += 1;
      if (!lowerThanCurrent) {
        if (preferDamage) {
          // 목표 충족 여부와 관계없이 피해 지수가 가장 높은 조합을 고른다.
          insertTop(damageTop, entry, betterDamage);
        } else if (ev.met) {
          insertTop(metTop, entry, betterMet);
        } else {
          insertTop(closeTop, entry, betterClose);
        }
      }

      for (let s = 5; s >= 0; s -= 1) {
        idx[s] += 1;
        if (idx[s] < lens[s]) break;
        idx[s] = 0;
      }
      if ((evaluated & 31) === 0 || evaluated === total) {
        const now = performance.now();
        const reachedDeadline = now >= deadline;
        if (now - lastYield >= sliceMs || evaluated === total || reachedDeadline) {
          opts.onProgress?.(evaluated, total);
          if (opts.shouldCancel?.()) {
            return { ok: false, cancelled: true, evaluated, total };
          }
          if (evaluated < total && reachedDeadline) {
            break outer;
          }
          if (evaluated < total) {
            await yieldNow();
            lastYield = performance.now();
          }
        }
      }
    }
  }
  completed = evaluated >= total;
  if (!completed) opts.onProgress?.(evaluated, total);

  const elapsedMs = performance.now() - startedAt;
  const optimality: DiskSearchOptimality = !completed
    ? 'time-limited'
    : plan.scoreExcludedCount > 0
      ? 'pruned'
      : 'absolute';
  const baseResult: DiskSearchBaseFields = {
    evaluated,
    total,
    metCount,
    elapsedMs,
    completed,
    timeLimitMs: limitMs,
    estimatedMs: plan.estimatedMs,
    perComboMs: plan.perComboMs,
    appliedPct: plan.appliedPct,
    startPct: plan.startPct,
    raisedExclusion: plan.raisedExclusion,
    originalCount: plan.originalCount,
    dedupedCount: plan.dedupedCount,
    exactRemoved: plan.exactRemoved,
    keptCount: plan.keptCount,
    excludedCount: plan.excludedCount,
    excludedPct: plan.excludedPct,
    scoreExcludedCount: plan.scoreExcludedCount,
    unprunedCombos: plan.unprunedCombos,
    pruned: plan.scoreExcludedCount > 0,
    fourName: prepared.fourName,
    twoName: prepared.twoName,
    sameSet: prepared.sameSet,
    usedFallbackMains: prepared.usedFallbackMains,
    enemyDef: prepared.enemyDef,
    role: prepared.role,
  };

  const chosenList = preferDamage ? damageTop : metTop.length > 0 ? metTop : closeTop;
  const best = chosenList[0];
  if (!best) {
    if (evaluated === 0) {
      return {
        ok: false,
        reason: completed ? '조건에 맞는 디스크 조합을 찾지 못했습니다.' : '시간 제한 안에 조합을 계산하지 못했습니다.',
        evaluated,
        total,
      };
    }
    if (!forbidLowerDamage || !hasBaseline) {
      return { ok: false, reason: '조건에 맞는 디스크 조합을 찾지 못했습니다.', evaluated, total };
    }
    // 계산한 모든 조합의 피해 지수가 현재 세팅보다 낮다 → 조합을 추천하지 않고 현재 세팅을 유지한다.
    return keepCurrentResult(prepared, baseline, baselineRaw, optimality, baseResult);
  }
  const damageDeltaPct =
    baselineRaw > 0 && best.rawDamage > 0 ? ((best.rawDamage - baselineRaw) / baselineRaw) * 100 : null;
  const setOk = setOkForPicks(prepared, best.picks);

  return {
    ok: true,
    build: best.build,
    picks: best.picks,
    disks: best.disks,
    stats: best.stats,
    damage: best.damage,
    baseline: { damage: baseline, raw: baselineRaw },
    damageDeltaPct,
    met: best.met,
    strategy: best.met ? 'damage' : preferDamage ? 'damage-first' : 'closest',
    optimality,
    targetRows: best.targetRows,
    deficit: best.deficit,
    excess: best.excess,
    top: chosenList.slice(0, TOP_CANDIDATE_COUNT),
    ...baseResult,
    setOk,
  };
}

// ---------------------------------------------------------------------------
// 여러 추천 조합(4세트+2세트)을 한 번에 계산하는 탐색 — '추천된 디스크 종류 모두 포함'
// ---------------------------------------------------------------------------

export interface DiskSearchGroupSetup {
  baseBuild: PresetBuild;
  myDisks: MyDisk[];
  guide: CharacterGuide;
  characterRole: string;
  enemyDef?: number;
  includeAllMains?: boolean;
  startExcludePct?: number;
  excludeSteps?: number[];
  /** 추천된 4세트+2세트 조합 목록. */
  combos: { fourName: string; twoName: string }[];
}

export interface DiskSearchGroupPrepared {
  parts: PreparedDiskSearch[];
  skipped: { fourName: string; twoName: string; reason: string }[];
}

export type DiskSearchGroupPreparedResult =
  | { ok: true; prepared: DiskSearchGroupPrepared }
  | { ok: false; reason: string };

/** 추천 조합마다 따로 준비한다. 계산할 수 없는 조합은 skipped에 남긴다. */
export function prepareDiskSearchGroup(setup: DiskSearchGroupSetup): DiskSearchGroupPreparedResult {
  const parts: PreparedDiskSearch[] = [];
  const skipped: { fourName: string; twoName: string; reason: string }[] = [];
  const seen = new Set<string>();
  for (const combo of setup.combos) {
    const result = prepareDiskSearch({
      baseBuild: setup.baseBuild,
      myDisks: setup.myDisks,
      guide: setup.guide,
      fourName: combo.fourName,
      twoName: combo.twoName,
      characterRole: setup.characterRole,
      enemyDef: setup.enemyDef,
      includeAllMains: setup.includeAllMains,
      startExcludePct: setup.startExcludePct,
      excludeSteps: setup.excludeSteps,
    });
    if (!result.ok) {
      skipped.push({ fourName: combo.fourName, twoName: combo.twoName, reason: result.reason });
      continue;
    }
    const key = `${result.prepared.fourId}|${result.prepared.twoId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(result.prepared);
  }
  if (parts.length === 0) {
    return { ok: false, reason: skipped[0]?.reason ?? '추천 조합을 계산할 수 없습니다.' };
  }
  return { ok: true, prepared: { parts, skipped } };
}

export interface DiskSearchGroupPlan {
  parts: DiskSearchPlan[];
  combos: { fourName: string; twoName: string; sameSet: boolean }[];
  totalCombos: number;
  estimatedMs: number;
  timeLimitMs: number;
  fits: boolean;
  appliedPct: number;
  startPct: number;
  raisedExclusion: boolean;
  originalCount: number;
  dedupedCount: number;
  exactRemoved: number;
  keptCount: number;
  excludedCount: number;
  excludedPct: number;
  scoreExcludedCount: number;
  unprunedCombos: number;
  perComboMs: number;
  usedFallbackMains: boolean;
}

function planFromKept(
  prepared: PreparedDiskSearch,
  kept: ScoredDiskCandidate[][],
  appliedPct: number,
  limit: number,
  perComboMs: number,
): DiskSearchPlan {
  const snapshot = snapshotFromKept(sourceOf(prepared), kept);
  const keptCount = snapshot.keptCount;
  const excludedCount = Math.max(0, prepared.originalCount - keptCount);
  return {
    appliedPct,
    startPct: prepared.startPct,
    raisedExclusion: appliedPct > prepared.startPct,
    originalCount: prepared.originalCount,
    dedupedCount: prepared.dedupedCount,
    exactRemoved: prepared.exactRemoved,
    keptCount,
    excludedCount,
    excludedPct: prepared.originalCount > 0 ? (excludedCount / prepared.originalCount) * 100 : 0,
    scoreExcludedCount: Math.max(0, prepared.dedupedCount - keptCount),
    totalCombos: snapshot.totalCombos,
    unprunedCombos: prepared.unprunedCombos,
    estimatedMs: perComboMs * snapshot.totalCombos,
    perComboMs,
    timeLimitMs: limit,
    fits: perComboMs * snapshot.totalCombos <= limit,
    usedFallbackMains: prepared.usedFallbackMains,
  };
}

/**
 * 여러 추천 조합의 조합 수를 모두 더한 값으로 제외 비율을 고른다.
 * 실행할 때도 같은 함수를 써서 계산 목록과 예상 시간이 항상 같다.
 */
function resolveGroupPlan(
  parts: PreparedDiskSearch[],
  limit: number,
  perComboMsOverride: number | undefined,
  allowExclusion: boolean,
): { plan: DiskSearchGroupPlan; keptLists: ScoredDiskCandidate[][][] } {
  const perComboMs =
    perComboMsOverride != null && Number.isFinite(perComboMsOverride) && perComboMsOverride > 0
      ? perComboMsOverride
      : (parts[0]?.perComboMs ?? PER_COMBO_MS);
  const sources = parts.map(sourceOf);
  const stepsSet = new Set<number>();
  for (const part of parts) for (const s of part.steps) stepsSet.add(s);
  const steps = [...stepsSet].sort((a, b) => a - b);
  const maxStep = steps.length > 0 ? steps[steps.length - 1] : 90;
  const startPct = parts.length > 0 ? Math.min(...parts.map((p) => p.startPct)) : 0;
  const keepAt = (pct: number): ScoredDiskCandidate[][][] =>
    parts.map((part) => part.groups.map((group) => keptCands(group, pct)));
  const countCombos = (lists: ScoredDiskCandidate[][][]): number =>
    sources.reduce((sum, source, i) => sum + snapshotFromKept(source, lists[i]).totalCombos, 0);
  const selectAt = (pct: number): { kept: ScoredDiskCandidate[][][]; canUse: boolean } => {
    const base = keepAt(pct);
    if (perComboMs * countCombos(base) > limit) return { kept: base, canUse: false };
    if (pct <= 0) return { kept: base, canUse: true };
    let split = false;
    const expanded = base.map((lists) => lists.slice());
    for (let pi = 0; pi < parts.length; pi += 1) {
      const groups = parts[pi].groups;
      for (let gi = 0; gi < groups.length; gi += 1) {
        const cands = groups[gi].cands;
        const n = cands.length;
        const k = base[pi][gi].length;
        if (n <= 1 || k <= 0 || k >= n) continue;
        const boundaryScore = cands[k].score;
        if (!sameScore(cands[k - 1].score, boundaryScore)) continue;
        let end = k;
        while (end < n && sameScore(cands[end].score, boundaryScore)) end += 1;
        expanded[pi][gi] = cands.slice(0, end);
        split = true;
      }
    }
    if (!split) return { kept: base, canUse: true };
    return perComboMs * countCombos(expanded) <= limit
      ? { kept: expanded, canUse: true }
      : { kept: base, canUse: false };
  };

  let appliedPct = Math.min(startPct, maxStep);
  let keptLists = keepAt(appliedPct);
  if (allowExclusion) {
    for (let pct = appliedPct; pct <= maxStep; pct += 1) {
      const selected = selectAt(pct);
      appliedPct = pct;
      keptLists = selected.kept;
      if (selected.canUse || pct === maxStep) break;
    }
  }
  const partPlans = parts.map((part, i) => planFromKept(part, keptLists[i], appliedPct, limit, perComboMs));
  const sum = (pick: (p: DiskSearchPlan) => number): number => partPlans.reduce((acc, p) => acc + pick(p), 0);
  // 같은 디스크가 여러 추천 조합의 4세트(또는 2세트)에 중복으로 들어가도
  // 원본 후보 수는 디스크 단위로 한 번만 센다.
  const uniqueOriginalIds = new Set<string>();
  for (const part of parts) for (const id of part.originalDiskIds ?? []) uniqueOriginalIds.add(id);
  const uniqueDedupedIds = new Set<string>();
  for (const part of parts) for (const id of part.dedupedDiskIds ?? []) uniqueDedupedIds.add(id);
  const uniqueKeptIds = new Set<string>();
  for (const partLists of keptLists) for (const groupList of partLists) for (const cand of groupList) uniqueKeptIds.add(cand.disk.id);
  const originalCount =
    uniqueOriginalIds.size > 0 ? uniqueOriginalIds.size : sum((p) => p.originalCount);
  const dedupedCount =
    uniqueDedupedIds.size > 0 ? uniqueDedupedIds.size : sum((p) => p.dedupedCount);
  const keptCount = uniqueKeptIds.size > 0 ? uniqueKeptIds.size : sum((p) => p.keptCount);
  const exactRemoved = Math.max(0, originalCount - dedupedCount);
  const excludedCount = Math.max(0, originalCount - keptCount);
  const totalCombos = sum((p) => p.totalCombos);
  const estimatedMs = perComboMs * totalCombos;
  const plan: DiskSearchGroupPlan = {
    parts: partPlans,
    combos: parts.map((p) => ({ fourName: p.fourName, twoName: p.twoName, sameSet: p.sameSet })),
    totalCombos,
    estimatedMs,
    timeLimitMs: limit,
    fits: estimatedMs <= limit,
    appliedPct,
    startPct,
    raisedExclusion: appliedPct > startPct,
    originalCount,
    dedupedCount,
    exactRemoved,
    keptCount,
    excludedCount,
    excludedPct: originalCount > 0 ? (excludedCount / originalCount) * 100 : 0,
    scoreExcludedCount: Math.max(0, dedupedCount - keptCount),
    unprunedCombos: sum((p) => p.unprunedCombos),
    perComboMs,
    usedFallbackMains: partPlans.some((p) => p.usedFallbackMains),
  };
  return { plan, keptLists };
}

export function chooseDiskSearchGroupPlan(
  parts: PreparedDiskSearch[],
  timeLimitMs?: number,
  perComboMsOverride?: number,
  allowExclusion = true,
): DiskSearchGroupPlan {
  return resolveGroupPlan(parts, clampTimeLimit(timeLimitMs), perComboMsOverride, allowExclusion).plan;
}

export interface DiskSearchGroupRunOptions {
  prepared: DiskSearchGroupPrepared;
  timeLimitMs?: number;
  shouldCancel?: () => boolean;
  onProgress?: (done: number, total: number) => void;
  sliceMs?: number;
  preferDamage?: boolean;
  forbidLowerDamage?: boolean;
  allowExclusion?: boolean;
}

/** 추천 조합 전부의 조합 수를 더해 계산하고, 그중 가장 좋은 조합 하나를 고른다. */
export async function runDiskSearchGroup(opts: DiskSearchGroupRunOptions): Promise<DiskSearchOutcome> {
  const parts = opts.prepared.parts;
  if (parts.length === 0) {
    return { ok: false, reason: '조건에 맞는 디스크 조합을 찾지 못했습니다.', evaluated: 0, total: 0 };
  }
  const limitMs = clampTimeLimit(opts.timeLimitMs);
  const { plan, keptLists } = resolveGroupPlan(parts, limitMs, undefined, opts.allowExclusion !== false);
  const runs = parts.map((prepared, i) => ({
    prepared,
    runPlans: buildRunPlansFromKept(sourceOf(prepared), keptLists[i]),
  }));
  const total = runs.reduce(
    (acc, run) => acc + run.runPlans.reduce((sum, rp) => sum + rp.count, 0),
    0,
  );
  if (total <= 0) {
    return { ok: false, reason: '조건에 맞는 디스크 조합을 찾지 못했습니다.', evaluated: 0, total: 0 };
  }
  const first = parts[0];
  const { baseBuild, role, enemyDef } = first;
  const preferDamage = opts.preferDamage === true;
  const forbidLowerDamage = opts.forbidLowerDamage === true;
  const baseline = townDamageForBuild(baseBuild, role, enemyDef);
  const baselineRaw = baseline?.raw ?? 0;
  const hasBaseline = baseline != null && Number.isFinite(baselineRaw) && baselineRaw > 0;
  const belowBaseline = (raw: number): boolean =>
    hasBaseline && raw < baselineRaw - 1e-9 * Math.max(1, Math.abs(baselineRaw));
  const sliceMs = opts.sliceMs ?? 16;
  const yieldNow = makeYield();
  const startedAt = performance.now();
  const deadline = startedAt + limitMs;
  let lastYield = startedAt;
  let evaluated = 0;
  let metCount = 0;
  let completed = false;
  const metTop: DiskSearchCandidate[] = [];
  const closeTop: DiskSearchCandidate[] = [];
  const damageTop: DiskSearchCandidate[] = [];
  const partOf = new Map<DiskSearchCandidate, PreparedDiskSearch>();
  const comparedCombos = parts.map((p) => ({ fourName: p.fourName, twoName: p.twoName, sameSet: p.sameSet }));

  opts.onProgress?.(0, total);
  outer: for (const run of runs) {
    const partTargets = run.prepared.targets;
    const partRole = run.prepared.role;
    const partEnemyDef = run.prepared.enemyDef;
    for (const runPlan of run.runPlans) {
      const lens = runPlan.arrays.map((arr) => arr.length);
      const idx = [0, 0, 0, 0, 0, 0];
      for (let n = 0; n < runPlan.count; n += 1) {
        const picks: ScoredDiskCandidate[] = new Array(6);
        for (let s = 0; s < 6; s += 1) picks[s] = runPlan.arrays[s][idx[s]];
        const disks = picks.map((p) => p.state);
        const build: PresetBuild = { ...run.prepared.baseBuild, disks };
        const stats = statsForBuild(build);
        const ev = evaluateGuideTargets(partTargets, stats.townBase);
        const damage = townDamageForBuild(build, partRole, partEnemyDef, stats);
        const rawDamage = damage?.raw ?? 0;
        const entry: DiskSearchCandidate = {
          build,
          picks: picks.map((p) => p.disk),
          disks,
          stats,
          damage,
          rawDamage,
          met: ev.met,
          targetRows: ev.rows,
          deficit: ev.deficit,
          excess: ev.excess,
          quality: picks.reduce((sum, p) => sum + p.quality, 0),
        };
        evaluated += 1;
        const lowerThanCurrent = forbidLowerDamage && belowBaseline(rawDamage);
        if (ev.met) metCount += 1;
        if (!lowerThanCurrent) {
          // 상위 후보에 남은 조합만 어느 추천 조합에서 나왔는지 기억한다(전체 조합을 들고 있지 않음).
          let kept = false;
          if (preferDamage) {
            // 목표 충족 여부와 관계없이 피해 지수가 가장 높은 조합을 고른다.
            kept = insertTop(damageTop, entry, betterDamage);
          } else if (ev.met) {
            kept = insertTop(metTop, entry, betterMet);
          } else {
            kept = insertTop(closeTop, entry, betterClose);
          }
          if (kept) partOf.set(entry, run.prepared);
        }
        for (let s = 5; s >= 0; s -= 1) {
          idx[s] += 1;
          if (idx[s] < lens[s]) break;
          idx[s] = 0;
        }
        if ((evaluated & 31) === 0 || evaluated === total) {
          const now = performance.now();
          const reachedDeadline = now >= deadline;
          if (now - lastYield >= sliceMs || evaluated === total || reachedDeadline) {
            opts.onProgress?.(evaluated, total);
            if (opts.shouldCancel?.()) {
              return { ok: false, cancelled: true, evaluated, total };
            }
            if (evaluated < total && reachedDeadline) {
              break outer;
            }
            if (evaluated < total) {
              await yieldNow();
              lastYield = performance.now();
            }
          }
        }
      }
    }
  }
  completed = evaluated >= total;
  if (!completed) opts.onProgress?.(evaluated, total);

  const elapsedMs = performance.now() - startedAt;
  const optimality: DiskSearchOptimality = !completed
    ? 'time-limited'
    : plan.scoreExcludedCount > 0
      ? 'pruned'
      : 'absolute';
  const chosenList = preferDamage ? damageTop : metTop.length > 0 ? metTop : closeTop;
  const best = chosenList[0];
  const winnerPart = best ? (partOf.get(best) ?? first) : first;
  const baseResult: DiskSearchBaseFields = {
    evaluated,
    total,
    metCount,
    elapsedMs,
    completed,
    timeLimitMs: limitMs,
    estimatedMs: plan.estimatedMs,
    perComboMs: plan.perComboMs,
    appliedPct: plan.appliedPct,
    startPct: plan.startPct,
    raisedExclusion: plan.raisedExclusion,
    originalCount: plan.originalCount,
    dedupedCount: plan.dedupedCount,
    exactRemoved: plan.exactRemoved,
    keptCount: plan.keptCount,
    excludedCount: plan.excludedCount,
    excludedPct: plan.excludedPct,
    scoreExcludedCount: plan.scoreExcludedCount,
    unprunedCombos: plan.unprunedCombos,
    pruned: plan.scoreExcludedCount > 0,
    fourName: winnerPart.fourName,
    twoName: winnerPart.twoName,
    sameSet: winnerPart.sameSet,
    usedFallbackMains: winnerPart.usedFallbackMains,
    enemyDef: winnerPart.enemyDef,
    role: winnerPart.role,
    comparedCombos,
  };
  if (!best) {
    if (evaluated === 0) {
      return {
        ok: false,
        reason: completed ? '조건에 맞는 디스크 조합을 찾지 못했습니다.' : '시간 제한 안에 조합을 계산하지 못했습니다.',
        evaluated,
        total,
      };
    }
    if (!forbidLowerDamage || !hasBaseline) {
      return { ok: false, reason: '조건에 맞는 디스크 조합을 찾지 못했습니다.', evaluated, total };
    }
    return keepCurrentResult(first, baseline, baselineRaw, optimality, baseResult);
  }
  const damageDeltaPct =
    baselineRaw > 0 && best.rawDamage > 0 ? ((best.rawDamage - baselineRaw) / baselineRaw) * 100 : null;
  return {
    ok: true,
    build: best.build,
    picks: best.picks,
    disks: best.disks,
    stats: best.stats,
    damage: best.damage,
    baseline: { damage: baseline, raw: baselineRaw },
    damageDeltaPct,
    met: best.met,
    strategy: best.met ? 'damage' : preferDamage ? 'damage-first' : 'closest',
    optimality,
    targetRows: best.targetRows,
    deficit: best.deficit,
    excess: best.excess,
    top: chosenList.slice(0, TOP_CANDIDATE_COUNT),
    ...baseResult,
    setOk: setOkForPicks(winnerPart, best.picks),
  };
}
