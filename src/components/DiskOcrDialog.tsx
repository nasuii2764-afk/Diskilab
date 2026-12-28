import React, { useEffect, useRef, useState } from 'react';
import { Button, Chip, Field, Modal, Toggle } from './ui';
import { TutorialModal } from './TutorialModal';
import ConfirmDialog from './ConfirmDialog';
import DiskPreviewEditor from './DiskPreviewEditor';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { findSetByName } from '../lib/catalog';
import { SUBSTATS, mainStatLabel, substatLabel, substatMeta } from '../lib/defs';
import { normalizeDisk, padSubstats } from '../lib/build';
import {
  buildExpandedOcrPartImages,
  buildOcrBackupPartImages,
  buildOcrPartImages,
  buildWholeImageVariant,
  type OcrPartImage,
} from '../lib/imagePrep';
import { recordOcrCorrection } from '../lib/ocrCorrections';
import {
  SCREEN_OCR_CROPS,
  getOcrBaseResolution,
  getOcrResolutionOptions,
  getOcrSplit,
  getScreenOcrCrops,
  hasOcrProfile,
  setOcrBaseResolution,
  setScreenOcrCrops,
  type OcrCrop,
} from '../lib/ocrLayout';
import { useToast } from '../lib/toast';
import { detectPlatform, supportsScreenShare } from '../lib/menuMode';
import { manualInputRecommended, screenShareMayBeDifficult, type RecognitionMethod } from '../lib/ocrMethods';
import { myDiskIssue } from '../lib/myDisks';
import {
  cameraErrorMessage,
  openCameraStream,
  openDisplayStream,
  screenShareErrorMessage,
  streamResolutionLabel,
} from '../lib/camera';
import { destroyPaddleOcr, getPaddleOcrService, paddleOcrRead, paddleOcrReadBoxes } from '../lib/paddleOcr';
import {
  alignSubstatValue,
  chooseLevelReading,
  chooseMainName,
  chooseMainValueText,
  chooseSlotReading,
  chooseSubReadings,
  nameReadEnough,
  readLastNumberText,
  readLevelPart,
  readNamePart,
  readNumberPart,
  readSetNamePart,
  readSlotPart,
  readStripRollHint,
  recognizeSplit,
  recognizeSplitFallback,
} from '../lib/ocrSplit';
import { normalizeOcrNumberText } from '../lib/ocrCorrect';
import { matchName } from '../lib/ocr';
import { recognizeText, substatCountIssue } from '../lib/recognition';
import { autoDetectOcrCrops } from '../lib/ocrAutoDetect';
import { inferInitialLines, maxRolls } from '../lib/hits';
import type { RecognizedDisk } from '../lib/recognition';
import type { DiskState, MainStatId, SubstatId } from '../lib/types';

type OcrWorker = {
  recognize: (img: unknown) => Promise<{ data?: { text?: string } }>;
  setParameters?: (params: Record<string, string>) => Promise<unknown>;
  terminate: () => Promise<void>;
};
type CreateWorker = (lang: string, oem?: number, options?: Record<string, unknown>) => Promise<OcrWorker>;
export type OcrMethod = 'choice' | RecognitionMethod;
type RecognitionSource = 'camera' | 'screen';
export type OcrApplyExtra = {
  name: string | null;
  values?: Partial<Record<SubstatId, number>>;
  source?: 'camera' | 'screen' | 'manual';
};

/** OCR 원문과 사용자가 고친 값을 비교하려고 남기는 기록. */
interface OcrEditTrace {
  autoDisk: DiskState;
  set: { raw: string; exact: boolean };
  slot: { raw: string; exact: boolean };
  level: { raw: string; exact: boolean };
  main: { raw: string; exact: boolean };
  subs: {
    nameRaw: string;
    nameExact: boolean;
    nameAutoId: SubstatId | null;
    valueRaw: string;
    valueExact: boolean;
    valueAutoRolls: number | null;
  }[];
}

const LEVEL_OPTIONS = [0, 3, 6, 9, 12, 15];
/** 정확도 우선(프리셋·마이 디스크) 캡처 한도. 원본보다 조금 크게 잡아 여유를 둔다. */
const CAPTURE_MAX_WIDTH = 4096;
/** 강화확률은 원본 화질 그대로 쓴다(4K 화면까지). */
const CAPTURE_MAX_WIDTH_FAST = 3840;
/** APK 정확도 우선: 전체 사진 판독 대기(60초)와 한글 보조 판독 대기(20초). */
const NATIVE_ACCURACY_LIMIT = 60000;
const NATIVE_KOREAN_LIMIT = 20000;
/** APK 정확도 우선: 전체 사진 전처리 변형을 만들 때의 가로 한도. */
const NATIVE_WHOLE_VARIANT_MAX_WIDTH = 2560;
/** 자동 인식용 프레임 샘플 크기. 64×36 회색조면 글자 몇 줄만 바뀌어도 차이를 찾는다. */
const FRAME_SAMPLE_W = 64;
const FRAME_SAMPLE_H = 36;
/** 화면이 오래 그대로일 때 한 번만 알리는 문구. 읽기 결과는 덮지 않는다. */
const IDLE_SCREEN_WARN = '화면이 15초 이상 바뀌지 않습니다. 창이 바뀌었으면 공유를 다시 시작하세요.';

function nearestLevel(value: number): number {
  return LEVEL_OPTIONS.reduce(
    (best, next) => (Math.abs(next - value) < Math.abs(best - value) ? next : best),
    LEVEL_OPTIONS[0],
  );
}

let sharedWorker: OcrWorker | null = null;
let workerPromise: Promise<OcrWorker> | null = null;
// 이름 보조 판독용 한글 Tesseract 작업자. 정밀 읽기에서만 쓴다.
let sharedKoreanWorker: OcrWorker | null = null;
let koreanWorkerPromise: Promise<OcrWorker> | null = null;
let workerGeneration = 0;

/** 앱에 들어 있는 OCR 파일만 쓴다. 네트워크를 쓰지 않는다. */
async function createWorkerInstance(): Promise<OcrWorker> {
  const localBase = new URL('./ocr/', document.baseURI);
  const langPath = localBase.href.replace(/\/$/, '');
  const workerPath = new URL('worker.min.js', localBase).href;
  const options = {
    workerPath,
    langPath,
    corePath: langPath,
    workerBlobURL: false,
  };
  let worker: OcrWorker;
  try {
    const mod = (await import(/* @vite-ignore */ new URL('tesseract.esm.min.js', localBase).href)) as {
      createWorker?: CreateWorker;
      default?: { createWorker?: CreateWorker };
    };
    const fn = mod.createWorker ?? mod.default?.createWorker;
    if (!fn) throw new Error('앱의 읽기 파일을 찾지 못했습니다.');
    // 숫자만 읽으므로 영어 모델이면 충분하다. 한글 모델 6.7MB를 받지 않는다.
    worker = await fn('eng', 1, options);
  } catch (error) {
    // 예전에는 CDN에서 받아 왔지만, 이제는 앱 파일만 쓴다.
    throw new Error(`앱의 읽기 파일을 읽지 못했습니다. 앱을 다시 설치해 주세요. (${(error as Error).message})`);
  }
  try {
    await worker.setParameters?.({
      tessedit_pageseg_mode: '4',
      tessedit_ocr_engine_mode: '1',
      preserve_interword_spaces: '1',
      user_defined_dpi: '1200',
      // 숫자·부호만 허용해 잡음을 줄인다.
      tessedit_char_whitelist: '0123456789.%+ ',
    });
  } catch {
    // 버전에 따라 지원하지 않을 수 있다.
  }
  return worker;
}

/** 한글 이름 보조 판독기. 앱에 들어 있는 kor.traineddata.gz만 쓴다. */
async function createKoreanWorkerInstance(): Promise<OcrWorker> {
  const localBase = new URL('./ocr/', document.baseURI);
  const langPath = localBase.href.replace(/\/$/, '');
  const workerPath = new URL('worker.min.js', localBase).href;
  const options = {
    workerPath,
    langPath,
    corePath: langPath,
    workerBlobURL: false,
  };
  const mod = (await import(/* @vite-ignore */ new URL('tesseract.esm.min.js', localBase).href)) as {
    createWorker?: CreateWorker;
    default?: { createWorker?: CreateWorker };
  };
  const fn = mod.createWorker ?? mod.default?.createWorker;
  if (!fn) throw new Error('앱의 한글 읽기 파일을 찾지 못했습니다.');
  const worker = await fn('kor', 1, options);
  try {
    await worker.setParameters?.({
      tessedit_pageseg_mode: '7',
      preserve_interword_spaces: '1',
      user_defined_dpi: '1200',
    });
  } catch {
    // 버전에 따라 지원하지 않을 수 있다.
  }
  return worker;
}

async function getKoreanWorker(): Promise<OcrWorker> {
  if (sharedKoreanWorker) return sharedKoreanWorker;
  if (!koreanWorkerPromise) {
    const generation = workerGeneration;
    const pending = createKoreanWorkerInstance()
      .then(async (worker) => {
        if (workerGeneration !== generation) {
          await worker.terminate().catch(() => undefined);
          throw new Error('읽기 준비를 취소했습니다.');
        }
        sharedKoreanWorker = worker;
        return worker;
      })
      .finally(() => {
        if (koreanWorkerPromise === pending) koreanWorkerPromise = null;
      });
    koreanWorkerPromise = pending;
  }
  const current = koreanWorkerPromise;
  if (!current) return getKoreanWorker();
  return current;
}

async function getWorker(): Promise<OcrWorker> {
  if (sharedWorker) return sharedWorker;
  if (!workerPromise) {
    const generation = workerGeneration;
    const pending = createWorkerInstance()
      .then(async (worker) => {
        if (workerGeneration !== generation) {
          await worker.terminate().catch(() => undefined);
          throw new Error('읽기 준비를 취소했습니다.');
        }
        sharedWorker = worker;
        return worker;
      })
      .finally(() => {
        if (workerPromise === pending) workerPromise = null;
      });
    workerPromise = pending;
  }
  const current = workerPromise;
  if (!current) return getWorker();
  return current;
}

/** 멈춘 Tesseract 작업을 끊고 다음 읽기가 새 작업으로 시작하게 한다. */
async function resetWorker(): Promise<void> {
  workerGeneration += 1;
  const workers = [sharedWorker, sharedKoreanWorker];
  sharedWorker = null;
  workerPromise = null;
  sharedKoreanWorker = null;
  koreanWorkerPromise = null;
  await Promise.allSettled(workers.map((worker) => worker?.terminate()));
}

/**
 * OCR 엔진을 미리 준비한다. 강화확률 탭처럼 읽을 화면을 먼저 아는 곳에서 불러
 * 첫 읽기 대기 시간을 줄인다. 실패하면 다음 읽기에서 다시 시도한다.
 */
/**
 * 프레임을 캡처한다. 좌표 부분만 잘라 읽으므로 원본 화질 그대로 쓰는 편이 정확하다.
 * 너무 큰 화면(4K 초과)만 maxWidth로 줄인다.
 */
let captureCanvas: HTMLCanvasElement | null = null;

function frameFromVideo(video: HTMLVideoElement, maxWidth = CAPTURE_MAX_WIDTH): string {
  const sourceW = video.videoWidth || 1280;
  const sourceH = video.videoHeight || 720;
  const scale = Math.min(1, maxWidth / Math.max(1, sourceW));
  const w = Math.max(1, Math.round(sourceW * scale));
  const h = Math.max(1, Math.round(sourceH * scale));
  // 자동 인식은 1초마다 캡처한다. 캔버스를 다시 만들지 않고 재사용한다.
  const canvas = (captureCanvas ??= document.createElement('canvas'));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('화면을 이미지로 바꾸지 못했습니다.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(video, 0, 0, w, h);
  // PNG는 4K 사진에서 수 MB가 된다. OCR에는 0.95 JPEG로 충분하다.
  return canvas.toDataURL('image/jpeg', 0.95);
}

/** 자동 인식용 초소형 프레임 샘플. 화면이 바뀐 징후만 싸게 확인한다. */
function frameSample(video: HTMLVideoElement): number[] {
  const canvas = document.createElement('canvas');
  const w = FRAME_SAMPLE_W;
  const h = FRAME_SAMPLE_H;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    out.push(Math.round(gray / 16));
  }
  return out;
}

/**
 * 두 프레임 샘플이 같은 화면인지 본다. 잡음(한 칸 차이 몇 개)은 무시하고,
 * 서로 다른 디스크 화면처럼 글자가 바뀌면 다르다고 본다.
 * 디스크 샘플 21장의 모든 쌍(210쌍) 실측: 가장 비슷한 쌍도 평균 차이 0.046, 바뀐 칸 84개.
 */
function isSameFrame(a: number[], b: number[]): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let sum = 0;
  let changed = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = Math.abs(a[i] - b[i]);
    sum += diff;
    if (diff >= 1) changed += 1;
  }
  return sum / a.length < 0.035 && changed < 28;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('이미지를 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('이미지를 열지 못했습니다.'));
    image.src = dataUrl;
  });
}

function diskFromRecognition(rec: RecognizedDisk, slot: number, substatsOnly = false): DiskState {
  const substats = rec.substats.map((s) => ({ id: s.id, rolls: s.rolls }));
  // 확률만 구하기는 번호·주옵션을 읽지 않는다. 부옵션 10종과 겹치지 않는 6번 주옵션을
  // 자리 채움으로 써서, HP처럼 주옵션과 같은 이름의 부옵션이 버려지지 않게 한다.
  const targetSlot = substatsOnly ? 6 : rec.slot ?? slot;
  const level = nearestLevel(Math.max(0, Math.min(15, rec.level ?? 0)));
  const disk = normalizeDisk(
    {
      slot: targetSlot,
      mainStat: substatsOnly ? undefined : rec.mainStat ?? undefined,
      level,
      initialLines: substats.length >= 4 ? 4 : 3,
      setId: substatsOnly ? null : rec.setId ?? rec.disk?.setId ?? null,
      substats,
    },
    targetSlot,
    // OCR 결과는 롤 합계를 임의로 5로 깎지 않는다. 잘못 읽은 6회를 저장 전에 잡는다.
    { clampTotalRolls: false },
  );
  return { ...disk, level };
}

function valuesForDisk(disk: DiskState): Partial<Record<SubstatId, number>> {
  return Object.fromEntries(
    disk.substats.map((s) => [
      s.id,
      Math.round(substatMeta(s.id).roll * (s.rolls + 1) * 10) / 10,
    ]),
  ) as Partial<Record<SubstatId, number>>;
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5h3l1.5-2h7L17 8.5h3v10H4z" />
      <circle cx="12" cy="13.5" r="3.2" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="9" cy="9.5" r="1.5" />
      <path d="m5 17 4.5-4 3 2.5 2.5-2L19 17" />
    </svg>
  );
}

function ScreenIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M9 20h6M12 16.5V20" />
    </svg>
  );
}

function TextIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

export const OCR_METHODS: {
  id: Exclude<OcrMethod, 'choice'>;
  title: string;
  desc: string;
  Icon: React.ComponentType;
}[] = [
  {
    id: 'camera',
    title: '카메라로 읽기',
    desc: '게임 화면을 비춥니다',
    Icon: CameraIcon,
  },
  {
    id: 'file',
    title: '사진 업로드',
    desc: '사진·스크린샷을 고릅니다',
    Icon: ImageIcon,
  },
  {
    id: 'screen',
    title: '화면 공유',
    desc: 'PC 화면을 읽습니다',
    Icon: ScreenIcon,
  },
  {
    id: 'manual',
    title: '직접 입력',
    desc: '디스크 정보를 손으로 고릅니다',
    Icon: TextIcon,
  },
];

