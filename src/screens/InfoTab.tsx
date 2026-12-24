import React from 'react';
import { Card } from '../components/ui';
import EfficiencyTable from '../components/EfficiencyTable';
import { ETHEREAL_INFO } from '../lib/data/etherealInfo';

const NUM = (v: number) => v.toLocaleString('ko-KR');

const STAT_ROWS = [
  { stat: 'HP', meaning: '0이 되면 쓰러집니다.' },
  { stat: '공격력', meaning: '피해 계산의 기본값입니다.' },
  { stat: '방어력', meaning: '받는 피해를 줄입니다.' },
  { stat: '충격력', meaning: '그로기 수치를 채우는 속도입니다.' },
  { stat: '치명타 확률', meaning: '치명타가 터질 확률입니다.' },
  { stat: '치명타 피해', meaning: '치명타가 터질 때의 피해 배율입니다.' },
  { stat: '관통 수치', meaning: '적 방어력을 고정 수치로 무시합니다.' },
  { stat: '관통률', meaning: '적 방어력을 비율로 무시합니다.' },
  { stat: '이상 장악력', meaning: '속성 이상 축적 속도입니다.' },
  { stat: '이상 마스터리', meaning: '속성 이상 피해량입니다.' },
  { stat: '에너지 자동 회복', meaning: '에너지가 저절로 차는 속도입니다.' },
];

const ANOMALY_ROWS = [
  { attr: '물리', effect: '강타: 큰 피해 + 그로기 수치 증가' },
  { attr: '불', effect: '연소: 10초 동안 지속 피해' },
  { attr: '얼음', effect: '쇄빙: 적을 빙결시키고, 빙결이 풀릴 때 추가 피해' },
  { attr: '전기', effect: '감전: 공격할 때마다 추가 전기 피해' },
  { attr: '에테르', effect: '침식: 공격할 때마다 추가 에테르 피해' },
  { attr: '바람', effect: '풍화: 행동 중단 + 바람 피해 증가' },
];

export default function InfoTab() {
  return (
    <div className="stack">
      <EfficiencyTable />

      <Card title="기본 스탯 설명">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>스탯</th>
                <th>의미</th>
              </tr>
            </thead>
            <tbody>
              {STAT_ROWS.map((row) => (
                <tr key={row.stat}>
                  <td>{row.stat}</td>
                  <td>{row.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="속성 이상 효과">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>속성</th>
                <th>효과</th>
              </tr>
            </thead>
            <tbody>
              {ANOMALY_ROWS.map((row) => (
                <tr key={row.attr}>
                  <td>{row.attr}</td>
                  <td>{row.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="에테리얼 정보" subtitle="강습전 기준">
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>에테리얼 표 펼쳐 보기</summary>
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>보스</th>
                  <th className="num">HP (Lv.70)</th>
                  <th className="num">공격력</th>
                  <th className="num">방어력</th>
                  <th className="num">그로기</th>
                  <th className="num">이상 축적</th>
                  <th>약점</th>
                  <th>저항</th>
                </tr>
              </thead>
              <tbody>
                {ETHEREAL_INFO.map((boss) => (
                  <tr key={boss.id}>
                    <td>{boss.name}</td>
                    <td className="num">{NUM(boss.hp)}</td>
                    <td className="num">{NUM(boss.atk)}</td>
                    <td className="num">{boss.defense}</td>
                    <td className="num">{NUM(boss.stun)}</td>
                    <td className="num">{boss.anomaly}</td>
                    <td>{boss.weakness}</td>
                    <td>{boss.resistance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>
    </div>
  );
}
