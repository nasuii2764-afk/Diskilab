import React, { useState } from 'react';
import { Card } from '../components/ui';
import { ASSAULT_STAGE_SEASONS } from '../lib/data/assaultStages';

const NUM = (v: number) => v.toLocaleString('ko-KR');

// 누적 점수표: 피해 점수 구간별 점수
// normal: 분모 952.8 기준, despair: 분모 1580 기준
const NORMAL_CUMULATIVE = [
  { dmgPct: 0, score: 0 },
  { dmgPct: 5, score: 1000 },
  { dmgPct: 10, score: 2000 },
  { dmgPct: 15, score: 3000 },
  { dmgPct: 20, score: 4000 },
  { dmgPct: 25, score: 5000 },
  { dmgPct: 30, score: 6000 },
  { dmgPct: 35, score: 7000 },
  { dmgPct: 40, score: 8000 },
  { dmgPct: 45, score: 9000 },
  { dmgPct: 50, score: 10000 },
  { dmgPct: 55, score: 11000 },
  { dmgPct: 60, score: 12000 },
  { dmgPct: 65, score: 13000 },
  { dmgPct: 70, score: 14000 },
  { dmgPct: 75, score: 15000 },
  { dmgPct: 80, score: 16000 },
  { dmgPct: 85, score: 17000 },
  { dmgPct: 90, score: 18000 },
  { dmgPct: 95, score: 19000 },
  { dmgPct: 100, score: 20000 },
];

const DESPAIR_CUMULATIVE = [
  { dmgPct: 0, score: 0 },
  { dmgPct: 5, score: 1000 },
  { dmgPct: 10, score: 2000 },
  { dmgPct: 15, score: 3000 },
  { dmgPct: 20, score: 4000 },
  { dmgPct: 25, score: 5000 },
  { dmgPct: 30, score: 6000 },
  { dmgPct: 35, score: 7000 },
  { dmgPct: 40, score: 8000 },
  { dmgPct: 45, score: 9000 },
  { dmgPct: 50, score: 10000 },
  { dmgPct: 55, score: 11000 },
  { dmgPct: 60, score: 12000 },
  { dmgPct: 65, score: 13000 },
  { dmgPct: 70, score: 14000 },
  { dmgPct: 75, score: 15000 },
  { dmgPct: 80, score: 16000 },
  { dmgPct: 85, score: 17000 },
  { dmgPct: 90, score: 18000 },
  { dmgPct: 95, score: 19000 },
  { dmgPct: 100, score: 20000 },
];

export default function ScoreCalcTab() {
  const [mode, setMode] = useState<'normal' | 'despair'>('normal');
  const [season, setSeason] = useState(() => ASSAULT_STAGE_SEASONS[ASSAULT_STAGE_SEASONS.length - 1].season);
  const seasonData = ASSAULT_STAGE_SEASONS.find((s) => s.season === season) ?? ASSAULT_STAGE_SEASONS[ASSAULT_STAGE_SEASONS.length - 1];
  const [stageId, setStageId] = useState(() => seasonData.stages[0]?.id ?? '');
  const stage = seasonData.stages.find((s) => s.id === stageId) ?? seasonData.stages[0];

  const [bossHp, setBossHp] = useState(stage?.hp ?? 0);
  const [damageScore, setDamageScore] = useState(55000);
  const [opScore, setOpScore] = useState(5000);
  const [nextBossHp, setNextBossHp] = useState(stage?.hp ?? 0);

  // Sync boss HP when stage changes
  const handleStageChange = (id: string) => {
    setStageId(id);
    const st = seasonData.stages.find((s) => s.id === id);
    if (st) {
      setBossHp(st.hp);
      setNextBossHp(st.hp);
    }
  };

  const table = mode === 'normal' ? NORMAL_CUMULATIVE : DESPAIR_CUMULATIVE;

  // HP reduced %
  const hpReducedPct = bossHp > 0 ? (damageScore / bossHp) * 100 : 0;
  // Damage dealt
  const damageDealt = bossHp * (hpReducedPct / 100);
  // Damage conversion % (vs next boss)
  const conversionPct = nextBossHp > 0 ? (damageDealt / nextBossHp) * 100 : 0;

  // Find cumulative score
  let cumScore = 0;
  for (const row of table) {
    if (hpReducedPct >= row.dmgPct) {
      cumScore = row.score;
    } else {
      break;
    }
  }
  const totalScore = cumScore + opScore;

  return (
    <div className="stack">
      <Card title="노말/절망 점수 계산기" subtitle="피해 점수 → 총점 변환">
        <div className="stack">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`button ${mode === 'normal' ? 'primary' : 'ghost'}`}
              onClick={() => setMode('normal')}
            >
              노말
            </button>
            <button
              className={`button ${mode === 'despair' ? 'primary' : 'ghost'}`}
              onClick={() => setMode('despair')}
            >
              절망
            </button>
          </div>

          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <label className="small">시즌</label>
            <select className="select" value={season} onChange={(e) => setSeason(Number(e.target.value))} aria-label="보스 시즌">
              {ASSAULT_STAGE_SEASONS.map((item) => (
                <option key={item.season} value={item.season}>
                  시즌 {item.season}
                </option>
              ))}
            </select>
            <label className="small">스테이지</label>
            <select className="select" value={stageId} onChange={(e) => handleStageChange(e.target.value)} aria-label="스테이지">
              {seasonData.stages.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.stage}. {item.name} · HP {NUM(item.hp)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            <div>
              <label className="small">보스 HP (F6)</label>
              <input type="number" className="input" value={bossHp} onChange={(e) => setBossHp(Number(e.target.value))} />
            </div>
            <div>
              <label className="small">피해 점수 (G6)</label>
              <input type="number" className="input" value={damageScore} onChange={(e) => setDamageScore(Number(e.target.value))} />
            </div>
            <div>
              <label className="small">조작 점수 (I2)</label>
              <input type="number" className="input" value={opScore} onChange={(e) => setOpScore(Number(e.target.value))} />
            </div>
            <div>
              <label className="small">다음 보스 HP (F2)</label>
              <input type="number" className="input" value={nextBossHp} onChange={(e) => setNextBossHp(Number(e.target.value))} />
            </div>
          </div>

          <div className="stack" style={{ marginTop: 12, padding: 12, background: 'var(--surface-2)', borderRadius: 8 }}>
            <div className="small"><b>HP 깎은 % (H6):</b> {hpReducedPct.toFixed(2)}%</div>
            <div className="small"><b>딜량 (G2):</b> {NUM(Math.round(damageDealt))}</div>
            <div className="small"><b>환산 % (H2):</b> {conversionPct.toFixed(2)}%</div>
            <div className="small"><b>누적 점수:</b> {NUM(cumScore)}</div>
            <div className="small"><b>예상 총점 (J2):</b> {NUM(totalScore)}</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
