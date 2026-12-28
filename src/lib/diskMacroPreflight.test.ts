import { describe, expect, it } from 'vitest';
import {
  InventoryVotes,
  buildPreflightLayout,
  buildViewportCandidates,
  compareMonitorSignatures,
  createMonitorSignature,
  evaluateCaptureHealthPixels,
  evaluateHeaderText,
  evaluateStructurePixels,
  inferSlotFromNeighbors,
  isColorClose,
  narrowPendingSlotCandidates,
  slotCandidatesFromNeighbors,
  isSafeBandClick,
  matchesDetailDisc,
  mergeHeaderReadings,
  normalizeHeaderText,
  runTopResetCoordinator,
  WarehouseSession,
  type PixelSource,
  type TopResetDeps,
} from './diskMacroPreflight';
import type { MacroDesktop, MacroGeometryResult } from './diskMacroRunner';

const flat = (width: number, height: number, rgb: readonly [number, number, number]): PixelSource => ({
  width,
  height,
  pixel: () => rgb,
});

describe('디스크 번호 이웃 추론', () => {
  it('앞이 딱따구리 6, 뒤가 나뭇가지 1이면 가운데 딱따구리 칸은 6, 나뭇가지 칸은 1이다', () => {
    expect(
      inferSlotFromNeighbors('woodpecker', { setId: 'woodpecker', slot: 6 }, { setId: 'branch', slot: 1 }),
    ).toBe(6);
    expect(
      inferSlotFromNeighbors('branch', { setId: 'woodpecker', slot: 6 }, { setId: 'branch', slot: 1 }),
    ).toBe(1);
  });

  it('같은 세트 앞뒤 번호가 같으면 그 번호다', () => {
    expect(inferSlotFromNeighbors('setA', { setId: 'setA', slot: 3 }, { setId: 'setA', slot: 3 })).toBe(3);
    // 3번에 공격력% 주옵션은 올 수 없다 → 앞뒤 순서와 주옵션이 서로 맞지 않는다.
    expect(
      slotCandidatesFromNeighbors('setA', { setId: 'setA', slot: 3 }, { setId: 'setA', slot: 3 }, 'atkPct'),
    ).toEqual([]);
  });

  it('앞뒤 번호 사이에서 주옵션으로 후보를 줄이고 하나면 그 번호로 정한다', () => {
    // 앞 나뭇가지 3, 뒤 나뭇가지 4: 번호는 3 또는 4. 공격력%는 4번에만, 방어력(고정)은 3번에만 온다.
    expect(
      slotCandidatesFromNeighbors('branch', { setId: 'branch', slot: 3 }, { setId: 'branch', slot: 4 }, 'atkPct'),
    ).toEqual([4]);
    expect(inferSlotFromNeighbors('branch', { setId: 'branch', slot: 3 }, { setId: 'branch', slot: 4 }, 'atkPct')).toBe(4);
    expect(inferSlotFromNeighbors('branch', { setId: 'branch', slot: 3 }, { setId: 'branch', slot: 4 }, 'defFlat')).toBe(3);
    // 앞뒤가 4~5이고 주옵션이 공격력%면 4번도 5번도 될 수 있다 → 정하지 않는다.
    expect(
      slotCandidatesFromNeighbors('branch', { setId: 'branch', slot: 4 }, { setId: 'branch', slot: 5 }, 'atkPct'),
    ).toEqual([4, 5]);
    expect(inferSlotFromNeighbors('branch', { setId: 'branch', slot: 4 }, { setId: 'branch', slot: 5 }, 'atkPct')).toBeNull();
    // 치명타 확률은 4번뿐이라 4~5 범위에서도 4번이다.
    expect(inferSlotFromNeighbors('branch', { setId: 'branch', slot: 4 }, { setId: 'branch', slot: 5 }, 'critRate')).toBe(4);
  });

  it('한쪽 경계만 있을 때는 그 번호가 끝일 때만 정한다', () => {
    expect(inferSlotFromNeighbors('setA', { setId: 'setA', slot: 6 }, null)).toBe(6);
    expect(inferSlotFromNeighbors('setA', { setId: 'setA', slot: 5 }, null)).toBeNull();
    expect(inferSlotFromNeighbors('setB', null, { setId: 'setB', slot: 1 })).toBe(1);
    expect(inferSlotFromNeighbors('setB', null, { setId: 'setB', slot: 2 })).toBeNull();
    expect(slotCandidatesFromNeighbors('setA', { setId: 'setA', slot: 5 }, null, 'atkPct')).toEqual([5, 6]);
  });

  it('앞뒤가 모두 다른 세트이거나 순서가 맞지 않으면 정하지 않는다', () => {
    expect(inferSlotFromNeighbors('setB', { setId: 'setA', slot: 6 }, { setId: 'setC', slot: 1 })).toBeNull();
    expect(
      slotCandidatesFromNeighbors('setB', { setId: 'setA', slot: 6 }, { setId: 'setC', slot: 1 }, 'atkPct'),
    ).toEqual([4, 5, 6]);
    expect(slotCandidatesFromNeighbors('setA', { setId: 'setA', slot: 6 }, { setId: 'setA', slot: 1 })).toEqual([]);
    expect(inferSlotFromNeighbors('setA', { setId: 'setA', slot: 6 }, { setId: 'setA', slot: 1 })).toBeNull();
  });

  it('이어진 대기 칸들은 같은 세트 안 순서(내림차순 불가)로 서로의 후보를 좁힌다', () => {
    // 앞 기준 4번, [주옵션 미확인, 치명타 확률], 뒤 기준 6번 → 뒤 칸은 4번뿐 → 앞 칸도 4번 이하 → 4번
    const narrowed = narrowPendingSlotCandidates(
      [
        { setId: 'setA', mainStatId: null },
        { setId: 'setA', mainStatId: 'critRate' },
      ],
      { setId: 'setA', slot: 4 },
      { setId: 'setA', slot: 6 },
    );
    expect(narrowed).toEqual([[4], [4]]);
    // 공격력% 두 칸이 3~5 사이면 4·5가 남아 둘 다 정하지 못한다.
    const ambiguous = narrowPendingSlotCandidates(
      [
        { setId: 'setA', mainStatId: 'atkPct' },
        { setId: 'setA', mainStatId: 'atkPct' },
      ],
      { setId: 'setA', slot: 3 },
      { setId: 'setA', slot: 5 },
    );
    expect(ambiguous).toEqual([[4, 5], [4, 5]]);
  });

  it('뒤 칸의 번호도 안 읽혔을 때: 대기 칸을 이어서 계산하고 번호가 확인되는 첫 칸을 뒤 기준으로 쓴다', () => {
    // 앞 기준 5, 번호 미확인 두 칸, 뒤 기준 5 → 두 칸 모두 5번(같은 번호 여러 장 허용).
    expect(
      narrowPendingSlotCandidates(
        [
          { setId: 'setA', mainStatId: null },
          { setId: 'setA', mainStatId: null },
        ],
        { setId: 'setA', slot: 5 },
        { setId: 'setA', slot: 5 },
      ),
    ).toEqual([[5], [5]]);
    // 뒤 기준이 없으면(스캔 끝) 앞 기준만 쓴다: 앞 6 → 두 칸 모두 6, 앞 5 → 5·6이 남아 정하지 못한다.
    expect(
      narrowPendingSlotCandidates(
        [
          { setId: 'setA', mainStatId: null },
          { setId: 'setA', mainStatId: null },
        ],
        { setId: 'setA', slot: 6 },
        null,
      ),
    ).toEqual([[6], [6]]);
    expect(
      narrowPendingSlotCandidates(
        [
          { setId: 'setA', mainStatId: null },
          { setId: 'setA', mainStatId: null },
        ],
        { setId: 'setA', slot: 5 },
        null,
      ),
    ).toEqual([[5, 6], [5, 6]]);
  });

  it('뒤 칸도 안 읽혔지만 주옵션으로 좁혀지는 칸은 정하고, 못 정하는 칸은 남긴다', () => {
    // 앞 기준 없음, [주옵션 미확인, 치명타 확률], 뒤 기준 없음 → 치명타 확률(4번) 앞의 미확인 칸은 1~4만 가능 → 못 정함
    expect(
      narrowPendingSlotCandidates(
        [
          { setId: 'setA', mainStatId: null },
          { setId: 'setA', mainStatId: 'critRate' },
        ],
        null,
        null,
      ),
    ).toEqual([[1, 2, 3, 4], [4]]);
  });

  it('세트가 바뀌는 칸 사이에는 앞뒤 번호 제약을 걸지 않는다', () => {
    // 앞 기준 setA 5, setA 칸, setB 칸, 뒤 기준 setB 5 → setA 칸은 5·6, setB 칸은 4·5가 남는다.
    expect(
      narrowPendingSlotCandidates(
        [
          { setId: 'setA', mainStatId: 'atkPct' },
          { setId: 'setB', mainStatId: 'atkPct' },
        ],
        { setId: 'setA', slot: 5 },
        { setId: 'setB', slot: 5 },
      ),
    ).toEqual([[5, 6], [4, 5]]);
    // 앞 기준 setA 6 다음의 setA 칸은 6으로 정해지고, 뒤에 이어진 setB 칸은 4·5가 남는다.
    expect(
      narrowPendingSlotCandidates(
        [
          { setId: 'setA', mainStatId: null },
          { setId: 'setB', mainStatId: 'atkPct' },
        ],
        { setId: 'setA', slot: 6 },
        { setId: 'setB', slot: 5 },
      ),
    ).toEqual([[6], [4, 5]]);
  });
});

