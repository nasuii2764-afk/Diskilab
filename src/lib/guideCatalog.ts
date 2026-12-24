// 이잘키(ejk.gg) 추천 가이드 — 앱에 내장한 스냅샷을 먼저 쓰고, 인터넷이 되면 공개 목록을 다시 받아 갱신한다.
// 온라인 새로고침에 실패하면 마지막으로 받은 캐시나 내장 스냅샷을 그대로 쓴다.

import { CHARACTER_CATALOG } from './catalog';
import { DISC_SET_EFFECTS } from './data/discSetEffects';
import { EMBEDDED_GUIDE_ROWS, GUIDE_SNAPSHOT_DATE } from './data/guideSnapshot';
import { SLOT_MAIN_STATS } from './defs';
import type { MainStatId, SubstatId } from './types';

export { GUIDE_SNAPSHOT_DATE };

const TARGET_META = {
  atk: { label: '공격력', unit: '' },
  hp: { label: 'HP', unit: '' },
  def: { label: '방어력', unit: '' },
  critRate: { label: '치명타 확률', unit: '%' },
  critDmg: { label: '치명타 피해', unit: '%' },
  anomalyProficiency: { label: '이상 마스터리', unit: '' },
  anomalyMastery: { label: '이상 장악력', unit: '' },
} as const;

export type GuideTargetStat = keyof typeof TARGET_META;

export interface GuideTarget {
  stat: GuideTargetStat;
  value: number;
  label: string;
  unit: string;
}

/** 내장 스냅샷과 온라인 응답을 같은 모양으로 맞춘 원본 행. */
export interface RawGuideRow {
  id: string;
  name: string;
  className: string;
  four: string[];
  two: string[];
  /** 4·5·6번 주옵션 후보 원문(줄바꿈 구분). */
  main: [string, string, string];
  primary: string;
  crit: string;
  notes?: string;
  subStats?: string[];
}

export interface CharacterGuide {
  id: string;
  name: string;
  /** 이잘키 포지션(강공·이상·지원·격파·방어·명파·단조). */
  className: string;
  four: string[];
  two: string[];
  mains: Record<4 | 5 | 6, MainStatId[]>;
  targets: GuideTarget[];
  targetText: string;
  validSubstats: SubstatId[];
  notes: string;
}

export interface GuideCatalog {
  guides: Record<string, CharacterGuide>;
  updatedAt: number;
  source: 'embedded' | 'online' | 'cache';
}

const SET_NAMES = new Set(DISC_SET_EFFECTS.map((s) => s.name));

// 이잘키가 쓰는 줄임말. 세트 이름은 앱의 디스크 세트 이름으로 맞춘다.
const SET_TOKEN_ALIASES: Record<string, string> = {
  '고요별': '고요 속의 별',
  '블루스': '자유의 블루스',
  '카재': '카오스 재즈',
  '깃털': '깃털에 얽힌 맹세',
  '딱따구리': '딱따구리 일렉트로',
  '복어': '복어 일렉트로',
  '산왕': '산림의 왕',
  '달빛 기사': '달빛 기사의 칭송',
  '쇼크스타 디스크': '쇼크스타 디스코',
  '눈토끼': '이상한 나라의 눈토끼',
  '아리아': '빛의 아리아',
  '카메': '카오스 메탈',
  '호르몬': '호르몬 펑크',
};

function parseSetTokens(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const line of raw) {
    if (typeof line !== 'string') continue;
    const stripped = line.replace(/\([^)]*\)/g, '');
    for (const part of stripped.split(/[,/]/)) {
      const token = part.trim();
      if (!token) continue;
      const name = SET_TOKEN_ALIASES[token] ?? token;
      if (SET_NAMES.has(name) && !out.includes(name)) out.push(name);
    }
  }
  return out;
}

const MAIN_BY_NAME: Record<string, MainStatId> = {
  '치명타 확률': 'critRate',
  '치명타 피해': 'critDmg',
  '공격력': 'atkPct',
  'HP': 'hpPct',
  '체력': 'hpPct',
  '방어력': 'defPct',
  '이상 마스터리': 'anomalyMastery',
  '관통률': 'penRate',
  '이상 장악력': 'anomalyProficiencyPct',
  '에너지 회복': 'energyRegenPct',
  '에너지 충전': 'energyRegenPct',
  '충격력': 'impactPct',
  '물리 피해': 'dmgPhysical',
  '불 피해': 'dmgFire',
  '얼음 피해': 'dmgIce',
  '전기 피해': 'dmgElectric',
  '에테르 피해': 'dmgEther',
  '바람 피해': 'dmgWind',
};

