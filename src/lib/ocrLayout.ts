/**
 * ZZZ 드라이브 디스크 상세 화면의 OCR 영역.
 *
 * 기준 해상도: 1920 × 1080. 아래 좌표는 그 기준 화면의 px 값이다.
 * 실제 캡처 해상도가 달라도 cropPixels()가 비율로 변환한다.
 *
 * 좌표는 실제 ZZZ 한국어 '디스크 강화' 창 스크린샷(2560 × 1440, 16:9)을
 * 1920 × 1080 기준으로 환산해 잰 값이다. 비율이 같으면 2560 × 1440 등
 * 다른 16:9 해상도에서도 같은 위치를 자른다.
 *
 * 영역 (x, y, width, height):
 * - 디스크 이름: 237, 196, 333, 57
 * - 디스크 번호(왼쪽 육각형 배지): 231, 295, 72, 65
 * - 강화 레벨(초록 막대 왼쪽 숫자): 947, 533, 96, 56
 * - 주옵션 전체: 874, 322, 416, 47
 * - 부옵션 1(왼쪽 위): 874, 411, 416, 45
 * - 부옵션 2(오른쪽 위): 1290, 411, 420, 45
 * - 부옵션 3(왼쪽 아래): 874, 460, 416, 45
 * - 부옵션 4(오른쪽 아래): 1290, 460, 420, 45
 *
 * 전체 화면을 OCR에 전달하지 않고, 필요한 요소만 잘라 읽는다.
 * 지정한 좌표 영역만 분석한다 (높은 속도·정확도).
 */

export const BASE_OCR_WIDTH = 1920;
export const BASE_OCR_HEIGHT = 1080;

/** 좌표를 잰 화면 해상도. 설정에서 바꿀 수 있다. */
export interface OcrBaseResolution {
  width: number;
  height: number;
}

const OCR_BASE_STORAGE_KEY = 'diski.ocrBase.v3';