describe('창고 제목 OCR 판정', () => {
  it('공백과 괄호·슬래시를 정규화한다', () => {
    expect(normalizeHeaderText('디스크 창고 【2875 ／ 3000】')).toBe('디스크창고[2875/3000]');
    expect(normalizeHeaderText('디스크창고[537|3000]')).toBe('디스크창고[537/3000]');
  });

  it('제목과 개수를 함께 읽으면 통과한다', () => {
    const result = evaluateHeaderText('디스크 창고 [2875 / 3000]', 0.91);
    expect(result.headerDetected).toBe(true);
    expect(result.exactTitle).toBe(true);
    expect(result.inventoryCountDetected).toBe(true);
    expect(result.inventoryCount).toBe(2875);
    expect(result.inventoryCapacity).toBe(3000);
    expect(result.wrongCategory).toBe(false);
  });

  it('한 글자 틀린 제목은 높은 신뢰도에서만 통과한다', () => {
    const fuzzy = evaluateHeaderText('디스크창꼬 [614/3000]', 0.8);
    expect(fuzzy.titleEditDistance).toBe(1);
    expect(fuzzy.headerDetected).toBe(true);
    const low = evaluateHeaderText('디스크창꼬 [614/3000]', 0.6);
    expect(low.headerDetected).toBe(false);
  });

  it('개수만 맞아도 창고 제목으로 인정하지 않는다', () => {
    const result = evaluateHeaderText('[3000/3000]', 0.99);
    expect(result.headerDetected).toBe(false);
    expect(result.inventoryCountDetected).toBe(true);
    expect(result.inventoryCount).toBe(3000);
  });

  it('잘린 용량·과도한 초과·여러 개수는 거절한다', () => {
    expect(evaluateHeaderText('디스크창고[537/300]', 0.95).inventoryCountDetected).toBe(false);
    expect(evaluateHeaderText('디스크창고[537/30]', 0.95).inventoryCountDetected).toBe(false);
    expect(evaluateHeaderText('디스크창고[3501/3000]', 0.95).inventoryCountDetected).toBe(false);
    expect(evaluateHeaderText('디스크창고[3001/3000]', 0.95).inventoryCountDetected).toBe(true);
    expect(evaluateHeaderText('디스크창고[3500/3000]', 0.95).inventoryCountDetected).toBe(true);
    expect(evaluateHeaderText('디스크창고[537/3000][538/3000]', 0.95).inventoryCountDetected).toBe(false);
    expect(evaluateHeaderText('디스크창고[537/30000]', 0.95).inventoryCountDetected).toBe(false);
  });

  it('구분 기호 | 와 OCR 숫자 0/1 오인식을 보정한다', () => {
    expect(evaluateHeaderText('디스크창고[537|3000]', 0.95).inventoryCount).toBe(537);
    expect(evaluateHeaderText('디스크창고[3O00/3OOO]', 0.95).inventoryCount).toBe(3000);
  });

  it('다른 종류의 창고는 거절한다', () => {
    const wrong = evaluateHeaderText('재료창고[300/3000]', 0.99);
    expect(wrong.wrongCategory).toBe(true);
    expect(wrong.headerDetected).toBe(false);
    expect(evaluateHeaderText('W-엔진 창고 [300/3000]', 0.99).wrongCategory).toBe(true);
  });

  it('제목 읽기와 숫자 읽기를 합친다', () => {
    const title = evaluateHeaderText('드라이브 디스크 창고', 0.9);
    const number = evaluateHeaderText('[872/3000]', 0.95);
    const combined = mergeHeaderReadings(title, number);
    expect(combined.headerDetected).toBe(true);
    expect(combined.inventoryCount).toBe(872);
    expect(combined.separateCount).toBe(true);
    const wrong = evaluateHeaderText('재료창고[872/3000]', 0.95);
    expect(mergeHeaderReadings(combined, wrong).wrongCategory).toBe(true);
    expect(mergeHeaderReadings(title, { ...number, confidence: 0.6 }).inventoryCountDetected).toBe(false);
  });
});

