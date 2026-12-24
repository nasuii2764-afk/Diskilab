// 파티 슬롯 순서에 따라 효과가 달라지는 캐릭터 목록.
// side: 'prev'면 바로 이전 슬롯, 'next'면 바로 다음 슬롯의 캐릭터가 조건을 만족해야 한다.
// weight: 만족 시 가산점, 불만족 시 감점(가중치의 절반)에 쓰는 값.

export interface PositionalRule {
  characterId: string;
  side: 'prev' | 'next';
  roles?: string[];
  characterIds?: string[];
  weight: number;
  label: string;
}

const DEALERS = ['강공', '명파', '이상', '단조'];

export const POSITIONAL_RULES: PositionalRule[] = [
  // 세스: 이전 캐릭터가 이상(Anomaly)이면 코어 패시브 방어막 적용.
  { characterId: 'seth', side: 'prev', roles: ['이상'], weight: 6, label: '세스: 이전이 이상' },
  // 트리거: 이전 캐릭터의 퀵 어시스트 발동.
  { characterId: 'trigger', side: 'prev', roles: DEALERS, weight: 6, label: '트리거: 이전이 딜러' },
  // 리카온: 이전 캐릭터의 퀵 어시스트 발동.
  { characterId: 'lycaon', side: 'prev', roles: DEALERS, weight: 5, label: '리카온: 이전이 딜러' },
  // 펄크라: 이전 캐릭터의 퀵 어시스트 발동.
  { characterId: 'pulchra', side: 'prev', roles: DEALERS, weight: 5, label: '펄크라: 이전이 딜러' },
  // 반인호: 이전 캐릭터의 퀵 어시스트 발동.
  { characterId: 'pan-yinhu', side: 'prev', roles: DEALERS, weight: 5, label: '반인호: 이전이 딜러' },
  // 남궁우: 폴라리티 혼돈 시 이전 캐릭터의 퀵 어시스트 발동.
  { characterId: 'nangong-wu', side: 'prev', roles: ['이상'], weight: 6, label: '남궁우: 이전이 이상' },
  // 다이아린 외부 회선: 이전 캐릭터가 강공/명파면 추가 피해.
  { characterId: 'dialyn', side: 'prev', roles: ['강공', '명파'], weight: 6, label: '다이아린: 이전이 강공/명파' },
  // 소우카쿠: 다음 캐릭터에게 공격력 버프.
  { characterId: 'soukaku', side: 'next', roles: DEALERS, weight: 8, label: '소우카쿠: 다음이 딜러' },
  // 리나: 다음 캐릭터에게 에너지.
  { characterId: 'rina', side: 'next', roles: DEALERS, weight: 4, label: '리나: 다음이 딜러' },
  // 루시: 다음 캐릭터에게 에너지.
  { characterId: 'lucy', side: 'next', roles: DEALERS, weight: 4, label: '루시: 다음이 딜러' },
  // 다이아린: 다음 캐릭터의 체인 어택이 궁극기로 강화.
  { characterId: 'dialyn', side: 'next', roles: DEALERS, weight: 8, label: '다이아린: 다음이 딜러' },
  // 로빈: 진입 스킬이 다음 캐릭터의 퀵 어시스트 발동.
  { characterId: 'robin', side: 'next', roles: DEALERS, weight: 5, label: '로빈: 다음이 딜러' },
  // 자오: 진입 후 다음 캐릭터가 퀵 어시스트로 진입하면 후속 공격.
  { characterId: 'zhao', side: 'next', roles: DEALERS, weight: 5, label: '자오: 다음이 딜러' },
];

export function ruleMatches(rule: PositionalRule, neighborChar: { id: string; role: string } | null): boolean {
  if (!neighborChar) return false;
  if (rule.characterIds && rule.characterIds.includes(neighborChar.id)) return true;
  if (rule.roles && rule.roles.includes(neighborChar.role)) return true;
  return false;
}