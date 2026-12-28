import { cropPixels, expandCropBox, SCREEN_OCR_CROPS } from './ocrLayout';
import { buildOcrParts, type OcrEngine, type OcrPart, type OcrPartKind } from './ocrSplit';

/** 스트레치된 명암에서 Otsu 임계값을 구한다. */
export function otsuThreshold(hist: Uint32Array, total: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i += 1) sum += i * hist[i];
  let sumB = 0;
  let weightB = 0;
  let best = 0;
  let threshold = 127;
  for (let i = 0; i < 256; i += 1) {
    weightB += hist[i];
    if (weightB === 0) continue;
    const weightF = total - weightB;
    if (weightF === 0) break;
    sumB += i * hist[i];
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;
    const between = weightB * weightF * (meanB - meanF) ** 2;
    if (between > best) {
      best = between;
      threshold = i;
    }
  }
  return threshold;
}

/** 적응형(지역 평균) 이진화. 조명이 고르지 않은 화면에 강하다. */
function adaptiveBinary(src: Uint8ClampedArray, w: number, h: number, windowSize: number, c: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const half = Math.floor(windowSize / 2);
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < w; x += 1) {
      rowSum += src[y * w + x];
      integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
    }
  }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.max(0, x - half);
      const y0 = Math.max(0, y - half);
      const x1 = Math.min(w - 1, x + half);
      const y1 = Math.min(h - 1, y + half);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * (w + 1) + (x1 + 1)] -
        integral[y0 * (w + 1) + (x1 + 1)] -
        integral[(y1 + 1) * (w + 1) + x0] +
        integral[y0 * (w + 1) + x0];
      const mean = sum / area;
      out[y * w + x] = src[y * w + x] > mean - c ? 255 : 0;
    }
  }
  return out;
}

export interface OcrPartImage {
  /** 'sub1:name' 같은 조각 id. */
  id: string;
  cropId: string;
  kind: OcrPartKind;
  engine: OcrEngine;
  /** 첫 읽기가 실패했을 때만 쓰는 보조 조각. */
  backup?: boolean;
  /** 쓸 수 있는 변형(그레이스케일/이진화/샤프닝) 개수. 앞에서부터 쓴다. */
  variantCount: number;
  /** index번째 변형 data URL. 실제로 읽을 때만 만들고 캐시한다. 없으면 null. */
  variantAt(index: number): string | null;
  /** 조각 안에서 글자가 실제로 있는 영역(0~1 비율). 검출 없이 상자로 넘길 때 쓴다. */
  ink: { x0: number; y0: number; x1: number; y1: number };
}

interface EngineTarget {
  height: number;
  maxSide: number;
  cap: number;
}

const TARGETS: Record<OcrEngine, { fast: EngineTarget; precise: EngineTarget }> = {
  // PaddleOCR은 모델 입력 높이가 48px이다. 정밀 모드는 글자 획을 살리도록 더 크게 키운다.
  paddle: {
    fast: { height: 64, maxSide: 1300, cap: 6 },
    precise: { height: 112, maxSide: 2600, cap: 10 },
  },
  // Tesseract는 작은 숫자에 약하므로 더 크게 키운다.
  tesseract: {
    fast: { height: 72, maxSide: 1000, cap: 8 },
    precise: { height: 128, maxSide: 2000, cap: 12 },
  },
};

/**
 * 좌표 영역을 엔진별 조각으로 잘라 OCR 입력 이미지를 만든다.
 * 속도 우선(fast)은 조각마다 2장, 정확도 우선(precise)은 3장을 만든다.
 */
export function buildOcrPartImages(
  image: CanvasImageSource,
  width: number,
  height: number,
  precise: boolean,
  forceTesseract = false,
): OcrPartImage[] {
  // 보조 조각은 첫 읽기가 실패했을 때만 만들고, 변형 이미지도 읽을 때만 만든다.
  return buildPartImagesFromParts(
    image,
    width,
    height,
    buildOcrParts(SCREEN_OCR_CROPS, forceTesseract).filter((part) => !part.backup),
    precise,
  );
}

