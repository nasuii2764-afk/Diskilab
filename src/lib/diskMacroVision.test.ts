import { describe, expect, it } from 'vitest';
import {
  arePanelProbesStable,
  averageLumaDistance,
  buildVisualRowSignatureRects,
  createGridLumaSignature,
  createPanelProbeSignatures,
  createRowSignatures,
  createSelectionSamples,
  evaluateRowAdvance,
  hasCardFeatures,
  hasPanelSignal,
  panelProbeChangeDistance,
  readScrollbarThumb,
  relativePanelProbeRect,
  scrollbarAtTop,
  scrollbarTopCenterY,
  selectionLocalizedMovement,
  selectionProbeRect,
  verifyOneRowDown,
  type VisionPixels,
} from './diskMacroVision';

const ROW_HEIGHT = 100;
const GRID_WIDTH = 240;
const GRID_HEIGHT = 400;

/** 5줄 이상의 서로 다른 무늬를 가진 합성 목록 화면. */
function gridSource(shiftRows: number): VisionPixels {
  return {
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
    pixel(x, y) {
      const globalRow = Math.floor((y + shiftRows * ROW_HEIGHT) / ROW_HEIGHT);
      const value = Math.round(
        128 +
          100 * Math.sin((x / GRID_WIDTH) * Math.PI * 2 * (globalRow + 1) + (globalRow + 1) * 0.9),
      );
      const clamped = Math.max(0, Math.min(255, value));
      return [clamped, clamped, clamped] as const;
    },
  };
}

const rowRects = buildVisualRowSignatureRects(
  { x: 0, y: 0, width: GRID_WIDTH, height: GRID_HEIGHT },
  4,
);
const gridLocal = { x: 0, y: 0, width: GRID_WIDTH, height: GRID_HEIGHT };

function rowEvidence(shiftRows: number) {
  const before = createRowSignatures(gridSource(0), rowRects);
  const afterSource = gridSource(shiftRows);
  const after = createRowSignatures(afterSource, rowRects);
  const verification = verifyOneRowDown(before, after);
  const movedDistance = averageLumaDistance(
    createGridLumaSignature(gridSource(0), gridLocal),
    createGridLumaSignature(afterSource, gridLocal),
  );
  return evaluateRowAdvance(
    verification.noMove,
    verification.oneRow,
    verification.twoRows,
    movedDistance,
  );
}

describe('행 서명 스크롤 검증', () => {
  it('4줄 서명 영역은 격자 안에 들어온다', () => {
    expect(rowRects).toHaveLength(4);
    expect(rowRects[0]).toEqual({ x: 8, y: 6, width: GRID_WIDTH - 16, height: 88 });
    expect(rowRects[3].y + rowRects[3].height).toBeLessThanOrEqual(GRID_HEIGHT);
  });

  it('정확히 한 줄 내려가면 one으로 판정한다', () => {
    const evidence = rowEvidence(1);
    expect(evidence.decision).toBe('one');
    expect(evidence.reason).toBe('one_row_structurally_confirmed');
    expect(evidence.movedDistance).toBeGreaterThan(6);
  });

  it('두 줄 내려가면 two로 판정한다', () => {
    const evidence = rowEvidence(2);
    expect(evidence.decision).toBe('two');
    expect(evidence.reason).toBe('two_rows_structurally_confirmed');
  });

  it('움직이지 않으면 none으로 판정한다', () => {
    const evidence = rowEvidence(0);
    expect(evidence.decision).toBe('none');
    expect(evidence.reason).toBe('no_move_structurally_confirmed');
    expect(evidence.movedDistance).toBe(0);
  });

  it('근거가 약하거나 구조 점수가 나쁘면 ambiguous로 멈춘다', () => {
    expect(evaluateRowAdvance(60, 50, 1000, 30).decision).toBe('ambiguous');
    expect(evaluateRowAdvance(20, 22, 1000, 20).reason).toBe('insufficient_margin');
    expect(evaluateRowAdvance(100, 0, 100, 2).reason).toBe('positive_shift_without_grid_movement');
    expect(evaluateRowAdvance(1000, 1000, 1000, 100).reason).toBe('no_structural_match');
  });

  it('격자 표본이 같으면 이동 거리는 0이고 다르면 커진다', () => {
    const a = createGridLumaSignature(gridSource(0), gridLocal);
    const b = createGridLumaSignature(gridSource(1), gridLocal);
    expect(a).toHaveLength(32);
    expect(averageLumaDistance(a, a)).toBe(0);
    expect(averageLumaDistance(a, b)).toBeGreaterThan(6);
    expect(averageLumaDistance(a, [])).toBeGreaterThan(6);
  });
});

