// 이상계수·추가배율·광휘(레미엘) 표.
// 출처: 사용자 공유 스프레드시트 '이상계수 도출용 시트'(숨김)와 '이상 계산기' 4-2/4-3 영역.
// Nanoka 3.5.3과 다른 값은 주석으로 표시하고, 권장안(Nanoka 3.5.3)을 적용했다.

export type AnomalyAttribute = '연소' | '침식' | '감전' | '쇄빙' | '강타' | '풍화';
export type AnomalyAttributeWithFrost = AnomalyAttribute | '서리';
export type AnomalyAttributeWithWind = AnomalyAttributeWithFrost;

export const ANOMALY_ATTRIBUTES: AnomalyAttribute[] = ['연소', '침식', '감전', '쇄빙', '강타', '풍화'];
export const ANOMALY_ATTRIBUTES_WITH_FROST: AnomalyAttributeWithFrost[] = [...ANOMALY_ATTRIBUTES, '서리'];

/** 속성 이상 1틱 기본 계수(%) */
export const ATTRIBUTE_BASE_PCT: Record<AnomalyAttribute, number> = {
  연소: 50,
  침식: 62.5,
  감전: 125,
  쇄빙: 500,
  강타: 713,
  풍화: 1250,
};

export interface AnomalyTimeRow {
  base: number;
  timeCoeff: number;
  /** 최대 적용 시간(초). 없으면 제한 없음 */
  maxSeconds?: number;
  note?: string;
}

/** 혼돈: 기본배율 + 시간계수 × 잔여시간(내림) */
export const CHAOS_TABLE: Record<AnomalyAttributeWithFrost, AnomalyTimeRow> = {
  연소: { base: 450, timeCoeff: 100 },
  침식: { base: 450, timeCoeff: 125 },
  감전: { base: 450, timeCoeff: 125 },
  쇄빙: { base: 450, timeCoeff: 7.5 },
  강타: { base: 450, timeCoeff: 7.5 },
  서리: { base: 600, timeCoeff: 75, maxSeconds: 20 },
  // 시트 숨김 값. 게임 규칙상 풍화는 혼돈을 일으키지 않지만 시트 계산을 그대로 따른다.
  풍화: { base: 100, timeCoeff: 0, note: '시트 값(게임 규칙과 불일치, 시트 예외)' },
};

/** 난류: 기본배율 + 시간계수 × 잔여시간(내림). 시트에 풍화 난류는 없다. */
export const TURBULENCE_TABLE: Record<AnomalyAttributeWithFrost, AnomalyTimeRow> = {
  연소: { base: 900, timeCoeff: 100 },
  침식: { base: 650, timeCoeff: 125 },
  감전: { base: 650, timeCoeff: 125 },
  쇄빙: { base: 1300, timeCoeff: 7.5 },
  강타: { base: 800, timeCoeff: 7.5 },
  서리: { base: 0, timeCoeff: 75 },
  풍화: { base: 0, timeCoeff: 0, note: '시트에 없는 항목' },
};

export type NanGaeCharacterName = '벨리나' | '프로미아' | '남궁우' | '아리아' | '그레이스' | '버니스' | '비비안';
export const NANGAE_CHARACTER_NAMES: NanGaeCharacterName[] = [
  '벨리나', '프로미아', '남궁우', '아리아', '그레이스', '버니스', '비비안',
];

export interface NanGaeItem {
  key: string;
  label: string;
  /** 속성별 표인 캐릭터만 지정 */
  attribute?: AnomalyAttribute;
  /** 시트 원본 배율(%) */
  sheetPct: number;
  /** 앱에서 쓰는 배율(%). 권장안 반영 후 */
  pct: number;
  /** 10pt당 배율이면 보정 스탯 종류 */
  statScale?: 'initialMastery' | 'combatMastery';
  note?: string;
}

