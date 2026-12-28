// 프리셋 6칸 채우기 창 — 이잘키 추천 4세트+2세트 조합을 고르면
// 보유한 마이 디스크로 최적의 6칸을 찾는다.
// 딜러는 계산 허용 시간·후보 축소·실제 피해 공식 기반 최적 탐색(diskSearch)을 쓰고,
// 지원·격파·방어는 기존 이잘키 스펙 맞춤 탐색(fillOptimizer)을 그대로 쓴다.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Chip, EmptyState, Modal } from './ui';
import { characterById, statsForBuild, type MyDisk } from '../lib/account';
import { findSetEffect, normalizeDisk } from '../lib/build';
import { ASSAULT_DEFENSES } from '../lib/data/assaultBosses';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { mainStatLabel, substatLabel } from '../lib/defs';
import { diskSignature, isDealerRole } from '../lib/diskCompare';
import {
  chooseDiskSearchGroupPlan,
  chooseDiskSearchPlan,
  prepareDiskSearch,
  prepareDiskSearchGroup,
  runDiskSearch,
  runDiskSearchGroup,
  MAX_TIME_LIMIT_MS,
  MIN_TIME_LIMIT_MS,
  PER_COMBO_MS,
  type DiskSearchGroupPlan,
  type DiskSearchOutcome,
  type DiskSearchPlan,
  type DiskSearchResult,
} from '../lib/diskSearch';
import {
  buildFillCombos,
  searchBestFill,
  type FillCombo,
  type FillSearchResult,
} from '../lib/fillOptimizer';
import {
  GUIDE_SNAPSHOT_DATE,
  formatGuideValue,
  getGuideCatalog,
  isGuideRefreshDue,
  refreshGuideCatalog,
  type GuideCatalog,
} from '../lib/guideCatalog';
import type { DiskState, PresetBuild } from '../lib/types';

const TIME_PRESETS = [
  { sec: 30, label: '30초' },
  { sec: 60, label: '1분' },
  { sec: 180, label: '3분' },
  { sec: 300, label: '5분' },
];

const SET_NAME_BY_ID = new Map(DISC_SET_EFFECTS.map((s) => [s.id, s.name]));

function formatDiskDetail(disk: DiskState | null | undefined): string {
  if (!disk) return '세트 없음';
  const setName = SET_NAME_BY_ID.get(disk.setId ?? '') ?? '세트 없음';
  const main = mainStatLabel(disk.mainStat);
  const subs = (disk.substats ?? [])
    .filter((s: { id: string; rolls: number }) => s && s.id)
    .map((s: { id: string; rolls: number }) => `${substatLabel(s.id as never)} ${s.rolls}`)
    .join(' · ');
  return `${setName} · +${disk.level ?? 15} · ${main}${subs ? ` · ${subs}` : ''}`;
}

function sourceText(catalog: GuideCatalog): string {
  const when = catalog.updatedAt ? new Date(catalog.updatedAt).toLocaleDateString('ko-KR') : '';
  if (catalog.source === 'online') return `온라인에서 받은 최신 추천 정보 · ${when} 기준`;
  if (catalog.source === 'cache') return `저장된 추천 정보 · ${when} 기준`;
  return `앱에 내장된 추천 정보 · ${GUIDE_SNAPSHOT_DATE} 기준`;
}

