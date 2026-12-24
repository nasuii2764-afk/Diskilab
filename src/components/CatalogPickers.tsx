import React, { useEffect, useMemo, useState } from 'react';
import { Button, Chip, Field, Modal } from './ui';
import { ENGINE_BASE_STATS } from '../lib/data/engineBaseStats';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { applyEngineToBase } from '../lib/nanoka';
import type { NanokaEngineBase } from '../lib/nanoka';
import { getCharacterImage, getDiscSetImage } from '../lib/images';
import { engineIconUrl, engineRank } from '../lib/data/engineImages';
import {
  CATALOG_NOTE,
  CHARACTER_ELEMENTS,
  CHARACTER_FACTIONS,
  CHARACTER_ROLES,
  filterCharacters,
  filterSets,
  type CharacterCatalogEntry,
  type SetCatalogEntry,
} from '../lib/catalog';

function stripColorTags(s: string): string {
  return s.replace(/<color=[^>]*>/gi, '').replace(/<\/color>/gi, '');
}

function CatalogBanner() {
  return (
    <div className="hint-box" style={{ margin: 0 }}>
      {CATALOG_NOTE}
    </div>
  );
}

export function CharacterCatalogPicker({
  open,
  onClose,
  onPick,
  recentIds = [],
}: {
  open: boolean;
  onClose: () => void;
  onPick: (entry: CharacterCatalogEntry) => void | Promise<void>;
  /** 최근에 고른 캐릭터. 해당 캐릭터를 목록 맨 위에 둔다. */
  recentIds?: string[];
}) {
  const [query, setQuery] = useState('');
  const [element, setElement] = useState('전체');
  const [role, setRole] = useState('전체');
  const [faction, setFaction] = useState('전체');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setElement('전체');
    setRole('전체');
    setFaction('전체');
  }, [open]);

  const list = useMemo(() => {
    const filtered = filterCharacters({ query, element, role, faction });
    if (recentIds.length === 0) return filtered;
    const rank = (id: string) => {
      const i = recentIds.indexOf(id);
      return i < 0 ? recentIds.length : i;
    };
    return [...filtered].sort((a, b) => rank(a.id) - rank(b.id));
  }, [query, element, role, faction, recentIds]);

  return (
    <Modal
      open={open}
      title="캐릭터 목록에서 선택"
      onClose={onClose}
      wide
      footer={
        <Button variant="ghost" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="stack">
        <CatalogBanner />
        <Field label="검색" hint="이름·영문 별칭으로 찾을 수 있습니다.">
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 미야비, Miyabi"
            aria-label="캐릭터 목록 검색"
            autoFocus
          />
        </Field>

        <div className="chip-row" aria-label="속성 필터">
          {['전체', ...CHARACTER_ELEMENTS].map((v) => (
            <Chip key={v} active={element === v} onClick={() => setElement(v)}>
              {v}
            </Chip>
          ))}
        </div>

        <div className="grid grid-2">
          <Field label="특기">
            <select className="select" value={role} onChange={(e) => setRole(e.target.value)} aria-label="캐릭터 특기 필터">
              <option value="전체">전체</option>
              {CHARACTER_ROLES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="진영">
            <select className="select" value={faction} onChange={(e) => setFaction(e.target.value)} aria-label="캐릭터 진영 필터">
              <option value="전체">전체</option>
              {CHARACTER_FACTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="row-between">
          <span className="small muted">검색 결과 {list.length}명</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setQuery('');
              setElement('전체');
              setRole('전체');
              setFaction('전체');
            }}
          >
            필터 초기화
          </Button>
        </div>

        {list.length === 0 ? (
          <p className="field-hint">조건에 맞는 캐릭터가 없습니다. 검색어를 줄이거나 목록 밖 이름을 직접 입력하세요.</p>
        ) : (
          <div className="grid grid-2">
            {list.map((c) => (
              <button
                key={c.id}
                type="button"
                className="list-item"
                style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                onClick={() => {
                  onPick(c);
                  onClose();
                }}
              >
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <div className="pick-thumb small-thumb">
                    {getCharacterImage(c.id) ? <img src={getCharacterImage(c.id)} alt="" loading="lazy" /> : <span>?</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row-between">
                      <strong>{c.name}</strong>
                      <span className="chip tiny">{c.role}</span>
                    </div>
                    <div className="chip-row" style={{ marginTop: 6 }}>
                      <span className="chip">{c.element}</span>
                      <span className="chip">{c.faction}</span>
                      {c.beta ? <span className="chip chip-warn">베타 · 미출시</span> : null}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function SetCatalogPicker({
  open,
  onClose,
  onPick,
  existingNames = [],
  recommendedFour = [],
  recommendedTwo = [],
}: {
  open: boolean;
  onClose: () => void;
  onPick: (entry: SetCatalogEntry) => void;
  existingNames?: string[];
  recommendedFour?: string[];
  recommendedTwo?: string[];
}) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('전체');
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setTag('전체');
  }, [open]);
  const list = useMemo(() => filterSets({ query, tag }), [query, tag]);
  const existing = useMemo(() => new Set(existingNames.map((n) => n.trim().toLowerCase())), [existingNames]);
  const effectByName = useMemo(
    () => new Map(DISC_SET_EFFECTS.map((effect) => [effect.name, effect])),
    [],
  );

  return (
    <Modal
      open={open}
      title="디스크 세트 목록에서 선택"
      onClose={onClose}
      wide
      footer={
        <Button variant="ghost" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="stack">
        <CatalogBanner />
        <Field label="검색" hint="이름·영문 별칭으로 찾을 수 있습니다.">
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 딱따구리, Woodpecker"
            aria-label="세트 목록 검색"
            autoFocus
          />
        </Field>

        <div className="chip-row" aria-label="세트 태그 필터">
          {['전체', '공격', '치명', '이상', '생존', '관통', '에너지', '기타'].map((v) => (
            <Chip key={v} active={tag === v} onClick={() => setTag(v)}>
              {v}
            </Chip>
          ))}
        </div>

        <div className="row-between">
          <span className="small muted">검색 결과 {list.length}종</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setQuery('');
              setTag('전체');
            }}
          >
            필터 초기화
          </Button>
        </div>

        {list.length === 0 ? (
          <p className="field-hint">조건에 맞는 세트가 없습니다. 검색어를 줄이거나 세트 이름을 직접 입력하세요.</p>
        ) : (
          <div className="stack">
            {(() => {
              const isRec4 = (name: string) => recommendedFour.some((n) => n.toLowerCase() === name.toLowerCase());
              const isRec2 = (name: string) => recommendedTwo.some((n) => n.toLowerCase() === name.toLowerCase());
              const rec4Items = list.filter((s) => isRec4(s.name));
              const rec2Items = list.filter((s) => isRec2(s.name) && !isRec4(s.name));
              const restItems = list.filter((s) => !isRec4(s.name) && !isRec2(s.name));
              const renderItem = (s: SetCatalogEntry, badge: string | null) => (
                <button
                  key={s.id}
                  type="button"
                  className="list-item"
                  style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                  onClick={() => {
                    onPick(s);
                    onClose();
                  }}
                >
                  <div className="row" style={{ alignItems: 'flex-start' }}>
                    <div className="pick-thumb small-thumb">
                      {getDiscSetImage(s.name) ? <img src={getDiscSetImage(s.name)} alt="" loading="lazy" /> : <span>?</span>}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="row-between">
                        <strong>{s.name}</strong>
                        {badge ? <span className="chip chip-ok tiny">{badge}</span> : null}
                        {existing.has(s.name.toLowerCase()) ? <span className="chip chip-ok tiny">등록됨</span> : null}
                        {s.beta ? <span className="chip chip-warn tiny">베타 · 미출시</span> : null}
                      </div>
                      <div className="chip-row" style={{ marginTop: 6 }}>
                        {s.tags.map((t) => (
                          <span className="chip" key={t}>
                            {t}
                          </span>
                        ))}
                        <span className="chip chip-est tiny">태그 추정</span>
                      </div>
                      {effectByName.get(s.name) ? (
                        <div className="small muted" style={{ marginTop: 6 }}>
                          <div>2세트: {stripColorTags(effectByName.get(s.name)?.twoPiece ?? '')}</div>
                          <div style={{ marginTop: 2 }}>4세트: {stripColorTags(effectByName.get(s.name)?.fourPieceCondition ?? effectByName.get(s.name)?.fourPiece ?? '')}</div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
              return (
                <>
                  {rec4Items.length > 0 ? (
                    <div className="stack">
                      <div className="small muted" style={{ fontWeight: 600 }}>추천 (4세트)</div>
                      <div className="grid grid-2">{rec4Items.map((s) => renderItem(s, '추천 · 4세트'))}</div>
                    </div>
                  ) : null}
                  {rec2Items.length > 0 ? (
                    <div className="stack">
                      <div className="small muted" style={{ fontWeight: 600 }}>추천 (2세트)</div>
                      <div className="grid grid-2">{rec2Items.map((s) => renderItem(s, '추천 · 2세트'))}</div>
                    </div>
                  ) : null}
                  {restItems.length > 0 ? (
                    <div className="grid grid-2">{restItems.map((s) => renderItem(s, null))}</div>
                  ) : null}
                </>
              );
            })()}
          </div>
        )}

        <p className="field-hint" style={{ margin: 0 }}>
          목록에 없는 세트도 직접 입력할 수 있습니다. 카탈로그에서 고른 세트는 내 세트 목록에 이름·태그만 등록되며,
          세트 효과 수치는 저장되지 않습니다.
        </p>
      </div>
    </Modal>
  );
}

// 엔진 보조 스탯의 게임 표기(영문)를 화면에 보여 줄 한국어 이름으로 바꾼다.
const ENGINE_STAT_KO: Record<string, string> = {
  ATK: '공격력',
  HP: 'HP',
  DEF: '방어력',
  Impact: '충격력',
  'CRIT Rate': '치명타 확률',
  'CRIT DMG': '치명타 피해',
  'PEN Ratio': '관통률',
  'Energy Regen': '에너지 자동 회복',
  'Anomaly Mastery': '이상 장악력',
  'Anomaly Proficiency': '이상 마스터리',
};
const engineStatLabel = (name: string) => ENGINE_STAT_KO[name] ?? name;

export function EngineCatalogPicker({
  open,
  onClose,
  onPick,
  signatureEngineId,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (engine: NanokaEngineBase) => void | Promise<void>;
  /** 캐릭터 전용 엔진. 목록 맨 위에 고정한다. */
  signatureEngineId?: string;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
  }, [open]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = ENGINE_BASE_STATS.filter((item) => {
      // B급 엔진은 고를 수 없다. 전용 엔진은 등급 정보가 없어도 남긴다.
      if (item.id !== signatureEngineId && engineRank(item.id) > 0 && engineRank(item.id) < 3) return false;
      return q
        ? item.name.toLowerCase().includes(q) ||
            item.secondary.name.toLowerCase().includes(q) ||
            engineStatLabel(item.secondary.name).toLowerCase().includes(q)
        : true;
    });
    return [...filtered].sort((a, b) => {
      if (a.id === signatureEngineId) return -1;
      if (b.id === signatureEngineId) return 1;
      return a.name.localeCompare(b.name, 'ko');
    });
  }, [query, signatureEngineId]);

  return (
    <Modal open={open} title="엔진 목록에서 선택" onClose={onClose} wide>
      <div className="stack">
        <Field label="검색" hint="엔진 이름 또는 보조 스탯으로 찾을 수 있습니다.">
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 딥씨, 치명타 확률"
            aria-label="엔진 목록 검색"
            autoFocus
          />
        </Field>
        <div className="grid grid-2">
          {list.map((item) => (
            <button
              key={item.id}
              type="button"
              className="list-item"
              style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
              onClick={() => {
                onPick(item);
                onClose();
              }}
            >
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="pick-thumb small-thumb">
                  {engineIconUrl(item.id) ? <img src={engineIconUrl(item.id)} alt="" loading="lazy" /> : <span>?</span>}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-between">
                    <strong>
                      {item.name}{' '}
                      {item.id === signatureEngineId ? <span className="chip tiny chip-ok">전용</span> : null}
                      {item.beta ? <span className="chip chip-warn tiny">베타 · 미출시</span> : null}
                    </strong>
                    <span className="chip tiny">
                      {item.baseStat === 'def' ? '기본 방어력' : '기본 공격력'} {item.baseAtk}
                    </span>
                  </div>
                  <div className="chip-row" style={{ marginTop: 6 }}>
                    <span className="chip">{engineStatLabel(item.secondary.name)}</span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
