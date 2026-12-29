// 디스크 추천 계산 결과를 탭 전환 후에도 유지하기 위한 전역 저장소.
// 계산은 컴포넌트가 언마운트되어도 계속 실행된다.

import type { DiskSearchResult } from './diskSearch';
import type { PartyDiskSearchResult, PartyCombo } from './partyDiskOptimizer';

interface SingleSearchState {
  running: boolean;
  result: DiskSearchResult | null;
  status: 'idle' | 'running' | 'done' | 'error';
}

interface PartySearchState {
  running: boolean;
  result: PartyDiskSearchResult | null;
  iterResult: PartyCombo | null;
  progress: { evaluated: number; total: number; elapsedMs: number };
}

// Module-level state (persists across component mounts/unmounts).
let singleState: SingleSearchState = { running: false, result: null, status: 'idle' };
let partyState: PartySearchState = { running: false, result: null, iterResult: null, progress: { evaluated: 0, total: 0, elapsedMs: 0 } };

const singleListeners = new Set<() => void>();
const partyListeners = new Set<() => void>();

export function getSingleSearchState() { return singleState; }
export function setSingleSearchState(patch: Partial<SingleSearchState>) {
  singleState = { ...singleState, ...patch };
  singleListeners.forEach((fn) => fn());
}
export function subscribeSingleSearch(fn: () => void) {
  singleListeners.add(fn);
  return () => { singleListeners.delete(fn); };
}

export function getPartySearchState() { return partyState; }
export function setPartySearchState(patch: Partial<PartySearchState>) {
  partyState = { ...partyState, ...patch };
  partyListeners.forEach((fn) => fn());
}
export function subscribePartySearch(fn: () => void) {
  partyListeners.add(fn);
  return () => { partyListeners.delete(fn); };
}
