import React from 'react';
import type { DamageLine, DamageResult } from '../lib/damage';

const NUM = (value: number, digits = 0) =>
  Number.isFinite(value) ? value.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : '0';

function formatLine(line: DamageLine): string {
  const value = Number.isFinite(line.value) ? line.value : 0;
  const text = NUM(value, line.format === 'x' ? 3 : 2);
  if (line.format === 'pct') return `${text}%`;
  if (line.format === 'x') return `${text}x`;
  return text;
}

/** 피해 계산 결과의 단계별 계산 과정과 메모를 펼쳐 보여 준다. */
export default function DamageSteps({
  base,
  next,
  nextLabel = 'B',
}: {
  base: DamageResult;
  next?: DamageResult | null;
  nextLabel?: string;
}) {
  const columns = [
    { title: 'A 계산 과정', result: base },
    ...(next ? [{ title: `${nextLabel} 계산 과정`, result: next }] : []),
  ];
  return (
    <details className="calc-advanced">
      <summary>
        <span>계산 과정 단계별로 보기</span>
        <small>단계 {columns.map((column) => column.result.breakdown.length).join(' / ')}개</small>
      </summary>
      <div className={`stack damage-steps-grid ${columns.length > 1 ? 'two' : ''}`}>
        {columns.map(({ title, result }) => (
          <div className="stack" key={title}>
            <div className="row-between">
              <b>{title}</b>
              <span className="small muted">
                {result.mainLabel} {NUM(result.mainValue, 1)} → {NUM(result.raw, 1)}
              </span>
            </div>
            <div className="damage-steps">
              {result.breakdown.map((line, index) => (
                <div className="damage-step" key={`${line.label}-${index}`}>
                  <span className="damage-step-no">{index + 1}</span>
                  <div>
                    <div className="row-between">
                      <b>{line.label}</b>
                      <span className="mono">{formatLine(line)}</span>
                    </div>
                    {line.note ? <div className="field-hint">{line.note}</div> : null}
                  </div>
                </div>
              ))}
            </div>
            {result.notes.length > 0 ? (
              <ul className="damage-step-notes">
                {result.notes.map((note, index) => (
                  <li key={index}>{note}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </details>
  );
}
