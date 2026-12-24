/** PaddleOCR (한국어 모델, PP-OCRv5) — Tesseract보다 한글 인식 정확도가 높다. */
import * as ort from 'onnxruntime-web';
import { PaddleOcrService } from 'ppu-paddle-ocr/web';

export interface PaddleReading {
  /** 줄바꿈으로 구분한 텍스트. */
  text: string;
  /** 엔진이 매긴 평균 신뢰도(0~1). */
  confidence: number;
  lineCount: number;
}

let service: PaddleOcrService | null = null;
let initPromise: Promise<PaddleOcrService> | null = null;
let initializing: PaddleOcrService | null = null;
let initFailed = false;
let retryAfter = 0;
// 시간 초과로 엔진을 버린 뒤, 늦게 끝난 초기화가 다시 살아나지 않게 한다.
let generation = 0;

export function isPaddleOcrAvailable(): boolean {
  return !initFailed || Date.now() >= retryAfter;
}

export async function getPaddleOcrService(): Promise<PaddleOcrService | null> {
  if (initFailed && Date.now() < retryAfter) return null;
  if (initFailed) initFailed = false;
  if (service) return service;
  if (initPromise) {
    try {
      const s = await initPromise;
      // 다른 읽기가 엔진을 버린 뒤 늦게 끝난 초기화는 쓰지 않는다.
      if (service !== s) {
        try {
          await s.destroy?.();
        } catch {
          // ignore
        }
        return null;
      }
      return s;
    } catch {
      initFailed = true;
      return null;
    }
  }
  const gen = generation;
  initPromise = (async () => {
    // WASM 파일은 앱에 포함된 public/ort를 쓴다. 첫 실행부터 인터넷 없이 동작한다.
    // Freebuff 사이트에서는 25MB 파일 제한 때문에 wasm을 jsDelivr CDN에서 읽는다.
    // (GitHub Pages 경로는 404가 나서 사용하지 않는다.)
    const isFreebuff = location.hostname.endsWith('freebuff.site');
    ort.env.wasm.wasmPaths = isFreebuff
      ? 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/'
      : new URL('./ort/', document.baseURI).href;
    const base = new URL('./models/', document.baseURI).href;
    const s = new PaddleOcrService({
      model: {
        detection: `${base}det.onnx`,
        recognition: `${base}rec.onnx`,
        charactersDictionary: `${base}dict.txt`,
      },
      recognition: {
        // WASM 추론은 메인 스레드에서 돈다. 추론 사이에 16ms씩 양보해
        // 인식 중에도 버튼·스크롤·화면 전환이 멈추지 않게 한다.
        mainThreadYieldMs: 16,
        // 모델이 48px 높이로 학습되었으므로 48로 고정한다.
        imageHeight: 48,
        // 배치 인식으로 속도를 올린다.
        recBatchSize: 6,
        // 큰 이미지도 처리한다.
        maxCropSourceSideLength: 2200,
        charactersDictionary: [],
      },
    });
    initializing = s;
    await s.initialize();
    if (generation === gen) {
      service = s;
      initializing = null;
    }
    return s;
  })();
  try {
    const s = await initPromise;
    // 시간 초과로 세대가 바뀐 뒤 늦게 끝난 초기화는 쓰지 않는다.
    if (service !== s) {
      try {
        await s.destroy?.();
      } catch {
        // ignore
      }
      return null;
    }
    return s;
  } catch {
    // 이 초기화가 아직 현재 것이면 실패를 기록한다. 새 초기화를 건드리지 않는다.
    if (generation === gen) {
      // 일시적인 네트워크 실패 뒤 1분이 지나면 다시 시도한다.
      initFailed = true;
      retryAfter = Date.now() + 60000;
      initPromise = null;
      initializing = null;
    }
    return null;
  }
}

/**
 * data URL 이미지를 줄 단위로 읽는다. 실패하면 null.
 * 결과 텍스트와 함께 엔진 신뢰도를 돌려줘 낮은 신뢰도 결과를 구분할 수 있게 한다.
 */
export async function paddleOcrRead(dataUrl: string): Promise<PaddleReading | null> {
  try {
    const s = await getPaddleOcrService();
    if (!s) return null;
    const res = await fetch(dataUrl);
    const buf = await res.arrayBuffer();
    const result = (await s.recognize(buf, {
      flatten: false,
      strategy: 'per-line',
      minimumConfidence: 0.2,
    })) as {
      lines?: { text: string; confidence: number }[][];
      confidence?: number;
    };
    const lines = (result.lines ?? [])
      .map((line) => line.map((item) => item.text).join(' ').trim())
      .filter(Boolean);
    const text = lines.join('\n');
    if (!text) return null;
    return {
      text,
      confidence: typeof result.confidence === 'number' ? result.confidence : 0.6,
      lineCount: lines.length,
    };
  } catch {
    return null;
  }
}

/**
 * 이미 정해 둔 상자들만 바로 읽는다(검출 단계 생략). 여러 조각을 한 그림에 붙여
 * 한 번에 넘기면 배치 인식으로 훨씬 빠르다. 실패하면 null.
 */
export async function paddleOcrReadBoxes(
  dataUrl: string,
  boxes: { x: number; y: number; width: number; height: number }[],
): Promise<{ text: string; confidence: number }[] | null> {
  try {
    const s = await getPaddleOcrService();
    if (!s) return null;
    const res = await fetch(dataUrl);
    const buf = await res.arrayBuffer();
    const results = await s.recognizeBoxes(buf, boxes);
    return results.map((r) => ({
      text: String(r.text ?? '').trim(),
      confidence: typeof r.confidence === 'number' ? r.confidence : 0.6,
    }));
  } catch {
    return null;
  }
}

/** 텍스트만 필요한 호출을 위한 짧은 이름. */
export async function paddleOcrText(dataUrl: string): Promise<string | null> {
  const reading = await paddleOcrRead(dataUrl);
  return reading?.text ?? null;
}

/**
 * OCR 결과를 항목별로 돌려준다. 각 항목은 텍스트와 원본 이미지 좌표의 사각형을 가진다.
 * 자동 영역 찾기에서 "이 글자가 화면 어디에 있는지"를 알기 위해 쓴다.
 */
export interface PaddleOcrItem {
  text: string;
  box: { x: number; y: number; width: number; height: number };
  confidence: number;
}

export async function paddleOcrReadItems(dataUrl: string): Promise<PaddleOcrItem[] | null> {
  try {
    const s = await getPaddleOcrService();
    if (!s) return null;
    const res = await fetch(dataUrl);
    const buf = await res.arrayBuffer();
    const result = (await s.recognize(buf, { flatten: true })) as {
      results?: { text: string; box: { x: number; y: number; width: number; height: number }; confidence: number }[];
    };
    const items = (result.results ?? [])
      .map((r) => ({
        text: String(r.text ?? '').trim(),
        box: {
          x: Number(r.box?.x ?? 0),
          y: Number(r.box?.y ?? 0),
          width: Number(r.box?.width ?? 0),
          height: Number(r.box?.height ?? 0),
        },
        confidence: typeof r.confidence === 'number' ? r.confidence : 0.6,
      }))
      .filter((r) => r.text && r.box.width > 0 && r.box.height > 0);
    return items.length ? items : null;
  } catch {
    return null;
  }
}

export async function destroyPaddleOcr(): Promise<void> {
  generation += 1;
  const target = service ?? initializing;
  service = null;
  initializing = null;
  initPromise = null;
  initFailed = false;
  retryAfter = 0;
  try {
    await target?.destroy?.();
  } catch {
    // ignore
  }
}