function formatDuration(ms: number): string {
  if (ms === Number.POSITIVE_INFINITY) return '제한 없음';
  if (!Number.isFinite(ms) || ms <= 0) return '0초';
  if (ms < 1000) return `${Math.max(0.1, ms / 1000).toFixed(1)}초`;
  if (ms < 60_000) {
    const sec = ms / 1000;
    return `${sec >= 10 ? Math.round(sec) : sec.toFixed(1)}초`;
  }
  const totalSec = Math.round(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return sec > 0 ? `${min}분 ${sec}초` : `${min}분`;
}

function subsText(pick: MyDisk): string {
  if (pick.substats.length === 0) return '부옵션 없음';
  return pick.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}회`).join(' · ');
}

function setNameOf(pick: MyDisk): string {
  return SET_NAME_BY_ID.get(pick.setId ?? '') ?? '세트 없음';
}

/** 귀여운 디스크 로고 캐릭터. 계산 중에는 3D처럼 까딱이며 둥실둥실 움직인다. */
function FillRunner({ small }: { small?: boolean }) {
  return (
    <div className={`fill-runner ${small ? 'fill-runner-sm' : ''}`} aria-hidden="true">
      <span className="fill-runner-star fill-runner-star-a">✦</span>
      <span className="fill-runner-star fill-runner-star-b">✦</span>
      <span className="fill-runner-star fill-runner-star-c">✧</span>
      <div className="fill-runner-stage">
        <img src="/logo.png" alt="" className="fill-runner-logo" draggable={false} />
      </div>
      <div className="fill-runner-shadow" />
      <div className="fill-runner-dots">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function DealerResult({ title, result, originalDisks, preferDamage }: { title: string; result: DiskSearchResult; originalDisks?: PresetBuild['disks'] | null; preferDamage?: boolean }) {
  const best = result.top[0];
  const bestPicks = best?.picks ?? result.picks;
  const keptCurrent = result.strategy === 'keep-current';
  // 실제로 바뀐 디스크만 보여 준다. 바뀐 디스크가 없으면 제목도 숨긴다.
  const changedDiskRows =
    !keptCurrent && originalDisks && result.disks && result.disks.length > 0
      ? result.disks.flatMap((disk, idx) => {
          const oldDisk = originalDisks[idx];
          const slot = disk.slot ?? idx + 1;
          if (
            oldDisk &&
            diskSignature(normalizeDisk(oldDisk, slot)) === diskSignature(normalizeDisk(disk, slot))
          ) {
            return [];
          }
          return [{ key: disk.slot ?? idx, slot, oldDisk, disk }];
        })
      : [];
  // 피해 지수에 넣은 6개 디스크의 마을 스펙을 그대로 보여 준다.
  const base = result.stats.townBase;
  const townOffense = result.stats.townOffense;
  const statCells: [string, string][] = [
    ['공격력', base.atk.toLocaleString('ko-KR')],
    ['HP', base.hp.toLocaleString('ko-KR')],
    ['방어력', base.def.toLocaleString('ko-KR')],
    ['치명타 확률', `${base.critRate}%`],
    ['치명타 피해', `${base.critDmg}%`],
    ['관통률', `${base.penRate}%`],
    ['관통 수치', base.penFlat.toLocaleString('ko-KR')],
    ['이상 마스터리', base.anomalyProficiency.toLocaleString('ko-KR')],
    ['속성 피해 보너스', `${townOffense.elementDmg}%`],
    ['피해 증가', `${townOffense.dmgPct}%`],
  ];
  const optimalityChip =
    result.optimality === 'absolute' ? (
      <Chip tone="ok">전체 후보 탐색 완료</Chip>
    ) : result.optimality === 'pruned' ? (
      <Chip tone="warn">일부 디스크를 제외하고 계산했기 때문에 최적이 아닐 수 있습니다</Chip>
    ) : (
      <Chip tone="bad">허용 시간 안에 다 계산하지 못해 최적을 보장할 수 없습니다</Chip>
    );
  const noteTone = keptCurrent
    ? result.completed
      ? 'ok'
      : 'warn'
    : result.optimality === 'absolute'
      ? 'ok'
      : result.optimality === 'pruned'
        ? 'warn'
        : 'bad';
  const noteText = keptCurrent
    ? result.completed
      ? '계산한 모든 조합의 피해 지수가 현재 세팅보다 낮아, 조합을 추천하지 않고 현재 세팅을 유지합니다.'
      : `허용 시간(${formatDuration(result.timeLimitMs)}) 안에 ${result.evaluated.toLocaleString('ko-KR')} / ${result.total.toLocaleString('ko-KR')}조합을 계산했습니다. 계산한 조합 중 현재 세팅보다 피해 지수가 높은 조합이 없어 현재 세팅을 유지합니다.`
    : result.optimality === 'absolute'
      ? result.exactRemoved > 0
        ? `중복·열등 디스크 ${result.exactRemoved}개만 정확하게 정리했고, 점수로 제외한 디스크는 없습니다. 원본 후보 전체에서 최적 조합을 찾았습니다.`
        : '원본 후보 전체를 탐색해 최적 조합을 찾았습니다.'
      : result.optimality === 'pruned'
        ? `계산 시간에 맞추려고 디스크 ${result.excludedCount.toLocaleString('ko-KR')}개를 제외하고 탐색했습니다. 남은 디스크 안에서는 최선이지만, 전체 디스크 기준 최적은 아닐 수 있습니다.`
        : `허용 시간(${formatDuration(result.timeLimitMs)}) 안에 ${result.evaluated.toLocaleString('ko-KR')} / ${result.total.toLocaleString('ko-KR')}조합만 계산했습니다. 지금 결과는 계산한 조합 중 가장 좋은 것이며, 최적이라고 보장할 수 없습니다.`;

  const runnerUps = result.top.slice(1);
  const infoRows: [string, string][] = [
    ['전체 원본 후보', `${result.originalCount.toLocaleString('ko-KR')}개`],
    ['후보 축소 후', `${result.keptCount.toLocaleString('ko-KR')}개`],
    ['제외된 디스크', `${result.excludedCount.toLocaleString('ko-KR')}개 · ${result.excludedPct.toFixed(1)}%`],
    ['적용 제외 규칙', `하위 ${result.appliedPct}%`],
    ...(result.comparedCombos && result.comparedCombos.length > 0
      ? ([
          [
            '비교한 추천 조합',
            result.comparedCombos
              .map((c) => `${c.fourName} 4 + ${c.sameSet ? '같은 세트 2' : `${c.twoName} 2`}`)
              .join(' / '),
          ],
        ] as [string, string][])
      : []),
    ['중복·열등 정리', `${result.exactRemoved.toLocaleString('ko-KR')}개`],
    ['실제 탐색 조합', `${result.evaluated.toLocaleString('ko-KR')} / ${result.total.toLocaleString('ko-KR')}`],
    ['목표 충족 조합', `${result.metCount.toLocaleString('ko-KR')}개`],
    [
      '추천 기준',
      keptCurrent
        ? '현재 세팅보다 높은 조합 없음 · 현재 세팅 유지'
        : preferDamage
          ? result.met
            ? '피해 지수 최고 우선 · 목표 충족'
            : '피해 지수 최고 우선 · 목표 미달'
          : result.strategy === 'damage-first'
            ? '목표 미달 · 피해 지수 최고 우선'
            : result.met
              ? '목표 충족 조합 중 피해 지수 최고'
              : '목표와 가장 가까운 조합',
    ],
    ['계산 소요 시간', formatDuration(result.elapsedMs)],
    ['예상 시간 / 허용 시간', `${formatDuration(result.estimatedMs)} / ${formatDuration(result.timeLimitMs)}`],
    ['피해 지수 입력', '6개 디스크의 마을 스펙 → 강습전 계산식 (조건부 효과·파티 버프 제외)'],
    ['적 방어력', String(result.enemyDef)],
  ];

  return (
    <div className="fill-result opt-result">
      <div className="fill-result-head">
        <FillRunner small />
        <div>
          <b>{title}</b>
          <div className="small muted">
            {result.evaluated.toLocaleString('ko-KR')}
            {result.completed ? ' / ' : ' · 전체 '}
            {result.total.toLocaleString('ko-KR')}가지 조합 계산 · {formatDuration(result.elapsedMs)}
          </div>
        </div>
      </div>

      <div className="fill-result-combo">
        <b>
          {result.fourName} 4<span className="fill-combo-plus"> + </span>
          {result.sameSet ? '2 (같은 세트)' : `${result.twoName} 2`}
        </b>
        <div className="chip-row">
          {result.damage ? (
            <Chip tone="ok">
              {result.damage.label} {result.damage.damage.toLocaleString('ko-KR')}
            </Chip>
          ) : null}
          {!keptCurrent && result.damageDeltaPct != null ? (
            <Chip tone={result.damageDeltaPct >= 0 ? 'ok' : 'bad'}>
              기존 세팅 대비 {result.damageDeltaPct >= 0 ? '+' : ''}
              {result.damageDeltaPct.toFixed(2)}%
            </Chip>
          ) : null}
          {result.comparedCombos && result.comparedCombos.length > 1 ? (
            <Chip tone="ok">추천 조합 {result.comparedCombos.length}개 모두 비교</Chip>
          ) : null}
          {keptCurrent ? (
            <Chip tone="ok">현재 세팅보다 높은 조합이 없어 현재 세팅을 유지합니다</Chip>
          ) : result.met ? (
            <Chip tone="ok">목표 충족</Chip>
          ) : result.strategy === 'damage-first' ? (
            <Chip tone="warn">목표 미달 · 피해 지수 최고 우선</Chip>
          ) : (
            <Chip tone="bad">목표에 못 미쳐 가장 가까운 세팅을 찾았습니다</Chip>
          )}
          {!keptCurrent ? (
            <Chip tone={result.setOk ? 'ok' : 'bad'}>
              {result.sameSet ? '같은 세트 6개 충족' : '4세트 + 2세트 충족'}
            </Chip>
          ) : null}
          {optimalityChip}
          <Chip>마을 스펙 목표 기준</Chip>
          {result.usedFallbackMains ? <Chip tone="warn">추천 주옵션 디스크가 부족해서 다른 주옵션 디스크도 사용했습니다</Chip> : null}
        </div>
      </div>

      <div className={`opt-note ${noteTone}`} role="status">
        {noteText}
      </div>

      {result.damage ? (
        <div className="opt-damage">
          <div>
            <div className="small muted">{keptCurrent ? '현재 세팅 피해' : '최종 예상 피해'}</div>
            <b>{result.damage.damage.toLocaleString('ko-KR')}</b>
          </div>
          <div className="opt-damage-side small muted">
            {result.baseline.damage ? (
              <div>기존 세팅 {result.baseline.damage.damage.toLocaleString('ko-KR')}</div>
            ) : null}
            <div>
              {result.damage.label}
              {result.damageDeltaPct != null
                ? ` · ${result.damageDeltaPct >= 0 ? '+' : ''}${result.damageDeltaPct.toFixed(2)}%`
                : ''}
            </div>
          </div>
        </div>
      ) : null}

      {!keptCurrent && originalDisks && result.disks && result.disks.length > 0 ? (
        <div className="opt-changed">
          {changedDiskRows.length > 0 ? (
            <>
              <div className="small" style={{ fontWeight: 700, margin: '4px 0' }}>바뀐 디스크</div>
              {changedDiskRows.map((row) => (
                <div key={row.key} className="small muted" style={{ lineHeight: 1.5 }}>
                  <div>
                    <b>{row.slot}번</b>: {formatDiskDetail(row.oldDisk)} → {formatDiskDetail(row.disk)}
                  </div>
                </div>
              ))}
            </>
          ) : null}
          {result.damage && result.baseline.raw != null ? (
            <div className="small" style={{ marginTop: 4 }}>
              {result.damage.label}: {result.baseline.raw.toLocaleString('ko-KR')} →{' '}
              {result.damage.raw.toLocaleString('ko-KR')}
              {result.damageDeltaPct != null
                ? ` (${result.damageDeltaPct >= 0 ? '+' : ''}${result.damageDeltaPct.toFixed(2)}%)`
                : ''}
            </div>
          ) : null}
        </div>
      ) : null}

      {result.targetRows.length > 0 ? (
        <div className="fill-targets">
          {result.targetRows.map((row) => (
            <div key={row.stat} className={`fill-target ${row.ok ? 'ok' : 'miss'}`}>
              <span>{row.label}</span>
              <b>
                {formatGuideValue(row.actual, row.unit)}
                <span className="fill-target-sep"> / 목표 </span>
                {formatGuideValue(row.target, row.unit)}
              </b>
              <span>{row.ok ? '✓' : '부족'}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div>
        <div className="opt-section-title">
          {keptCurrent
            ? '주요 능력치(마을 스펙) · 현재 세팅 디스크 6개'
            : '주요 능력치(마을 스펙) · 최종 추천 디스크 6개'}
        </div>
        <div className="opt-stats">
          {statCells.map(([label, value]) => (
            <div key={label} className="opt-stat">
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="opt-picks">
        {result.picks.map((pick) => (
          <div className="opt-pick" key={`${pick.id}-${pick.slot}`}>
            <span className="opt-pick-slot" aria-label={`${pick.slot}번 디스크`}>
              {pick.slot}
            </span>
            <div>
              <b>
                {setNameOf(pick)} · {mainStatLabel(pick.mainStat)}
              </b>
              <div className="small muted">{subsText(pick)}</div>
            </div>
          </div>
        ))}
      </div>


      {runnerUps.length > 0 ? (
        <div>
          <div className="opt-section-title">차순위 조합</div>
          <div className="opt-runners">
            {runnerUps.map((cand, index) => {
              const rank = index + 2;
              const diffPct =
                cand.rawDamage > 0 && (best?.rawDamage ?? 0) > 0
                  ? ((cand.rawDamage - best.rawDamage) / best.rawDamage) * 100
                  : null;
              return (
                <div className="opt-runner" key={cand.picks.map((p) => `${p.slot}:${p.id}`).join('|')}>
                  <div className="opt-runner-head">
                    <b>{rank}위</b>
                    {cand.damage ? <Chip>{cand.damage.damage.toLocaleString('ko-KR')}</Chip> : null}
                    {diffPct != null ? (
                      <span className="small muted">
                        최고 대비 {diffPct >= 0 ? '+' : ''}
                        {diffPct.toFixed(2)}%
                      </span>
                    ) : null}
                    {cand.met ? <Chip tone="ok">목표 충족</Chip> : <Chip tone="bad">목표 부족</Chip>}
                  </div>
                  <div className="small muted opt-runner-diff">
                    {cand.picks.map((pick, slotIndex) =>
                      pick.id !== bestPicks[slotIndex]?.id ? (
                        <div key={slotIndex}>
                          {slotIndex + 1}번: {setNameOf(pick)} · {mainStatLabel(pick.mainStat)} · {subsText(pick)}
                        </div>
                      ) : null,
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 600, padding: '4px 0' }}>탐색 정보 (자세히)</summary>
        <div className="opt-info" style={{ marginTop: 8 }}>
          {infoRows.map(([label, value]) => (
            <div key={label} className="opt-info-row">
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>
      </details>


    </div>
  );
}

export default function FillDraftModal({
  open,
  onClose,
  build,
  myDisks,
  onApply,
  onViewPreset,
  onFallbackRecent,
  backgroundMode = false,
  onStatusChange,
}: {
  open: boolean;
  onClose: () => void;
  build: PresetBuild;
  myDisks: MyDisk[];
  onApply: (next: PresetBuild) => void;
  onViewPreset: () => void;
  onFallbackRecent?: () => void;
  /** true면 창을 닫아도 계산을 계속한다. */
  backgroundMode?: boolean;
  onStatusChange?: (status: 'idle' | 'running' | 'done' | 'error') => void;
}) {
  const [catalog, setCatalog] = useState<GuideCatalog>(() => getGuideCatalog());
  const [refresh, setRefresh] = useState<'idle' | 'loading' | 'ok' | 'fail'>('idle');
  const [phase, setPhase] = useState<'select' | 'searching' | 'result' | 'error'>('select');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const [active, setActive] = useState<FillCombo | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [legacyResult, setLegacyResult] = useState<FillSearchResult | null>(null);
  const [optResult, setOptResult] = useState<DiskSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** 사용자가 고른 4세트+2세트. null이면 첫 번째 가능한 추천 조합을 쓴다. */
  const [selection, setSelection] = useState<{ fourName: string; twoName: string } | null>(null);
  const [timeLimitSec, setTimeLimitSec] = useState(180);
  const [enemyDef, setEnemyDef] = useState(952.8);
  const [preferDamage, setPreferDamage] = useState(true);
  const [forbidLowerDamage, setForbidLowerDamage] = useState(true);
  const [includeAllCombos, setIncludeAllCombos] = useState(true);
  const [calcAll, setCalcAll] = useState(true);
  const [originalDisks, setOriginalDisks] = useState<PresetBuild['disks'] | null>(null);
  const [activePlan, setActivePlan] = useState<DiskSearchPlan | null>(null);
  const [activeGroupPlan, setActiveGroupPlan] = useState<DiskSearchGroupPlan | null>(null);
  const cancelRef = useRef(false);
  const runIdRef = useRef(0);

  // 계산 상태를 부모(버튼 표시용)에 알린다.
  useEffect(() => {
    if (phase === 'searching') onStatusChange?.('running');
    else if (phase === 'result') onStatusChange?.('done');
    else if (phase === 'error') onStatusChange?.('error');
  }, [phase, onStatusChange]);

  const character = build.characterId ? characterById(build.characterId) : null;
  const guide = character ? catalog.guides[character.id] : undefined;
  const role = character?.role ?? '';
  const isSupport = role === '지원';
  const dealer = isDealerRole(role);
  const combos = useMemo(() => (guide ? buildFillCombos(myDisks, guide) : []), [guide, myDisks]);

  const fourOptions = useMemo(() => {
    const out: string[] = [];
    for (const combo of combos) if (!out.includes(combo.fourName)) out.push(combo.fourName);
    return out;
  }, [combos]);
  const twoOptions = useMemo(() => {
    const out: string[] = [];
    for (const combo of combos) if (!out.includes(combo.twoName)) out.push(combo.twoName);
    return out;
  }, [combos]);

  const selected = useMemo(() => {
    if (combos.length === 0) return null;
    if (selection) {
      const found = combos.find((c) => c.fourName === selection.fourName && c.twoName === selection.twoName);
      if (found) return found;
    }
    return [...combos].sort((a, b) => Number(b.available) - Number(a.available))[0] ?? null;
  }, [combos, selection]);

  const timeLimitMs = useMemo(() => {
    const sec = Number.isFinite(timeLimitSec) ? timeLimitSec : 180;
    return Math.max(MIN_TIME_LIMIT_MS, Math.min(MAX_TIME_LIMIT_MS, Math.round(sec * 1000)));
  }, [timeLimitSec]);

  /** 디스크 제외 기준 능력치: 캐릭터 기본 + 엔진 + 항상 적용 효과. */
  const baseStats = useMemo(() => {
    if (!dealer) return null;
    return statsForBuild({ ...build, disks: [], set4Id: null, set2Id: null, set2Ids: [] }).base;
  }, [dealer, build]);

  // 탐색 설정(세트·빌드·적 방어력)이 바뀔 때만 점수·조합 수·예상 시간을 다시 계산한다.
  const prepResult = useMemo(() => {
    if (phase !== 'select' || !open || !guide || !character || !dealer || !selected) return null;
    return prepareDiskSearch({
      baseBuild: build,
      myDisks,
      guide,
      fourName: selected.fourName,
      twoName: selected.twoName,
      characterRole: role,
      enemyDef,
      startExcludePct: calcAll ? 0 : undefined,
    });
    // selected 객체는 combos/selection에서 나오며, 아래 값이 바뀔 때만 다시 계산하면 된다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, open, guide, character, dealer, selected?.fourName, selected?.twoName, build, myDisks, role, enemyDef, calcAll]);

  // '추천된 디스크 종류 모두 포함': 낄 수 있는 추천 4세트+2세트 조합을 모두 준비한다.
  const groupPrepResult = useMemo(() => {
    if (phase !== 'select' || !open || !guide || !character || !dealer || !includeAllCombos) return null;
    const targets = combos.filter((c) => c.available);
    if (targets.length === 0) return null;
    return prepareDiskSearchGroup({
      baseBuild: build,
      myDisks,
      guide,
      characterRole: role,
      enemyDef,
      startExcludePct: calcAll ? 0 : undefined,
      combos: targets.map((c) => ({ fourName: c.fourName, twoName: c.twoName })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, open, guide, character, dealer, includeAllCombos, combos, build, myDisks, role, enemyDef, calcAll]);

  // 제외하는 디스크 없이 계산할 때는 시간 제한 없이 모든 조합을 끝까지 계산한다.
  const effectiveTimeLimitMs = calcAll ? Number.POSITIVE_INFINITY : timeLimitMs;
  const plan = useMemo(() => {
    if (!dealer || !prepResult || !prepResult.ok) return null;
    return chooseDiskSearchPlan(prepResult.prepared, effectiveTimeLimitMs, undefined, !calcAll);
  }, [dealer, prepResult, effectiveTimeLimitMs, calcAll]);
  const groupPlan = useMemo(() => {
    if (!dealer || !groupPrepResult || !groupPrepResult.ok) return null;
    return chooseDiskSearchGroupPlan(groupPrepResult.prepared.parts, effectiveTimeLimitMs, undefined, !calcAll);
  }, [dealer, groupPrepResult, effectiveTimeLimitMs, calcAll]);

  const runRefresh = () => {
    setRefresh('loading');
    void refreshGuideCatalog().then((r) => {
      if (r.ok && r.catalog) {
        setCatalog(r.catalog);
        setRefresh('ok');
      } else {
        setRefresh('fail');
      }
    });
  };

  useEffect(() => {
    if (!open) {
      // 창을 닫아도 계산은 계속한다. 취소는 '그만 찾기' 버튼으로만 한다.
      return;
    }
    // 이미 계산 중이거나 결과가 있으면 상태를 유지한다.
    if (phaseRef.current === 'searching' || phaseRef.current === 'result') {
      return;
    }
    cancelRef.current = false;
    runIdRef.current += 1;
    setPhase('select');
    setActive(null);
    setLegacyResult(null);
    setOptResult(null);
    setActivePlan(null);
    setActiveGroupPlan(null);
    setError(null);
    setProgress({ done: 0, total: 0 });
    setCatalog(getGuideCatalog());
    setRefresh('idle');
    setSelection(null);
    setTimeLimitSec(180);
    setEnemyDef(952.8);
    setPreferDamage(true);
    setForbidLowerDamage(true);
    setIncludeAllCombos(true);
    setCalcAll(true);
    setOriginalDisks(null);
    if (isGuideRefreshDue()) {
      setRefresh('loading');
      void refreshGuideCatalog().then((r) => {
        if (r.ok && r.catalog) {
          setCatalog(r.catalog);
          setRefresh('ok');
        } else {
          setRefresh('fail');
        }
      });
    }
  }, [open]);

  const handleClose = () => {
    // 창을 닫아도 계산은 계속한다. 취소는 '그만 찾기'로만 한다.
    onClose();
  };

  const stopSearch = () => {
    cancelRef.current = true;
    runIdRef.current += 1;
    setPhase('select');
    setActive(null);
    setActivePlan(null);
    setActiveGroupPlan(null);
    setProgress({ done: 0, total: 0 });
  };

  const resetToSelect = () => {
    setOptResult(null);
    setLegacyResult(null);
    setActive(null);
    setActivePlan(null);
    setActiveGroupPlan(null);
    setError(null);
    setProgress({ done: 0, total: 0 });
    setPhase('select');
  };

  const startSearch = async () => {
    if (!guide || !character) return;
    // '추천된 디스크 종류 모두 포함'이면 조합 선택과 관계없이 낄 수 있는 추천 조합을 모두 계산한다.
    if (!(dealer && includeAllCombos) && (!selected || !selected.available)) return;
    const combo = selected;
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    cancelRef.current = false;
    setActive(combo);
    setLegacyResult(null);
    setOptResult(null);
    setOriginalDisks((build.disks ?? []).map((d) => ({ ...d })) as PresetBuild['disks']);
    setError(null);
    setProgress({ done: 0, total: 0 });

    if (dealer) {
      const onProgress = (done: number, total: number) => {
        if (runIdRef.current === runId) setProgress({ done, total });
      };
      const shouldCancel = () => cancelRef.current || runIdRef.current !== runId;
      let outcome: DiskSearchOutcome;
      if (includeAllCombos) {
        const groupPrepared = groupPrepResult && groupPrepResult.ok ? groupPrepResult.prepared : null;
        if (!groupPrepared) {
          setError(groupPrepResult && !groupPrepResult.ok ? groupPrepResult.reason : '탐색 준비에 실패했습니다.');
          setPhase('error');
          return;
        }
        if (!groupPlan || groupPlan.totalCombos <= 0) {
          setError('조건에 맞는 디스크 조합을 찾지 못했습니다.');
          setPhase('error');
          return;
        }
        setActivePlan(null);
        setActiveGroupPlan(groupPlan);
        setPhase('searching');
        outcome = await runDiskSearchGroup({
          prepared: groupPrepared,
          timeLimitMs: effectiveTimeLimitMs,
          allowExclusion: !calcAll,
          preferDamage,
          forbidLowerDamage,
          sliceMs: 16,
          shouldCancel,
          onProgress,
        });
      } else {
        if (!combo) return;
        const prepared = prepResult && prepResult.ok ? prepResult.prepared : null;
        if (!prepared) {
          setError(prepResult && !prepResult.ok ? prepResult.reason : '탐색 준비에 실패했습니다.');
          setPhase('error');
          return;
        }
        const chosenPlan = chooseDiskSearchPlan(prepared, effectiveTimeLimitMs, undefined, !calcAll);
        if (chosenPlan.totalCombos <= 0) {
          setError('조건에 맞는 디스크 조합을 찾지 못했습니다.');
          setPhase('error');
          return;
        }
        setActiveGroupPlan(null);
        setActivePlan(chosenPlan);
        setPhase('searching');
        outcome = await runDiskSearch({
          baseBuild: build,
          myDisks,
          guide,
          fourName: combo.fourName,
          twoName: combo.twoName,
          characterRole: role,
          enemyDef,
          timeLimitMs: effectiveTimeLimitMs,
          prepared,
          allowExclusion: !calcAll,
          preferDamage,
          forbidLowerDamage,
          sliceMs: 16,
          shouldCancel,
          onProgress,
        });
      }
      if (runIdRef.current !== runId) return;
      if (!outcome.ok) {
        if (outcome.cancelled) {
          setPhase('select');
          setActive(null);
          setActivePlan(null);
          setActiveGroupPlan(null);
          return;
        }
        setError(outcome.reason ?? '세팅을 찾지 못했습니다.');
        setPhase('error');
        return;
      }
      // 현재 세팅을 유지하기로 한 결과면 프리셋 빌드를 바꾸지 않는다.
      if (outcome.strategy !== 'keep-current') onApply(outcome.build);
      setOptResult(outcome);
      setPhase('result');
      return;
    }

    // 지원·격파·방어: 이잘키 스펙 맞춤(또는 가장 가까운) 세팅을 기존 방식으로 찾는다.
    if (!combo) return;
    setActivePlan(null);
    setPhase('searching');
    const outcome = await searchBestFill({
      baseBuild: build,
      myDisks,
      guide,
      fourName: combo.fourName,
      twoName: combo.twoName,
      characterRole: role,
      shouldCancel: () => cancelRef.current || runIdRef.current !== runId,
      onProgress: (done, total) => {
        if (runIdRef.current === runId) setProgress({ done, total });
      },
    });
    if (runIdRef.current !== runId) return;
    if (!outcome.ok) {
      if (outcome.cancelled) {
        setPhase('select');
        setActive(null);
        return;
      }
      setError(outcome.reason ?? '세팅을 찾지 못했습니다.');
      setPhase('error');
      return;
    }
    onApply(outcome.build);
    setLegacyResult(outcome);
    setPhase('result');
  };

  const percent = progress.total > 0 ? Math.min(100, Math.floor((progress.done / progress.total) * 100)) : 0;
  const availableCombos = combos.filter((c) => c.available);
  const dealerReady = includeAllCombos
    ? Boolean(groupPlan && groupPlan.totalCombos > 0 && groupPrepResult?.ok && availableCombos.length > 0)
    : Boolean(plan && plan.totalCombos > 0 && prepResult?.ok);
  const canStart = Boolean(
    open &&
      guide &&
      (dealer && includeAllCombos
        ? dealerReady
        : selected && selected.available && (dealer ? dealerReady : true)),
  );

  const ownedCount = (name: string): number => {
    const set = findSetEffect(name);
    return set ? myDisks.filter((d) => d.setId === set.id).length : 0;
  };

  const legacyTitle = legacyResult
    ? legacyResult.strategy === 'closest'
      ? '목표에 가장 가까운 세팅을 찾았습니다'
      : legacyResult.strategy === 'damage'
        ? '최적의 세팅을 찾았습니다'
        : isSupport
          ? '조건에 맞는 세팅을 찾았습니다'
          : '목표를 맞춘 세팅을 찾았습니다'
    : '';
  const dealerTitle = optResult
    ? optResult.strategy === 'keep-current'
      ? '현재 세팅을 유지합니다'
      : preferDamage
        ? optResult.met
          ? '전체 조합 중 피해 지수가 가장 높은 세팅을 찾았습니다'
          : '목표는 못 맞췄지만 피해 지수가 가장 높은 세팅을 찾았습니다'
      : optResult.strategy === 'damage-first'
        ? '목표는 못 맞췄지만 피해 지수가 가장 높은 세팅을 찾았습니다'
        : !optResult.met
        ? '목표에 가장 가까운 세팅을 찾았습니다'
        : !optResult.completed
        ? '시간 제한 안에서 찾은 세팅입니다'
        : optResult.optimality === 'pruned'
          ? '일부 디스크 제외 후 최적의 세팅을 찾았습니다'
          : '최적의 세팅을 찾았습니다'
    : '';

  let planStatus: React.ReactNode = null;
  if (dealer && includeAllCombos) {
    if (availableCombos.length === 0) {
      planStatus = (
        <div className="opt-plan bad" role="status">
          낄 수 있는 추천 조합이 없습니다. 보유 디스크를 확인해 주세요.
        </div>
      );
    } else if (!groupPrepResult || !groupPrepResult.ok) {
      planStatus = (
        <div className="opt-plan bad" role="status">
          {groupPrepResult && !groupPrepResult.ok ? groupPrepResult.reason : '탐색을 준비하지 못했습니다.'}
        </div>
      );
    } else if (groupPlan) {
      const skipped = groupPrepResult.prepared.skipped;
      planStatus = (
        <div className="opt-plan" role="status">
          <div className="opt-plan-grid">
            <div>
              <span>원본 후보</span>
              <b>{groupPlan.originalCount.toLocaleString('ko-KR')}개</b>
            </div>
            <div>
              <span>탐색 후보</span>
              <b>{groupPlan.keptCount.toLocaleString('ko-KR')}개</b>
            </div>
            <div>
              <span>제외</span>
              <b>
                {groupPlan.excludedCount.toLocaleString('ko-KR')}개 · {groupPlan.excludedPct.toFixed(1)}%
              </b>
            </div>
            <div>
              <span>제외 규칙</span>
              <b>하위 {groupPlan.appliedPct}%</b>
            </div>
            <div>
              <span>탐색 조합</span>
              <b>{groupPlan.totalCombos.toLocaleString('ko-KR')}가지</b>
            </div>
            <div>
              <span>예상 시간</span>
              <b>
                {formatDuration(groupPlan.estimatedMs)} / 허용 {formatDuration(groupPlan.timeLimitMs)}
              </b>
            </div>
          </div>
          <p className="field-hint" style={{ margin: 0 }}>
            추천 조합 {groupPlan.parts.length}개의 경우의 수를 모두 더해 계산합니다:{' '}
            {groupPlan.combos
              .map((c) => `${c.fourName} 4 + ${c.sameSet ? '같은 세트 2' : `${c.twoName} 2`}`)
              .join(' / ')}
          </p>
          {skipped.length > 0 ? (
            <div className="chip-row">
              {skipped.map((s) => (
                <Chip key={`${s.fourName}|${s.twoName}`} tone="warn">
                  {s.fourName} 4 + {s.twoName} 2 제외: {s.reason}
                </Chip>
              ))}
            </div>
          ) : null}
          {groupPlan.usedFallbackMains ||
          groupPlan.raisedExclusion ||
          !groupPlan.fits ||
          groupPlan.scoreExcludedCount > 0 ||
          groupPlan.exactRemoved > 0 ? (
            <div className="chip-row">
              {groupPlan.usedFallbackMains ? <Chip tone="warn">추천 주옵션 디스크가 부족해서 다른 주옵션 디스크도 사용했습니다</Chip> : null}
              {groupPlan.raisedExclusion ? <Chip tone="warn">계산 시간에 맞추려고 제외 비율을 높였습니다</Chip> : null}
              {!groupPlan.fits ? <Chip tone="bad">허용 시간 안에 계산을 끝내지 못할 수 있습니다</Chip> : null}
              {groupPlan.scoreExcludedCount > 0 ? <Chip tone="warn">일부 디스크를 제외하고 계산했기 때문에 최적이 아닐 수 있습니다</Chip> : null}
              {groupPlan.exactRemoved > 0 ? <Chip>중복되거나 열등한 디스크 {groupPlan.exactRemoved.toLocaleString('ko-KR')}개를 정리했습니다</Chip> : null}
            </div>
          ) : null}
          <p className="field-hint" style={{ margin: 0 }}>
            피해 지수는 6개 디스크의 마을 스펙을 강습전 계산식에 넣어 계산합니다. 예상 시간은 조합 1개당 {PER_COMBO_MS / 1000}초(고정값)로 계산합니다.
            제외하는 디스크 없이 계산하면 시간 제한 없이 모든 조합을 끝까지 계산합니다.
          </p>
        </div>
      );
    }
  } else if (selected && !selected.available) {
    planStatus = (
      <div className="opt-plan bad" role="status">
        <b>이 조합으로는 낄 수 없습니다.</b>
        <span>
          {' '}
          {selected.reason ?? '보유 디스크가 부족합니다'} · {selected.fourName} 보유 {selected.owned4}개
          {selected.sameSet
            ? ` (6개 필요)`
            : ` (4개 필요) · ${selected.twoName} 보유 ${selected.owned2}개 (2개 필요)`}
        </span>
      </div>
    );
  } else if (selected && dealer) {
    if (!prepResult || !prepResult.ok) {
      planStatus = (
        <div className="opt-plan bad" role="status">
          {prepResult && !prepResult.ok ? prepResult.reason : '탐색을 준비하지 못했습니다.'}
        </div>
      );
    } else if (plan) {
      planStatus = (
        <div className="opt-plan" role="status">
          <div className="opt-plan-grid">
            <div>
              <span>원본 후보</span>
              <b>{plan.originalCount.toLocaleString('ko-KR')}개</b>
            </div>
            <div>
              <span>탐색 후보</span>
              <b>{plan.keptCount.toLocaleString('ko-KR')}개</b>
            </div>
            <div>
              <span>제외</span>
              <b>
                {plan.excludedCount.toLocaleString('ko-KR')}개 · {plan.excludedPct.toFixed(1)}%
              </b>
            </div>
            <div>
              <span>제외 규칙</span>
              <b>
                하위 {plan.appliedPct}%
              </b>
            </div>
            <div>
              <span>탐색 조합</span>
              <b>{plan.totalCombos.toLocaleString('ko-KR')}가지</b>
            </div>
            <div>
              <span>예상 시간</span>
              <b>
                {formatDuration(plan.estimatedMs)} / 허용 {formatDuration(plan.timeLimitMs)}
              </b>
            </div>
          </div>
          {plan.usedFallbackMains ||
          plan.raisedExclusion ||
          !plan.fits ||
          plan.scoreExcludedCount > 0 ||
          plan.exactRemoved > 0 ? (
            <div className="chip-row">
              {plan.usedFallbackMains ? <Chip tone="warn">추천 주옵션 디스크가 부족해서 다른 주옵션 디스크도 사용했습니다</Chip> : null}
              {plan.raisedExclusion ? <Chip tone="warn">계산 시간에 맞추려고 제외 비율을 높였습니다</Chip> : null}
              {!plan.fits ? <Chip tone="bad">허용 시간 안에 계산을 끝내지 못할 수 있습니다</Chip> : null}
              {plan.scoreExcludedCount > 0 ? <Chip tone="warn">일부 디스크를 제외하고 계산했기 때문에 최적이 아닐 수 있습니다</Chip> : null}
              {plan.exactRemoved > 0 ? <Chip>중복되거나 열등한 디스크 {plan.exactRemoved.toLocaleString('ko-KR')}개를 정리했습니다</Chip> : null}
            </div>
          ) : null}
          <p className="field-hint" style={{ margin: 0 }}>
            피해 지수는 6개 디스크의 마을 스펙을 강습전 계산식에 넣어 계산합니다. 예상 시간은 조합 1개당 {PER_COMBO_MS / 1000}초(고정값)로 계산합니다.
            제외하는 디스크 없이 계산하면 시간 제한 없이 모든 조합을 끝까지 계산합니다.
          </p>
        </div>
      );
    }
  } else if (selected) {
    planStatus = (
      <div className="opt-plan" role="status">
        {isSupport
          ? '지원 포지션은 조건에 맞는 세팅을 찾습니다. 경우의 수를 모두 계산합니다.'
          : '경우의 수를 모두 계산해 목표에 가장 가까운 세팅을 찾습니다.'}
      </div>
    );
  }

  const footer =
    phase === 'searching' ? (
      <Button variant="ghost" onClick={stopSearch}>
        그만 찾기
      </Button>
    ) : phase === 'result' ? (
      <>
        <Button variant="ghost" onClick={resetToSelect}>
          다른 조합 찾기
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            handleClose();
            onViewPreset();
          }}
        >
          프리셋 보기
        </Button>
      </>
    ) : phase === 'error' ? (
      <>
        <Button variant="ghost" onClick={handleClose}>
          닫기
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            setError(null);
            setPhase('select');
          }}
        >
          다시 고르기
        </Button>
      </>
    ) : (
      <>
        <Button variant="ghost" onClick={handleClose}>
          닫기
        </Button>
        <Button variant="primary" disabled={!canStart} onClick={() => void startSearch()}>
          {dealer ? '최적 세팅 찾기 시작' : isSupport ? '스펙 맞는 세팅 찾기' : '세팅 찾기 시작'}
        </Button>
      </>
    );

  return (
    <Modal open={open} title="디스크 추천 삽입" onClose={handleClose} footer={footer}>
      {character ? (
        <div className="fill-char">
          <b>{character.name}</b>
          <Chip>{character.role}</Chip>
          <Chip>{character.element}</Chip>
          {guide ? <Chip tone="ok">추천 세팅</Chip> : null}
          {dealer ? <Chip tone="ok">딜러 최적화</Chip> : null}
        </div>
      ) : null}

      {!guide ? (
        <EmptyState
          title="이 캐릭터의 추천 정보가 없습니다."
          text="아직 추천 정보가 없는 캐릭터입니다. 번호별 최근 디스크로 채우거나, 프리셋에서 캐릭터를 바꿔 보세요."
        >
          {onFallbackRecent ? (
            <Button
              variant="ghost"
              onClick={() => {
                handleClose();
                onFallbackRecent();
              }}
            >
              번호별 최근 디스크로 채우기
            </Button>
          ) : null}
        </EmptyState>
      ) : phase === 'searching' && (active || activeGroupPlan) ? (
        <div className="fill-search" role="status" aria-live="polite">
          <FillRunner />
          <b className="fill-search-title">
            {isSupport ? '조건에 맞는 세팅을 찾는 중입니다' : '최적의 세팅을 찾는 중입니다'}
          </b>
          <p className="fill-search-sub">
            {dealer
              ? '모든 경우의 수를 계산하고 있어요. 디스크를 빼지 않고 끝까지 계산하며, 중간에 취소할 수 있어요.'
              : '모든 경우의 수를 계산하고 있어요. 조금 오래 걸릴 수 있습니다.'}
          </p>
          <div className="chip-row" style={{ justifyContent: 'center' }}>
            {activeGroupPlan ? (
              <>
                <span className="small muted">추천 조합 {activeGroupPlan.parts.length}개 모두 비교</span>
                <span className="small muted">
                  하위 {activeGroupPlan.appliedPct}% 제외 · 후보 {activeGroupPlan.keptCount.toLocaleString('ko-KR')} /{' '}
                  {activeGroupPlan.originalCount.toLocaleString('ko-KR')}개
                </span>
                <span className="small muted">
                  예상 {formatDuration(activeGroupPlan.estimatedMs)} · 허용 {formatDuration(activeGroupPlan.timeLimitMs)}
                </span>
              </>
            ) : active ? (
              <>
                <span className="small muted">{active.fourName} 4</span>
                <span className="small muted">+ {active.sameSet ? '2 (같은 세트)' : `${active.twoName} 2`}</span>
                {dealer && activePlan ? (
                  <>
                    <span className="small muted">
                      하위 {activePlan.appliedPct}% 제외 · 후보 {activePlan.keptCount.toLocaleString('ko-KR')} /{' '}
                      {activePlan.originalCount.toLocaleString('ko-KR')}개
                    </span>
                    <span className="small muted">
                      예상 {formatDuration(activePlan.estimatedMs)} · 허용 {formatDuration(activePlan.timeLimitMs)}
                    </span>
                  </>
                ) : null}
              </>
            ) : null}
          </div>
          <div
            className="fill-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div
              className="fill-progress-fill"
              style={{ width: `${progress.total > 0 ? Math.max(2, percent) : 12}%` }}
            />
          </div>
          <div className="fill-progress-text">
            {progress.total > 0
              ? `${progress.done.toLocaleString('ko-KR')} / ${progress.total.toLocaleString('ko-KR')} 조합 · ${percent}%`
              : '계산할 조합을 세는 중…'}
          </div>
        </div>
      ) : phase === 'result' && optResult ? (
        <DealerResult title={dealerTitle} result={optResult} originalDisks={originalDisks} preferDamage={preferDamage} />
      ) : phase === 'result' && legacyResult ? (
        <div className="fill-result">
          <div className="fill-result-head">
            <FillRunner small />
            <div>
              <b>{legacyTitle}</b>
              <div className="small muted">
                {legacyResult.evaluated.toLocaleString('ko-KR')}가지 조합을 모두 계산했습니다
                {legacyResult.elapsedMs >= 1000 ? ` · ${(legacyResult.elapsedMs / 1000).toFixed(1)}초` : ''}
              </div>
            </div>
          </div>
          <div className="fill-result-combo">
            <b>
              {legacyResult.fourName} 4<span className="fill-combo-plus"> + </span>
              {legacyResult.fourName === legacyResult.twoName ? '2 (같은 세트)' : `${legacyResult.twoName} 2`}
            </b>
            <div className="chip-row">
              {legacyResult.strategy === 'damage' && legacyResult.damage ? (
                <Chip tone="ok">
                  {legacyResult.damage.label} {legacyResult.damage.damage.toLocaleString('ko-KR')}
                </Chip>
              ) : null}
              {legacyResult.met ? (
                <Chip tone="ok">목표 충족</Chip>
              ) : (
                <Chip tone="bad">목표에 못 미쳐 가장 가까운 세팅을 찾았습니다</Chip>
              )}
              <Chip>마을 스펙 기준</Chip>
              {legacyResult.usedFallbackMains ? (
                <Chip tone="warn">추천 주옵션 디스크가 부족해서 다른 주옵션 디스크도 사용했습니다</Chip>
              ) : null}
            </div>
          </div>
          {legacyResult.targetRows.length > 0 ? (
            <div className="fill-targets">
              {legacyResult.targetRows.map((row) => (
                <div key={row.stat} className={`fill-target ${row.ok ? 'ok' : 'miss'}`}>
                  <span>{row.label}</span>
                  <b>
                    {formatGuideValue(row.actual, row.unit)}
                    <span className="fill-target-sep"> / 목표 </span>
                    {formatGuideValue(row.target, row.unit)}
                  </b>
                  <span>{row.ok ? '✓' : '부족'}</span>
                </div>
              ))}
            </div>
          ) : null}

        </div>
      ) : phase === 'error' ? (
        <EmptyState title="세팅을 찾지 못했습니다." text={error ?? '조건에 맞는 디스크 조합이 없습니다.'} />
      ) : (
        <>
          <div className="fill-source">
            <span className="small muted">{sourceText(catalog)}</span>
            <Button size="sm" variant="ghost" disabled={refresh === 'loading'} onClick={runRefresh}>
              {refresh === 'loading' ? '불러오는 중…' : '추천 정보 새로고침'}
            </Button>
          </div>
          {refresh === 'fail' ? (
            <p className="field-hint" style={{ margin: '0 0 8px' }}>
              인터넷에 연결할 수 없어 저장된 추천 정보를 사용합니다.
            </p>
          ) : null}

          {guide.targets.length > 0 ? (
            <div className="fill-goal">
              <div className="fill-goal-title">
                목표 능력치 <span className="muted">· 마을 스펙 기준</span>
              </div>
              <div className="chip-row">
                {guide.targets.map((t) => (
                  <Chip key={t.stat} tone="ok">
                    {t.label} {formatGuideValue(t.value, t.unit)} 이상
                  </Chip>
                ))}
              </div>
            </div>
          ) : (
            <p className="small muted" style={{ margin: '0 0 8px' }}>
              목표 수치가 없는 캐릭터입니다. 추천 조합 중 가장 좋은 세팅을 찾습니다.
            </p>
          )}
          {guide.validSubstats.length > 0 ? (
            <p className="field-hint" style={{ margin: '0 0 8px' }}>
              유효 옵션: {guide.validSubstats.map((s) => substatLabel(s)).join(', ')}
            </p>
          ) : null}
          {dealer ? (
            <p className="field-hint" style={{ margin: '0 0 8px' }}>
              강습전 피해 지수는 6개 디스크를 낀 마을 스펙(비전투)을 강습전 계산식에 그대로 넣어 계산합니다.
              목표 스펙 충족 여부와 관계없이 계산한 모든 조합 중 피해 지수가 가장 높은 조합을 고릅니다.
            </p>
          ) : null}

          {combos.length === 0 ? (
            <EmptyState title="추천 조합이 없습니다." text="이 캐릭터의 추천 디스크 세트 정보가 비어 있습니다." />
          ) : (
            <>
              {dealer ? (
                    <details className="fill-advanced" style={{ gridColumn: '1 / -1' }}>
                      <summary className="fill-advanced-summary">고급 설정</summary>
                      <div className="opt-grid" style={{ marginTop: 8 }}>
                      {!calcAll ? (
                      <div className="field">
                        <span className="field-label">계산 허용 시간 (초)</span>
                        <div className="opt-time-row">
                          <input
                            className="input"
                            type="number"
                            inputMode="numeric"
                            min={10}
                            max={1800}
                            step={10}
                            aria-label="계산 허용 시간(초)"
                            value={Number.isFinite(timeLimitSec) ? timeLimitSec : ''}
                            onChange={(e) => setTimeLimitSec(Number(e.target.value))}
                          />
                          <div className="chip-row">
                            {TIME_PRESETS.map((preset) => (
                              <Chip
                                key={preset.sec}
                                active={timeLimitSec === preset.sec}
                                onClick={() => setTimeLimitSec(preset.sec)}
                              >
                                {preset.label}
                              </Chip>
                            ))}
                          </div>
                        </div>
                        <span className="field-hint">10초~30분. 예상 시간이 넘으면 제외 비율을 올립니다.</span>
                      </div>
                      ) : null}
                      <div className="field">
                        <span className="field-label">적 방어력 (전투 조건)</span>
                        <select
                          className="select"
                          aria-label="적 방어력"
                          value={enemyDef}
                          onChange={(e) => setEnemyDef(Number(e.target.value))}
                        >
                          {ASSAULT_DEFENSES.map((def) => (
                            <option key={def} value={def}>
                              {def}
                            </option>
                          ))}
                        </select>

                      </div>
                      <div className="field" style={{ gridColumn: '1 / -1' }}>
                        <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={preferDamage}
                            onChange={(e) => setPreferDamage(e.target.checked)}
                            aria-label="피해 지수 최고 우선"
                          />
                          피해 지수 최고 우선 (목표 스펙 충족 여부와 관계없이 피해 지수가 가장 높은 조합을 고름)
                        </label>
                      </div>
                      <div className="field" style={{ gridColumn: '1 / -1' }}>
                        <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={forbidLowerDamage}
                            onChange={(e) => setForbidLowerDamage(e.target.checked)}
                            aria-label="현재 세팅보다 피해 지수가 낮은 조합 추천 금지"
                          />
                          현재 세팅보다 피해 지수가 낮은 조합 추천 금지 (현재 세팅보다 낮은 조합은 고르지 않음 · 모두 낮으면 현재 세팅 유지)
                        </label>
                      </div>
                      <div className="field" style={{ gridColumn: '1 / -1' }}>
                        <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={includeAllCombos}
                            onChange={(e) => setIncludeAllCombos(e.target.checked)}
                            aria-label="추천된 디스크 종류 모두 포함"
                          />
                          추천된 디스크 종류 모두 포함 (추천된 4세트+2세트 조합을 모두 계산해 그중 피해 지수가 가장 높은 세팅을 고름 · 기본값 켜짐)
                        </label>
                      </div>
                      <div className="field" style={{ gridColumn: '1 / -1' }}>
                        <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={calcAll}
                            onChange={(e) => setCalcAll(e.target.checked)}
                            aria-label="제외하는 디스크 없이 계산"
                          />
                          제외하는 디스크 없이 계산 (모든 경우의 수 · 시간 제한 없이 끝까지 계산 · 기본값 켜짐)
                        </label>
                      </div>
                      </div>
                    </details>
                  ) : null}
                {planStatus}


              {dealer && includeAllCombos ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  추천된 디스크 종류 모두 포함이 켜져 있어, 낄 수 있는 추천 조합을 모두 계산합니다.
                </p>
              ) : null}
              <div className="fill-combos" role="group" aria-label="추천 4세트+2세트 조합">
                {combos.map((combo) => {
                  const included = includeAllCombos && combo.available;
                  const isSelected = selected?.key === combo.key && !includeAllCombos;
                  const highlighted = isSelected || included;
                  return (
                    <button
                      key={combo.key}
                      type="button"
                      className={`fill-combo ${highlighted ? 'is-selected' : ''}`}
                      disabled={!combo.available}
                      aria-pressed={highlighted}
                      title={
                        combo.available
                          ? includeAllCombos
                            ? '모든 추천 조합 포함이 켜져 있어 함께 계산됩니다.'
                            : '이 조합을 선택합니다.'
                          : '보유량이 부족하거나 디스크 번호가 겹쳐 이 조합을 낄 수 없습니다.'
                      }
                      onClick={() => {
                        if (includeAllCombos) return;
                        setSelection({ fourName: combo.fourName, twoName: combo.twoName });
                      }}
                    >
                      <div className="fill-combo-head">
                        <b>
                          {combo.fourName} 4<span className="fill-combo-plus"> + </span>
                          {combo.sameSet ? '2 (같은 세트 6개)' : `${combo.twoName} 2`}
                        </b>
                        {combo.available ? (
                          <Chip tone={highlighted ? 'ok' : 'default'}>
                            {includeAllCombos ? '포함됨' : isSelected ? '선택됨' : '선택'}
                          </Chip>
                        ) : (
                          <Chip tone="bad">{combo.reason}</Chip>
                        )}
                      </div>
                      <div className="chip-row">
                        {combo.sameSet ? (
                          <Chip tone={combo.owned4 >= 6 ? 'ok' : 'bad'}>
                            {combo.fourName} 보유 {combo.owned4}개 · 필요 6개
                          </Chip>
                        ) : (
                          <>
                            <Chip tone={combo.owned4 >= 4 ? 'ok' : 'bad'}>
                              {combo.fourName} 보유 {combo.owned4}개
                            </Chip>
                            <Chip tone={combo.owned2 >= 2 ? 'ok' : 'bad'}>
                              {combo.twoName} 보유 {combo.owned2}개
                            </Chip>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
