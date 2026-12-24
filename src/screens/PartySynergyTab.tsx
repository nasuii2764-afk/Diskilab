import React, { useMemo, useState } from 'react';
import { Button, Card, Chip, EmptyState, Field } from '../components/ui';
import { characterById, newId, type Account, type AccountPreset } from '../lib/account';
import { computeSynergy, MINDSCAPE_BUFF_CAP, type SynergyResult } from '../lib/partySynergy';
import { POTENTIAL_BUFF_CAP } from '../lib/data/potential';
import { useToast } from '../lib/toast';
import type { Party } from '../lib/types';

const NUM = (v: number) => Math.round(v).toLocaleString('ko-KR');

export default function PartySynergyTab({ account, onChange }: { account: Account; onChange?: (patch: Partial<Account>) => void }) {
  const [partyId, setPartyId] = useState<string>(account.parties[0]?.id ?? '');
  const [manual, setManual] = useState<(string | null)[]>([null, null, null]);
  const [useManual, setUseManual] = useState(account.parties.length === 0);
  const [partyName, setPartyName] = useState('');
  type ColumnMode =
    | 'ability'
    | 'buff'
    | 'mindscape'
    | 'potential'
    | 'overlap'
    | 'order'
    | 'role'
    | 'damage';
  const [columnMode, setColumnMode] = useState<ColumnMode>('ability');
  const toast = useToast();

  const selectedParty = account.parties.find((p) => p.id === partyId) ?? null;

  const presets: (AccountPreset | null)[] = useMemo(() => {
    if (useManual || !selectedParty) {
      return manual.map((id) => (id ? account.presets.find((p) => p.id === id) ?? null : null));
    }
    return selectedParty.presetIds.map((id) => (id ? account.presets.find((p) => p.id === id) ?? null : null));
  }, [useManual, selectedParty, manual, account.presets]);

  const result: SynergyResult = useMemo(() => computeSynergy(account, presets), [account, presets]);

  const ATTRIBUTE_BASE: Record<string, string> = {
    '서리': '얼음',
    '현묵': '에테르',
    '요원': '불',
    '서슬': '물리',
  };
  const baseAttr = (e: string) => ATTRIBUTE_BASE[e] ?? e;
  const DEALERS = ['강공', '명파', '이상', '단조'];
  const memberOverlap = useMemo(() => {
    return presets.map((p, i) => {
      const ch = p ? characterById(p.characterId) : null;
      if (!ch) return '없음';
      const partners: string[] = [];
      presets.forEach((q, j) => {
        if (i === j || !q) return;
        const ch2 = characterById(q.characterId);
        if (!ch2) return;
        if (ch.faction === ch2.faction || baseAttr(ch.element) === baseAttr(ch2.element)) {
          partners.push(ch2.name);
        }
      });
      return partners.length > 0 ? partners.join(', ') : '없음';
    });
  }, [presets]);
  const memberOrder = useMemo(() => {
    return presets.map((p, i) => {
      const ch = p ? characterById(p.characterId) : null;
      if (!ch) return '없음';
      const parts: string[] = [];
      const prevIdx = presets.length === 3 ? (i - 1 + 3) % 3 : i - 1;
      const nextIdx = presets.length === 3 ? (i + 1) % 3 : i + 1;
      if (presets.length === 3 || i > 0) {
        const prevPreset = presets[prevIdx];
        const prev = prevPreset ? characterById(prevPreset.characterId) : null;
        if (prev) {
          const prevRole = prev.role;
          const role = ch.role;
          let syn = '';
          if ((prevRole === '지원' || prevRole === '방어') && DEALERS.includes(role)) syn = '지원→딜러';
          else if (prevRole === '격파' && DEALERS.includes(role)) syn = '격파→딜러';
          else if (prev.faction === ch.faction || baseAttr(prev.element) === baseAttr(ch.element)) syn = '같은 진영/속성';
          if (syn) parts.push(`이전: ${prev.name} (${syn})`);
        }
      }
      if (presets.length === 3 || i < 2) {
        const nextPreset = presets[nextIdx];
        const next = nextPreset ? characterById(nextPreset.characterId) : null;
        if (next) {
          const nextRole = next.role;
          const role = ch.role;
          let syn = '';
          if ((role === '지원' || role === '방어') && DEALERS.includes(nextRole)) syn = '지원→딜러';
          else if (role === '격파' && DEALERS.includes(nextRole)) syn = '격파→딜러';
          else if (ch.faction === next.faction || baseAttr(ch.element) === baseAttr(next.element)) syn = '같은 진영/속성';
          if (syn) parts.push(`다음: ${next.name} (${syn})`);
        }
      }
      return parts.length > 0 ? parts.join(' / ') : '없음';
    });
  }, [presets]);

  const saveManualParty = () => {
    if (!manual.some((s) => s)) {
      toast.show('최소 1명의 프리셋을 선택하세요.', 'warn');
      return;
    }
    if (!onChange) return;
    const now = Date.now();
    const party: Party = {
      id: newId('party'),
      name: partyName.trim() || `파티 ${account.parties.length + 1}`,
      presetIds: [...manual],
      createdAt: now,
      updatedAt: now,
    };
    onChange({ parties: [...account.parties, party] });
    setPartyName('');
    toast.show(`'${party.name}' 파티를 저장했습니다.`);
  };

  // 저장된 파티 비교는 파티 선택을 바꿀 때마다 다시 계산하지 않는다.
  const partyResults = useMemo(
    () =>
      account.parties
        .map((party) => {
          const partyPresets = party.presetIds.map((id) =>
            id ? account.presets.find((x) => x.id === id) ?? null : null,
          );
          return { party, result: computeSynergy(account, partyPresets) };
        })
        .sort((a, b) => b.result.score - a.result.score),
    [account],
  );

  return (
    <div className="stack">
      <Card title="파티 선택" subtitle="저장된 파티 또는 직접 3명을 고릅니다.">
        <div className="stack">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button
              size="sm"
              variant={useManual ? 'ghost' : 'primary'}
              onClick={() => setUseManual(false)}
              disabled={account.parties.length === 0}
            >
              저장된 파티
            </Button>
            <Button
              size="sm"
              variant={useManual ? 'primary' : 'ghost'}
              onClick={() => setUseManual(true)}
            >
              직접 선택
            </Button>
          </div>

          {!useManual ? (
            <Field label="파티">
              <select
                className="select"
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                {account.parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            [0, 1, 2].map((i) => (
              <Field key={i} label={`${i + 1}번 자리`}>
                <select
                  className="select"
                  value={manual[i] ?? ''}
                  onChange={(e) => {
                    const next = [...manual];
                    next[i] = e.target.value || null;
                    setManual(next);
                  }}
                >
                  <option value="">비어 있음</option>
                  {account.presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {characterById(p.characterId)?.name ?? '캐릭터'} · {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            ))
          )}
          {useManual ? (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 120 }}
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="파티 이름 (선택)"
                maxLength={40}
              />
              <Button size="sm" variant="primary" onClick={saveManualParty}>
                파티로 저장
              </Button>
            </div>
          ) : null}
          {account.presets.length === 0 ? (
            <p className="field-hint" style={{ margin: 0 }}>프리셋이 없습니다. 먼저 프리셋을 만드세요.</p>
          ) : null}
        </div>
      </Card>

      <Card title="시너지 점수" subtitle="0~100점. 높을수록 파티가 잘 맞습니다.">
        {presets.every((p) => !p) ? (
          <EmptyState title="파티가 비어 있습니다." text="파티를 선택하거나 3명을 고르세요. 빈 슬롯은 점수에서 제외됩니다." />
        ) : (
          <div className="stack">
            <div className="row-between">
              <h2 style={{ margin: 0, fontSize: 32 }}>{result.score}점</h2>
              <div className="chip-row">
                <Chip title="추가 능력 발동 수" active={columnMode === 'ability'} onClick={() => setColumnMode('ability')}>추가 능력 {result.activeCount}/3</Chip>
                <Chip title="받을 수 있는 팀 버프" active={columnMode === 'buff'} onClick={() => setColumnMode('buff')}>버프 {result.buffScore}</Chip>
                <Chip title="형상 시네마로 얻는 파티 버프" active={columnMode === 'mindscape'} onClick={() => setColumnMode('mindscape')}>형상 시네마 버프 {result.mindscapeBuffScore}/{MINDSCAPE_BUFF_CAP}</Chip>
                <Chip title="잠재력 영상으로 얻는 파티 버프" active={columnMode === 'potential'} onClick={() => setColumnMode('potential')}>잠재력 {result.potentialBuffScore}/{POTENTIAL_BUFF_CAP}</Chip>
                <Chip title="속성/진영 겹침" active={columnMode === 'overlap'} onClick={() => setColumnMode('overlap')}>겹침 {result.overlapScore}/15</Chip>
                <Chip title="파티 순서" active={columnMode === 'order'} onClick={() => setColumnMode('order')}>순서 {result.orderScore}/30</Chip>
                <Chip title="역할 구성" active={columnMode === 'role'} onClick={() => setColumnMode('role')}>역할 {result.roleScore}/15</Chip>
                <Chip title="피해 지수" active={columnMode === 'damage'} onClick={() => setColumnMode('damage')}>피해 {result.damageScore}/{result.damageScoreCap}</Chip>
              </div>
            </div>

            <div className="stack" style={{ gap: 6, marginTop: 4 }}>
              <span className="small muted" style={{ fontWeight: 600 }}>점수 구성</span>
              {[
                { label: '추가 능력', value: result.abilityScore, max: 30, suffix: '/30' },
                { label: '팀 버프', value: result.buffScore, max: 32, suffix: '/32' },
                { label: '형상 시네마 버프', value: result.mindscapeBuffScore, max: MINDSCAPE_BUFF_CAP, suffix: `/${MINDSCAPE_BUFF_CAP}` },
                { label: '잠재력', value: result.potentialBuffScore, max: POTENTIAL_BUFF_CAP, suffix: `/${POTENTIAL_BUFF_CAP}` },
                { label: '겹침', value: result.overlapScore, max: 15, suffix: '/15' },
                { label: '순서', value: result.orderScore, max: 30, suffix: '/30' },
                { label: '역할', value: result.roleScore, max: 15, suffix: '/15' },
                { label: '피해', value: result.damageScore, max: result.damageScoreCap, suffix: `/${result.damageScoreCap}` },
              ].map((b) => {
                const pct = b.max > 0 ? Math.max(0, Math.min(100, (b.value / b.max) * 100)) : 0;
                return (
                  <div key={b.label} className="row" style={{ gap: 8, alignItems: 'center' }}>
                    <span className="small" style={{ width: 72, flexShrink: 0 }}>{b.label}</span>
                    <div style={{ flex: 1, height: 10, background: 'rgba(0,0,0,0.06)', borderRadius: 5, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: 'var(--accent, #6366f1)',
                          borderRadius: 5,
                          transition: 'width 0.6s ease',
                        }}
                      />
                    </div>
                    <span className="small muted" style={{ width: 56, textAlign: 'right', flexShrink: 0 }}>
                      {b.value}{b.suffix}
                    </span>
                  </div>
                );
              })}
            </div>

            {result.teamBaseDamageRaw > 0 ? (
              <div className="team-damage-grid">
                <div className="hint-box">
                  <span className="small muted">팀 버프 전 피해 지수 합</span>
                  <br />
                  <b>{NUM(result.teamBaseDamageRaw)}</b>
                </div>
                <div className="hint-box">
                  <span className="small muted">팀 버프 후 피해 지수 합</span>
                  <br />
                  <b>{NUM(result.teamDamageRaw)}</b>{' '}
                  <Chip tone={result.teamGainPct > 0 ? 'ok' : undefined}>
                    {result.teamGainPct > 0 ? '+' : ''}
                    {result.teamGainPct.toFixed(2)}%
                  </Chip>
                </div>
              </div>
            ) : null}

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>자리</th>
                    <th>캐릭터</th>
                    <th>역할</th>
                    <th>
                      <div className="row" style={{ gap: 4, justifyContent: 'center' }}>
                        {([
                          ['ability', '추가 능력'],
                          ['buff', '버프'],
                          ['potential', '잠재력'],
                        ] as const).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setColumnMode(mode)}
                            style={{
                              background: columnMode === mode ? 'rgba(99,102,241,0.15)' : 'none',
                              border: 'none',
                              cursor: 'pointer',
                              font: 'inherit',
                              color: 'inherit',
                              padding: '2px 6px',
                              borderRadius: 4,
                              fontWeight: columnMode === mode ? 700 : 400,
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </th>
                    <th className="num">기본 피해</th>
                    <th className="num">팀 버프 후</th>
                    <th className="num">증가율</th>
                    <th>주는 버프</th>
                  </tr>
                </thead>
                <tbody>
                  {result.members.map((m, i) => (
                    <tr key={i}>
                      <td>{i + 1}번</td>
                      <td>
                        {m.characterName}
                        {m.teamBuffNames.length > 0 ? (
                          <div className="field-hint" style={{ margin: 0 }}>
                            받은 버프: {m.teamBuffNames.join(', ')}
                          </div>
                        ) : null}
                      </td>
                      <td>{m.role || '-'}</td>
                                            <td>
                        {m.preset
                          ? columnMode === 'ability'
                            ? (m.active ? '발동' : '미발동')
                            : columnMode === 'buff'
                              ? ([...m.teamBaseBuffNames, ...m.teamMindscapeBuffNames].length > 0
                                  ? [...m.teamBaseBuffNames, ...m.teamMindscapeBuffNames].join(', ')
                                  : '없음')
                              : columnMode === 'mindscape'
                                ? (m.teamMindscapeBuffNames.length > 0 ? m.teamMindscapeBuffNames.join(', ') : '없음')
                                : columnMode === 'potential'
                                  ? (m.teamPotentialBuffNames.length > 0 ? m.teamPotentialBuffNames.join(', ') : '없음')
                                  : columnMode === 'overlap'
                                    ? memberOverlap[i] ?? '없음'
                                    : columnMode === 'order'
                                      ? memberOrder[i] ?? '없음'
                                      : columnMode === 'role'
                                        ? (m.role || '-')
                                        : columnMode === 'damage'
                                          ? (m.damageRaw > 0 ? m.damageRaw.toLocaleString('ko-KR') : '-')
                                          : '-'
                          : '-'}
                      </td>
                      <td className="num">{m.damageRaw > 0 ? NUM(m.damageRaw) : '-'}</td>
                      <td className="num">{m.teamDamageRaw > 0 ? NUM(m.teamDamageRaw) : '-'}</td>
                      <td className="num">
                        {m.damageRaw > 0
                          ? `${m.teamGainPct > 0 ? '+' : ''}${m.teamGainPct.toFixed(2)}%`
                          : '-'}
                      </td>
                      <td className="small">
                        {m.providedBuffNames.length > 0 ? m.providedBuffNames.join(', ') : '없음'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="field-hint" style={{ margin: 0 }}>
              팀 버프 후 피해 지수는 파티원의 기본 키트·형상 시네마·잠재력 버프 중 정확한 수치가 정해진 효과만 합산해 다시 계산합니다.
              범위·상한·발동 조건이 있는 효과와 추가 공격은 받은 버프 목록과 점수에 반영하고, 피해 지수 숫자에는 넣지 않습니다.
            </p>

            <p className="field-hint" style={{ margin: 0 }}>
              추가 능력 발동은 진영/속성 일치 또는 역할 조건을 따릅니다.
            </p>
            <div className="stack" style={{ gap: 4 }}>
              {result.notes.map((n, i) => (
                <p key={i} className="field-hint" style={{ margin: 0 }}>
                  {n}
                </p>
              ))}
              {result.mindscapeNotes.map((n, i) => (
                <p key={`ms-${i}`} className="field-hint" style={{ margin: 0 }}>
                  형상 시네마 버프 반영: {n}
                </p>
              ))}
              {result.potentialNotes.map((n, i) => (
                <p key={`pt-${i}`} className="field-hint" style={{ margin: 0 }}>
                  잠재력 버프 반영: {n}
                </p>
              ))}
            </div>

            <div className="stack" style={{ gap: 4 }}>
              <p className="field-hint" style={{ margin: 0 }}>
                점수는 추가 능력(20점), 받을 수 있는 팀 버프(최대 32점), 형상 시네마 파티 버프(최대 {MINDSCAPE_BUFF_CAP}점), 잠재력 파티 버프(최대 {POTENTIAL_BUFF_CAP}점), 속성/진영 겹침(15점), 역할 구성(15점), 피해 지수(이 파티 최대 {result.damageScoreCap}점)를 합산한 뒤 100점으로 제한한 값입니다.
              </p>
              <p className="field-hint" style={{ margin: 0 }}>
                형상 시네마 버프는 프리셋에 저장된 캐릭터 형상 시네마 단계와 진영·속성·역할 조건을 확인해 반영합니다. 2돌이면 1돌 효과도 함께 적용합니다.
              </p>
              <p className="field-hint" style={{ margin: 0 }}>
                잠재력 영상은 프리셋에 저장된 잠재력 단계 중 가장 높은 단계의 효과 하나만 적용합니다.
              </p>
              <p className="field-hint" style={{ margin: 0 }}>
                버프 점수는 버프가 존재하는지보다 다른 파티원이 그 버프를 받을 수 있는지에 더 큰 가중치를 둡니다.
              </p>
              <p className="field-hint" style={{ margin: 0 }}>
                역할 점수는 딜러 1명, 격파 1명, 지원 1명일 때 최고점입니다. 딜러가 3명이면 감점됩니다.
              </p>
            </div>
          </div>
        )}
      </Card>

      {account.parties.length > 1 ? (
        <Card title="파티 비교" subtitle="저장된 파티들의 점수입니다.">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>파티</th>
                  <th className="num">점수</th>
                  <th className="num">추가 능력</th>
                  <th className="num">팀 피해 지수</th>
                  <th className="num">버프 증가</th>
                </tr>
              </thead>
              <tbody>
                {partyResults.map(({ party, result }) => (
                  <tr key={party.id}>
                    <td>{party.name}</td>
                    <td className="num">{result.score}</td>
                    <td className="num">{result.activeCount}/3</td>
                    <td className="num">
                      {result.teamBaseDamageRaw > 0 ? NUM(result.teamDamageRaw) : '-'}
                    </td>
                    <td className="num">
                      {result.teamBaseDamageRaw > 0
                        ? `${result.teamGainPct > 0 ? '+' : ''}${result.teamGainPct.toFixed(2)}%`
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
