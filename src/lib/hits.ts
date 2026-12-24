import { SLOT_MAIN_STATS, SUBSTAT_IDS, substatMeta } from './defs';
import type { DiskState, MainStatId, Preset, SubstatEntry, SubstatId } from './types';

export const EVENTS_TOTAL = 5;
export const LEVELS = [0, 3, 6, 9, 12, 15];

export const isLevel = (v: number): boolean => LEVELS.includes(v);
export const eventsDone = (level: number): number => Math.round(level / 3);

/** 3줄 디스크는 첫 업그레이드(+3)가 4번째 옵션 해금에 소모되므로 실제 롤 수가 하나 적다. */
export function maxRolls(level: number, initialLines: 3 | 4): number {
  return Math.max(0, eventsDone(level) - (initialLines === 3 ? 1 : 0));
}

/**
 * 4줄일 때 강화 횟수로 3옵/4옵을 가른다.
 * 3옵은 +3 해금에 1회를 써서 같은 레벨에서 4옵보다 1회 적다.
 * (+3: 0, +6: 1, +9: 2, +12: 3, +15: 4)
 * 판정할 수 없으면 null. 4옵인데 1회를 못 읽은 경우도 3옵처럼 보이므로 호출자가 확인을 받아야 한다.
 */
export function inferInitialLines(level: number, substatCount: number, totalRolls: number): 3 | 4 | null {
  if (substatCount < 4) return 3;
  const upgrades = Math.round(level / 3);
  if (upgrades <= 0) return 4;
  if (totalRolls === upgrades - 1) return 3;
  if (totalRolls === upgrades) return 4;
  return null;
}

export function maxSubstats(level: number, initialLines: 3 | 4): number {
  if (initialLines === 4) return 4;
  return level >= 3 ? 4 : 3;
}

export function eventsLeft(level: number): number {
  return EVENTS_TOTAL - eventsDone(level);
}

export function isLocked(disk: DiskState): boolean {
  return disk.initialLines === 3 && disk.level === 0;
}

export function totalRolls(substats: SubstatEntry[]): number {
  return substats.reduce((acc, s) => acc + s.rolls, 0);
}

export interface HitCount {
  lines: number;
  validLines: number;
  validRolls: number;
  hits: number;
}

/** 유효 명중 = 유효 부옵션 줄 수 + 유효 부옵션에 배정된 롤 합계 (전 화면 공통 단일 규칙) */
export function computeHits(substats: SubstatEntry[], valid: SubstatId[]): HitCount {
  const lines = substats.length;
  let validLines = 0;
  let validRolls = 0;
  for (const s of substats) {
    if (valid.includes(s.id)) {
      validLines += 1;
      validRolls += s.rolls;
    }
  }
  return { lines, validLines, validRolls, hits: validLines + validRolls };
}

/** 신규 부옵션 후보군 = 전체 10종 - 주옵션(부옵션과 동일한 경우만) - 이미 보유한 부옵션 */
export function candidates(disk: DiskState): SubstatId[] {
  const used = new Set(disk.substats.map((s) => s.id));
  return SUBSTAT_IDS.filter((id) => id !== disk.mainStat && !used.has(id));
}

export function resolveTarget(preset: Preset, slot: number, override?: number | null, initialLines?: number): number {
  const cap = initialLines === 3 ? 8 : 9;
  if (override != null && Number.isFinite(override)) return Math.max(1, Math.min(cap, Math.round(override)));
  if (preset.targetMode === 'uniform') return Math.max(1, Math.min(cap, Math.round(preset.uniformTarget)));
  const v = preset.slotTargets[slot - 1];
  return Math.max(1, Math.min(cap, Math.round(Number.isFinite(v) ? v : preset.uniformTarget)));
}

export function defaultMainStat(slot: number): MainStatId {
  return SLOT_MAIN_STATS[slot][0];
}

export interface ValidationIssue {
  code: string;
  message: string;
  field?: string;
}

export function validateDisk(disk: DiskState): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const allowed = SLOT_MAIN_STATS[disk.slot] ?? [];
  if (!allowed.includes(disk.mainStat)) {
    issues.push({ code: 'E-DISK-001', message: `${disk.slot}번 슬롯에서 선택할 수 없는 주옵션입니다.`, field: 'mainStat' });
  }
  if (!isLevel(disk.level)) {
    issues.push({ code: 'E-DISK-008', message: '강화 레벨은 +0/+3/+6/+9/+12/+15 중 하나여야 합니다.', field: 'level' });
  }
  const expected = maxSubstats(disk.level, disk.initialLines);
  if (disk.substats.length !== expected) {
    issues.push({
      code: 'E-DISK-005',
      message:
        disk.substats.length < expected
          ? `이 상태에서는 부옵션이 ${expected}줄이어야 합니다(4번째 옵션 해금 포함).`
          : `이 상태에서는 부옵션이 최대 ${expected}줄입니다.`,
      field: 'substats',
    });
  }
  const seen = new Set<SubstatId>();
  for (const s of disk.substats) {
    if (seen.has(s.id)) {
      issues.push({ code: 'E-DISK-002', message: '같은 부옵션이 두 줄 있습니다.', field: 'substats' });
    }
    seen.add(s.id);
    if ((s.id as string) === (disk.mainStat as string)) {
      issues.push({ code: 'E-DISK-003', message: '주옵션과 같은 부옵션은 사용할 수 없습니다.', field: 'substats' });
    }
    if (!SUBSTAT_IDS.includes(s.id)) {
      issues.push({ code: 'E-DISK-004', message: '부옵션으로 사용할 수 없는 스탯입니다(관통률은 부옵션이 아닙니다).', field: 'substats' });
    }
    if (!Number.isInteger(s.rolls) || s.rolls < 0 || s.rolls > 5) {
      issues.push({ code: 'E-DISK-007', message: '한 옵션의 강화 횟수는 0~5회입니다.', field: 'substats' });
    }
  }
  const sum = totalRolls(disk.substats);
  const cap = maxRolls(disk.level, disk.initialLines);
  if (sum > cap) {
    issues.push({
      code: 'E-DISK-006',
      message: `이 레벨(+${disk.level})의 강화 배정은 최대 ${cap}회입니다. 현재 ${sum}회입니다.`,
      field: 'rolls',
    });
  }
  return issues;
}

export function rollCostLabel(disk: DiskState): string {
  return `${totalRolls(disk.substats)} / ${maxRolls(disk.level, disk.initialLines)}회 배정`;
}

export function hitRuleExplanation(): string {
  return '총 유효 명중 = 유효 부옵션 줄 수 + 유효 부옵션에 배정된 강화 횟수 합계. 해금 행위 자체는 명중이 아니며, 해금된 옵션이 유효하면 줄 1개로 계산합니다.';
}

export const rollDefault = (id: SubstatId): number => substatMeta(id).roll;
