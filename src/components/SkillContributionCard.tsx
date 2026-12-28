import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Chip, NumericInput } from './ui';
import {
  analyzeSkillContribution,
  defaultSkillShares,
  SKILL_CATEGORIES,
  type SkillCategoryId,
  type SkillShares,
} from '../lib/skillAnalysis';

const NUM = (value: number, digits = 0) =>
  Number.isFinite(value) ? value.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : '0';

const SKILL_COLORS: Record<SkillCategoryId, string> = {
  basic: '#6ea8fe',
  special: '#4bd6a0',
  chain: '#fb923c',
  ultimate: '#f472b6',
  anomaly: '#a78bfa',
};

export default function SkillContributionCard({
  role,
  characterName,
  presetName,
  baseRaw,
  nextRaw,
  nextLabel = 'B 교체 후',
}: {
  role: string;
  characterName: string;
  presetName: string;
  baseRaw: number;
  nextRaw: number | null;
  nextLabel?: string;
}) {
  const [weights, setWeights] = useState<SkillShares>(() => defaultSkillShares(role));

  useEffect(() => {
    setWeights(defaultSkillShares(role));
  }, [role]);

  const analysis = useMemo(
    () => analyzeSkillContribution({ role, baseRaw, nextRaw, shares: weights }),
    [role, baseRaw, nextRaw, weights],
  );
  const hasNext = nextRaw != null;
  const allZero = SKILL_CATEGORIES.every((category) => weights[category.id] <= 0);

  const resetShares = () => setWeights(defaultSkillShares(role));

  return (
    <Card
      title="스킬별 기여도 분석"
      subtitle="전체 피해 지수를 역할별 스킬 비중으로 나눠 봅니다. 비중은 직접 바꿀 수 있습니다."
      right={
        <Button size="sm" variant="ghost" onClick={resetShares}>
          기본 비중
        </Button>
      }
    >
      <div className="stack">
        <div className="chip-row">
          <Chip tone="ok">{role}</Chip>
          <Chip>
            {characterName} · {presetName}
          </Chip>
          <Chip>총 피해 지수 {NUM(analysis.baseTotalRaw)}</Chip>
          {hasNext ? <Chip>{nextLabel} {NUM(analysis.nextTotalRaw ?? 0)}</Chip> : null}
        </div>

        <div className="skill-share-grid">
          {SKILL_CATEGORIES.map((category) => (
            <label className="skill-share-item" key={category.id} title={category.description}>
              <span className="row" style={{ gap: 6, alignItems: 'center' }}>
                <span
                  className="skill-dot"
                  style={{ background: SKILL_COLORS[category.id] }}
                  aria-hidden="true"
                />
                {category.label}
              </span>
              <span className="skill-share-input-wrap">
                <NumericInput
                  className="input skill-share-input"
                  value={weights[category.id]}
                  onChange={(value) =>
                    setWeights((previous) => ({ ...previous, [category.id]: value }))
                  }
                  min={0}
                  max={100}
                  step={1}
                  decimals={0}
                  ariaLabel={`${category.label} 비중`}
                />
                <span className="small muted">%</span>
              </span>
            </label>
          ))}
        </div>

        {allZero ? (
          <p className="field-hint" style={{ margin: 0 }}>
            모든 비중이 0이라 역할 기본 비중으로 계산합니다.
          </p>
        ) : null}

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>스킬</th>
                <th className="num">비중</th>
                <th className="num">A 기여 지수</th>
                {hasNext ? (
                  <>
                    <th className="num">{nextLabel} 기여</th>
                    <th className="num">차이</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {analysis.rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <b>{row.label}</b>
                    <div className="field-hint" style={{ margin: 0 }}>
                      {row.description}
                    </div>
                  </td>
                  <td className="num">
                    <div>{NUM(row.sharePct, 1)}%</div>
                    <span className="skill-bar" aria-hidden="true">
                      <span
                        style={{
                          width: `${Math.max(0, Math.min(100, row.sharePct))}%`,
                          background: SKILL_COLORS[row.id],
                        }}
                      />
                    </span>
                  </td>
                  <td className="num">{NUM(row.baseRaw)}</td>
                  {hasNext ? (
                    <>
                      <td className="num">{row.nextRaw != null ? NUM(row.nextRaw) : '-'}</td>
                      <td className="num">
                        {row.deltaRaw != null
                          ? `${row.deltaRaw > 0 ? '+' : ''}${NUM(row.deltaRaw)}`
                          : '-'}
                      </td>
                    </>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="field-hint" style={{ margin: 0 }}>
          스킬 비중은 역할 기본 분배를 바탕으로 한 가정값입니다. 비중을 바꾸면 합계 100%로 자동
          정규화되고, 스킬별 기여 지수의 합은 총 피해 지수와 같습니다. 피해 지수는 마을 스펙
          기준이며 조건부 효과는 넣지 않습니다.
        </p>
      </div>
    </Card>
  );
}