describe('개수 합의 투표', () => {
  it('같은 개수가 두 번 나오면 통과한다', () => {
    const votes = new InventoryVotes(2);
    expect(votes.add(537, 3000, false)).toBe(false);
    expect(votes.add(537, 3000, false)).toBe(true);
  });

  it('값이 엇갈리면 세 번 같은 값이 필요하다', () => {
    const votes = new InventoryVotes(2);
    expect(votes.add(537, 3000, false)).toBe(false);
    expect(votes.add(587, 3000, false)).toBe(false);
    expect(votes.add(537, 3000, false)).toBe(false);
    expect(votes.add(537, 3000, false)).toBe(true);
  });

  it('용량 초과·별도 숫자 읽기는 세 표가 필요하다', () => {
    const overflow = new InventoryVotes(2);
    expect(overflow.add(3500, 3000, false)).toBe(false);
    expect(overflow.add(3500, 3000, false)).toBe(false);
    expect(overflow.add(3500, 3000, false)).toBe(true);
    const separate = new InventoryVotes(2);
    expect(separate.add(872, 3000, true)).toBe(false);
    expect(separate.add(872, 3000, false)).toBe(false);
    expect(separate.add(872, 3000, false)).toBe(true);
  });
});

describe('화면 상태·구조 판정', () => {
  it('단색 검은 화면과 흰 화면은 실패한다', () => {
    expect(evaluateCaptureHealthPixels(flat(192, 108, [0, 0, 0])).passed).toBe(false);
    expect(evaluateCaptureHealthPixels(flat(192, 108, [255, 255, 255])).passed).toBe(false);
  });

  it('대비와 경계가 있는 화면은 통과한다', () => {
    const pattern: PixelSource = {
      width: 400,
      height: 300,
      pixel(x, y) {
        const value = (Math.floor(x / 5) + Math.floor(y / 5)) % 2 === 0 ? 210 : 40;
        return [value, value, value];
      },
    };
    const health = evaluateCaptureHealthPixels(pattern);
    expect(health.passed).toBe(true);
    expect(health.score).toBeGreaterThan(0);
  });

  it('격자 칸과 상세 패널이 보이면 구조 점수가 높다', () => {
    const offset = { x: 80, y: 145 };
    const step = { width: 135, height: 175 };
    const halfWidth = Math.round(step.width * 0.4);
    const halfHeight = Math.round(step.height * 0.4);
    const gridRect = { x: 96, y: 208, width: 1216, height: 684 };
    const panelRect = { x: 1400, y: 258, width: 450, height: 517 };
    const source: PixelSource = {
      width: 1920,
      height: 1080,
      pixel(x, y) {
        if (x >= panelRect.x && x < panelRect.x + panelRect.width && y >= panelRect.y && y < panelRect.y + panelRect.height) {
          if (x === 1520 || x === 1700 || y === 420 || y === 600) return [230, 230, 230];
          return [35, 35, 35];
        }
        for (let column = 0; column < 6; column += 1) {
          const centerX = offset.x + step.width * (column + 1);
          const centerY = offset.y + step.height;
          if (x >= centerX - halfWidth && x < centerX + halfWidth && y >= centerY - halfHeight && y < centerY + halfHeight) {
            return (Math.floor((x - (centerX - halfWidth)) / 6) + Math.floor((y - (centerY - halfHeight)) / 6)) % 2 === 0
              ? [225, 225, 225]
              : [30, 30, 30];
          }
        }
        return [18, 24, 32];
      },
    };
    const structure = evaluateStructurePixels(source, gridRect, panelRect, offset, step);
    expect(structure.gridStructureScore).toBeGreaterThanOrEqual(70);
    expect(structure.layoutScore).toBeGreaterThanOrEqual(70);
    expect(structure.recognizedGridCells).toBeGreaterThanOrEqual(2);

    const blank = evaluateStructurePixels(flat(1920, 1080, [20, 20, 20]), gridRect, panelRect, offset, step);
    expect(blank.gridStructureScore).toBe(0);
    expect(blank.layoutScore).toBe(0);
  });

  it('창고 감시 표본은 같은 화면이면 100, 바뀌면 낮아진다', () => {
    const a: PixelSource = {
      width: 400,
      height: 100,
      pixel(x) {
        const value = Math.floor(x / 10) % 2 === 0 ? 230 : 25;
        return [value, value, value];
      },
    };
    const b: PixelSource = {
      width: 400,
      height: 100,
      pixel(x) {
        const value = Math.floor(x / 10) % 2 === 0 ? 25 : 230;
        return [value, value, value];
      },
    };
    const rect = { x: 70, y: 20, width: 310, height: 40 };
    const baseline = createMonitorSignature(a, rect);
    expect(baseline).toHaveLength(48);
    expect(compareMonitorSignatures(baseline, createMonitorSignature(a, rect))).toBe(100);
    expect(compareMonitorSignatures(baseline, createMonitorSignature(b, rect))).toBeLessThan(70);
    expect(compareMonitorSignatures(baseline, [])).toBe(0);
  });

  it('16:9 기준 좌표를 클라이언트 크기에 맞춰 배치한다', () => {
    const layout = buildPreflightLayout(1920, 1080);
    expect(layout.headerRect).toEqual({ x: 70, y: 120, width: 310, height: 40 });
    expect(layout.gridRect).toEqual({ x: 96, y: 208, width: 1216, height: 684 });
    expect(layout.panelRect).toEqual({ x: 1400, y: 258, width: 450, height: 517 });
    expect(layout.localHeader.x).toBe(layout.headerRect.x - layout.probeRect.x);
    expect(layout.localPanel.width).toBe(450);
    expect(layout.step).toEqual({ width: 135, height: 175 });
    expect(layout.roiBoxes).toHaveLength(12);
  });
});

