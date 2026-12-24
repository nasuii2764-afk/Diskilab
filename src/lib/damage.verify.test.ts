import { describe, expect, it } from 'vitest';
import {
  ANOMALY_SAMPLE_A,
  ANOMALY_SAMPLE_B,
  ASSAULT_SAMPLE,
  DANJO_SAMPLE,
  MYEONGPA_SAMPLE,
  calcAnomaly,
  calcAssault,
  calcDanjo,
  calcMyeongpa,
} from './damage';

// 구글 시트 '강공 계산기' H11, '명파 계산기' H11의 표기 데미지 캐시값과 비교한다.
describe('강습전 계산기 시트 대조', () => {
  it('강공 샘플이 시트의 4,194,127과 같다', () => {
    expect(calcAssault(ASSAULT_SAMPLE).damage).toBe(4194127);
  });

  it('명파 샘플이 시트의 6,686,518과 같다', () => {
    expect(calcMyeongpa(MYEONGPA_SAMPLE).damage).toBe(6686518);
  });

  it('단조 샘플이 시트의 3,966,180과 같다', () => {
    expect(calcDanjo(DANJO_SAMPLE).damage).toBe(3966180);
  });

  it('이상 샘플 A·B가 시트의 1,483,578·3,250,577과 같다', () => {
    expect(calcAnomaly(ANOMALY_SAMPLE_A).damage).toBe(1483578);
    expect(calcAnomaly(ANOMALY_SAMPLE_B).damage).toBe(3250577);
  });
});
