import { describe, expect, it } from 'vitest';
import { cropPixels, expandCropBox, formatCropPx, getOcrSplit, parseCropPx, setOcrSplit } from './ocrLayout';

describe('cropPixels', () => {
  it('화면이 커져도 같은 비율 위치를 자른다', () => {
    const box = { x: 0.1, y: 0.2, w: 0.5, h: 0.1 };
    const small = cropPixels(1280, 720, box);
    const large = cropPixels(2560, 1440, box);
    expect(small).toEqual({ sx: 128, sy: 144, sw: 640, sh: 72 });
    expect(large).toEqual({ sx: 256, sy: 288, sw: 1280, sh: 144 });
    // 2배 화면이면 잘린 픽셀도 2배다.
    expect(large.sw).toBe(small.sw * 2);
    expect(large.sh).toBe(small.sh * 2);
  });

  it('화면 밖으로 나가지 않는다', () => {
    const box = cropPixels(1000, 500, { x: 0.95, y: 0.95, w: 0.5, h: 0.5 });
    expect(box.sx + box.sw).toBeLessThanOrEqual(1000);
    expect(box.sy + box.sh).toBeLessThanOrEqual(500);
    expect(box.sw).toBeGreaterThanOrEqual(1);
  });
});

describe('expandCropBox', () => {
  it('영역을 사방으로 넓히고 화면 밖으로 나가지 않는다', () => {
    const box = expandCropBox({ x: 0.1, y: 0.2, w: 0.2, h: 0.1 }, 0.35, 0.3);
    expect(box.x).toBeLessThan(0.1);
    expect(box.y).toBeLessThan(0.2);
    expect(box.x + box.w).toBeGreaterThan(0.3);
    expect(box.y + box.h).toBeGreaterThan(0.3);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w).toBeLessThanOrEqual(1);
    expect(box.y + box.h).toBeLessThanOrEqual(1);
  });

  it('화면 가장자리 영역은 안쪽으로만 넓힌다', () => {
    const box = expandCropBox({ x: 0, y: 0, w: 0.1, h: 0.1 });
    expect(box.x).toBe(0);
    expect(box.y).toBe(0);
    expect(box.x + box.w).toBeGreaterThan(0.1);
  });
});

describe('parseCropPx / formatCropPx', () => {
  it('번호가 붙은 줄에서 좌표 4개를 읽는다', () => {
    expect(parseCropPx('1: 166,153,318,25')).toEqual({ x: 166, y: 153, w: 318, h: 25 });
    expect(parseCropPx('166 153 318 25')).toEqual({ x: 166, y: 153, w: 318, h: 25 });
  });

  it('값이 모자라거나 크기가 0이면 null이다', () => {
    expect(parseCropPx('1,2,3')).toBeNull();
    expect(parseCropPx('10,10,0,20')).toBeNull();
  });

  it('다시 한 줄로 만든다', () => {
    expect(formatCropPx({ x: 1.4, y: 2, w: 3, h: 4 })).toBe('1,2,3,4');
  });
});

describe('getOcrSplit / setOcrSplit', () => {
  it('나눈 비율을 저장하고 되돌려 읽는다', () => {
    const before = getOcrSplit();
    setOcrSplit(0.5, 0.4);
    expect(getOcrSplit()).toEqual({ mainShare: 0.5, subShare: 0.4 });
    setOcrSplit(before.mainShare, before.subShare);
  });

  it('범위를 벗어난 값은 기본값으로 되돌린다', () => {
    const before = getOcrSplit();
    setOcrSplit(-1, 5);
    const after = getOcrSplit();
    expect(after.mainShare).toBeGreaterThan(0);
    expect(after.mainShare).toBeLessThan(1);
    expect(after.subShare).toBeLessThan(1);
    setOcrSplit(before.mainShare, before.subShare);
  });
});