describe('안전 행 순회', () => {
  it('처음에는 1~3행만, 끝에서는 4행까지 누른다', () => {
    expect(isSafeBandClick(4, 1, 9, 4)).toBe(false);
    expect(isSafeBandClick(4, 9, 9, 12)).toBe(true);
    expect(isSafeBandClick(2, 1, 9, 2)).toBe(true);
    expect(isSafeBandClick(2, 2, 9, 3)).toBe(false);
    expect(isSafeBandClick(3, 5, 9, 7)).toBe(true);
  });

  it('한 화면에 다 들어오면 모든 줄을 읽는다', () => {
    const candidates = buildViewportCandidates(1, 1, 2, 4, new Set(), 9, 2);
    expect(candidates).toEqual([
      { logicalRow: 1, visualRow: 1, maxColumns: 9 },
      { logicalRow: 2, visualRow: 2, maxColumns: 2 },
    ]);
  });

  it('스크롤할 때마다 새 줄 하나를 가운데 행에서 읽는다', () => {
    const top = buildViewportCandidates(1, 9, 12, 4, new Set(), 9, 1);
    expect(top.map((c) => [c.logicalRow, c.visualRow])).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
    ]);
    const second = buildViewportCandidates(2, 9, 12, 4, new Set([1, 2, 3]), 9, 1);
    expect(second).toEqual([{ logicalRow: 4, visualRow: 3, maxColumns: 9 }]);
    const bottom = buildViewportCandidates(9, 9, 12, 4, new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), 9, 1);
    expect(bottom).toEqual([{ logicalRow: 12, visualRow: 4, maxColumns: 1 }]);
  });

  it('5줄 창고는 두 화면으로 모두 읽는다', () => {
    const first = buildViewportCandidates(1, 2, 5, 4, new Set());
    expect(first.map((c) => c.logicalRow)).toEqual([1, 2, 3]);
    const second = buildViewportCandidates(2, 2, 5, 4, new Set([1, 2, 3]));
    expect(second).toEqual([
      { logicalRow: 4, visualRow: 3, maxColumns: 9 },
      { logicalRow: 5, visualRow: 4, maxColumns: 9 },
    ]);
  });
});

