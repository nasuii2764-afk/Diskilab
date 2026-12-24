# Diski v0.9.98 테스트 결과 보고서

- 실행일: 2026-12-21
- 환경: Linux 컨테이너 / Node 24.22.1 / npm 11.19.1 / JDK 21.0.13.1 / Android SDK platform 35, build-tools 35.0.0 / Electron 45.6.1 / electron-builder 26.18.0 / NSIS 번들 3.12 / Chromium(클라우드 브라우저, 뷰포트 500×740)
- 요약: 자동 검사 **통과**, 빌드 3종(Web, Android release APK, Windows NSIS EXE) **생성 성공**, 웹 프로덕션 스모크·OCR 실제 인식 **통과**, Freebuff 사이트(preview·production) 재배포·실도메인 스모크·OCR **통과**, Windows·Android 실기기 테스트 **미실행(환경 없음)**

---

## 1. 실행한 테스트 목록과 결과

### 1.1 정적 검사·단위 테스트

| # | 테스트 | 명령 | 결과 | 근거 |
| --- | --- | --- | --- | --- |
| 1 | 의존성 설치 | `npm ci` (이전 단계에서 완료) | 통과 | 이번 감사에서 의존성 추가·변경 없음. `node_modules` 존재 |
| 2 | 버전 일관성 | `npm run check:versions` | **통과** | `Version check passed: 0.9.98 (Android versionCode 40).` package/lock/Gradle/NSIS(버전 리소스 포함)/워크플로/서명 설정 검사 |
| 3 | TypeScript 검사 | `npx tsc --noEmit` | **통과** | 종료 코드 0, 출력 없음 |
| 4 | 전체 단위 테스트 | `npx vitest run` | **통과** | `Test Files 22 passed (22)`, `Tests 259 passed (259)` (기준선 20파일 247개 + 신규 camera 8 + storage 4) |
| 5 | 카메라 단위 테스트 | `npx vitest run src/lib/camera.test.ts` | 통과(8/8) | 4K→1080p 대체, 모든 해상도 거절 시 기본 카메라 대체, 권한 거부 재시도 없음, 화면 공유 제약 축소, 사용자 취소 재시도 없음, 오류 안내 구분, 스트림 해상도 읽기 |
| 6 | 저장 단위 테스트 | `npx vitest run src/lib/storage.test.ts` | 통과(4/4) | 저장 성공 true, 용량 초과 시 false, 설정 저장 실패 시 false, 설정 저장 시 기존 프리셋 유지 |
| 7 | 프로덕션 웹 빌드 | `npm run build` | **통과** | `tsc -b && vite build`, 3.96초, `dist` 71MB. 비치명적 경고: `vendor-ocr` 청크 518.91kB > 500kB |
| 8 | 빌드 산출물 구성 | `dist` 파일 확인 | 통과 | `index.html`, `sw.js`, `manifest.webmanifest`, `models/{det.onnx,rec.onnx,dict.txt}`, `ort/ort-wasm-simd-threaded.jsep.{wasm,mjs}`, `ocr/*` 존재. `assets/paddleOcr-*.js`에 Freebuff 분기·GitHub Pages 주소 포함 |

> 작업 중 카메라 테스트 1건이 테스트 코드의 mock 오타(`mockRejectedValueOnce` 대신 `mockRejectedValue`)로 실패했고, 테스트를 수정한 뒤 해당 파일과 전체 스위트를 다시 실행해 259개 모두 통과했다. 제품 코드 문제는 아니었다.

### 1.2 Android 빌드·검증

| # | 테스트 | 명령 | 결과 | 근거 |
| --- | --- | --- | --- | --- |
| 9 | Capacitor 동기화 | `npx cap sync android` | 통과 | `Sync finished in 0.47s` |
| 10 | Release APK 빌드 | `./gradlew assembleRelease --no-daemon` (JDK 21, Android SDK 35) | **통과** | `BUILD SUCCESSFUL in 4m 44s`, 153 tasks. `android/app/build/outputs/apk/release/app-release.apk` 43,377,156B |
| 11 | APK 서명 검증 | `apksigner verify --verbose --print-certs app-release.apk` | **통과** | `Verifies`, v1 true, v2 true, v3 false, 서명자 1명 `CN=Diski, OU=Diski, O=Diski, C=KR`, SHA-256 `1df2e02bd70bfeaf243bed658095f84a6dbd838bb4c9d2f68c23f3bbb29a748f` |
| 12 | APK 메타데이터 | `aapt dump badging app-release.apk` | **통과** | `package: name='net.diski.app' versionCode='40' versionName='0.9.98'`, `sdkVersion:'23'`, `targetSdkVersion:'35'`, label `Diski`, 권한 `INTERNET`, `CAMERA`, `VIBRATE` |
| 13 | APK 내 자산 | `unzip -l app-release.apk` | 통과 | `assets/public/index.html`, `sw.js`, `models/*`, `ort/*`, `ocr/*` 포함. `MainActivity`·플러그인 등록은 `cap sync` 후 빌드로 컴파일 성공 |

