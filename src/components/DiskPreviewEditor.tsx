import React from 'react';
import { Button, Field, Stepper } from './ui';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { SLOT_MAIN_STATS, SUBSTATS, mainStatLabel, substatMeta } from '../lib/defs';
import { normalizeDisk } from '../lib/build';
import { getDiscSetImage } from '../lib/images';
import type { DiskState, MainStatId, SubstatId } from '../lib/types';

const LEVELS = [0, 3, 6, 9, 12, 15];
const FIXED_MAIN: Record<number, { label: string; value: number }> = {
  1: { label: 'HP', value: 2200 },
  2: { label: '공격력', value: 316 },
  3: { label: '방어력', value: 184 },
};

/**
 * OCR 인식 결과를 기존 디스크 입력 방식으로 보여 주고 고칠 수 있게 한다.
 * 세트·번호·주옵션·부옵션·강화 횟수·레벨을 모두 직접 바꿀 수 있다.
 */
/** 부옵션 실제 수치를 직접 입력하면 강화 횟수를 다시 계산한다. */
function SubstatValueInput({
  id,
  rolls,
  onChange,
}: {
  id: SubstatId;
  rolls: number;
  onChange: (rolls: number) => void;
}) {
  const meta = substatMeta(id);
  const value = Math.round(meta.roll * (rolls + 1) * 10) / 10;
  const [draft, setDraft] = React.useState(String(value));
  React.useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const typed = Number(draft.replace(',', '.'));
    if (!Number.isFinite(typed) || typed <= 0) {
      setDraft(String(value));
      return;
    }
    onChange(Math.max(0, Math.min(5, Math.round(typed / meta.roll) - 1)));
  };

  return (
    <span className="stat-input">
      <input
        className="input"
        inputMode="decimal"
        value={draft}
        aria-label={`${meta.label} 수치`}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      {meta.kind === 'percent' ? <em className="small muted">%</em> : null}
    </span>
  );
}

