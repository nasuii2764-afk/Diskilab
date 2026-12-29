// 캐릭터가 파티원에게 주는 팀 버프(기본 키트 + 돌파 효과 기준).
// value는 시너지 점수에 쓰는 가중치다. stats는 이득을 보는 스탯 묶음이다.
// 돌파 효과는 ZZZLore(3.4까지), Gachabase·Icy Veins(3.5 베타/카프카)에서 2026-12-16 확인했다.

export type BuffGate =
  | { type: 'none' }
  | { type: 'roles'; roles: string[] }
  | { type: 'faction' }
  | { type: 'attribute' }
  | { type: 'or'; gates: BuffGate[] };

export interface PartyBuffMods {
  /** 피해 증가(%) */
  dmgPct?: number;
  /** 적 방어력 감소(%) */
  defShredPct?: number;
  /** 적 속성 저항 감소(%) */
  resShredPct?: number;
  /** 적 속성 저항 무시(%) */
  resIgnorePct?: number;
  /** 적이 받는 피해 증가(%) */
  receivedIncreasePct?: number;
  /** 그로기 피해 배율 증가(%)p. 그로기 기본 150%에 더한다. */
  stunDmgPct?: number;
  /** 이상 피해 배율 증가(%). 일반 이상 피해 근사에 쓴다. */
  anomalyDmgMultPct?: number;
  /** 혼돈 피해 배율 증가(%). 혼돈에만 적용하고 일반 이상 피해에는 쓰지 않는다. */
  disorderDmgMultPct?: number;
}

export interface PartyBuff {
  name: string;
  kind: 'core' | 'additional' | 'mindscape' | 'potential';
  /** 돌파 버프를 얻는 최소 돌파 단계(1~6). */
  mindscape?: number;
  /** 잠재력 버프가 적용된 잠재력 단계(1~6). */
  potential?: number;
  gate: BuffGate;
  value: number;
  stats: string[];
  /** 이 속성의 공격자만 받는다. 비어 있으면 모든 속성. */
  elements?: string[];
  /** 이 역할의 캐릭터만 받는다. 비어 있으면 모든 역할. */
  roles?: string[];
  /** 착용(제공) 캐릭터 자신에게만 적용되는 자기 버프. 팀 버프 목록·점수에서 뺀다. */
  selfOnly?: boolean;
  effects?: Partial<Record<import('../types').BuildStatId, number>>;
  /** 코어 스킬 1~6단계에 따라 달라지는 effects 수치. 제공 캐릭터의 코어 단계가 0이면 적용하지 않는다. */
  coreLevelEffects?: { stat: import('../types').BuildStatId; values: number[] };
  mods?: PartyBuffMods;
  /** 제공 캐릭터의 스탯에 따라 버프 수치가 달라지는 경우. */
  scaling?: { stat: 'atk' | 'hp' | 'energyRegen' | 'penRate' | 'critRate' | 'anomalyMastery' | 'def' | 'impact'; base?: number; baseByCore?: number[]; threshold?: number; ratio: number; ratioByCore?: number[]; cap: number; capByCore?: number[]; effectStat?: import('../types').BuildStatId };
  note: string;
}