### 1.3 Windows 패키징·검증

| # | 테스트 | 명령 | 결과 | 근거 |
| --- | --- | --- | --- | --- |
| 14 | Windows 앱 패키징 | `npx electron-builder --win --dir --x64` | **통과** | EXIT 0, Electron 45.6.1, `release/win-unpacked` 632MB. 코드 서명 인증서 없음 → 서명 생략 |
| 15 | asar 내용 검사 | `@electron/asar`로 `app.asar` 확인 | 통과 | 1,670개 항목, `app.asar` 251,256,685B. `electron/main.cjs`, `preload.cjs`, `installer.nsi`, `dist/index.html`, `sw.js`, `models/*`, `ort/*` 포함. `main.cjs`에 404 처리·권한 화이트리스트·로딩 재시도 코드 포함. asar 내 `index.html`이 `dist/index.html`과 문자열 동일. asar `package.json` version 0.9.98. `release/win-unpacked/Diski.exe` PE 버전 리소스 FileVersion/ProductVersion 0.9.98.0, FileVersion/ProductVersion 문자열 0.9.98 |
| 16 | 설치 프로그램 생성 | `node scripts/build-win-installer.mjs` | **통과** | `electron-builder` 캐시의 NSIS 번들(makensis 3.12) 사용. `release/Diski-0.9.98-setup.exe` 253,431,003B 생성. `file`: `PE32 executable (GUI) Intel 80386, for MS Windows, Nullsoft Installer self-extracting archive, 5 sections`. 1차 빌드에서 PE 버전 리소스(`VS_VERSION_INFO`)가 없는 것을 발견해 `installer.nsi`에 `VIProductVersion`·`VIAddVersionKey`를 추가하고 재빌드 | 
| 16-1 | 설치 프로그램 버전 리소스 | PE `VS_VERSION_INFO` 파싱 | **통과** | `FileVersion 0.9.98.0 / ProductVersion 0.9.98.0`, `ProductName=Diski`, `ProductVersion=0.9.98`, `FileVersion=0.9.98`, `FileDescription=Diski Windows installer`, `CompanyName=Diski`, `LegalCopyright=Copyright © 2026 Diski`. Windows 탐색기 속성 창 UI는 Windows 환경이 없어 직접 보지 못함 |

### 1.4 Web/PWA 프로덕션 빌드 브라우저 테스트

서버: `vite preview` (프로덕션 `dist`, 포트 3000), 접속: 클라우드 Chromium의 preview URL. 뷰포트 500×740(모바일 레이아웃, 하단 탭 + 더보기 시트 표시).

