import React, { useMemo, useState, useRef, useCallback, lazy, Suspense, useEffect } from 'react';
import { Button, Card, Chip, EmptyState, Field, Stat } from '../components/ui';
import { characterById, statsForBuild, type Account, type AccountPreset } from '../lib/account';
import { defaultBuild } from '../lib/build';
import { getCharacterImage } from '../lib/images';
import {
  generateMemberCandidates,
  runPartyDiskSearch,
  iterativeOptimize,
  hasDiskOverlap,
  calcPartyDamage,
  estimatePartyCombos,
  type PartyMemberInput,
  type CandidateBuild,
  type PartyCombo,
  type PartyDiskMode,
  type PartyDiskSearchResult,
} from '../lib/partyDiskOptimizer';
import { useToast } from '../lib/toast';
import type { Party } from '../lib/types';
import type { CharacterGuide } from '../lib/guideCatalog';
import { getGuideCatalog } from '../lib/guideCatalog';
import { getPartySearchState, setPartySearchState, subscribePartySearch } from '../lib/diskSearchStore';

const FillDraftModal = lazy(() => import('../components/FillDraftModal'));

const NUM = (v: number, digits = 0) => (digits > 0 ? v.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : Math.round(v).toLocaleString('ko-KR'));

type Scope = 'single' | 'party';

