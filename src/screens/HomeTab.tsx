import React from 'react';
import type { ComponentType } from 'react';
import { Button } from '../components/ui';
import { characterById, deriveSets, presetDisplayName, type Account } from '../lib/account';
import { setEffectLabel } from '../lib/build';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { mainStatLabel } from '../lib/defs';
import {
  PresetIcon,
  EnhanceIcon,
  CompareIcon,
  CalcIcon,
} from '../components/TabIcons';

type HomeTabId = 'preset' | 'disks' | 'enhance' | 'compare' | 'calc' | 'settings';

const ACTIONS: {
  tab: HomeTabId;
  Icon: ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  tone: 'mint' | 'blue' | 'violet' | 'amber';
}[] = [
  { tab: 'enhance', Icon: EnhanceIcon, title: '강화 확률', desc: '성공 확률과 기대 명중 계산', tone: 'amber' },
  { tab: 'preset', Icon: PresetIcon, title: '프리셋', desc: '캐릭터별 디스크 6칸 구성', tone: 'blue' },
  { tab: 'compare', Icon: CompareIcon, title: '피해 비교 및 추천', desc: '교체 효과 비교 · 최적 조합 찾기', tone: 'violet' },
  { tab: 'calc', Icon: CalcIcon, title: '피해 계산기', desc: '강공·명파·단조·이상 · 이상계수 도우미', tone: 'mint' },
];

function formatDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('ko-KR');
  } catch {
    return '-';
  }
}

/** 마이 디스크와 같은 세트 이름을 쓴다. 저장된 name(가져온 이름)은 표시에 쓰지 않는다. */
const SET_NAMES = new Map<string, string>(DISC_SET_EFFECTS.map((entry) => [entry.id, entry.name]));

export default function HomeTab({
  account,
  onNavigate,
}: {
  account: Account;
  onNavigate: (tab: HomeTabId) => void;
}) {
  const recentPresets = [...account.presets].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
  const recentDisks = [...account.myDisks].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  const hasRecent = recentPresets.length > 0 || recentDisks.length > 0;

  return (
    <div className="stack hub">
      <section className="hub-hero">
        <div className="hub-hero-text">
          <span className="hub-eyebrow">ZZZ 3.4~3.5</span>
          <h1 className="hub-title">
            디스크 <em>계산기</em>
          </h1>
          <p className="hub-sub">디스크를 읽고, 강화 확률과 피해 차이를 바로 계산합니다.</p>
          <div className="row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
            <Button variant="primary" onClick={() => onNavigate('disks')}>
              디스크 읽기
            </Button>
            <Button variant="ghost" onClick={() => onNavigate('preset')}>
              직접 입력
            </Button>
            {account.settings.simpleMode ? (
              <Button variant="ghost" onClick={() => onNavigate('settings')}>
                설정
              </Button>
            ) : null}
          </div>
        </div>
        <div className="hub-stats">
          <button type="button" className="hub-stat" onClick={() => onNavigate('disks')} aria-label={`마이 디스크 ${account.myDisks.length}개`}>
            <b>{account.myDisks.length}</b>
            <span>마이 디스크</span>
          </button>
          <button type="button" className="hub-stat" onClick={() => onNavigate('preset')} aria-label={`저장된 프리셋 ${account.presets.length}개`}>
            <b>{account.presets.length}</b>
            <span>저장된 프리셋</span>
          </button>
        </div>
      </section>

      <section className="hub-actions" aria-label="빠른 시작" style={{ marginTop: 2 }}>
        {ACTIONS.filter((action) => !(account.settings.simpleMode && action.tab === 'enhance')).map((action) => (
          <button
            key={action.tab}
            type="button"
            className={`hub-action hub-${action.tone}`}
            onClick={() => onNavigate(action.tab)}
          >
            <span className="hub-action-icon" aria-hidden="true">
              <action.Icon />
            </span>
            <span className="hub-action-body">
              <b>{action.title}</b>
              <small>{action.desc}</small>
            </span>
            <span className="hub-action-arrow" aria-hidden="true">
              →
            </span>
          </button>
        ))}
      </section>

      {hasRecent ? (
        <section className="hub-recent" aria-label="최근 기록">
          {recentPresets.length > 0 ? (
            <div className="hub-card hub-recent-card">
              <div className="hub-recent-head">
                <b>최근 프리셋</b>
                <button type="button" className="hub-recent-more" onClick={() => onNavigate('preset')}>
                  전체 보기
                </button>
              </div>
              <div className="hub-recent-list">
                {recentPresets.map((preset) => {
                  const character = characterById(preset.characterId);
                  const sets = deriveSets(preset.build.disks ?? []);
                  const setText = sets.set4Id
                    ? `4세트 · ${setEffectLabel(sets.set4Id)}`
                    : sets.set2Ids.length > 0
                      ? sets.set2Ids.map((id) => setEffectLabel(id)).join(' · ')
                      : '세트 없음';
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className="hub-recent-row"
                      onClick={() => onNavigate('preset')}
                    >
                      <span className="hub-recent-main">
                        <b>{presetDisplayName(preset, account.presets)}</b>
                        <span>
                          {character?.name ?? preset.characterId} · {setText}
                        </span>
                      </span>
                      <span className="hub-recent-date">{formatDate(preset.updatedAt)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {recentDisks.length > 0 ? (
            <div className="hub-card hub-recent-card">
              <div className="hub-recent-head">
                <b>최근 디스크</b>
                <button type="button" className="hub-recent-more" onClick={() => onNavigate('disks')}>
                  전체 보기
                </button>
              </div>
              <div className="hub-recent-list">
                {recentDisks.map((disk) => {
                  const setName = disk.setId ? SET_NAMES.get(disk.setId) ?? null : null;
                  return (
                    <button
                      key={disk.id}
                      type="button"
                      className="hub-recent-row"
                      onClick={() => onNavigate('disks')}
                    >
                      <span className="hub-recent-main">
                        <b>
                          {setName ?? '세트 없음'}[{disk.slot}]
                        </b>
                        <span>
                          {mainStatLabel(disk.mainStat)} · +{disk.level}
                        </span>
                      </span>
                      <span className="hub-recent-date">{formatDate(disk.createdAt)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
