// 탭·플랫폼마다 쓸 수 있는 디스크 인식 방식.
// 직접 입력은 인식 버튼 안에서 고르는 방식이고, 프리셋은 화면 자체가 직접 입력이다.
import { detectPlatform, type Platform } from './menuMode';

export type RecognitionMethod = 'file' | 'screen' | 'camera' | 'manual';
export type RecognitionTab = 'myDisks' | 'preset' | 'enhance';

const METHODS: Record<Platform, Record<RecognitionTab, RecognitionMethod[]>> = {
  native: {
    myDisks: ['file', 'camera', 'manual', 'screen'],
    preset: ['file', 'camera', 'screen'],
    enhance: ['camera', 'manual', 'file', 'screen'],
  },
  electron: {
    myDisks: ['file', 'screen', 'camera', 'manual'],
    preset: ['file', 'screen', 'camera'],
    enhance: ['file', 'screen', 'camera', 'manual'],
  },
  web: {
    myDisks: ['file', 'screen', 'camera', 'manual'],
    preset: ['file', 'screen', 'camera'],
    enhance: ['file', 'screen', 'camera', 'manual'],
  },
};

/** 탭과 플랫폼에 맞는 인식 방식 목록. 화면에 보여 줄 순서 그대로다. */
export function recognitionMethodsFor(
  tab: RecognitionTab,
  platform: Platform = detectPlatform(),
): RecognitionMethod[] {
  return [...(METHODS[platform]?.[tab] ?? METHODS.web[tab])];
}

/** 화면 공유가 어려울 수 있는 환경인지. 항목은 보여 주고 표시를 붙인다. */
export function screenShareMayBeDifficult(platform: Platform = detectPlatform()): boolean {
  if (platform === 'native') return true;
  return !(typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function');
}

/** APK는 화면 공유를 뺀 모든 방식에서 속도보다 정확도를 먼저 본다. */
export function prefersAccuracy(platform: Platform, method: RecognitionMethod): boolean {
  return platform === 'native' && method !== 'screen';
}

/** APK에서만 디스크 읽기 대신 직접 입력을 권장하는 안내를 보여 준다. */
export function manualInputRecommended(platform: Platform = detectPlatform()): boolean {
  return platform === 'native';
}