export default function DiskPreviewEditor({
  disk,
  onChange,
  lockLevel,
  allowSlotChange = false,
  onRequestSlotChange,
  minSubstats = 0,
  hideMeta = false,
}: {
  disk: DiskState;
  onChange: (disk: DiskState) => void;
  lockLevel?: number;
  /** 직접 설정할 때 디스크 번호를 고를 수 있게 한다. */
  allowSlotChange?: boolean;
  /** 있으면 디스크 번호 select 대신 버튼을 보여 주고, 누를 때 번호 선택 창을 연다. */
  onRequestSlotChange?: () => void;
  /** 이 수보다 적게 부옵션 줄을 줄 수 없다. 프리셋·마이 디스크는 4. */
  minSubstats?: number;
  /** 확률만 구하기: 세트·번호·주옵션 입력을 숨기고 레벨·부옵션만 고치게 한다. */
  hideMeta?: boolean;
}) {
  const setEffect = DISC_SET_EFFECTS.find((s) => s.id === disk.setId);
  const setImage = setEffect ? getDiscSetImage(setEffect.name) : undefined;
  const fixed = FIXED_MAIN[disk.slot];
  const used = new Set<string>([disk.mainStat, ...disk.substats.map((s) => s.id)]);
  const canAdd = disk.substats.length < 4 && SUBSTATS.some((s) => !used.has(s.id));

  const update = (next: Partial<DiskState>) => onChange(normalizeDisk({ ...disk, ...next }, next.slot ?? disk.slot));

  return (
    <div className="preview-disk">
      {hideMeta ? null : (
        <div className="pick-card" style={{ padding: 7 }}>
          <div className="pick-thumb small-thumb">
            {setImage ? <img src={setImage} alt="" /> : <span>?</span>}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Field label="디스크 이름(세트)">
              <select
                className="select"
                value={disk.setId ?? ''}
                onChange={(e) => update({ setId: e.target.value || null })}
                aria-label="디스크 세트"
              >
                <option value="">세트 없음</option>
                {DISC_SET_EFFECTS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      )}

      <div className={hideMeta ? 'grid' : 'grid grid-2'}>
        {hideMeta ? null : (
          <Field
            label="디스크 번호"
            hint={
              allowSlotChange
                ? onRequestSlotChange
                  ? '디스크 번호를 눌러 고릅니다.'
                  : '디스크 번호를 직접 고릅니다.'
                : '이름 옆 [번호]에서 자동으로 읽습니다.'
            }
          >
            {allowSlotChange ? (
              onRequestSlotChange ? (
                <button
                  type="button"
                  className="select"
                  style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                  onClick={onRequestSlotChange}
                  aria-label="디스크 번호"
                >
                  {disk.slot}번 디스크
                </button>
              ) : (
                <select
                  className="select"
                  value={disk.slot}
                  onChange={(e) => update({ slot: Number(e.target.value) })}
                  aria-label="디스크 번호"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}번 디스크
                    </option>
                  ))}
                </select>
              )
            ) : (
              <div className="readonly-value">{disk.slot}번 디스크</div>
            )}
          </Field>
        )}
        <Field label="레벨" hint={lockLevel != null ? `+${lockLevel}로 고정됩니다.` : undefined}>
          {lockLevel != null ? (
            <div className="readonly-value">+{lockLevel}</div>
          ) : (
            <select
              className="select"
              value={disk.level}
              onChange={(e) => update({ level: Number(e.target.value) })}
              aria-label="디스크 레벨"
            >
              {LEVELS.map((v) => (
                <option key={v} value={v}>
                  +{v}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      {hideMeta ? null : (
        <Field label="주옵션">
          {fixed ? (
            <div className="readonly-value">
              {fixed.label} {fixed.value.toLocaleString('ko-KR')}
            </div>
          ) : (
            <select
              className="select"
              value={disk.mainStat}
              onChange={(e) => update({ mainStat: e.target.value as MainStatId })}
              aria-label="디스크 주옵션"
            >
              {SLOT_MAIN_STATS[disk.slot].map((id) => (
                <option key={id} value={id}>
                  {mainStatLabel(id)}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}

      <div className="row-between">
        <strong className="small">부옵션</strong>
        <Button
          size="sm"
          variant="ghost"
          disabled={!canAdd}
          onClick={() => {
            const next = SUBSTATS.find((s) => !used.has(s.id));
            if (!next) return;
            update({ substats: [...disk.substats, { id: next.id, rolls: 0 }] });
          }}
        >
          + 추가
        </Button>
      </div>

      {disk.substats.length === 0 ? (
        <p className="field-hint">부옵션이 없으면 + 추가를 누르세요.</p>
      ) : (
        <div className="stack" style={{ gap: 6 }}>
          {disk.substats.map((sub, index) => (
            <div className="disk-sub-row" key={`${sub.id}-${index}`}>
              <select
                className="select"
                value={sub.id}
                aria-label={`${index + 1}번째 부옵션`}
                onChange={(e) =>
                  update({
                    substats: disk.substats.map((s, i) => (i === index ? { ...s, id: e.target.value as SubstatId } : s)),
                  })
                }
              >
                {SUBSTATS.filter((s) => s.id === sub.id || (!used.has(s.id) && s.id !== disk.mainStat)).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <Stepper
                ariaLabel={`${substatMeta(sub.id).label} 강화 횟수`}
                value={sub.rolls}
                min={0}
                max={5}
                onChange={(rolls) => update({ substats: disk.substats.map((s, i) => (i === index ? { ...s, rolls } : s)) })}
              />
              <SubstatValueInput
                id={sub.id}
                rolls={sub.rolls}
                onChange={(rolls) =>
                  update({ substats: disk.substats.map((s, i) => (i === index ? { ...s, rolls } : s)) })
                }
              />
              {disk.substats.length > minSubstats ? (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="부옵션 줄 삭제"
                  title="부옵션 줄 삭제"
                  onClick={() => update({ substats: disk.substats.filter((_, i) => i !== index) })}
                >
                  ×
                </button>
              ) : (
                <span className="icon-btn" aria-hidden="true" style={{ visibility: 'hidden' }}>
                  ×
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
