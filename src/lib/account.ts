// 계정 상태 저장소 — 프리셋(캐릭터별 여러 개), 마이 디스크, 명중 목표를 한 곳에 보관한다.
// 기존 총스탯 저장 키(diski.total.v1)와 분리해 데이터를 잃지 않는다.

import { CHARACTER_BASE_STATS } from './data/characterBaseStats';
import { ENGINE_BASE_STATS } from './data/engineBaseStats';
import { CHARACTER_CATALOG, type CharacterCatalogEntry } from './catalog';
import { defaultBuild, normalizeBuild, normalizeDisk, padSubstats } from './build';
import { SUBSTATS, SUBSTAT_IDS, emptyBase, makePreset, makeSettings } from './defs';
import { computeTotalStats, type TotalStats } from './totalStats';
import type { BaseStats, DiskState, MainStatId, Party, Preset, PresetBuild, Settings, SubstatEntry, SubstatId } from './types';

export const ACCOUNT_KEY = 'diski.account.v2';
// 처음 화면은 출시된 기본 캐릭터로 연다. 베타 캐릭터를 기본값으로 두지 않는다.
export const DEFAULT_CHARACTER = 'anby';

/** 목표 설정 3방식. */
export type GoalMode = 'auto' | 'perDisk' | 'total';

export interface Goals {
  mode: GoalMode;
  /** 디스크별 목표 명중. */
  perDisk: number[];
  /** 전체 목표 명중. 0이면 자동(현재+1). */
  total: number;
}

export interface AccountPreset {
  id: string;
  name: string;
  characterId: string;
  build: PresetBuild;
  valid: SubstatId[];
  goals: Goals;
  createdAt: number;
  updatedAt: number;
}

export interface MyDisk {
  id: string;
  name: string | null;
  slot: number;
  setId: string | null;
  mainStat: MainStatId;
  level: number;
  initialLines: 3 | 4;
  substats: SubstatEntry[];
  /** OCR이 읽은 표시 수치. 없으면 rolls로 계산한다. */
  values?: Partial<Record<SubstatId, number>>;
  /** 번호를 추론으로 정한 디스크. 사용자가 확정하면 지워진다. */
  needsVerification?: boolean;
  /** 번호 후보가 여러 개였던 경우의 후보 번호. 확정하면 지워진다. */
  slotCandidates?: number[];
  /** 이 디스크에 저장한 유효 부옵션. 없으면 명중은 미설정 상태다. */
  valid?: SubstatId[];
  source: 'camera' | 'screen' | 'manual';
  createdAt: number;
}

export interface Account {
  version: 2;
  /** 지금 편집 중인 값. */
  draft: PresetBuild;
  valid: SubstatId[];
  goals: Goals;
  presets: AccountPreset[];
  parties: Party[];
  myDisks: MyDisk[];
  /** 유효 부옵션 묶음. 예: 딜러용, 서포터용. */
  validBundles: ValidBundle[];
  /** 최근에 고른 캐릭터 id. 최신이 앞이다. */
  recentCharacters: string[];
  activePresetId: string | null;
  /** 화면·동작 설정. 구버전 저장 값에는 없으므로 기본값으로 보정한다. */
  settings: Settings;
}

export interface ValidBundle {
  id: string;
  name: string;
  substats: SubstatId[];
}

export function characterById(id?: string | null): CharacterCatalogEntry | null {
  if (!id) return null;
  return CHARACTER_CATALOG.find((c) => c.id === id) ?? null;
}

/** 프리셋 표시 이름. 캐릭터 이름 + 같은 캐릭터 프리셋 중 생성 순서 번호. */
export function presetDisplayName(preset: AccountPreset, presets: AccountPreset[] = []): string {
  const character = characterById(preset.characterId);
  const base = character?.name ?? '캐릭터';
  const siblings = presets
    .filter((p) => p.characterId === preset.characterId)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const index = siblings.findIndex((p) => p.id === preset.id);
  const number = index >= 0 ? index + 1 : siblings.length + 1;
  return `${base}•${number}`;
}

