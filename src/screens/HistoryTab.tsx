import React, { useMemo } from 'react';
import type { Account } from '../lib/account';
import { characterById, deriveSets, presetDisplayName } from '../lib/account';
import { setEffectLabel } from '../lib/build';
import { mainStatLabel } from '../lib/defs';
import DetailsToggle from '../components/DetailsToggle';

export default function HistoryTab({ account }: { account: Account }) {
  const disks = account.myDisks;
  const presets = account.presets;
  const parties = account.parties;

  const lastSavedAt = useMemo(() => {
    const stamps = [
      ...disks.map((d) => d.createdAt),
      ...presets.map((p) => p.updatedAt),
      ...parties.map((p) => p.updatedAt),
    ];
    return stamps.length ? Math.max(...stamps) : null;
  }, [disks, presets, parties]);

  const formatDate = (ts: number) => {
    try {
      return new Date(ts).toLocaleDateString('ko-KR');
    } catch {
      return '-';
    }
  };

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

  // 프리셋 목록 (최근 수정순)
  const presetRows = useMemo(
    () =>
      [...presets]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((p) => {
          const sets = deriveSets(p.build.disks ?? []);
          const set4 = sets.set4Id ? setEffectLabel(sets.set4Id) : null;
          const set2 = sets.set2Ids.map(setEffectLabel);
          return { preset: p, set4, set2 };
        }),
    [presets],
  );

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">요약</h2>
            <p className="card-sub">저장된 디스크와 프리셋을 한눈에 봅니다. (읽기 전용)</p>
          </div>
        </div>
        <div className="card-body">
          <div className="stat-grid">
            <div className="stat">
              <div className="stat-label">마이 디스크</div>
              <div className="stat-value">{disks.length}</div>
            </div>
            <div className="stat">
              <div className="stat-label">저장된 프리셋</div>
              <div className="stat-value">{presets.length}</div>
            </div>
            <div className="stat">
              <div className="stat-label">나의 파티</div>
              <div className="stat-value">{parties.length}</div>
            </div>
            <div className="stat">
              <div className="stat-label">마지막 저장</div>
              <div className="stat-value" style={{ fontSize: 14 }}>
                {lastSavedAt ? formatDate(lastSavedAt) : '-'}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">세트별 분포</h2>
          </div>
        </div>
        <div className="card-body">
          {setRows.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-ico" aria-hidden="true">📭</div>
              <b>저장된 디스크가 없습니다</b>
              <p className="muted small">디스크 읽기로 첫 디스크를 추가하세요.</p>
            </div>
          ) : (
            <div className="dist-list">
              {setRows.map(([name, count]) => (
                <div className="dist-row" key={name}>
                  <div className="dist-row-head">
                    <span className="dist-name">{name}</span>
                    <span className="dist-count">{count}개</span>
                  </div>
                  <div className="dist-track">
                    <div className="dist-fill" style={{ width: `${(count / maxSet) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">주옵션별 분포</h2>
          </div>
        </div>
        <div className="card-body">
          {mainRows.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-ico" aria-hidden="true">📭</div>
              <b>저장된 디스크가 없습니다</b>
              <p className="muted small">디스크 읽기로 첫 디스크를 추가하세요.</p>
            </div>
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
        </div>
      </section>

      {presetRows.length > 0 ? (
        <DetailsToggle label={`저장된 프리셋 보기 (${presetRows.length}개)`} defaultOpen={false}>
          <div className="stack">
            {presetRows.map(({ preset, set4, set2 }) => {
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
                    <span className="small muted">{formatDate(preset.updatedAt)}</span>
                  </div>
                  <div className="chip-row" style={{ marginTop: 6 }}>
                    {set4 ? <span className="chip chip-ok tiny">4세트 · {set4}</span> : null}
                    {set2.map((name) => (
                      <span key={name} className="chip tiny">2세트 · {name}</span>
                    ))}
                    {set4 === null && set2.length === 0 ? <span className="chip tiny">세트 없음</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </DetailsToggle>
      ) : null}
    </div>
  );
}