/** 읽기 방식 선택 카드. 강화도우미에서도 같은 카드를 쓴다. */
export function ReadMethodGrid({
  onPick,
  methods,
}: {
  onPick: (id: Exclude<OcrMethod, 'choice'>) => void;
  methods?: RecognitionMethod[];
}) {
  const visible = methods ?? (['file', 'screen', 'camera'] as const);
  const difficult = screenShareMayBeDifficult();
  // 목록 순서는 탭·플랫폼이 정한 순서를 따른다.
  const ordered = visible
    .map((id) => OCR_METHODS.find((m) => m.id === id))
    .filter((m): m is (typeof OCR_METHODS)[number] => !!m);
  return (
    <div className="ocr-method-grid">
      {ordered.map(({ id, title, desc, Icon }) => (
        <button key={id} type="button" className="ocr-method" onClick={() => onPick(id)}>
          <span className="ocr-method-icon">
            <Icon />
          </span>
          <span className="ocr-method-copy">
            <b>
              {title}
              {id === 'screen' && difficult ? (
                <span className="ocr-recommended ocr-caution">사용이 어려울 수 있음</span>
              ) : id === 'screen' ? (
                <span className="ocr-recommended">추천</span>
              ) : null}
            </b>
            <span>{desc}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** 미리보기 위에 인식 영역을 점선으로 표시한다. */
function CropOverlay({ crops }: { crops: OcrCrop[] }) {
  // 주옵션·부옵션은 이름(왼쪽)과 수치(오른쪽)로 나뒀다. 나누는 선을 같이 보여 준다.
  const split = getOcrSplit();
  return (
    <div className="crop-overlay" aria-hidden="true">
      {crops.map((crop) => {
        const share =
          crop.id === 'mainName' ? split.mainShare : crop.id.startsWith('sub') ? split.subShare : null;
        return (
          <div
            key={crop.id}
            className="crop-box"
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.w * 100}%`,
              height: `${crop.h * 100}%`,
            }}
          >
            <span className="crop-label">{crop.label}</span>
            {share != null ? <span className="crop-split" style={{ left: `${share * 100}%` }} /> : null}
          </div>
        );
      })}
    </div>
  );
}

const isNativePlatform =
  typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();

export default function DiskOcrDialog({
  open,
  slot,
  onClose,
  onApply,
  onSaveMyDisk,
  autoScan: autoScanProp,
  onAutoScanChange,
  applyLabel,
  hideApply,
  renderAnalysis,
  initialMethod,
  showAutoScan = false,
  levelChangeOnly = false,
  myDiskActions = false,
  onGoCompare,
  onNextDisk,
  forceLevel,
  onRecognition,
  accuracyMode = false,
  mainStatOnly = false,
  substatsOnly = false,
  methods,
  captureMaxWidth,
  offlineOcr,
}: {
  open: boolean;
  slot: number;
  onClose: () => void;
  onApply: (disk: DiskState, extra: OcrApplyExtra) => void;
  onSaveMyDisk?: (disk: DiskState, extra: OcrApplyExtra) => string | null | void;
  autoScan?: boolean;
  onAutoScanChange?: (value: boolean) => void;
  applyLabel?: string;
  /** 마이 디스크처럼 적용할 곳이 없을 때 적용 토글을 숨긴다. */
  hideApply?: boolean;
  renderAnalysis?: (disk: DiskState) => React.ReactNode;
  /** 강화도우미에서 고른 방식으로 바로 시작한다. */
  initialMethod?: Exclude<OcrMethod, 'choice'>;
  /** 라이브 카메라·화면 공유에서 레벨 변화 자동 인식 옵션을 보여 준다. */
  showAutoScan?: boolean;
  /** 레벨 변화 감지 자동 읽기. 디스크강화 화면에서만 켠다. */
  levelChangeOnly?: boolean;
  /** 마이 디스크: +15 검증과 세 가지 저장 동작을 보여 준다. */
  myDiskActions?: boolean;
  onGoCompare?: (diskId?: string) => void;
  onNextDisk?: () => void;
  /** 프리셋은 +15로 고정한다. */
  forceLevel?: number;
  onRecognition?: (disk: DiskState) => void;
  /** 프리셋·마이디스크처럼 정확도 우선으로 읽는다. */
  accuracyMode?: boolean;
  /** 강화확률처럼 주옵션 종류만 쓰고 수치는 읽지 않는다. */
  mainStatOnly?: boolean;
  /** 확률만 구하기: 번호·세트·주옵션을 읽지 않고 레벨과 부옵션만 읽는다. */
  substatsOnly?: boolean;
  /** 읽기 방식 선택에 보여 줄 방식. 탭·플랫폼마다 다르다. */
  methods?: RecognitionMethod[];
  /**
   * 캡처 가로 한도(px). 좌표 부분만 잘라 읽으므로 화질이 높을수록 정확하다.
   * 정하지 않으면 정밀 읽기 4096, 강화확률 3840, 휴대폰(APK·작은 화면) 2560을 쓴다.
   */
  captureMaxWidth?: number;
  /** 오프라인 OCR(기존 Tesseract)만 쓴다. 켜면 PaddleOCR을 쓰지 않는다. */
  offlineOcr?: boolean;
}) {
  // 강화확률은 원본 화질 그대로 캡처한다(3840). 프리셋·마이 디스크는 한 단계 위(4096)까지 연다.
  // 휴대폰은 큰 사진을 만들면 느려지므로 2560으로 줄인다.
  const smallScreen =
    typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 820px)').matches;
  // APK는 속도보다 정확도를 먼저 보므로 캡처 폭을 최대로 쓴다. 작은 화면의 웹만 2560으로 줄인다.
  const frameWidth =
    captureMaxWidth ??
    (isNativePlatform
      ? CAPTURE_MAX_WIDTH
      : smallScreen
        ? 2560
        : mainStatOnly || substatsOnly
          ? CAPTURE_MAX_WIDTH_FAST
          : CAPTURE_MAX_WIDTH);
  const [method, setMethod] = useState<OcrMethod>('choice');
  const [helpOpen, setHelpOpen] = useState(false);
  const [fullAsk, setFullAsk] = useState(false);
  const [manualDisk, setManualDisk] = useState<DiskState | null>(null);
  const fullAskRef = useRef<{ dataUrl: string; source: RecognitionSource } | null>(null);
  const platform = detectPlatform();
  const [autoDetectBusy, setAutoDetectBusy] = useState(false);
  const [regionEdit, setRegionEdit] = useState(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const canvas = editCanvasRef.current;
      if (!drag || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dx = (e.clientX - drag.startX) / rect.width;
      const dy = (e.clientY - drag.startY) / rect.height;
      setEditCrops((prev) => {
        const next = prev.map((c, i) => (i === drag.index ? { ...c } : c));
        const c = next[drag.index];
        const o = drag.orig;
        if (drag.mode === 'move') {
          c.x = Math.max(0, Math.min(1 - c.w, o.x + dx));
          c.y = Math.max(0, Math.min(1 - c.h, o.y + dy));
        } else {
          c.w = Math.max(0.02, Math.min(1 - c.x, o.w + dx));
          c.h = Math.max(0.02, Math.min(1 - c.y, o.h + dy));
        }
        return next;
      });
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);
  const [editCrops, setEditCrops] = useState<OcrCrop[]>([]);
  const editCanvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    index: number;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    orig: OcrCrop;
  } | null>(null);
  const [text, setText] = useState('');
  const [rec, setRec] = useState<RecognizedDisk | null>(null);
  const [preview, setPreview] = useState<DiskState | null>(null);
  const [previewConfidence, setPreviewConfidence] = useState(0);
  const [previewEdited, setPreviewEdited] = useState(false);
  const [slotEdited, setSlotEdited] = useState(false);
  const [levelWasRead, setLevelWasRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [idleWarn, setIdleWarn] = useState(false);
  const [failedScans, setFailedScans] = useState(0);
  const [apply, setApply] = useState(true);
  const [save, setSave] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [captured, setCaptured] = useState<string | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [captureSources, setCaptureSources] = useState<{ id: string; name: string; kind: string; thumbnail: string | null }[]>([]);
  const [selectedCaptureSource, setSelectedCaptureSource] = useState<string | null>(null);
  const [localAuto, setLocalAuto] = useState(false);
  const [lastSource, setLastSource] = useState<RecognitionSource>('camera');
  const prevCaptureSourceRef = useRef<string | null>(null);
  const [levelChangeNote, setLevelChangeNote] = useState<string | null>(null);
  // 4옵을 3옵으로 잘못 저장하지 않게, 자동 판정이면 확인을 받는다.
  const [threeLineAssumed, setThreeLineAssumed] = useState(false);
  const [threeLineConfirmedLevel, setThreeLineConfirmedLevel] = useState<number | null>(null);
  const isElectron = !!(window as any).diskiDesktop?.isElectron;
  // 화면 공유를 실제로 쓸 수 있는지(런타임). 목록에는 항상 보여 주고, 누르면 안내한다.
  const screenShareAvailable = supportsScreenShare();
  const availableMethods: RecognitionMethod[] = methods ?? (['file', 'screen', 'camera'] as const);
  /** 이 방식이 정확도 우선인지. APK는 화면 공유만 빠르게, 나머지는 정확도 우선이다. */
  const isAccuracyFirst = (m: OcrMethod = method): boolean =>
    platform === 'native' ? m !== 'screen' : accuracyMode;
  const fileRef = useRef<HTMLInputElement>(null);
  // 첫 결과가 나오면 디스크 정보까지 자동으로 내려 준다.
  const resultRef = useRef<HTMLDivElement | null>(null);
  const scrolledRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // 카메라 권한 응답이 늦게 와도 닫힌 창이나 이전 요청의 스트림을 켜지 않는다.
  const camSeqRef = useRef(0);
  const busyRef = useRef(false);
  const captureRef = useRef<(auto?: boolean) => void>(() => undefined);
  const autoScan = autoScanProp ?? localAuto;
  const setAutoScan = onAutoScanChange ?? setLocalAuto;
  // 늦게 끝난 읽기 결과가 새 읽기나 닫힌 창을 덮어쓰지 않게 한다.
  const runSeqRef = useRef(0);
  const editTraceRef = useRef<OcrEditTrace | null>(null);
  // 자동 인식은 화면이 바뀔 때만 돌린다. 같은 화면을 1초마다 다시 읽지 않는다.
  const lastAutoSampleRef = useRef<number[] | null>(null);
  const lastAutoAtRef = useRef(0);
  const lastFrameChangeAtRef = useRef(0);
  const lastSeenSampleRef = useRef<number[] | null>(null);

  // 좌표 뽑기 도구: 마우스로 영역을 그려 1280x720 기준 좌표를 추출한다.
  const [pickMode, setPickMode] = useState(false);
  const [ocrCrops, setOcrCrops] = useState<OcrCrop[]>(() => getScreenOcrCrops());
  // 좌표 뽑기는 사용자가 잰 화면 해상도(기준 해상도)의 px로 보여 준다.
  const [ocrBase, setOcrBase] = useState(() => getOcrBaseResolution());
  const [resolutionOptions, setResolutionOptions] = useState(() => getOcrResolutionOptions());
  const [resolutionCustomOpen, setResolutionCustomOpen] = useState(false);
  const [customWidth, setCustomWidth] = useState(() => String(getOcrBaseResolution().width));
  const [customHeight, setCustomHeight] = useState(() => String(getOcrBaseResolution().height));
  const [resolutionNote, setResolutionNote] = useState<string | null>(null);
  const [pickStart, setPickStart] = useState<{ x: number; y: number } | null>(null);
  const [pickRect, setPickRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pickedCoords, setPickedCoords] = useState<{ x: number; y: number; w: number; h: number }[]>([]);
  const toast = useToast();

  /** 화질(기준 해상도)을 바꾸고 그 화질에 맞는 인식 좌표를 불러온다. */
  const applyOcrResolution = (width: number, height: number) => {
    const w = Math.round(width);
    const h = Math.round(height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 320 || h < 200) {
      toast.show('화질은 가로 320px, 세로 200px 이상이어야 합니다.');
      return;
    }
    setOcrBaseResolution(w, h);
    const next = getOcrBaseResolution();
    setOcrBase(next);
    setOcrCrops(getScreenOcrCrops());
    setResolutionOptions(getOcrResolutionOptions());
    setResolutionCustomOpen(false);
    setCustomWidth(String(next.width));
    setCustomHeight(String(next.height));
    setPickMode(false);
    setPickRect(null);
    setPickedCoords([]);
    const saved = hasOcrProfile(next.width, next.height);
    const note = saved
      ? `${next.width}×${next.height}에 저장한 인식 위치를 씁니다.`
      : `기본 비율 좌표를 ${next.width}×${next.height}에 맞춰 씁니다. 16:9 화질은 그대로 맞고, 다른 비율이면 영역 자동 찾기나 인식 위치 수정으로 맞추세요.`;
    setResolutionNote(note);
    setMessage(note);
    toast.show(`화질을 ${next.width}×${next.height}로 바꿨습니다.`);
  };

  const handleAutoDetectHere = async () => {
    if (!captured || autoDetectBusy) return;
    setAutoDetectBusy(true);
    try {
      const crops = await autoDetectOcrCrops(captured);
      if (!crops) {
        toast.show('영역을 자동으로 찾지 못했습니다. 수동으로 입력하세요.');
        setMessage('영역을 자동으로 찾지 못했습니다. 수동으로 입력하세요.');
        return;
      }
      setScreenOcrCrops(crops);
      setOcrCrops(getScreenOcrCrops());
      setOcrBase(getOcrBaseResolution());
      toast.show(`영역 ${crops.length}개를 자동으로 찾았습니다. 확인 후 사용하세요.`);
      setMessage(`영역 ${crops.length}개를 자동으로 찾았습니다. 인식을 다시 시도하세요.`);
    } catch (e) {
      toast.show(`자동 찾기에 실패했습니다: ${(e as Error).message}`);
    } finally {
      setAutoDetectBusy(false);
    }
  };

  const openRegionEdit = () => {
    if (!captured) return;
    setEditCrops(getScreenOcrCrops().map((c) => ({ ...c })));
    setRegionEdit(true);
  };

  const cancelRegionEdit = () => {
    setRegionEdit(false);
    setEditCrops([]);
  };

  const saveRegionEdit = () => {
    setScreenOcrCrops(editCrops);
    setOcrCrops(getScreenOcrCrops());
    setRegionEdit(false);
    setEditCrops([]);
    toast.show('인식 위치를 저장했습니다.');
    setMessage('인식 위치를 저장했습니다. 인식을 다시 시도하세요.');
  };

  const onEditPointerDown = (index: number, mode: 'move' | 'resize', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const canvas = editCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    dragRef.current = {
      index,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...editCrops[index] },
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onEditPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const canvas = editCanvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    setEditCrops((prev) => {
      const next = prev.map((c, i) => (i === drag.index ? { ...c } : c));
      const c = next[drag.index];
      const o = drag.orig;
      if (drag.mode === 'move') {
        c.x = Math.max(0, Math.min(1 - c.w, o.x + dx));
        c.y = Math.max(0, Math.min(1 - c.h, o.y + dy));
      } else {
        c.w = Math.max(0.02, Math.min(1 - c.x, o.w + dx));
        c.h = Math.max(0.02, Math.min(1 - c.y, o.h + dy));
      }
      return next;
    });
  };

  const onEditPointerUp = () => {
    dragRef.current = null;
  };

  /** 뽑은 좌표 오른쪽에 붙일 이름. 저장 순서와 같다. */
  const PICK_ORDER: { id: OcrCrop['id']; label: string }[] = [
    { id: 'setName', label: '디스크 이름' },
    { id: 'slot', label: '번호' },
    { id: 'level', label: '레벨' },
    { id: 'mainName', label: '주옵션' },
    { id: 'sub1', label: '부옵션 1' },
    { id: 'sub2', label: '부옵션 2' },
    { id: 'sub3', label: '부옵션 3' },
    { id: 'sub4', label: '부옵션 4' },
  ];

  /** 뽑은 좌표 8개를 지금 화질의 OCR 좌표로 저장한다. */
  const savePickedCrops = () => {
    if (pickedCoords.length !== PICK_ORDER.length) return;
    const next = getScreenOcrCrops();
    PICK_ORDER.forEach((item, index) => {
      const at = next.findIndex((crop) => crop.id === item.id);
      if (at >= 0) next[at] = { ...next[at], ...pickedCoords[index] };
      else next.push({ ...item, ...pickedCoords[index] });
    });
    setScreenOcrCrops(next);
    setOcrCrops(getScreenOcrCrops());
    setPickedCoords([]);
    setPickMode(false);
          toast.show(`이 화질(${ocrBase.width}×${ocrBase.height})의 인식 위치를 저장했습니다.`);
    setMessage('인식 위치를 저장했습니다.');
  };

  const startPick = (e: React.MouseEvent<HTMLElement>) => {
    if (!pickMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setPickStart({ x, y });
    setPickRect({ x, y, w: 0, h: 0 });
  };
  const movePick = (e: React.MouseEvent<HTMLElement>) => {
    if (!pickMode || !pickStart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setPickRect({
      x: Math.min(pickStart.x, x),
      y: Math.min(pickStart.y, y),
      w: Math.abs(x - pickStart.x),
      h: Math.abs(y - pickStart.y),
    });
  };
  const endPick = () => {
    if (!pickMode || !pickRect) return;
    if (pickRect.w > 0.01 && pickRect.h > 0.01) {
      setPickedCoords((prev) => [
        ...prev,
        {
          x: Math.round(pickRect.x * ocrBase.width),
          y: Math.round(pickRect.y * ocrBase.height),
          w: Math.round(pickRect.w * ocrBase.width),
          h: Math.round(pickRect.h * ocrBase.height),
        },
      ]);
    }
    setPickStart(null);
    setPickRect(null);
  };

  /**
   * 두 엔진을 미리 준비한다. 분업 구조에서는 이름(Paddle)과 숫자(Tesseract)를
   * 동시에 읽으므로 둘 다 미리 켜 두어야 첫 읽기가 느려지지 않는다.
   */
  const preloadEngines = () => {
    void getPaddleOcrService().then((paddle) => {
      if (paddle) setEngineReady(true);
    });
    void getWorker().catch(() => undefined);
    // 정확도 우선 모드에서 이름이 불확실할 때 쓰는 한글 보조 판독기도 미리 준비한다.
    if (isAccuracyFirst()) void getKoreanWorker().catch(() => undefined);
  };

  const stopLive = () => {
    camSeqRef.current += 1;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamOn(false);
    setIdleWarn(false);
  };

  /** 직접 입력의 첫 디스크. 마이 디스크·프리셋은 4줄(+15 고정), 강화확률은 3줄(레벨 조절). */
  const makeManualDisk = (slotNo: number): DiskState => {
    const safeSlot = Math.max(1, Math.min(6, Math.round(slotNo) || 1));
    if (substatsOnly) {
      // 확률만 구하기 직접 입력: 부옵션 10종이 모두 고를 수 있게 6번 주옵션을 자리 채움으로 쓴다.
      return padSubstats({ ...normalizeDisk(undefined, 6), level: 0, initialLines: 3 }, 3);
    }
    const base = normalizeDisk(undefined, safeSlot);
    if (mainStatOnly) {
      return padSubstats({ ...base, level: 0, initialLines: 3 }, 3);
    }
    return padSubstats({ ...base, level: 15, initialLines: 4 }, 4);
  };

  const startManual = () => {
    stopLive();
    setMethod('manual');
    setRec(null);
    setPreview(null);
    setPreviewConfidence(0);
    setPreviewEdited(true);
    setSlotEdited(true);
    setLevelWasRead(true);
    setLevelChangeNote(null);
    setThreeLineAssumed(false);
    setThreeLineConfirmedLevel(null);
    setFailedScans(0);
    setCaptured(null);
    setText('');
    setMessage(null);
    setFullAsk(false);
    fullAskRef.current = null;
    const next = makeManualDisk(slot);
    setManualDisk(next);
    onRecognition?.(next);
  };

  /** 사진 업로드가 영역만으로 읽지 못했을 때 전체 분석을 물어본다. */
  const askFullAnalysis = (dataUrl: string, source: RecognitionSource) => {
    fullAskRef.current = { dataUrl, source };
    setFullAsk(true);
  };

  const isWeakRecognition = (recognized: RecognizedDisk): boolean =>
    !recognized.detected || !recognized.disk || recognized.substats.length < 2;

  useEffect(() => {
    runSeqRef.current += 1;
    busyRef.current = false;
    if (!open) {
      stopLive();
      return;
    }
    const nextMethod: OcrMethod =
      initialMethod && (availableMethods as string[]).includes(initialMethod) ? initialMethod : 'choice';
    setMethod(nextMethod);
    setManualDisk(nextMethod === 'manual' ? makeManualDisk(slot) : null);
    setHelpOpen(false);
    setFullAsk(false);
    fullAskRef.current = null;
    setText('');
    setRec(null);
    setPreview(null);
    setPreviewConfidence(0);
    setPreviewEdited(false);
    setSlotEdited(false);
    setLevelWasRead(false);
    setLevelChangeNote(null);
    setThreeLineAssumed(false);
    setThreeLineConfirmedLevel(null);
    setBusy(false);
    setMessage(null);
    setFailedScans(0);
    editTraceRef.current = null;
    setApply(true);
    setSave(true);
    setCaptured(null);
    setOcrCrops(getScreenOcrCrops());
    setOcrBase(getOcrBaseResolution());
    scrolledRef.current = false;
    lastAutoSampleRef.current = null;
    lastAutoAtRef.current = 0;
    lastFrameChangeAtRef.current = 0;
    lastSeenSampleRef.current = null;
    setIdleWarn(false);
    stopLive();
    // 창을 열면 바로 엔진을 준비해 첫 읽기를 빠르게 한다.
    preloadEngines();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slot, initialMethod]);

  useEffect(() => {
    if (!preview || scrolledRef.current) return;
    scrolledRef.current = true;
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }, [preview]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!open || !showAutoScan || !levelChangeOnly || (method !== 'camera' && method !== 'screen') || !camOn || !autoScan) return;
    const tick = () => {
      if (method === 'screen' && videoRef.current && videoRef.current.videoWidth > 0) {
        const sample = frameSample(videoRef.current);
        const prev = lastSeenSampleRef.current;
        if (!prev || !isSameFrame(prev, sample)) {
          lastFrameChangeAtRef.current = Date.now();
          setIdleWarn(false);
        }
        lastSeenSampleRef.current = sample;
        // 15초 이상 화면이 그대로면 창이 바뀌었을 수 있다. 읽기 결과 문구는 덮지 않고 따로 보여 준다.
        if (lastFrameChangeAtRef.current > 0 && Date.now() - lastFrameChangeAtRef.current > 15000) {
          setIdleWarn(true);
        }
      }
      if (!busyRef.current) captureRef.current(true);
    };
    // 공유를 시작하자마자 한 번 읽고, 강화확률은 화면 변화 감지가 늦으면 결과도 늦다. 짧게 본다.
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [open, showAutoScan, levelChangeOnly, method, camOn, autoScan]);

  // 캡처할 창/화면이 바뀌면 공유를 중지하고 다시 시작한다.
  useEffect(() => {
    if (!open || method !== 'screen' || !camOn) {
      prevCaptureSourceRef.current = selectedCaptureSource;
      return;
    }
    if (prevCaptureSourceRef.current !== null && prevCaptureSourceRef.current !== selectedCaptureSource) {
      void (async () => {
        stopLive();
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        await startScreenShare();
      })();
    }
    prevCaptureSourceRef.current = selectedCaptureSource;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCaptureSource, open, method, camOn]);

  const startCamera = async () => {
    stopLive();
    const seq = camSeqRef.current;
    setMethod('camera');
    // 카메라를 맞추는 동안 두 엔진을 미리 읽는다.
    preloadEngines();
    // 카메라 화면(video)이 먼저 렌더링된 뒤 스트림을 붙인다.
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('이 기기에서는 카메라를 쓸 수 없습니다. 이미지 파일을 사용하세요.');
      }
      // 4K를 먼저 request하되 exact로 강제하지 않는다. 기기가 거절하면
      // 1080p → 720p → 해상도 미지정 → 기본 카메라 순서로 내려가서 연다.
      const { stream, fallback } = await openCameraStream(navigator.mediaDevices);
      if (camSeqRef.current !== seq) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
      if (camSeqRef.current !== seq) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      setCamOn(true);
      const resolution = streamResolutionLabel(stream);
      setMessage(
        fallback && resolution
          ? `카메라를 켰습니다(${resolution}). 안내선 안에 디스크 상세 정보를 맞추세요.`
          : '안내선 안에 디스크 상세 정보를 맞추세요.',
      );
    } catch (e) {
      stopLive();
      setMessage(cameraErrorMessage(e));
    }
  };

  // 강화도우미에서 '카메라로 읽기'를 골랐으면 카메라를 바로 켠다.
  useEffect(() => {
    if (!open || initialMethod !== 'camera') return;
    void startCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMethod]);

  const applyRecognition = (
    recognized: RecognizedDisk,
    force = false,
    auto = false,
    trace: OcrEditTrace | null = null,
  ) => {
    const levelRead = !recognized.warnings.some((w) => w.includes('레벨 미확인'));
    const newConfidence = recognized.confidence.overall;
    if (!force && preview) {
      if (previewEdited) {
        setMessage('직접 고친 값을 유지합니다. 다시 읽으려면 정밀하게 다시 읽기를 누르세요.');
        return;
      }
      if (!auto && newConfidence <= previewConfidence + 0.005) {
        setMessage('정확도가 더 높지 않아 지금 값을 유지합니다.');
        return;
      }
    }
    const base = diskFromRecognition(recognized, slot, substatsOnly);
    let next: DiskState = forceLevel != null ? { ...base, level: forceLevel } : base;
    const totalRolls = next.substats.reduce((sum, s) => sum + s.rolls, 0);
    // 4줄일 때 강화 횟수로 3옵/4옵을 가른다. 4옵인데 강화 1회를 못 읽으면
    // 3옵처럼 보이므로, 자동으로 3옵이 되면 저장 전에 확인을 받는다.
    let assumedThreeLine = false;
    const inferred = inferInitialLines(next.level, next.substats.length, totalRolls);
    if (inferred === 3 && next.initialLines === 4) {
      next = { ...next, initialLines: 3 };
      assumedThreeLine = true;
    } else if (inferred === 4 && next.initialLines === 3) {
      next = { ...next, initialLines: 4 };
    }
    setThreeLineAssumed(assumedThreeLine);
    if (!assumedThreeLine) setThreeLineConfirmedLevel(null);
    // 같은 디스크인지 확인한다. 디스크가 바뀌었으면 레벨이 낮아도 새 디스크로 받아들인다.
    const sameDisk = preview
      ? next.slot === preview.slot &&
        next.mainStat === preview.mainStat &&
        (!next.setId || !preview.setId || next.setId === preview.setId)
      : false;
    // 강화확률 자동 인식: 15레벨이면 더 진행하지 않는다.
    if (auto && next.level === 15 && (!preview || preview.level === 15)) {
      setMessage('15레벨입니다. 강화가 끝났습니다.');
      return;
    }
    // 자동 인식 모드: 레벨이 오르지 않았거나 같은 레벨이면 건너뛴다.
    if (auto && preview && !force && sameDisk && next.level <= preview.level) {
      setMessage(`현재 +${preview.level}. 강화하면 자동으로 다시 읽습니다.`);
      return;
    }
    // 자동 인식에서 같은 디스크의 레벨이 올랐으면 부옵션만 갱신한다 (세트·번호·주옵션 유지).
    if (auto && preview && !force && sameDisk && next.level > preview.level) {
      next = { ...preview, level: next.level, substats: next.substats, initialLines: next.initialLines };
    }
    // 레벨 숫자가 정확히 읽혔고 이전보다 올랐을 때만 부옵션 변화를 비교한다.
    let changeText = '';
    if (preview && sameDisk && levelRead && next.level > preview.level) {
      const changes: string[] = [];
      for (const sub of next.substats) {
        const prev = preview.substats.find((s) => s.id === sub.id);
        if (!prev) changes.push(`${substatLabel(sub.id)} 추가`);
        else if (sub.rolls > prev.rolls) changes.push(`${substatLabel(sub.id)} +${sub.rolls - prev.rolls}롤`);
      }
      changeText = changes.length ? changes.join(', ') : '변화 없음';
      setLevelChangeNote(`+${preview.level} → +${next.level} · ${changeText}`);
    }
    if (myDiskActions && !levelRead && totalRolls >= 4 && next.substats.length >= 4 && next.level !== 15) {
      next = { ...next, level: 15 };
    }
    const countIssue = substatCountIssue(next.level, next.substats.length);
    const nextFailures = countIssue || !recognized.detected ? failedScans + 1 : 0;
    setFailedScans(nextFailures);
    editTraceRef.current = trace;
    setRec(recognized);
    setPreview(next);
    setPreviewConfidence(newConfidence);
    setPreviewEdited(false);
    setSlotEdited(false);
    setLevelWasRead(levelRead);
    const levelHint =
      myDiskActions && !levelRead && totalRolls >= 4
        ? ' 레벨을 읽지 못해 +15로 추정했습니다. 다르면 고치세요.'
        : '';
    const retryHint =
      nextFailures >= 2 && (method === 'camera' || method === 'file')
        ? ' 계속 실패하면 밝은 곳에서 다시 찍거나 이미지 파일을 골라 주세요.'
        : '';
    const changeHint = changeText ? ` 레벨 +${next.level} · ${changeText}.` : '';
    setMessage(
      countIssue
        ? `${countIssue}${retryHint}`
        : recognized.detected
          ? `읽었습니다.${changeHint}${levelHint}${
              assumedThreeLine
                ? ` 강화 ${totalRolls}회라 3옵으로 봤습니다. 4옵이면 첫 부옵션 줄 수를 4줄로 바꾸세요.`
                : ''
            }`
          : `값을 확실히 읽지 못했습니다. 사진과 비교해 주세요.${changeHint}${levelHint}${retryHint}${
              assumedThreeLine ? ` 강화 ${totalRolls}회라 3옵으로 봤습니다.` : ''
            }`,
    );
    if (!countIssue) onRecognition?.(next);
  };

  const runImage = async (
    dataUrl: string,
    source: RecognitionSource,
    force = false,
    precise = isAccuracyFirst(),
    auto = false,
    wholeImage = false,
    askFullOnFail = false,
    wholeSource: RecognitionSource = source,
  ): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    const runId = runSeqRef.current + 1;
    runSeqRef.current = runId;
    // 첫 읽기는 모델을 내려받는다. 그 시간을 OCR 시간 초과로 오해하지 않는다.
    const enginesWereReady = engineReady;
    setBusy(true);
    setCaptured(dataUrl);
    setLastSource(source);
    setMessage(precise ? '정밀하게 다시 읽는 중…' : '읽는 중…');
    try {
      // 전체 분석: 카메라 촬영과 사진 업로드의 '전체 분석' 확인 때만 쓴다.
      // 화면 공유와 사진 업로드의 첫 분석은 정해진 영역만 잘라 읽는다.
      if (wholeImage) {
        const TIMEOUT = '__ocr_timeout__' as const;
        const raceTimeout = async <T,>(promise: Promise<T>, ms: number): Promise<T | typeof TIMEOUT> => {
          let timer: number | undefined;
          const timeout = new Promise<typeof TIMEOUT>((resolve) => {
            timer = window.setTimeout(() => resolve(TIMEOUT), ms);
          });
          try {
            return await Promise.race([promise, timeout]);
          } finally {
            if (timer !== undefined) window.clearTimeout(timer);
          }
        };
        // APK는 속도보다 정확도를 먼저 본다. 전체 사진 판독 대기와 재판독을 넉넉히 잡는다.
        const nativeAccuracy = platform === 'native';
        const limit = nativeAccuracy ? NATIVE_ACCURACY_LIMIT : precise ? 20000 : enginesWereReady ? 6000 : 20000;
        const failSlow = async (): Promise<never> => {
          setEngineReady(false);
          await Promise.allSettled([destroyPaddleOcr(), resetWorker()]);
          throw new Error(
            `읽기가 너무 느립니다(${Math.round(limit / 1000)}초 초과). 엔진을 다시 시작했습니다. 다시 읽어 주세요.`,
          );
        };
        const recognizeOptions = {
          source,
          fallbackDisk: null,
          layoutScore: 0.75,
          layoutDetected: true,
          ignoreMainValue: mainStatOnly || substatsOnly || forceLevel != null,
          substatsOnly,
        };
        /** 전체 사진 한 벌을 읽는다. APK는 변형·한글 보조 판독까지 모두 본 뒤 가장 좋은 결과를 고른다. */
        const readWholeOnce = async (): Promise<
          { timedOut: true } | { timedOut: false; recognized: RecognizedDisk; combined: string }
        > => {
          const worker = await getWorker();
          try {
            await worker.setParameters?.({
              tessedit_pageseg_mode: '3',
              tessedit_char_whitelist: '0123456789.%+ ',
              preserve_interword_spaces: '1',
              user_defined_dpi: '1200',
            });
          } catch {
            // 버전에 따라 지원하지 않을 수 있다.
          }
          const paddlePromise = (offlineOcr ?? false) ? Promise.resolve(null) : paddleOcrRead(dataUrl);
          const tessPromise = worker.recognize(dataUrl).then((result) => result.data?.text ?? '');
          const settled = await raceTimeout(Promise.all([paddlePromise, tessPromise]), limit);
          if (settled === TIMEOUT) return { timedOut: true };
          const [paddleReading, tessText] = settled as [Awaited<ReturnType<typeof paddleOcrRead>>, string];
          const paddleText = (offlineOcr ?? false) ? '' : (paddleReading?.text ?? '');
          let combined = [paddleText, tessText].filter(Boolean).join('\n');
          if (!combined.trim()) throw new Error('읽을 글자를 찾지 못했습니다.');
          let recognized = recognizeText(combined, recognizeOptions);

          // 웹·EXE: 지금처럼 정밀 읽기에서 이름을 거의 못 읽었을 때만 한글 Tesseract로 한 번 더 본다.
          if (!nativeAccuracy) {
            if (precise && (!recognized.disk || recognized.substats.length < 3)) {
              try {
                const korTask = (async () => {
                  const korWorker = await getKoreanWorker();
                  await korWorker.setParameters?.({
                    tessedit_pageseg_mode: '6',
                    preserve_interword_spaces: '1',
                    user_defined_dpi: '1200',
                  });
                  const result = await korWorker.recognize(dataUrl);
                  return result.data?.text ?? '';
                })();
                const korText = await raceTimeout(korTask, 5000);
                if (korText !== TIMEOUT) {
                  // 숫자·잡음 줄은 버리고 옵션 이름으로 보정되는 줄만 더한다.
                  const nameLines = korText
                    .split(/\r?\n/)
                    .map((line) => line.trim())
                    .filter((line) => line && matchName(line) != null);
                  if (nameLines.length) {
                    const retryText = `${combined}\n${nameLines.join('\n')}`;
                    const retry = recognizeText(retryText, recognizeOptions);
                    const better =
                      (retry.disk && !recognized.disk) ||
                      retry.substats.length > recognized.substats.length;
                    if (better) {
                      recognized = retry;
                      combined = retryText;
                    }
                  }
                }
              } catch {
                // 보조 판독이 실패해도 첫 결과를 그대로 쓴다.
              }
            }
            return { timedOut: false, recognized, combined };
          }

          // APK 정확도 우선: 자르지 않은 전체 사진을 여러 전처리 변형으로 한 번 더 읽는다.
          const image = await loadImage(dataUrl);
          const imgW = image.naturalWidth || 1;
          const imgH = image.naturalHeight || 1;
          const variant = (kind: 'gray' | 'sharpGray' | 'binary') =>
            buildWholeImageVariant(image, imgW, imgH, kind, NATIVE_WHOLE_VARIANT_MAX_WIDTH);
          const tessTexts: string[] = [tessText];
          let binaryUrl: string | null = null;
          for (const kind of ['gray', 'binary'] as const) {
            if (runSeqRef.current !== runId) return { timedOut: false, recognized, combined };
            const url = variant(kind);
            if (!url) continue;
            if (kind === 'binary') binaryUrl = url;
            const more = await raceTimeout(worker.recognize(url).then((result) => result.data?.text ?? ''), limit);
            if (more !== TIMEOUT) tessTexts.push(more);
          }
          let paddleExtra = '';
          if (runSeqRef.current === runId) {
            const sharpUrl = variant('sharpGray');
            if (sharpUrl && !(offlineOcr ?? false)) {
              const extra = await raceTimeout(paddleOcrRead(sharpUrl), limit);
              if (extra !== TIMEOUT && extra?.text) paddleExtra = extra.text;
            }
          }
          // 한글 Tesseract 보조 판독: 이름 줄을 모두 더해 이름 후보를 넓힌다.
          let korNameLines: string[] = [];
          try {
            const korTask = (async () => {
              const korWorker = await getKoreanWorker();
              await korWorker.setParameters?.({
                tessedit_pageseg_mode: '6',
                preserve_interword_spaces: '1',
                user_defined_dpi: '1200',
              });
              const result = await korWorker.recognize(binaryUrl ?? dataUrl);
              return result.data?.text ?? '';
            })();
            const korText = await raceTimeout(korTask, NATIVE_KOREAN_LIMIT);
            if (korText !== TIMEOUT) {
              korNameLines = korText
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter((line) => line && matchName(line) != null);
            }
          } catch {
            // 보조 판독이 실패해도 주 판독 결과로 계속한다.
          }
          // 판독 조합마다 결과를 만들고, 디스크로 더 잘 맞는 결과를 고른다.
          const scoreReading = (r: RecognizedDisk): number =>
            (r.disk ? 4 : 0) +
            r.substats.length * 1.5 +
            (r.setId ? 1 : 0) +
            (r.mainStat ? 0.8 : 0) +
            r.confidence.overall * 2 -
            r.warnings.length * 0.03;
          let best = { recognized, combined };
          let bestScore = scoreReading(recognized);
          const consider = (text: string) => {
            const candidate = text.trim();
            if (!candidate) return;
            const next = recognizeText(candidate, recognizeOptions);
            const score = scoreReading(next);
            if (score > bestScore) {
              best = { recognized: next, combined: candidate };
              bestScore = score;
            }
          };
          const korBlock = korNameLines.join('\n');
          for (let i = 0; i < tessTexts.length; i += 1) {
            const t = tessTexts[i];
            if (i > 0) consider([paddleText, t].filter(Boolean).join('\n'));
            if (paddleExtra || korBlock) consider([paddleText, paddleExtra, t, korBlock].filter(Boolean).join('\n'));
            if (korBlock) consider([paddleText, paddleExtra, t].filter(Boolean).join('\n'));
          }
          return { timedOut: false, ...best };
        };

        let whole = await readWholeOnce();
        if (runSeqRef.current !== runId) return false;
        if (whole.timedOut) {
          // APK는 엔진을 새로 시작해 한 번 더 읽는다. 웹·EXE는 지금처럼 바로 안내한다.
          if (!nativeAccuracy) return failSlow();
          setEngineReady(false);
          await Promise.allSettled([destroyPaddleOcr(), resetWorker()]);
          whole = await readWholeOnce();
          if (runSeqRef.current !== runId) return false;
          if (whole.timedOut) return failSlow();
        }
        setText(whole.combined);
        if (precise || enginesWereReady) setEngineReady(true);
        applyRecognition(whole.recognized, force, auto, null);
        return true;
      }

      const image = await loadImage(dataUrl);
      const built = buildOcrPartImages(image, image.naturalWidth, image.naturalHeight, precise, offlineOcr ?? false);
      if (built.length === 0) throw new Error('인식할 이미지를 만들지 못했습니다.');
      // 주옵션 수치가 필요 없는 경우는 오른쪽 영역을 읽지 않는다.
      // 강화확률은 종류만, 프리셋은 +15 고정값을 쓴다.
      const skipMainValue = mainStatOnly || substatsOnly || forceLevel != null;
      const partImages = built.filter((part) => {
        if (skipMainValue && part.id === 'mainName:value') return false;
        if (substatsOnly) {
          // 확률만 구하기: 레벨과 부옵션 영역만 읽는다.
          const cropId = part.id.split(':')[0];
          return cropId === 'level' || /^sub[1-4]$/.test(cropId);
        }
        return true;
      });

      const TIMEOUT = '__ocr_timeout__' as const;
      const raceTimeout = async <T,>(promise: Promise<T>, ms: number): Promise<T | typeof TIMEOUT> => {
        let timer: number | undefined;
        const timeout = new Promise<typeof TIMEOUT>((resolve) => {
          timer = window.setTimeout(() => resolve(TIMEOUT), ms);
        });
        try {
          return await Promise.race([promise, timeout]);
        } finally {
          if (timer !== undefined) window.clearTimeout(timer);
        }
      };
      // 정확도 탭(프리셋·마이디스크)은 20초 안에 끝낸다.
      // 속도 탭(강화확률)은 엔진이 준비되면 6초, 첫 실행은 모델을 읽느라 최대 20초를 준다.
      const limit = precise ? 20000 : enginesWereReady ? 6000 : 20000;
      const failSlow = async (): Promise<never> => {
        // 멈춘 엔진을 끊어 다음 읽기가 깨끗한 상태에서 시작하게 한다.
        setEngineReady(false);
        await Promise.allSettled([destroyPaddleOcr(), resetWorker()]);
        throw new Error(
          `읽기가 너무 느립니다(${Math.round(limit / 1000)}초 초과). 엔진을 다시 시작했습니다. 다시 읽어 주세요.`,
        );
      };

      // 분업: 이름(한글)은 PaddleOCR, 숫자는 Tesseract.
      const paddleTexts = new Map<string, string[]>();
      const tessTexts = new Map<string, string[]>();
      const koreanTexts = new Map<string, string[]>();
      const addText = (map: Map<string, string[]>, id: string, raw: string) => {
        const trimmed = raw.trim();
        if (!trimmed) return;
        const list = map.get(id) ?? [];
        if (!list.includes(trimmed)) list.push(trimmed);
        map.set(id, list);
      };

      // Tesseract 설정은 한 번만 바꾼다. 조각마다 부르면 대기 시간이 쌓인다.
      // 여러 조각이 동시에 시작해도 설정이 끝난 뒤에 읽는다.
      let tessSetup: Promise<void> | null = null;
      const readNumberWithTess = async (part: OcrPartImage) => {
        const worker = await getWorker();
        if (!tessSetup) {
          tessSetup = (async () => {
            try {
              // 7 = 한 줄. 숫자·소수점·%만 읽게 해 오인식을 줄인다.
              await worker.setParameters?.({
                tessedit_pageseg_mode: '7',
                tessedit_char_whitelist: '0123456789.%+- ',
              });
            } catch {
              // 버전에 따라 지원하지 않을 수 있다.
            }
          })();
        }
        await tessSetup;
        // 변형마다 같은 수치를 내는지 투표로 센다(같은 글자가 겹쳐도 개수를 센다).
        const votes = new Map<string, number>();
        for (let vi = 0; vi < part.variantCount; vi += 1) {
          if (runSeqRef.current !== runId) return;
          const variant = part.variantAt(vi);
          if (!variant) continue;
          const result = await worker.recognize(variant);
          const raw = result.data?.text ?? '';
          addText(tessTexts, part.id, raw);
          const trimmed = raw.trim();
          const key = trimmed ? normalizeOcrNumberText(trimmed) || trimmed : '';
          if (!key) continue;
          votes.set(key, (votes.get(key) ?? 0) + 1);
          if (!precise) return;
          if (vi + 1 >= part.variantCount) continue;
          // 두 변형이 같은 수치를 냈으면 나머지 변형은 건너뛴다.
          if (Math.max(...votes.values()) >= 2) {
            // 한 자리 숫자(9/8 등)는 변형마다 다르게 읽기 쉽고, 숫자가 아닌 글자도 버린다.
            // 정밀 모드에서는 수치 조각의 남은 변형을 끝까지 읽어 후보를 갈라 본다.
            const ambiguous = part.id.endsWith(':value') && (!readNumberPart(trimmed) || /^\d$/.test(trimmed));
            if (!ambiguous) return;
          }
        }
      };
      /** 이 조각을 다음 변형에서도 더 읽어야 하는지 판단한다. */
      const needsMoreVariants = (part: OcrPartImage, texts: string[], vi: number): boolean => {
        if (vi + 1 >= part.variantCount) return false;
        if (part.kind === 'full') {
          // 정밀 읽기에서는 세트 이름이 카탈로그와 맞을 때까지 변형을 더 본다.
          if (part.id === 'setName:full' && precise) {
            return !texts.some((text) => readSetNamePart(text) != null);
          }
          return texts.length === 0;
        }
        if (part.kind === 'value') {
          // 수치 보조 조각: 두 번째 변형까지 숫자로 읽히면 멈춘다(같은 글자가 겹쳐도 개수를 센다).
          if (texts.some((text) => readNumberPart(text) != null)) return vi === 0;
          return texts.length < part.variantCount;
        }
        const nameOpts = part.cropId === 'mainName' ? { kind: 'main' as const } : { kind: 'sub' as const };
        return !nameReadEnough(texts, precise, nameOpts);
      };
      /**
       * Paddle 조각들을 변형 순서대로 한 장에 이어 붙여 한 번에 읽는다.
       * 조각마다 따로 검출·인식을 돌리면 호출 횟수만큼 느려진다.
       */
      const readPaddlePartsBatched = async (parts: OcrPartImage[]) => {
        const maxVariants = parts.reduce((max, part) => Math.max(max, part.variantCount), 0);
        let active = parts;
        for (let vi = 0; vi < maxVariants && active.length; vi += 1) {
          if (runSeqRef.current !== runId) return;
          const round: { part: OcrPartImage; dataUrl: string }[] = [];
          for (const part of active) {
            const dataUrl = part.variantAt(vi);
            if (dataUrl) round.push({ part, dataUrl });
          }
          if (!round.length) break;
          const imgs = await Promise.all(round.map((item) => loadImage(item.dataUrl)));
          if (runSeqRef.current !== runId) return;
          const gap = 12;
          const sheetW = imgs.reduce((max, img) => Math.max(max, img.naturalWidth), 1);
          const sheetH = imgs.reduce((sum, img) => sum + img.naturalHeight + gap, gap);
          const sheet = document.createElement('canvas');
          sheet.width = sheetW;
          sheet.height = Math.max(1, sheetH);
          const sctx = sheet.getContext('2d', { willReadFrequently: true });
          if (!sctx) return;
          sctx.fillStyle = '#808080';
          sctx.fillRect(0, 0, sheet.width, sheet.height);
          // 검출 모델 대신 조각마다 글자 영역(ink)에 맞춘 상자를 바로 넘긴다.
          // 검출 한 번을 아끼고, 조각마다 따로 부를 때와 같은 꽉 찬 상자를 쓴다.
          const boxes: { x: number; y: number; width: number; height: number }[] = [];
          let top = gap;
          for (let i = 0; i < imgs.length; i += 1) {
            const img = imgs[i];
            sctx.drawImage(img, 0, top);
            const w = img.naturalWidth;
            const h = img.naturalHeight;
            const ink = round[i].part.ink;
            const mx = (ink.x1 - ink.x0) * 0.04;
            const my = (ink.y1 - ink.y0) * 0.08;
            const x0 = Math.max(0, ink.x0 - mx);
            const x1 = Math.min(1, ink.x1 + mx);
            const y0 = Math.max(0, ink.y0 - my);
            const y1 = Math.min(1, ink.y1 + my);
            boxes.push({
              x: Math.round(x0 * w),
              y: Math.round(top + y0 * h),
              width: Math.max(1, Math.round((x1 - x0) * w)),
              height: Math.max(1, Math.round((y1 - y0) * h)),
            });
            top += h + gap;
          }
          const readings = await paddleOcrReadBoxes(sheet.toDataURL('image/jpeg', 0.95), boxes);
          if (runSeqRef.current !== runId) return;
          const next: OcrPartImage[] = [];
          for (let i = 0; i < round.length; i += 1) {
            const part = round[i].part;
            addText(paddleTexts, part.id, readings?.[i]?.text ?? '');
            const texts = paddleTexts.get(part.id) ?? [];
            if (needsMoreVariants(part, texts, vi)) next.push(part);
          }
          active = next;
        }
      };

      // 두 엔진을 동시에 돌린다. 영역이 작아서 금방 끝난다.
      // 보조 조각은 첫 읽기가 실패했을 때만 돌린다.
      const primaryParts = partImages;
      // 레벨이 올라 같은 디스크를 다시 읽을 때는 이름이 바뀌지 않는다.
      // 그때는 숫자만 먼저 읽고, 번호가 같으면 이름은 지난 결과를 쓴다. (빠른 읽기)
      const mayReuseNames = auto && !force && !substatsOnly && !!preview && preview.substats.length === 4;
      let reusedNames = false;
      if (mayReuseNames) {
        const numberTasks = primaryParts.filter((part) => part.engine === 'tesseract').map(readNumberWithTess);
        const settled = await raceTimeout(Promise.allSettled(numberTasks), limit);
        if (runSeqRef.current !== runId) return false;
        if (settled === TIMEOUT) return failSlow();
        // Tesseract가 'l'·'S'처럼 잘못 읽어도 1~6 중 허용 값으로 보정해 비교한다.
        const slotNumber =
          (tessTexts.get('slot:full') ?? [])
            .map((text) => readSlotPart(text)?.value ?? null)
            .find((n) => n != null) ?? null;
        if (preview && slotNumber === preview.slot) {
          const setEffect = DISC_SET_EFFECTS.find((s) => s.id === preview.setId);
          if (setEffect) addText(paddleTexts, 'setName:full', setEffect.name);
          addText(paddleTexts, 'mainName:name', mainStatLabel(preview.mainStat));
          preview.substats.forEach((sub, index) =>
            addText(paddleTexts, `sub${index + 1}:name`, substatLabel(sub.id)),
          );
          reusedNames = true;
        }
      }
      if (!reusedNames) {
        const numberTasks = primaryParts.filter((part) => part.engine === 'tesseract').map(readNumberWithTess);
        const paddleParts = primaryParts.filter((part) => part.engine === 'paddle');
        const settled = await raceTimeout(
          Promise.allSettled([
            ...(paddleParts.length ? [readPaddlePartsBatched(paddleParts)] : []),
            ...numberTasks,
          ]),
          limit,
        );
        if (runSeqRef.current !== runId) return false;
        if (settled === TIMEOUT) return failSlow();
      }

      const firstOf = (list: string[]) => list[0] ?? '';

      // 첫 읽기가 실패한 영역만 보조 조각으로 한 번 더 읽는다. 보조 조각은 그때그때 만든다.
      const backupById = new Map<string, OcrPartImage>();
      const ensureBackups = (partIds: string[]) => {
        const missing = partIds.filter((id) => !backupById.has(id));
        if (!missing.length) return;
        const built = buildOcrBackupPartImages(
          image,
          image.naturalWidth,
          image.naturalHeight,
          precise,
          missing,
          offlineOcr ?? false,
        );
        for (const part of built) backupById.set(part.id, part);
      };
      const runBackup = async (partIds: string[]) => {
        ensureBackups(partIds);
        const parts = partIds
          .map((id) => backupById.get(id))
          .filter((part): part is OcrPartImage => part != null);
        if (!parts.length) return;
        const paddleParts = parts.filter((part) => part.engine === 'paddle');
        const tasks: Promise<void>[] = [
          ...parts.filter((part) => part.engine === 'tesseract').map(readNumberWithTess),
          ...(paddleParts.length ? [readPaddlePartsBatched(paddleParts)] : []),
        ];
        await raceTimeout(Promise.allSettled(tasks), Math.min(limit, 6000));
      };

      // 디스크 이름 끝 [1]이 육각형 번호 배지보다 잘 읽힌다. 이름에 번호가 있으면 그걸 먼저 쓴다.
      const nameSlotTexts = () => {
        const out: string[] = [];
        for (const text of [
          ...(paddleTexts.get('setName:full') ?? []),
          ...(koreanTexts.get('setName:full') ?? []),
        ]) {
          const bracket = text.match(/\[\s*([1-6])\s*\]/);
          if (bracket) out.push(bracket[1]);
        }
        return out;
      };
      const slotTexts = () => {
        const fromName = nameSlotTexts();
        return fromName.length
          ? fromName
          : [...(tessTexts.get('slot:full') ?? []), ...(paddleTexts.get('slot:backup') ?? [])];
      };
      const levelTexts = () => [...(tessTexts.get('level:full') ?? []), ...(paddleTexts.get('level:backup') ?? [])];
      const rawMainNameTexts = () => [
        ...(paddleTexts.get('mainName:name') ?? []),
        ...(koreanTexts.get('mainName:name') ?? []),
      ];
      const rawMainValueTexts = () => (skipMainValue ? [] : (tessTexts.get('mainName:value') ?? []));
      const subRows = () =>
        ['sub1', 'sub2', 'sub3', 'sub4'].map((cropId) => ({
          nameTexts: [
            ...(paddleTexts.get(`${cropId}:name`) ?? []),
            ...(koreanTexts.get(`${cropId}:name`) ?? []),
          ],
          valueTexts: [
            ...(tessTexts.get(`${cropId}:value`) ?? []),
            ...(paddleTexts.get(`${cropId}:valuePaddle`) ?? []),
          ],
        }));

      // 번호·레벨 후보를 모두 모아 투표 수와 주옵션 제약으로 고른다.
      let slotChoice = chooseSlotReading(slotTexts(), {
        mainTexts: rawMainNameTexts(),
        mainValueTexts: rawMainValueTexts(),
      });
      let levelChoice = chooseLevelReading(levelTexts());
      let slotText = slotChoice?.raw ?? '';
      let levelText = levelChoice?.raw ?? '';
      if ((!substatsOnly && !slotText) || !levelText) {
        await runBackup([...(substatsOnly ? [] : ['slot:backup']), 'level:backup']);
        if (runSeqRef.current !== runId) return false;
        // Tesseract가 비어 있으면 Paddle로 같은 영역을 한 번 더 본다.
        slotChoice = chooseSlotReading(slotTexts(), {
          mainTexts: rawMainNameTexts(),
          mainValueTexts: rawMainValueTexts(),
        });
        levelChoice = chooseLevelReading(levelTexts());
        slotText = slotChoice?.raw ?? '';
        levelText = levelChoice?.raw ?? '';
      }

      // 잘못 잘린 영역 자동 보정: 실패했거나 후보가 갈린 영역만 사방으로 넓힌 크롭으로 다시 읽는다.
      const expandedDone = new Set<string>();
      const runExpanded = async (ids: string[]) => {
        const wanted = ids.filter((id) => !expandedDone.has(id));
        if (!wanted.length) return;
        for (const id of wanted) expandedDone.add(id);
        const expandedParts = buildExpandedOcrPartImages(image, image.naturalWidth, image.naturalHeight, precise, wanted, offlineOcr ?? false);
        if (!expandedParts.length) return;
        try {
          const paddleParts = expandedParts.filter((part) => part.engine === 'paddle');
          const tasks: Promise<void>[] = [
            ...expandedParts.filter((part) => part.engine === 'tesseract').map(readNumberWithTess),
            ...(paddleParts.length ? [readPaddlePartsBatched(paddleParts)] : []),
          ];
          await raceTimeout(Promise.allSettled(tasks), Math.min(limit, precise ? 5000 : 2500));
        } catch {
          // 확장 재시도가 실패해도 원래 결과로 계속한다.
        }
      };
      const distinctValues = (texts: string[], read: (text: string) => { value: number } | null) =>
        new Set(texts.map((text) => read(text)?.value).filter((value) => value != null)).size;
      const needExpanded: string[] = [];
      // 확실한 읽기가 있으면(보정된 잡음 후보만 섞였으면) 넓혀 다시 보지 않는다.
      // 예: '15'를 한 변형만 '1'로 읽어 0 후보가 섞여도 '15'가 분명하면 그대로 쓴다.
      const choiceNeedsExpanded = (choice: typeof slotChoice) =>
        !choice || (choice.uncertain && (choice.corrected || choice.alternatives.some((alt) => !alt.corrected)));
      if (!substatsOnly && choiceNeedsExpanded(slotChoice)) needExpanded.push('slot:full');
      if (choiceNeedsExpanded(levelChoice)) needExpanded.push('level:full');
      if (!substatsOnly) {
        if (!(paddleTexts.get('setName:full') ?? []).some((text) => readSetNamePart(text) != null)) {
          needExpanded.push('setName:full');
        }
        const probeSlot = slotChoice?.value ?? null;
        if (
          !rawMainNameTexts().some((text) => {
            const reading = readNamePart(text, { kind: 'main', slot: probeSlot });
            return reading != null && reading.score >= 0.82;
          })
        ) {
          needExpanded.push('mainName:name');
        }
      }
      if (!skipMainValue) {
        const valueTexts = tessTexts.get('mainName:value') ?? [];
        if (!valueTexts.some((text) => readNumberPart(text) != null) || distinctValues(valueTexts, readNumberPart) > 1) {
          needExpanded.push('mainName:value');
        }
      }
      for (let index = 0; index < 4; index += 1) {
        const cropId = `sub${index + 1}`;
        const nameTexts = paddleTexts.get(`${cropId}:name`) ?? [];
        if (
          !nameTexts.some((text) => {
            const reading = readNamePart(text, { kind: 'sub' });
            return reading != null && reading.score >= 0.82;
          })
        ) {
          needExpanded.push(`${cropId}:name`);
        }
        const valueTexts = tessTexts.get(`${cropId}:value`) ?? [];
        if (!valueTexts.some((text) => readNumberPart(text) != null) || distinctValues(valueTexts, readNumberPart) > 1) {
          needExpanded.push(`${cropId}:value`);
        }
      }
      if (needExpanded.length) {
        await runExpanded(needExpanded);
        if (runSeqRef.current !== runId) return false;
      }
      slotChoice = chooseSlotReading(slotTexts(), {
        mainTexts: rawMainNameTexts(),
        mainValueTexts: rawMainValueTexts(),
      });
      levelChoice = chooseLevelReading(levelTexts());
      slotText = slotChoice?.raw ?? slotText;
      levelText = levelChoice?.raw ?? levelText;
      let slotValue = slotChoice?.value ?? null;

      // 정밀 읽기: Paddle이 이름을 못 읽었거나 점수가 낮은 칸만 한글 Tesseract로 다시 본다.
      if (precise) {
        const needsKorean = partImages.filter((part) => {
          if (part.backup) return false;
          if (part.id === 'setName:full') {
            const texts = paddleTexts.get(part.id) ?? [];
            return !texts.some((text) => readSetNamePart(text) != null);
          }
          if (part.id === 'mainName:name' || /^sub[1-4]:name$/.test(part.id)) {
            const texts = paddleTexts.get(part.id) ?? [];
            return !texts.some((text) => {
              const reading = readNamePart(
                text,
                part.id === 'mainName:name' ? { kind: 'main', slot: slotValue } : { kind: 'sub' },
              );
              return reading != null && reading.score >= 0.82;
            });
          }
          return false;
        });
        if (needsKorean.length) {
          try {
            const korTask = (async () => {
              const korWorker = await getKoreanWorker();
              await korWorker.setParameters?.({
                tessedit_pageseg_mode: '7',
                preserve_interword_spaces: '1',
                user_defined_dpi: '1200',
              });
              for (const part of needsKorean) {
                if (runSeqRef.current !== runId) return;
                // 한글 Tesseract는 이진화 이미지를 잘 읽는다. 정밀 변형의 세 번째 장(지역 이진화)을 우선한다.
                const variant = part.variantAt(2) ?? part.variantAt(1) ?? part.variantAt(0);
                if (!variant) continue;
                const result = await korWorker.recognize(variant);
                addText(koreanTexts, part.id, result.data?.text ?? '');
              }
            })();
            await raceTimeout(korTask, Math.min(limit, 6000));
          } catch {
            // 보조 판독기가 없거나 실패해도 주 판독 결과로 계속한다.
          }
          if (runSeqRef.current !== runId) return false;
        }
      }

      // 한글 Tesseract 보조 결과까지 더한 이름으로 슬롯 후보가 갈렸을 때만 다시 고른다.
      if (!slotChoice || slotChoice.uncertain) {
        const refinedSlot = chooseSlotReading(slotTexts(), {
          mainTexts: rawMainNameTexts(),
          mainValueTexts: rawMainValueTexts(),
        });
        if (refinedSlot) {
          slotChoice = refinedSlot;
          slotText = refinedSlot.raw;
          slotValue = refinedSlot.value;
        }
      }

      // 숫자 Tesseract 결과는 허용 값(번호 1~6, 레벨 0/3/6/9/12/15)으로 보정해서 쓴다.
      const mainValueTexts = rawMainValueTexts();
      const mainChoice = chooseMainName(rawMainNameTexts(), { slot: slotValue, valueTexts: mainValueTexts });

      // 줄마다 이름 후보(여러 장·두 엔진)와 수치 후보를 함께 점수화해 가장 맞는 짝을 고른다.
      const subRowInputs = subRows();
      let chosenSubs = chooseSubReadings(subRowInputs, {
        mainStatId: mainChoice?.reading.id ?? null,
        level: levelChoice?.value ?? null,
      });
      // 고른 부옵션 롤 합계로 레벨 후보를 다시 검증하고, 그 레벨로 부옵션을 한 번 더 고른다.
      const levelRollTotal = chosenSubs.reduce((sum, row) => sum + (row.aligned?.valid ? row.aligned.rolls : 0), 0);
      const levelCount = chosenSubs.filter((row) => row.statId != null).length;
      const constrainedLevel = chooseLevelReading(levelTexts(), {
        totalRolls: levelRollTotal,
        substatCount: levelCount,
      });
      if (constrainedLevel) {
        levelChoice = constrainedLevel;
        levelText = constrainedLevel.raw;
      }
      chosenSubs = chooseSubReadings(subRowInputs, {
        mainStatId: mainChoice?.reading.id ?? null,
        level: levelChoice?.value ?? null,
      });
      const subReadings = chosenSubs.map((chosen, index) => {
        const cropId = `sub${index + 1}`;
        return {
          cropId,
          name: chosen.name,
          statId: chosen.statId,
          score: chosen.reading?.score ?? 0,
          rollHint: chosen.reading?.rollHint ?? null,
          value: chosen.value,
          rolls: null as number | null,
        };
      });

      // 한 자리 숫자나 숫자가 아닌 글자는 Tesseract가 9/8을 헷갈리기 쉽다.
      // 정밀 모드에서는 수치 조각만 Paddle로 한 번 더 읽어, 확실한 수치가 있으면 바꾼다.
      if (precise && !reusedNames) {
        const needsPaddleValue = subReadings
          .filter((row) => row.name && row.statId != null)
          .filter((row) => {
            const texts = tessTexts.get(`${row.cropId}:value`) ?? [];
            return texts.some((text) => {
              const parsed = readNumberPart(text);
              return !parsed || /^\d$/.test(text.trim());
            });
          })
          .map((row) => row.cropId);
        if (needsPaddleValue.length) {
          await runBackup(needsPaddleValue.map((cropId) => `${cropId}:valuePaddle`));
          if (runSeqRef.current !== runId) return false;
          for (const row of subReadings) {
            if (!row.name || row.statId == null) continue;
            const statId = row.statId;
            const current = readNumberPart(row.value);
            const currentCheck = alignSubstatValue(
              statId,
              current ? { ...current, text: row.value } : null,
              row.rollHint,
            );
            if (currentCheck.valid && !currentCheck.corrected) continue;
            const better = (paddleTexts.get(`${row.cropId}:valuePaddle`) ?? [])
              .map((text) => ({ text, parsed: readNumberPart(text) }))
              .find(({ text, parsed }) => {
                if (!parsed) return false;
                const check = alignSubstatValue(statId, { ...parsed, text }, row.rollHint);
                return check.valid && !check.corrected;
              });
            if (better) row.value = better.text;
          }
        }
      }

      // 수치를 못 읽었거나 숫자로 바꿀 수 없는 줄은 줄 전체를 다시 읽고, 오른쪽 끝 숫자를 쓴다('+1 9.6%' → 9.6).
      const hasValue = (row: { value: string }) => readNumberPart(row.value) != null;
      const missing = subReadings.filter((row) => row.name && !hasValue(row)).map((row) => row.cropId);
      if (missing.length) {
        await runBackup(missing.map((cropId) => `${cropId}:valueFull`));
        if (runSeqRef.current !== runId) return false;
        for (const row of subReadings) {
          if (!row.name || hasValue(row)) continue;
          const full = firstOf(tessTexts.get(`${row.cropId}:valueFull`) ?? []);
          const number = readLastNumberText(full);
          if (number) row.value = number;
        }
        // 전체 줄 백업으로도 못 읽은 줄은 확장 크롭으로 한 번 더 본다.
        const stillMissing = subReadings.filter((row) => row.name && !hasValue(row)).map((row) => row.cropId);
        if (stillMissing.length) {
          await runExpanded(stillMissing.map((cropId) => `${cropId}:valueFull`));
          if (runSeqRef.current !== runId) return false;
          for (const row of subReadings) {
            if (!row.name || hasValue(row)) continue;
            const texts = tessTexts.get(`${row.cropId}:valueFull`) ?? [];
            const candidate = texts.map((text) => readLastNumberText(text)).find((value) => value);
            if (candidate) row.value = candidate;
          }
        }
      }

      // 이름을 잘못 읽었을 수 있으면 왼쪽 조각에서 '+N'만 다시 읽는다.
      // '+1'은 '9.6%'보다 짧아서 Tesseract가 더 안정적으로 읽는다.
      const rollNeeds = reusedNames
        ? []
        : subReadings.filter((row) => {
            if (!row.name || row.statId == null) return false;
            if (row.rollHint != null && row.score >= 0.8) {
              const readVal = readNumberPart(row.value);
              const check = alignSubstatValue(
                row.statId,
                readVal ? { ...readVal, text: row.value } : null,
                row.rollHint,
              );
              return !row.value || !check.valid || check.corrected;
            }
            return true;
          });
      if (rollNeeds.length) {
        await runBackup(rollNeeds.map((row) => `${row.cropId}:rolls`));
        if (runSeqRef.current !== runId) return false;
        for (const row of rollNeeds) {
          const n = (tessTexts.get(`${row.cropId}:rolls`) ?? [])
            .map((text) => readStripRollHint(text))
            .find((value) => value != null);
          if (n != null) row.rolls = n;
        }
      }

      const mainValueMode: 'auto' | 'fixed' | 'none' = mainStatOnly || substatsOnly ? 'none' : forceLevel != null ? 'fixed' : 'auto';
      const setTexts = [...(paddleTexts.get('setName:full') ?? []), ...(koreanTexts.get('setName:full') ?? [])];
      // PaddleOCR이 읽은 세트 이름은 카탈로그 이름과 자모 유사도가 가장 높은 후보를 쓴다.
      const setName = setTexts
        .map((text) => ({ text, reading: readSetNamePart(text) }))
        .filter((item) => item.reading != null)
        .sort((a, b) => (b.reading?.similarity ?? 1) - (a.reading?.similarity ?? 1))[0]?.text ?? firstOf(setTexts);
      const mainValueText = mainStatOnly || substatsOnly
        ? ''
        : chooseMainValueText(mainValueTexts, {
            id: (mainChoice?.reading.id as MainStatId | undefined) ?? null,
            level: levelChoice?.value ?? null,
          });
      const readings = {
        source,
        setName,
        slot: slotText,
        level: levelText,
        mainName: mainChoice?.name ?? '',
        mainValue: mainValueText,
        mainValueMode,
        subs: subReadings,
        fallbackDisk: normalizeDisk(undefined, slot),
        substatsOnly,
      };

      const combinedText = [
        readings.setName,
        readings.slot,
        readings.level,
        readings.mainName,
        readings.mainValue,
        ...subReadings.flatMap((s) => [s.name, s.value]),
      ]
        .filter(Boolean)
        .join('\n');

      let recognized = recognizeSplit(readings);
      if (!recognized.disk) {
        // 분업으로 디스크를 완성하지 못하면 통합 파서로 한 번 더 시도한다.
        // 좌표를 이름만/수치만 그린 경우에도 이름과 수치를 순서로 짝지어 살린다.
        recognized = recognizeSplitFallback(combinedText, source, normalizeDisk(undefined, slot), substatsOnly);
      }

      // 사용자가 나중에 고친 값을 기록할 수 있도록 OCR 원문과 자동 결과를 남긴다.
      const traceAuto = diskFromRecognition(recognized, slot);
      const mainReading = mainChoice?.reading;
      const setReading = readSetNamePart(setName);
      const slotRead = readSlotPart(slotText);
      const levelRead = readLevelPart(levelText);
      const makeTraceSub = (row: (typeof subReadings)[number], chosenIndex: number) => {
        const chosen = chosenSubs[chosenIndex];
        const nameReading = chosen?.reading ?? null;
        const valueText = row.value || chosen?.sourceValue || '';
        const valueParse = valueText ? readNumberPart(valueText) : null;
        const rawAligned = row.statId
          ? alignSubstatValue(row.statId, valueParse ? { ...valueParse, text: valueText } : null, null)
          : null;
        return {
          nameRaw: chosen?.sourceName || row.name,
          nameExact: !!nameReading && !nameReading.correctedFrom && nameReading.score >= 0.98,
          nameAutoId: row.statId,
          valueRaw: valueText,
          valueExact: !!rawAligned && rawAligned.valid && !rawAligned.corrected,
          valueAutoRolls: rawAligned && rawAligned.valid ? rawAligned.rolls : null,
        };
      };
      // 자동 결과에 실제로 들어간 줄 순서에 맞춰 원문을 연결한다.
      const traceSubs: OcrEditTrace['subs'] = [];
      const usedTraceRows = new Set<number>();
      for (const autoSub of traceAuto.substats) {
        let index = subReadings.findIndex((row, i) => !usedTraceRows.has(i) && row.statId === autoSub.id);
        if (index < 0) index = subReadings.findIndex((row, i) => !usedTraceRows.has(i));
        if (index < 0) continue;
        usedTraceRows.add(index);
        traceSubs.push(makeTraceSub(subReadings[index], index));
      }
      // 읽지 못해 빠진 줄은 사용자가 뒤에 추가했을 때를 위해 원문만 남긴다.
      for (let index = 0; index < subReadings.length; index += 1) {
        if (usedTraceRows.has(index)) continue;
        const row = subReadings[index];
        const chosen = chosenSubs[index];
        if (!row.statId && (chosen?.sourceName || row.name || chosen?.sourceValue)) {
          traceSubs.push(makeTraceSub(row, index));
        }
      }
      const editTrace: OcrEditTrace = {
        autoDisk: traceAuto,
        set: { raw: setName, exact: !!setReading && !setReading.correctedFrom },
        slot: { raw: slotText, exact: !!slotRead && !slotRead.corrected },
        level: { raw: levelText, exact: !!levelRead && !levelRead.corrected },
        main: {
          raw: mainChoice?.name ?? firstOf(rawMainNameTexts()),
          exact: !!mainReading && !mainReading.correctedFrom && mainReading.score >= 0.98,
        },
        subs: traceSubs,
      };
      setText(combinedText);
      if (precise || enginesWereReady) setEngineReady(true);
      applyRecognition(recognized, force, auto, editTrace);
      // 사진 업로드는 영역만으로 못 읽으면 전체 분석을 물어본다.
      if (askFullOnFail && isWeakRecognition(recognized)) {
        askFullAnalysis(dataUrl, wholeSource);
      }
      return true;
    } catch (e) {
      if (runSeqRef.current === runId) {
        setFailedScans((n) => n + 1);
        setMessage(`인식하지 못했습니다: ${(e as Error).message}`);
        if (askFullOnFail) askFullAnalysis(dataUrl, wholeSource);
      }
      return false;
    } finally {
      if (runSeqRef.current === runId) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const captureFrame = async (auto = false) => {
    try {
      const video = videoRef.current;
      if (!video || video.videoWidth === 0) return;
      const isLevelAuto = auto && levelChangeOnly;
      let sample: number[] | null = null;
      if (isLevelAuto) {
        const now = Date.now();
        if (now - lastAutoAtRef.current < 1000) return;
        sample = frameSample(video);
        const prev = lastAutoSampleRef.current;
        // 화면이 그대로면 OCR을 돌리지 않는다. 레벨이 오르며 화면이 바뀔 때만 읽는다.
        if (prev && isSameFrame(prev, sample)) return;
        lastAutoAtRef.current = now;
      }
      const dataUrl = frameFromVideo(video, frameWidth);
      // 화면 공유는 정해진 영역만, 카메라는 처음부터 사진 전체를 분석한다.
      const isScreenCapture = method === 'screen';
      const ok = await runImage(
        dataUrl,
        isScreenCapture ? 'screen' : 'camera',
        !isLevelAuto,
        isLevelAuto ? false : isAccuracyFirst(method),
        isLevelAuto,
        !isScreenCapture,
      );
      if (ok && sample) {
        lastAutoSampleRef.current = sample;
      } else if (isLevelAuto) {
        // 실패한 화면을 성공으로 치지 않는다. 잠시 쉬었다가 같은 화면을 다시 읽는다.
        lastAutoAtRef.current = Date.now() + 6000;
      }
    } catch (e) {
      setMessage(`화면을 읽지 못했습니다: ${(e as Error).message}`);
    }
  };
  captureRef.current = (auto = false) => {
    void captureFrame(auto);
  };

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const image = await loadImage(dataUrl);
      const wide = image.naturalWidth / Math.max(1, image.naturalHeight) >= 1.4;
      const wholeSource: RecognitionSource = wide ? 'screen' : 'camera';
      setMethod('file');
      setFullAsk(false);
      fullAskRef.current = null;
      // APK는 속도보다 정확도를 먼저 보므로 자르지 않고 전체 사진을 바로 분석한다.
      if (isNativePlatform) {
        await runImage(dataUrl, wholeSource, true, true, false, true, false, wholeSource);
        return;
      }
      // 사진 업로드는 정해진 영역만 먼저 읽는다. 실패하면 전체 분석을 물어본다.
      await runImage(dataUrl, 'screen', true, isAccuracyFirst('file'), false, false, true, wholeSource);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const startScreenShare = async () => {
    if (!screenShareAvailable) {
      setMessage(
        platform === 'native'
          ? 'APK에서는 화면 공유가 어려울 수 있습니다. 다른 방식을 골라 주세요.'
          : '이 브라우저에서는 화면 공유를 쓸 수 없습니다. 다른 방식을 골라 주세요.',
      );
      return;
    }
    stopLive();
    const seq = camSeqRef.current;
    setMethod('screen');
    preloadEngines();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      if (isElectron) {
        const desktop = (window as any).diskiDesktop;
        let sources = captureSources;
        if (!sources.length) {
          const loaded = await desktop?.listSources?.();
          if (Array.isArray(loaded)) {
            sources = loaded;
            setCaptureSources(loaded);
          }
        }
        const sourceId = selectedCaptureSource || (sources.length ? sources[0].id : null);
        if (sourceId) {
          if (!selectedCaptureSource && sources.length) setSelectedCaptureSource(sources[0].id);
          const ok = await desktop?.selectSource?.(sourceId);
          if (ok === false) throw new Error('선택한 창을 찾지 못했습니다. 목록을 새로고침하세요.');
        } else {
          throw new Error('공유할 창이나 화면을 찾지 못했습니다. 목록을 새로고침하세요.');
        }
      }
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error('이 기기에서는 화면 공유를 쓸 수 없습니다. 다른 방식을 골라 주세요.');
      }
      const media = await openDisplayStream(navigator.mediaDevices);
      if (camSeqRef.current !== seq) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = media;
      if (videoRef.current) {
        videoRef.current.srcObject = media;
        void videoRef.current.play().catch(() => {});
      }
      if (camSeqRef.current !== seq) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      setCamOn(true);
      const track = media.getVideoTracks()[0];
      track?.addEventListener('ended', () => {
        stopLive();
        setMessage('화면 공유가 끝났습니다. 창이 바뀌었으면 공유를 다시 시작하세요.');
      });
      track?.addEventListener('mute', () => {
        setMessage('창이 숨겨졌거나 바뀌었습니다. 공유를 다시 시작하세요.');
      });
      track?.addEventListener('unmute', () => {
        setMessage(
          showAutoScan && autoScan
            ? '화면 공유 중 · 디스크 화면이 바뀌면 자동으로 읽습니다.'
            : '화면 공유 중 · 디스크 상세 화면을 보여 주세요.',
        );
      });
      setMessage(
        showAutoScan && autoScan
          ? '화면 공유 중 · 디스크 화면이 바뀌면 자동으로 읽습니다.'
          : '화면 공유 중 · 디스크 상세 화면을 보여 주세요.',
      );
    } catch (e) {
      stopLive();
      setMessage(screenShareErrorMessage(e));
    }
  };

  const backToChoice = () => {
    stopLive();
    setMethod('choice');
    setManualDisk(null);
    setFullAsk(false);
    fullAskRef.current = null;
    setMessage(null);
  };

  const pickMethod = (id: Exclude<OcrMethod, 'choice'>) => {
    preloadEngines();
    setFullAsk(false);
    fullAskRef.current = null;
    if (id === 'camera') {
      void startCamera();
      return;
    }
    if (id === 'file') {
      setMethod('file');
      setMessage(null);
      fileRef.current?.click();
      return;
    }
    if (id === 'manual') {
      startManual();
      return;
    }
    void startScreenShare();
  };

  const retryPreview = () => {
    // 같은 사진으로 다시 읽는다. 사진이 없으면 처음부터.
    editTraceRef.current = null;
    if (captured) {
      setPreview(null);
      setRec(null);
      setPreviewConfidence(0);
      setPreviewEdited(false);
      setSlotEdited(false);
      setLevelWasRead(false);
      setLevelChangeNote(null);
      setThreeLineAssumed(false);
      setThreeLineConfirmedLevel(null);
      setFailedScans(0);
      void runImage(captured, lastSource, true, true);
      return;
    }
    setPreview(null);
    setRec(null);
    setPreviewConfidence(0);
    setPreviewEdited(false);
    setSlotEdited(false);
    setLevelWasRead(false);
    setLevelChangeNote(null);
    setThreeLineAssumed(false);
    setThreeLineConfirmedLevel(null);
    setFailedScans(0);
    setMessage('디스크 화면을 맞추고 다시 읽어 주세요.');
    if (method === 'file') fileRef.current?.click();
  };

  const handleClose = () => {
    // 닫은 뒤에 끝난 읽기 결과가 다시 창을 채우지 않게 한다.
    runSeqRef.current += 1;
    busyRef.current = false;
    setBusy(false);
    editTraceRef.current = null;
    stopLive();
    onClose();
  };

  const isManual = method === 'manual';
  const effectiveDisk = isManual
    ? manualDisk
    : preview
      ? forceLevel != null
        ? { ...preview, level: forceLevel }
        : preview
      : null;
  /** 미리보기에서 사용자가 바꾼 값만 로컬 보정 기록으로 남긴다. */
  const recordCorrectionsFromEdit = () => {
    const trace = editTraceRef.current;
    if (!trace || !effectiveDisk) return;
    editTraceRef.current = null;
    const auto = trace.autoDisk;
    if (effectiveDisk.setId !== auto.setId && !trace.set.exact && trace.set.raw) {
      const effect = DISC_SET_EFFECTS.find((entry) => entry.id === effectiveDisk.setId);
      const catalog = effect ? findSetByName(effect.name) : undefined;
      if (catalog) recordOcrCorrection({ kind: 'setName', raw: trace.set.raw, target: catalog.id });
    }
    if (effectiveDisk.slot !== auto.slot && !trace.slot.exact && trace.slot.raw) {
      recordOcrCorrection({ kind: 'slot', raw: trace.slot.raw, target: String(effectiveDisk.slot) });
    }
    if (effectiveDisk.level !== auto.level && !trace.level.exact && trace.level.raw) {
      recordOcrCorrection({ kind: 'level', raw: trace.level.raw, target: String(effectiveDisk.level) });
    }
    if (effectiveDisk.mainStat !== auto.mainStat && !trace.main.exact && trace.main.raw) {
      recordOcrCorrection({ kind: 'mainName', raw: trace.main.raw, target: effectiveDisk.mainStat });
    }
    for (let index = 0; index < effectiveDisk.substats.length; index += 1) {
      const finalSub = effectiveDisk.substats[index];
      const row = trace.subs[index];
      if (!finalSub || !row) continue;
      if (finalSub.id !== row.nameAutoId && !row.nameExact && row.nameRaw) {
        recordOcrCorrection({ kind: 'subName', raw: row.nameRaw, target: finalSub.id });
      }
      if (
        finalSub.id === row.nameAutoId &&
        (row.valueAutoRolls == null || finalSub.rolls !== row.valueAutoRolls) &&
        !row.valueExact &&
        row.valueRaw
      ) {
        recordOcrCorrection({
          kind: 'subValue',
          raw: row.valueRaw,
          target: String(finalSub.rolls),
          context: finalSub.id,
        });
      }
    }
  };
  const totalRolls = effectiveDisk ? effectiveDisk.substats.reduce((sum, s) => sum + s.rolls, 0) : 0;
  const countIssue = effectiveDisk
    ? substatCountIssue(effectiveDisk.level, effectiveDisk.substats.length)
    : null;
  // 직접 입력은 OCR 신뢰도 검사 대신 입력 규칙만 본다.
  const manualIssue =
    isManual && effectiveDisk
      ? myDiskActions
        ? myDiskIssue(effectiveDisk)
        : substatCountIssue(effectiveDisk.level, effectiveDisk.substats.length)
      : null;
  // 디스크 정보는 읽기 전에도 자리를 잡아 둔다. 확인은 OCR 결과가 있을 때만 한다.
  // 번호를 못 읽었으면 1번으로 저장하지 않는다. 번호를 직접 바꿨을 때만 사용자가 확인한 것으로 본다.
  // (다른 항목만 고쳐도 저장이 열리지 않게 previewEdited와 따로 센다.)
  const slotKnown = rec ? (rec.fieldConfidence.slot ?? 0) >= 0.6 || slotEdited : false;
  // 1~3번은 주옵션이 슬롯으로 고정된다. 주옵션 줄을 못 읽어도 번호를 읽었으면 저장할 수 있다.
  const fixedMain = !!rec && (rec.slot === 1 || rec.slot === 2 || rec.slot === 3);
  // 주옵션을 못 읽었으면 저장하지 않는다. 직접 고친 경우에는 사용자가 확인한 것으로 본다.
  const mainKnown = rec
    ? previewEdited || (slotKnown && fixedMain) || (rec.fieldConfidence.mainStat ?? 0) >= 0.6
    : false;
  const mainIssue = rec?.warnings.find((w) => w.includes('주옵션 수치'));
  // 레벨과 부옵션 강화 횟수 합계가 맞아야 저장한다. 15레벨은 강화 5회다.
  const levelConfirmed = rec ? levelWasRead || previewEdited || (myDiskActions && totalRolls >= 4) : false;
  // 3옵 디스크는 +3에서 4번째 줄이 열려 +15에서도 강화 4회다.
  const expectedRolls = effectiveDisk ? maxRolls(effectiveDisk.level, effectiveDisk.initialLines) : 0;
  const rollsValid = rec ? previewEdited || totalRolls === expectedRolls : false;
  // 자동으로 3옵이 되었으면 사용자가 한 번 확인해야 저장한다.
  const threeLineNeedsConfirm =
    threeLineAssumed &&
    !!effectiveDisk &&
    effectiveDisk.initialLines === 3 &&
    threeLineConfirmedLevel !== effectiveDisk.level;
  // 세트·번호·주옵션은 저장과 계산에 필요하다. 강화확률은 세트를 쓰지 않고,
  // 확률만 구하기는 번호·주옵션도 읽지 않으므로 확인 조건에서 뺀다.
  const hasSet = mainStatOnly || substatsOnly || !!effectiveDisk?.setId;
  const metaReady = substatsOnly || (slotKnown && mainKnown);
  const canConfirm = isManual
    ? !!effectiveDisk && !manualIssue
    : !!rec &&
      !!effectiveDisk &&
      hasSet &&
      metaReady &&
      !countIssue &&
      !threeLineNeedsConfirm &&
      levelConfirmed &&
      rollsValid;
  const canRegister = isManual
    ? !!effectiveDisk && !manualIssue && hasSet && effectiveDisk.level === 15
    : !!effectiveDisk &&
      hasSet &&
      metaReady &&
      !countIssue &&
      !threeLineNeedsConfirm &&
      levelConfirmed &&
      rollsValid &&
      effectiveDisk.level === 15;
  const blockReason = !effectiveDisk
    ? null
    : isManual
      ? manualIssue ?? (!hasSet ? '디스크 세트를 골라 주세요. 세트마다 효과가 달라 꼭 필요합니다.' : null)
      : countIssue
        ? countIssue
        : !substatsOnly && !hasSet
          ? '디스크 세트를 골라 주세요. 세트마다 효과가 달라 꼭 필요합니다.'
          : !substatsOnly && !slotKnown
            ? '번호를 읽지 못했습니다. 이름 옆 [1]이 보이게 다시 읽어 주세요.'
            : !substatsOnly && !mainKnown
              ? mainIssue ?? '주옵션을 읽지 못했습니다. 아래에서 고르거나 다시 읽어 주세요.'
              : threeLineNeedsConfirm
                ? '3옵으로 판정했습니다. 4옵이면 강화 1회가 빠졌을 수 있습니다. 아래 확인을 눌러 주세요.'
                : !levelConfirmed
                  ? '레벨을 읽지 못했습니다. 아래에서 레벨을 골라 주세요.'
                  : !rollsValid
                    ? `강화 횟수 합계 ${totalRolls}회가 +${effectiveDisk.level} 기준 ${expectedRolls}회와 맞지 않습니다. 고치거나 다시 읽어 주세요.`
                    : effectiveDisk.level !== 15
                      ? '15레벨이 아닌 것 같습니다.'
                      : null;
  const retryHint =
    failedScans >= 2 && (method === 'camera' || method === 'file')
      ? '계속 실패하면 밝은 곳에서 다시 찍거나 이미지 파일을 골라 주세요.'
      : null;
  const setEffect = effectiveDisk?.setId
    ? DISC_SET_EFFECTS.find((s) => s.id === effectiveDisk.setId)
    : undefined;
  const displayName = setEffect?.name ?? rec?.name ?? null;
  const effectiveSource: 'camera' | 'screen' | 'manual' = isManual ? 'manual' : lastSource;
  const methodLabel = OCR_METHODS.find((m) => m.id === method)?.title ?? '';

  /** 다음 디스크를 읽을 수 있게 결과만 지운다. 카메라·화면 공유는 그대로 둔다. */
  const resetForNextDisk = () => {
    runSeqRef.current += 1;
    editTraceRef.current = null;
    if (method === 'manual') {
      const next = makeManualDisk(slot);
      setManualDisk(next);
      onRecognition?.(next);
      setMessage('다음 디스크를 직접 입력하고 등록을 누르세요.');
      return;
    }
    setRec(null);
    setPreview(null);
    setPreviewConfidence(0);
    setPreviewEdited(false);
    setSlotEdited(false);
    setLevelWasRead(false);
    setLevelChangeNote(null);
    setThreeLineAssumed(false);
    setThreeLineConfirmedLevel(null);
    setFailedScans(0);
    setCaptured(null);
    setText('');
    scrolledRef.current = false;
    // 같은 화면을 바로 다시 읽어 방금 저장한 디스크를 또 넣지 않게 한다.
    lastAutoAtRef.current = Date.now();
    const video = videoRef.current;
    lastAutoSampleRef.current = video && video.videoWidth ? frameSample(video) : null;
    setMessage(myDiskActions ? '다음 디스크를 보여 주고 등록을 누르세요.' : '다음 디스크를 보여 주고 읽기를 누르세요.');
  };

  const saveForMyDisks = (after?: (diskId?: string) => void) => {
    if (!effectiveDisk || !canRegister || !onSaveMyDisk) return;
    recordCorrectionsFromEdit();
    const savedId = onSaveMyDisk(effectiveDisk, {
      name: displayName,
      values: valuesForDisk(effectiveDisk),
      source: effectiveSource,
    });
    // '다른 디스크도 인식하기'는 창을 닫았다가 같은 순간에 다시 열면 초기화가 안 된다.
    // 그래서 닫지 않고 결과만 지운다.
    if (after && after === onNextDisk) {
      resetForNextDisk();
      after(typeof savedId === 'string' ? savedId : undefined);
      return;
    }
    handleClose();
    after?.(typeof savedId === 'string' ? savedId : undefined);
  };

  const confirm = () => {
    if (!effectiveDisk) return;
    if (isManual) {
      if (!canConfirm) return;
      const extra = { name: displayName, values: valuesForDisk(effectiveDisk), source: effectiveSource };
      if (myDiskActions) {
        saveForMyDisks();
        return;
      }
      onRecognition?.(effectiveDisk);
      if (!hideApply && apply) onApply(effectiveDisk, extra);
      handleClose();
      return;
    }
    if (countIssue || threeLineNeedsConfirm) return;
    const extra = { name: displayName, values: valuesForDisk(effectiveDisk), source: effectiveSource };
    if (myDiskActions) {
      saveForMyDisks();
      return;
    }
    recordCorrectionsFromEdit();
    if (save && onSaveMyDisk && effectiveDisk.level === 15) onSaveMyDisk(effectiveDisk, extra);
    if (!hideApply && apply) onApply(effectiveDisk, extra);
    handleClose();
  };

  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.startsWith('image/')) {
          const file = it.getAsFile();
          if (file) {
            e.preventDefault();
            void onPickFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, onPickFile]);

  // 다이얼로그가 열릴 때 캡처 대상 목록을 미리 불러온다 (Electron).
  // 젠레스 창이 늦게 뜨는 경우를 대비해 몇 초마다 목록을 다시 읽는다.
  useEffect(() => {
    if (!open || !isElectron) return;
    const desktop = (window as any).diskiDesktop;
    let cancelled = false;
    const refresh = () => {
      desktop?.listSources?.().then((sources: any[]) => {
        if (cancelled || !Array.isArray(sources)) return;
        setCaptureSources(sources);
        setSelectedCaptureSource((prev) => (prev && sources.some((s) => s.id === prev) ? prev : (sources[0]?.id ?? null)));
      }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, isElectron]);

  return (
    <>
    <Modal
      open={open}
      title={
        substatsOnly
          ? '디스크 읽기 · 확률만 구하기'
          : myDiskActions
            ? effectiveDisk
              ? `${effectiveDisk.slot}번 디스크 등록`
              : '디스크 등록'
            : effectiveDisk
              ? `${effectiveDisk.slot}번 디스크 읽기`
              : '디스크 읽기'
      }
      onClose={handleClose}
      wide
      xwide
      headerRight={
        method === 'screen' ? (
          <button type="button" className="ocr-help-btn" onClick={() => setHelpOpen(true)}>
            도움말
          </button>
        ) : undefined
      }
      footer={
        myDiskActions ? (
          effectiveDisk && (rec || isManual) ? (
            <div className="stack" style={{ width: '100%', gap: 6 }}>
              {blockReason ? (
                <div className="warn-box" role="alert">
                  <b>{blockReason}</b>
                </div>
              ) : null}
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <Button variant="primary" disabled={!canRegister} onClick={() => saveForMyDisks()}>
                  등록
                </Button>
                <Button variant="good" disabled={!canRegister} onClick={() => saveForMyDisks(onGoCompare)}>
                  등록하고 비교
                </Button>
                <Button variant="ghost" disabled={!canRegister} onClick={() => saveForMyDisks(onNextDisk)}>
                  등록하고 다음 디스크
                </Button>
                {countIssue ? (
                  <Button variant="good" onClick={retryPreview}>
                    다시 읽기
                  </Button>
                ) : null}
                <Button variant="ghost" onClick={handleClose}>
                  닫기
                </Button>
              </div>
            </div>
          ) : (
            <div className="row" style={{ marginLeft: 'auto' }}>
              <Button variant="ghost" onClick={handleClose}>
                닫기
              </Button>
            </div>
          )
        ) : (
          <div className="row" style={{ marginLeft: 'auto' }}>
            <Button variant="ghost" onClick={handleClose}>
              닫기
            </Button>
            {!isManual && countIssue ? (
              <Button variant="good" onClick={retryPreview} disabled={busy}>
                다시 읽기
              </Button>
            ) : null}
            <Button onClick={confirm} disabled={!canConfirm || busy}>
              확인
            </Button>
          </div>
        )
      }
    >
      {regionEdit ? (
        <div className="region-editor">
          <div className="region-editor-canvas" ref={editCanvasRef} onPointerMove={onEditPointerMove} onPointerUp={onEditPointerUp} onPointerLeave={onEditPointerUp}>
            {captured ? <img src={captured} alt="" className="region-editor-img" draggable={false} /> : null}
            {editCrops.map((c, i) => (
              <div
                key={c.id}
                className="region-box"
                style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }}
                onPointerDown={(e) => onEditPointerDown(i, 'move', e)}
              >
                <span className="region-box-label">{c.label}</span>
                <div
                  className="region-box-handle"
                  onPointerDown={(e) => onEditPointerDown(i, 'resize', e)}
                />
              </div>
            ))}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
            <Button variant="ghost" onClick={cancelRegionEdit}>취소</Button>
            <Button variant="primary" onClick={saveRegionEdit}>저장</Button>
          </div>
          <p className="field-hint" style={{ margin: 0 }}>
            상자 안쪽을 드래그하면 이동하고, 오른쪽 아래 모서리를 드래그하면 크기가 바뀝니다.
          </p>
        </div>
      ) : (
      <div className="stack">
        {method === 'choice' ? (
          <>
            {manualInputRecommended(platform) ? (
              <div className="ocr-native-notice" role="note">
                <span className="ocr-native-notice-icon" aria-hidden="true">!</span>
                <div>
                  <b>APK에서는 디스크 읽기 정확도가 낮습니다.</b>
                  <span>정확한 계산을 위해 직접 입력을 권장합니다. 읽은 값은 꼭 확인하세요.</span>
                </div>
              </div>
            ) : null}
            <p className="field-hint" style={{ margin: 0 }}>
              디스크 상세 화면을 어떻게 읽을까요? <b>사진은 이 기기 안에서만 읽고, 서버로 보내지 않습니다.</b>
            </p>
            <ReadMethodGrid methods={availableMethods} onPick={pickMethod} />
          </>
        ) : (
          <>
            <div className="row-between">
              <Button size="sm" variant="ghost" onClick={backToChoice}>
                ← 다른 방법
              </Button>
              <Chip>{methodLabel}</Chip>
            </div>

            {method === 'camera' ? (
              <div className="stack" style={{ gap: 8 }}>
                <div className="ocr-split">
                  <div className="ocr-pane">
                    <div
                    className="camera-wrap"
                    onMouseDown={startPick}
                    onMouseMove={movePick}
                    onMouseUp={endPick}
                    onMouseLeave={endPick}
                    style={{ cursor: pickMode ? 'crosshair' : 'default' }}
                  >
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        style={{ display: camOn ? 'block' : 'none' }}
                      />
                      {pickRect ? (
                        <div
                          style={{
                            position: 'absolute',
                            left: `${pickRect.x * 100}%`,
                            top: `${pickRect.y * 100}%`,
                            width: `${pickRect.w * 100}%`,
                            height: `${pickRect.h * 100}%`,
                            border: '2px dashed #3b82f6',
                            background: 'rgba(59,130,246,0.15)',
                            pointerEvents: 'none',
                          }}
                        />
                      ) : null}
                      {camOn ? null : <div className="ocr-live-empty">카메라 대기 중</div>}
                    </div>
                  </div>
                  <div className="ocr-pane">
                    <div className="ocr-shot-panel">
                      {captured ? (
                        <img src={captured} alt="읽을 때 촬영한 화면" />
                      ) : (
                        <span className="ocr-shot-empty">읽으면 사진이 여기에 보입니다</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="ocr-read-row">
                  {!camOn ? (
                    <Button onClick={() => void startCamera()} disabled={busy}>
                      {isNativePlatform ? '후면 카메라 켜기' : '카메라 켜기'}
                    </Button>
                  ) : (
                    <>
                      <Button onClick={() => void captureFrame(false)} disabled={busy}>
                        읽기
                      </Button>
                      <Button variant="ghost" onClick={stopLive} disabled={busy}>
                        카메라 끄기
                      </Button>
                      {busy ? <Chip tone="warn">읽는 중</Chip> : null}
                    </>
                  )}
                </div>
                <p className="field-hint" style={{ margin: 0 }}>
                  {substatsOnly
                    ? '카메라 사진은 전체를 분석합니다. 레벨과 부옵션만 사용합니다.'
                    : '카메라 사진은 전체를 분석합니다. 번호는 이름 옆 [1]에서 자동으로 읽습니다.'}
                </p>
                {showAutoScan ? (
                  <Toggle
                    checked={autoScan}
                    onChange={setAutoScan}
                    label="레벨이 오르면 자동 인식"
                    hint="화면이 바뀔 때만 다시 읽습니다."
                  />
                ) : null}
              </div>
            ) : null}

            {method === 'file' ? (
              <div className="stack" style={{ gap: 8 }}>
                <p className="field-hint" style={{ margin: 0 }}>
                  {platform === 'native'
                    ? '디스크 상세 화면이 보이는 사진이나 스크린샷을 고르세요. 사진을 자르지 않고 전체를 정확도 우선으로 분석합니다. 시간이 조금 더 걸릴 수 있습니다.'
                    : '디스크 상세 화면이 보이는 사진이나 스크린샷을 고르세요. 정해진 영역만 먼저 읽고, 못 읽으면 전체 분석을 물어봅니다.'}
                </p>
                <Button onClick={() => fileRef.current?.click()} disabled={busy}>
                  사진 선택
                </Button>
              </div>
            ) : null}

            {method === 'screen' ? (
              <div className="stack" style={{ gap: 8 }}>
                <Field
                  label="화질 (공유할 게임 화면의 해상도)"
                  hint="게임 화면 해상도와 같게 고르세요. 화질마다 인식 좌표를 따로 저장합니다."
                >
                  <select
                    className="select"
                    aria-label="화질"
                    value={resolutionCustomOpen ? '__custom' : `${ocrBase.width}x${ocrBase.height}`}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '__custom') {
                        setResolutionCustomOpen(true);
                        setCustomWidth(String(ocrBase.width));
                        setCustomHeight(String(ocrBase.height));
                        return;
                      }
                      setResolutionCustomOpen(false);
                      const [w, h] = value.split('x').map(Number);
                      applyOcrResolution(w, h);
                    }}
                  >
                    {resolutionOptions.map((option) => (
                      <option key={`${option.width}x${option.height}`} value={`${option.width}x${option.height}`}>
                        {option.width} × {option.height}
                      </option>
                    ))}
                    <option value="__custom">직접 입력…</option>
                  </select>
                </Field>
                {resolutionCustomOpen ? (
                  <div className="row" style={{ gap: 6, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <Field label="가로(px)">
                      <input
                        className="input"
                        inputMode="numeric"
                        aria-label="가로 해상도"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value.replace(/[^0-9]/g, ''))}
                        style={{ width: 96 }}
                      />
                    </Field>
                    <span style={{ paddingBottom: 8 }}>×</span>
                    <Field label="세로(px)">
                      <input
                        className="input"
                        inputMode="numeric"
                        aria-label="세로 해상도"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value.replace(/[^0-9]/g, ''))}
                        style={{ width: 96 }}
                      />
                    </Field>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => applyOcrResolution(Number(customWidth), Number(customHeight))}
                    >
                      적용
                    </Button>
                  </div>
                ) : null}
                {resolutionNote ? (
                  <p className="field-hint" style={{ margin: 0 }}>
                    {resolutionNote}
                  </p>
                ) : null}
                {isElectron ? (
                  <div className="stack" style={{ gap: 6 }}>
                    <Field label="캡처할 창/화면" hint="게임 창을 선택한 뒤 화면 공유를 시작하세요.">
                      <select
                        value={selectedCaptureSource ?? ''}
                        onChange={(e) => setSelectedCaptureSource(e.target.value || null)}
                        style={{ width: '100%' }}
                      >
                        {captureSources.length === 0 ? (
                          <option value="">목록 불러오는 중…</option>
                        ) : (
                          captureSources.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))
                        )}
                      </select>
                    </Field>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const desktop = (window as any).diskiDesktop;
                        desktop?.listSources?.().then((sources: any[]) => {
                          if (Array.isArray(sources)) {
                            setCaptureSources(sources);
                            if (sources.length && !selectedCaptureSource) {
                              setSelectedCaptureSource(sources[0].id);
                            }
                          }
                        }).catch(() => {});
                      }}
                    >
                      목록 새로고침
                    </Button>
                  </div>
                ) : null}
                <div className="ocr-split">
                  <div className="ocr-pane">
                    <div
                      className="camera-wrap"
                      onMouseDown={startPick}
                      onMouseMove={movePick}
                      onMouseUp={endPick}
                      onMouseLeave={endPick}
                      style={{ cursor: pickMode ? 'crosshair' : 'default' }}
                    >
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        style={{ display: camOn ? 'block' : 'none' }}
                      />
                      <CropOverlay crops={ocrCrops} />
                      {pickRect ? (
                        <div
                          style={{
                            position: 'absolute',
                            left: `${pickRect.x * 100}%`,
                            top: `${pickRect.y * 100}%`,
                            width: `${pickRect.w * 100}%`,
                            height: `${pickRect.h * 100}%`,
                            border: '2px dashed #3b82f6',
                            background: 'rgba(59,130,246,0.15)',
                            pointerEvents: 'none',
                          }}
                        />
                      ) : null}
                      {camOn ? null : <div className="ocr-live-empty">공유 대기 중</div>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
                    {!camOn ? (
                      <Button onClick={() => void startScreenShare()} disabled={busy}>
                        화면 연결 시작
                      </Button>
                    ) : (
                      <div className="ocr-read-row" style={{ justifyContent: 'center' }}>
                        <Button onClick={() => void captureFrame(false)} disabled={busy}>
                          읽기
                        </Button>
                        <Button variant="ghost" onClick={stopLive} disabled={busy}>
                          공유 중지
                        </Button>
                        {busy ? <Chip tone="warn">읽는 중</Chip> : null}
                      </div>
                    )}
                  </div>
                  <div className="ocr-pane">
                    <div className="ocr-shot-panel">
                      {captured ? (
                        <>
                          <img src={captured} alt="읽을 때 촬영한 화면" />
                          <CropOverlay crops={ocrCrops} />
                        </>
                      ) : (
                        <span className="ocr-shot-empty">읽으면 사진이 여기에 보입니다</span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="field-hint" style={{ margin: 0 }}>
                  파란 점선 영역만 읽습니다. 번호는 이름 옆 [1]에서 자동으로 읽습니다.
                  {isElectron ? ' 선택한 게임 창만 캡처합니다.' : ''}
                </p>
                <p className="field-hint" style={{ margin: 0 }}>
                  영역이 어긋나면 <b>이 화면에서 영역 자동 찾기</b>나 <b>인식 위치 수정</b>으로 맞추세요.
                </p>
                {showAutoScan ? (
                  <Toggle
                    checked={autoScan}
                    onChange={setAutoScan}
                    label="레벨이 오르면 자동 인식"
                    hint="공유 화면이 바뀔 때만 다시 읽습니다."
                  />
                ) : null}
              </div>
            ) : null}

          </>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            void onPickFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />


        {message ? <div className="hint-box">{message}</div> : null}
        {idleWarn ? <div className="hint-box">{IDLE_SCREEN_WARN}</div> : null}
        {retryHint ? <div className="warn-box" role="alert">{retryHint}</div> : null}

        {captured && method !== 'camera' && method !== 'screen' ? (
          <div className="ocr-shot-wrap" style={{ position: 'relative' }}>
            <img className="ocr-shot" src={captured} alt="읽은 디스크 화면" />
            <CropOverlay crops={ocrCrops} />
          </div>
        ) : null}

        {method !== 'choice' ? (
          <div className="stack" style={{ gap: 8 }} ref={resultRef}>
            <div className="row-between">
              <div>
                <b>{isManual ? '직접 입력' : effectiveDisk ? '읽은 디스크' : '디스크 정보'}</b>
                {displayName ? <div className="small muted">{displayName}</div> : null}
              </div>
              {rec ? (
                <Chip tone={countIssue || rec.needsReview ? 'warn' : 'ok'}>
                  {countIssue || rec.needsReview ? '확인 필요' : '읽음'}
                </Chip>
              ) : isManual ? (
                <Chip tone={manualIssue ? 'warn' : 'ok'}>{manualIssue ? '확인 필요' : '입력됨'}</Chip>
              ) : (
                <Chip>읽기 전</Chip>
              )}
            </div>
            {!effectiveDisk ? (
              <p className="field-hint" style={{ margin: 0 }}>
                읽기를 누르면 여기에 값이 채워집니다.
              </p>
            ) : null}
            {!isManual && effectiveDisk ? (
              <div className={`hint-box ${totalRolls >= 4 ? '' : 'warn-box'}`} style={{ margin: 0 }}>
                <b>강화 판단</b> · 총 강화 {totalRolls}회 · {totalRolls >= 4 ? '+15로 추정 (부옵션 4개)' : totalRolls >= 1 ? `+${totalRolls * 3} 이하` : '강화 미확인'}
                {levelWasRead ? ` · 레벨 +${effectiveDisk.level} 읽음` : ' · 레벨 미확인'}
              </div>
            ) : null}
            {isManual && manualIssue ? (
              <div className="warn-box" role="alert">
                <b>{manualIssue}</b>
              </div>
            ) : null}
            {levelChangeNote ? (
              <div className="hint-box" style={{ margin: 0 }}>
                <b>레벨 변화</b> · {levelChangeNote}
              </div>
            ) : null}
            {threeLineAssumed && effectiveDisk && effectiveDisk.initialLines === 3 ? (
              <div className="warn-box" role="alert">
                <b>3옵으로 판정했습니다.</b>
                <div className="small" style={{ marginTop: 4 }}>
                  4옵인데 강화 1회를 못 읽었을 수 있습니다. 저장하려면 아래를 확인하세요.
                </div>
                <Toggle
                  checked={threeLineConfirmedLevel === effectiveDisk.level}
                  onChange={(value) => setThreeLineConfirmedLevel(value ? effectiveDisk.level : null)}
                  label="3옵 디스크가 맞습니다"
                />
              </div>
            ) : null}
            {rec && !substatsOnly && (!slotKnown || !mainKnown || !levelConfirmed || !rollsValid) && !myDiskActions ? (
              <div className="warn-box" role="alert">
                {!slotKnown
                  ? '번호를 읽지 못했습니다. 이름 옆 [1]이 보이게 다시 읽어 주세요.'
                  : !mainKnown
                    ? mainIssue ?? '주옵션을 읽지 못했습니다. 아래에서 고르거나 다시 읽어 주세요.'
                    : !levelConfirmed
                      ? '레벨을 읽지 못했습니다. 아래에서 레벨을 골라 주세요.'
                      : `강화 횟수 합계 ${totalRolls}회가 +${effectiveDisk?.level ?? 0} 기준 ${expectedRolls}회와 맞지 않습니다. 고치거나 다시 읽어 주세요.`}
              </div>
            ) : null}
            {countIssue ? (
              <div className="warn-box" role="alert">
                <b>{countIssue}</b>
                <div className="small" style={{ marginTop: 4 }}>
                  아래에서 직접 고치거나 다시 읽어 주세요.
                </div>
              </div>
            ) : null}
            {rec ? (
              <p className="field-hint" style={{ margin: 0 }}>
                사진과 다르면 값을 고치세요. 고친 값은 자동 인식이 덮어쓰지 않습니다.
              </p>
            ) : null}
            {rec && myDiskActions && !levelWasRead ? (
              <div className={`hint-box ${effectiveDisk?.level === 15 && totalRolls >= 4 ? '' : 'warn-box'}`}>
                레벨을 읽지 못했습니다. 강화 횟수로 +15를 추정했습니다.
                {totalRolls >= 4 ? '' : ' 강화 횟수가 4회 미만이면 15레벨로 저장할 수 없습니다.'}
              </div>
            ) : null}
            {renderAnalysis && effectiveDisk ? <div className="ocr-analysis">{renderAnalysis(effectiveDisk)}</div> : null}
            {effectiveDisk ? (
              <DiskPreviewEditor
                disk={effectiveDisk}
                lockLevel={forceLevel ?? (isManual && !mainStatOnly && !substatsOnly ? 15 : undefined)}
                allowSlotChange={isManual || !!rec}
                minSubstats={isManual && !mainStatOnly && !substatsOnly ? 4 : 0}
                hideMeta={substatsOnly}
                onChange={(next) => {
                  if (isManual) {
                    let nextDisk = next;
                    if (mainStatOnly || substatsOnly) {
                      // 강화확률 직접 입력: 레벨을 3 이상으로 바꾸면 부옵션 4줄이 기본값이 된다.
                      if (nextDisk.level >= 3 && nextDisk.substats.length < 4) {
                        nextDisk = { ...padSubstats(nextDisk, 4), initialLines: 4 as const };
                      }
                      nextDisk = normalizeDisk(nextDisk, nextDisk.slot);
                    } else if (nextDisk.substats.length < 4) {
                      // 마이 디스크 직접 입력: 부옵션은 항상 4줄이다.
                      nextDisk = { ...padSubstats(nextDisk, 4), level: 15, initialLines: 4 as const };
                    }
                    setManualDisk(nextDisk);
                    onRecognition?.(nextDisk);
                    setMessage(null);
                    return;
                  }
                  const nextPreview = forceLevel != null ? { ...next, level: forceLevel } : next;
                  // 사용자가 줄 수를 직접 바꾸면 자동 3옵 판정과 확인을 지운다.
                  if (effectiveDisk && next.initialLines !== effectiveDisk.initialLines) {
                    setThreeLineAssumed(false);
                    setThreeLineConfirmedLevel(null);
                  }
                  setPreview(nextPreview);
                  setPreviewEdited(true);
                  if (effectiveDisk && next.slot !== effectiveDisk.slot) setSlotEdited(true);
                  setMessage('직접 수정했습니다. 자동 인식은 이 미리보기를 바꾸지 않습니다.');
                  if (!substatCountIssue(nextPreview.level, nextPreview.substats.length)) setFailedScans(0);
                }}
              />
            ) : (
              <div className="ocr-disk-empty">
                <b>아직 읽지 않았습니다.</b>
                <span>
                  {substatsOnly
                    ? '읽기를 누르면 레벨과 부옵션만 채워집니다.'
                    : '읽기를 누르면 세트·번호·주옵션·부옵션·레벨이 채워집니다.'}
                </span>
              </div>
            )}
            {captured ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void runImage(captured, lastSource, true, true)}
                  disabled={busy}
                >
                  정밀하게 다시 읽기
                </Button>
                {method === 'screen' ? (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleAutoDetectHere()}
                      disabled={busy || autoDetectBusy}
                    >
                      {autoDetectBusy ? '영역 찾는 중…' : '이 화면에서 영역 자동 찾기'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={openRegionEdit}
                      disabled={busy}
                    >
                      인식 위치 수정
                    </Button>
                  </>
                ) : null}
              </>
            ) : null}
            {rec?.needsReview ? (
              <p className="small muted" style={{ margin: 0 }}>
                일부 값을 확실히 읽지 못했습니다. 사진과 비교하세요.
              </p>
            ) : null}
            {!myDiskActions && !hideApply ? (
              <Toggle
                checked={apply}
                onChange={setApply}
                label={applyLabel ?? `${effectiveDisk?.slot ?? slot}번 디스크 칸에 적용`}
              />
            ) : null}
            {!myDiskActions && onSaveMyDisk && effectiveDisk?.level === 15 ? (
              <Toggle checked={save} onChange={setSave} label="마이 디스크에 담기" />
            ) : null}

          </div>
        ) : null}

      </div>
      )}
    </Modal>
    <ConfirmDialog
      open={fullAsk}
      title="전체 분석"
      message="정해진 영역에서 디스크를 읽지 못했습니다. 사진 전체를 분석할까요? 전체 분석은 시간이 더 걸립니다."
      confirmLabel="전체 분석"
      onConfirm={() => {
        const pending = fullAskRef.current;
        setFullAsk(false);
        fullAskRef.current = null;
        if (!pending) return;
        setMethod('file');
        void runImage(pending.dataUrl, pending.source, true, true, false, true);
      }}
      onClose={() => {
        setFullAsk(false);
        fullAskRef.current = null;
      }}
    />
    <TutorialModal
      open={helpOpen}
      onClose={() => setHelpOpen(false)}
      title="화면 공유 방법"
      image="./tutorial/screen-share-guide.png"
      steps={[
        '게임에서 디스크 상세(강화) 화면을 엽니다. 예시 사진처럼 디스크 이름·번호·레벨·주옵션·부옵션이 한 화면에 보여야 합니다.',
        '화면 공유에서 화면 연결 시작을 누르고 게임 화면(EXE는 목록에서 게임 창)을 고릅니다.',
        '화질을 실제 게임 화면 해상도와 같게 고릅니다.',
        '읽기를 누르면 예시 사진의 파란 점선 상자 안만 읽습니다.',
        '상자가 글자와 어긋나면 이 화면에서 영역 자동 찾기 또는 인식 위치 수정으로 맞춥니다.',
        '결과를 확인하고 적용하거나 등록합니다.',
      ]}
    />
    </>
  );
}
