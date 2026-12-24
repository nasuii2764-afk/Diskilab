import { findSetByName, findSetByNameFuzzy, SET_CATALOG } from './catalog';
import { MAIN_STAT_LABEL } from './defs';
import { SUBSTATS } from './defs';
import type { MainStatId, SubstatId } from './types';
import type { OcrCrop } from './ocrLayout';

interface DetItem {
  text: string;
  box: { x: number; y: number; width: number; height: number };
  confidence: number;
}

function norm(s: string): string {
  return s.replace(/\s+/g, '').toLowerCase();
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 열지 못했습니다.'));
    img.src = dataUrl;
  });
}

/** items를 y좌표 기준으로 줄(행)로 묶는다. */
function clusterRows(items: DetItem[]): DetItem[][] {
  const sorted = [...items].sort((a, b) => a.box.y - b.box.y);
  const heights = items.map((i) => i.box.height).sort((a, b) => a - b);
  const medH = heights[Math.floor(heights.length / 2)] || 20;
  const threshold = Math.max(8, medH * 0.6);
  const rows: { center: number; items: DetItem[] }[] = [];
  for (const it of sorted) {
    let best: { center: number; items: DetItem[] } | null = null;
    let bestDiff = Infinity;
    for (const r of rows) {
      const d = Math.abs(r.center - it.box.y);
      if (d < bestDiff) {
        bestDiff = d;
        best = r;
      }
    }
    if (best && bestDiff < threshold) {
      best.items.push(it);
      best.center = (best.center * (best.items.length - 1) + it.box.y) / best.items.length;
    } else {
      rows.push({ center: it.box.y, items: [it] });
    }
  }
  return rows.map((r) => [...r.items].sort((a, b) => a.box.x - b.box.x));
}

function findValueToRight(row: DetItem[], label: DetItem): DetItem | null {
  let best: DetItem | null = null;
  for (const it of row) {
    if (it === label) continue;
    // 라벨 오른쪽에 있고, 너무 멀지 않은 항목.
    if (it.box.x >= label.box.x + label.box.width * 0.3 && it.box.x <= label.box.x + label.box.width * 5) {
      if (!best || it.box.x < best.box.x) best = it;
    }
  }
  return best;
}