export function parseGuideMains(main: [string, string, string]): Record<4 | 5 | 6, MainStatId[]> {
  const parse = (text: string, slot: number): MainStatId[] => {
    const out: MainStatId[] = [];
    for (const line of (text || '').split('\n')) {
      const clean = line.replace(/\([^)]*\)/g, '').trim();
      if (!clean) continue;
      const id = MAIN_BY_NAME[clean];
      if (id && SLOT_MAIN_STATS[slot]?.includes(id) && !out.includes(id)) out.push(id);
    }
    return out;
  };
  return { 4: parse(main[0], 4), 5: parse(main[1], 5), 6: parse(main[2], 6) };
}

const SUBSTAT_BY_NAME: Record<string, SubstatId> = {
  '치확': 'critRate',
  '치명타확률': 'critRate',
  '치피': 'critDmg',
  '치명타피해': 'critDmg',
  '공격력': 'atkFlat',
  '공격력%': 'atkPct',
  '관통수치': 'penFlat',
  '이상마스터리': 'anomalyMastery',
  '체력': 'hpFlat',
  '체력%': 'hpPct',
  '방어력': 'defFlat',
  '방어력%': 'defPct',
  'HP': 'hpFlat',
  'HP%': 'hpPct',
};

function parseValidSubstats(values: string[] | undefined): SubstatId[] {
  const out: SubstatId[] = [];
  for (const raw of values ?? []) {
    const clean = raw.replace(/\([^)]*\)/g, '').replace(/\s+/g, '');
    const id = SUBSTAT_BY_NAME[clean];
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/** 이잘키 목표 문장에서 숫자 목표를 뽑는다. 여러 묶음이 있으면 가장 무리 없는 묶음을 고른다. */
export function parseGuideTargets(primary: string, crit: string): GuideTarget[] {
  const out: GuideTarget[] = [];
  const add = (stat: GuideTargetStat, value: number) => {
    if (!Number.isFinite(value) || value <= 0 || out.some((t) => t.stat === stat)) return;
    out.push({ stat, value, ...TARGET_META[stat] });
  };
  const p = primary || '';
  const c = crit || '';

  const atk: number[] = [];
  for (const m of p.matchAll(/(?:공격력|공)\s*(\d{3,5})(?:\s*~\s*(\d{3,5}))?/g)) atk.push(Number(m[1]));
  if (atk.length) add('atk', Math.max(...atk));

  const hp: number[] = [];
  for (const m of p.matchAll(/(?:체력|HP)\s*(\d{4,6})/g)) hp.push(Number(m[1]));
  if (hp.length) add('hp', Math.max(...hp));

  const def: number[] = [];
  for (const m of p.matchAll(/(?:방어력|방)\s*(\d{3,5})/g)) def.push(Number(m[1]));
  if (def.length) add('def', Math.max(...def));

  const prof: number[] = [];
  for (const m of p.matchAll(/(?:이상\s*마스터리|이상마)\s*(\d{2,4})/g)) prof.push(Number(m[1]));
  if (prof.length) add('anomalyProficiency', Math.max(...prof));

  const mastery: number[] = [];
  for (const m of p.matchAll(/이상\s*장악력\s*(\d{2,4})/g)) mastery.push(Number(m[1]));
  if (mastery.length) add('anomalyMastery', Math.max(...mastery));

  // 치확/치피는 "87 / 120" 쌍으로 적힌다. 묶음이 여러 개면 치확이 가장 낮은(현실적인) 쌍을 고른다.
  let bestPair: { rate: number; dmg: number | null } | null = null;
  for (const m of c.matchAll(/(\d{1,3}(?:\.\d+)?)\s*\/\s*(\d{1,3}(?:\.\d+)?|-)/g)) {
    const rate = Number(m[1]);
    const dmg = m[2] === '-' ? null : Number(m[2]);
    if (
      !bestPair ||
      rate < bestPair.rate - 1e-9 ||
      (Math.abs(rate - bestPair.rate) <= 1e-9 && (bestPair.dmg == null || (dmg != null && dmg < bestPair.dmg)))
    ) {
      bestPair = { rate, dmg };
    }
  }
  if (bestPair) {
    add('critRate', bestPair.rate);
    if (bestPair.dmg != null) add('critDmg', bestPair.dmg);
  } else {
    const labeled = c.match(/(?:치확|치명타\s*확률)\s*(\d{1,3})/);
    const leading = c.match(/^\s*(\d{1,3})/);
    const rate = labeled ?? leading;
    if (rate) add('critRate', Number(rate[1]));
  }
  return out;
}

export function parseRawGuide(row: RawGuideRow): CharacterGuide {
  const primary = row.primary || '';
  const crit = row.crit || '';
  return {
    id: row.id,
    name: row.name,
    className: row.className,
    four: row.four.filter((n) => SET_NAMES.has(n)),
    two: row.two.filter((n) => SET_NAMES.has(n)),
    mains: parseGuideMains(row.main),
    targets: parseGuideTargets(primary, crit),
    targetText: [primary, crit].filter(Boolean).join(' · ').replace(/\n/g, ' ').trim(),
    validSubstats: parseValidSubstats(row.subStats),
    notes: (row.notes || '').trim(),
  };
}

export function formatGuideValue(value: number, unit: string): string {
  if (unit === '%') return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
  return Math.round(value).toLocaleString('ko-KR');
}

// ── 온라인 새로고침 ────────────────────────────────────────────────

const GUIDE_SOURCE_BASE = 'https://ytrhxfofawnzuyigouyt.supabase.co/rest/v1/public_guide_catalog';
const GUIDE_SOURCE_KEY = 'sb_publishable_PvQAt5snI4x-vIonzuZ-_w_17LxmOu0';
export const GUIDE_SOURCE_URL =
  `${GUIDE_SOURCE_BASE}?select=character_name_ko%2Ccharacter_slug%2Ccharacter_aliases%2Ccharacter_class_name` +
  '%2Cbuild_main_stats%2Cbuild_metadata%2Ctargets%2Cbuild_sub_stats%2Cbuild_notes' +
  '&game_code=eq.zzz&guide_kind=eq.build&order=character_release_order.asc.nullslast%2Cbuild_sort_order.asc.nullsfirst';

const EMBEDDED_UPDATED_AT = Date.parse(`${GUIDE_SNAPSHOT_DATE}T00:00:00+09:00`);
const GUIDE_REFRESH_MS = 6 * 60 * 60 * 1000;
const GUIDE_RETRY_AFTER_FAIL_MS = 5 * 60 * 1000;
const CACHE_KEY = 'diski.guideCatalog.v1';

interface OnlineGuideRow {
  character_name_ko?: unknown;
  character_slug?: unknown;
  character_aliases?: unknown;
  character_class_name?: unknown;
  build_main_stats?: { slot4?: unknown; slot5?: unknown; slot6?: unknown } | null;
  build_metadata?: { disc4Raw?: unknown; disc2Raw?: unknown } | null;
  targets?: { stats?: { primary?: unknown; crit?: unknown } | null; notes?: unknown }[] | null;
  build_sub_stats?: { values?: unknown } | null;
  build_notes?: unknown;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

const normalizeKey = (value: string): string =>
  value.toLowerCase().normalize('NFC').replace(/[\s·「」'"().,_&+\-/]/g, '');

const MANUAL_SLUG_TO_ID: Record<string, string> = {
  's-billy': 'starlight-billy',
};

let nameIndex: Map<string, string> | null = null;

function catalogNameIndex(): Map<string, string> {
  if (nameIndex) return nameIndex;
  const index = new Map<string, string>();
  for (const entry of CHARACTER_CATALOG) {
    for (const value of [entry.name, ...(entry.aliases ?? [])]) {
      const key = normalizeKey(value);
      if (key && !index.has(key)) index.set(key, entry.id);
    }
  }
  nameIndex = index;
  return index;
}

function matchCatalogId(row: OnlineGuideRow): string | null {
  const index = catalogNameIndex();
  const slug = str(row.character_slug);
  if (slug && MANUAL_SLUG_TO_ID[slug]) return MANUAL_SLUG_TO_ID[slug];
  for (const candidate of [str(row.character_name_ko), slug, ...strList(row.character_aliases)]) {
    if (!candidate) continue;
    const hit = index.get(normalizeKey(candidate));
    if (hit) return hit;
  }
  return null;
}

function toRawRowFromOnline(raw: unknown): RawGuideRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as OnlineGuideRow;
  const id = matchCatalogId(row);
  if (!id) return null;
  const meta = row.build_metadata ?? {};
  const main = row.build_main_stats ?? {};
  const target = Array.isArray(row.targets) ? row.targets[0] : undefined;
  const stats = target?.stats ?? {};
  const four = parseSetTokens(meta.disc4Raw);
  const two = parseSetTokens(meta.disc2Raw);
  if (four.length === 0 && two.length === 0) return null;
  return {
    id,
    name: str(row.character_name_ko) || id,
    className: str(row.character_class_name),
    four,
    two,
    main: [str(main.slot4), str(main.slot5), str(main.slot6)],
    primary: str(stats.primary),
    crit: str(stats.crit),
    notes: str(target?.notes) || str(row.build_notes),
    subStats: strList(row.build_sub_stats?.values),
  };
}

interface GuideCache {
  version: number;
  updatedAt: number;
  rows: RawGuideRow[];
}

function isRawGuideRow(value: unknown): value is RawGuideRow {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<RawGuideRow>;
  return (
    typeof r.id === 'string' &&
    !!r.id &&
    typeof r.name === 'string' &&
    typeof r.className === 'string' &&
    Array.isArray(r.four) &&
    Array.isArray(r.two) &&
    Array.isArray(r.main) &&
    r.main.length === 3
  );
}

function readCache(): GuideCache | null {
  try {
    const text = localStorage.getItem(CACHE_KEY);
    if (!text) return null;
    const parsed = JSON.parse(text) as Partial<GuideCache>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.rows)) return null;
    const rows = parsed.rows.filter(isRawGuideRow);
    if (rows.length < 20) return null;
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
      rows,
    };
  } catch {
    return null;
  }
}

