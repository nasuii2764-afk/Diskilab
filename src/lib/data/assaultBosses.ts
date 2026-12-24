// 강습전 보스 기준값.
// 수치는 ZZZ Lv.70 강습전 보스 화면에서 확인한 값이다.

export interface AssaultBossReference {
  id: string;
  name: string;
  hp: number;
  /** 표시용 방어력. 계산은 952.8/476.4 같은 소수 입력도 받는다. */
  defense: number;
}

export const NANOKA_ASSAULT_BOSSES: AssaultBossReference[] = [
  {
    id: '69041-1',
    name: '태양의 잔불·파에톤',
    hp: 166774698,
    defense: 952,
  },
  {
    id: '69040-1',
    name: '기르타블리르',
    hp: 166501754,
    defense: 952,
  },
  {
    id: '69027-1',
    name: '태초의 악몽·「창조주」',
    hp: 216746115,
    defense: 476,
  },
  {
    id: '69034-1',
    name: '고독한 불협의 노래·베스퍼',
    hp: 264052779,
    defense: 476,
  },
  {
    id: '69026-1',
    name: '방황하는 사냥꾼',
    hp: 137873851,
    defense: 1588,
  },
  {
    id: '69032-1',
    name: '미아즈마 핀드·네임리스',
    hp: 170762239,
    defense: 952,
  },
];

/** 강습전 계산에 자주 쓰는 방어력. 952.8은 정상, 476.4는 방어력 절반 기준이다. */
export const ASSAULT_DEFENSES = [952.8, 476.4, 1588] as const;
