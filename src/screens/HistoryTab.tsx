import React, { useMemo } from 'react';
import type { Account, MyDisk } from '../lib/account';
import { characterById, deriveSets, presetDisplayName } from '../lib/account';
import { engineFor, setEffectLabel } from '../lib/build';
import { mainStatLabel, SUBSTATS } from '../lib/defs';
import { computeHits } from '../lib/hits';
import { Card, EmptyState } from '../components/ui';
import DetailsToggle from '../components/DetailsToggle';

const SOURCE_LABEL: Record<MyDisk['source'], string> = {
  camera: '카메라',
  screen: '화면 공유',
  manual: '직접 설정',
};
const SOURCE_ORDER: MyDisk['source'][] = ['camera', 'screen', 'manual'];

function formatDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('ko-KR');
  } catch {
    return '-';
  }
}

function formatDateTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString('ko-KR', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

/** 분포 목록 한 줄 (이름 + 개수 + 막대). */
function DistList({
  rows,
  max,
  unit = '',
  empty,
}: {
  rows: [string, number][];
  max: number;
  unit?: string;
  empty?: string;
}) {
  if (rows.length === 0) {
    return <EmptyState title={empty ?? '표시할 데이터가 없습니다'} />;
  }
  return (
    <div className="dist-list">
      {rows.map(([name, count]) => (
        <div className="dist-row" key={name}>
          <div className="dist-row-head">
            <span className="dist-name">{name}</span>
            <span className="dist-count">
              {count}
              {unit}
            </span>
          </div>
          <div className="dist-track">
            <div className="dist-fill" style={{ width: `${(count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HistoryTab({ account }: { account: Account }) {
  const disks = account.myDisks;
  const presets = account.presets;
  const parties = account.parties;
  const valid = account.valid;

  const lastSavedAt = useMemo(() => {
    const stamps = [
      ...disks.map((d) => d.createdAt),
      ...presets.map((p) => p.updatedAt),
      ...parties.map((p) => p.updatedAt),
    ];
    return stamps.length ? Math.max(...stamps) : null;
  }, [disks, presets, parties]);

  // 디스크 점수(유효 명중) — 현재 유효 부옵션 기준
  const scored = useMemo(
    () => disks.map((disk) => ({ disk, score: computeHits(disk.substats, valid).hits })),
    [disks, valid],
  );
  const avgScore = scored.length ? scored.reduce((sum, entry) => sum + entry.score, 0) / scored.length : 0;
  const bestEntry = scored.reduce<{ disk: MyDisk; score: number } | null>(
    (best, entry) => (!best || entry.score > best.score ? entry : best),
    null,
  );
  const scoreHist = useMemo(() => {
    const counts = Array.from({ length: 10 }, () => 0);
    for (const entry of scored) counts[Math.max(0, Math.min(9, entry.score))] += 1;
    return counts;
  }, [scored]);
  const histMax = Math.max(1, ...scoreHist);
  const topDisks = useMemo(
    () =>
      [...scored]
        .sort((a, b) => b.score - a.score || b.disk.createdAt - a.disk.createdAt)
        .slice(0, 5),
    [scored],
  );
  const { totalLines, validLines } = useMemo(() => {
    let lines = 0;
    let vLines = 0;
    for (const disk of disks) {
      const hits = computeHits(disk.substats, valid);
      lines += hits.lines;
      vLines += hits.validLines;
    }
    return { totalLines: lines, validLines: vLines };
  }, [disks, valid]);
  const validRate = totalLines > 0 ? Math.round((validLines / totalLines) * 100) : 0;

  const recent30 = useMemo(() => {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return disks.filter((d) => d.createdAt >= cutoff).length;
  }, [disks]);

  const presetCharacterCount = useMemo(
    () => new Set(presets.map((p) => p.characterId)).size,
    [presets],
  );

  // 슬롯별 분포
  const slotRows = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6].map(
        (slot) => [`${slot}번 디스크`, disks.filter((d) => d.slot === slot).length] as [string, number],
      ),
    [disks],
  );
  const maxSlot = Math.max(1, ...slotRows.map((r) => r[1]));

  // 세트별 분포
  const setRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of disks) {
      const key = d.setId ? setEffectLabel(d.setId) : '미지정';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
  }, [disks]);
  const maxSet = Math.max(1, ...setRows.map((r) => r[1]));

  // 주옵션별 분포
  const mainRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of disks) {
      const key = mainStatLabel(d.mainStat);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
  }, [disks]);
  const maxMain = Math.max(1, ...mainRows.map((r) => r[1]));

  // 등록 방식 분포
  const sourceRows = useMemo(
    () =>
      SOURCE_ORDER.map(
        (source) => [SOURCE_LABEL[source], disks.filter((d) => d.source === source).length] as [string, number],
      ).filter((row) => row[1] > 0),
    [disks],
  );
  const maxSource = Math.max(1, ...sourceRows.map((r) => r[1]));

  // 부옵션 통계
  const substatRows = useMemo(() => {
    const rows = SUBSTATS.map((meta) => ({
      id: meta.id,
      label: meta.label,
      lines: 0,
      rolls: 0,
      valid: valid.includes(meta.id),
    }));
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const disk of disks) {
      for (const sub of disk.substats) {
        const row = byId.get(sub.id);
        if (!row) continue;
        row.lines += 1;
        row.rolls += sub.rolls;
      }
    }
    return rows.sort((a, b) => b.lines + b.rolls - (a.lines + a.rolls) || a.label.localeCompare(b.label, 'ko'));
  }, [disks, valid]);
  const maxSubstat = Math.max(1, ...substatRows.map((row) => row.lines + row.rolls));

  // 프리셋 캐릭터·엔진 분포
  const presetCharRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of presets) {
      const name = characterById(p.characterId)?.name ?? p.characterId;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
  }, [presets]);
  const maxPresetChar = Math.max(1, ...presetCharRows.map((r) => r[1]));

  const engineRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of presets) {
      const name = p.build.engineId ? engineFor(p.build.engineId)?.name ?? p.build.engineId : '엔진 없음';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
  }, [presets]);
  const maxEngine = Math.max(1, ...engineRows.map((r) => r[1]));

  // 프리셋 목록 (최근 수정순)
  const presetRows = useMemo(
    () =>
      [...presets]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((p) => {
          const sets = deriveSets(p.build.disks ?? []);
          const set4 = sets.set4Id ? setEffectLabel(sets.set4Id) : null;
          const set2 = sets.set2Ids.map(setEffectLabel);
          const score = (p.build.disks ?? []).reduce(
            (sum, d) => sum + (d ? computeHits(d.substats ?? [], p.valid).hits : 0),
            0,
          );
          return { preset: p, set4, set2, score };
        }),
    [presets],
  );

  // 파티 목록
  const partyRows = useMemo(
    () =>
      parties.map((party) => ({
        party,
        members: party.presetIds.map((id) => {
          if (!id) return null;
          const preset = presets.find((p) => p.id === id);
          return preset ? presetDisplayName(preset, presets) : null;
        }),
      })),
    [parties, presets],
  );

  // 최근 활동
  const events = useMemo(() => {
    const list: { at: number; label: string }[] = [];
    for (const d of disks) {
      list.push({
        at: d.createdAt,
        label: `디스크 등록 · ${d.setId ? setEffectLabel(d.setId) : d.name ?? '이름 없는 디스크'} [${d.slot}]`,
      });
    }
    for (const p of presets) {
      list.push({ at: p.updatedAt, label: `프리셋 수정 · ${presetDisplayName(p, presets)}` });
      if (p.createdAt !== p.updatedAt) {
        list.push({ at: p.createdAt, label: `프리셋 생성 · ${presetDisplayName(p, presets)}` });
      }
    }
    for (const p of parties) {
      list.push({ at: p.updatedAt, label: `파티 수정 · ${p.name}` });
    }
    return list.sort((a, b) => b.at - a.at).slice(0, 8);
  }, [disks, presets, parties]);

  return (
    <div className="stack">
      <Card title="요약" subtitle="저장된 디스크와 프리셋을 한눈에 봅니다. (읽기 전용)">
        <div className="stat-grid">
          <div className="stat">
            <div className="stat-label">마이 디스크</div>
            <div className="stat-value">{disks.length}</div>
            <div className="stat-sub small muted">최근 30일 +{recent30}개</div>
          </div>
          <div className="stat">
            <div className="stat-label">저장된 프리셋</div>
            <div className="stat-value">{presets.length}</div>
            <div className="stat-sub small muted">캐릭터 {presetCharacterCount}명</div>
          </div>
          <div className="stat">
            <div className="stat-label">나의 파티</div>
            <div className="stat-value">{parties.length}</div>
          </div>
          <div className="stat">
            <div className="stat-label">평균 디스크 점수</div>
            <div className="stat-value">{disks.length ? avgScore.toFixed(1) : '-'}</div>
            <div className="stat-sub small muted">유효 부옵션 기준</div>
          </div>
          <div className="stat">
            <div className="stat-label">최고 디스크 점수</div>
            <div className="stat-value">{bestEntry ? bestEntry.score : '-'}</div>
            <div className="stat-sub small muted">
              {bestEntry
                ? `${bestEntry.disk.setId ? setEffectLabel(bestEntry.disk.setId) : '이름 없는 디스크'} [${bestEntry.disk.slot}]`
                : '디스크 없음'}
            </div>
          </div>
          <div className="stat">
            <div className="stat-label">마지막 저장</div>
            <div className="stat-value" style={{ fontSize: 14 }}>
              {lastSavedAt ? formatDate(lastSavedAt) : '-'}
            </div>
          </div>
        </div>
      </Card>

      <Card
        title="디스크 점수"
        subtitle="프리셋에서 고른 유효 부옵션 기준입니다. 점수 = 유효 부옵션 줄 수 + 유효 부옵션 강화 횟수."
      >
        {disks.length === 0 ? (
          <EmptyState title="저장된 디스크가 없습니다" text="디스크 읽기로 첫 디스크를 추가하세요." />
        ) : (
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className="small muted">기준 유효 부옵션</span>
              {SUBSTATS.filter((s) => valid.includes(s.id)).map((s) => (
                <span key={s.id} className="chip chip-ok tiny">
                  {s.label}
                </span>
              ))}
              <span className="small muted" style={{ marginLeft: 'auto' }}>
                유효 줄 비율 {validRate}%
              </span>
            </div>
            <div className="score-hist" role="img" aria-label="디스크 점수 분포">
              {scoreHist.map((count, score) => (
                <div className="score-hist-col" key={score}>
                  <span className="score-hist-count">{count}</span>
                  <div className="score-hist-bar">
                    <div
                      className="score-hist-fill"
                      style={{ height: `${(count / histMax) * 100}%`, minHeight: count > 0 ? 2 : 0 }}
                    />
                  </div>
                  <span className="score-hist-label">{score}점</span>
                </div>
              ))}
            </div>
            <div>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-dim)' }}>
                점수 높은 디스크
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {topDisks.map(({ disk, score }) => (
                  <div className="list-item" key={disk.id}>
                    <div className="row-between" style={{ gap: 8 }}>
                      <b>
                        {disk.setId ? setEffectLabel(disk.setId) : disk.name ?? '이름 없는 디스크'}[{disk.slot}]
                      </b>
                      <span className="chip chip-ok tiny">점수 {score}</span>
                    </div>
                    <div className="small muted" style={{ marginTop: 3 }}>
                      주옵션 {mainStatLabel(disk.mainStat)} · {formatDate(disk.createdAt)} 등록
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="history-two-col">
        <Card title="슬롯별 분포" subtitle="번호마다 보유한 마이 디스크 수입니다.">
          {disks.length === 0 ? (
            <EmptyState title="저장된 디스크가 없습니다" text="디스크 읽기로 첫 디스크를 추가하세요." />
          ) : (
            <DistList rows={slotRows} max={maxSlot} unit="개" />
          )}
        </Card>
        <Card title="세트별 분포" subtitle="마이 디스크의 세트 구성입니다.">
          {setRows.length === 0 ? (
            <EmptyState title="저장된 디스크가 없습니다" text="디스크 읽기로 첫 디스크를 추가하세요." />
          ) : (
            <DistList rows={setRows} max={maxSet} unit="개" />
          )}
        </Card>
      </div>

      <div className="history-two-col">
        <Card title="주옵션별 분포" subtitle="마이 디스크의 주옵션 구성입니다.">
          {mainRows.length === 0 ? (
            <EmptyState title="저장된 디스크가 없습니다" text="디스크 읽기로 첫 디스크를 추가하세요." />
          ) : (
            <div className="chip-row">
              {mainRows.map(([name, count]) => (
                <span
                  key={name}
                  className="chip"
                  style={{
                    background: `color-mix(in srgb, var(--accent) ${Math.round((count / maxMain) * 30) + 8}%, var(--surface-2))`,
                  }}
                >
                  {name} · {count}개
                </span>
              ))}
            </div>
          )}
        </Card>
        <Card title="등록 방식" subtitle="마이 디스크를 등록한 방법입니다.">
          {sourceRows.length === 0 ? (
            <EmptyState title="저장된 디스크가 없습니다" text="디스크 읽기로 첫 디스크를 추가하세요." />
          ) : (
            <DistList rows={sourceRows} max={maxSource} unit="개" />
          )}
        </Card>
      </div>

      <Card title="부옵션 통계" subtitle="마이 디스크 전체에서 부옵션이 나온 줄 수와 강화 횟수 합계입니다.">
        {disks.length === 0 ? (
          <EmptyState title="저장된 디스크가 없습니다" text="디스크 읽기로 첫 디스크를 추가하세요." />
        ) : (
          <div className="dist-list">
            {substatRows.map((row) => {
              const total = row.lines + row.rolls;
              return (
                <div className="dist-row" key={row.id}>
                  <div className="dist-row-head">
                    <span className="dist-name">
                      {row.label}{' '}
                      {row.valid ? <span className="chip chip-ok tiny">유효</span> : null}
                    </span>
                    <span className="dist-count">
                      {row.lines}줄 · 강화 {row.rolls}회
                    </span>
                  </div>
                  <div className="dist-track">
                    <div className="dist-fill" style={{ width: `${(total / maxSubstat) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="프리셋 통계" subtitle="저장된 프리셋의 캐릭터·엔진 구성입니다.">
        {presets.length === 0 ? (
          <EmptyState title="저장된 프리셋이 없습니다" text="프리셋 탭에서 첫 프리셋을 저장하세요." />
        ) : (
          <div className="stack">
            <div>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-dim)' }}>
                캐릭터별 프리셋
              </div>
              <DistList rows={presetCharRows} max={maxPresetChar} unit="개" />
            </div>
            <div>
              <div className="small" style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-dim)' }}>
                엔진별 프리셋
              </div>
              <DistList rows={engineRows} max={maxEngine} unit="개" />
            </div>
          </div>
        )}
      </Card>

      {presetRows.length > 0 ? (
        <DetailsToggle label={`저장된 프리셋 보기 (${presetRows.length}개)`} defaultOpen={false}>
          <div className="stack">
            {presetRows.map(({ preset, set4, set2, score }) => {
              const character = characterById(preset.characterId);
              return (
                <div className="list-item" key={preset.id}>
                  <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0 }}>
                      <b>{presetDisplayName(preset, presets)}</b>
                      <span className="small muted" style={{ marginLeft: 6 }}>
                        {character?.name ?? preset.characterId}
                      </span>
                    </div>
                    <span className="chip chip-ok tiny">점수 {score}</span>
                  </div>
                  <div className="chip-row" style={{ marginTop: 6 }}>
                    {set4 ? <span className="chip chip-ok tiny">4세트 · {set4}</span> : null}
                    {set2.map((name) => (
                      <span key={name} className="chip tiny">
                        2세트 · {name}
                      </span>
                    ))}
                    {set4 === null && set2.length === 0 ? <span className="chip tiny">세트 없음</span> : null}
                  </div>
                  <div className="small muted" style={{ marginTop: 6 }}>
                    수정 {formatDateTime(preset.updatedAt)} · 생성 {formatDate(preset.createdAt)}
                  </div>
                </div>
              );
            })}
          </div>
        </DetailsToggle>
      ) : null}

      {partyRows.length > 0 ? (
        <Card title="나의 파티" subtitle="저장된 파티와 편성입니다.">
          <div className="stack">
            {partyRows.map(({ party, members }) => (
              <div className="list-item" key={party.id}>
                <div className="row-between" style={{ gap: 8 }}>
                  <b>{party.name}</b>
                  <span className="small muted">{formatDate(party.updatedAt)} 수정</span>
                </div>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {members.map((name, index) => (
                    <span key={index} className={`chip tiny ${name ? '' : 'chip-warn'}`}>
                      {name ?? '빈 자리'}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card title="최근 활동" subtitle="최근에 등록·수정한 기록입니다.">
        {events.length === 0 ? (
          <EmptyState title="아직 기록이 없습니다" text="디스크를 등록하거나 프리셋을 저장하면 여기에 표시됩니다." />
        ) : (
          <div className="stack" style={{ gap: 6 }}>
            {events.map((event, index) => (
              <div className="list-item" key={`${event.at}-${index}`}>
                <div className="row-between" style={{ gap: 8 }}>
                  <span>{event.label}</span>
                  <span className="small muted" style={{ whiteSpace: 'nowrap' }}>
                    {formatDateTime(event.at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