export const PARTY_BUFFS: Record<string, PartyBuff[]> = {
  zhao: [
    { name: '최대 HP +5%', kind: 'core', gate: { type: 'none' }, value: 5, stats: ['hp', 'universal'], effects: { hpPct: 5 }, note: '에테르 베일: 샘물 활성 중' },
    { name: '공격력 +1000', kind: 'core', gate: { type: 'none' }, value: 8, stats: ['atk', 'universal'], coreLevelEffects: { stat: 'atkFlat', values: [250, 400, 550, 700, 850, 1000] }, effects: { atkFlat: 1000 }, note: '에테르 베일 발동 시 · 코어 스킬 단계 반영' },
    { name: '피해량 +10~40%', kind: 'additional', gate: { type: 'roles', roles: ['강공', '이상', '지원'] }, value: 25, stats: ['universal'], scaling: { stat: 'hp', base: 10, threshold: 15000, ratio: 0.0025, cap: 40, effectStat: 'dmgPct' }, effects: { dmgPct: 40 }, note: '에테르 베일 안에서 (HP 27000에서 40%)' },
  ],
  suna: [
    { name: '수나 공격력의 30%만큼 공격력 증가(상한 1050)', kind: 'core', gate: { type: 'none' }, value: 18, stats: ['atk', 'universal'], scaling: { stat: 'atk', ratio: 0.3, cap: 1050, capByCore: [525, 612, 700, 787, 875, 962, 1050], effectStat: 'atkFlat' }, note: '천사의 하모니 · 초기 공격력 비례 (코어 스킬 단계 반영)' },
    { name: '공격력 +50', kind: 'core', gate: { type: 'none' }, value: 3, stats: ['atk', 'universal'], effects: { atkFlat: 50 }, note: '에테르 베일: 망상 재현' },
    { name: '그로기 피해 배율 +30%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }] }, value: 15, stats: ['universal'], mods: { stunDmgPct: 30 }, note: '에테르 베일 안에서 공격 시' },
  ],
  piper: [
    { name: '피해량 +18%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'attribute' }, { type: 'faction' }] }, value: 12, stats: ['universal'], effects: { dmgPct: 18 }, note: '파워 20스택 이상' },
  ],
  astra: [
    { name: '아스트라 공격력의 22~35%만큼 공격력 증가(상한 1200)', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['atk', 'universal'], scaling: { stat: 'atk', ratio: 0.35, ratioByCore: [0.22, 0.24, 0.26, 0.28, 0.3, 0.32, 0.35], cap: 1200, effectStat: 'atkFlat' }, note: '코어 스킬 단계 반영' },
    { name: '피해량 +20% / 치명타 피해 +25%', kind: 'core', gate: { type: 'none' }, value: 20, stats: ['universal'], effects: { dmgPct: 20, critDmg: 25 }, note: '특수/연계/궁극기 상태' },
  ],
  rina: [
    { name: '관통률 +25~30%', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['atk', 'crit', 'universal'], scaling: { stat: 'penRate', base: 6, ratio: 0.25, cap: 30, effectStat: 'penRate' }, note: '드루실라/아나스텔라 공격 시 (관통률 비례, 최대 30%)' },
    { name: '감전 지속 +3초 / 전기 피해 +10%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 10, stats: ['universal'], elements: ['전기'], effects: { elementDmg: 10 }, note: '감전 상태 적 존재 (전기 공격자)' },
  ],
  nicole: [
    { name: '방어력 -20~-40%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['universal'], mods: { defShredPct: 40 }, note: '에너지 필드 적중 (최대 40% 가정)' },
    { name: '에테르 피해 +25%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 12, stats: ['universal'], elements: ['에테르'], effects: { elementDmg: 25 }, note: '방어력 감소 적용 시 (에테르 공격자)' },
  ],
  soukaku: [
    { name: '공격력 +500~1000', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['atk', 'universal'], effects: { atkFlat: 1000 }, note: '최대 1000 가정' },
    { name: '얼음 피해 +20%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 12, stats: ['universal'], elements: ['얼음'], effects: { elementDmg: 20 }, note: '보텍스 소모 시 (얼음 공격자)' },
  ],
  lucy: [
    { name: '공격력 +600(상한)', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['atk', 'universal'], effects: { atkFlat: 600 }, note: 'EX 특수 공격 적중 (상한 600 가정)' },
  ],
  yuzuha: [
    { name: '공격력 +1200(상한) / 피해량 +15%', kind: 'core', gate: { type: 'none' }, value: 20, stats: ['atk', 'universal'], effects: { atkFlat: 1200, dmgPct: 15 }, note: '상한 1200 가정' },
    { name: '이상 축적/이상 피해/혼돈 피해 +20%(상한)', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'faction' }] }, value: 15, stats: ['anomaly', 'universal'], scaling: { stat: 'anomalyMastery', base: 0, threshold: 100, ratio: 0.2, cap: 20 }, effects: { dmgPct: 20 }, note: '이상 마스터리 200 이상 (최대 20% 가정)' },
  ],
  lucia: [
    { name: '최대 HP +5% / 피해량 +20%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['hp', 'universal'], effects: { hpPct: 5, dmgPct: 20 }, note: '' },
    { name: '절상 피해 +900(상한)', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['hp', 'universal'], scaling: { stat: 'hp', base: 12, ratio: 0.037, cap: 900, threshold: 0 }, note: 'HP 24000에서 상한' },
    { name: '치명타 피해 +30%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['명파', '격파'] }] }, value: 15, stats: ['universal'], effects: { critDmg: 30 }, note: '' },
  ],
  caesar: [
    { name: '보호막 공유 / 공격력 +1000', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['atk', 'universal'], effects: { atkFlat: 1000 }, note: '' },
    { name: '받는 피해 +25%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공', '격파'] }, { type: 'faction' }] }, value: 12, stats: ['universal'], mods: { receivedIncreasePct: 25 }, note: '7m 범위' },
  ],
  lycaon: [
    { name: '얼음 저항 -25%', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['universal'], elements: ['얼음'], mods: { resShredPct: 25 }, note: '얼음 공격자' },
    { name: '그로기 피해 배율 +35%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }, { type: 'roles', roles: ['이상'] }] }, value: 15, stats: ['universal'], mods: { stunDmgPct: 35 }, note: '그로기 적 적중' },
  ],
  lighter: [
    { name: '얼음/불 저항 -15%', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['universal'], elements: ['얼음', '불'], mods: { resShredPct: 15 }, note: '얼음/불 공격자' },
    { name: '얼음/불 피해 +25~75%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }] }, value: 20, stats: ['universal'], elements: ['얼음', '불'], effects: { dmgPct: 75 }, note: '최대 75% 가정', selfOnly: true },
  ],
  trigger: [
    { name: '그로기 피해 배율 +35%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['universal'], mods: { stunDmgPct: 35 }, note: '' },
  ],
  jufufu: [
    { name: '치명타 피해 +20~50%', kind: 'core', gate: { type: 'none' }, value: 18, stats: ['crit', 'universal'], scaling: { stat: 'atk', base: 20, threshold: 2800, ratio: 0.05, cap: 30, effectStat: 'critDmg' }, effects: { critDmg: 50 }, note: '공격력 3400에서 50%' },
    { name: '연계 공격/궁극기 피해 +20/+40%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['universal'], effects: { dmgPct: 40 }, note: '최대 40% 가정' },
    { name: '최대 데시벨 +1000', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공', '명파'] }] }, value: 8, stats: ['universal'], note: '' },
  ],
  dialyn: [
    { name: '그로기 시간 +2초 / 그로기 피해 배율 +30%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['universal'], mods: { stunDmgPct: 30 }, note: '', selfOnly: true },
    { name: '피해량 +40%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공', '명파'] }] }, value: 18, stats: ['universal'], effects: { dmgPct: 40 }, note: '' },
  ],
  yanagi: [
    { name: '혼돈 피해 배율 +250%', kind: 'core', gate: { type: 'none' }, value: 22, stats: ['universal'], mods: { disorderDmgMultPct: 250 }, note: '혼돈 한정' },
  ],
  miyabi: [
    { name: '서리 축적에 치명타 확률 반영', kind: 'core', gate: { type: 'none' }, value: 10, stats: ['crit', 'anomaly'], note: '자신 전용', selfOnly: true },
  ],
  grace: [
    { name: '감전 피해 +18~36%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 12, stats: ['universal'], elements: ['전기'], effects: { dmgPct: 36 }, note: 'EX 특수 공격 적중 (최대 36% 가정)' },
  ],
  burnice: [
    { name: '연소 지속 +3초', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 4, stats: ['universal'], note: '', selfOnly: true },
  ],
  'alice': [],
  'anton': [
    { name: '치명타 확률 +10%', kind: 'core', gate: { type: 'none' }, value: 8, stats: ['crit', 'universal'], effects: { critRate: 10 }, note: '연계 공격/궁극기 사용 시 · 자신 전용', selfOnly: true },
  ],
  'aria': [
    { name: '팀 공격력 +50', kind: 'core', gate: { type: 'none' }, value: 8, stats: ['atk', 'universal'], effects: { atkFlat: 50 }, note: '' },
  ],
  'ban-yak': [],
  'ben': [
    { name: '치명타 확률 +16%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 8, stats: ['crit', 'universal'], effects: { critRate: 16 }, note: '실드 유지 시' },
  ],
  'billy': [],
  'claret': [
    { name: '절상 피해 +25%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['격파'] }, { type: 'roles', roles: ['단조'] }, { type: 'attribute' }] }, value: 15, stats: ['universal'], roles: ['단조'], effects: { lacerationPct: 25 }, note: '' },
  ],
  'corin': [],
  'ellen': [],
  'evelyn': [],
  'harumasa': [
    { name: '치명타 확률 +10~16%', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['crit', 'universal'], note: '잔심의 청낭: 파티 내 임의 캐릭터가 속성 이상/그로기 부여 시 착용자 치확 증가', selfOnly: true },
  ],
  'hugo': [],
  'idhari': [],
  'jane': [],
  'kafka': [
    { name: '혼돈 피해 치명타', kind: 'core', gate: { type: 'none' }, value: 10, stats: ['universal'], note: '코어 패시브' },
  ],
  'koleda': [
    { name: '연계 공격 피해량 +35%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 12, stats: ['universal'], note: '그로기 후 (연계 공격 한정, 피해 지수 제외)' },
  ],
  'manato': [],
  'nangong-wu': [
    { name: '팀 피해량 +25%', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { dmgPct: 25 }, note: '기본/EX 적중' },
    { name: '피해량 +15~24%', kind: 'core', gate: { type: 'none' }, value: 18, stats: ['universal'], mods: { dmgPct: 24 }, note: '네온사인 망상: 에테르 속성 피해 시 파티 전체 피해 증가 (전체 파티에서 하나만 유효)' },
  ],
  'nekomata': [],
  'norma': [
    { name: '그로기 피해 배율 +30%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'roles', roles: ['명파'] }, { type: 'faction' }] }, value: 12, stats: ['universal'], mods: { stunDmgPct: 30 }, note: '' },
    { name: '팀 피해량 +20%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'roles', roles: ['명파'] }, { type: 'faction' }] }, value: 12, stats: ['universal'], effects: { dmgPct: 20 }, note: '' },
  ],
  'orphie': [
    { name: '추가 공격 피해량 방어력 무시 +25%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['격파'] }, { type: 'roles', roles: ['지원'] }] }, value: 12, stats: ['universal'], effects: { dmgPct: 25 }, note: '멤버 추가 공격' },
  ],
  'pan-yinhu': [
    { name: '절상 피해 +540(상한)', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['hp', 'universal'], scaling: { stat: 'atk', base: 0, ratio: 0.18, cap: 540, threshold: 0 }, note: '공격력 3000에서 상한' },
    { name: '팀 피해량 +20%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['명파'] }, { type: 'faction' }] }, value: 12, stats: ['universal'], effects: { dmgPct: 20 }, note: '절기 효과' },
  ],
  'phoenix': [
    { name: '이상 피해 치명타 피해 +15%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'faction' }] }, value: 10, stats: ['universal'], effects: { critDmg: 15 }, note: '' },
    { name: '불 속성 피해 +40~56%', kind: 'core', gate: { type: 'none' }, value: 40, stats: ['universal'], elements: ['불'], mods: { dmgPct: 56 }, note: '열반의 첫 깃: 파티 내 캐릭터가 속성 이상 피해에 치명타 시 착용자 불 피해 증가', selfOnly: true },
  ],
  'promia': [
    { name: '팀 개화 피해 +0.35%/마스터리', kind: 'core', gate: { type: 'none' }, value: 8, stats: ['universal'], note: '이상 마스터리 150 초과' },
  ],
  'pulchra': [
    { name: '추가 공격 피해량 +30%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }, { type: 'roles', roles: ['명파'] }] }, value: 12, stats: ['universal'], effects: { dmgPct: 30 }, note: '囚縛 효과' },
  ],
  'pyrois': [],
  'qingyi': [
    { name: '그로기 피해 배율 +80%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['universal'], mods: { stunDmgPct: 80 }, note: '억압 20스택' },
  ],
  'remiel': [
    { name: '팀 공격력 +6/12/40%(레미엘 공격력 비례, 상한 1600)', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'faction' }] }, value: 20, stats: ['atk', 'universal'], effects: { atkFlat: 6 }, note: '이상 1/2/3명 시, 레미엘 초기 공격력 기준 (수치 계산 제외)' },
    { name: '이상 축적 효율 +15%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'faction' }] }, value: 10, stats: ['anomaly', 'universal'], note: '' },
  ],
  'robin': [
    { name: '팀 피해량 +20%', kind: 'core', gate: { type: 'none' }, value: 15, stats: ['universal'], effects: { dmgPct: 20 }, note: '' },
    { name: '그로기 캐릭터 공격력 +800', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['격파'] }, { type: 'roles', roles: ['단조'] }] }, value: 15, stats: ['atk', 'universal'], roles: ['격파'], effects: { atkFlat: 800 }, note: '추가 능력' },
  ],
  'roxy': [
    { name: '그로기 피해 배율 +30% / 그로기 지속 +2초', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'roles', roles: ['명파'] }, { type: 'roles', roles: ['단조'] }] }, value: 15, stats: ['universal'], mods: { stunDmgPct: 30 }, note: '추가 능력', selfOnly: true },
  ],
  'secillia': [
    { name: '팀 공격력 +400~1600', kind: 'core', gate: { type: 'none' }, value: 20, stats: ['atk', 'universal'], effects: { atkFlat: 400 }, note: '3.5 베타 코어: 기본 400, 초기 치확 50% 초과 1%당 +24, 최대 1600 (범위 버프는 수치 계산 제외)' },
    { name: '그로기 피해 배율 +30%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'roles', roles: ['격파'] }, { type: 'faction' }] }, value: 12, stats: ['universal'], mods: { stunDmgPct: 30 }, note: 'EX 특수 공격 적중' },
    { name: '팀 피해량 +15%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'roles', roles: ['격파'] }, { type: 'faction' }] }, value: 10, stats: ['universal'], effects: { dmgPct: 15 }, note: '' },
  ],
  'seed': [],
  'seth': [
    { name: '상태 이상 축적 저항 -20%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'attribute' }, { type: 'faction' }] }, value: 8, stats: ['anomaly', 'universal'], mods: { resShredPct: 20 }, note: '추가 능력' },
  ],
  'severian': [],
  'sicia': [],
  'sigrid': [],
  'soldier-11': [],
  'sunbringer': [
    { name: '절상 피해 +25%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['격파'] }, { type: 'roles', roles: ['방어'] }, { type: 'roles', roles: ['단조'] }] }, value: 15, stats: ['universal'], roles: ['단조'], effects: { lacerationPct: 25 }, note: '' },
  ],
  'vivian': [
    { name: '침식/혼돈 피해 +12%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'attribute' }] }, value: 8, stats: ['anomaly'], elements: ['에테르'], mods: { anomalyDmgMultPct: 12 }, note: '추가 능력: 침식 피해와 침식 혼돈 피해 한정' },
  ],
  'ye-shining': [],
  'yixuan': [],
  'zero-anby': [
    { name: '추가 공격 피해량 +25%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['격파'] }, { type: 'roles', roles: ['지원'] }] }, value: 12, stats: ['universal'], effects: { dmgPct: 25 }, note: '은성 표식 적' },
  ],
  'zhu-yuan': [
    { name: '치명타 확률 +30%', kind: 'additional', gate: { type: 'or', gates: [{ type: 'roles', roles: ['지원'] }, { type: 'faction' }] }, value: 12, stats: ['crit', 'universal'], effects: { critRate: 30 }, note: '연계 공격/궁극기 사용 시' },
  ],
  'anby': [],
  'belina': [],
  'starlight-billy': [],
  'hugie': [],
};

// 돌파(마인드스케이프)로 얻는 파티 버프·약화·협동 공격.
// 적중·상태 유지 같은 조건은 기본 키트 버프와 같이 발동 상태로 계산한다.
export const MINDSCAPE_PARTY_BUFFS: Record<string, PartyBuff[]> = {
  alice: [
    { name: '적 방어력 -20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { defShredPct: 20 }, note: 'M1: 강타 적중 시 30초', selfOnly: true },
    { name: '강타/물리 혼돈 피해 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['anomaly'], elements: ['물리'], mods: { anomalyDmgMultPct: 15 }, note: 'M2: 파티 내 모든 캐릭터 강타 피해 +15%, 물리 혼돈 피해 +15%' },
    { name: '승리 상태 추가 공격', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M6: 아군 적중 시 앨리스 추가 공격', selfOnly: true },
  ],
  anby: [
    { name: '전기 캐릭터 에너지 회복', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 4, stats: ['universal'], elements: ['전기'], note: 'M4: 콤보/궁극기 시 대기 중 전기 캐릭터 에너지 회복' },
  ],
  anton: [
    { name: '치명타 확률 +10%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 10, stats: ['universal'], effects: { critRate: 10 }, note: 'M4: 콤보/궁극기 후 12초' },
  ],
  astra: [
    { name: '적 모든 속성 저항 -18%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resShredPct: 18 }, note: 'M1: 6%×3중첩, 30초' },
    { name: '공격력 버프 강화(35%→54%, 상한 1200→1600)', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['atk', 'universal'], note: 'M2: 아스트라 공격력 비례 (수치 계산 제외)' },
    { name: '특성별 퀵 어시스트 강화', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M4: 강공 추가 피해·이상 축적·격파 그로기 강화' },
  ],
  'ban-yak': [
    { name: '적 불 저항 -10%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 8, stats: ['universal'], elements: ['불'], mods: { resShredPct: 10 }, note: 'M1: 불 속성 피해만, 30초' },
  ],
  burnice: [
    { name: '관통률 +20%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { penRate: 20 }, note: 'M2: 열침투 5중첩 시 아군 공격' },
  ],
  caesar: [
    { name: '적 속성 피해 저항 -15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { resShredPct: 15 }, note: 'M1: 방패 주변 5m' },
    { name: '방패 주인 공격력 +500', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 10, stats: ['atk', 'universal'], effects: { atkFlat: 500 }, note: 'M2: 기존 +1000을 150%로' },
  ],
  secillia: [
    { name: '모든 속성 저항 무시 +15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resIgnorePct: 15 }, note: 'M1: 아군 전체, 추가 협동 공격 포함' },
    { name: '피해량 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { dmgPct: 15 }, note: 'M2: 버프 상태 중 아군 전체' },
    { name: '팀 공격력 보너스 +35%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['atk', 'universal'], note: 'M2: 3.5 베타 코어 팀 공격력 보너스 +35% (범위 버프는 수치 계산 제외)' },
    { name: '궁극기 후 피해량 +30%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 16, stats: ['universal'], effects: { dmgPct: 30 }, note: 'M4: 50초' },
    { name: '합창 상태 추가 공격', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 10, stats: ['universal'], note: 'M6: 아군 공격 시 바람 피해 450% 추가' },
  ],
  sicia: [
    { name: '전기 저항 무시 +5%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 6, stats: ['universal'], elements: ['전기'], mods: { resIgnorePct: 5 }, note: 'M1: 아군 전체' },
    { name: '부식골 추가 발동', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M6: 아군 공격 시 추가 부식골', selfOnly: true },
  ],
  corin: [
    { name: '적 물리 저항 -10%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 8, stats: ['universal'], elements: ['물리'], mods: { resShredPct: 10 }, note: 'M2: 0.5%×20중첩, 5초', selfOnly: true },
  ],
  dialyn: [
    { name: '모든 속성 저항 무시 +15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resIgnorePct: 15 }, note: 'M1: 압도적 긍정 상태' },
    { name: '피해량 +15% / 그로기 피해 배율 +20%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 20, stats: ['universal'], effects: { dmgPct: 15 }, mods: { stunDmgPct: 20 }, note: 'M2: 악성 불만 대상' },
    { name: '애프터톤 추가 공격', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M6: 아군 궁극기 후 추가 공격' },
  ],
  grace: [
    { name: '아군 전체 에너지 회복', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 5, stats: ['universal'], note: 'M1: 기본 공격 4타 적중 시 아군 전체 에너지 회복' },
    { name: '적 전기 저항 -8.5%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 8, stats: ['universal'], elements: ['전기'], mods: { resShredPct: 8.5 }, note: 'M2: 8초' },
  ],
  jane: [
    { name: '방어력 무시 +15% / 강타 치명타 피해 +50%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 16, stats: ['universal'], mods: { defShredPct: 15 }, note: 'M2: 물린 상처 대상', selfOnly: true },
    { name: '이상 피해 +18%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 14, stats: ['anomaly'], mods: { anomalyDmgMultPct: 18 }, note: 'M4: 파티 내 모든 캐릭터 속성 이상 피해 +18% (15초)' },
    { name: '추가 공격', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M6: 아군 강타 치명타 시 제인 추가 공격', selfOnly: true },
  ],
  jufufu: [
    { name: '그로기 피해 배율 +35%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { stunDmgPct: 35 }, note: 'M1: 그로기 적에게 연계 공격 적중, 30초' },
    { name: '치명타 피해 +22%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 14, stats: ['universal'], effects: { critDmg: 22 }, note: 'M2: 호랑이 포효 상태' },
  ],
  kafka: [
    { name: '혼돈 피해 +25%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['anomaly'], mods: { disorderDmgMultPct: 25 }, note: 'M1: 아군 전체 혼돈 피해' },
    { name: '라이트닝 서지 추가 발동', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M4: 아군 연계 공격 시 혼돈 피해 60% 추가', selfOnly: true },
  ],
  lighter: [
    { name: '얼음/불 저항 -10% 추가', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 8, stats: ['universal'], elements: ['얼음', '불'], mods: { resShredPct: 10 }, note: 'M1: 붕괴 효과 강화(그로기 +5초 포함)' },
    { name: '그로기 피해 배율 +25%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { stunDmgPct: 25 }, note: 'M2: 붕괴 적 그로기 피해 배율 +25%' },
    { name: '얼음·불 피해 증가 120%로 상향', kind: 'mindscape', mindscape: 2, gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }] }, value: 10, stats: ['universal'], elements: ['얼음', '불'], effects: { elementDmg: 15 }, note: 'M2: 피해 증가 120%, 최대 75%→90%' },
  ],
  lucia: [
    { name: '꿈의 자장가 재적용', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 6, stats: ['universal'], note: 'M1: 아군 전체 지속 시간 연장 및 데시벨 생성 효율' },
    { name: '관입 피해 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], roles: ['명파'], effects: { sheerDmgPct: 15 }, note: 'M2: 다크브레이커 상태, 에테르 베일: 샘물 안' },
    { name: '아군 전체 데시벨 +100', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 4, stats: ['universal'], note: 'M4: 에테르 베일 활성/연장 시 15초마다' },
  ],
  lucy: [
    { name: '아군 전체 응원 상태 부여', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 4, stats: ['universal'], note: 'M2: 연계 공격/궁극기 시 응원 상태 10초' },
    { name: '치명타 피해 +10%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 10, stats: ['universal'], effects: { critDmg: 10 }, note: 'M4: 응원 상태 아군' },
    { name: '멧돼지 추가 폭발', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M6: 아군 EX 특수 공격 시 추가 폭발 및 응원 연장' },
  ],
  miyabi: [
    { name: '이상 축적 효율 +20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 8, stats: ['anomaly'], note: 'M1: 서리 연소 제거 시 아군 전체 10초' },
  ],
  'nangong-wu': [
    { name: '적 모든 속성 저항 -18%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resShredPct: 18 }, note: 'M1: 40초' },
    { name: '그로기 피해 배율 +30%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { stunDmgPct: 30 }, note: 'M2: 추가 능력 그로기 배율 상향' },
  ],
  nicole: [
    { name: '치명타 확률 +15%', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { critRate: 15 }, note: 'M6: 에너지 장 적중 시 1.5%×10중첩, 12초' },
  ],
  norma: [
    { name: '적 모든 속성 저항 -15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { resShredPct: 15 }, note: 'M1: 15초', selfOnly: true },
    { name: '그로기 피해 배율 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'roles', roles: ['명파'] }, { type: 'faction' }] }, value: 8, stats: ['universal'], mods: { stunDmgPct: 15 }, note: 'M2: 그로기 배율 6%로 증가', selfOnly: true },
    { name: '연계 공격 데시벨 +200', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 4, stats: ['universal'], note: 'M4: 예열 챔버 소모 시 노르마와 해당 캐릭터' },
    { name: '미사일 폭격 추가 공격', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 10, stats: ['universal'], note: 'M6: 아군 그로기 시 6초간 폭격' },
  ],
  orphie: [
    { name: '공격력 +130~700 (에너지 회복 비례)', kind: 'core', gate: { type: 'none' }, value: 16, stats: ['atk', 'universal'], scaling: { stat: 'energyRegen', base: 280, baseByCore: [130, 155, 180, 205, 230, 255, 280], threshold: 1.6, ratio: 200, cap: 700, capByCore: [340, 400, 460, 520, 580, 640, 700], effectStat: 'atkFlat' }, effects: { atkFlat: 130 }, note: '에너지 회복 1.6 이상일 때 +20/0.1' },
    { name: '피해량 +20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], effects: { dmgPct: 20 }, note: 'M1: 제로인 에이전트' },
  ],
  'pan-yinhu': [
    { name: '피해량 +10%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 10, stats: ['universal'], effects: { dmgPct: 10 }, note: 'M1: 기력 고갈 대상', selfOnly: true },
  ],
  promia: [
    { name: '방어력 무시 +20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['anomaly'], mods: { defShredPct: 20 }, note: 'M1: 죄책감 대상, 파티 내 모든 캐릭터 난개 시' },
  ],
  pulchra: [
    { name: '속박 함정 모든 피해 +30%', kind: 'mindscape', mindscape: 6, gate: { type: 'or', gates: [{ type: 'roles', roles: ['강공'] }, { type: 'faction' }, { type: 'roles', roles: ['명파'] }] }, value: 20, stats: ['universal'], mods: { receivedIncreasePct: 30 }, note: 'M6: 추가 공격 외 모든 피해에도 적용', selfOnly: true },
  ],
  qingyi: [
    { name: '적 방어력 -15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { defShredPct: 15 }, note: 'M1: EX 기본 공격 적중 시 15초', selfOnly: true },
    { name: '그로기 피해 배율 +28%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { stunDmgPct: 28 }, note: 'M2: 토벌 스택 배율 135%로 증가', selfOnly: true },
    { name: '적 속성 피해 저항 -20%', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resShredPct: 20 }, note: 'M6: 15초' },
  ],
  remiel: [
    { name: '이상 피해 +10%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 10, stats: ['anomaly'], mods: { anomalyDmgMultPct: 10 }, note: 'M1: 위상 흐름 상태, 다른 아군 전체' },
    { name: '방어력 무시 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['anomaly'], mods: { defShredPct: 15 }, note: 'M2: 각성 대상, 이상 캐릭터 공격' },
  ],
  rina: [
    { name: '관통률 버프 130%로 증가', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 10, stats: ['universal'], note: 'M1: 기존 관통률 버프의 130%, 최대 30%→39%, 지속 +5.5초 (수치 계산 제외)' },
    { name: '전기 피해 +15%', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 12, stats: ['universal'], elements: ['전기'], effects: { elementDmg: 15 }, note: 'M6: 8초' },
  ],
  robin: [
    { name: '방어력 무시 +20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 16, stats: ['universal'], mods: { defShredPct: 20 }, note: 'M1: 액센트 비트 소모 시 80초', selfOnly: true },
    { name: '모든 속성 저항 무시 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resIgnorePct: 15 }, note: 'M2: 추가 공격 후 20초', selfOnly: true },
    { name: '예리 피해 +15%', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 10, stats: ['universal'], roles: ['단조'], effects: { sharpDmgPct: 15 }, note: 'M6: 가디언 아리아 적용 단조 캐릭터', selfOnly: true },
  ],
  roxy: [
    { name: '치명타 피해 +0.4%/1% 치명타 확률', kind: 'core', gate: { type: 'none' }, value: 12, stats: ['crit', 'universal'], scaling: { stat: 'critRate', ratio: 0.4, cap: 40, effectStat: 'critDmg' }, effects: { critDmg: 0 }, note: '비-아머러, 최대 40%' },
    { name: '적 모든 속성 저항 -15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resShredPct: 15 }, note: 'M1: 50초' },
    { name: '그로기 피해 배율 +30%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { stunDmgPct: 30 }, note: 'M2: EX 특수 공격 적중 시 그로기 종료까지', selfOnly: true },
  ],
  seed: [
    { name: '방어력 무시 +20%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { defShredPct: 20 }, note: 'M2: 포위 상태 아군' },
  ],
  seth: [
    { name: '이상 마스터리 버프 지속 +10초', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 5, stats: ['anomaly'], note: 'M1: 보호막 종료 후 지속' },
  ],
  soukaku: [
    { name: '버프 지속 시간 +8초', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 5, stats: ['universal'], note: 'M1: 깃발/추가 능력 지속' },
    { name: '적 얼음 저항 -10%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 8, stats: ['universal'], elements: ['얼음'], mods: { resShredPct: 10 }, note: 'M4: 깃발 적중 시 8초' },
  ],
  sunbringer: [
    { name: '맹공/엠버마크 축적 +35%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 10, stats: ['universal'], note: 'M2: 아군 맹공 피해·엠버마크 축적' },
  ],
  suna: [
    { name: '적 방어력 -21%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 15, stats: ['universal'], mods: { defShredPct: 21 }, note: 'M1: 고양이 시선 7%×3중첩, 40초' },
    { name: '공격력 +10%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { atkPct: 10 }, note: 'M2: 에테르 베일 안 아군 전체' },
    { name: '피해량 +18%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 16, stats: ['universal'], effects: { dmgPct: 18 }, note: 'M4: 궁극기 후 60초' },
    { name: '고양이 시선 피해 +50%', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { dmgPct: 50 }, note: 'M6: 집중 창작 상태' },
  ],
  trigger: [
    { name: '그로기 피해 배율 +20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 12, stats: ['universal'], mods: { stunDmgPct: 20 }, note: 'M1: 코어 패시브 추가' },
    { name: '치명타 피해 +24%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 16, stats: ['universal'], effects: { critDmg: 24 }, note: 'M2: 헌터의 시선 6%×4중첩, 10초' },
    { name: '협조 지원 추가 공격', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M4: 아군 기본 공격 시 추가 피해/그로기' },
  ],
  belina: [
    { name: '바람 저항 무시 +20%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 10, stats: ['universal'], elements: ['바람'], mods: { resIgnorePct: 20 }, note: 'M1: 아군 윈드스웹 피해' },
    { name: '윈드스웹/보텍스 피해 증가 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { dmgPct: 15 }, note: 'M2: 추가 능력 피해 증가 효과 상향', selfOnly: true },
  ],
  vivian: [
    { name: '이상/혼돈 피해 +16%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['anomaly'], mods: { anomalyDmgMultPct: 16 }, note: 'M1: 예언 상태 적이 받는 피해' },
  ],
  yanagi: [
    { name: '관통률 +16%', kind: 'mindscape', mindscape: 4, gate: { type: 'none' }, value: 12, stats: ['universal'], effects: { penRate: 16 }, note: 'M4: 노출 상태 적 공격 시 15초' },
  ],
  yixuan: [
    { name: '천둥 추가 공격', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 8, stats: ['universal'], note: 'M1: 아군 적중 시 추가 번개(6초마다)', selfOnly: true },
  ],
  yuzuha: [
    { name: '적 모든 속성 저항 -10%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 10, stats: ['universal'], mods: { resShredPct: 10 }, note: 'M1: 달콤한 겁 상태' },
    { name: '이상/혼돈 피해 버프 +6%p', kind: 'mindscape', mindscape: 1, gate: { type: 'or', gates: [{ type: 'roles', roles: ['이상'] }, { type: 'faction' }] }, value: 8, stats: ['anomaly'], mods: { anomalyDmgMultPct: 6 }, note: 'M1: 추가 능력 버프 130%로 증가' },
    { name: '피해량 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 16, stats: ['universal'], effects: { dmgPct: 15 }, note: 'M2: 40초, 이상 축적 +15% 포함' },
    { name: '혼돈 피해 배율 +315%', kind: 'mindscape', mindscape: 6, gate: { type: 'none' }, value: 20, stats: ['anomaly'], mods: { disorderDmgMultPct: 315 }, note: 'M6: 강력한 포탄 적중 시 105%×3중첩, 40초' },
  ],
  zhao: [
    { name: '모든 속성 저항 무시 +15%', kind: 'mindscape', mindscape: 1, gate: { type: 'none' }, value: 14, stats: ['universal'], mods: { resIgnorePct: 15 }, note: 'M1: 교대 후 50초' },
    { name: '공격력 +15%', kind: 'mindscape', mindscape: 2, gate: { type: 'none' }, value: 14, stats: ['universal'], effects: { atkPct: 15 }, note: 'M2: HP 회복 시 다른 아군 50초' },
  ],
};
