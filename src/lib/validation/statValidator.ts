import { STAT_RULES, isKnownStat, validationStatusForValue } from './statRules';
import type { StatValidationResult, ValidationStatus } from './validationTypes';

export function validateStatValue(
  id: string,
  value: number,
  isPercent: boolean | null = null,
): StatValidationResult {
  if (!isKnownStat(id)) {
    return {
      status: 'UNKNOWN',
      id,
      value,
      scaledValue: null,
      rolls: null,
      reason: '등록되지 않은 옵션입니다.',
    };
  }
  const rule = STAT_RULES[id];
  const status: ValidationStatus = validationStatusForValue(id, value, isPercent);
  const scale = rule.scale;
  const scaledValue = Number.isFinite(value) ? (rule.kind === 'percent' ? Math.round(value * 10) : Math.round(value)) : null;
  const baseScaled = rule.kind === 'percent' ? Math.round(rule.baseValue * 10) : Math.round(rule.baseValue);
  const rolls = scaledValue != null && baseScaled > 0 && scaledValue % baseScaled === 0 ? scaledValue / baseScaled : null;
  let reason: string | undefined;
  if (status === 'INVALID') {
    reason = `${rule.label}의 실제 가능한 수치가 아닙니다. 가능한 값: ${rule.possibleValues.join(', ')}`;
  } else if (status === 'UNKNOWN') {
    reason = '검증 규칙이 없습니다.';
  }
  return {
    status,
    id,
    value,
    scaledValue,
    rolls: rolls != null && rolls >= 1 && rolls <= rule.maxRolls ? rolls : null,
    reason,
  };
}
