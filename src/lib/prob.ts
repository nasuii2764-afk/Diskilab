import { substatMeta } from './defs';
import { candidates, computeHits, eventsDone, isLocked } from './hits';
import type { DiskState, HitAnalysis, SubstatId } from './types';

export interface ProbInput {
  disk: DiskState;
  valid: SubstatId[];
  target: number;
}

const ASSUMPTIONS = [
  'A1. 부옵션 10종의 등장·롤 배정 확률은 균등하다고 가정(인게임 가중치 미확인)',
  'A2. 4번째 옵션 해금 시 후보군에서 균등 추출',
  'A3. 롤 1회는 현재 보유한 부옵션 중 균등 1개에 배정',
  'A4. 각 이벤트(해금/롤)는 서로 독립',
  'A5. 명중 계산은 "롤 1회 = 명중 1"이므로 롤 수치에 의존하지 않음',
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let res = 1;
  for (let i = 1; i <= k; i += 1) res = (res * (n - k + i)) / i;
  return res;
}

/** 4줄·해금 없음 상태에서의 이항분포 확률(교차검증·간이 계산용) */
export function binomialAtLeast(r: number, q: number, need: number): number {
  if (need <= 0) return 1;
  if (r <= 0) return 0;
  let p = 0;
  for (let k = need; k <= r; k += 1) {
    p += comb(r, k) * q ** k * (1 - q) ** (r - k);
  }
  return clamp01(p);
}

interface DpCtx {
  target: number;
  q: number;
  pv: number;
  locked: boolean;
  memo: Map<string, number>;
}

/** 목표 달성 확률 DP: 상태 (hits, 유효 줄 수, 해금 대기, 남은 이벤트). 롤 확률은 매 단계 min(1, 유효줄수/4). */
export function dpSuccess(
  hits: number,
  validLines: number,
  locked: boolean,
  events: number,
  target: number,
  q: number,
  pv: number,
): number {
  const ctx: DpCtx = { target, q, pv, locked, memo: new Map() };
  const walk = (h: number, e: number, lock: boolean, r: number): number => {
    if (h >= ctx.target) return 1;
    if (r <= 0) return 0;
    if (h + r < ctx.target) return 0;
    const key = `${h}|${e}|${lock ? 1 : 0}|${r}`;
    const cached = ctx.memo.get(key);
    if (cached != null) return cached;
    let v: number;
    if (lock) {
      v = ctx.pv * walk(h + 1, e + 1, false, r - 1) + (1 - ctx.pv) * walk(h, e, false, r - 1);
    } else {
      const qq = Math.min(1, e / 4);
      v = qq * walk(h + 1, e, false, r - 1) + (1 - qq) * walk(h, e, false, r - 1);
    }
    ctx.memo.set(key, v);
    return v;
  };
  return clamp01(walk(hits, validLines, locked, events));
}

function expectedFinal(hits: number, validLines: number, locked: boolean, events: number, q: number, pv: number): number {
  const memo = new Map<string, number>();
  const walk = (h: number, e: number, lock: boolean, r: number): number => {
    if (r <= 0) return h;
    const key = `${h}|${e}|${lock ? 1 : 0}|${r}`;
    const cached = memo.get(key);
    if (cached != null) return cached;
    let v: number;
    if (lock) {
      v = pv * walk(h + 1, e + 1, false, r - 1) + (1 - pv) * walk(h, e, false, r - 1);
    } else {
      const qq = Math.min(1, e / 4);
      v = qq * walk(h + 1, e, false, r - 1) + (1 - qq) * walk(h, e, false, r - 1);
    }
    memo.set(key, v);
    return v;
  };
  return walk(hits, validLines, locked, events);
}

export function analyze(input: ProbInput): HitAnalysis {
  const { disk, valid, target } = input;
  const { hits, lines, validLines, validRolls } = computeHits(disk.substats, valid);
  const locked = isLocked(disk);
  const left = Math.max(0, 5 - eventsDone(disk.level));
  const rollsLeft = Math.max(0, left - (locked ? 1 : 0));
  const pool = candidates(disk);
  const validPool = pool.filter((c) => valid.includes(c)).length;
  const pv = pool.length > 0 ? validPool / pool.length : 0;
  const denominator = Math.max(1, lines);
  const q = Math.min(1, validLines / denominator);
  const successProb = dpSuccess(hits, validLines, locked, left, target, Math.min(1, validLines / 4), pv);
  const expectedHits = expectedFinal(hits, validLines, locked, left, Math.min(1, validLines / 4), pv);
  const needMore = Math.max(0, target - hits);
  const maxReachable = Math.min(9, hits + left);

  // 남은 이벤트별 누적 분포 (강화 단계별 확률)
  let dist = new Map<string, { h: number; e: number; lock: boolean; p: number }>();
  dist.set(`${hits}|${validLines}|${locked ? 1 : 0}`, { h: hits, e: validLines, lock: locked, p: 1 });
  const perLevel: { level: number; pTarget: number; expectedHits: number }[] = [];
  for (let i = 0; i < left; i += 1) {
    const next = new Map<string, { h: number; e: number; lock: boolean; p: number }>();
    for (const st of dist.values()) {
      const transitions: { h: number; e: number; lock: boolean; p: number }[] = [];
      if (st.lock) {
        transitions.push({ h: st.h + 1, e: st.e + 1, lock: false, p: st.p * pv });
        transitions.push({ h: st.h, e: st.e, lock: false, p: st.p * (1 - pv) });
      } else {
        const qq = Math.min(1, st.e / 4);
        transitions.push({ h: st.h + 1, e: st.e, lock: false, p: st.p * qq });
        transitions.push({ h: st.h, e: st.e, lock: false, p: st.p * (1 - qq) });
      }
      for (const t of transitions) {
        const key = `${t.h}|${t.e}|${t.lock ? 1 : 0}`;
        const cur = next.get(key);
        if (cur) cur.p += t.p;
        else next.set(key, { ...t });
      }
    }
    dist = next;
    let pTarget = 0;
    let exp = 0;
    for (const st of dist.values()) {
      if (st.h >= target) pTarget += st.p;
      exp += st.p * st.h;
    }
    perLevel.push({ level: disk.level + (i + 1) * 3, pTarget: clamp01(pTarget), expectedHits: exp });
  }

  const missBudget = hits >= target ? null : Math.max(0, left - needMore);

  return {
    hits,
    target,
    lines,
    validLines,
    validRolls,
    needMore,
    eventsLeft: left,
    rollsLeft,
    unlockPending: locked,
    unlockProb: locked ? pv : null,
    currentHitRate: locked ? pv : q,
    successProb,
    expectedHits,
    maxReachable,
    missBudget,
    poolSize: pool.length,
    validPool,
    perLevel,
    assumptions: ASSUMPTIONS,
    model: { id: 'prob-dp', version: '1.0' },
  };
}

export function rollValueLabel(id: SubstatId): string {
  const meta = substatMeta(id);
  return meta.kind === 'percent' ? `+${meta.roll}%` : `+${meta.roll}`;
}