/** 첫 읽기가 실패한 영역만 보조 조각으로 만든다. */
export function buildOcrBackupPartImages(
  image: CanvasImageSource,
  width: number,
  height: number,
  precise: boolean,
  partIds: string[],
  forceTesseract = false,
): OcrPartImage[] {
  const wanted = new Set(partIds);
  if (!wanted.size) return [];
  const parts = buildOcrParts(SCREEN_OCR_CROPS, forceTesseract).filter((part) => part.backup && wanted.has(part.id));
  return buildPartImagesFromParts(image, width, height, parts, precise);
}

/**
 * 잘못 잘려 읽지 못한 영역만 사방으로 조금 넓혀 다시 만든다.
 * 원래 조각과 같은 id를 쓰므로 읽기 결과 목록에 후보로 이어 붙는다.
 */
export function buildExpandedOcrPartImages(
  image: CanvasImageSource,
  width: number,
  height: number,
  precise: boolean,
  partIds: string[],
  forceTesseract = false,
): OcrPartImage[] {
  const wanted = new Set(partIds);
  if (!wanted.size) return [];
  const parts = buildOcrParts(SCREEN_OCR_CROPS, forceTesseract)
    .filter((part) => wanted.has(part.id))
    .map((part) => ({ ...part, ...expandCropBox(part) }));
  return buildPartImagesFromParts(image, width, height, parts, precise);
}

export type WholeImageVariant = 'gray' | 'sharpGray' | 'binary';

/**
 * 자르지 않은 전체 사진을 여러 전처리(회색조·샤픈·이진화)로 다시 만든다.
 * APK 정확도 우선 읽기에서 사진 전체를 변형별로 한 번 더 판독할 때 쓴다.
 * 글자가 어두운 배경에 밝게 보이면 OCR이 읽기 쉽게 밝은 배경/어두운 글자로 뒤집는다.
 */
export function buildWholeImageVariant(
  image: CanvasImageSource,
  width: number,
  height: number,
  kind: WholeImageVariant,
  maxSide = 2560,
): string | null {
  const scale = Math.min(1, maxSide / Math.max(1, width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, w, h);
  const base = ctx.getImageData(0, 0, w, h);
  const total = w * h;
  const gray = new Uint8ClampedArray(total);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; i < base.data.length; i += 4, p += 1) {
    const g = Math.round(0.299 * base.data[i] + 0.587 * base.data[i + 1] + 0.114 * base.data[i + 2]);
    gray[p] = g;
    hist[g] += 1;
  }
  // 상·하위 2%를 잘라 배경/테두리 영향을 줄인다.
  let lo = 0;
  let hi = 255;
  let acc = 0;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= total * 0.02) {
      lo = v;
      break;
    }
  }
  acc = 0;
  for (let v = 255; v >= 0; v -= 1) {
    acc += hist[v];
    if (acc >= total * 0.02) {
      hi = v;
      break;
    }
  }
  const span = Math.max(1, hi - lo);
  const stretched = new Uint8ClampedArray(total);
  let sum = 0;
  for (let p = 0; p < total; p += 1) {
    const v = Math.max(0, Math.min(255, ((gray[p] - lo) / span) * 255));
    stretched[p] = v;
    sum += v;
  }
  const invert = sum / total < 128;
  const values = new Uint8ClampedArray(total);
  const binHist = new Uint32Array(256);
  for (let p = 0; p < total; p += 1) {
    const v = invert ? 255 - stretched[p] : stretched[p];
    values[p] = v;
    binHist[v] += 1;
  }
  const out = new Uint8ClampedArray(total);
  if (kind === 'binary') {
    const threshold = otsuThreshold(binHist, total);
    for (let p = 0; p < total; p += 1) out[p] = values[p] > threshold ? 255 : 0;
  } else if (kind === 'sharpGray') {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = y * w + x;
        const l = x > 0 ? values[p - 1] : values[p];
        const r = x < w - 1 ? values[p + 1] : values[p];
        const u = y > 0 ? values[p - w] : values[p];
        const d = y < h - 1 ? values[p + w] : values[p];
        const blur = (l + r + u + d) / 4;
        out[p] = Math.max(0, Math.min(255, values[p] * 1.7 - blur * 0.7));
      }
    }
  } else {
    out.set(values);
  }
  const img = new ImageData(new Uint8ClampedArray(base.data), w, h);
  const d = img.data;
  for (let p = 0; p < total; p += 1) {
    const v = out[p];
    const i = p * 4;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.95);
}

