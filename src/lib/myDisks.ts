// 마이 디스크 저장·수정 규칙을 한 곳에 모은다.
// 예전에는 마이디스크 탭과 강화확률 탭에 같은 코드가 따로 있었다.

import { newId, type MyDisk } from './account';
import { SUBSTAT_IDS } from './defs';
import { substatCountIssue } from './recognition';
import type { DiskState, SubstatId } from './types';

export interface MyDiskExtra {
  name?: string | null;
  values?: Partial<Record<SubstatId, number>>;
  /** 이 디스크에 저장할 유효 부옵션. 비우면 명중 미설정 상태가 된다. */
  valid?: SubstatId[];
  source?: MyDisk['source'];
  /** 번호를 추론으로 정한 디스크 표시. */
  needsVerification?: boolean;
  /** 번호 후보가 여러 개였던 경우의 후보 번호. */
  slotCandidates?: number[];
}

/** 후보 번호 목록을 정리한다. 2개 미만이면 undefined(후보 없음). */
function cleanSlotCandidates(candidates?: number[]): number[] | undefined {
  const list = Array.isArray(candidates)
    ? Array.from(
        new Set(candidates.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 6)),
      ).sort((a, b) => a - b)
    : [];
  return list.length >= 2 ? list : undefined;
}

/** 유효 옵션 목록에서 중복·알 수 없는 값을 정리한다. 비면 undefined(미설정). */
function cleanValid(valid?: SubstatId[]): SubstatId[] | undefined {
  const list = Array.isArray(valid)
    ? Array.from(new Set(valid.filter((id): id is SubstatId => SUBSTAT_IDS.includes(id))))
    : [];
  return list.length ? list : undefined;
}

export type SaveMyDiskResult =
  | { ok: true; id: string; duplicate: boolean }
  | { ok: false; error: string };

/** 같은 디스크인지 비교하는 키. 세트·번호·주옵션·레벨·부옵션 롤로 만든다. */
export function diskKey(disk: Pick<MyDisk, 'slot' | 'setId' | 'mainStat' | 'level' | 'substats'>): string {
  return [
    disk.slot,
    disk.setId ?? '',
    disk.mainStat,
    disk.level,
    disk.substats
      .map((s) => `${s.id}:${s.rolls}`)
      .sort()
      .join(','),
  ].join('|');
}

export function findDuplicateDisk(list: MyDisk[], disk: DiskState, excludeId?: string): MyDisk | undefined {
  const key = diskKey(disk);
  return list.find((entry) => entry.id !== excludeId && diskKey(entry) === key);
}

/** 등록 전 규칙 검사. 통과하면 null, 아니면 사용자에게 보여 줄 이유를 돌려준다. */
export function myDiskIssue(disk: DiskState, requireSet = true): string | null {
  if (disk.level !== 15) return '레벨이 15인 디스크만 등록합니다.';
  if (requireSet && !disk.setId) return '디스크 세트를 골라 주세요.';
  return substatCountIssue(disk.level, disk.substats.length);
}

export function saveMyDisk(list: MyDisk[], disk: DiskState, extra: MyDiskExtra = {}): SaveMyDiskResult {
  const issue = myDiskIssue(disk);
  if (issue) return { ok: false, error: issue };
  const existing = findDuplicateDisk(list, disk);
  if (existing) return { ok: true, id: existing.id, duplicate: true };
  const id = newId('disk');
  const entry: MyDisk = {
    id,
    name: extra.name ?? null,
    slot: disk.slot,
    setId: disk.setId,
    mainStat: disk.mainStat,
    level: disk.level,
    initialLines: disk.initialLines,
    substats: disk.substats,
    values: extra.values,
    valid: cleanValid(extra.valid),
    source: extra.source ?? 'camera',
    needsVerification: extra.needsVerification === true ? true : undefined,
    slotCandidates: cleanSlotCandidates(extra.slotCandidates),
    createdAt: Date.now(),
  };
  // 반환값만 쓰지 않고 호출한 쪽에서 목록을 갱신할 수 있게 원본도 바꾸지 않는다.
  list.push(entry);
  return { ok: true, id, duplicate: false };
}

/** 기존 항목을 고친다. id와 생성 시각은 유지한다. 다른 항목과 같은 디스크가 되면 바꾸지 않는다. */
export function updateMyDisk(list: MyDisk[], id: string, disk: DiskState, values?: Partial<Record<SubstatId, number>>): MyDisk[] {
  if (findDuplicateDisk(list, disk, id)) return list;
  return list.map((entry) =>
    entry.id === id
      ? {
          ...entry,
          name: entry.name,
          slot: disk.slot,
          setId: disk.setId,
          mainStat: disk.mainStat,
          level: disk.level,
          initialLines: disk.initialLines,
          substats: disk.substats,
          values: values ?? entry.values,
          needsVerification: entry.needsVerification,
          slotCandidates: entry.slotCandidates,
        }
      : entry,
  );
}

export function removeMyDisk(list: MyDisk[], id: string): MyDisk[] {
  return list.filter((entry) => entry.id !== id);
}

/** 디스크별 유효 옵션만 바꾼다. 빈 목록이면 명중 미설정 상태가 된다. */
export function setMyDiskValid(list: MyDisk[], id: string, valid: SubstatId[]): MyDisk[] {
  const cleaned = cleanValid(valid);
  return list.map((entry) => (entry.id === id ? { ...entry, valid: cleaned } : entry));
}

/** '번호 확인 필요' 표시와 번호 후보를 지운다. 디스크 내용은 바꾸지 않는다. */
export function confirmMyDiskNumber(list: MyDisk[], id: string): MyDisk[] {
  return list.map((entry) =>
    entry.id === id ? { ...entry, needsVerification: undefined, slotCandidates: undefined } : entry,
  );
}
