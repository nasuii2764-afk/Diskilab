// 강습전 보스 기준값.
// 수치는 ZZZ Lv.70 강습전 보스 화면에서 확인한 값이다.

// 보스 스펙은 src/lib/data/assaultStages.ts (Nanoka)에서 가져온다.
// 이 파일은 방어력 선택용 상수만 유지한다.

/** 강습전 계산에 자주 쓰는 방어력. 952.8은 정상, 476.4는 방어력 절반 기준이다. */
export const ASSAULT_DEFENSES = [952.8, 476.4, 1588] as const;
