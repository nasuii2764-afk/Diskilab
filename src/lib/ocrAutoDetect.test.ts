import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./paddleOcr', () => ({ paddleOcrReadItems: vi.fn() }));

import { autoDetectOcrCrops } from './ocrAutoDetect';
import { paddleOcrReadItems } from './paddleOcr';

interface Item {
  text: string;
  box: { x: number; y: number; width: number; height: number };
  confidence: number;
}

const item = (text: string, x: number, y: number, width = 240, height = 40): Item => ({
  text,
  box: { x, y, width, height },
  confidence: 0.95,
});

/** 2560×1440 디스크 상세 화면을 흉내 낸 OCR 결과. */
function sampleItems(): Item[] {
  return [
    item('딱따구리 일렉트로', 316, 261, 444, 76),
    item('2', 308, 393, 40, 40),
    item('치명타 확률', 1165, 330, 260, 45),
    item('24%', 1450, 330, 80, 45),
    item('치명타 피해+1', 1165, 548, 250, 40),
    item('9.6%', 1450, 548, 80, 40),
    item('공격력', 1720, 548, 160, 40),
    item('19', 1950, 548, 50, 40),
    item('관통 수치', 1165, 620, 220, 40),
    item('9', 1450, 620, 40, 40),
    item('방어력%', 1720, 620, 190, 40),
    item('4.8%', 1950, 620, 70, 40),
    item('15', 1262, 710, 50, 40),
  ];
}

class FakeImage {
  naturalWidth = 2560;
  naturalHeight = 1440;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

const mockedReadItems = vi.mocked(paddleOcrReadItems);

beforeEach(() => {
  vi.stubGlobal('Image', FakeImage);
  mockedReadItems.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OCR 영역 자동 찾기 (autoDetectOcrCrops)', () => {
  it('디스크 이름·번호·레벨·주옵션·부옵션 4개 영역을 찾는다', async () => {
    mockedReadItems.mockResolvedValue(sampleItems());
    const crops = await autoDetectOcrCrops('data:image/png;base64,AA==');
    expect(crops?.map((c) => c.id)).toEqual([
      'setName',
      'slot',
      'level',
      'mainName',
      'sub1',
      'sub2',
      'sub3',
      'sub4',
    ]);
    // 이름 영역은 세트 이름과 그 오른쪽 여유까지 덮는다.
    const set = crops!.find((c) => c.id === 'setName')!;
    expect(set.x).toBeCloseTo((316 - 4) / 2560, 3);
    expect(set.y).toBeCloseTo((261 - 4) / 1440, 3);
    expect(set.w).toBeGreaterThan(444 / 2560);
    // 주옵션 영역은 이름과 수치(24%)를 함께 덮는다.
    const main = crops!.find((c) => c.id === 'mainName')!;
    expect(main.x).toBeCloseTo((1165 - 4) / 2560, 3);
    expect(main.x + main.w).toBeGreaterThan(1530 / 2560);
    // 부옵션은 위 줄 왼쪽 → 오른쪽, 아래 줄 왼쪽 → 오른쪽 순서다.
    const sub1 = crops!.find((c) => c.id === 'sub1')!;
    const sub2 = crops!.find((c) => c.id === 'sub2')!;
    const sub3 = crops!.find((c) => c.id === 'sub3')!;
    expect(sub1.y).toBeCloseTo((548 - 4) / 1440, 3);
    expect(sub2.x).toBeGreaterThan(sub1.x + 0.2);
    expect(sub3.y).toBeGreaterThan(sub1.y);
    // 모든 좌표는 0~1 안에 있고 최소 크기를 가진다.
    for (const crop of crops!) {
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.w).toBeGreaterThan(0);
      expect(crop.h).toBeGreaterThan(0);
      expect(crop.x + crop.w).toBeLessThanOrEqual(1);
      expect(crop.y + crop.h).toBeLessThanOrEqual(1);
    }
  });

  it('주옵션을 못 찾으면 null을 돌려준다', async () => {
    mockedReadItems.mockResolvedValue([
      item('딱따구리 일렉트로', 316, 261, 444, 76),
      item('치명타 피해', 1165, 548, 250, 40),
      item('9.6%', 1450, 548, 80, 40),
      item('공격력', 1720, 548, 160, 40),
      item('19', 1950, 548, 50, 40),
    ]);
    await expect(autoDetectOcrCrops('data:image/png;base64,AA==')).resolves.toBeNull();
  });

  it('부옵션을 2개 미만으로 찾으면 null을 돌려준다', async () => {
    // 부옵션 라벨 1개만 잡히면 영역 제안을 하지 않는다.
    mockedReadItems.mockResolvedValue([
      item('치명타 확률', 1165, 330, 260, 45),
      item('24%', 1450, 330, 80, 45),
      item('치명타 피해', 1165, 548, 250, 40),
      item('9.6%', 1450, 548, 80, 40),
      item('15', 1262, 710, 50, 40),
    ]);
    await expect(autoDetectOcrCrops('data:image/png;base64,AA==')).resolves.toBeNull();
  });

  it('OCR 결과가 비면 null을 돌려준다', async () => {
    mockedReadItems.mockResolvedValue([]);
    await expect(autoDetectOcrCrops('data:image/png;base64,AA==')).resolves.toBeNull();
  });

  it('같은 부옵션을 두 번 읽어도 한 번만 영역으로 만든다', async () => {
    const items = [
      item('딱따구리 일렉트로', 316, 261, 444, 76),
      item('2', 308, 393, 40, 40),
      item('치명타 확률', 1165, 330, 260, 45),
      item('24%', 1450, 330, 80, 45),
      item('치명타 피해+1', 1165, 548, 250, 40),
      item('9.6%', 1450, 548, 80, 40),
      item('치명타 피해', 1165, 620, 250, 40),
      item('9.6%', 1450, 620, 80, 40),
      item('공격력', 1720, 620, 160, 40),
      item('19', 1950, 620, 50, 40),
      item('관통 수치', 1165, 700, 220, 40),
      item('9', 1450, 700, 40, 40),
      item('15', 1262, 780, 50, 40),
    ];
    mockedReadItems.mockResolvedValue(items);
    const crops = await autoDetectOcrCrops('data:image/png;base64,AA==');
    // 치명타 피해가 두 번 보여도 하나만 남아 부옵션 영역은 3개다.
    expect(crops?.filter((c) => c.id.startsWith('sub')).map((c) => c.id)).toEqual(['sub1', 'sub2', 'sub3']);
  });

  it('이름에 % 표시 없이 읽힌 방어력도 수치가 %면 % 부옵션으로 구분한다', async () => {
    const items = [
      item('딱따구리 일렉트로', 316, 261, 444, 76),
      item('2', 308, 393, 40, 40),
      item('치명타 확률', 1165, 330, 260, 45),
      item('24%', 1450, 330, 80, 45),
      item('방어력+1', 1720, 548, 190, 40),
      item('4.8%', 1950, 548, 70, 40),
      item('방어력', 1720, 620, 190, 40),
      item('15', 1950, 620, 50, 40),
      item('15', 1262, 710, 50, 40),
    ];
    mockedReadItems.mockResolvedValue(items);
    const crops = await autoDetectOcrCrops('data:image/png;base64,AA==');
    // 방어력%(+1)와 방어력(고정)은 다른 옵션이므로 둘 다 영역이 된다.
    expect(crops?.filter((c) => c.id.startsWith('sub')).map((c) => c.id)).toEqual(['sub1', 'sub2']);
  });
});
