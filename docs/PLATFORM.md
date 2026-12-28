# Diski 멀티플랫폼 빌드·설치 안내

최종 갱신: 2026-12-25 (QA 감사)

Diski은 Zenless Zone Zero의 디스크 상세 화면을 화면 캡처(Windows) 또는 후면 카메라(Android)로 읽고, 기존 계산기·프리셋·추천·기록 기능으로 전달하는 도구입니다. 게임 메모리나 계정 데이터는 읽지 않습니다.

## 0. 현재 산출물 (저장소 기준)

| 플랫폼 | 파일 | 상태 |
| --- | --- | --- |
| Web 빌드 | `dist/` (약 70MB) | `npm run build` 결과. `release.yml`은 만들지 않음 |
| Windows 폴더 실행 | `release/win-unpacked/Diski.exe` | `npm run electron:build:dir` 결과(코드 서명 없음) |
| Windows 압축 배포 | `Diski-<버전>-win-x64.zip` | `v*` 태그 푸시 시 `release.yml`이 생성 |
| Android | 없음 | `android/` 프로젝트가 저장소에 없어 APK 빌드 없음 |

`electron/installer.nsi`는 저장소에 있지만, 이를 실행하는 배포 워크플로에는 설치형 `setup.exe` 단계가 없습니다.

## 1. 공통 개발 환경

- Node.js 20 이상 (이 VM 검증: v24.22.1)
- npm 10 이상 (이 VM 검증: 11.19.1)
- 저장소 루트에서 실행

```bash
npm ci
npm run dev       # 웹 개발 서버, 기본 3000
npm run build     # tsc -b + vite build
npm test          # vitest
```

`public/ocr/`에 Tesseract.js 5.1.1 ESM 로더, 워커, SIMD-LSTM 코어, `kor`/`eng` 언어 데이터가 포함되어 있습니다(약 43MB). PaddleOCR 모델은 `public/models/`에 있습니다. PaddleOCR의 ONNX Runtime wasm 경로만 로컬 파일이 없을 때 jsDelivr 주소(`paddleOcr.ts`)를 쓰고, Tesseract 자산과 모델은 로컬 파일을 씁니다.

## 2. Windows

### 2.1 설치

이 저장소에는 설치형 `setup.exe`를 만드는 배포 단계가 없습니다. 아래 둘 중 하나를 실행합니다.

1. `npm run electron:build:portable` 결과인 `release/Diski <버전>.exe`(단일 실행 파일)를 실행합니다.
2. 또는 `npm run electron:build:dir` 결과인 `release/win-unpacked/Diski.exe`를 실행합니다.

코드 서명이 없어 SmartScreen 경고가 나올 수 있습니다. 설치·바로가기·제거는 portable 실행 파일에 적용되지 않습니다.

### 2.2 사용 순서

1. `마이 디스크` 화면에서 **디스크 읽기**를 누르고 방식을 고릅니다. OCR 엔진은 사진을 고르면 자동으로 불러옵니다.
2. `Windows 캡처 대상`에서 게임 창을 선택합니다. 목록은 `desktopCapturer`가 반환한 창/화면이며, 사용자가 선택한 소스만 캡처합니다.
3. **화면/창 공유 (Windows)**를 누르고 OS/Electron 선택 창에서 같은 게임 창을 승인합니다.
4. **감시 시작**을 누릅니다. 상세 화면 후보가 감지될 때만 OCR이 실행됩니다.
5. 결과는 페이지 안에 표시됩니다.
6. **일시정지/재개**, **종료**로 감시를 제어합니다.

Electron은 패키지된 `dist`를 `app://diski/` 보안 프로토콜로 제공합니다. 따라서 `file://`에서 발생하는 ES 모듈·Web Worker 차단 없이 로컬 OCR 자산을 사용할 수 있습니다. 개발 모드에서는 `DISKI_DEV_SERVER` 환경 변수로 개발 서버를 지정할 수 있습니다.

### 2.3 다시 빌드

Windows에서 NSIS 설치 프로그램을 만들려면:

```bash
npm ci
npm run build
npx electron-builder --win --dir
makensis electron/installer.nsi
```

Linux/macOS에서 Windows 폴더 빌드와 NSIS 컴파일만 하려면:

```bash
npm run build
npx electron-builder --win --dir
makensis electron/installer.nsi
```

`electron/installer.nsi`는 `release/win-unpacked`를 입력으로 사용합니다. `makensis`가 PATH에 없으면 NSIS 3.x의 `makensis` 실행 파일 경로를 지정하세요. Electron-builder의 `npm run electron:build:win`은 Windows에서 NSIS를 네이티브로 빌드할 때 사용할 수 있습니다.

portable EXE:

```bash
npm run electron:build:portable
```

이 VM에서는 Electron-builder NSIS가 Wine의 `ntdll.dll c0000135`로 실패해, `makensis` 직접 컴파일로 설치 프로그램을 만들었습니다.

## 3. Android

### 3.1 설치

1. `release/Diski-0.6.1-debug.apk`를 Android 기기로 복사합니다.
2. 설정에서 “출처를 알 수 없는 앱 설치”를 허용한 뒤 APK를 엽니다.
3. 카메라 권한을 허용합니다.
4. 앱을 실행하고 `카메라 OCR`로 이동합니다.

ADB가 있으면:

```bash
adb install -r release/Diski-0.6.1-debug.apk
```

이 APK는 **debug 인증서**로 서명되어 있습니다. Google Play 배포용이 아니며, 출시하려면 release keystore와 서명 설정이 필요합니다.