| # | 테스트 | 방법 | 결과 | 근거 |
| --- | --- | --- | --- | --- |
| 17 | 프로덕션 로드 | 페이지 열기 | **통과** | `document.title = "Diski"`, `data-platform="web"`, 홈 화면 렌더, 콘솔 오류 0 |
| 18 | Service Worker | 등록 상태·캐시 확인 | **통과** | `swActive: true`, `swController: true`, 캐시 `diski-0.9.98-mxwo1baq` 생성(manifest, `/`, `index.html`, 아이콘 4종 사전 캐시) |
| 19 | 탭 전환 13개 | 하단 탭 5개 + 더보기 시트 8개 클릭 | **통과** | 홈, 프리셋, 목표 명중, 마이 디스크, 강화 확률, 나의 파티, 파티 시너지(BETA), 디스크 시뮬(BETA), VS 피해 비교 및 추천, 기록/통계, 정보, 도움말, 설정 모두 렌더. 빈 화면·오류 경계 없음, 콘솔 오류 0, 가로 넘침 0 (`scrollWidth <= innerWidth`) |
| 20 | 데이터 저장(설정) | 설정 → 소수점 `1자리` → `2자리` 클릭 | **통과** | `localStorage["diski.account.v2"].settings.decimals`가 즉시 2로 변경, 다른 탭 복귀 후에도 2 |
| 21 | 새로고침 후 데이터 유지 | `page.reload()` | **통과** | 새로고침 후 `settings.decimals === 2` 유지 |
| 22 | 백업 내보내기(웹) | `HTMLAnchorElement.prototype.click`을 가로채 생성된 Blob 확인 | **통과** | 파일명 `diski-backup-2026-12-21.json`, 4,072자, `schemaVersion 2`, 키 `app, exportedAt, version, draft, valid, goals, presets, parties, myDisks, validBundles, recentCharacters, activePresetId, settings` 포함, `settings.decimals: 2` |
| 23 | 오프라인 동작 | 네트워크 오프라인 전환 → 외부 요청 실패 확인 → 새로고침 | **통과** | 오프라인에서 외부 `fetch` 실패, 새로고침 후에도 `Diski` 앱이 SW 캐시로 렌더(홈 텍스트 표시, `swController: true`). 참고: 네트워크 에뮬레이션 중 `navigator.onLine`은 true로 유지됨 |
| 24 | OCR 모델·ORT 자산 HTTP 로딩 | `fetch(url, {cache:'no-store'})` | **통과** | `/models/det.onnx` 200 4,748,769B, `/models/rec.onnx` 200 13,443,278B, `/models/dict.txt` 200 47,452B, `/ort/ort-wasm-simd-threaded.jsep.wasm` 200 29,520,971B, `.mjs` 200 47,250B |
| 25 | OCR 엔진 실제 초기화·인식 | 프로덕션 청크 `paddleOcr-*.js`의 `getPaddleOcrService()`, `paddleOcrRead()`, `paddleOcrReadItems()`를 페이지에서 실행. 900×200 캔버스에 합성 텍스트 2줄 렌더 후 PNG data URL 전달 | **통과** | 초기화 2,087ms. 인식 1,134ms: `"CRIT RATE 2.4% ATK 316\nHP 2200 DEF 184"`, confidence 0.982, lineCount 2. 항목 인식 828ms, 2개 박스(텍스트·좌표·신뢰도 0.99/0.97). 콘솔 오류·경고 0 |

> 25번은 합성 이미지로 PaddleOCR 파이프라인(모델·WASM·추론·결과 파싱)이 프로덕션 빌드에서 실제로 동작함을 확인한 것이다. 실제 ZZZ 화면 인식 정확도 검증이 아니다.

### 1.5 산출물 버전 대조

APK의 버전 표시(0.9.92) 문의를 받아 산출물 4종의 버전 값을 모두 다시 대조했다. 수정 전 커밋(`63f6b50`)의 `android/app/build.gradle`은 `versionName "0.9.92"` / `versionCode 39`였으므로, 기기에 보이는 0.9.92는 이전 빌드 또는 이전 설치본이다.

| 산출물 | 확인 방법 | 결과 |
| --- | --- | --- |
| `Diski-0.9.98.apk` | `aapt dump badging`, `apksigner verify`, APK 내 `assets/public` 검사 | `versionName='0.9.98'`, `versionCode='40'`, release 서명 검증, APK와 `android/app/build/outputs/apk/release/app-release.apk` SHA-256 동일(`d3f5313a…`). 내부 `sw.js` 캐시 `diski-0.9.98-mxwo1baq`, 앱 버전 문자열 `0.9.98`, 도움말 링크 `v0.9.98` |
| `Diski-0.9.98-setup.exe` | PE 버전 리소스 파싱, `file` | 수정 후 `FileVersion/ProductVersion 0.9.98.0`, `ProductVersion=0.9.98`. 수정 전에는 버전 리소스가 없어 Windows 속성에 버전이 비어 있었음 |
| `release/win-unpacked/Diski.exe` | PE 버전 리소스 파싱 | `FileVersion/ProductVersion 0.9.98.0`, `FileVersion/ProductVersion=0.9.98` |
| `app.asar` | `@electron/asar`로 `package.json` 추출 | `diski 0.9.98`, `main: electron/main.cjs` |
| `Diski-0.9.98-web-pwa.zip` | 압축 해제 후 `sw.js`·번들 문자열 검사 | 캐시 `diski-0.9.98-mxwo1baq`, 번들 `APP_VERSION` `"0.9.98"`, 도움말 릴리스 링크 `v0.9.98`. ZIP 무결성 OK |
| `Diski-0.9.98-source.zip` | 주요 파일 추출 검사 | `package.json`·`package-lock.json` 0.9.98, `android/app/build.gradle` versionName 0.9.98·versionCode 40, `electron/installer.nsi` APP_VERSION 0.9.98·버전 리소스, `.github/workflows/release.yml` 기본 태그 v0.9.98. ZIP 무결성 OK |
| `SHA256SUMS.txt` | `sha256sum -c` | 4개 파일 모두 OK |

