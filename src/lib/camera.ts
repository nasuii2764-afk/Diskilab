// 카메라·화면 공유 스트림을 여는 공통 규칙.
// 지원하지 않는 해상도를 강제하지 않는다. 높은 화질을 ideal로 먼저 요청하고,
// 기기가 거절하면 낮은 해상도와 기본 카메라로 차례로 내려간다.

export interface CameraStep {
  width: number;
  height: number;
}

/** 카메라에 차례로 요청하는 해상도. 마지막에는 해상도를 지정하지 않는다. */
export const CAMERA_RESOLUTION_STEPS: readonly CameraStep[] = [
  { width: 3840, height: 2160 },
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
];

/** 화면 공유에 차례로 요청하는 설정. 마지막에는 제약 없이 요청한다. */
export function displayMediaLevels(): DisplayMediaStreamOptions[] {
  return [
    {
      video: {
        width: { ideal: 3840 },
        height: { ideal: 2160 },
        // 읽기는 한 장씩 한다. 높은 프레임은 필요 없다.
        frameRate: { ideal: 5, max: 10 },
      },
    },
    { video: { frameRate: { ideal: 5, max: 10 } } },
    { video: true },
  ];
}

/** 카메라 제약 목록. 모든 해상도는 ideal이라 기기가 지원하는 가까운 값으로 정해진다. */
export function cameraConstraintLevels(): MediaStreamConstraints[] {
  const levels: MediaStreamConstraints[] = CAMERA_RESOLUTION_STEPS.map(({ width, height }) => ({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: width },
      height: { ideal: height },
    },
  }));
  // 후면 카메라가 없는 기기(PC·태블릿 등)도 쓸 수 있게 기본 카메라까지 허용한다.
  levels.push({ audio: false, video: { facingMode: { ideal: 'environment' } } });
  levels.push({ audio: false, video: true });
  return levels;
}

function errorName(error: unknown): string {
  return typeof error === 'object' && error && 'name' in error ? String((error as { name?: unknown }).name ?? '') : '';
}

/** 다음 단계로 내려가도 되는 오류인지. 권한 거부·사용 중 오류는 바로 알린다. */
function shouldFallback(error: unknown): boolean {
  return (
    errorName(error) === 'OverconstrainedError' ||
    errorName(error) === 'ConstraintNotSatisfiedError' ||
    errorName(error) === 'NotFoundError' ||
    errorName(error) === 'DevicesNotFoundError' ||
    errorName(error) === 'TypeError'
  );
}

/**
 * 카메라를 연다. 4K → 1080p → 720p → 해상도 미지정 → 기본 카메라 순서로 시도한다.
 * 권한 거부처럼 다시 시도해도 소용없는 오류는 그대로 던진다.
 */
export async function openCameraStream(
  mediaDevices: Pick<MediaDevices, 'getUserMedia'>,
): Promise<{ stream: MediaStream; fallback: boolean }> {
  const levels = cameraConstraintLevels();
  let lastError: unknown = new Error('카메라를 켜지 못했습니다.');
  for (let index = 0; index < levels.length; index += 1) {
    try {
      const stream = await mediaDevices.getUserMedia(levels[index]);
      return { stream, fallback: index > 0 };
    } catch (error) {
      lastError = error;
      if (!shouldFallback(error)) throw error;
    }
  }
  throw lastError;
}

/** 화면 공유를 연다. 4K 제약이 거절되면 제약을 줄여 다시 시도한다. */
export async function openDisplayStream(
  mediaDevices: Pick<MediaDevices, 'getDisplayMedia'>,
): Promise<MediaStream> {
  const levels = displayMediaLevels();
  let lastError: unknown = new Error('화면 공유를 시작하지 못했습니다.');
  for (const level of levels) {
    try {
      return await mediaDevices.getDisplayMedia(level);
    } catch (error) {
      lastError = error;
      if (!shouldFallback(error)) throw error;
    }
  }
  throw lastError;
}

/** 실제로 열린 카메라 해상도. 알 수 없으면 null. */
export function streamResolutionLabel(stream: MediaStream): string | null {
  try {
    const settings = stream.getVideoTracks?.()[0]?.getSettings?.();
    const width = Number(settings?.width);
    const height = Number(settings?.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      return `${Math.round(width)}×${Math.round(height)}`;
    }
  } catch {
    // 해상도를 읽지 못해도 촬영은 계속한다.
  }
  return null;
}

/** 카메라 오류를 사용자가 할 일이 보이는 문장으로 바꾼다. */
export function cameraErrorMessage(error: unknown): string {
  const name = errorName(error);
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return '카메라 권한이 거부되었습니다. 브라우저·앱 설정에서 카메라 권한을 허용한 뒤 다시 시도하세요. 이미지 파일을 사용할 수도 있습니다.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '사용할 수 있는 카메라를 찾지 못했습니다. 이미지 파일을 사용하세요.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '카메라를 다른 앱이 쓰고 있거나 시작하지 못했습니다. 다른 앱을 닫고 다시 시도하세요.';
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return '이 기기의 카메라가 요청한 화질을 지원하지 않습니다. 이미지 파일을 사용하세요.';
  }
  const message = error instanceof Error ? error.message : '';
  return `카메라를 켜지 못했습니다: ${message || '알 수 없는 오류'}`;
}

/** 화면 공유 오류를 사용자가 할 일이 보이는 문장으로 바꾼다. */
export function screenShareErrorMessage(error: unknown): string {
  const name = errorName(error);
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'AbortError') {
    return '화면 공유가 취소되었거나 권한이 거부되었습니다. 다시 시도하거나 이미지 파일을 사용하세요.';
  }
  if (name === 'NotFoundError') {
    return '공유할 수 있는 화면이나 창을 찾지 못했습니다.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '화면을 공유하지 못했습니다. 다른 앱이 화면을 쓰고 있는지 확인하세요.';
  }
  const message = error instanceof Error ? error.message : '';
  return `화면 공유를 시작하지 못했습니다: ${message || '알 수 없는 오류'}`;
}