### 3.2 사용 순서

1. **OCR 엔진 불러오기** → `앱 내부` 확인.
2. **카메라 켜기** → 후면 카메라 프리뷰와 초점 지속을 사용합니다.
3. 필요하면 **후면 → 전면** 전환, 지원 기기에서는 **손전등**을 사용합니다.
4. **감시 시작** → 디스크 상세 화면 후보일 때만 OCR합니다.
5. 인식 결과의 신뢰도와 `확인 필요` 항목을 확인하고, 잘못된 값은 결과 표에서 수정한 뒤 적용합니다.
6. **일시정지/재개/종료**로 제어합니다.

PC 모니터를 촬영하는 방식이 기본입니다. 카메라가 백그라운드로 가면 Android가 카메라를 중지할 수 있으므로, 게임과 앱을 번갈아 보거나 분할 화면/별도 기기를 사용하세요.

### 3.3 다시 빌드

필요 도구: JDK 21, Android SDK Platform 35, Build-Tools 35.0.0.

```bash
npm ci
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

산출물: `android/app/build/outputs/apk/debug/app-debug.apk`

이 VM의 실제 빌드 명령:

```bash
JAVA_HOME=/tmp/diski-tools/jdk21 \
ANDROID_SDK_ROOT=/tmp/diski-tools \
ANDROID_HOME=/tmp/diski-tools \
./gradlew assembleDebug --no-daemon
```

### 3.4 화면 공유(MediaProjection) 검토 결과

MediaProjection은 Android에서 사용자 동의를 받아 화면 전체를 캡처할 수 있지만, Capacitor WebView의 `getDisplayMedia`만으로는 안정적으로 동작하지 않습니다. 네이티브 플러그인, 포그라운드 서비스, Android 14의 화면 캡처 고지, 앱별 캡처 제한을 추가로 구현해야 하므로 **이번 빌드에는 포함하지 않았습니다.** 현재 APK의 기본 방식은 후면 카메라입니다.

## 4. 공통 인식 엔진

- `src/lib/recognition.ts`: 상세 화면 신호, 메타데이터 파싱, 슬롯/레벨/주옵션/부옵션 정규화, 신뢰도, 충돌 검사, fingerprint, 중복 판정.
- `src/lib/ocr.ts`: 기존 OCR 텍스트 파서. 새 엔진은 이 결과를 입력으로 사용하며 계산 공식은 건드리지 않습니다.
- `src/lib/ocrLayout.ts`: 오른쪽 상세 패널·중앙·카메라 크롭 좌표.
- `src/lib/imagePrep.ts`: 저해상도 프레임 판독, 크롭·확대, 명암 스트레치, Otsu 이진화.
- `src/components/DiskOcrDialog.tsx`: 사진·화면 공유·카메라 입력, OCR 호출, 결과 수정·미리보기.
- `electron/main.cjs`: 사용자 선택 창 캡처, `app://` 로컬 자산 프로토콜.
- `electron/installer.nsi`: Windows 설치 프로그램 스크립트.

인식 항목은 디스크 슬롯(1~6), 레벨(+0~+15), 주옵션 종류·수치, 부옵션 종류·수치, 강화 롤 추정입니다. 디스크 이름은 `디스크: ...`처럼 명시적으로 읽힌 경우만 사용하고, 아이콘 분류 모델은 학습 데이터가 없어 구현하지 않았습니다. 따라서 디스크 종류/이름은 OCR 기반이며, 불확실하면 `확인 필요`로 남깁니다.

슬롯이나 레벨이 화면에서 읽히지 않으면 현재 계산기 값을 임시로 사용하고 `(추정)` 및 경고를 표시합니다. 부옵션은 3줄 이상이고 슬롯·주옵션이 확정될 때만 `DiskState`로 자동 적용 후보가 됩니다.

## 6. 오프라인·성능

- OCR은 상세 화면 후보가 감지된 경우에만 실행합니다. 수동 “지금 인식”은 예외입니다.
- 프레임 해시와 최소 간격으로 같은 화면의 반복 OCR을 줄입니다.
- 동일 디스크는 슬롯/주옵션/레벨/부옵션 값 fingerprint로 중복 기록을 막습니다.
- 분석 간격은 0.5초/1초/2초/수동 중 선택할 수 있습니다.
- OCR 엔진·언어·코어와 PaddleOCR 모델은 앱에 포함되어 오프라인에서 동작합니다. 단, PaddleOCR의 ONNX Runtime wasm 경로는 로컬 파일이 없으면 CDN 주소를 사용합니다.
- 촬영 이미지는 서버로 전송하지 않습니다.

## 7. 문제 해결

- **OCR 엔진 로드 실패**: `public/ocr/`와 `public/models/`, ONNX Runtime wasm 파일이 패키지(`dist/`·`app.asar`)에 포함됐는지 확인하세요.
- **카메라가 안 열림**: HTTPS 보안 컨텍스트(웹) 또는 앱 권한을 확인하세요.
- **Windows 창 목록이 비어 있음**: Electron 앱인지 확인하고 `새로고침`을 누르세요. 웹 브라우저에서는 OS의 화면 공유 선택기를 사용합니다.
- **결과가 부정확함**: 상세 패널이 크게 보이도록 촬영하고, 흑백 대비 전처리를 켜고, 분석 간격을 1초 이상으로 두세요. 모든 값은 적용 전에 확인해야 합니다.