> `release/Diski 0.9.92.exe`는 이전 빌드 산출물이며 이번 출시 산출물이 아니다. Windows 실기기에서 파일 속성 창·설치 화면을 직접 본 것은 아니고, PE 리소스 값으로 확인했다.

### 1.6 Freebuff 사이트 재배포 검증 (2026-12-21)

- 대상: 사이트 `Diski.net`(id `bd51b241-f40b-444d-bd1a-ffb9aed2a6c5`)의 preview `https://diski-net-wd40q1-preview.freebuff.site`와 production `https://diski-net-wd40q1.freebuff.site`
- 배포: preview `deploy-preview-20261221-1` 성공(03:41:34–03:41:38 UTC), production `deploy-production-20261221-1` 성공(03:42:59–03:43:02 UTC). `sites inspect`에서 두 환경 모두 `published: true`, `deployed_at` 03:41:37.764Z / 03:43:02.020Z
- 25MiB 제한: `dist/ort/ort-wasm-simd-threaded.jsep.wasm`(29,520,971B)만 배포 중 제외하고 완료 후 `dist`에 복원(해시 일치). Freebuff 도메인에서는 ORT가 GitHub Pages의 `.mjs`(47,250B)·`.wasm`(29,520,971B)을 200으로 받음
- 로컬 workerd 검사(wrangler 4.176.0, 같은 `deploy/worker.js`·`dist`): `/` 200 HTML + `cache-control: no-cache, no-store, must-revalidate`, `/sw.js` 200, `/assets/index-ClNnatLi.js` 200, `/models/rec.onnx` 200 13,443,278B. `/ort/*.wasm`은 200 HTML(호스트 SPA 폴백)이며 앱은 GitHub Pages에서 받음
- 배포 후 실도메인: production `/` 200, `index.html`이 `assets/index-ClNnatLi.js`(로컬 파일과 SHA-256 일치 `109c01e6…`), CSP에 `https://weps-nascar-10s.github.io` 포함, `sw.js` 캐시 `diski-0.9.98-mxwo1baq`. `/models/det.onnx` 4,748,769B, `rec.onnx` 13,443,278B, `dict.txt` 47,452B, `/ocr/kor.traineddata.gz` 1,107,948B, `/ort/*.mjs` 47,250B 모두 200
- 브라우저(Chromium 500×740, 실도메인)
  - production: `Diski` 로드, Service Worker 제어·캐시 `diski-0.9.98-mxwo1baq`, 가로 넘침 없음. 더보기 → 설정에서 **앱 버전 `v0.9.98`** 표시. 합성 이미지 OCR `CRIT RATE 2.4% ATK 316 / HP 2200 DEF 184`(신뢰도 0.964, 1,455ms), ORT `.mjs`·`.wasm`을 GitHub Pages에서 로드
  - preview: 같은 빌드·캐시·OCR 성공(신뢰도 0.964, 3,384ms)
- 콘솔 오류 1건: 호스트가 주입하는 Cloudflare Insights(`static.cloudflareinsights.com/beacon.min.js`)가 CSP `script-src`에 막힘. 앱 기능과 무관한 분석 스크립트이며 앱 오류는 0
- 그 밖의 Freebuff 사이트(`Diski.net temp`, `ZZZ Deadly Assault Calculator`)는 이번 Diski 앱 배포 대상이 아니어서 변경하지 않음

---

## 2. 실패한 테스트

| 테스트 | 결과 | 원인·조치 |
| --- | --- | --- |
| `src/lib/camera.test.ts` "모든 해상도 요청이 거절되면 기본 카메라 설정까지 시도한다" (작업 중 1회) | 실패 → 수정 후 통과 | 테스트 mock을 `mockRejectedValue`로 작성해 첫 호출부터 성공해 버린 테스트 코드 오류. `mockRejectedValueOnce`로 수정, 해당 파일 8/8 및 전체 259/259 재실행 통과 |

그 외 실패한 빌드·검사는 없다.