/** 역할별 기본 유효 부옵션. 계산기에서 바꿀 수 있다. */
export function defaultValid(role?: string): SubstatId[] {
  switch (role) {
    case '이상':
      return ['atkPct', 'anomalyMastery', 'penFlat', 'critRate'];
    case '단조':
      return ['critRate', 'critDmg', 'defPct'];
    case '방어':
      return ['defPct', 'critRate', 'critDmg'];
    case '강공':
    case '명파':
    case '지원':
    case '격파':
    default:
      return ['critRate', 'critDmg', 'atkPct'];
  }
}

export const defaultGoals = (): Goals => ({ mode: 'auto', perDisk: [3, 4, 3, 5, 4, 3], total: 0 });

const DISK_FIVE_ELEMENT: Record<string, MainStatId> = {
  물리: 'dmgPhysical',
  서슬: 'dmgPhysical',
  불: 'dmgFire',
  요원: 'dmgFire',
  얼음: 'dmgIce',
  서리: 'dmgIce',
  전기: 'dmgElectric',
  에테르: 'dmgEther',
  현묵: 'dmgEther',
  바람: 'dmgWind',
};

/** 새 프리셋이 처음부터 쓸모 있는 주옵션으로 시작하도록 캐릭터 속성·역할에 맞춘다. */
function draftDisks(character: CharacterCatalogEntry | null): DiskState[] {
  const disks = [1, 2, 3, 4, 5, 6].map((slot) => {
    const disk = normalizeDisk(undefined, slot);
    return { ...disk, level: 15 };
  });
  const role = character?.role ?? '';
  const element = character?.element ?? '';
  const isDealer = role === '강공' || role === '이상' || role === '명파' || role === '단조';
  if (isDealer) {
    if (role === '이상') disks[3].mainStat = character?.id === 'miyabi' ? 'critRate' : 'anomalyMastery';
    disks[4].mainStat =
      DISK_FIVE_ELEMENT[element] ?? (role === '명파' ? 'hpPct' : role === '단조' ? 'defPct' : 'atkPct');
    disks[5].mainStat = role === '명파' ? 'hpPct' : role === '단조' ? 'defPct' : 'atkPct';
  } else if (role === '격파') {
    disks[4].mainStat = 'atkPct';
    disks[5].mainStat = 'impactPct';
  } else if (role === '지원' || role === '방어') {
    disks[3].mainStat = role === '방어' ? 'hpPct' : 'atkPct';
    disks[4].mainStat = role === '방어' ? 'hpPct' : 'atkPct';
    disks[5].mainStat = 'energyRegenPct';
  }
  // +15 고정이므로 부옵션은 처음부터 4줄을 채우고, 줄 삭제는 허용하지 않는다.
  for (const disk of disks) {
    disk.level = 15;
    disk.initialLines = 4;
    if (disk.substats.length < 4) {
      const used = new Set<string>([disk.mainStat, ...disk.substats.map((s) => s.id)]);
      const next = [...disk.substats];
      for (const option of SUBSTATS) {
        if (next.length >= 4) break;
        if (used.has(option.id)) continue;
        next.push({ id: option.id, rolls: 0 });
        used.add(option.id);
      }
      disk.substats = next;
    }
  }
  return disks;
}

export function draftBuild(characterId = DEFAULT_CHARACTER): PresetBuild {
  const next = defaultBuild(characterId);
  // 실제 엔진을 고르기 전에는 전용 엔진을 임의로 넣지 않는다.
  next.engineId = null;
  next.set4Id = null;
  next.set2Id = null;
  next.coreLevel = 6;
  next.disks = draftDisks(characterById(characterId));
  return next;
}

const clampInt = (n: unknown, min: number, max: number, fallback: number): number => {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.max(min, Math.min(max, v));
};

function normalizeGoals(raw: unknown): Goals {
  const base = defaultGoals();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Goals>;
  const perDisk = Array.isArray(r.perDisk)
    ? [0, 1, 2, 3, 4, 5].map((i) => clampInt(r.perDisk?.[i], 1, 9, base.perDisk[i]))
    : base.perDisk;
  return {
    mode: r.mode === 'perDisk' || r.mode === 'total' ? r.mode : 'auto',
    perDisk,
    total: clampInt(r.total, 0, 54, 0),
  };
}