const attrItems = (
  pctByAttr: Record<AnomalyAttribute, number>,
  sheetByAttr?: Partial<Record<AnomalyAttribute, number>>,
  statScale?: NanGaeItem['statScale'],
  notes?: Partial<Record<AnomalyAttribute, string>>,
): NanGaeItem[] =>
  ANOMALY_ATTRIBUTES.map((attr) => ({
    key: attr,
    label: attr,
    attribute: attr,
    sheetPct: sheetByAttr?.[attr] ?? pctByAttr[attr],
    pct: pctByAttr[attr],
    statScale,
    note: notes?.[attr],
  }));

export const NANGAE_TABLE: Record<NanGaeCharacterName, NanGaeItem[]> = {
  벨리나: [
    { key: 'aoe', label: '광역 사이클론', sheetPct: 255, pct: 255 },
    { key: 'st', label: '국소 사이클론', sheetPct: 145, pct: 145 },
    { key: 'ult', label: '궁극기', sheetPct: 680, pct: 680 },
  ],
  프로미아: [
    { key: 'exec', label: '처형식·단행', sheetPct: 635, pct: 635 },
    {
      key: 'exec-m2',
      label: '처형식·단행(M2)',
      sheetPct: 755,
      pct: 755,
      note: '시트 값 유지. Nanoka 돌파2 “배율 120% 증가”와 불일치(635×2.2=1397) — 확인 필요',
    },
    { key: 'combo', label: '콤보 스킬', sheetPct: 100, pct: 100 },
    { key: 'ult', label: '궁극기', sheetPct: 250, pct: 250 },
  ],
  남궁우: attrItems(
    { 연소: 450, 침식: 450, 감전: 450, 쇄빙: 450, 강타: 449.19, 풍화: 450 },
  ),
  아리아: attrItems(
    { 연소: 17.85, 침식: 17.1875, 감전: 17.875, 쇄빙: 18, 강타: 17.825, 풍화: 17.5 },
    undefined,
    'initialMastery',
  ).map((item) => ({
    ...item,
    note: '10pt당 배율 × 마을 이상 장악력/10',
  })),
  그레이스: attrItems(
    { 연소: 350, 침식: 350, 감전: 357, 쇄빙: 350, 강타: 356.5, 풍화: 350 },
    { 연소: 350, 침식: 350, 감전: 350, 쇄빙: 350, 강타: 356.5, 풍화: 350 },
    undefined,
    { 감전: '시트 350 → Nanoka 3.5.3 [펄스] 난개 357 적용' },
  ),
  버니스: attrItems(
    { 연소: 300, 침식: 300, 감전: 300, 쇄빙: 300, 강타: 285.2, 풍화: 300 },
  ),
  비비안: attrItems(
    { 연소: 4, 침식: 4, 감전: 4, 쇄빙: 5.4, 강타: 5.4, 풍화: 4 },
    { 연소: 4, 침식: 3.84375, 감전: 4, 쇄빙: 5.4, 강타: 5.3475, 풍화: 4 },
    'combatMastery',
    {
      침식: '시트 3.84375 → Nanoka 3.5.3 4 적용',
      강타: '시트 5.3475 → Nanoka 3.5.3 5.4 적용',
    },
  ).map((item) => ({
    ...item,
    note: [item.note, '10pt당 배율 × 컴뱃 이상 마스터리/10'].filter(Boolean).join(' / '),
  })),
};

export interface NanGaeResult {
  item: NanGaeItem;
  coefficientPct: number;
  note: string;
}

/** 난개 최종 계수(%). 아리아·비비안은 스탯/10을 곱한다. 스탯이 0이면 0을 돌려준다. */
export function calcNanGae(character: NanGaeCharacterName, itemKeyOrAttr: string, stat = 0): NanGaeResult {
  const items = NANGAE_TABLE[character];
  const item =
    items.find((i) => i.key === itemKeyOrAttr) ??
    items.find((i) => i.attribute === itemKeyOrAttr) ??
    items[0];
  const statFactor = item.statScale ? Math.max(0, stat) / 10 : 1;
  const coefficientPct = item.pct * statFactor;
  const parts = [`${character} ${item.label} ${item.pct}%`];
  if (item.statScale) parts.push(`× ${item.statScale === 'initialMastery' ? '마을 이상 장악력' : '컴뱃 이상 마스터리'} ${stat}/10`);
  if (item.note) parts.push(item.note);
  return { item, coefficientPct, note: parts.join(' · ') };
}

