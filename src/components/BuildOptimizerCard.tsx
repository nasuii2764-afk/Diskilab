import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Button, Card, Chip, Field } from './ui';
import { buildWithSets, statsForBuild } from '../lib/account';
import {
  buildSignature,
  createBuildVariant,
  optimizeBuild,
  searchTargetBuild,
  type OptimizerSuggestion,
  type TargetSearchResult,
} from '../lib/buildOptimizer';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { ENGINE_BASE_STATS } from '../lib/data/engineBaseStats';
import { damageForBuild, isDealerRole } from '../lib/diskCompare';
import { hasPotential } from '../lib/data/potential';
import { useToast } from '../lib/toast';
import type { PresetBuild, SubstatId } from '../lib/types';

const NUM = (value: number, digits = 0) =>
  Number.isFinite(value) ? value.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : '0';

type VariantStatKey =
  | 'hp'
  | 'atk'
  | 'def'
  | 'impact'
  | 'critRate'
  | 'critDmg'
  | 'penRate'
  | 'penFlat'
  | 'anomalyMastery'
  | 'anomalyProficiency'
  | 'energyRegen';

const STAT_ROWS: { key: VariantStatKey; label: string; digits: number; suffix?: string }[] = [
  { key: 'hp', label: 'HP', digits: 0 },
  { key: 'atk', label: '공격력', digits: 0 },
  { key: 'def', label: '방어력', digits: 0 },
  { key: 'impact', label: '충격력', digits: 0 },
  { key: 'critRate', label: '치명타 확률', digits: 1, suffix: '%' },
  { key: 'critDmg', label: '치명타 피해', digits: 1, suffix: '%' },
  { key: 'penRate', label: '관통률', digits: 1, suffix: '%' },
  { key: 'penFlat', label: '관통 수치', digits: 0 },
  { key: 'anomalyMastery', label: '이상 장악력', digits: 0 },
  { key: 'anomalyProficiency', label: '이상 마스터리', digits: 0 },
  { key: 'energyRegen', label: '에너지 자동 회복', digits: 2 },
];

