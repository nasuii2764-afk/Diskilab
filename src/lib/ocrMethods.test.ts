import { afterEach, describe, expect, it, vi } from 'vitest';
import { manualInputRecommended, prefersAccuracy, recognitionMethodsFor, screenShareMayBeDifficult } from './ocrMethods';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OCR 인식 방식 목록', () => {
  it('APK는 마이디스크 [파일, 카메라, 직접 입력, 화면 공유] 순서다', () => {
    expect(recognitionMethodsFor('myDisks', 'native')).toEqual(['file', 'camera', 'manual', 'screen']);
  });

  it('APK는 프리셋에 직접 입력이 없고 [파일, 카메라, 화면 공유] 순서다', () => {
    expect(recognitionMethodsFor('preset', 'native')).toEqual(['file', 'camera', 'screen']);
  });

  it('APK는 강화확률 [카메라, 직접 입력, 파일, 화면 공유] 순서다', () => {
    expect(recognitionMethodsFor('enhance', 'native')).toEqual(['camera', 'manual', 'file', 'screen']);
  });

  it('EXE와 웹은 화면 공유를 파일 다음에 두고, 프리셋에 직접 입력이 없다', () => {
    for (const platform of ['electron', 'web'] as const) {
      expect(recognitionMethodsFor('myDisks', platform)).toEqual(['file', 'screen', 'camera', 'manual']);
      expect(recognitionMethodsFor('preset', platform)).toEqual(['file', 'screen', 'camera']);
      expect(recognitionMethodsFor('enhance', platform)).toEqual(['file', 'screen', 'camera', 'manual']);
    }
  });

  it('돌려준 목록을 바꿔도 다음 호출 결과는 그대로다', () => {
    const first = recognitionMethodsFor('myDisks', 'web');
    first.push('screen');
    first.reverse();
    expect(recognitionMethodsFor('myDisks', 'web')).toEqual(['file', 'screen', 'camera', 'manual']);
  });
});

describe('정확도 우선과 화면 공유 안내', () => {
  it('APK는 화면 공유만 빼고 모든 방식에서 정확도 우선이다', () => {
    expect(prefersAccuracy('native', 'file')).toBe(true);
    expect(prefersAccuracy('native', 'camera')).toBe(true);
    expect(prefersAccuracy('native', 'manual')).toBe(true);
    expect(prefersAccuracy('native', 'screen')).toBe(false);
  });

  it('웹과 EXE는 플랫폼 기본 설정을 따르므로 정확도 우선 강제가 아니다', () => {
    for (const platform of ['web', 'electron'] as const) {
      for (const method of ['file', 'screen', 'camera', 'manual'] as const) {
        expect(prefersAccuracy(platform, method)).toBe(false);
      }
    }
  });

  it('APK는 화면 공유가 어려울 수 있다고 표시한다', () => {
    expect(screenShareMayBeDifficult('native')).toBe(true);
  });

  it('브라우저에 화면 공유 기능이 있으면 어려움 표시를 하지 않는다', () => {
    vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia: () => Promise.resolve() } });
    expect(screenShareMayBeDifficult('web')).toBe(false);
    expect(screenShareMayBeDifficult('electron')).toBe(false);
  });

  it('화면 공유 기능이 없으면 웹과 EXE도 어려움 표시를 한다', () => {
    vi.stubGlobal('navigator', { mediaDevices: {} });
    expect(screenShareMayBeDifficult('web')).toBe(true);
    expect(screenShareMayBeDifficult('electron')).toBe(true);
  });

  it('직접 입력 권장 안내는 APK에서만 보여 준다', () => {
    expect(manualInputRecommended('native')).toBe(true);
    expect(manualInputRecommended('web')).toBe(false);
    expect(manualInputRecommended('electron')).toBe(false);
  });
});
