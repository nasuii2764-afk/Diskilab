// 도메인 타입 — 모든 화면·저장소·시뮬레이션이 공유하는 단일 계약.

export type SubstatId =
  | 'critRate'
  | 'critDmg'
  | 'atkPct'
  | 'atkFlat'
  | 'hpPct'
  | 'hpFlat'
  | 'defPct'
  | 'defFlat'
  | 'anomalyMastery'
  | 'penFlat';

export type MainStatId =
  | SubstatId
  | 'dmgPhysical'
  | 'dmgFire'
  | 'dmgIce'
  | 'dmgElectric'
  | 'dmgEther'
  | 'dmgWind'
  | 'penRate'
  | 'impactPct'
  | 'anomalyProficiencyPct'
  | 'energyRegenPct';

export interface SubstatEntry {
  id: SubstatId;
  rolls: number;
}

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  /** 충격력 */
  impact: number;
  /** 치명타 확률(%) */
  critRate: number;
  /** 치명타 피해(%) */
  critDmg: number;
  /** 이상 마스터리 — 이상 피해량을 높이는 고정 수치 */
  anomalyProficiency: number;
  /** 이상 장악력 — 이상 축적 효율을 높이는 기본 수치(6번 주옵션은 %로 표기) */
  anomalyMastery: number;
  /** 관통률(%) */
  penRate: number;
  /** 에너지 자동 회복(소수점 한 자리) */
  energyRegen: number;
  /** 구버전 호환: 화면에서 입력받지 않는다. */
  penFlat: number;
  /** 구버전 호환: 화면에서 입력받지 않는다. */
  enemyDef: number;
  /** 단조 전용: 기본 절상 피해(%). 기본값 150. */
  sheerDmg: number;
  /** 명파 전용: 관입력. 최종 스탯에서 자동 계산한다. */
  impulsePower: number;
}

export type BuildStatId =
  | 'atkPct'
  | 'atkFlat'
  | 'hpPct'
  | 'hpFlat'
  | 'defPct'
  | 'defFlat'
  | 'impactPct'
  | 'impactFlat'
  | 'critRate'
  | 'critDmg'
  | 'penRate'
  | 'anomalyMastery'
  | 'anomalyProficiency'
  | 'energyPct'
  | 'energyFlat'
  | 'dmgPct'
  | 'normalDmgPct'
  | 'lacerationPct'
  | 'sharpDmgPct'
  | 'sheerDmgPct'
  | 'dazePct'
  | 'elementDmg';

/** 프리셋에 직접 더하는 추가 효과. 엔진 패시브·코어 패시브·파티 버프를 수동으로 보완한다. */
export interface PresetBuff {
  id: string;
  label: string;
  stat: BuildStatId;
  value: number;
}

/** 프리셋이 저장하는 캐릭터 빌드. 없으면 구버전 프리셋으로 취급한다. */
export interface PresetBuild {
  /** 카탈로그 캐릭터 id. 1671 같은 Nanoka 숫자 id가 아니다. */
  characterId?: string;
  engineId?: string | null;
  /** 엔진 중첩(1~5). */
  engineRank?: number;
  /** 돌파 0~6. */
  mindscape?: number;
  /** 핵심 패시브 0~6. 가장 높은 단계 하나만 적용한다. */
  coreLevel?: number;
  /** 잠재력 영상 0~6. 해당 캐릭터만 유효하며, 가장 높은 단계 하나만 적용한다. */
  potential?: number;
  /** 추가 능력 발동. 조건부 효과는 기본 발동이다. */
  additionalAbility?: boolean;
  /** 4세트 효과 id(Nanoka 숫자 id). */
  set4Id?: string | null;
  /** 2세트 효과 id(Nanoka 숫자 id). 하위 호환용 단일 값. */
  set2Id?: string | null;
  /** 2세트 효과 id 목록 (2+2+2 조합에서 여러 개). */
  set2Ids?: string[] | null;
  /** 조건부 4세트를 최대 중첩으로 계산한다. */
  conditional?: boolean;
  /** 1~6번 디스크. 길이가 6보다 짧으면 빈 디스크로 보정한다. */
  disks?: DiskState[];
  /** 마을 치명타 확률 목표(%). */
  critTarget?: number;
  /** 수동 추가 효과. */
  buffs?: PresetBuff[];
  /** 디스크 밖에서 오는 속성 피해 보너스(%). */
  elementDmgBonus?: number;
  /** 파티 버프로 깎는 적 방어력 감소(%). 관통·방깎 효율표 자동 채우기에 쓴다. */
  defShred?: number;
}