export default function PartyDiskTab({
  account,
  onChange,
}: {
  account: Account;
  onChange?: (patch: Partial<Account>) => void;
}) {
  const toast = useToast();
  const [scope, setScope] = useState<Scope>('party');

  // Single scope state
  const [singlePresetId, setSinglePresetId] = useState<string>(account.presets[0]?.id ?? '');
  const [fillOpen, setFillOpen] = useState(false);
  const [diskSearchStatus, setDiskSearchStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');

  // Party scope state
  const [partyId, setPartyId] = useState<string>(account.parties[0]?.id ?? '');
  const [manual, setManual] = useState<(string | null)[]>([null, null, null]);
  const [useManual, setUseManual] = useState(account.parties.length === 0);

  const [mode, setMode] = useState<PartyDiskMode>('fast');
  const [timeLimitMin, setTimeLimitMin] = useState(3);
  const [k, setK] = useState(20);
  const [maxIter, setMaxIter] = useState(3);
  const [useIterative, setUseIterative] = useState(true);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ evaluated: 0, total: 0, elapsedMs: 0 });
  const [result, setResult] = useState<PartyDiskSearchResult | null>(null);
  const [iterResult, setIterResult] = useState<PartyCombo | null>(null);
  const cancelRef = useRef(false);

  // 전역 저장소와 동기화 (탭 전환 후에도 결과 유지).
  useEffect(() => {
    const state = getPartySearchState();
    if (state.result) setResult(state.result);
    if (state.iterResult) setIterResult(state.iterResult);
    if (state.running) setRunning(true);
    setProgress(state.progress);
    return subscribePartySearch(() => {
      const s = getPartySearchState();
      setResult(s.result);
      setIterResult(s.iterResult);
      setRunning(s.running);
      setProgress(s.progress);
    });
  }, []);

  const selectedParty = account.parties.find((p) => p.id === partyId) ?? null;

  const presets: (AccountPreset | null)[] = useMemo(() => {
    if (useManual || !selectedParty) {
      return manual.map((id) => (id ? account.presets.find((p) => p.id === id) ?? null : null));
    }
    return selectedParty.presetIds.map((id) => (id ? account.presets.find((p) => p.id === id) ?? null : null));
  }, [useManual, selectedParty, manual, account.presets]);

  const presetIds: (string | null)[] = useMemo(() => {
    if (useManual || !selectedParty) return [...manual];
    return [...selectedParty.presetIds];
  }, [useManual, selectedParty, manual]);

  const members: PartyMemberInput[] = useMemo(() => {
    return presets.map((p, i) => {
      if (!p) {
        return {
          index: i as 0 | 1 | 2,
          characterId: '',
          role: '',
          build: defaultBuild('anby'),
          myDisks: account.myDisks ?? [],
          guide: { four: [], two: [], mains: { 4: [], 5: [], 6: [] }, targets: [], validSubstats: [], notes: '', name: '', className: '', targetText: '', id: '' } as unknown as CharacterGuide,
          enemyDef: 952.8,
        };
      }
      const ch = characterById(p.characterId);
      const guide = getGuideCatalog().guides[p.characterId] ?? ({ four: [], two: [], mains: { 4: [], 5: [], 6: [] }, targets: [], validSubstats: [], notes: '', name: '', className: '', targetText: '', id: '' } as unknown as CharacterGuide);
      return {
        index: i as 0 | 1 | 2,
        characterId: p.characterId,
        role: ch?.role ?? '',
        build: p.build ?? defaultBuild(p.characterId),
        myDisks: account.myDisks ?? [],
        guide,
        enemyDef: 952.8,
      };
    });
  }, [presets, account.myDisks]);

  const canRun = presets.every((p) => p !== null) && !running;

  const handleRun = useCallback(async () => {
    setRunning(true);
    cancelRef.current = false;
    setResult(null);
    setIterResult(null);
    setProgress({ evaluated: 0, total: 0, elapsedMs: 0 });
    setPartySearchState({ running: true, result: null, iterResult: null, progress: { evaluated: 0, total: 0, elapsedMs: 0 } });

    const timeLimitMs = timeLimitMin > 0 ? timeLimitMin * 60 * 1000 : 0;

    try {
      const candidateLists: CandidateBuild[][] = [];
      for (let i = 0; i < 3; i++) {
        const cands = await generateMemberCandidates(members[i], k, timeLimitMs);
        candidateLists.push(cands);
      }

      const est = estimatePartyCombos(candidateLists.map((c) => c.length));
      setProgress({ evaluated: 0, total: est.total, elapsedMs: 0 });

      const searchResult = await runPartyDiskSearch(members, candidateLists, {
        mode,
        k,
        timeLimitMs,
        chunkSize: 500,
        shouldCancel: () => cancelRef.current,
        onProgress: (evaluated, total, elapsedMs) => {
          setProgress({ evaluated, total, elapsedMs });
          setPartySearchState({ progress: { evaluated, total, elapsedMs } });
        },
      });

      setResult(searchResult);
      setPartySearchState({ result: searchResult });

      if (useIterative && searchResult.best) {
        const iterRes = await iterativeOptimize(members, candidateLists, {
          maxIterations: maxIter,
          onProgress: () => {},
        });
        setIterResult(iterRes.combo);
        setPartySearchState({ iterResult: iterRes.combo });
      }

      toast.show('계산이 완료되었습니다.', 'ok');
    } catch (e) {
      toast.show('계산 중 오류가 발생했습니다.', 'error');
    } finally {
      setRunning(false);
      setPartySearchState({ running: false });
    }
  }, [members, mode, timeLimitMin, k, maxIter, useIterative, toast]);

  const handleCancel = useCallback(() => {
    cancelRef.current = true;
  }, []);

  const handleSave = useCallback(() => {
    const combo = iterResult ?? result?.best ?? null;
    if (!combo) {
      toast.show('저장할 결과가 없습니다.', 'warn');
      return;
    }
    if (!onChange) {
      toast.show('저장 기능이 비활성화되어 있습니다.', 'warn');
      return;
    }

    const nextPresets = account.presets.map((p) => {
      const idx = presetIds.indexOf(p.id);
      if (idx === -1) return p;
      const cand = combo.builds[idx];
      if (!cand) return p;
      return {
        ...p,
        build: { ...p.build, disks: cand.disks },
        updatedAt: Date.now(),
      };
    });

    onChange({ presets: nextPresets });
    toast.show('최적화 결과가 프리셋에 저장되었습니다.', 'ok');
  }, [iterResult, result, presetIds, account.presets, onChange, toast]);

  const displayResult = iterResult ?? result?.best ?? null;

  const renderMemberColumn = (idx: number, cand: CandidateBuild | null) => {
    if (!cand) return <EmptyState title="결과 없음" />;
    const ch = characterById(cand.characterId);
    return (
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          {ch && <img src={getCharacterImage(ch.id)} alt={ch.name} style={{ width: 32, height: 32, borderRadius: 4 }} />}
          <div>
            <div style={{ fontWeight: 600 }}>{ch?.name ?? cand.characterId}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ch?.role}</div>
          </div>
        </div>
        <div style={{ fontSize: 13 }}>
          <div>피해 지수: {NUM(cand.singleDamage)}</div>
          <div>디스크: {cand.diskIds.length}개</div>
        </div>
      </Card>
    );
  };

  // Single scope: reuse FillDraftModal
  const singlePreset = account.presets.find((p) => p.id === singlePresetId) ?? null;

  return (
    <div style={{ padding: 12 }}>
      <h2 style={{ margin: '0 0 12px' }}>디스크 추천</h2>

      {/* Scope selector */}
      <Card title="범위 선택">
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant={scope === 'single' ? 'primary' : 'default'} onClick={() => setScope('single')}>
            단일 캐릭터
          </Button>
          <Button variant={scope === 'party' ? 'primary' : 'default'} onClick={() => setScope('party')}>
            파티 (3명)
          </Button>
        </div>
      </Card>

      {scope === 'single' && (
        <>
          <Card title="단일 캐릭터 디스크 추천">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Field label="프리셋">
                <select value={singlePresetId} onChange={(e) => setSinglePresetId(e.target.value)}>
                  {account.presets.map((p) => (
                    <option key={p.id} value={p.id}>{p.name || p.characterId}</option>
                  ))}
                </select>
              </Field>
              <Button
                onClick={() => setFillOpen(true)}
                disabled={!singlePreset || (account.myDisks ?? []).length === 0}
              >
                💿 디스크 추천 삽입
              </Button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
              보유한 마이 디스크로 가장 좋은 6칸 조합을 찾아 줍니다.
            </p>
          </Card>

          {singlePreset && (
            <Card title="캐릭터 정보 (읽기 전용)" subtitle="수정은 프리셋 탭에서 하세요.">
              {(() => {
                const build = singlePreset.build ?? defaultBuild(singlePreset.characterId);
                const char = characterById(singlePreset.characterId);
                const total = statsForBuild(build);
                return (
                  <div className="stack" style={{ gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>
                      {char?.name ?? singlePreset.characterId} · {char?.element ?? ''} {char?.role ?? ''}
                      {' · '}돌파 {build.mindscape ?? 0} · 코어 {build.coreLevel ?? 6}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      엔진: {build.engineId || '없음'} · 세트: {total.set4Name || '-'} / {total.set2Name || '-'}
                    </div>
                    <div className="stat-grid">
                      <Stat label="HP" value={NUM(total.base.hp)} />
                      <Stat label="공격력" value={NUM(total.base.atk)} />
                      <Stat label="방어력" value={NUM(total.base.def)} />
                      <Stat label="충격력" value={NUM(total.base.impact)} />
                      <Stat label="치명타 확률" value={`${NUM(total.base.critRate, 1)}%`} />
                      <Stat label="치명타 피해" value={`${NUM(total.base.critDmg, 1)}%`} />
                    </div>
                    <details style={{ fontSize: 12 }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>기초/마을/실제 스탯 비교</summary>
                      <table className="table" style={{ marginTop: 8, fontSize: 12 }}>
                        <thead>
                          <tr>
                            <th>스탯</th>
                            <th className="num">기초</th>
                            <th className="num">마을</th>
                            <th className="num">실제</th>
                          </tr>
                        </thead>
                        <tbody>
                          {['hp', 'atk', 'def', 'impact', 'critRate', 'critDmg'].map((key) => {
                            const base = (total.raw as any)[key] ?? 0;
                            const town = (total.townBase as any)[key] ?? 0;
                            const combat = (total.base as any)[key] ?? 0;
                            return (
                              <tr key={key}>
                                <td>{key}</td>
                                <td className="num">{NUM(base)}</td>
                                <td className="num">{NUM(town)}</td>
                                <td className="num">{NUM(combat)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </details>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      디스크: {build.disks?.map((d) => d.setId || '-').join(', ') || '없음'}
                    </div>
                  </div>
                );
              })()}
            </Card>
          )}

          {singlePreset && fillOpen && (
            <Suspense fallback={<div>로딩 중...</div>}>
              <FillDraftModal
                open={true}
                onClose={() => setFillOpen(false)}
                build={singlePreset.build ?? defaultBuild(singlePreset.characterId)}
                myDisks={account.myDisks ?? []}
                onApply={(next) => {
                  if (onChange) {
                    const nextPresets = account.presets.map((p) =>
                      p.id === singlePresetId ? { ...p, build: next, updatedAt: Date.now() } : p,
                    );
                    onChange({ presets: nextPresets });
                  }
                  setFillOpen(false);
                  toast.show('디스크 추천이 적용되었습니다.', 'ok');
                }}
                onViewPreset={() => {}}
                onStatusChange={setDiskSearchStatus}
              />
            </Suspense>
          )}
        </>
      )}

      {scope === 'party' && (
        <>
          <Card title="파티 선택">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Field label="파티">
                <select value={useManual ? '__manual__' : partyId} onChange={(e) => {
                  if (e.target.value === '__manual__') { setUseManual(true); }
                  else { setUseManual(false); setPartyId(e.target.value); }
                }}>
                  <option value="__manual__">수동 선택</option>
                  {account.parties.map((p: Party) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </Field>
              {useManual && presets.map((_, i) => (
                <Field key={i} label={`멤버 ${i + 1}`}>
                  <select value={manual[i] ?? ''} onChange={(e) => {
                    const next = [...manual];
                    next[i] = e.target.value || null;
                    setManual(next);
                  }}>
                    <option value="">선택</option>
                    {account.presets.map((p) => (
                      <option key={p.id} value={p.id}>{p.name || p.characterId}</option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
          </Card>

          <Card title="고급 설정">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Field label="모드">
                <select value={mode} onChange={(e) => setMode(e.target.value as PartyDiskMode)}>
                  <option value="fast">빠른 (K=20)</option>
                  <option value="precise">정밀 (K=50)</option>
                  <option value="exact">완전 (모든 후보)</option>
                </select>
              </Field>
              <Field label="시간 제한 (분)">
                <select value={timeLimitMin} onChange={(e) => setTimeLimitMin(Number(e.target.value))}>
                  <option value={1}>1분</option>
                  <option value={3}>3분</option>
                  <option value={5}>5분</option>
                  <option value={0}>무제한</option>
                </select>
              </Field>
              <Field label="후보 수 (K)">
                <input type="number" value={k} min={5} max={200} onChange={(e) => setK(Number(e.target.value))} style={{ width: 60 }} />
              </Field>
              <Field label="반복 최적화">
                <input type="checkbox" checked={useIterative} onChange={(e) => setUseIterative(e.target.checked)} />
              </Field>
              {useIterative && (
                <Field label="반복 횟수">
                  <input type="number" value={maxIter} min={1} max={10} onChange={(e) => setMaxIter(Number(e.target.value))} style={{ width: 50 }} />
                </Field>
              )}
            </div>
            {timeLimitMin === 0 && (
              <div style={{ color: 'var(--warn)', fontSize: 12, marginTop: 8 }}>
                무제한 모드는 수십 분에서 수 시간이 걸릴 수 있습니다. 브라우저를 닫지 마세요.
              </div>
            )}
          </Card>

          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <Button onClick={handleRun} disabled={!canRun}>
              {running ? '계산 중...' : '계산 시작'}
            </Button>
            {running && <Button onClick={handleCancel} variant="ghost">취소</Button>}
            {displayResult && !running && (
              <Button onClick={handleSave} variant="good">결과 저장</Button>
            )}
          </div>

          {running && progress.total > 0 && (
            <Card title="진행률">
              <div>진행률: {Math.round((progress.evaluated / progress.total) * 100)}% ({NUM(progress.evaluated)} / {NUM(progress.total)})</div>
              <div style={{ background: 'var(--bg-muted)', borderRadius: 4, height: 8, marginTop: 4 }}>
                <div style={{ background: 'var(--accent)', height: 8, borderRadius: 4, width: `${Math.min(100, (progress.evaluated / progress.total) * 100)}%` }} />
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                경과: {(progress.elapsedMs / 1000).toFixed(1)}초
              </div>
            </Card>
          )}

          {displayResult && (
            <>
              <Card title={`총 파티 피해: ${NUM(displayResult.partyDamage)}`}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  {[0, 1, 2].map((i) => (
                    <div key={i}>{renderMemberColumn(i, displayResult.builds[i])}</div>
                  ))}
                </div>
              </Card>

              {result?.top && result.top.length > 1 && (
                <Card title={`상위 ${result.top.length}개 조합`}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {result.top.map((combo: PartyCombo, idx: number) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 8px', background: 'var(--bg-muted)', borderRadius: 4 }}>
                        <span>#{idx + 1}</span>
                        <span>파티 피해: {NUM(combo.partyDamage)}</span>
                        <span>{combo.builds.map((b: CandidateBuild) => characterById(b.characterId)?.name ?? b.characterId).join(' / ')}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}

          {result && !displayResult && (
            <EmptyState title="결과 없음" text="조건에 맞는 조합을 찾지 못했습니다." />
          )}
        </>
      )}
    </div>
  );
}
