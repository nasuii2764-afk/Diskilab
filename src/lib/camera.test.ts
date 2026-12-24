import { describe, expect, it, vi } from 'vitest';
import {
  CAMERA_RESOLUTION_STEPS,
  cameraConstraintLevels,
  cameraErrorMessage,
  openCameraStream,
  openDisplayStream,
  screenShareErrorMessage,
  streamResolutionLabel,
} from './camera';

function namedError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

function fakeStream(width?: number, height?: number): MediaStream {
  return {
    getVideoTracks: () => [{ getSettings: () => ({ width, height }) }],
  } as unknown as MediaStream;
}

describe('cameraConstraintLevels', () => {
  it('4K부터 요청하고 모든 해상도는 ideal로만 요청한다', () => {
    const levels = cameraConstraintLevels();
    expect(CAMERA_RESOLUTION_STEPS[0]).toEqual({ width: 3840, height: 2160 });
    const first = levels[0].video as MediaTrackConstraints;
    expect(first.width).toEqual({ ideal: 3840 });
    expect(first.height).toEqual({ ideal: 2160 });
    expect(JSON.stringify(levels)).not.toContain('exact');
    expect(levels[levels.length - 1]).toEqual({ audio: false, video: true });
  });
});

describe('openCameraStream', () => {
  it('4K를 지원하지 않으면 1080p로 내려가서 연다', async () => {
    const stream = fakeStream(1920, 1080);
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockResolvedValueOnce(stream);
    const result = await openCameraStream({ getUserMedia } as unknown as MediaDevices);
    expect(result.stream).toBe(stream);
    expect(result.fallback).toBe(true);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia.mock.calls[1][0].video.width).toEqual({ ideal: 1920 });
  });

  it('모든 해상도 요청이 거절되면 기본 카메라 설정까지 시도한다', async () => {
    const stream = fakeStream();
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockRejectedValueOnce(namedError('OverconstrainedError'))
      .mockResolvedValue(stream);
    const result = await openCameraStream({ getUserMedia } as unknown as MediaDevices);
    expect(result.stream).toBe(stream);
    expect(result.fallback).toBe(true);
    expect(getUserMedia).toHaveBeenCalledTimes(5);
    expect(getUserMedia.mock.calls[4][0]).toEqual({ audio: false, video: true });
  });

  it('권한 거부는 다른 설정으로 재시도하지 않는다', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(namedError('NotAllowedError'));
    await expect(openCameraStream({ getUserMedia } as unknown as MediaDevices)).rejects.toMatchObject({
      name: 'NotAllowedError',
    });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });
});

describe('openDisplayStream', () => {
  it('제약이 거절되면 제약을 줄여 다시 시도한다', async () => {
    const stream = fakeStream(1920, 1080);
    const getDisplayMedia = vi
      .fn()
      .mockRejectedValueOnce(namedError('TypeError'))
      .mockResolvedValueOnce(stream);
    await expect(openDisplayStream({ getDisplayMedia } as unknown as MediaDevices)).resolves.toBe(stream);
    expect(getDisplayMedia).toHaveBeenCalledTimes(2);
  });

  it('사용자가 화면 공유를 취소하면 재시도하지 않는다', async () => {
    const getDisplayMedia = vi.fn().mockRejectedValue(namedError('NotAllowedError'));
    await expect(openDisplayStream({ getDisplayMedia } as unknown as MediaDevices)).rejects.toMatchObject({
      name: 'NotAllowedError',
    });
    expect(getDisplayMedia).toHaveBeenCalledTimes(1);
  });
});

describe('오류 안내와 해상도', () => {
  it('권한 거부와 카메라 없음에 서로 다른 안내를 준다', () => {
    expect(cameraErrorMessage(namedError('NotAllowedError'))).toContain('권한');
    expect(cameraErrorMessage(namedError('NotFoundError'))).toContain('찾지 못했습니다');
    expect(screenShareErrorMessage(namedError('NotAllowedError'))).toContain('취소');
  });

  it('실제 스트림 해상도를 읽는다', () => {
    expect(streamResolutionLabel(fakeStream(3840, 2160))).toBe('3840×2160');
    expect(streamResolutionLabel(fakeStream())).toBeNull();
  });
});
