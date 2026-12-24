// 스킬별 기여도 분석.
// 전체 피해 지수를 역할별 기본 스킬 비중으로 나눠 스킬 카테고리별 기여를 추정한다.
// 사용자가 비중을 바꾸면 100%로 자동 정규화한다.

export type SkillCategoryId = 'basic' | 'special' | 'chain' | 'ultimate' | 'anomaly';

export interface SkillCategory {
  id: SkillCategoryId;
  label: string;
  description: string;
}

export const SKILL_CATEGORIES: SkillCategory[] = [
  { id: 'basic', label: '기본 공격', description: '일반 공격과 대시 공격' },
  { id: 'special', label: 'EX 특수', description: '특수 기술과 EX 특수 기술' },
  { id: 'chain', label: '연계 공격', description: '연계 공격과 회피 반격' },
  { id: 'ultimate', label: '궁극기', description: '궁극기와 어시스트' },
  { id: 'anomaly', label: '이상·여진', description: '속성 이상, 혼돈, 여진 피해' },
];

export const SKILL_CATEGORY_ORDER: SkillCategoryId[] = SKILL_CATEGORIES.map((c) => c.id);

export type SkillShares = Record<SkillCategoryId, number>;

const GENERIC_SHARES: SkillShares = { basic: 25, special: 30, chain: 15, ultimate: 15, anomaly: 15 };

const ROLE_SHARES: Record<string, SkillShares> = {
  강공: { basic: 32, special: 30, chain: 15, ultimate: 15, anomaly: 8 },
  명파: { basic: 22, special: 32, chain: 18, ultimate: 18, anomaly: 10 },
  단조: { basic: 18, special: 28, chain: 20, ultimate: 24, anomaly: 10 },
  이상: { basic: 12, special: 24, chain: 12, ultimate: 12, anomaly: 40 },
  격파: { basic: 28, special: 27, chain: 17, ultimate: 13, anomaly: 15 },
  지원: { basic: 20, special: 35, chain: 15, ultimate: 15, anomaly: 15 },
  방어: { basic: 22, special: 30, chain: 16, ultimate: 16, anomaly: 16 },
};

export function skillCategoryLabel(id: SkillCategoryId): string {
  return SKILL_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

/** 역할별 기본 스킬 비중(합계 100). 모르는 역할은 범용 분배를 쓴다. */
export function defaultSkillShares(role?: string | null): SkillShares {
  const base = (role && ROLE_SHARES[role]) || GENERIC_SHARES;
  return { ...base };
}

export function normalizeSkillShares(
  raw: Partial<SkillShares> | null | undefined,
  role?: string | null,
): { weights: SkillShares; percents: SkillShares; total: number } {
  const fallback = defaultSkillShares(role);
  const weights = {} as SkillShares;
  let total = 0;
  for (const id of SKILL_CATEGORY_ORDER) {
    const value = raw?.[id];
    const safe = typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
    weights[id] = safe;
    total += safe;
  }
  if (total <= 0) {
    return { weights: fallback, percents: { ...fallback }, total: 100 };
  }
  const percents = {} as SkillShares;
  for (const id of SKILL_CATEGORY_ORDER) percents[id] = (weights[id] / total) * 100;
  return { weights, percents, total };
}

export interface SkillContributionRow {
  id: SkillCategoryId;
  label: string;
  description: string;
  /** 100%로 정규화한 비중(%). */
  sharePct: number;
  /** A 빌드의 카테고리별 피해 지수(올림 전). */
  baseRaw: number;
  /** B 빌드의 카테고리별 피해 지수(올림 전). B가 없으면 null. */
  nextRaw: number | null;
  /** B - A. B가 없으면 null. */
  deltaRaw: number | null;
  deltaPct: number | null;
}

export interface SkillContributionAnalysis {
  rows: SkillContributionRow[];
  baseTotalRaw: number;
  nextTotalRaw: number | null;
  weightsTotal: number;
}

export function analyzeSkillContribution(input: {
  role?: string | null;
  baseRaw: number;
  nextRaw?: number | null;
  shares?: Partial<SkillShares> | null;
}): SkillContributionAnalysis {
  const baseTotal = Number.isFinite(input.baseRaw) ? Math.max(0, input.baseRaw) : 0;
  const nextTotal =
    input.nextRaw != null && Number.isFinite(input.nextRaw) ? Math.max(0, input.nextRaw) : null;
  const normalized = normalizeSkillShares(input.shares, input.role);
  const rows = SKILL_CATEGORIES.map((category) => {
    const sharePct = normalized.percents[category.id];
    const ratio = sharePct / 100;
    const baseShare = baseTotal * ratio;
    const nextShare = nextTotal != null ? nextTotal * ratio : null;
    return {
      id: category.id,
      label: category.label,
      description: category.description,
      sharePct,
      baseRaw: baseShare,
      nextRaw: nextShare,
      deltaRaw: nextShare != null ? nextShare - baseShare : null,
      deltaPct: nextShare != null && baseShare > 0 ? ((nextShare - baseShare) / baseShare) * 100 : null,
    };
  });
  return {
    rows,
    baseTotalRaw: baseTotal,
    nextTotalRaw: nextTotal,
    weightsTotal: normalized.total,
  };
}
