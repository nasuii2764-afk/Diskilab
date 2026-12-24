import { describe, expect, it } from 'vitest';
import {
  analyzeSkillContribution,
  defaultSkillShares,
  normalizeSkillShares,
  SKILL_CATEGORY_ORDER,
} from './skillAnalysis';

const sum = (record: Record<string, number>) =>
  Object.values(record).reduce((total, value) => total + value, 0);

describe('skill contribution analysis', () => {
  it('role default shares add up to 100', () => {
    for (const role of ['강공', '명파', '단조', '이상', '지원', '모름']) {
      const shares = defaultSkillShares(role);
      expect(sum(shares)).toBe(100);
      expect(SKILL_CATEGORY_ORDER.every((id) => shares[id] >= 0)).toBe(true);
    }
  });

  it('anomaly role puts more weight on anomaly skills', () => {
    expect(defaultSkillShares('이상').anomaly).toBeGreaterThan(defaultSkillShares('강공').anomaly);
  });

  it('normalizes custom weights to 100 percent', () => {
    const normalized = normalizeSkillShares({ basic: 1, special: 1, chain: 0, ultimate: 0, anomaly: 2 }, '강공');
    expect(normalized.percents.basic).toBeCloseTo(25);
    expect(normalized.percents.special).toBeCloseTo(25);
    expect(normalized.percents.anomaly).toBeCloseTo(50);
    expect(sum(normalized.percents)).toBeCloseTo(100);
  });

  it('falls back to role defaults when all weights are zero', () => {
    const fallback = defaultSkillShares('명파');
    const normalized = normalizeSkillShares({ basic: 0, special: 0, chain: 0, ultimate: 0, anomaly: 0 }, '명파');
    expect(normalized.percents).toEqual(fallback);
  });

  it('splits total raw damage across skill categories', () => {
    const analysis = analyzeSkillContribution({
      role: '강공',
      baseRaw: 1_000_000,
      nextRaw: 1_200_000,
    });
    expect(analysis.rows).toHaveLength(5);
    expect(analysis.rows.reduce((total, row) => total + row.baseRaw, 0)).toBeCloseTo(1_000_000);
    expect(analysis.rows.reduce((total, row) => total + (row.nextRaw ?? 0), 0)).toBeCloseTo(1_200_000);
    for (const row of analysis.rows) {
      expect(row.nextRaw).not.toBeNull();
      expect(row.deltaRaw).toBeCloseTo(row.nextRaw! - row.baseRaw);
      expect(row.deltaPct).toBeCloseTo(20);
    }
  });

  it('returns null comparison values when there is no next build', () => {
    const analysis = analyzeSkillContribution({ role: '이상', baseRaw: 500_000, nextRaw: null });
    expect(analysis.nextTotalRaw).toBeNull();
    expect(analysis.rows.every((row) => row.nextRaw === null && row.deltaRaw === null)).toBe(true);
  });
});
