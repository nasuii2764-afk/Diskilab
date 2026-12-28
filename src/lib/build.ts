import { SLOT_MAIN_STATS, SUBSTATS, SUBSTAT_IDS } from './defs';
import { DISC_SET_EFFECTS, type DiscSetEffect } from './data/discSetEffects';
import { SET_CATALOG } from './catalog';
import { ENGINE_BASE_STATS } from './data/engineBaseStats';
import type { DiskState, MainStatId, Preset, PresetBuild, PresetBuff, SubstatId } from './types';
import type { NanokaEngineBase } from './nanoka';

// 캐릭터별 전용 W-엔진. S급은 각 캐릭터의 모티브 엔진, A급은 A급 전용 엔진이다.
// 엔진 id는 src/lib/data/engineBaseStats.ts의 값과 같다.
export const SIGNATURE_ENGINE_BY_CHARACTER: Record<string, string> = {
  nekomata: '14102',
  'soldier-11': '14104',
  caesar: '14107',
  miyabi: '14109',
  koleda: '14110',
  lycaon: '14114',
  lighter: '14116',
  burnice: '14117',
  grace: '14118',
  ellen: '14119',
  harumasa: '14120',
  rina: '14121',
  yanagi: '14122',
  'zhu-yuan': '14124',
  qingyi: '14125',
  jane: '14126',
  hugo: '14129',
  astra: '14131',
  evelyn: '14132',
  vivian: '14133',
  trigger: '14136',
  yixuan: '14137',
  'zero-anby': '14138',
  jufufu: '14139',
  alice: '14140',
  yuzuha: '14141',
  anby: '13101',
  nicole: '13103',
  corin: '13106',
  billy: '13108',
  anton: '13111',
  ben: '13112',
  soukaku: '13113',
  lucy: '13115',
  seth: '13127',
  piper: '13128',
  pulchra: '13135',
  'pan-yinhu': '13142',
  manato: '13144',
  'ye-shining': '14143',
  seed: '14146',
  sicia: '14152',
  secillia: '14167',
  pyrois: '14155',
  aria: '14150',
  'nangong-wu': '14151',
  suna: '14149',
  'ban-yak': '14147',
  zhao: '14134',
  dialyn: '14148',
  idhari: '14105',
  lucia: '14145',
  orphie: '14130',
  promia: '14154',
  'starlight-billy': '14153',
  sigrid: '14159',
  norma: '14157',
  belina: '14156',
  remiel: '14158',
  roxy: '14162',
  phoenix: '14164',
  claret: '14161',
  severian: '14163',
  sunbringer: '14160',
  kafka: '14165',
  robin: '14166',
  hugie: '14169',
};

export const BUILD_STAT_LABELS: Record<string, string> = {
  atkPct: '공격력%',
  atkFlat: '공격력',
  hpPct: 'HP%',
  hpFlat: 'HP',
  defPct: '방어력%',
  defFlat: '방어력',
  impactPct: '충격력%',
  impactFlat: '충격력',
  critRate: '치명타 확률',
  critDmg: '치명타 피해',
  penRate: '관통률',
  anomalyMastery: '이상 장악력',
  anomalyProficiency: '이상 마스터리',
  energyPct: '에너지 자동 회복%',
  energyFlat: '에너지 자동 회복',
  dmgPct: '피해 증가',
  normalDmgPct: '일반 공격 피해',
  lacerationPct: '절상 피해',
  sharpDmgPct: '예리 피해 보너스',
  sheerDmgPct: '관입 피해',
  dazePct: '그로기 수치',
  elementDmg: '속성 피해 보너스',
};

export function emptyDisk(slot: number): DiskState {
  const safeSlot = Math.max(1, Math.min(6, Math.round(slot)));
  const mainStat = SLOT_MAIN_STATS[safeSlot][0];
  return {
    slot: safeSlot,
    mainStat,
    level: 0,
    initialLines: 4,
    setId: null,
    substats: [],
  };
}

export function defaultDisks(): DiskState[] {
  return [1, 2, 3, 4, 5, 6].map(emptyDisk);
}

/** 세트 카탈로그 id('woodpecker-electro')를 효과 id('31000')로 바꾼다. */
export function setEffectId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (DISC_SET_EFFECTS.some((s) => s.id === raw)) return raw;
  const name = SET_CATALOG.find((s) => s.id === raw)?.name;
  const byName = name ? DISC_SET_EFFECTS.find((s) => s.name === name) : undefined;
  return byName?.id ?? raw;
}