// ============================================================
// 추가배율 계산기
// ============================================================

export type AdditionalCharacter = '아리아' | '남궁우' | '제인' | '벨리나' | '앨리스';
export const ADDITIONAL_CHARACTERS: AdditionalCharacter[] = ['아리아', '남궁우', '제인', '벨리나', '앨리스'];

export interface AdditionalOption {
  key: string;
  label: string;
  multiplier: number;
  note?: string;
}

const staticOptions = (
  rows: { key: string; label: string; value: number; note?: string }[],
): AdditionalOption[] => rows.map((row) => ({ key: row.key, label: row.label, multiplier: row.value, note: row.note }));

const ADDITIONAL_STATIC: Record<'아리아' | '남궁우' | '제인', AdditionalOption[]> = {
  아리아: staticOptions([
    { key: 'c0-nogroggy', label: '명함 비그로기', value: 1.0 },
    { key: 'c0-groggy', label: '명함 그로기', value: 1.5 },
    { key: 'c1-nogroggy', label: '1돌 비그로기', value: 1.25, note: '초기 이상 장악력 250 이상 전제(치명타 확률 100%)' },
    { key: 'c1-groggy', label: '1돌 그로기', value: 1.875, note: '초기 이상 장악력 250 이상 전제(치명타 확률 100%)' },
  ]),
  남궁우: staticOptions([
    { key: 's1', label: '1스택', value: 1.25 },
    { key: 's2', label: '2스택', value: 1.5 },
    { key: 's3', label: '3스택', value: 1.75 },
    { key: 's4', label: '4스택', value: 2.0 },
    { key: 'm2-s1', label: '(M2) 1스택', value: 1.35 },
    { key: 'm2-s2', label: '(M2) 2스택', value: 1.7 },
    { key: 'm2-s3', label: '(M2) 3스택', value: 2.05 },
    { key: 'm2-s4', label: '(M2) 4스택', value: 2.4 },
  ]),
  제인: staticOptions([
    { key: 'c0', label: '2돌 미만', value: 1.5 },
    { key: 'c0-as', label: '2돌 미만(as)', value: 1.8, note: '(as)=잠재력 각성 최대(+30% 치명타 피해)로 해석' },
    { key: 'c2', label: '2돌 이상', value: 2.0 },
    { key: 'c2-as', label: '2돌 이상(as)', value: 2.3, note: '(as)=잠재력 각성 최대(+30% 치명타 피해)로 해석' },
  ]),
};

/** 캐릭터별 추가배율 항목. 벨리나(6돌)·앨리스는 시간(초)으로 계산한다. */
export function additionalOptions(character: AdditionalCharacter): AdditionalOption[] {
  if (character === '벨리나') {
    return Array.from({ length: 16 }, (_, i) => {
      const sec = i + 1;
      return {
        key: `${sec}s`,
        label: sec === 16 ? '16초 이상' : `${sec}초`,
        multiplier: sec === 16 ? 1.4 : 1 + 0.025 * sec,
        note: '벨리나 6돌: 풍화 잔여시간 1초당 +2.5%, 최대 +40%',
      };
    });
  }
  if (character === '앨리스') {
    return Array.from({ length: 10 }, (_, i) => {
      const sec = i + 1;
      return {
        key: `${sec}s`,
        label: `${sec}초`,
        multiplier: 1 + 0.18 * sec,
        note: '앨리스 핵심 패시브: 1초당 +18%, 최대 +180% (시트 추가배율 드롭다운에는 없음)',
      };
    });
  }
  return ADDITIONAL_STATIC[character];
}

export function calcAdditionalMultiplier(character: AdditionalCharacter, key: string): AdditionalOption {
  const options = additionalOptions(character);
  return options.find((o) => o.key === key) ?? options[0];
}