function buildPartImagesFromParts(
  image: CanvasImageSource,
  width: number,
  height: number,
  parts: OcrPart[],
  precise: boolean,
): OcrPartImage[] {
  const out: OcrPartImage[] = [];

  for (const part of parts) {
    const { sx, sy, sw, sh } = cropPixels(width, height, part);
    const target = TARGETS[part.engine][precise ? 'precise' : 'fast'];
    const fitScale = target.maxSide / Math.max(1, sw, sh);
    const heightScale = target.height / Math.max(1, sh);
    const scale = Math.min(target.cap, Math.max(0.5, fitScale, heightScale));

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const base = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const total = canvas.width * canvas.height;
    const gray = new Uint8ClampedArray(total);
    const hist = new Uint32Array(256);
    for (let i = 0, p = 0; i < base.data.length; i += 4, p += 1) {
      const g = Math.round(0.299 * base.data[i] + 0.587 * base.data[i + 1] + 0.114 * base.data[i + 2]);
      gray[p] = g;
      hist[g] += 1;
    }

    // 상·하위 2%를 잘라 배경/테두리 영향을 줄인다.
    let lo = 0;
    let hi = 255;
    let acc = 0;
    for (let v = 0; v < 256; v += 1) {
      acc += hist[v];
      if (acc >= total * 0.02) {
        lo = v;
        break;
      }
    }
    acc = 0;
    for (let v = 255; v >= 0; v -= 1) {
      acc += hist[v];
      if (acc >= total * 0.02) {
        hi = v;
        break;
      }
    }
    const span = Math.max(1, hi - lo);

    const stretched = new Uint8ClampedArray(total);
    let sum = 0;
    for (let p = 0; p < total; p += 1) {
      const v = Math.max(0, Math.min(255, ((gray[p] - lo) / span) * 255));
      stretched[p] = v;
      sum += v;
    }
    const mean = sum / total;
    // 어두운 게임 UI는 흰 배경/검은 글자로 반전해야 잘 읽힌다.
    const invert = mean < 128;
    const values = new Uint8ClampedArray(total);
    const binaryHist = new Uint32Array(256);
    for (let p = 0; p < total; p += 1) {
      const v = invert ? 255 - stretched[p] : stretched[p];
      values[p] = v;
      binaryHist[v] += 1;
    }
    const threshold = otsuThreshold(binaryHist, total);

    // 글자가 있는 영역을 찾아 둔다. 조각별 검출 모델을 돌리지 않고도 꽉 맞는 상자를 만들 수 있다.
    let ink = { x0: 0, y0: 0, x1: 1, y1: 1 };
    {
      const cw = canvas.width;
      const ch = canvas.height;
      let minX = cw;
      let maxX = -1;
      let minY = ch;
      let maxY = -1;
      const minRowInk = Math.max(2, Math.round(cw * 0.01));
      for (let y = 0; y < ch; y += 1) {
        let rowInk = 0;
        for (let x = 0; x < cw; x += 1) {
          if (values[y * cw + x] < threshold) rowInk += 1;
        }
        if (rowInk >= minRowInk) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      if (maxY >= minY) {
        const minColInk = Math.max(1, Math.round((maxY - minY + 1) * 0.04));
        for (let x = 0; x < cw; x += 1) {
          let colInk = 0;
          for (let y = minY; y <= maxY; y += 1) {
            if (values[y * cw + x] < threshold) colInk += 1;
          }
          if (colInk >= minColInk) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
      }
      if (maxX >= minX && maxY >= minY) {
        ink = { x0: minX / cw, y0: minY / ch, x1: (maxX + 1) / cw, y1: (maxY + 1) / ch };
      }
    }

    let sharp: Uint8ClampedArray | null = null;
    const sharpValues = (): Uint8ClampedArray => {
      if (sharp) return sharp;
      const w = canvas.width;
      const h = canvas.height;
      sharp = new Uint8ClampedArray(total);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const p = y * w + x;
          const l = x > 0 ? values[p - 1] : values[p];
          const r = x < w - 1 ? values[p + 1] : values[p];
          const u = y > 0 ? values[p - w] : values[p];
          const d = y < h - 1 ? values[p + w] : values[p];
          const blur = (l + r + u + d) / 4;
          sharp[p] = Math.max(0, Math.min(255, values[p] * 1.7 - blur * 0.7));
        }
      }
      return sharp;
    };
    let adaptive: Uint8ClampedArray | null = null;
    const adaptiveValues = (): Uint8ClampedArray => {
      // 조명이 고르지 않은 화면에는 지역 이진화가 더 낫다.
      if (!adaptive) adaptive = adaptiveBinary(values, canvas.width, canvas.height, 25, 8);
      return adaptive;
    };

    type VariantName = 'binary' | 'gray' | 'adaptive' | 'sharp' | 'sharpGray' | 'sharpBinary';
    const render = (kind: VariantName): string => {
      let src: Uint8ClampedArray = values;
      let binary = false;
      if (kind === 'binary') binary = true;
      else if (kind === 'adaptive') {
        src = adaptiveValues();
        binary = true;
      } else if (kind === 'sharp' || kind === 'sharpGray') src = sharpValues();
      else if (kind === 'sharpBinary') {
        src = sharpValues();
        binary = true;
      }
      const img = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
      const d = img.data;
      for (let p = 0; p < total; p += 1) {
        const v = binary ? (src[p] > threshold ? 255 : 0) : src[p];
        const i = p * 4;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
      }
      ctx.putImageData(img, 0, 0);
      return canvas.toDataURL('image/jpeg', 0.92);
    };

    // Tesseract는 이진화, PaddleOCR은 회색이 잘 읽힌다.
    // 정밀 모드는 흐린 글자·조명 불균일까지 대비해 변형 4개를 쓸 수 있게 둔다.
    // 앞 변형들이 같은 결과를 내면 valueReadEnough/nameReadEnough가 남은 변형을 건너뛴다.
    const order: VariantName[] = precise
      ? part.engine === 'tesseract'
        ? ['binary', 'gray', 'adaptive', 'sharp']
        : ['gray', 'sharpGray', 'binary', 'sharpBinary']
      : [part.engine === 'tesseract' ? 'binary' : 'gray'];
    // 속도 우선 모드의 보조 조각은 1장만 쓴다. 실패했을 때만 쓰기 때문이다.
    const variantCount = part.backup && !precise ? 1 : order.length;
    const cache: (string | null)[] = new Array(variantCount).fill(null);

    out.push({
      id: part.id,
      cropId: part.cropId,
      kind: part.kind,
      engine: part.engine,
      backup: part.backup,
      ink,
      variantCount,
      variantAt(index: number): string | null {
        if (index < 0 || index >= variantCount) return null;
        const cached = cache[index];
        if (cached != null) return cached;
        const rendered = render(order[index]);
        cache[index] = rendered;
        return rendered;
      },
    });
  }

  return out;
}