describe('스크롤바 맨 위 확인', () => {
  const baseDeps = (over: Partial<TopResetDeps>): TopResetDeps => ({
    captureTopPixel: async () => [128, 128, 128],
    wheelUp: async () => {},
    clickTop: async () => {},
    delay: async () => {},
    ...over,
  });

  it('색 허용 오차는 각 채널 26이다', () => {
    expect(isColorClose([154, 102, 154], [128, 128, 128], 26)).toBe(true);
    expect(isColorClose([155, 128, 128], [128, 128, 128], 26)).toBe(false);
  });

  it('이미 맨 위면 휠을 보내지 않는다', async () => {
    let wheels = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        wheelUp: async () => {
          wheels += 1;
        },
      }),
    );
    expect(result.confirmed).toBe(true);
    expect(result.phase).toBe('initial');
    expect(result.wheelTicks).toBe(0);
    expect(wheels).toBe(0);
  });

  it('휠 배치를 보낸 뒤 맨 위 색이 맞으면 멈춘다', async () => {
    let top = false;
    let ticks = 0;
    let guards = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        maximumWheelTicks: 12,
        wheelBatchSize: 4,
        beforeInput: async () => {
          guards += 1;
        },
        captureTopPixel: async () => (top ? [140, 120, 130] : [10, 20, 30]),
        wheelUp: async (count) => {
          ticks += count;
          if (ticks >= 8) top = true;
        },
      }),
    );
    expect(result.confirmed).toBe(true);
    expect(result.phase).toBe('wheel');
    expect(result.wheelTicks).toBe(8);
    expect(result.topClicks).toBe(0);
    expect(guards).toBe(2);
  });

  it('휠로 안 되면 스크롤바 맨 위를 한 번 누른다', async () => {
    let top = false;
    let ticks = 0;
    let clicks = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        maximumWheelTicks: 8,
        wheelBatchSize: 4,
        captureTopPixel: async () => (top ? [128, 128, 128] : [10, 20, 30]),
        wheelUp: async (count) => {
          ticks += count;
        },
        clickTop: async () => {
          clicks += 1;
          top = true;
        },
      }),
    );
    expect(result.confirmed).toBe(true);
    expect(result.phase).toBe('fallback');
    expect(result.wheelTicks).toBe(8);
    expect(ticks).toBe(8);
    expect(result.topClicks).toBe(1);
    expect(clicks).toBe(1);
  });

  it('끝까지 확인하지 못하면 실패를 돌려준다', async () => {
    let clicks = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        maximumWheelTicks: 8,
        wheelBatchSize: 4,
        captureTopPixel: async () => [10, 20, 30],
        clickTop: async () => {
          clicks += 1;
        },
      }),
    );
    expect(result.confirmed).toBe(false);
    expect(result.wheelTicks).toBe(8);
    expect(result.topClicks).toBe(1);
    expect(clicks).toBe(1);
  });

  it('맨 위 색이 달라도 손잡이가 맨 위로 두 번 확인되면 맨 위로 인정한다', async () => {
    let wheels = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        captureTopPixel: async () => [10, 20, 30],
        confirmTopPosition: async () => true,
        wheelUp: async () => {
          wheels += 1;
        },
      }),
    );
    expect(result.confirmed).toBe(true);
    expect(result.phase).toBe('initial');
    expect(result.wheelTicks).toBe(0);
    expect(wheels).toBe(0);
  });

  it('맨 위 색이 달라도 손잡이가 맨 위가 아니면 바로 실패한다', async () => {
    let clicks = 0;
    let wheels = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        maximumWheelTicks: 4,
        wheelBatchSize: 4,
        captureTopPixel: async () => [10, 20, 30],
        confirmTopPosition: async () => false,
        wheelUp: async () => {
          wheels += 1;
        },
        clickTop: async () => {
          clicks += 1;
        },
      }),
    );
    expect(result.confirmed).toBe(false);
    expect(result.phase).toBe('fallback');
    expect(result.topClicks).toBe(1);
    expect(clicks).toBe(1);
    expect(wheels).toBe(1);
  });

  it('맨 위 색이 맞아도 스크롤바 손잡이가 맨 위가 아니면 계속 올린다', async () => {
    let top = false;
    let ticks = 0;
    let clicks = 0;
    let confirms = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        maximumWheelTicks: 8,
        wheelBatchSize: 4,
        captureTopPixel: async () => (top ? [128, 128, 128] : [10, 20, 30]),
        confirmTopPosition: async () => {
          confirms += 1;
          return top;
        },
        wheelUp: async (count) => {
          ticks += count;
        },
        clickTop: async () => {
          clicks += 1;
          top = true;
        },
      }),
    );
    expect(result.confirmed).toBe(true);
    expect(result.phase).toBe('fallback');
    expect(result.wheelTicks).toBe(8);
    expect(result.topClicks).toBe(1);
    expect(ticks).toBe(8);
    expect(clicks).toBe(1);
    expect(confirms).toBeGreaterThan(0);
  });

  it('맨 위 색과 손잡이 위치를 끝까지 확인하지 못하면 실패한다', async () => {
    let confirms = 0;
    let wheels = 0;
    let clicks = 0;
    const result = await runTopResetCoordinator(
      baseDeps({
        maximumWheelTicks: 8,
        wheelBatchSize: 4,
        captureTopPixel: async () => [128, 128, 128],
        confirmTopPosition: async () => {
          confirms += 1;
          return false;
        },
        wheelUp: async () => {
          wheels += 1;
        },
        clickTop: async () => {
          clicks += 1;
        },
      }),
    );
    expect(result.confirmed).toBe(false);
    expect(result.phase).toBe('fallback');
    expect(wheels).toBe(2);
    expect(clicks).toBe(1);
    expect(confirms).toBe(4);
  });
});

