// ZZZ-Scanner.Next와 WebSocket으로 통신해 스캔 결과를 받는 브리지.
// 스캐너 앱이 실행 중이면 legacy 포트(22350) 또는 Helper(22355)로 연결한다.
// 브라우저/Electron 렌더러에서 실행된다.

import { normalizeDisk } from './build';
import { DISC_SET_EFFECTS } from './data/discSetEffects';
import { diskKey, saveMyDisk } from './myDisks';
import type { MyDisk } from './account';
import type { DiskState, MainStatId, SubstatId } from './types';
import { SLOT_MAIN_STATS, SUBSTAT_IDS, substatMeta } from './defs';

export const SCANNER_LEGACY_PORT = 22350;
export const SCANNER_HELPER_PORT = 22355;

export interface ScannerItem {
  index: number;
  name: string;
  slot: number;
  inferredSlot?: boolean;
  /** 번호를 추론했을 때 후보가 여러 개였으면 그 번호들. */
  slotCandidates?: number[];
  rarity: string;
  level: number;
  maxLevel: number;
  mainStat: { name: string; value: number } | null;
  subStats: { name: string; value: number }[];
}

export interface ScannerBridgeOptions {
  onItem: (item: ScannerItem) => void;
  onProgress: (scanned: number, total: number | null) => void;
  onComplete: (items: ScannerItem[]) => void;
  onError: (error: string) => void;
  onLog: (line: string) => void;
}

export interface ScannerBridge {
  connected: boolean;
  connect: () => Promise<boolean>;
  startScan: (maxItems?: number) => void;
  stopScan: () => void;
  disconnect: () => void;
}

// 스캐너 앱의 한국어 주옵션 이름을 Diski MainStatId로 바꾼다.
const MAIN_STAT_MAP: Record<string, MainStatId> = {
  HP: 'hpFlat',
  'HP%': 'hpPct',
  공격력: 'atkFlat',
  '공격력%': 'atkPct',
  방어력: 'defFlat',
  '방어력%': 'defPct',
  '치명타 확률': 'critRate',
  '치명타 확률%': 'critRate',
  '치명타 피해': 'critDmg',
  '치명타 피해%': 'critDmg',
  '이상 마스터리': 'anomalyMastery',
  '관통 수치': 'penFlat',
  '관통률': 'penRate',
  '관통률%': 'penRate',
  '물리 피해 보너스': 'dmgPhysical',
  '물리 피해 보너스%': 'dmgPhysical',
  '불 속성 피해 보너스': 'dmgFire',
  '불 속성 피해 보너스%': 'dmgFire',
  '얼음 속성 피해 보너스': 'dmgIce',
  '얼음 속성 피해 보너스%': 'dmgIce',
  '전기 속성 피해 보너스': 'dmgElectric',
  '전기 속성 피해 보너스%': 'dmgElectric',
  '에테르 피해 보너스': 'dmgEther',
  '에테르 피해 보너스%': 'dmgEther',
  '바람 속성 피해 보너스': 'dmgWind',
  '바람 속성 피해 보너스%': 'dmgWind',
  '충격력': 'impactPct',
  '충격력%': 'impactPct',
  '이상 장악력': 'anomalyProficiencyPct',
  '이상 장악력%': 'anomalyProficiencyPct',
  '에너지 자동 회복': 'energyRegenPct',
  '에너지 자동 회복%': 'energyRegenPct',
};

// 스캐너 앱의 한국어 부옵션 이름을 Diski SubstatId로 바꾼다.
const SUB_STAT_MAP: Record<string, SubstatId> = {
  HP: 'hpFlat',
  'HP%': 'hpPct',
  공격력: 'atkFlat',
  '공격력%': 'atkPct',
  방어력: 'defFlat',
  '방어력%': 'defPct',
  '치명타 확률': 'critRate',
  '치명타 확률%': 'critRate',
  '치명타 피해': 'critDmg',
  '치명타 피해%': 'critDmg',
  '이상 마스터리': 'anomalyMastery',
  '관통 수치': 'penFlat',
};