export interface Preset {
  id: string;
  name: string;
  notes: string;
  /** 카탈로그 기준 역할. 기초 스탯 입력 항목을 고르는 데 쓴다. 비어 있어도 저장된다. */
  role?: string;
  /** 카탈로그 기준 속성. */
  element?: string;
  /** 캐릭터·엔진·세트·돌파를 저장하는 새 빌드. 구버전 프리셋에는 없다. */
  build?: PresetBuild;
  base: BaseStats;
  weights: Record<SubstatId, number>;
  valid: SubstatId[];
  targetMode: 'uniform' | 'perSlot';
  uniformTarget: number;
  slotTargets: number[];
  setIds: string[];
  slotMainGoals: Record<number, MainStatId[]>;
  createdAt: number;
  updatedAt: number;
}

export interface DiscSet {
  id: string;
  name: string;
  tags: string[];
  note: string;
  createdAt: number;
}

export interface GradeBand {
  label: string;
  min: number;
}

export type Axis = 'atk' | 'crit' | 'anomaly' | 'survival' | 'composite';

export type StatVector = Record<Axis, number>;

export interface ProfileComponents {
  hits: number;
  weightQuality: number;
  statFit: number;
  goalProbability: number;
  custom: number;
}

export interface EvaluationProfile {
  id: string;
  name: string;
  weights: Record<SubstatId, number>;
  components: ProfileComponents;
  statVector: StatVector;
  gradeBands: GradeBand[];
  customScore: number;
  createdAt: number;
  updatedAt: number;
}

export interface DiskState {
  slot: number;
  mainStat: MainStatId;
  level: number;
  initialLines: 3 | 4;
  setId: string | null;
  substats: SubstatEntry[];
}

export type BadgeId = 'achieved' | 'strong' | 'possible' | 'discouraged' | 'discard';

/** 사용자가 기록한 실제 결과. 미기록(undefined)은 추천 정확도 집계에서 제외한다. */
export type RecordOutcome = 'keep' | 'discard';

export interface HitAnalysis {
  hits: number;
  target: number;
  lines: number;
  validLines: number;
  validRolls: number;
  needMore: number;
  eventsLeft: number;
  rollsLeft: number;
  unlockPending: boolean;
  unlockProb: number | null;
  currentHitRate: number;
  successProb: number;
  expectedHits: number;
  maxReachable: number;
  missBudget: number | null;
  poolSize: number;
  validPool: number;
  perLevel: { level: number; pTarget: number; expectedHits: number }[];
  assumptions: string[];
  model: { id: string; version: string };
}

export interface Badge {
  id: BadgeId;
  title: string;
  tone: 'ok' | 'good' | 'warn' | 'bad' | 'dead';
  probabilityText: string;
  verdictText: string;
  reasons: string[];
  filterFailed: 'set' | 'main' | 'both' | null;
}

export interface StopRules {
  enabled: boolean;
  goalReached: boolean;
  successBelowOn: boolean;
  successBelow: number;
  failStreakOn: boolean;
  failStreak: number;
  levelAtLeastOn: boolean;
  levelAtLeast: number;
  impossible: boolean;
  scoreDrop: boolean;
}

export interface SimStep {
  index: number;
  level: number;
  action: 'unlock' | 'roll' | 'stop';
  substatId: SubstatId | null;
  rollValue: number | null;
  hitsBefore: number;
  hitsAfter: number;
  scoreBefore: number;
  scoreAfter: number;
  probBefore: number;
  probAfter: number;
  stopRule: string | null;
}

/** 계산기에서 사용자가 적용한 디스크 변경 스냅샷(강화 재현용). */
export interface DiskSnapshotStep {
  index: number;
  at: number;
  label: string;
  changes: string[];
  disk: DiskState;
  level: number;
  hits: number;
  target: number;
  validLines: number;
  validRolls: number;
  score: number;
  successProb: number;
  expectedHits: number;
}

export interface UpgradeRecord {
  id: string;
  name: string;
  createdAt: number;
  origin: 'manual-calc' | 'sim';
  presetId: string;
  presetName: string;
  profileId: string;
  profileName: string;
  setId: string | null;
  setName: string | null;
  slot: number;
  mainStat: MainStatId;
  initialLines: 3 | 4;
  initialLevel: number;
  initialSubstats: SubstatEntry[];
  /** 저장 시점 유효 옵션 스냅샷(재현·재평가용, 구버전 기록에는 없을 수 있음) */
  valid?: SubstatId[];
  finalSubstats: SubstatEntry[];
  steps: SimStep[];
  /** 계산기 수동 변경 이력. 저장 시점에만 기록되며, 없으면 시뮬 기록이다. */
  history?: DiskSnapshotStep[];
  finalHits: number;
  target: number;
  goalAchieved: boolean;
  finalScore: number;
  scoreDetail: { key: string; label: string; value: number }[];
  grade: string;
  seed: number;
  modelVersion: string;
  badge: BadgeId;
  /** 실제 유지/폐기 결과. 구버전 기록에는 없을 수 있다. */
  actualOutcome?: RecordOutcome;
  notes: string;
  tags: string[];
}

