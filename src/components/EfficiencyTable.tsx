import React, { useMemo, useState } from 'react';
import { Button, Card, Field } from './ui';
import {
  DEF_SHRED_STEPS,
  EFFICIENCY_DEFENSES,
  PEN_STEPS,
  defenseEfficiencyPoint,
  efficiencyTable,
  formatEfficiency,
} from '../lib/efficiency';

const NUM = (v: number, digits = 0) =>
  Number.isFinite(v) ? v.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : '0';

export default function EfficiencyTable({
  defaultEnemyDef = 952.8,
  buildPenFlat,
  buildDefShred,
}: {
  defaultEnemyDef?: number;
  /** 선택한 빌드의 관통 수치. '내 빌드 값으로 채우기'에 사용합니다. */
  buildPenFlat?: number;
  /** 선택한 빌드의 방어력 감소 %. '내 빌드 값으로 채우기'에 사용합니다. */
  buildDefShred?: number;
}) {
  const [enemyDef, setEnemyDef] = useState(defaultEnemyDef);
  const [defShred, setDefShred] = useState(buildDefShred ?? 0);
  const [penFlat, setPenFlat] = useState(buildPenFlat ?? 36);
  const [showGuide, setShowGuide] = useState(false);
  const table = useMemo(() => efficiencyTable(enemyDef), [enemyDef]);
  const point = useMemo(() => defenseEfficiencyPoint(enemyDef, defShred, penFlat), [enemyDef, defShred, penFlat]);

  // 현재 관통 수치가 속한 구간(행/열)을 찾아 표시합니다.
  const currentCell = useMemo(() => {
    const row = table.find((r) => r.defShredPct === defShred);
    const colIndex = PEN_STEPS.slice(0, -1).findIndex((from, i) => penFlat >= from && penFlat < PEN_STEPS[i + 1]);
    return { row, colIndex: colIndex < 0 ? PEN_STEPS.length - 2 : colIndex };
  }, [table, defShred, penFlat]);

  const fillFromBuild = () => {
    if (buildPenFlat != null) setPenFlat(Math.max(0, buildPenFlat));
    if (buildDefShred != null) setDefShred(Math.max(0, Math.min(95, buildDefShred)));
  };

  return (
    <Card
      title="관통·방깎 효율"
      subtitle="같은 방깎 상태에서 관통 9를 더 넣었을 때의 피해 비율입니다. 100.00%면 이미 방어력이 0이라 더 늘어도 피해가 늘지 않습니다."
    >
      <div className="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {EFFICIENCY_DEFENSES.map((def) => (
            <Button
              key={def}
              size="sm"
              variant={Math.abs(enemyDef - def) < 0.01 ? 'primary' : 'ghost'}
              onClick={() => setEnemyDef(def)}
            >
              적 방어력 {def}
            </Button>
          ))}
          <span className="field-hint" style={{ margin: 0, alignSelf: 'center' }}>
            보스 방어력에 맞춰 선택하세요.
          </span>
        </div>

        <div className="grid grid-2">
          <Field label="방어력 감소 %" hint="적 방어력을 깎는 파티 버프·디스크 효과를 합쳐 넣으세요.">
            <input
              type="number"
              className="input"
              min={0}
              max={95}
              step={1}
              value={defShred}
              onChange={(e) => setDefShred(Math.max(0, Math.min(95, Number(e.target.value) || 0)))}
            />
          </Field>
          <Field label="관통 수치" hint="관통률이 아니라 고정 관통 수치입니다.">
            <input
              type="number"
              className="input"
              min={0}
              max={200}
              step={1}
              value={penFlat}
              onChange={(e) => setPenFlat(Math.max(0, Number(e.target.value) || 0))}
            />
          </Field>
        </div>

        {(buildPenFlat != null || buildDefShred != null) && (
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <Button size="sm" variant="default" onClick={fillFromBuild}>
              내 빌드 값으로 채우기
            </Button>
            <span className="field-hint" style={{ margin: 0, alignSelf: 'center' }}>
              관통 {buildPenFlat ?? 0} · 방깎 {buildDefShred ?? 0}%
            </span>
          </div>
        )}

        <div className="hint-box">
          <div className="small">
            유효 방어력 <b>{NUM(point.effectiveDef, 1)}</b> · 방어 계수{' '}
            <b>{point.multiplier.toFixed(4)}</b> · 방깎·관통 없음 대비{' '}
            <b>{point.relativeToBaseline.toFixed(2)}%</b>
          </div>
          <p className="field-hint" style={{ margin: '4px 0 0' }}>
            표의 숫자는 <b>관통 9를 더 넣었을 때 직전 구간보다 피해가 늘어나는 비율</b>입니다. 101% 이상이면 관통 투자가
            이득이고, 유효 방어력이 0이 되면 100.00%가 됩니다.
          </p>
        </div>

        <div className="table-wrap">
          <table className="table efficiency-table">
            <thead>
              <tr>
                <th>방깎% \ 관통</th>
                {PEN_STEPS.slice(0, -1).map((from, index) => (
                  <th className="num" key={from}>
                    {from}→{PEN_STEPS[index + 1]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DEF_SHRED_STEPS.map((shred) => {
                const row = table.find((r) => r.defShredPct === shred);
                const isCurrentRow = shred === defShred;
                return (
                  <tr key={shred} style={isCurrentRow ? { background: 'color-mix(in srgb, var(--accent) 9%, transparent)' } : undefined}>
                    <td style={isCurrentRow ? { fontWeight: 700 } : undefined}>{shred}%</td>
                    {row?.cells.map((cell, ci) => {
                      const isCurrent = isCurrentRow && ci === currentCell.colIndex;
                      const good = cell.value >= 101.0;
                      const dim = cell.value <= 100.05;
                      return (
                        <td
                          className="num"
                          key={`${cell.penFrom}-${cell.penTo}`}
                          style={{
                            fontWeight: isCurrent ? 700 : good ? 600 : undefined,
                            color: isCurrent ? 'var(--accent)' : good ? 'var(--ok)' : dim ? 'var(--text-dim)' : undefined,
                            background: isCurrent ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : undefined,
                          }}
                        >
                          {formatEfficiency(cell.value)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button size="sm" variant="ghost" onClick={() => setShowGuide((v) => !v)}>
            {showGuide ? '초보자 가이드 접기' : '초보자 가이드 보기'}
          </Button>
        </div>
        {showGuide ? (
        <Card title="초보자 가이드" subtitle="관통·방깎 효율 읽는 법">
          <div className="stack small">
            <p style={{ margin: 0 }}>
              <b>1. 이 표가 보여주는 것:</b> 선택한 적 방어력과 방깎%에서, 관통 수치를 9씩 더 넣을 때마다 피해가
              직전 구간 대비 몇 % 늘어나는지를 보여줍니다.
            </p>
            <p style={{ margin: 0 }}>
              <b>2. 숫자 읽는 법:</b> 값이 클수록 그 구간에 투자한 관통 9의 이득이 큽니다. 100.50%면 0.50% 피해 증가,
              100.00%면 더 넣어도 피해가 늘지 않습니다(방어력이 이미 0).
            </p>
            <p style={{ margin: 0 }}>
              <b>3. 무엇이 좋은 값인가:</b> <span style={{ color: 'var(--ok)', fontWeight: 600 }}>101.00% 이상</span>인 구간은
              관통 투자가 이득입니다. <span style={{ color: 'var(--text-dim)' }}>100.10% 이하</span>는 수확 체감이 심해 다른
              스탯(공격력·치명타 피해 등)에 투자하는 편이 낫습니다.
            </p>
            <p style={{ margin: 0 }}>
              <b>4. 방깎%와의 관계:</b> 방깎%가 높을수록(파티 버프·디스크로 적 방어력을 깎을수록) 관통의 효율이
              달라집니다. 방깎이 낮을 때는 방깎을 먼저 올리는 것(Nicole 등)이, 방깎이 이미 높을 때는 관통을 올리는 것이
              더 이득인 경우가 많습니다. 표에서 여러 방깎% 행을 비교해 보세요.
            </p>
            <p style={{ margin: 0 }}>
              <b>5. 적 방어력 선택:</b> 보스마다 다릅니다. 일반 보스 952.8, 방어력 절반 기준 476.4, 방어력이 높은
              보스(방황하는 사냥꾼 등)는 1588을 선택하세요.
            </p>
            <p style={{ margin: 0 }}>
              <b>6. 사용 방법:</b> 현재 빌드의 방어력 감소%·관통 수치를 입력하면 현재 구간이 강조 표시됩니다.
              그 구간의 값이 101% 이상이면 관통을 더 올리는 것이 이득, 100.1% 이하면 다른 스탯에 투자하세요.
              '내 빌드 값으로 채우기' 버튼으로 빌드의 관통 수치를 자동 입력할 수 있습니다.
            </p>
            <p className="field-hint" style={{ margin: 0 }}>
              방어력 952.8·476.4 표는 공유받은 두 이미지와 같은 값으로 검증했습니다. 적 방어력 1588은 방어력이 높은
              보스용 선택지입니다.
            </p>
          </div>
        </Card>
        ) : null}

        <p className="field-hint" style={{ margin: 0 }}>
          방어력 {enemyDef} · 방깎 {defShred}% · 관통 {penFlat} 기준입니다.
        </p>
      </div>
    </Card>
  );
}