// ============================================================
// 광휘(레미엘) 및 전용 엔진
// ============================================================

export type GlimmerSkillKey = 'normalHold' | 'enhancedHold' | 'assist' | 'ultimate';

export interface GlimmerSkill {
  key: GlimmerSkillKey;
  label: string;
  /** 11~16레벨 기본배율(%) */
  levels: number[];
  note?: string;
}

export const GLIMMER_LEVELS = [11, 12, 13, 14, 15, 16] as const;

export const GLIMMER_SKILLS: GlimmerSkill[] = [
  { key: 'normalHold', label: '일반평꾹', levels: [155, 160, 165, 170, 175, 180], note: 'CAL 100 + 5×L' },
  { key: 'enhancedHold', label: '강화평꾹', levels: [310, 320, 330, 340, 350, 360], note: 'CAL 200 + 10×L' },
  { key: 'assist', label: '지원스킬', levels: [310, 320, 330, 340, 350, 360], note: 'CAL 200 + 10×L' },
  { key: 'ultimate', label: '궁극기', levels: [325.5, 336, 346.5, 357, 367.5, 378], note: 'CAL 210 + 10.5×L' },
];

export function glimmerBasePct(skill: GlimmerSkillKey, level: number): number {
  const row = GLIMMER_SKILLS.find((s) => s.key === skill) ?? GLIMMER_SKILLS[3];
  const lv = Math.max(11, Math.min(16, Math.round(level)));
  return row.levels[lv - 11];
}

/** 광휘 최종 계수(%): 기본배율 × (1 + 0.002 × 이상마) × (4돌 이상이면 1.12). */
export function glimmerCoefficientPct(
  skill: GlimmerSkillKey,
  level: number,
  anomalyMastery: number,
  mindscape4: boolean,
): { basePct: number; coefficientPct: number; note: string } {
  const basePct = glimmerBasePct(skill, level);
  const fourSet = mindscape4 ? 1.12 : 1;
  const coefficientPct = basePct * (1 + 0.002 * Math.max(0, anomalyMastery)) * fourSet;
  const skillLabel = GLIMMER_SKILLS.find((s) => s.key === skill)?.label ?? skill;
  return {
    basePct,
    coefficientPct,
    note: `광휘 ${skillLabel} ${level}레벨 ${basePct}% × (1+0.002×${anomalyMastery})${mindscape4 ? ' × 1.12(4돌)' : ''}`,
  };
}

/** 레미엘 전용 엔진 '돌아온 날개의 시'(14158) 재련별 자신 속성 이상 피해 증가(%). 0=대체 엔진. */
export const REMIEL_ENGINE_ANOMALY_PCT = [0, 20, 23, 26, 29, 32] as const;

export function remielEngineAnomalyPct(rank: number): number {
  const r = Math.max(0, Math.min(5, Math.round(rank)));
  return REMIEL_ENGINE_ANOMALY_PCT[r];
}

/** 레미엘 전용 계산기의 이상피증 = 1.15 + 보정 + 강습 이상피증 + 전엔 재련값. */
export function remielAnomalyDmgMult({
  engineRank = 0,
  anomalyBonusPct = 0,
  assaultAnomalyPct = 0,
}: {
  engineRank?: number;
  anomalyBonusPct?: number;
  assaultAnomalyPct?: number;
}): number {
  return 1.15 + (engineRank > 0 ? remielEngineAnomalyPct(engineRank) : 0) / 100 + anomalyBonusPct / 100 + assaultAnomalyPct / 100;
}

/** 레미엘 변이계수 = 1 + (이상마×0.02 + 3이상 편성 10%p + 2돌 20%p)%. */
export function remielVariation({
  anomalyMastery,
  threeAnomaly = false,
  mindscape2 = false,
}: {
  anomalyMastery: number;
  threeAnomaly?: boolean;
  mindscape2?: boolean;
}): number {
  return 1 + (Math.max(0, anomalyMastery) * 0.02 + (threeAnomaly ? 10 : 0) + (mindscape2 ? 20 : 0)) / 100;
}