export function parseScannerItem(raw: any): ScannerItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const index = Number(raw['순번'] ?? raw['序号'] ?? raw.index ?? raw.Index ?? 0);
  const slot = Number(raw['슬롯'] ?? raw['槽位'] ?? raw.slot ?? raw.Slot ?? 0);
  if (slot < 0 || slot > 6) return null;
  const level = Number(raw['레벨'] ?? raw['等级'] ?? raw.level ?? raw.Level ?? 0);
  const mainRaw = raw['주옵션'] ?? raw['主属性'] ?? raw.mainStat ?? raw.MainStat;
  const subRaw = raw['부옵션'] ?? raw['副属性'] ?? raw.subStats ?? raw.SubStats ?? [];
  const toName = (key: string, val: any): string => {
    const base = String(key ?? '');
    if (typeof val === 'string' && val.includes('%')) return base + '%';
    return base;
  };
  return {
    index: Number.isFinite(index) && index > 0 ? index : 0,
    name: String(raw['이름'] ?? raw['名称'] ?? raw.name ?? raw.Name ?? ''),
    slot,
    rarity: String(raw['등급'] ?? raw['品质'] ?? raw.rarity ?? raw.Rarity ?? ''),
    level,
    maxLevel: Number(raw['최대 레벨'] ?? raw['最大等级'] ?? raw.maxLevel ?? raw.MaxLevel ?? 15),
    mainStat: mainRaw && typeof mainRaw === 'object' ? (() => {
      const key = Object.keys(mainRaw)[0];
      const val = mainRaw[key];
      return { name: toName(String(key ?? ''), val), value: Number(String(val ?? 0).replace('%', '')) };
    })() : null,
    subStats: Array.isArray(subRaw) ? subRaw.map((s: any) => {
      if (s && typeof s === 'object') {
        const key = Object.keys(s)[0];
        const val = s[key];
        return { name: toName(String(key ?? ''), val), value: Number(String(val ?? 0).replace('%', '')) };
      }
      return { name: '', value: 0 };
    }) : [],
  };
}

export function inferSlotFromMainStat(name: string): number {
  const percent = name.endsWith('%');
  const base = name.replace(/%$/, '');
  if (base === 'HP' && !percent) return 1;
  if (base === '공격력' && !percent) return 2;
  if (base === '방어력' && !percent) return 3;
  if (base === '치명타 확률' || base === '치명타 피해' || base === '이상 마스터리') return 4;
  if (base === '관통률' || base === '물리 피해 보너스' || base === '불 속성 피해 보너스' || base === '얼음 속성 피해 보너스' || base === '전기 속성 피해 보너스' || base === '에테르 피해 보너스' || base === '바람 속성 피해 보너스') return 5;
  if (base === '에너지 자동 회복' || base === '이상 장악력' || base === '충격력') return 6;
  return 0;
}

export function scannerItemToDisk(item: ScannerItem): DiskState | null {
  if (item.level !== 15) return null;
  const mainStatId = item.mainStat ? (MAIN_STAT_MAP[item.mainStat.name] ?? null) : null;
  if (!mainStatId) return null;
  const substats = item.subStats
    .map((s) => {
      const id = SUB_STAT_MAP[s.name];
      if (!id) return null;
      const meta = substatMeta(id);
      const rolls = meta.roll > 0 ? Math.max(0, Math.min(5, Math.round(s.value / meta.roll) - 1)) : 0;
      return { id, rolls };
    })
    .filter((s): s is { id: SubstatId; rolls: number } => s !== null);
  // 4줄이 아닌 경우는 건너뛴다.
  if (substats.length !== 4) return null;
  let slot = item.slot;
  if (slot < 1 || slot > 6) {
    slot = item.mainStat ? inferSlotFromMainStat(item.mainStat.name) : 0;
  }
  if (slot < 1 || slot > 6) return null;
  const set = DISC_SET_EFFECTS.find((s) => s.name === item.name);
  return normalizeDisk({
    slot,
    mainStat: mainStatId,
    level: 15,
    initialLines: 4,
    setId: set ? set.id : null,
    substats,
  }, slot);
}