// 같은 디스크 객체를 반복해서 정규화하는 비용을 줄인다(6칸 탐색에서 조합마다 같은 디스크 객체를 다시 쓴다).
// 결과는 읽기 전용으로 취급한다. normalizeDisk(undefined)는 새 객체가 필요하므로 캐시하지 않는다.
const normalizedDiskCache = new WeakMap<object, Map<string, DiskState>>();

export function normalizeDisk(raw: unknown, slot: number, opts: { clampTotalRolls?: boolean } = {}): DiskState {
  const base = emptyDisk(slot);
  if (!raw || typeof raw !== 'object') return base;
  const cacheKey = `${slot}|${opts.clampTotalRolls === false ? 0 : 1}`;
  const cached = normalizedDiskCache.get(raw)?.get(cacheKey);
  if (cached) return cached;
  const r = raw as Partial<DiskState>;
  const allowed = SLOT_MAIN_STATS[slot] ?? SLOT_MAIN_STATS[1];
  const mainStat = typeof r.mainStat === 'string' && allowed.includes(r.mainStat as MainStatId)
    ? (r.mainStat as MainStatId)
    : base.mainStat;
  const level = Number.isFinite(r.level) ? Math.max(0, Math.min(15, Math.round(r.level as number))) : 0;
  const initialLines = r.initialLines === 3 || r.initialLines === 4 ? r.initialLines : 4;
  const seen = new Set<string>();
  const rawSubstats = Array.isArray(r.substats)
    ? r.substats
        .filter((s) => s && SUBSTAT_IDS.includes(s.id) && s.id !== mainStat && !seen.has(s.id))
        .map((s) => {
          seen.add(s.id);
          return { id: s.id, rolls: Number.isFinite(s.rolls) ? Math.max(0, Math.min(5, Math.round(s.rolls))) : 0 };
        })
        .slice(0, 4)
    : [];
  // 계산기 입력은 롤 합계를 5 이하로 맞춘다. OCR 미리보기는 원래 합계를 보여 줘야
  // 6회처럼 잘못 읽은 값을 저장 전에 잡을 수 있으므로 끌 수 있게 한다.
  const substats = [...rawSubstats];
  if (opts.clampTotalRolls !== false) {
    let totalRolls = substats.reduce((s, x) => s + x.rolls, 0);
    let idx = substats.length - 1;
    while (totalRolls > 5 && idx >= 0) {
      const excess = totalRolls - 5;
      const reduce = Math.min(substats[idx].rolls, excess);
      substats[idx].rolls -= reduce;
      totalRolls -= reduce;
      if (substats[idx].rolls <= 0) idx -= 1;
      else break;
    }
  }
  const normalized: DiskState = {
    slot,
    mainStat,
    level,
    initialLines,
    setId: setEffectId(typeof r.setId === 'string' && r.setId ? r.setId : null),
    substats,
  };
  let perRaw = normalizedDiskCache.get(raw);
  if (!perRaw) {
    perRaw = new Map();
    normalizedDiskCache.set(raw, perRaw);
  }
  perRaw.set(cacheKey, normalized);
  return normalized;
}

/** 부옵션 줄을 minCount개까지 빈 줄(강화 0회)로 채운다. 주옵션과 겹치지 않게 고른다. */
export function padSubstats(disk: DiskState, minCount = 4): DiskState {
  const base = normalizeDisk(disk, disk.slot);
  const next = base.substats.filter((s) => s.id !== base.mainStat).slice(0, 4);
  const used = new Set<string>([base.mainStat, ...next.map((s) => s.id)]);
  for (const option of SUBSTATS) {
    if (next.length >= Math.min(4, minCount)) break;
    if (used.has(option.id)) continue;
    next.push({ id: option.id, rolls: 0 });
    used.add(option.id);
  }
  return { ...base, substats: next };
}

export function normalizeDisks(raw: unknown): DiskState[] {
  const list = Array.isArray(raw) ? raw : [];
  return [1, 2, 3, 4, 5, 6].map((slot) => normalizeDisk(list[slot - 1], slot));
}

