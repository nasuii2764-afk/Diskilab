import { useEffect, useRef, useState } from 'react';
import { Button, Card, Chip, Field, Segment, Stat } from '../components/ui';
import { MAIN_STAT_MAX } from '../lib/damageImport';
import { SLOT_MAIN_STATS, SUBSTATS, mainStatLabel, substatMeta } from '../lib/defs';
import {
  advance,
  formatStatValue,
  mainStatValue,
  makeDisk,
  mulberry32,
  pickRandom,
  randomSetup,
  rollsUsed,
  simHits,
  simMaxRolls,
  substatPool,
  substatRows,
  type SimEvent,
} from '../lib/diskSim';
import type { DiskState, MainStatId, SubstatId } from '../lib/types';

const DEFAULT_VALID: SubstatId[] = ['critRate', 'critDmg', 'atkPct', 'atkFlat'];
const LEVELS = [0, 3, 6, 9, 12, 15];

/** 디스크 시뮬레이션 — 디스크를 뽑고 +15까지 굴려 본다. 저장하지 않는 연습장이다. */
export default function SimulationTab({ initialValid }: { initialValid?: SubstatId[] }) {
  const [slot, setSlot] = useState<'random' | number>('random');
  const [mainStat, setMainStat] = useState<'random' | MainStatId>('random');
  const [lines, setLines] = useState<3 | 4>(4);
  const [startLevel, setStartLevel] = useState(0);
  const [disk, setDisk] = useState<DiskState | null>(null);
  const [log, setLog] = useState<SimEvent[]>([]);
  const [valid, setValid] = useState<SubstatId[]>(() => (initialValid?.length ? initialValid : DEFAULT_VALID));
  const [customSubs, setCustomSubs] = useState<SubstatId[]>([]);
  const rngRef = useRef<() => number>(mulberry32(Date.now() & 0x7fffffff));

  // 슬롯이나 주옵션이 바뀌면 직접 고른 부옵션을 초기화한다.
  useEffect(() => {
    setCustomSubs([]);
  }, [slot, mainStat]);

  const mainChoices = slot === 'random' ? [] : SLOT_MAIN_STATS[slot];

  const roll = () => {
    const rng = mulberry32((Date.now() ^ (startLevel * 977) ^ (lines * 131)) & 0x7fffffff);
    rngRef.current = rng;
    const setup =
      slot === 'random'
        ? // 슬롯만 무작위로 뽑는다. 줄 수는 위에서 고른 값을 지킨다.
          { ...randomSetup(rng, startLevel), initialLines: lines }
        : {
            slot,
            mainStat: mainStat === 'random' ? pickRandom(rng, SLOT_MAIN_STATS[slot]) : mainStat,
            initialLines: lines,
            level: startLevel,
            substats: customSubs,
          };
    const made = makeDisk(setup, rng);
    setDisk(made.disk);
    setLog(made.history);
  };

  const enhanceOnce = () => {
    if (!disk || disk.level >= 15) return;
    const step = advance(disk, rngRef.current);
    setDisk(step.disk);
    if (step.event) setLog((prev) => [...prev, step.event as SimEvent]);
  };

  const enhanceAll = () => {
    if (!disk) return;
    let current = disk;
    const events: SimEvent[] = [];
    let guard = 0;
    while (current.level < 15 && guard < 8) {
      guard += 1;
      const step = advance(current, rngRef.current);
      if (!step.event) break;
      current = step.disk;
      events.push(step.event);
    }
    setDisk(current);
    setLog((prev) => [...prev, ...events]);
  };

  const toggleValid = (id: SubstatId) => {
    setValid((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const hits = disk ? simHits(disk, valid) : null;
  const rows = disk ? substatRows(disk.substats) : [];
  const maxRolls = disk ? simMaxRolls(disk) : 0;
  const mainValue = disk ? mainStatValue(disk.mainStat, disk.level) : 0;
  const mainPercent = disk ? !['hpFlat', 'atkFlat', 'defFlat', 'anomalyMastery'].includes(disk.mainStat) : false;

  return (
    <div className="stack sim-tab">
      <div className="page-head">
        <div>
          <h1>
            디스크 시뮬레이션 <span className="beta-tag">베타</span>
          </h1>
          <p>디스크를 뽑아 +15까지 굴려 봅니다. 저장되지 않는 연습장입니다.</p>
        </div>
        <Chip tone="est">결과는 실제와 다를 수 있음</Chip>
      </div>

      <Card title="디스크 준비" subtitle="랜덤으로 뽑거나, 원하는 설정으로 시작합니다.">
        <div className="grid grid-3">
          <Field label="슬롯" hint="무작위면 1~6번 중에서 고릅니다.">
            <select
              className="select"
              value={String(slot)}
              aria-label="디스크 슬롯"
              onChange={(e) => {
                const value = e.target.value;
                setSlot(value === 'random' ? 'random' : Number(value));
                setMainStat('random');
              }}
            >
              <option value="random">무작위</option>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}번
                </option>
              ))}
            </select>
          </Field>
          <Field label="주옵션" hint={slot === 'random' ? '슬롯을 고르면 직접 정할 수 있습니다.' : '그 슬롯에 나오는 주옵션입니다.'}>
            <select
              className="select"
              value={mainStat}
              aria-label="주옵션"
              disabled={slot === 'random'}
              onChange={(e) => setMainStat(e.target.value as 'random' | MainStatId)}
            >
              <option value="random">무작위</option>
              {mainChoices.map((id) => (
                <option key={id} value={id}>
                  {mainStatLabel(id)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="시작 레벨" hint="강화된 디스크로 시작합니다.">
            <select
              className="select"
              value={startLevel}
              aria-label="시작 레벨"
              onChange={(e) => setStartLevel(Number(e.target.value))}
            >
              {LEVELS.map((level) => (
                <option key={level} value={level}>
                  +{level}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {slot !== 'random' && mainStat !== 'random' ? (
          <Field
            label="부옵션 직접 선택"
            hint="선택하지 않으면 무작위로 고릅니다. 선택한 개수만큼 고정하고 나머지는 무작위로 채웁니다."
          >
            <div className="chip-row">
              {substatPool(mainStat).map((id) => {
                const meta = substatMeta(id);
                const active = customSubs.includes(id);
                return (
                  <Chip
                    key={id}
                    tone="default"
                    active={active}
                    onClick={() =>
                      setCustomSubs((prev) =>
                        active ? prev.filter((x) => x !== id) : [...prev, id],
                      )
                    }
                    title={meta.label}
                  >
                    {meta.short}
                  </Chip>
                );
              })}
            </div>
            {customSubs.length > 0 ? (
              <p className="field-hint" style={{ marginTop: 6 }}>
                {customSubs.length}개 선택됨
              </p>
            ) : null}
          </Field>
        ) : null}

        <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={roll}>
            {disk ? '다시 뽑기' : '디스크 뽑기'}
          </Button>
        </div>
      </Card>

      {disk ? (
        <>
          <Card
            title={`${disk.slot}번 디스크 · +${disk.level}`}
            subtitle={`${mainStatLabel(disk.mainStat)} ${formatStatValue(mainValue, mainPercent)} · ${disk.initialLines}줄 시작`}
            right={
              <div className="row">
                <Chip tone="ok">명중 {hits?.hits ?? 0}</Chip>
                {disk.level === 15 ? <Chip tone="est">완성</Chip> : null}
              </div>
            }
          >
            <div className="sim-track" aria-label={`강화 단계 +${disk.level}`}>
              {[3, 6, 9, 12, 15].map((level) => (
                <span key={level} className={disk.level >= level ? 'on' : ''}>
                  +{level}
                </span>
              ))}
            </div>
            <div className="sim-main">
              <span className="sim-main-label">주옵션</span>
              <b>{mainStatLabel(disk.mainStat)}</b>
              <span className="sim-main-value">{formatStatValue(mainValue, mainPercent)}</span>
              <span className="sim-main-max">
                / 최대 {formatStatValue(MAIN_STAT_MAX[disk.mainStat] ?? 0, mainPercent)}
              </span>
            </div>

            <div className="sim-subs">
              {rows.map((row) => {
                const used = valid.includes(row.id);
                return (
                  <div key={row.id} className={`sim-sub ${used ? 'is-valid' : ''}`}>
                    <span className="sim-sub-name">
                      {row.label}
                      {used ? <em>유효</em> : null}
                    </span>
                    <span className="sim-sub-rolls" aria-label={`강화 ${row.rolls}회`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <i key={i} className={i < row.rolls ? 'on' : ''} />
                      ))}
                    </span>
                    <span className="sim-sub-value">{formatStatValue(row.value, row.percent)}</span>
                  </div>
                );
              })}
            </div>

            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={enhanceOnce} disabled={disk.level >= 15}>
                강화 1회 (+3)
              </Button>
              <Button variant="good" onClick={enhanceAll} disabled={disk.level >= 15}>
                끝까지 강화
              </Button>
              <span className="small muted">
                강화 {rollsUsed(disk.substats)} / {maxRolls}회 배정
              </span>
            </div>
          </Card>

          <Card title="결과" subtitle="유효 옵션을 고르면 명중을 다시 셉니다.">
            <div className="stat-grid" style={{ marginBottom: 10 }}>
              <Stat label="레벨" value={`+${disk.level}`} />
              <Stat label="강화 횟수" value={`${rollsUsed(disk.substats)}회`} sub={`최대 ${maxRolls}회`} />
              <Stat label="유효 줄" value={hits?.validLines ?? 0} />
              <Stat label="유효 명중" value={hits?.hits ?? 0} sub="줄 + 강화" tone="ok" />
            </div>

            <Field label="유효 옵션" hint="캐릭터에게 쓸모 있는 옵션을 고르세요.">
              <div className="chip-row">
                {SUBSTATS.map((s) => (
                  <Chip
                    key={s.id}
                    tone="default"
                    active={valid.includes(s.id)}
                    onClick={() => toggleValid(s.id)}
                    title={s.label}
                  >
                    {s.short}
                  </Chip>
                ))}
              </div>
            </Field>

            <div className="sim-log" aria-live="polite">
              {log.length === 0 ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  아직 강화 기록이 없습니다. 위에서 디스크를 강화해 보세요.
                </p>
              ) : (
                [...log]
                  .reverse()
                  .map((event, index) => (
                    <div className="sim-log-row" key={`${event.level}-${event.kind}-${index}`}>
                      <b>+{event.level}</b>
                      <span>
                        {event.kind === 'unlock'
                          ? `4번째 줄 해금 · ${substatMeta(event.substatId).label}`
                          : `${substatMeta(event.substatId).label} 강화 ${event.rolls}회`}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </Card>
        </>
      ) : (
        <Card title="강화하기" subtitle="아직 디스크가 없습니다.">
          <p className="field-hint" style={{ margin: 0 }}>
            위에서 <b>디스크 뽑기</b>를 누르면 디스크가 생기고, +3씩 강화할 수 있습니다.
          </p>
        </Card>
      )}
    </div>
  );
}