function rowOf(item: DetItem, rows: DetItem[][]): DetItem[] {
  return rows.find((r) => r.includes(item)) ?? [item];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function makeCrop(
  id: OcrCrop['id'],
  label: string,
  labelItem: DetItem,
  valueItem: DetItem | null,
  W: number,
  H: number,
  pad = 4,
): OcrCrop {
  const l = labelItem.box;
  const r = valueItem?.box ?? null;
  const left = Math.max(0, l.x - pad);
  const top = Math.max(0, l.y - pad);
  const right = r ? r.x + r.width + pad : l.x + l.width * 2.4 + pad;
  const bottom = Math.max(l.y + l.height, r ? r.y + r.height : l.y + l.height) + pad;
  const x = clamp01(left / W);
  const y = clamp01(top / H);
  const w = clamp01((right - left) / W);
  const h = clamp01((bottom - top) / H);
  return { id, label, x, y, w: Math.max(0.01, w), h: Math.max(0.01, h) };
}

/**
 * 캡처한 화면 이미지에서 OCR 영역을 자동으로 찾는다.
 * 충분히 많은 영역을 찾지 못하면 null을 돌려준다 (수동 입력으로 폴백).
 */
export async function autoDetectOcrCrops(dataUrl: string): Promise<OcrCrop[] | null> {
  const img = await loadImage(dataUrl);
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!W || !H) return null;

  const { paddleOcrReadItems } = await import('./paddleOcr');
  const items = await paddleOcrReadItems(dataUrl);
  if (!items || items.length === 0) return null;

  const rows = clusterRows(items);

  // 세트 이름
  let setMatch: DetItem | null = null;
  for (const it of items) {
    if (findSetByName(it.text)) {
      setMatch = it;
      break;
    }
  }
  if (!setMatch) {
    for (const it of items) {
      const f = findSetByNameFuzzy(it.text);
      if (f) {
        setMatch = it;
        break;
      }
    }
  }
  // 세트 카탈로그 이름이 정확히 포함된 항목 우선
  if (!setMatch) {
    for (const it of items) {
      const t = norm(it.text);
      if (SET_CATALOG.some((s) => t.includes(norm(s.name)) || norm(s.name).includes(t))) {
        setMatch = it;
        break;
      }
    }
  }

  // 주옵션: 라벨이 여러 개면 가장 위에 있는 항목을 주옵션으로 본다.
  let mainMatch: DetItem | null = null;
  for (const it of items) {
    const t = norm(it.text);
    for (const label of Object.values(MAIN_STAT_LABEL)) {
      const nl = norm(label);
      if (t === nl || t.includes(nl) || (t.length >= 2 && nl.includes(t))) {
        if (!mainMatch || it.box.y < mainMatch.box.y) mainMatch = it;
        break;
      }
    }
  }

  // 부옵션: 주옵션 행(위쪽)은 제외하고 아래쪽 행의 라벨만 찾는다.
  const labelMatches = (text: string, label: string) => {
    const t = norm(text);
    const nl = norm(label);
    if (t === nl || t.includes(nl) || (t.length >= 2 && nl.includes(t))) return true;
    // '방어력+2'처럼 기호가 붙은 텍스트는 % 라벨('방어력%')과도 맞춘다.
    const base = t.replace(/[+＋].*$/, '');
    return base.length >= 2 && nl.replace(/%$/, '') === base;
  };
  const mainRow = mainMatch ? rowOf(mainMatch, rows) : null;
  const rowIndex = new Map<DetItem, number>();
  rows.forEach((r, i) => r.forEach((it) => rowIndex.set(it, i)));
  const subLabelItems = items
    .filter((it) => {
      if (mainMatch && it === mainMatch) return false;
      if (mainMatch && mainRow?.includes(it)) return false;
      if (mainMatch && it.box.y < mainMatch.box.y) return false;
      return SUBSTATS.some((s) => labelMatches(it.text, s.label));
    })
    .sort((a, b) => (rowIndex.get(a) ?? 0) - (rowIndex.get(b) ?? 0) || a.box.x - b.box.x);

  const subMatches: { item: DetItem; id: SubstatId }[] = [];
  const usedSub = new Set<SubstatId>();
  for (const it of subLabelItems) {
    const t = norm(it.text);
    const v = findValueToRight(rowOf(it, rows), it);
    const cands = SUBSTATS.filter((s) => labelMatches(it.text, s.label));
    const exact = cands.find((s) => norm(s.label) === t);
    const base = t.replace(/[+＋].*$/, '');
    const sameBase = cands.filter((s) => norm(s.label).replace(/%$/, '') === base);
    let pick = exact;
    if (!pick && sameBase.length > 1) {
      // '방어력'처럼 %/고정 라벨이 같은 스탯은 옵션 값의 % 여부로 구분한다.
      const wantPct = !!v && v.text.includes('%');
      pick = sameBase.find((s) => (s.kind === 'percent') === wantPct) ?? sameBase[0];
    }
    pick ??= cands[0];
    if (!pick || usedSub.has(pick.id)) continue;
    subMatches.push({ item: it, id: pick.id });
    usedSub.add(pick.id);
  }

  // 슬롯 번호
  let slotMatch: DetItem | null = null;
  for (const it of items) {
    const t = norm(it.text).replace(/[\[\]()]/g, '');
    if (/^[1-6]$/.test(t) || /^[1-6]번$/.test(t)) {
      slotMatch = it;
      break;
    }
  }

  // 강화 레벨: 슬롯이 아닌 숫자 후보 중 가장 아래(같은 높이면 오른쪽)에 있는 것.
  const numberCandidates = items.filter((it) => {
    if (it === slotMatch) return false;
    const t = norm(it.text).replace(/^\+/, '');
    if (!/^\d{1,2}$/.test(t)) return false;
    const n = Number(t);
    return n >= 0 && n <= 15;
  });
  const centerY = (it: DetItem) => it.box.y + it.box.height / 2;
  let levelMatch: DetItem | null = null;
  if (numberCandidates.length) {
    levelMatch = numberCandidates.reduce((best, cur) => {
      const dy = centerY(cur) - centerY(best);
      if (Math.abs(dy) > 6) return dy > 0 ? cur : best;
      return cur.box.x > best.box.x ? cur : best;
    });
  }

  // 최소 조건: 주옵션 + 세트이름 + 부옵션 2개 이상
  if (!mainMatch) return null;
  if (subMatches.length < 2) return null;

  const crops: OcrCrop[] = [];

  if (setMatch) {
    crops.push(makeCrop('setName', '디스크 이름', setMatch, null, W, H));
  }
  if (slotMatch) {
    crops.push(makeCrop('slot', '디스크 번호', slotMatch, null, W, H));
  }
  if (levelMatch) {
    crops.push(makeCrop('level', '강화 레벨', levelMatch, null, W, H));
  }
  if (mainMatch) {
    const v = findValueToRight(rowOf(mainMatch, rows), mainMatch);
    crops.push(makeCrop('mainName', '주옵션', mainMatch, v, W, H));
  }
  subMatches.slice(0, 4).forEach((m, i) => {
    const v = findValueToRight(rowOf(m.item, rows), m.item);
    crops.push(makeCrop(`sub${i + 1}` as OcrCrop['id'], `부옵션 ${i + 1}`, m.item, v, W, H));
  });

  // id 중복 제거 (mainName 등)
  const seen = new Set<string>();
  const unique = crops.filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });

  // 최소 4개 영역이 있어야 제안한다.
  if (unique.length < 4) return null;
  return unique;
}