export interface Settings {
  theme: 'lightgreen' | 'indigo' | 'white' | 'black' | 'green';
  decimals: 0 | 1 | 2;
  defaultRepeat: 100 | 1000 | 10000;
  recordSaveMode: 'confirm' | 'instant';
  defaultSort: 'recent' | 'score' | 'hits' | 'goal';
  chartAnimate: boolean;
  ocrLanguage: 'ko' | 'en';
  ocrInterval: 500 | 1000 | 2000 | 0;
  ocrPreprocess: boolean;
  ocrAutoApply: boolean;
  /** 상세 화면 후보가 감지된 경우에만 자동 OCR을 실행한다. */
  ocrAutoDetect: boolean;
  /** 화면/카메라 캡처 동의 (최초 1회). 동의해야 캡처를 시작한다. */
  ocrCaptureConsent: boolean;
  showEstChips: boolean;
  reducedMotion: boolean;
  /** 글자 크기 (작게/보통/크게). */
  fontSize: 'small' | 'medium' | 'large';
  /** 초보자 모드: 자주 쓰는 메뉴만 보여 준다. */
  simpleMode: boolean;
  /** 캐릭터별 스킬 레벨(1~16). 없으면 돌파에 맞춘 최대 레벨을 쓴다. */
  skillLevels?: Record<string, number>;
  /** 커스텀 모드에서 보여 줄 탭 목록. */
  customTopbarTabs?: string[];
}

export interface Meta {
  schemaVersion: number;
  totalSimRuns: number;
  lastBackupAt: number | null;
}

export interface Party {
  id: string;
  name: string;
  /** 3개 슬롯에 담긴 프리셋 id. 비어 있으면 null. */
  presetIds: (string | null)[];
  createdAt: number;
  updatedAt: number;
}

export interface AppData {
  version: number;
  presets: Preset[];
  sets: DiscSet[];
  profiles: EvaluationProfile[];
  records: UpgradeRecord[];
  settings: Settings;
  meta: Meta;
  disk: DiskState;
  activePresetId: string | null;
  activeProfileId: string | null;
  stopRules: StopRules;
}

export interface RunSummary {
  index: number;
  seed: number;
  steps: SimStep[];
  finalHits: number;
  finalScore: number;
  goalAchieved: boolean;
  badge: BadgeId;
  stopRule: string | null;
}

export interface BatchSummary {
  repeat: number;
  completed: number;
  aborted: boolean;
  seed: number;
  histogram: { hits: number; count: number }[];
  goalRate: number;
  scoreMean: number;
  scoreMedian: number;
  scoreP10: number;
  scoreP90: number;
  scoreMin: number;
  scoreMax: number;
  stopCounts: Record<string, number>;
  rollCounts: Record<string, number>;
  samples: RunSummary[];
  modelVersion: string;
  durationMs: number;
}

export interface ScoreComponent {
  key: string;
  label: string;
  value: number;
  ratio: number;
  detail: string;
  confidence: 'confirmed' | 'estimated';
}

export interface ScoreResult {
  total: number;
  grade: string;
  components: ScoreComponent[];
  notes: string[];
}

export interface OptionValue {
  id: SubstatId;
  label: string;
  axis: Axis;
  relGain: number | null;
  perRollLabel: string;
  note: string;
}

export interface EfficiencyResult {
  atk: {
    base: number;
    pctRoll: number;
    flatRoll: number;
    breakEvenBase: number;
    pctGain: number;
    flatGain: number;
    better: 'pct' | 'flat';
    note: string;
  };
  def: {
    base: number;
    pctRoll: number;
    flatRoll: number;
    breakEvenBase: number;
    better: 'pct' | 'flat';
    note: string;
  };
  pen: {
    rateRoll: number;
    flatRoll: number;
    breakEvenDef: number;
    enemyDef: number;
    applicable: boolean;
    rateGain: number | null;
    flatGain: number | null;
    note: string;
  };
  crit: {
    cr: number;
    cd: number;
    expMult: number;
    crGain: number | null;
    cdGain: number | null;
    note: string;
  };
  options: OptionValue[];
  flags: { id: SubstatId; label: string; relGain: number; reason: string }[];
  assumptions: string[];
}

export interface StopPoint {
  level: number;
  eventsLeft: number;
  minHitsNeeded: number;
  pSuccess: number;
  verdict: 'keep' | 'achieved' | 'impossible';
  advice: string;
}

export interface BreakEven {
  vNow: number;
  vOk: number;
  vBad: number;
  pStar: number | null;
  p: number;
  verdict: 'continue' | 'stop';
  gap: number;
  note: string;
}

export interface PlannerResult {
  missBudget: number | null;
  maxReachable: number;
  stopPoints: StopPoint[];
  breakEven: BreakEven;
  targetComparison: {
    target: number;
    successProb: number;
    pStar: number | null;
    verdict: 'continue' | 'stop';
    achieved: boolean;
  }[];
  notes: string[];
}