export function createScannerBridge(options: ScannerBridgeOptions): ScannerBridge {
  let ws: WebSocket | null = null;
  let connected = false;
  let scanning = false;
  let scanItems: ScannerItem[] = [];
  let scanRunId = 0;

  const log = (line: string) => options.onLog(line);

  const connectLegacy = (): Promise<boolean> => {
    return new Promise((resolve) => {
      try {
        const socket = new WebSocket(`ws://127.0.0.1:${SCANNER_LEGACY_PORT}/ws/`);
        const timer = setTimeout(() => {
          socket.close();
          resolve(false);
        }, 2500);
        socket.onopen = () => {
          clearTimeout(timer);
          ws = socket;
          connected = true;
          log(`스캐너 앱 연결됨 (legacy 포트 ${SCANNER_LEGACY_PORT})`);
          socket.onmessage = (event) => handleMessage(event);
          socket.onclose = () => { connected = false; ws = null; };
          socket.onerror = () => { connected = false; };
          resolve(true);
        };
        socket.onerror = () => {
          clearTimeout(timer);
          resolve(false);
        };
      } catch {
        resolve(false);
      }
    });
  };

  const handleMessage = (event: MessageEvent) => {
    let envelope: any;
    try { envelope = JSON.parse(event.data); } catch { return; }
    const cmd = envelope?.cmd ?? envelope?.command ?? '';
    const data = envelope?.data ?? envelope;
    switch (cmd) {
      case 'hello':
        log('스캐너 앱 핸드셰이크 완료');
        break;
      case 'scan_item': {
        const item = parseScannerItem(data);
        if (item) {
          scanItems.push(item);
          options.onItem(item);
          options.onProgress(scanItems.length, null);
        }
        break;
      }
      case 'scan_complete':
      case 'scan_done': {
        scanning = false;
        const items = scanItems;
        scanItems = [];
        options.onComplete(items);
        break;
      }
      case 'scan_progress': {
        const scanned = Number(data?.scanned ?? data?.completed ?? scanItems.length);
        const total = data?.total != null ? Number(data.total) : null;
        options.onProgress(scanned, total);
        break;
      }
      case 'error': {
        const msg = String(data?.message ?? data?.error ?? '알 수 없는 오류');
        options.onError(msg);
        scanning = false;
        break;
      }
      default:
        break;
    }
  };

  const connect = async (): Promise<boolean> => {
    // legacy 포트 먼저 시도
    const legacyOk = await connectLegacy();
    if (legacyOk) return true;
    log('스캐너 앱에 연결할 수 없습니다. 스캐너 앱이 실행 중인지 확인하세요.');
    return false;
  };

  const startScan = (maxItems = 0) => {
    if (!ws || !connected) {
      options.onError('스캐너 앱에 연결되어 있지 않습니다.');
      return;
    }
    scanning = true;
    scanItems = [];
    scanRunId += 1;
    ws.send(JSON.stringify({
      cmd: 'scan_req',
      data: {
        maxItems,
        rarities: ['S'],
        resultDelivery: 'stream-items-v1',
        stopAtNonLevel15: true,
      },
    }));
    log('스캔 요청을 보냈습니다.');
  };

  const stopScan = () => {
    if (ws && connected) {
      ws.send(JSON.stringify({ cmd: 'scan_stop' }));
    }
    scanning = false;
  };

  const disconnect = () => {
    if (ws) {
      try { ws.close(); } catch {}
      ws = null;
    }
    connected = false;
    scanning = false;
  };

  return {
    get connected() { return connected; },
    connect,
    startScan,
    stopScan,
    disconnect,
  };
}

// 폴더 안의 스캐너 JSON/JSONL 파일에서 디스크 항목을 모은다.
export function collectScannerItemsFromText(filename: string, text: string): ScannerItem[] {
  const result: ScannerItem[] = [];
  const push = (raw: any) => {
    const item = parseScannerItem(raw);
    if (item) result.push(item);
  };
  const lower = filename.toLowerCase();
  if (lower.endsWith('.jsonl')) {
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        push(JSON.parse(line));
      } catch {
        // 건너뛴다.
      }
    }
    return result;
  }
  try {
    const data = JSON.parse(text);
    if (Array.isArray(data)) {
      data.forEach(push);
    } else if (data && typeof data === 'object') {
      const candidates = [data.items, data.results, data.data, data.discs, data.records, data.entries, data.value];
      let found = false;
      for (const c of candidates) {
        if (Array.isArray(c)) {
          c.forEach(push);
          found = true;
        }
      }
      if (!found) {
        for (const v of Object.values(data)) {
          if (v && typeof v === 'object' && !Array.isArray(v) && ('槽位' in (v as any) || 'slot' in (v as any) || 'Slot' in (v as any))) {
            push(v);
          }
        }
      }
    }
  } catch {
    // JSON이 아니거나 형식이 다르면 건너뛴다.
  }
  return result;
}

