// 디스크 강화 시뮬레이션 — 실제 디스크를 강화하는 순서를 그대로 흉내 낸다.
// 디스크 1개는 +3마다 한 번씩 바뀐다. 3줄 디스크는 +3에서 4번째 줄이 열린다.
import { MAIN_STAT_MAX, mainStatAtLevel } from './damageImport';
import { SLOT_MAIN_STATS, SUBSTATS, substatMeta } from './defs';
import { computeHits, maxRolls } from './hits';
import type { DiskState, MainStatId, SubstatEntry, SubstatId } from './types';

/** 재현 가능한 난수. 같은 시드는 같은 결과를 낸다. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0 이상 n 미만의 정수. */
export function randomInt(rng: () => number, n: number): number {
  return Math.min(n - 1, Math.floor(rng() * n));
}

export function pickRandom<T>(rng: () => number, list: T[]): T {
  return list[randomInt(rng, list.length)];
}

/** 주옵션과 겹치지 않는 부옵션 후보. */
export function substatPool(mainStat: MainStatId, used: SubstatId[] = []): SubstatId[] {
  const taken = new Set<string>(used);
  return SUBSTATS.map((s) => s.id).filter((id) => id !== (mainStat as string) && !taken.has(id));
}

export interface MakeDiskOptions {
  slot: number;
  mainStat: MainStatId;
  initialLines: 3 | 4;
  /** 0, 3, 6, 9, 12, 15 중 하나. */
  level: number;
  /** 직접 고른 부옵션. 비어 있으면 무작위로 고른다. */
  substats?: SubstatId[];
}

/** 강화 기록 1칸. */
export interface SimEvent {
  /** 이 결과가 된 레벨. */
  level: number;
  kind: 'unlock' | 'roll';
  substatId: SubstatId;
  /** 이 강화 뒤의 횟수. */
  rolls: number;
}

const clone = (disk: DiskState): DiskState => ({
  ...disk,
  substats: disk.substats.map((s) => ({ ...s })),
});

/**
 * 디스크를 한 번 강화한다(+3). 3줄 디스크의 +3은 4번째 줄 해금이다.
 * 규칙을 벗어나면 그대로 돌려주고 null 이벤트를 낸다.
 */
export function advance(disk: DiskState, rng: () => number): { disk: DiskState; event: SimEvent | null } {
  if (disk.level >= 15) return { disk, event: null };
  const level = Math.min(15, disk.level + 3);
  const next = clone(disk);
  next.level = level;

  const needsUnlock = next.initialLines === 3 && next.substats.length < 4;
  if (needsUnlock) {
    const pool = substatPool(next.mainStat, next.substats.map((s) => s.id));
    if (pool.length === 0) return { disk: next, event: null };
    const id = pickRandom(rng, pool);
    next.substats = [...next.substats, { id, rolls: 0 }];
    return { disk: next, event: { level, kind: 'unlock', substatId: id, rolls: 0 } };
  }

  if (next.substats.length === 0) return { disk: next, event: null };
  const index = randomInt(rng, next.substats.length);
  const entry = next.substats[index];
  next.substats = next.substats.map((s, i) => (i === index ? { ...s, rolls: s.rolls + 1 } : s));
  return {
    disk: next,
    event: { level, kind: 'roll', substatId: entry.id, rolls: entry.rolls + 1 },
  };
}

/**
 * 디스크를 만든다. level이 0보다 크면 그 레벨까지 실제로 굴린 기록도 함께 돌려준다.
 * 시작 레벨을 바로 만들지 않고 한 단계씩 굴려서, 기록과 배정 횟수가 항상 맞는다.
 */
export function makeDisk(
  options: MakeDiskOptions,
  rng: () => number,
): { disk: DiskState; history: SimEvent[] } {
  const slot = Math.max(1, Math.min(6, Math.round(options.slot)));
  const allowed = SLOT_MAIN_STATS[slot];
  const mainStat = allowed.includes(options.mainStat) ? options.mainStat : allowed[0];
  const lines: 3 | 4 = options.initialLines === 3 ? 3 : 4;
  const count = lines === 4 ? 4 : 3;
  const pool = substatPool(mainStat);
  // 직접 고른 부옵션이 있으면 그것을 우선 사용한다. 부족하면 무작위로 채운다.
  const custom = (options.substats ?? [])
    .filter((id, index, list) => pool.includes(id) && list.indexOf(id) === index)
    .slice(0, count);
  const picked: SubstatId[] = [...custom];
  const remainingPool = pool.filter((id) => !picked.includes(id));
  for (let i = picked.length; i < count && remainingPool.length > 0; i += 1) {
    const index = randomInt(rng, remainingPool.length);
    picked.push(remainingPool[index]);
    remainingPool.splice(index, 1);
  }
  let disk: DiskState = {
    slot,
    mainStat,
    level: 0,
    initialLines: lines,
    setId: null,
    substats: picked.map((id) => ({ id, rolls: 0 })),
  };
  const history: SimEvent[] = [];
  const target = Math.max(0, Math.min(15, Math.round(options.level / 3) * 3));
  let guard = 0;
  while (disk.level < target && guard < 8) {
    guard += 1;
    const step = advance(disk, rng);
    if (!step.event) break;
    disk = step.disk;
    history.push(step.event);
  }
  return { disk, history };
}

/** 슬롯·주옵션·줄 수를 무작위로 고른다. */
export function randomSetup(rng: () => number, level: number): MakeDiskOptions {
  const slot = 1 + randomInt(rng, 6);
  const mainStat = pickRandom(rng, SLOT_MAIN_STATS[slot]);
  // 3줄 시작 확률. 인게임 데이터로 검증 필요 (현재 25%).
  const THREE_LINE_PROB = 0.25;
  const initialLines: 3 | 4 = rng() < THREE_LINE_PROB ? 3 : 4;
  return { slot, mainStat, initialLines, level };
}

/** 화면에 보여 줄 부옵션 한 줄. */
export interface SubstatRow {
  id: SubstatId;
  label: string;
  rolls: number;
  value: number;
  percent: boolean;
}

export function substatRows(substats: SubstatEntry[]): SubstatRow[] {
  return substats.map((s) => {
    const meta = substatMeta(s.id);
    return {
      id: s.id,
      label: meta.label,
      rolls: s.rolls,
      // 기본 1회에 강화 횟수를 더한다. UI에서는 강화 횟수(rolls)를 0~5로 보여 준다.
      value: Math.round(meta.roll * (s.rolls + 1) * 10) / 10,
      percent: meta.kind === 'percent',
    };
  });
}

/** 강화 횟수로 계산한 대표 수치. 실제 굴림은 평균에서 조금 다를 수 있다. */
export function rollsUsed(substats: SubstatEntry[]): number {
  return substats.reduce((sum, s) => sum + s.rolls, 0);
}

export function mainStatValue(mainStat: MainStatId, level: number): number {
  const max = MAIN_STAT_MAX[mainStat] ?? 0;
  return Math.round(mainStatAtLevel(max, level) * 10) / 10;
}

export function formatStatValue(value: number, percent: boolean): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}${percent ? '%' : ''}`;
}

/** 화면 표시용 명중 계산. */
export function simHits(disk: DiskState, valid: SubstatId[]) {
  return computeHits(disk.substats, valid);
}

/** 이 레벨에서 배정할 수 있는 최대 강화 횟수. */
export function simMaxRolls(disk: DiskState): number {
  return maxRolls(disk.level, disk.initialLines);
}
