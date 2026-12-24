import React, { useState } from 'react';
import { Button, Card, Chip, EmptyState, Field } from '../components/ui';
import { characterById, newId, presetDisplayName, type Account, type AccountPreset } from '../lib/account';
import { getCharacterImage } from '../lib/images';
import { createPartyShareToken, importPartyShareToken } from '../lib/share';
import { useToast } from '../lib/toast';
import type { Party } from '../lib/types';

export default function MyPartyTab({
  account,
  onChange,
  onNavigate,
}: {
  account: Account;
  onChange: (patch: Partial<Account>) => void;
  onNavigate?: (tab: string) => void;
}) {
  const [name, setName] = useState('');
  const [slots, setSlots] = useState<(string | null)[]>([null, null, null]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [shareText, setShareText] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const toast = useToast();

  const presetName = (id: string | null) => {
    if (!id) return '비어 있음';
    const p = account.presets.find((x) => x.id === id);
    if (!p) return '없는 프리셋';
    return presetDisplayName(p, account.presets);
  };

  const createParty = () => {
    if (!slots.some((s) => s)) {
      toast.show('최소 1명의 프리셋을 선택하세요.', 'warn');
      return;
    }
    const now = Date.now();
    const party: Party = {
      id: newId('party'),
      name: name.trim() || `파티 ${account.parties.length + 1}`,
      presetIds: [...slots],
      createdAt: now,
      updatedAt: now,
    };
    onChange({ parties: [...account.parties, party] });
    setName('');
    setSlots([null, null, null]);
  };

  const deleteParty = (party: Party) => {
    if (!window.confirm(`"${party.name}" 파티를 삭제할까요?`)) return;
    onChange({ parties: account.parties.filter((p) => p.id !== party.id) });
  };

  const duplicateParty = (party: Party) => {
    const now = Date.now();
    const copy: Party = { ...party, id: newId('party'), name: `${party.name} 복사`, presetIds: [...party.presetIds], createdAt: now, updatedAt: now };
    onChange({ parties: [...account.parties, copy] });
  };

  const startRename = (party: Party) => {
    setRenameId(party.id);
    setRenameValue(party.name);
  };

  const saveRename = (party: Party) => {
    if (!renameValue.trim()) return;
    onChange({
      parties: account.parties.map((p) =>
        p.id === party.id ? { ...p, name: renameValue.trim(), updatedAt: Date.now() } : p,
      ),
    });
    setRenameId(null);
  };

  const shareParty = async (party: Party) => {
    let token = '';
    try {
      token = createPartyShareToken(account, party);
    } catch (error) {
      toast.show((error as Error).message, 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(token);
      toast.show(`'${party.name}' 공유 코드를 복사했습니다.`);
    } catch {
      setShareText(token);
      setShareOpen(true);
      toast.show('클립보드에 복사하지 못해 공유 코드 상자에 넣었습니다. 펼쳐서 직접 복사하세요.', 'error');
    }
  };

  const importSharedParty = () => {
    try {
      const imported = importPartyShareToken(account, shareText);
      onChange({ presets: imported.account.presets, parties: imported.account.parties });
      setShareText('');
      toast.show(`'${imported.party.name}' 파티와 프리셋 ${imported.presets.length}개를 가져왔습니다.`);
    } catch (error) {
      toast.show((error as Error).message, 'error');
    }
  };

  return (
    <div className="stack">
      <Card title="파티 만들기" subtitle="프리셋 3개를 한 파티로 묶습니다.">
        <div className="stack">
          <Field label="파티 이름">
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 메인 파티"
              maxLength={40}
            />
          </Field>
          {[0, 1, 2].map((i) => (
            <Field key={i} label={`${i + 1}번 자리`}>
              <select
                className="select"
                value={slots[i] ?? ''}
                onChange={(e) => {
                  const next = [...slots];
                  next[i] = e.target.value || null;
                  setSlots(next);
                }}
              >
                <option value="">비어 있음</option>
                {account.presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {presetDisplayName(p, account.presets)}
                  </option>
                ))}
              </select>
            </Field>
          ))}
          <div className="row">
            <Button variant="primary" onClick={createParty} disabled={account.presets.length === 0}>
              파티 저장
            </Button>
          {account.presets.length === 0 ? (
            <p className="field-hint" style={{ margin: 0 }}>프리셋이 없어 파티를 만들 수 없습니다.</p>
          ) : null}
          {account.parties.length >= 10 ? (
            <p className="field-hint" style={{ margin: 0 }}>파티가 많습니다. 정리를 고려하세요.</p>
          ) : null}
          </div>
        </div>
      </Card>

      <Card title="저장된 파티" subtitle={`${account.parties.length}개`}>
        <div className="stack" style={{ marginBottom: 8 }}>
          <Field label="검색">
            <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="파티 이름" />
          </Field>
          <Field label="정렬">
            <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value as 'recent' | 'name')}>
              <option value="recent">최근</option>
              <option value="name">이름</option>
            </select>
          </Field>
        </div>
        {account.parties.length === 0 ? (
          <EmptyState title="아직 저장한 파티가 없습니다." text="위에서 프리셋 3개를 묶어 저장하세요." />
        ) : (
          <div className="stack">
            {account.parties
              .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
              .sort((a, b) => (sortBy === 'name' ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt))
              .map((party) => (
              <div className="list-item" key={party.id}>
                <div className="row-between">
                  {renameId === party.id ? (
                    <input
                      className="input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename(party);
                        if (e.key === 'Escape') setRenameId(null);
                      }}
                      maxLength={40}
                      autoFocus
                    />
                  ) : (
                    <b>{party.name}</b>
                  )}
                  <div className="row party-actions" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onNavigate?.('synergy')}
                    >
                      시너지 보기
                    </Button>
                    {renameId === party.id ? (
                      <Button size="sm" variant="primary" onClick={() => saveRename(party)}>
                        저장
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => startRename(party)}>
                        이름 변경
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => duplicateParty(party)}>
                      복제
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void shareParty(party)}>
                      공유
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => deleteParty(party)}>
                      삭제
                    </Button>
                  </div>
                </div>
                <div className="row" style={{ marginTop: 6, flexWrap: 'wrap', gap: 6 }}>
                  {party.presetIds.map((id, i) => {
                    const p = id ? account.presets.find((x) => x.id === id) : null;
                    const c = p ? characterById(p.characterId) : null;
                    const image = c ? getCharacterImage(c.id) : undefined;
                    return (
                      <div
                        key={i}
                        className="row"
                        style={{
                          gap: 6,
                          alignItems: 'center',
                          padding: '4px 8px',
                          border: '1px solid var(--border, #e5e7eb)',
                          borderRadius: 8,
                          background: 'var(--surface, #fff)',
                        }}
                      >
                        <div className="pick-thumb small-thumb">
                          {image ? <img src={image} alt="" /> : <span>?</span>}
                        </div>
                        <span className="small">
                          {i + 1}번 · {presetName(id)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  멤버 {party.presetIds.filter(Boolean).length}명 · 수정 {new Date(party.updatedAt).toLocaleDateString('ko-KR')}
                </p>
              </div>
            ))}
          </div>
        )}
        <details
          className="calc-advanced"
          open={shareOpen}
          onToggle={(event) => setShareOpen(event.currentTarget.open)}
          style={{ marginTop: 10 }}
        >
          <summary>
            <span>공유 코드로 파티 가져오기</span>
            <small>파티와 멤버 프리셋을 함께 추가</small>
          </summary>
          <div className="stack">
            <p className="field-hint" style={{ margin: 0 }}>
              파티를 공유하려면 각 파티의 '공유' 버튼을 누르세요. 받은 코드를 아래에 붙여 넣으면 파티와
              멤버 프리셋을 새로 추가합니다. 기존 파티와 프리셋은 그대로 남습니다.
            </p>
            <Field label="파티 공유 코드">
              <textarea
                className="input share-code-input"
                rows={3}
                value={shareText}
                onChange={(event) => setShareText(event.target.value)}
                placeholder="DISKI-SHARE-1...."
              />
            </Field>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="sm"
                onClick={importSharedParty}
                disabled={!shareText.trim()}
              >
                공유 코드 가져오기
              </Button>
              {shareText ? (
                <Button variant="danger" size="sm" onClick={() => setShareText('')}>
                  지우기
                </Button>
              ) : null}
            </div>
          </div>
        </details>
      </Card>
    </div>
  );
}