function writeCache(cache: GuideCache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // 저장소를 쓸 수 없어도 이번 실행에서는 받은 값을 쓴다.
  }
}

function buildCatalog(rows: RawGuideRow[], source: GuideCatalog['source'], updatedAt: number): GuideCatalog {
  const guides: Record<string, CharacterGuide> = {};
  for (const row of rows) {
    if (!row.id || guides[row.id]) continue;
    guides[row.id] = parseRawGuide(row);
  }
  return { guides, updatedAt, source };
}

let currentCatalog: GuideCatalog | null = null;
let lastRefreshFailedAt = 0;
let refreshPromise: Promise<GuideRefreshResult> | null = null;

export function getGuideCatalog(): GuideCatalog {
  if (currentCatalog) return currentCatalog;
  const cache = readCache();
  currentCatalog = cache
    ? buildCatalog(cache.rows, 'cache', cache.updatedAt)
    : buildCatalog(EMBEDDED_GUIDE_ROWS, 'embedded', EMBEDDED_UPDATED_AT);
  return currentCatalog;
}

/** 오프라인에서 실패한 직후에는 잠시 다시 시도하지 않는다. 수동 새로고침은 언제든 가능하다. */
export function isGuideRefreshDue(now = Date.now()): boolean {
  if (now - lastRefreshFailedAt < GUIDE_RETRY_AFTER_FAIL_MS) return false;
  const catalog = getGuideCatalog();
  const at = catalog.source === 'embedded' ? 0 : catalog.updatedAt;
  return now - at > GUIDE_REFRESH_MS;
}