function readStoredOcrBase(): OcrBaseResolution | null {
  try {
    const raw = localStorage.getItem(OCR_BASE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const width = Number(parsed?.width);
    const height = Number(parsed?.height);
    if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
    if (width < 320 || height < 200) return null;
    return { width: Math.round(width), height: Math.round(height) };
  } catch {
    return null;
  }
}

let OCR_BASE_RESOLUTION: OcrBaseResolution = readStoredOcrBase() ?? {
  width: BASE_OCR_WIDTH,
  height: BASE_OCR_HEIGHT,
};

/** 지금 좌표의 기준 해상도(px). */
export function getOcrBaseResolution(): OcrBaseResolution {
  return { ...OCR_BASE_RESOLUTION };
}

/** 기준 해상도를 바꾼다. 저장된 비율 좌표는 그대로 두고 px 표시만 달라진다. */
export function setOcrBaseResolution(width: number, height: number): void {
  const w = Math.round(width);
  const h = Math.round(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 320 || h < 200) return;
  OCR_BASE_RESOLUTION = { width: w, height: h };
  // 화질마다 따로 저장한 좌표를 불러온다. 없으면 같은 비율로 새로 만든다.
  activateProfileForCurrentResolution();
  try {
    localStorage.setItem(OCR_BASE_STORAGE_KEY, JSON.stringify(OCR_BASE_RESOLUTION));
  } catch {
    // 저장이 막힌 환경에서는 메모리만 갱신한다.
  }
}

export function resetOcrBaseResolution(): void {
  OCR_BASE_RESOLUTION = { width: BASE_OCR_WIDTH, height: BASE_OCR_HEIGHT };
  activateProfileForCurrentResolution();
  try {
    localStorage.removeItem(OCR_BASE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * 한 줄을 이름(한글)과 수치(숫자)로 나누는 위치.
 * 화면 글꼴이나 UI 배율이 다르면 설정에서 바꿀 수 있다.
 */
export interface OcrSplitSettings {
  /** 주옵션 줄에서 이름이 차지하는 비율. */
  mainShare: number;
  /** 부옵션 줄에서 이름이 차지하는 비율. */
  subShare: number;
}

const OCR_SPLIT_STORAGE_KEY = 'diski.ocrSplit.v3';
const DEFAULT_OCR_SPLIT: OcrSplitSettings = { mainShare: 0.76, subShare: 0.76 };

function clampShare(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0.3, Math.min(0.85, value));
}

function readStoredOcrSplit(): OcrSplitSettings | null {
  try {
    const raw = localStorage.getItem(OCR_SPLIT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const mainShare = Number(parsed?.mainShare);
    const subShare = Number(parsed?.subShare);
    if (!Number.isFinite(mainShare) || !Number.isFinite(subShare)) return null;
    return {
      mainShare: clampShare(mainShare, DEFAULT_OCR_SPLIT.mainShare),
      subShare: clampShare(subShare, DEFAULT_OCR_SPLIT.subShare),
    };
  } catch {
    return null;
  }
}

let OCR_SPLIT: OcrSplitSettings = readStoredOcrSplit() ?? { ...DEFAULT_OCR_SPLIT };

export function getOcrSplit(): OcrSplitSettings {
  return { ...OCR_SPLIT };
}

export function setOcrSplit(mainShare: number, subShare: number): void {
  OCR_SPLIT = {
    mainShare: clampShare(mainShare, DEFAULT_OCR_SPLIT.mainShare),
    subShare: clampShare(subShare, DEFAULT_OCR_SPLIT.subShare),
  };
  try {
    localStorage.setItem(OCR_SPLIT_STORAGE_KEY, JSON.stringify(OCR_SPLIT));
  } catch {
    // 저장이 막힌 환경에서는 메모리만 갱신한다.
  }
}

export function resetOcrSplit(): void {
  OCR_SPLIT = { ...DEFAULT_OCR_SPLIT };
  try {
    localStorage.removeItem(OCR_SPLIT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** 비율 좌표를 기준 해상도의 px로 바꾼다. */
export function cropToPx(
  crop: OcrCrop,
  base: OcrBaseResolution = OCR_BASE_RESOLUTION,
): { x: number; y: number; w: number; h: number } {
  return {
    x: Math.round(crop.x * base.width),
    y: Math.round(crop.y * base.height),
    w: Math.round(crop.w * base.width),
    h: Math.round(crop.h * base.height),
  };
}

/** '123,456,789,101' 또는 '1: 123,456,789,101'에서 x,y,w,h를 읽는다. */
export function parseCropPx(text: string): { x: number; y: number; w: number; h: number } | null {
  const numbers = (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter((n) => Number.isFinite(n));
  if (numbers.length < 4) return null;
  // 앞에 붙은 번호(1:)는 버리고 마지막 4개를 쓴다.
  const [x, y, w, h] = numbers.slice(-4);
  if (x < 0 || y < 0 || w <= 0 || h <= 0) return null;
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** px 4개를 붙여넣기용 한 줄로 만든다. */
export function formatCropPx(px: { x: number; y: number; w: number; h: number }): string {
  return `${Math.round(px.x)},${Math.round(px.y)},${Math.round(px.w)},${Math.round(px.h)}`;
}

export interface OcrCrop {
  id:
    | 'detail'
    | 'meta'
    | 'header'
    | 'wide'
    | 'center'
    | 'camera'
    | 'setName'
    | 'slot'
    | 'level'
    | 'mainName'
    | 'mainValue'
    | 'sub1'
    | 'sub2'
    | 'sub3'
    | 'sub4';
  label: string;
  /** 0~1 비율. x/y는 좌상단. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** px 좌표를 0~1 비율로 바꾼다. */
function px(x: number, y: number, w: number, h: number): Pick<OcrCrop, 'x' | 'y' | 'w' | 'h'> {
  return {
    x: x / BASE_OCR_WIDTH,
    y: y / BASE_OCR_HEIGHT,
    w: w / BASE_OCR_WIDTH,
    h: h / BASE_OCR_HEIGHT,
  };
}

/** 세트 이름 영역. */
export const OCR_SET_NAME_CROP: OcrCrop = {
  id: 'setName',
  label: '디스크 이름',
  ...px(237, 196, 333, 57),
};

/** 디스크 번호(왼쪽 육각형 배지 안의 숫자) 영역. */
export const OCR_SLOT_CROP: OcrCrop = {
  id: 'slot',
  label: '디스크 번호',
  ...px(231, 295, 72, 65),
};

/** 강화 레벨 숫자 영역 (초록 막대 왼쪽 끝). */
export const OCR_LEVEL_CROP: OcrCrop = {
  id: 'level',
  label: '강화 레벨',
  ...px(947, 533, 96, 56),
};

/** 주옵션 종류 영역. */
export const OCR_MAIN_NAME_CROP: OcrCrop = {
  id: 'mainName',
  label: '주옵션',
  ...px(874, 322, 416, 47),
};

/** 주옵션 전체 영역 (종류+수치를 한 번에 읽는다). */
export const OCR_MAIN_VALUE_CROP: OcrCrop = OCR_MAIN_NAME_CROP;

/** 부옵션 1 (왼쪽 위). */
export const OCR_SUB1_CROP: OcrCrop = {
  id: 'sub1',
  label: '부옵션 1',
  ...px(874, 411, 416, 45),
};

/** 부옵션 2 (오른쪽 위). */
export const OCR_SUB2_CROP: OcrCrop = {
  id: 'sub2',
  label: '부옵션 2',
  ...px(1290, 411, 420, 45),
};

/** 부옵션 3 (왼쪽 아래). */
export const OCR_SUB3_CROP: OcrCrop = {
  id: 'sub3',
  label: '부옵션 3',
  ...px(874, 460, 416, 45),
};

/** 부옵션 4 (오른쪽 아래). */
export const OCR_SUB4_CROP: OcrCrop = {
  id: 'sub4',
  label: '부옵션 4',
  ...px(1290, 460, 420, 45),
};

// 기존 이름으로도 접근할 수 있게 둔다(호환).
export const SCREEN_META_CROP: OcrCrop = OCR_SET_NAME_CROP;
export const SCREEN_DETAIL_CROP: OcrCrop = OCR_SUB1_CROP;
export const SCREEN_HEADER_CROP: OcrCrop = OCR_LEVEL_CROP;

/** UI 배율이 조금 다른 경우를 위한 여유 크롭 (주옵션·부옵션·레벨 전체). */
export const SCREEN_DETAIL_WIDE_CROP: OcrCrop = {
  id: 'wide',
  label: '상세 패널(넓게)',
  x: 0.44,
  y: 0.28,
  w: 0.46,
  h: 0.3,
};

/** 상세 패널을 찾지 못했을 때의 중앙 크롭. */
export const SCREEN_CENTER_CROP: OcrCrop = {
  id: 'center',
  label: '화면 중앙',
  x: 0.04,
  y: 0.15,
  w: 0.92,
  h: 0.7,
};

/** 카메라로 모니터를 촬영한 경우: 화면 대부분을 사용한다. */
export const CAMERA_CROP: OcrCrop = {
  id: 'camera',
  label: '카메라 화면',
  x: 0.03,
  y: 0.08,
  w: 0.94,
  h: 0.84,
};

const OCR_CROPS_STORAGE_KEY = 'diski.ocrCrops.v3';
/** 화질(해상도)마다 따로 저장하는 좌표 묶음. 키는 '1920x1080'. */
const OCR_PROFILES_STORAGE_KEY = 'diski.ocrProfiles.v3';

/** 화질 선택 목록. 기본은 16:9 계열이다. */
export const OCR_RESOLUTION_OPTIONS: OcrBaseResolution[] = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1600, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 3840, height: 2160 },
];

const resolutionKey = (width: number, height: number): string => `${Math.round(width)}x${Math.round(height)}`;

function parseCropList(parsed: unknown): OcrCrop[] | null {
  if (!Array.isArray(parsed) || parsed.length === 0) return null;
  const out: OcrCrop[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') return null;
    const id = String((item as OcrCrop).id ?? '');
    const label = String((item as OcrCrop).label ?? id);
    const x = Number((item as OcrCrop).x);
    const y = Number((item as OcrCrop).y);
    const w = Number((item as OcrCrop).w);
    const h = Number((item as OcrCrop).h);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
    out.push({ id: id as OcrCrop['id'], label, x, y, w, h });
  }
  return out;
}

function readStoredOcrCrops(): OcrCrop[] | null {
  try {
    const raw = localStorage.getItem(OCR_CROPS_STORAGE_KEY);
    return raw ? parseCropList(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function readOcrProfiles(): Record<string, OcrCrop[]> {
  const out: Record<string, OcrCrop[]> = {};
  try {
    const raw = localStorage.getItem(OCR_PROFILES_STORAGE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return out;
    for (const [key, list] of Object.entries(parsed)) {
      const crops = parseCropList(list);
      if (crops) out[key] = crops;
    }
  } catch {
    return {};
  }
  return out;
}

function saveOcrProfiles(): void {
  try {
    localStorage.setItem(OCR_PROFILES_STORAGE_KEY, JSON.stringify(OCR_PROFILES));
  } catch {
    // 저장이 막힌 환경에서는 메모리만 갱신한다.
  }
}

const DEFAULT_SCREEN_OCR_CROPS: OcrCrop[] = [
  OCR_SET_NAME_CROP,
  OCR_SLOT_CROP,
  OCR_LEVEL_CROP,
  OCR_MAIN_NAME_CROP,
  OCR_SUB1_CROP,
  OCR_SUB2_CROP,
  OCR_SUB3_CROP,
  OCR_SUB4_CROP,
];

let OCR_PROFILES: Record<string, OcrCrop[]> = readOcrProfiles();
const initialProfileKey = resolutionKey(OCR_BASE_RESOLUTION.width, OCR_BASE_RESOLUTION.height);
// 예전 단일 좌표(비율)는 지금 화질의 좌표로 옮긴다.
const legacyCrops = readStoredOcrCrops();
if (!OCR_PROFILES[initialProfileKey] && legacyCrops) {
  OCR_PROFILES[initialProfileKey] = legacyCrops.map((c) => ({ ...c }));
  saveOcrProfiles();
}

export let SCREEN_OCR_CROPS: OcrCrop[] = (
  OCR_PROFILES[initialProfileKey] ??
  legacyCrops ??
  DEFAULT_SCREEN_OCR_CROPS
).map((c) => ({ ...c }));

/**
 * 지금 화질의 좌표를 메모리에 올린다.
 * 저장한 화질이 아니면 기본 비율을 그대로 쓴다(저장하지 않는다).
 */
function activateProfileForCurrentResolution(): void {
  const key = resolutionKey(OCR_BASE_RESOLUTION.width, OCR_BASE_RESOLUTION.height);
  // 저장한 좌표가 없으면 언제나 PNG 표본에서 잰 기본 비율 좌표를 쓴다.
  SCREEN_OCR_CROPS = (OCR_PROFILES[key] ?? DEFAULT_SCREEN_OCR_CROPS).map((c) => ({ ...c }));
}

/** 화질 선택 목록. 기본 목록 + 사용자가 저장한 화질. */
export function getOcrResolutionOptions(): OcrBaseResolution[] {
  const map = new Map<string, OcrBaseResolution>();
  for (const item of OCR_RESOLUTION_OPTIONS) map.set(resolutionKey(item.width, item.height), item);
  for (const key of Object.keys(OCR_PROFILES)) {
    const [w, h] = key.split('x').map(Number);
    if (Number.isFinite(w) && Number.isFinite(h) && w >= 320 && h >= 200) map.set(key, { width: w, height: h });
  }
  const current = getOcrBaseResolution();
  map.set(resolutionKey(current.width, current.height), current);
  return [...map.values()].sort((a, b) => a.width - b.width || a.height - b.height);
}

/** 이 화질에 따로 저장한 좌표가 있는지. */
export function hasOcrProfile(width: number, height: number): boolean {
  return !!OCR_PROFILES[resolutionKey(width, height)];
}

export function getScreenOcrCrops(): OcrCrop[] {
  return SCREEN_OCR_CROPS.map((c) => ({ ...c }));
}

/** PNG 표본에서 잰 기본 좌표(비율). 화질과 관계없이 같은 비율이다. */
export function defaultScreenOcrCrops(): OcrCrop[] {
  return DEFAULT_SCREEN_OCR_CROPS.map((c) => ({ ...c }));
}

/** px 좌표를 0~1 비율 영역으로 바꾼다. 화면 밖으로 나가지 않게 자른다. */
export function cropFromPx(
  id: OcrCrop['id'],
  label: string,
  px: { x: number; y: number; w: number; h: number },
  base: OcrBaseResolution = OCR_BASE_RESOLUTION,
): OcrCrop {
  const x = Math.max(0, Math.min(base.width - 1, px.x)) / base.width;
  const y = Math.max(0, Math.min(base.height - 1, px.y)) / base.height;
  const w = Math.max(1, Math.min(base.width - px.x, px.w)) / base.width;
  const h = Math.max(1, Math.min(base.height - px.y, px.h)) / base.height;
  return { id, label, x, y, w, h };
}

export function setScreenOcrCrops(crops: OcrCrop[]): void {
  SCREEN_OCR_CROPS = crops.map((c) => ({ ...c }));
  OCR_PROFILES[resolutionKey(OCR_BASE_RESOLUTION.width, OCR_BASE_RESOLUTION.height)] = SCREEN_OCR_CROPS.map(
    (c) => ({ ...c }),
  );
  saveOcrProfiles();
  try {
    localStorage.setItem(OCR_CROPS_STORAGE_KEY, JSON.stringify(SCREEN_OCR_CROPS));
  } catch {
    // 저장이 막힌 환경에서는 메모리만 갱신한다.
  }
}

export function resetScreenOcrCrops(): void {
  SCREEN_OCR_CROPS = DEFAULT_SCREEN_OCR_CROPS.map((c) => ({ ...c }));
  // 지금 화질만 기본값으로 되돌린다. 다른 화질은 그대로 둔다.
  delete OCR_PROFILES[resolutionKey(OCR_BASE_RESOLUTION.width, OCR_BASE_RESOLUTION.height)];
  saveOcrProfiles();
  try {
    localStorage.removeItem(OCR_CROPS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// 호환 별칭.
export const SCREEN_SET_NAME_CROP = OCR_SET_NAME_CROP;
export const SCREEN_SLOT_CROP = OCR_SLOT_CROP;
export const SCREEN_LEVEL_CROP = OCR_LEVEL_CROP;
export const SCREEN_MAIN_NAME_CROP = OCR_MAIN_NAME_CROP;
export const SCREEN_MAIN_VALUE_CROP = OCR_MAIN_VALUE_CROP;
export const SCREEN_SUB1_CROP = OCR_SUB1_CROP;
export const SCREEN_SUB2_CROP = OCR_SUB2_CROP;
export const SCREEN_SUB3_CROP = OCR_SUB3_CROP;
export const SCREEN_SUB4_CROP = OCR_SUB4_CROP;
export const SCREEN_SUBSTAT_CROPS = [OCR_SUB1_CROP, OCR_SUB2_CROP, OCR_SUB3_CROP, OCR_SUB4_CROP];

export function cropsFor(source: 'camera' | 'screen', aspect: number): OcrCrop[] {
  // 지정한 좌표 영역만 분석한다 (높은 속도·정확도). 전체 화면/넓은/중앙 크롭은 사용하지 않는다.
  return [...SCREEN_OCR_CROPS];
}

/**
 * UI 배율이 달라진 경우 좌표를 보정한다.
 * uiScale이 1이면 그대로, origin은 상세 창 좌상단(0~1)이다.
 */
export function adjustCropForUiScale(
  crop: OcrCrop,
  uiScale: number,
  originX = 0,
  originY = 0,
): OcrCrop {
  const scale = Number.isFinite(uiScale) && uiScale > 0 ? uiScale : 1;
  const x = Math.max(0, Math.min(1, originX + crop.x * scale));
  const y = Math.max(0, Math.min(1, originY + crop.y * scale));
  const w = Math.max(0.01, Math.min(1 - x, crop.w * scale));
  const h = Math.max(0.01, Math.min(1 - y, crop.h * scale));
  return { ...crop, x, y, w, h };
}

/**
 * 잘못 잘린 영역을 다시 읽을 때 쓰는 확장 상자.
 * 영역 크기 비율만큼 사방으로 넓히고 화면 밖으로는 나가지 않는다.
 */
export function expandCropBox(
  box: Pick<OcrCrop, 'x' | 'y' | 'w' | 'h'>,
  marginX = 0.35,
  marginY = 0.3,
): { x: number; y: number; w: number; h: number } {
  const dx = Math.max(0, box.w) * Math.max(0, marginX);
  const dy = Math.max(0, box.h) * Math.max(0, marginY);
  const x = Math.max(0, box.x - dx);
  const y = Math.max(0, box.y - dy);
  const right = Math.min(1, box.x + box.w + dx);
  const bottom = Math.min(1, box.y + box.h + dy);
  return {
    x,
    y,
    w: Math.max(0.001, right - x),
    h: Math.max(0.001, bottom - y),
  };
}

export function cropPixels(
  width: number,
  height: number,
  crop: Pick<OcrCrop, 'x' | 'y' | 'w' | 'h'>,
): { sx: number; sy: number; sw: number; sh: number } {
  const sx = Math.max(0, Math.min(width - 1, Math.round(width * crop.x)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(height * crop.y)));
  const sw = Math.max(1, Math.min(width - sx, Math.round(width * crop.w)));
  const sh = Math.max(1, Math.min(height - sy, Math.round(height * crop.h)));
  return { sx, sy, sw, sh };
}