---

## 3. 실제 테스트하지 못한 항목과 사유

| 영역 | 미검증 항목 | 사유 |
| --- | --- | --- |
| Windows 실행 | 개발 모드 실행, 깨끗한 환경 설치, 설치 직후 실행, 주요 기능, OCR·카메라·화면 공유, 저장·종료·재실행 데이터 유지, 업데이트 설치 후 유지, Defender/SmartScreen, DPI 배율, 앱 종료·제거 | Linux 컨테이너에 Windows 실행 환경이 없음. EXE는 크로스 빌드·정적 검사만 수행 |
| Android 실행 | APK 설치, 실행, 런타임 권한 요청, 카메라, 기기 내 OCR, 백그라운드 복귀, 화면 크기별 UI, 종료·재실행 후 데이터 유지, 업데이트 설치 후 데이터 유지, `DiskiFiles` 공유 시트 | Android 실기기·에뮬레이터(하드웨어 가속) 없음 |
| OCR 실기 | 실제 ZZZ 게임 캡처 인식 정확도, 좌표 기반 읽기, Tesseract 한국어 OCR 경로, `확인 필요` 표시, 기기 내 OCR 중 UI 반응성 | 실제 게임 화면 캡처·기기 없음 |
| 카메라 실기 | 실제 카메라 해상도 대체(4K 미지원 기기), 화면 공유 선택 창 | 카메라 장치·대상 앱 없음 |
| Electron 런타임 | `app://` 프로토콜 404, 권한 핸들러, 로딩 재시도, 카메라·전체 화면 권한 | Windows/데스크톱 실행 환경 없음 |
| 저장 실패 UI | 상단 빨간 저장 실패 배너의 실제 표시 | 실제 localStorage 용량 초과·차단 상황을 UI에서 재현하지 않음. 저장 함수 로직만 단위 테스트 |
| Electron 패키지 실행 | `win-unpacked/Diski.exe` 실행 | Windows 실행 불가 |
| CI | GitHub Actions `release.yml` 실제 실행·태그 릴리스 | Actions 실행 권한·푸시는 이번 작업 범위 밖 |
| Freebuff 실전 OCR | 실제 ZZZ 캡처 인식 정확도 | preview·production에서 합성 이미지 OCR은 확인. 실제 게임 캡처는 없음 |
| Android 기존 설치본 업데이트 | 이전 debug 서명 v0.9.98 APK 위에 새 release APK 덮어쓰기 | 서명 키가 근본적으로 달라 불가능. 백업 후 삭제·재설치 필요(가이드 수록) |

---

## 4. 회귀 검사 요약

- 전체 단위 테스트 259개 통과: 계산 로직·프리셋·파티·마이디스크·OCR 보정·시뮬레이션 등 기존 기능과 이번 수정이 함께 통과
- 타입 검사 통과, 프로덕션 빌드 성공
- 웹 프로덕션 빌드에서 13개 탭 전환, 저장/유지, 백업 내보내기, 오프라인, OCR 초기화·인식 모두 통과
- Android release APK와 Windows 설치 프로그램이 동일한 최종 `dist`로 빌드됨(asar 내 index.html 일치, APK 내 index.html·sw.js·모델·ORT 존재)
- Freebuff `Diski.net` preview·production에 최종 `dist`를 재배포하고 실도메인에서 새 index·SW 캐시·CSP·설정 앱 버전·OCR 확인
- 기존 UI·기능 제거 없음, BETA 표기 유지, 계산식 변경 없음

---

## 5. 산출물 검증 값

| 산출물 | 크기 | SHA-256 |
| --- | --- | --- |
| `Diski-0.9.98-setup.exe` | 253,431,003B | `7f98d77c0b5d3b662829b753f551791adea5e3983bf41ae738c9e056974be42e` |
| `Diski-0.9.98.apk` | 43,377,156B | `d3f5313a05b3c468a2f0c305b58d93fc7960d4b8bec93bf3ec67b8b5891eacc5` |
| `Diski-0.9.98-web-pwa.zip` | 40,138,232B | `841127ae1e96122b56aad9ec80cdb8650a26be33552e1da5e5ea0e71745bb875` |
| `Diski-0.9.98-source.zip` | 40,895,474B | `7fa0906c7379052435cb8a523352fad2fecd5da0fa3086a886459f4ccfade557` |

`SHA256SUMS.txt`의 4개 파일 해시는 `sha256sum -c`로 검증했다.