describe('패널 ROI 서명', () => {
  const panel = (brightFirstRoi: boolean, background = 20): VisionPixels => ({
    width: 450,
    height: 517,
    pixel(x, y) {
      if (brightFirstRoi && x >= 20 && x < 120 && y >= 20 && y < 60) return [220, 220, 220] as const;
      return [background, background, background] as const;
    },
  });
  const roiBoxes = [
    { x: 20, y: 20, width: 100, height: 40 },
    { x: 20, y: 100, width: 100, height: 40 },
  ];
  const probeLocal = { x: 0, y: 0, width: 200, height: 200 };

  it('변화 감시 영역을 패널 좌표로 바꾼다', () => {
    expect(
      relativePanelProbeRect(
        { x: 100, y: 200, width: 450, height: 517 },
        { x: 150, y: 250, width: 150, height: 100 },
      ),
    ).toEqual({ x: 50, y: 50, width: 150, height: 100 });
    expect(
      relativePanelProbeRect(
        { x: 100, y: 200, width: 450, height: 517 },
        { x: 50, y: 150, width: 600, height: 700 },
      ),
    ).toEqual({ x: 0, y: 0, width: 450, height: 517 });
  });

  it('ROI가 강하게 바뀌면 큰 거리, 같으면 0이고 안정 판정이 갈린다', () => {
    const before = createPanelProbeSignatures(panel(false), 450, 517, roiBoxes, probeLocal);
    const same = createPanelProbeSignatures(panel(false), 450, 517, roiBoxes, probeLocal);
    const changed = createPanelProbeSignatures(panel(true), 450, 517, roiBoxes, probeLocal);
    expect(before).toHaveLength(2);
    expect(panelProbeChangeDistance(before, same)).toBe(0);
    expect(panelProbeChangeDistance(before, changed)).toBeGreaterThan(16);
    expect(arePanelProbesStable(before, same)).toBe(true);
    expect(arePanelProbesStable(before, changed)).toBe(false);
  });

  it('검은 캡처 화면은 패널 신호 없음으로 거른다', () => {
    const black: VisionPixels = { width: 100, height: 100, pixel: () => [0, 0, 0] as const };
    const visible: VisionPixels = { width: 100, height: 100, pixel: () => [40, 25, 25] as const };
    expect(hasPanelSignal(black)).toBe(false);
    expect(hasPanelSignal(visible)).toBe(true);
  });
});

describe('선택 테두리 표본', () => {
  const selection = (border: boolean, interiorOnly = false): VisionPixels => {
    const width = 144;
    const height = 168;
    return {
      width,
      height,
      pixel(x, y) {
        if (interiorOnly) {
          if (x >= 24 && x < width - 24 && y >= 24 && y < height - 24) return [230, 230, 230] as const;
          return [20, 20, 20] as const;
        }
        if (border && y < 24) return [200, 180, 40] as const;
        return [20, 20, 20] as const;
      },
    };
  };

  it('클릭 지점 주변을 16:9 비율로 잡는다', () => {
    const rect = selectionProbeRect({ x: 960, y: 540 }, 1920, 1080);
    expect(rect).toEqual({ x: 888, y: 456, width: 144, height: 168 });
    expect(selectionProbeRect({ x: 5, y: 5 }, 1920, 1080).x).toBe(0);
  });

  it('테두리 변화는 감지하고 내부 변화와 같은 화면은 무시한다', () => {
    const base = createSelectionSamples(selection(false));
    const border = createSelectionSamples(selection(true));
    const interior = createSelectionSamples(selection(false, true));
    expect(selectionLocalizedMovement(base, base)).toBe(0);
    expect(selectionLocalizedMovement(base, interior)).toBe(0);
    expect(selectionLocalizedMovement(base, border)).toBeGreaterThan(8);
  });
});

describe('스크롤바 손잡이 탐지', () => {
  it('가장 긴 회색 구간을 손잡이로 찾고 맨 위 여부를 판정한다', () => {
    const width = 5;
    const height = 200;
    const source: VisionPixels = {
      width,
      height,
      pixel(x, y) {
        if (x === 2 && ((y >= 20 && y <= 30) || (y >= 60 && y <= 110))) return [128, 128, 128] as const;
        return [20, 20, 20] as const;
      },
    };
    const bounds = { x: 10, y: 0, width, height };
    const thumb = readScrollbarThumb(source, bounds, [128, 128, 128], 26);
    expect(thumb.found).toBe(true);
    expect(thumb.startY).toBe(60);
    expect(thumb.endY).toBe(110);
    expect(thumb.centerX).toBe(12);
    expect(thumb.centerY).toBe(85);
    expect(scrollbarAtTop(thumb, 60)).toBe(true);
    expect(scrollbarAtTop(thumb, 58)).toBe(true);
    expect(scrollbarAtTop(thumb, 57)).toBe(false);
    expect(scrollbarAtTop({ ...thumb, found: false }, 60)).toBe(false);
    expect(scrollbarTopCenterY(0, 199, thumb)).toBe(25);
    expect(scrollbarTopCenterY(0, 199, { found: true, startY: 150, endY: 170, centerX: 2, centerY: 160 })).toBe(10);
  });

  it('손잡이가 없으면 found가 false다', () => {
    const source: VisionPixels = { width: 5, height: 200, pixel: () => [15, 15, 15] as const };
    const thumb = readScrollbarThumb(source, { x: 0, y: 0, width: 5, height: 200 }, [128, 128, 128], 26);
    expect(thumb.found).toBe(false);
    expect(scrollbarAtTop(thumb, 0)).toBe(false);
  });
});

describe('카드 무늬 판정', () => {
  it('대비가 있는 카드는 카드 특징이 있고 단색은 없다', () => {
    const card: VisionPixels = {
      width: 50,
      height: 50,
      pixel(x, y) {
        const value = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 220 : 40;
        return [value, value, value] as const;
      },
    };
    const flat: VisionPixels = { width: 50, height: 50, pixel: () => [70, 70, 70] as const };
    expect(hasCardFeatures(card, { x: 25, y: 25 }, 20)).toBe(true);
    expect(hasCardFeatures(flat, { x: 25, y: 25 }, 20)).toBe(false);
  });
});