export function normalizeBuff(raw: unknown): PresetBuff | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<PresetBuff>;
  if (typeof r.stat !== 'string' || !(r.stat in BUILD_STAT_LABELS) || !Number.isFinite(r.value)) return null;
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `buff-${r.stat}`,
    label: typeof r.label === 'string' ? r.label.slice(0, 80) : BUILD_STAT_LABELS[r.stat],
    stat: r.stat,
    value: Math.max(-100000, Math.min(100000, r.value as number)),
  };
}

export function normalizeBuild(raw: unknown): PresetBuild | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<PresetBuild>;
  const build: PresetBuild = {
    characterId: typeof r.characterId === 'string' && r.characterId ? r.characterId : undefined,
    engineId: typeof r.engineId === 'string' && r.engineId ? r.engineId : null,
    engineRank: Math.max(1, Math.min(5, Math.round(Number.isFinite(r.engineRank) ? (r.engineRank as number) : 1))),
    mindscape: Math.max(0, Math.min(6, Math.round(Number.isFinite(r.mindscape) ? (r.mindscape as number) : 0))),
    coreLevel: Math.max(0, Math.min(6, Math.round(Number.isFinite(r.coreLevel) ? (r.coreLevel as number) : 6))),
    potential: Math.max(0, Math.min(6, Math.round(Number.isFinite(r.potential) ? (r.potential as number) : 0))),
    additionalAbility: r.additionalAbility !== false,
    set4Id: typeof r.set4Id === 'string' && r.set4Id ? r.set4Id : null,
    set2Id: typeof r.set2Id === 'string' && r.set2Id ? r.set2Id : null,
    set2Ids: Array.isArray(r.set2Ids)
      ? r.set2Ids.filter((x): x is string => typeof x === 'string' && !!x)
      : typeof r.set2Id === 'string' && r.set2Id
        ? [r.set2Id]
        : null,
    conditional: r.conditional !== false,
    disks: normalizeDisks(r.disks),
    critTarget: Math.max(0, Math.min(100, Number.isFinite(r.critTarget) ? (r.critTarget as number) : 78)),
    buffs: Array.isArray(r.buffs)
      ? r.buffs.map(normalizeBuff).filter((b): b is PresetBuff => !!b).slice(0, 30)
      : [],
    elementDmgBonus: Math.max(0, Math.min(1000, Number.isFinite(r.elementDmgBonus) ? (r.elementDmgBonus as number) : 0)),
    defShred: Math.max(0, Math.min(95, Number.isFinite(r.defShred) ? (r.defShred as number) : 0)),
  };
  return build;
}

export function defaultBuild(characterId?: string): PresetBuild {
  return {
    characterId,
    engineId: characterId ? SIGNATURE_ENGINE_BY_CHARACTER[characterId] ?? null : null,
    engineRank: 1,
    mindscape: 0,
    coreLevel: 6,
    potential: 0,
    additionalAbility: true,
    set4Id: null,
    set2Id: null,
    set2Ids: null,
    conditional: true,
    disks: defaultDisks(),
    critTarget: 78,
    buffs: [],
    elementDmgBonus: 0,
    defShred: 0,
  };
}

export function buildForPreset(preset: Preset): PresetBuild | undefined {
  return preset.build ? normalizeBuild(preset.build) : undefined;
}

export function signatureEngineFor(characterId?: string): NanokaEngineBase | undefined {
  const id = characterId ? SIGNATURE_ENGINE_BY_CHARACTER[characterId] : undefined;
  return id ? ENGINE_BASE_STATS.find((e) => e.id === id) : undefined;
}

export function findSetEffect(idOrName: string | null | undefined): DiscSetEffect | undefined {
  if (!idOrName) return undefined;
  return DISC_SET_EFFECTS.find((s) => s.id === idOrName || s.name === idOrName);
}

export function setEffectLabel(idOrName: string | null | undefined): string {
  return findSetEffect(idOrName)?.name ?? idOrName ?? '없음';
}

export function engineFor(id: string | null | undefined): NanokaEngineBase | undefined {
  return id ? ENGINE_BASE_STATS.find((e) => e.id === id) : undefined;
}

export function seedBuildFromCharacter(characterId: string, role?: string): PresetBuild {
  const build = defaultBuild(characterId);
  if (role === '지원') {
    build.set4Id = '33400'; // 달빛 기사의 칭송: 지원 에너지 회복 구성
    build.set2Id = '31600'; // 스윙 재즈
    build.set2Ids = ['31600'];
    build.critTarget = 78;
  }
  return build;
}