// 스캔 결과를 마이 디스크에 등록한다.
export function registerScannerItems(
  items: ScannerItem[],
  existingDisks: MyDisk[],
  onDisksChange: (list: MyDisk[]) => void,
  onLog: (line: string) => void,
): { saved: number; duplicates: number; skipped: number; failed: number } {
  // 슬롯을 읽지 못한 항목은 앞뒤 항목의 슬롯으로 추론한다.
  const slotByIndex = new Map<number, number>();
  for (const it of items) {
    if (it.slot >= 1 && it.slot <= 6 && it.index > 0) slotByIndex.set(it.index, it.slot);
  }
  const enriched = items.map((it) => {
    if (it.slot >= 1 && it.slot <= 6) return it;
    if (it.index <= 0) return it;
    let prevSlot = 0, prevDist = Infinity;
    let nextSlot = 0, nextDist = Infinity;
    for (const [idx, sl] of slotByIndex) {
      if (idx < it.index && it.index - idx < prevDist) { prevDist = it.index - idx; prevSlot = sl; }
      if (idx > it.index && idx - it.index < nextDist) { nextDist = idx - it.index; nextSlot = sl; }
    }
    let candidates: number[] = [];
    if (prevSlot) candidates.push(prevSlot);
    if (nextSlot && !candidates.includes(nextSlot)) candidates.push(nextSlot);
    // 주옵션으로 후보를 좁힐 수 있으면 좁힌다.
    const mainStatId = it.mainStat ? MAIN_STAT_MAP[it.mainStat.name] ?? null : null;
    if (mainStatId && candidates.length > 1) {
      const allowed = candidates.filter((slot) => (SLOT_MAIN_STATS[slot] ?? []).includes(mainStatId));
      if (allowed.length > 0) candidates = allowed;
    }
    let inferred = 0;
    if (prevSlot && nextSlot) inferred = (prevDist <= nextDist) ? prevSlot : nextSlot;
    else if (prevSlot) inferred = prevSlot;
    else if (nextSlot) inferred = nextSlot;
    if (candidates.length > 0 && !candidates.includes(inferred)) inferred = candidates[0];
    if (inferred < 1) return it;
    onLog(`${it.name} [${it.index}]: 슬롯을 ${inferred}번으로 추론했습니다.`);
    return {
      ...it,
      slot: inferred,
      inferredSlot: true,
      slotCandidates: candidates.length >= 2 ? [...candidates].sort((a, b) => a - b) : undefined,
    };
  });
  const working = [...existingDisks];
  const totals = { saved: 0, duplicates: 0, skipped: 0, failed: 0 };
  for (const item of enriched) {
    if (item.slot < 1 || item.slot > 6) {
      const inferred = item.mainStat ? inferSlotFromMainStat(item.mainStat.name) : 0;
      if (inferred < 1) {
        totals.skipped += 1;
        onLog(`${item.name}: 슬롯을 확인할 수 없어 건너뜁니다.`);
        continue;
      }
    }
    const disk = scannerItemToDisk(item);
    if (!disk) {
      if (item.level !== 15) {
        totals.skipped += 1;
      } else {
        totals.failed += 1;
      }
      onLog(`${item.name} [${item.slot}]: 등록 조건을 확인하지 못해 건너뜁니다.`);
      continue;
    }
    const values: Partial<Record<string, number>> = {};
    for (const s of item.subStats) {
      const id = SUB_STAT_MAP[s.name];
      if (id) values[id] = s.value;
    }
    const result = saveMyDisk(working, disk, {
      name: item.name || null,
      source: 'screen',
      needsVerification:
        item.inferredSlot === true || item.slot < 1 || item.slot > 6 || (item.slotCandidates?.length ?? 0) >= 2,
      slotCandidates: item.slotCandidates,
      values: values as any,
    });
    if (!result.ok) {
      totals.skipped += 1;
      onLog(`${item.name} [${item.slot}]: ${result.error}`);
      continue;
    }
    if (result.duplicate) {
      totals.duplicates += 1;
    } else {
      totals.saved += 1;
      onDisksChange([...working]);
    }
  }
  return totals;
}
