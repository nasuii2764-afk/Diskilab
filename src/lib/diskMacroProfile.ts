/**
 * ZZZ-Scanner.Next의 검증된 화면 좌표·딜레이를 그대로 가져온 값.
 * 기준 화면은 1920×1080이며, 실제 게임 클라이언트 크기에 비례해 늘리거나 줄인다.
 *
 * 원본: ZZZ-Scanner.Next/Data/scan_profiles.json
 * 프로필: ZZZ가방 드라이브 디스크-16대9
 */
export const SCAN_PROFILE = {
  name: 'ZZZ가방 드라이브 디스크-16대9',
  processName: 'ZenlessZoneZero',
  standardScreen: [1920, 1080] as const,
  visibleRows: 4,
  visibleColumns: 9,
  clickDelayMs: 60,
  scrollWheelDelta: -120,
  scrollTickDelayMs: 60,
  resetToTopWheelTicks: 120,
  resetToTopWheelDelayMs: 50,
  /** 스캐너 앱 fast 프로필 기준. 상세 패널 클릭 뒤 변화 확인 제한. */
  loadTimeoutMs: 1200,
  panelSettleDelayMs: 30,
  panelChangedMinimumAcceptMs: 60,
  panelUnchangedFallbackMs: 110,
  minPanelUnchangedFallbackMs: 80,
  waitForBackpackSeconds: 10,
  colorTolerance: 26,
  /** ZZZ-Scanner.Next의 WarehousePreflightPolicy 기본값. */
  preflight: {
    requiredStableFrames: 2,
    pollMs: 250,
    exactTitleMinimumConfidence: 0.55,
    fuzzyTitleMinimumConfidence: 0.75,
    maximumTitleEditDistance: 1,
    gridMinimumScore: 70,
    layoutMinimumScore: 70,
    countConsensusFrames: 2,
    countMaximumAttempts: 5,
    minimumInventoryCapacity: 100,
    maximumInventoryCapacity: 9999,
    maximumInventoryOverflow: 500,
    /** 목록이 바뀌었는지 감시하는 빠른 점검. */
    monitorPollMs: 150,
    monitorFailureFrames: 2,
    monitorMaximumAgeMs: 300,
    monitorMinimumScore: 70,
  },
  /** 스크롤 막대 맨 위 픽셀 확인에 쓰는 검증된 색. */
  colors: {
    scrollBar: [128, 128, 128] as const,
  },
  points: {
    driveDiscTab: [1530, 170] as const,
    listWheelArea: [690, 520] as const,
    scrollBarTop: [1366, 242] as const,
    scrollBarBottom: [1366, 862] as const,
    driveDiscOffset: [80, 145] as const,
    selectionTileCenterOffset: [-49, -53] as const,
    driveDiscStep: [135, 175] as const,
  },
  /** [left, top, right, bottom] (1920×1080 기준) */
  rectangles: {
    inventoryCount: [70, 120, 380, 160] as const,
    listGridRect: [96, 208, 1312, 892] as const,
    rowAlignProbeRect: [100, 300, 1298, 860] as const,
    detailPanel: [1400, 258, 1850, 775] as const,
    panelChangeProbeRect: [1410, 270, 1830, 760] as const,
    name: [1410, 270, 1635, 310] as const,
    level: [1465, 405, 1600, 435] as const,
    mainStat: [1418, 489, 1720, 530] as const,
    mainStatValue: [1730, 489, 1830, 530] as const,
    subStat1: [1418, 567, 1720, 608] as const,
    subStatValue1: [1730, 567, 1830, 608] as const,
    subStat2: [1418, 618, 1720, 659] as const,
    subStatValue2: [1730, 618, 1830, 659] as const,
    subStat3: [1418, 670, 1720, 711] as const,
    subStatValue3: [1730, 670, 1830, 711] as const,
    subStat4: [1418, 722, 1720, 763] as const,
    subStatValue4: [1730, 722, 1830, 763] as const,
  },
} as const;

export type ScanRect = readonly [number, number, number, number];

/** Scanner의 OrderedRoiKeys와 같은 순서. */
export const SCAN_ROI_KEYS = [
  'name',
  'level',
  'mainStat',
  'mainStatValue',
  'subStat1',
  'subStatValue1',
  'subStat2',
  'subStatValue2',
  'subStat3',
  'subStatValue3',
  'subStat4',
  'subStatValue4',
] as const;

export interface ClientRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ClientPoint {
  x: number;
  y: number;
}

/** 기준 좌표의 점을 실제 게임 클라이언트 좌표로 바꾼다. */
export function scalePoint(point: readonly [number, number], clientWidth: number, clientHeight: number): ClientPoint {
  return {
    x: Math.round((point[0] * clientWidth) / SCAN_PROFILE.standardScreen[0]),
    y: Math.round((point[1] * clientHeight) / SCAN_PROFILE.standardScreen[1]),
  };
}

/** 기준 좌표의 [left, top, right, bottom] 사각형을 실제 클라이언트 사각형으로 바꾼다. */
export function scaleRect(rect: ScanRect, clientWidth: number, clientHeight: number): ClientRect {
  const x0 = Math.round((rect[0] * clientWidth) / SCAN_PROFILE.standardScreen[0]);
  const y0 = Math.round((rect[1] * clientHeight) / SCAN_PROFILE.standardScreen[1]);
  const x1 = Math.round((rect[2] * clientWidth) / SCAN_PROFILE.standardScreen[0]);
  const y1 = Math.round((rect[3] * clientHeight) / SCAN_PROFILE.standardScreen[1]);
  return { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) };
}

/**
 * 상세 패널 캡처 이미지 안에서 각 OCR 영역의 위치(px)를 계산한다.
 * Scanner의 BuildRois와 같이 패널 사각형 기준 상대 좌표를 쓴다.
 */
export function panelRoiBoxes(clientWidth: number, clientHeight: number) {
  const panel = scaleRect(SCAN_PROFILE.rectangles.detailPanel, clientWidth, clientHeight);
  return SCAN_ROI_KEYS.map((key) => {
    const rect = scaleRect(SCAN_PROFILE.rectangles[key], clientWidth, clientHeight);
    return {
      key,
      box: {
        x: rect.x - panel.x,
        y: rect.y - panel.y,
        width: rect.width,
        height: rect.height,
      },
    };
  });
}
