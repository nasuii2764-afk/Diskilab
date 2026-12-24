import { SUBSTATS } from '../defs';
import type { SubstatId } from '../types';
import type { ValidationStatus } from './validationTypes';

export interface StatRule {
  id: SubstatId;
  label: string;
  kind: 'percent' | 'flat';
  baseValue: number;
  scale: number;
  maxRolls: number;
  possibleValues: number[];
  source: string;
}

const MAX_ROLLS = 6;

function scaleValue(kind: 'percent' | 'flat', value: number): number {
  return kind === 'percent' ? Math.round(value * 10) : Math.round(value);
}

export function buildStatRules(): Record<SubstatId, StatRule> {
  const out = {} as Record<SubstatId, StatRule>;
  for (const meta of SUBSTATS) {
    const scale = meta.kind === 'percent' ? 10 : 1;
    const baseScaled = scaleValue(meta.kind, meta.roll);
    const possibleValues: number[] = [];
    for (let roll = 1; roll <= MAX_ROLLS; roll += 1) {
      possibleValues.push((baseScaled * roll) / scale);
    }
    out[meta.id] = {
      id: meta.id,
      label: meta.label,
      kind: meta.kind,
      baseValue: meta.roll,
      scale,
      maxRolls: MAX_ROLLS,
      possibleValues,
      source: 'Diski 기존 롤 규칙(기본 1롤 + 강화 5회 = 6롤)',
    };
  }
  return out;
}

export const STAT_RULES: Record<SubstatId, StatRule> = buildStatRules();

export function isKnownStat(id: string): id is SubstatId {
  return Object.prototype.hasOwnProperty.call(STAT_RULES, id);
}

export function possibleValuesFor(id: SubstatId): number[] {
  return STAT_RULES[id]?.possibleValues ?? [];
}

export function validationStatusForValue(id: SubstatId, value: number, isPercent: boolean | null): ValidationStatus {
  const rule = STAT_RULES[id];
  if (!rule) return 'UNKNOWN';
  if (isPercent != null && isPercent !== (rule.kind === 'percent')) return 'INVALID';
  if (!Number.isFinite(value) || value <= 0) return 'INVALID';
  const scaled = scaleValue(rule.kind, value);
  if (scaled <= 0) return 'INVALID';
  const baseScaled = scaleValue(rule.kind, rule.baseValue);
  if (scaled % baseScaled !== 0) return 'INVALID';
  const rolls = scaled / baseScaled;
  if (rolls < 1 || rolls > rule.maxRolls) return 'INVALID';
  return 'VALID';
}