function normalizeValid(raw: unknown, role?: string): SubstatId[] {
  const list = Array.isArray(raw) ? raw.filter((id): id is SubstatId => SUBSTAT_IDS.includes(id as SubstatId)) : [];
  return list.length > 0 ? Array.from(new Set(list)) : defaultValid(role);
}

/** 레벨 15가 아닌 디스크 데이터는 남기지 않는다. 15가 아닌 항목은 빈 +15 디스크로 바꾼다. */
function keepOnlyLevel15Disks(build: PresetBuild): PresetBuild {
  const disks = [1, 2, 3, 4, 5, 6].map((slot) => {
    const disk = normalizeDisk(build.disks?.[slot - 1], slot);
    if (disk.level === 15) return disk;
    const blank = normalizeDisk(undefined, slot);
    return padSubstats({ ...blank, level: 15, initialLines: 4 as const }, 4);
  });
  return { ...build, disks };
}

export function normalizeMyDisk(raw: unknown): MyDisk | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<MyDisk>;
  const slot = clampInt(r.slot, 1, 6, 1);
  const disk = normalizeDisk({ ...r, slot }, slot);
  // 15레벨이 아닌 마이 디스크는 안내 없이 데이터에서 지운다.
  if (disk.level !== 15) return null;
  const values: Partial<Record<SubstatId, number>> = {};
  if (r.values && typeof r.values === 'object') {
    for (const id of SUBSTAT_IDS) {
      const v = (r.values as Partial<Record<SubstatId, number>>)[id];
      if (typeof v === 'number' && Number.isFinite(v)) values[id] = v;
    }
  }
  const valid = Array.isArray(r.valid)
    ? Array.from(new Set(r.valid.filter((id): id is SubstatId => SUBSTAT_IDS.includes(id as SubstatId))))
    : [];
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `disk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: typeof r.name === 'string' && r.name ? r.name.slice(0, 60) : null,
    slot,
    setId: disk.setId,
    mainStat: disk.mainStat,
    level: disk.level,
    initialLines: disk.initialLines,
    substats: disk.substats,
    values: Object.keys(values).length ? values : undefined,
    valid: valid.length ? valid : undefined,
    source: r.source === 'camera' || r.source === 'screen' ? r.source : 'manual',
    needsVerification: r.needsVerification === true ? true : undefined,
    slotCandidates: (() => {
      const list = Array.isArray(r.slotCandidates)
        ? Array.from(
            new Set(
              r.slotCandidates.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6,
              ),
            ),
          ).sort((a, b) => a - b)
        : [];
      return list.length >= 2 ? list : undefined;
    })(),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
  };
}

function normalizePreset(raw: unknown): AccountPreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<AccountPreset>;
  const rawBuild = normalizeBuild(r.build);
  const build = rawBuild ? keepOnlyLevel15Disks(rawBuild) : undefined;
  if (!build || !build.characterId) return null;
  if (!characterById(build.characterId)) return null;
  const character = characterById(build.characterId);
  const createdAt = typeof r.createdAt === 'number' ? r.createdAt : Date.now();
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `preset-${createdAt}-${Math.random().toString(36).slice(2, 7)}`,
    name: typeof r.name === 'string' && r.name ? r.name.slice(0, 40) : character?.name ?? '프리셋',
    characterId: build.characterId,
    build,
    valid: normalizeValid(r.valid, character?.role),
    goals: normalizeGoals(r.goals),
    createdAt,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : createdAt,
  };
}

export function createAccount(): Account {
  return {
    version: 2,
    draft: draftBuild(),
    valid: defaultValid(characterById(DEFAULT_CHARACTER)?.role),
    goals: defaultGoals(),
    presets: [],
    parties: [],
    myDisks: [],
    validBundles: [],
    recentCharacters: [],
    activePresetId: null,
    settings: makeSettings(),
  };
}

function normalizeParty(raw: unknown): Party | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Party>;
  const createdAt = typeof r.createdAt === 'number' ? r.createdAt : Date.now();
  const presetIds = Array.isArray(r.presetIds)
    ? [0, 1, 2].map((i) => (typeof r.presetIds?.[i] === 'string' && r.presetIds[i] ? r.presetIds[i]! : null))
    : [null, null, null];
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `party-${createdAt}-${Math.random().toString(36).slice(2, 7)}`,
    name: typeof r.name === 'string' && r.name ? r.name.slice(0, 40) : '내 파티',
    presetIds,
    createdAt,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : createdAt,
  };
}

function normalizeSettings(raw: unknown): Settings {
  const base = makeSettings();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Settings>;
  const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
  return {
    ...base,
    // 저장된 테마 값이 없거나 알 수 없으면 기본 테마(화이트 그린)로 맞춘다.
    theme:
      r.theme === 'lightgreen' ||
      r.theme === 'indigo' ||
      r.theme === 'white' ||
      r.theme === 'black' ||
      r.theme === 'green'
        ? r.theme
        : base.theme,
    decimals: r.decimals === 0 || r.decimals === 2 ? r.decimals : 1,
    defaultRepeat: r.defaultRepeat === 100 || r.defaultRepeat === 10000 ? r.defaultRepeat : 1000,
    recordSaveMode: r.recordSaveMode === 'instant' ? 'instant' : 'confirm',
    defaultSort:
      r.defaultSort === 'score' || r.defaultSort === 'hits' || r.defaultSort === 'goal'
        ? r.defaultSort
        : 'recent',
    chartAnimate: bool(r.chartAnimate, base.chartAnimate),
    ocrLanguage: r.ocrLanguage === 'en' ? 'en' : 'ko',
    ocrInterval:
      r.ocrInterval === 0 || r.ocrInterval === 500 || r.ocrInterval === 2000 ? r.ocrInterval : 1000,
    ocrPreprocess: bool(r.ocrPreprocess, base.ocrPreprocess),
    ocrAutoApply: bool(r.ocrAutoApply, base.ocrAutoApply),
    ocrAutoDetect: bool(r.ocrAutoDetect, base.ocrAutoDetect),
    ocrCaptureConsent: bool(r.ocrCaptureConsent, base.ocrCaptureConsent),
    showEstChips: bool(r.showEstChips, base.showEstChips),
    reducedMotion: bool(r.reducedMotion, base.reducedMotion),
    simpleMode: bool(r.simpleMode, base.simpleMode),
    customTopbarTabs: Array.isArray(r.customTopbarTabs)
      ? r.customTopbarTabs.filter((id): id is string => typeof id === 'string')
      : undefined,
    fontSize: r.fontSize === 'small' || r.fontSize === 'large' ? r.fontSize : 'medium',
    ...(normalizedSkillLevels(r.skillLevels) ? { skillLevels: normalizedSkillLevels(r.skillLevels) } : {}),
  };
}

/** 캐릭터별 스킬 레벨 저장값을 1~16 정수로 정리한다. 알 수 없는 캐릭터·값은 버린다. */
function normalizedSkillLevels(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([id, value]) => !!characterById(id) && typeof value === 'number' && Number.isFinite(value))
    .map(([id, value]) => [id, Math.max(1, Math.min(16, Math.round(value as number)))]);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function normalizeValidBundles(raw: unknown): ValidBundle[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const r = item as Partial<ValidBundle>;
    const substats = Array.isArray(r.substats)
      ? r.substats.filter((id): id is SubstatId => SUBSTAT_IDS.includes(id as SubstatId))
      : [];
    if (substats.length === 0) return [];
    return [
      {
        id: typeof r.id === 'string' && r.id ? r.id : `valid-${Math.random().toString(36).slice(2, 9)}`,
        name: typeof r.name === 'string' && r.name ? r.name.slice(0, 24) : '내 유효 옵션',
        substats: Array.from(new Set(substats)),
      },
    ];
  });
}

function normalizeRecent(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((id): id is string => typeof id === 'string' && !!characterById(id))),
  ).slice(0, 8);
}

/** 저장된 값이나 가져온 파일을 계정 상태로 바꾼다. 잘못된 항목은 버린다. */
export function normalizeAccount(raw: unknown): Account {
  const fallback = createAccount();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<Account>;
  const draftBuildRaw = normalizeBuild(parsed.draft) ?? fallback.draft;
  const build = keepOnlyLevel15Disks(draftBuildRaw);
  const character = characterById(build.characterId);
  const discardedPresets: unknown[] = [];
  const presets = Array.isArray(parsed.presets)
    ? parsed.presets
        .map((raw) => {
          const p = normalizePreset(raw);
          if (!p && raw && typeof raw === 'object') discardedPresets.push(raw);
          return p;
        })
        .filter((p): p is AccountPreset => !!p)
    : [];
  if (discardedPresets.length) {
    try {
      const key = 'diski.presets.discarded';
      const prev = JSON.parse(localStorage.getItem(key) ?? '[]');
      const list = Array.isArray(prev) ? prev : [];
      // 버린 프리셋 보관본이 무한히 커져 저장 공간을 채우지 않게 최근 50개만 남긴다.
      localStorage.setItem(key, JSON.stringify([...list, ...discardedPresets].slice(-50)));
    } catch {
      // 보관 실패 시에도 정규화는 계속한다.
    }
  }
  // 레벨 15가 아닌 마이 디스크는 안내 없이 지운다.
  const myDisks = Array.isArray(parsed.myDisks)
    ? parsed.myDisks.map(normalizeMyDisk).filter((d): d is MyDisk => !!d && d.level === 15)
    : [];
  const parties = Array.isArray(parsed.parties)
    ? parsed.parties.map(normalizeParty).filter((p): p is Party => !!p)
    : [];
  return {
    version: 2,
    draft: build,
    valid: normalizeValid(parsed.valid, character?.role),
    goals: normalizeGoals(parsed.goals),
    presets,
    parties,
    myDisks,
    validBundles: normalizeValidBundles(parsed.validBundles),
    recentCharacters: normalizeRecent(parsed.recentCharacters),
    activePresetId:
      typeof parsed.activePresetId === 'string' && presets.some((p) => p.id === parsed.activePresetId)
        ? parsed.activePresetId
        : null,
    settings: normalizeSettings(parsed.settings),
  };
}

/** 저장 값에 15레벨이 아닌 디스크가 남아 있는지 본다. */
function hasNonLevel15Disk(raw: Partial<Account>): boolean {
  const isNot15 = (disk: unknown): boolean => {
    if (!disk || typeof disk !== 'object') return false;
    const level = (disk as { level?: unknown }).level;
    return level != null && Number(level) !== 15;
  };
  if (Array.isArray(raw.myDisks) && raw.myDisks.some(isNot15)) return true;
  const draftDisks = (raw.draft as { disks?: unknown } | undefined)?.disks;
  if (Array.isArray(draftDisks) && draftDisks.some(isNot15)) return true;
  if (Array.isArray(raw.presets)) {
    for (const preset of raw.presets) {
      const disks = (preset as { build?: { disks?: unknown } } | null)?.build?.disks;
      if (Array.isArray(disks) && disks.some(isNot15)) return true;
    }
  }
  return false;
}

export function loadAccount(): Account {
  const fallback = createAccount();
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) {
      // 이전 단일 저장 값을 한 번만 옮긴다.
      const legacy = localStorage.getItem('diski.total.v1');
      if (legacy) {
        const parsed = JSON.parse(legacy) as { build?: unknown };
        const build = normalizeBuild(parsed.build);
        if (build?.characterId && characterById(build.characterId)) {
          return { ...fallback, draft: build, valid: defaultValid(characterById(build.characterId)?.role) };
        }
      }
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<Account>;
    const normalized = normalizeAccount(parsed);
    // 15레벨이 아닌 디스크는 화면에서만 숨기지 않고 저장 값에서도 지운다.
    if (hasNonLevel15Disk(parsed)) saveAccount(normalized);
    return normalized;
  } catch {
    try {
      if (raw) localStorage.setItem('diski.account.corrupt', raw);
    } catch {
      // 보관에 실패해도 계속 진행한다.
    }
    return fallback;
  }
}

/** 계정을 저장한다. 저장 공간 부족·저장소 차단처럼 실패하면 false를 돌려준다. */
export function saveAccount(account: Account): boolean {
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    return true;
  } catch {
    // 저장에 실패해도 화면 계산은 계속한다. 호출한 쪽이 사용자에게 알린다.
    return false;
  }
}

/** 설정만 저장한다(자동 저장이 꺼져도 설정 변경은 보관). 계정 키가 없으면 쓰지 않는다. */
export function saveSettings(settings: Settings): boolean {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) {
      // 계정 키가 아직 없으면 설정만 담은 기본 계정을 만들어 둔다.
      const base = createAccount();
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ ...base, settings }));
      return true;
    }
    const base = JSON.parse(raw) as Partial<Account>;
    const next = { ...base, settings };
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
    return true;
  } catch {
    // 저장소를 쓸 수 없어도 화면 계산은 계속한다.
    return false;
  }
}

/** 디스크 6개의 세트로 4세트·2세트를 정한다. 같은 세트가 4개 이상이면 4세트, 나머지 중 2개 이상인 세트는 모두 2세트로 인정한다(2+2+2). */
export function deriveSets(disks: DiskState[]): { set4Id: string | null; set2Ids: string[]; counts: Record<string, number> } {
  const counts: Record<string, number> = {};
  for (const disk of disks) {
    if (disk.setId) counts[disk.setId] = (counts[disk.setId] ?? 0) + 1;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const set4Id = sorted.find(([, n]) => n >= 4)?.[0] ?? null;
  const set2Ids = sorted
    .filter(([id, n]) => n >= 2 && id !== set4Id)
    .map(([id]) => id);
  return { set4Id, set2Ids, counts };
}

export function buildWithSets(build: PresetBuild): PresetBuild {
  const disks = [1, 2, 3, 4, 5, 6].map((slot) => normalizeDisk(build.disks?.[slot - 1], slot));
  const { set4Id, set2Ids } = deriveSets(disks);
  return { ...build, disks, set4Id, set2Id: set2Ids[0] ?? null, set2Ids };
}

export function presetFromBuild(build: PresetBuild, name?: string): Preset {
  const character = characterById(build.characterId);
  const preset = makePreset('account-draft', name ?? character?.name ?? '내 캐릭터');
  const effective = buildWithSets(build);
  preset.role = character?.role;
  preset.element = character?.element;
  preset.build = effective;
  const charBase = { ...emptyBase(), ...(build.characterId ? CHARACTER_BASE_STATS[build.characterId] : {}) };
  const eng = ENGINE_BASE_STATS.find((e) => e.id === build.engineId);
  const engAtk = eng ? (eng.baseStat === 'def' ? 0 : Math.max(0, eng.baseAtk)) : 0;
  const engDef = eng ? (eng.baseStat === 'def' ? Math.max(0, eng.baseAtk) : 0) : 0;
  preset.base = { ...charBase, atk: (charBase.atk ?? 0) + engAtk, def: (charBase.def ?? 0) + engDef };
  return preset;
}

/** 레벨 60·승급 5·코어 F 수치형 증가분까지 포함한 캐릭터 고유 기초 스탯. 엔진·디스크는 넣지 않는다. */
export function characterBaseStats(characterId?: string | null): BaseStats | null {
  if (!characterId) return null;
  const data = CHARACTER_BASE_STATS[characterId];
  return data ? { ...emptyBase(), ...data } : null;
}

export function statsForBuild(build: PresetBuild): TotalStats {
  return computeTotalStats(presetFromBuild(build));
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const GOAL_MODE_LABEL: Record<GoalMode, string> = {
  auto: '현재 명중 +1',
  perDisk: '디스크별 목표',
  total: '전체 합계 목표',
};