export interface GuideRefreshResult {
  ok: boolean;
  catalog?: GuideCatalog;
  error?: string;
}

export function refreshGuideCatalog(): Promise<GuideRefreshResult> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async (): Promise<GuideRefreshResult> => {
    try {
      if (typeof fetch !== 'function') return { ok: false, error: '네트워크를 쓸 수 없습니다.' };
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      let response: Response;
      try {
        response = await fetch(GUIDE_SOURCE_URL, {
          headers: { apikey: GUIDE_SOURCE_KEY, Authorization: `Bearer ${GUIDE_SOURCE_KEY}` },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!response.ok) {
        lastRefreshFailedAt = Date.now();
        return { ok: false, error: `HTTP ${response.status}` };
      }
      const data: unknown = await response.json();
      if (!Array.isArray(data)) {
        lastRefreshFailedAt = Date.now();
        return { ok: false, error: '응답 형식이 올바르지 않습니다.' };
      }
      const rows = data.map(toRawRowFromOnline).filter((r): r is RawGuideRow => !!r);
      if (rows.length < 20) {
        lastRefreshFailedAt = Date.now();
        return { ok: false, error: '받은 추천 정보가 너무 적습니다.' };
      }
      const updatedAt = Date.now();
      writeCache({ version: 1, updatedAt, rows });
      currentCatalog = buildCatalog(rows, 'online', updatedAt);
      lastRefreshFailedAt = 0;
      return { ok: true, catalog: currentCatalog };
    } catch (error) {
      lastRefreshFailedAt = Date.now();
      const aborted = error instanceof Error && error.name === 'AbortError';
      return { ok: false, error: aborted ? '새로고침 시간이 초과되었습니다.' : '인터넷에 연결할 수 없습니다.' };
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/** 테스트에서 저장소·캐시 상태를 초기화한다. */
export function resetGuideCatalogForTests(): void {
  currentCatalog = null;
  lastRefreshFailedAt = 0;
  refreshPromise = null;
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // 저장소가 없는 환경에서도 계속한다.
  }
}