describe('스캔 중 창 상태 가드', () => {
  const layout = buildPreflightLayout(1920, 1080);
  const makeSession = (
    geometry: MacroGeometryResult,
    onForegroundLost: (error?: string) => never = (error?: string): never => {
      throw new Error(`foreground:${error}`);
    },
  ) =>
    new WarehouseSession({
      desktop: { macroGeometry: async () => geometry } as unknown as MacroDesktop,
      layout,
      log: () => {},
      checkStop: () => {},
      onForegroundLost,
    });
  const runCheck = (session: WarehouseSession) =>
    (session as unknown as { checkGeometry: () => Promise<void> }).checkGeometry();

  it('창 크기가 스캔 중 바뀌면 좌표가 어긋나므로 중지한다', async () => {
    const session = makeSession({ ok: true, clientWidth: 1280, clientHeight: 720, minimized: false, foreground: true });
    await expect(runCheck(session)).rejects.toThrow('게임 창 크기가 스캔 중에 바뀌었습니다');
  });

  it('창이 최소화되거나 포그라운드를 잃으면 중지한다', async () => {
    const lost: string[] = [];
    const session = makeSession(
      { ok: true, clientWidth: 1920, clientHeight: 1080, minimized: false, foreground: false },
      (error?: string): never => {
        lost.push(String(error));
        throw new Error('foreground_lost');
      },
    );
    await expect(runCheck(session)).rejects.toThrow('foreground_lost');
    expect(lost).toEqual(['game_not_foreground']);
  });

  it('같은 크기이고 포그라운드이면 통과한다', async () => {
    const session = makeSession({ ok: true, clientWidth: 1920, clientHeight: 1080, minimized: false, foreground: true });
    await expect(runCheck(session)).resolves.toBeUndefined();
  });
});

describe('상세 패널 디스크 확인', () => {
  it('세트·번호·레벨·주옵션이 맞으면 통과한다', () => {
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [4]', '+15', '치명타 확률')).toBe(true);
  });

  it('슬롯에 올 수 없는 주옵션이면 거절한다', () => {
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [1]', '+15', '치명타 확률')).toBe(false);
  });

  it('현재/최대 레벨 표기도 Scanner처럼 확인한다', () => {
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [4]', '15/15', '치명타 확률')).toBe(true);
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [4]', '12/12', '치명타 확률')).toBe(true);
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [4]', '99/99', '치명타 확률')).toBe(false);
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [4]', '16/15', '치명타 확률')).toBe(false);
  });

  it('세트나 레벨을 읽지 못하면 거절한다', () => {
    expect(matchesDetailDisc('알 수 없는 세트 [4]', '+15', '치명타 확률')).toBe(false);
    expect(matchesDetailDisc('깃털에 얽힌 맹세 [4]', '???', '치명타 확률')).toBe(false);
  });
});