function gainText(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export default function BuildOptimizerCard({
  build,
  role,
  characterName,
  presetName,
  presetId,
  enemyDef,
  validSubstats,
  onApply,
}: {
  build: PresetBuild;
  role: string;
  characterName: string;
  presetName: string;
  presetId: string;
  enemyDef: number;
  validSubstats: SubstatId[];
  onApply?: (presetId: string, nextBuild: PresetBuild, label: string) => void;
}) {
  const toast = useToast();
  const baseBuild = useMemo(() => buildWithSets(build), [build]);
  const canPotential = hasPotential(baseBuild.characterId);

  const mindscapeLabels = useMemo(() => {
    if (!isDealerRole(role)) {
      return [0, 1, 2, 3, 4, 5, 6].map((level) => `${level}돌`);
    }
    const labels: string[] = [];
    let prevRaw: number | null = null;
    for (let level = 0; level <= 6; level += 1) {
      const variant = createBuildVariant(baseBuild, { mindscape: level });
      const damage = damageForBuild(variant, role, enemyDef);
      const raw = damage?.raw ?? 0;
      if (level > 0 && prevRaw !== null && Math.abs(raw - prevRaw) < 0.001) {
        labels.push(`${level}돌 (피해 변화 없음)`);
      } else {
        labels.push(`${level}돌`);
      }
      prevRaw = raw;
    }
    return labels;
  }, [baseBuild, role, enemyDef]);
  const baseDamage = useMemo(() => damageForBuild(baseBuild, role, enemyDef), [baseBuild, role, enemyDef]);
  const deferredBuild = useDeferredValue(baseBuild);
  const computing = deferredBuild !== baseBuild;
  const validKey = validSubstats.join(',');

  const optimizer = useMemo(
    () => optimizeBuild(deferredBuild, role, enemyDef, { validSubstats, limit: 8 }),
    // validSubstats는 validKey로 내용이 같으면 같은 것으로 본다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deferredBuild, role, enemyDef, validKey],
  );

  const [targetText, setTargetText] = useState('');
  const [targetResult, setTargetResult] = useState<TargetSearchResult | null>(null);

  useEffect(() => {
    setTargetResult(null);
  }, [baseBuild, role, enemyDef]);

  const apply = (nextBuild: PresetBuild, label: string) => {
    if (!onApply) return;
    onApply(presetId, nextBuild, label);
    toast.show(`'${presetName}'에 "${label}"을(를) 적용했습니다.`);
  };

  const runTargetSearch = () => {
    const target = Number(targetText.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(target) || target <= 0) {
      toast.show('목표 피해 지수를 숫자로 입력하세요.', 'error');
      return;
    }
    const result = searchTargetBuild(baseBuild, role, enemyDef, Math.round(target), {
      validSubstats,
      maxSteps: 4,
    });
    setTargetResult(result);
    if (result.reached) {
      toast.show(
        result.steps.length === 0
          ? '이미 목표 피해 지수를 넘습니다.'
          : `목표에 도달했습니다. 최종 피해 지수 ${NUM(result.finalRaw)}`,
      );
    } else if (result.steps.length === 0) {
      toast.show('현재 빌드에서 더 개선할 변경을 찾지 못했습니다.', 'error');
    }
  };

  // 엔진·돌파·세트 변형 비교 상태.
  const [vEngine, setVEngine] = useState<string>(baseBuild.engineId ?? '');
  const [vRank, setVRank] = useState<number>(baseBuild.engineRank ?? 1);
  const [vMindscape, setVMindscape] = useState<number>(baseBuild.mindscape ?? 0);
  const [vPotential, setVPotential] = useState<number>(baseBuild.potential ?? 0);
  const [vCore, setVCore] = useState<number>(baseBuild.coreLevel ?? 6);
  const [vSet4, setVSet4] = useState<string>('keep');

  const resetVariant = () => {
    setVEngine(baseBuild.engineId ?? '');
    setVRank(baseBuild.engineRank ?? 1);
    setVMindscape(baseBuild.mindscape ?? 0);
    setVPotential(canPotential ? (baseBuild.potential ?? 0) : 0);
    setVCore(baseBuild.coreLevel ?? 6);
    setVSet4('keep');
  };

  useEffect(() => {
    resetVariant();
    // baseBuild가 바뀔 때만 비교용 입력을 현재 빌드에 맞춘다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseBuild]);

  useEffect(() => {
    if (!canPotential) setVPotential(0);
  }, [canPotential]);

  const variantBuild = useMemo(
    () =>
      createBuildVariant(baseBuild, {
        engineId: vEngine || null,
        engineRank: vRank,
        mindscape: vMindscape,
        coreLevel: vCore,
        potential: vPotential,
        ...(vSet4 !== 'keep' ? { set4Id: vSet4 } : {}),
      }),
    [baseBuild, vEngine, vRank, vMindscape, vCore, vPotential, vSet4],
  );
  const variantDamage = useMemo(
    () => damageForBuild(variantBuild, role, enemyDef),
    [variantBuild, role, enemyDef],
  );
  const statsA = useMemo(() => statsForBuild(baseBuild).base, [baseBuild]);
  const statsB = useMemo(() => statsForBuild(variantBuild).base, [variantBuild]);
  const variantChanged = buildSignature(variantBuild) !== buildSignature(baseBuild);
  const variantDiffPct =
    baseDamage && variantDamage && baseDamage.raw > 0
      ? ((variantDamage.raw - baseDamage.raw) / baseDamage.raw) * 100
      : 0;
  const variantLabel = useMemo(() => {
    const parts: string[] = [];
    if (vEngine !== (baseBuild.engineId ?? '')) parts.push('엔진 변경');
    if (vRank !== (baseBuild.engineRank ?? 1)) parts.push(`엔진 R${vRank}`);
    if (vMindscape !== (baseBuild.mindscape ?? 0)) parts.push(`${vMindscape}돌`);
    if (canPotential && vPotential !== (baseBuild.potential ?? 0)) parts.push(`잠재력 ${vPotential}단계`);
    if (vCore !== (baseBuild.coreLevel ?? 6)) parts.push(`핵심 패시브 ${vCore}단계`);
    if (vSet4 !== 'keep') parts.push('4세트 변경');
    return parts.join(' · ') || '비교 빌드';
  }, [baseBuild, vEngine, vRank, vMindscape, vPotential, vCore, vSet4]);

  const engineOptions = useMemo(
    () => [...ENGINE_BASE_STATS].sort((a, b) => Number(b.id) - Number(a.id)),
    [],
  );
  const engineKnown = !vEngine || engineOptions.some((engine) => engine.id === vEngine);

  const suggestionText = (suggestion: OptimizerSuggestion) =>
    `${suggestion.label} (${suggestion.detail}) · 예상 피해 ${NUM(suggestion.damageRaw)} · +${suggestion.gainPct.toFixed(2)}%`;

  return (
    <Card
      title="빌드 탐색 · 최적화"
      subtitle="디스크 주옵션·부옵션·세트·엔진·형상 시네마를 한 가지씩 바꿔 최선의 개선안과 목표 도달 경로를 찾습니다. 피해 지수는 조건부 효과를 최대 발동으로 넣은 전투 스탯 기준입니다."
    >
      <div className="stack">
        <div className="optimizer-section">
          <div className="row-between">
            <b>추천 개선안</b>
            <div className="chip-row">
              <Chip tone="ok">{role}</Chip>
              <Chip>
                {characterName} · {presetName}
              </Chip>
              <Chip>전투 스탯 기준 현재 {NUM(baseDamage?.damage ?? 0)}</Chip>
            </div>
          </div>
          <p className="field-hint" style={{ margin: 0 }}>
            현재 빌드에서 한 가지 변경만 했을 때 피해 지수가 오르는 순서입니다. 조건부 효과는 최대
            발동으로 계산합니다.
          </p>
          {computing ? (
            <p className="field-hint" style={{ margin: 0 }}>
              추천을 다시 계산하는 중...
            </p>
          ) : optimizer.suggestions.length === 0 ? (
            <p className="field-hint" style={{ margin: 0 }}>
              현재 빌드에서 더 올릴 수 있는 단일 변경을 찾지 못했습니다.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>변경</th>
                    <th className="num">예상 피해</th>
                    <th className="num">증가율</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {optimizer.suggestions.map((suggestion) => (
                    <tr key={suggestion.id}>
                      <td>
                        <b>{suggestion.label}</b>
                        <div className="field-hint" style={{ margin: 0 }}>
                          {suggestion.detail}
                        </div>
                      </td>
                      <td className="num">{NUM(suggestion.damageRaw)}</td>
                      <td className="num">+{suggestion.gainPct.toFixed(2)}%</td>
                      <td className="num">
                        {onApply ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => apply(suggestion.build, suggestion.label)}
                            title={suggestionText(suggestion)}
                          >
                            적용
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="optimizer-section">
          <b>목표 피해 지수 찾기</b>
          <p className="field-hint" style={{ margin: 0 }}>
            목표 피해 지수를 넣으면 가장 개선폭이 큰 변경을 최대 4단계까지 차례로 적용해 경로를
            찾습니다. 목표에 못 미치면 도달 가능한 최선의 빌드를 보여 줍니다.
          </p>
          <div className="optimizer-actions">
            <input
              className="input"
              style={{ flex: '1 1 170px' }}
              type="text"
              inputMode="numeric"
              value={targetText}
              onChange={(event) => setTargetText(event.target.value.replace(/[^\d]/g, ''))}
              placeholder={`목표 피해 지수 (현재 ${NUM(Math.round(baseDamage?.raw ?? 0))})`}
              aria-label="목표 피해 지수"
            />
            <Button size="sm" variant="primary" onClick={runTargetSearch} disabled={!targetText.trim()}>
              목표까지 찾기
            </Button>
          </div>
          {targetResult ? (
            <div className="stack" style={{ gap: 6 }}>
              <div className={`banner ${targetResult.reached ? 'ok' : ''}`}>
                <span aria-hidden="true">{targetResult.reached ? '✓' : '!'}</span>
                <div>
                  {targetResult.steps.length === 0 ? (
                    targetResult.reached ? (
                      <b>
                        이미 목표 피해 지수 {NUM(targetResult.targetRaw)}을 넘습니다. 현재{' '}
                        {NUM(targetResult.baseRaw)}
                      </b>
                    ) : (
                      <b>현재 빌드에서 더 개선할 변경을 찾지 못했습니다.</b>
                    )
                  ) : targetResult.reached ? (
                    <>
                      <b>
                        목표 달성: {targetResult.steps.length}단계로 {NUM(targetResult.finalRaw)}
                      </b>{' '}
                      목표 {NUM(targetResult.targetRaw)} · 현재보다{' '}
                      {gainText(
                        ((targetResult.finalRaw - targetResult.baseRaw) /
                          Math.max(1, targetResult.baseRaw)) *
                          100,
                      )}
                    </>
                  ) : (
                    <>
                      <b>
                        최대 {targetResult.maxSteps}단계까지 개선: {NUM(targetResult.finalRaw)}
                      </b>{' '}
                      목표 {NUM(targetResult.targetRaw)}까지{' '}
                      {NUM(Math.max(0, targetResult.targetRaw - targetResult.finalRaw))} 남았습니다.
                    </>
                  )}
                </div>
              </div>
              {targetResult.steps.length > 0 ? (
                <>
                  <div className="damage-steps">
                    {targetResult.steps.map((step, index) => (
                      <div className="damage-step" key={`${step.id}-${index}`}>
                        <span className="damage-step-no">{index + 1}</span>
                        <div>
                          <div className="row-between">
                            <b>{step.label}</b>
                            <span className="mono">+{step.gainPct.toFixed(2)}%</span>
                          </div>
                          <div className="field-hint">{step.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {onApply ? (
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          apply(targetResult.finalBuild, `목표 탐색 ${targetResult.steps.length}단계`)
                        }
                      >
                        최종 제안 빌드 적용
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="optimizer-section">
          <b>엔진·형상 시네마·세트 바꿔 비교</b>
          <p className="field-hint" style={{ margin: 0 }}>
            A는 현재 프리셋, B는 아래에서 바꾼 값입니다. 4세트를 고르면 현재 4세트를 이루는 디스크
            세트를 바꿔 계산합니다.
          </p>
          <div className="optimizer-controls">
            <Field label="엔진">
              <select className="select" value={vEngine} onChange={(event) => setVEngine(event.target.value)}>
                <option value="">엔진 없음</option>
                {!engineKnown ? <option value={vEngine}>{vEngine}</option> : null}
                {engineOptions.map((engine) => (
                  <option key={engine.id} value={engine.id}>
                    {engine.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="엔진 중첩">
              <select
                className="select"
                value={vRank}
                onChange={(event) => setVRank(Number(event.target.value))}
              >
                {[1, 2, 3, 4, 5].map((rank) => (
                  <option key={rank} value={rank}>
                    R{rank}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="형상 시네마">
              <select
                className="select"
                value={vMindscape}
                onChange={(event) => setVMindscape(Number(event.target.value))}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((level) => (
                  <option key={level} value={level}>
                    {mindscapeLabels[level]}
                  </option>
                ))}
              </select>
            </Field>
            {canPotential ? (
              <Field label="잠재력">
                <select
                  className="select"
                  value={vPotential}
                  onChange={(event) => setVPotential(Number(event.target.value))}
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((level) => (
                    <option key={level} value={level}>
                      {level}단계
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="핵심 패시브">
              <select
                className="select"
                value={vCore}
                onChange={(event) => setVCore(Number(event.target.value))}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((level) => (
                  <option key={level} value={level}>
                    {level}단계
                  </option>
                ))}
              </select>
            </Field>
            <Field label="4세트">
              <select className="select" value={vSet4} onChange={(event) => setVSet4(event.target.value)}>
                <option value="keep">유지</option>
                {DISC_SET_EFFECTS.map((set) => (
                  <option key={set.id} value={set.id}>
                    {set.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="optimizer-actions">
            <Button size="sm" variant="ghost" onClick={resetVariant} disabled={!variantChanged}>
              원래 빌드로 되돌리기
            </Button>
            {onApply ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => apply(variantBuild, variantLabel)}
                disabled={!variantChanged || !variantDamage}
              >
                이 설정을 프리셋에 적용
              </Button>
            ) : null}
          </div>
          {baseDamage && variantDamage ? (
            <>
              <div className="team-damage-grid">
                <div className="hint-box">
                  <span className="small muted">A 현재 빌드</span>
                  <br />
                  <b>{NUM(baseDamage.damage)}</b>
                </div>
                <div className="hint-box">
                  <span className="small muted">B 바꾼 빌드</span>
                  <br />
                  <b>{NUM(variantDamage.damage)}</b>
                </div>
                <div className="hint-box">
                  <span className="small muted">차이</span>
                  <br />
                  <Chip tone={variantChanged && variantDiffPct > 0 ? 'ok' : undefined}>
                    {variantChanged ? gainText(variantDiffPct) : '0.00%'}
                  </Chip>
                </div>
              </div>
              <details className="calc-advanced">
                <summary>
                  <span>스탯 차이 보기</span>
                  <small>
                    A {NUM(baseDamage.damage)} → B {NUM(variantDamage.damage)}
                  </small>
                </summary>
                <div className="stack">
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>전투 스탯</th>
                          <th className="num">A</th>
                          <th className="num">B</th>
                          <th className="num">차이</th>
                        </tr>
                      </thead>
                      <tbody>
                        {STAT_ROWS.map((row) => {
                          const a = statsA[row.key] ?? 0;
                          const b = statsB[row.key] ?? 0;
                          const diff = b - a;
                          return (
                            <tr key={row.key}>
                              <td>{row.label}</td>
                              <td className="num">
                                {NUM(a, row.digits)}
                                {row.suffix}
                              </td>
                              <td className="num">
                                {NUM(b, row.digits)}
                                {row.suffix}
                              </td>
                              <td className="num">
                                {diff > 0 ? '+' : ''}
                                {NUM(diff, row.digits)}
                                {row.suffix}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </details>
            </>
          ) : (
            <div className="warn-box">
              <b>이 역할은 피해 지수를 계산할 수 없습니다.</b>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
