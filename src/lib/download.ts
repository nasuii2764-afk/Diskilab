/** JSON 백업을 저장한다. 모바일(APK·터치 기기)에서는 공유 시트를 먼저 쓴다. */
import { Capacitor, registerPlugin } from '@capacitor/core';

export type SaveFileResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

interface DiskiFilesPlugin {
  /** Android 캐시 폴더에 파일을 쓰고 시스템 공유 시트를 연다. */
  saveBackup(options: { name: string; text: string; mime: string }): Promise<void>;
}

const DiskiFiles = registerPlugin<DiskiFilesPlugin>('DiskiFiles');

export async function saveJsonFile(name: string, text: string): Promise<SaveFileResult> {
  const blob = new Blob([text], { type: 'application/json' });
  const isNative = Capacitor.isNativePlatform();

  // Android WebView에는 navigator.share와 <a download>가 없다.
  // APK에서는 네이티브 공유 시트로 파일을 넘겨야 실제로 저장할 수 있다.
  if (isNative) {
    try {
      await DiskiFiles.saveBackup({ name, text, mime: 'application/json' });
      return 'shared';
    } catch (error) {
      return (error as { message?: string } | undefined)?.message === 'cancelled' ? 'cancelled' : 'failed';
    }
  }

  const isCoarse =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { canShare?: (data: ShareData) => boolean })
      : null;

  if (isCoarse && nav && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], name, { type: 'application/json' });
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: name });
        return 'shared';
      }
    } catch (error) {
      if ((error as DOMException | undefined)?.name === 'AbortError') return 'cancelled';
      // 공유를 지원하지 않으면 파일 내려받기로 계속한다.
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // 일부 브라우저는 click 직후 URL을 지우면 내려받기를 취소한다.
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
