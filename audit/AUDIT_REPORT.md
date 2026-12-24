# Diski v0.9.98 출시 전 전체 검사 및 개선 보고서

- 검사일: 2026-12-21
- 대상: `package.json` 0.9.98 (기준 커밋 `63f6b50`, 이후 작업 트리 변경 포함)
- 환경: Linux 컨테이너 (Node 24.22.1, npm 11.19.1, JDK 21, Android SDK platform 35 / build-tools 35.0.0, Electron 45.6.1, electron-builder 26.18.0, NSIS 번들 3.12 / makensis)
- 최종 판정: **조건부 출시 가능** (아래 12장)

---

## 1. 프로젝트 전체 검사 범위

| 영역 | 검사 대상 |
| --- | --- |
| 핵심 계산 | `src/lib/damage.ts`, `totalStats.ts`, `prob.ts`, `efficiency.ts`, `diskSim.ts`, `hits.ts`, `statRules.ts`, `buildOptimizer.ts` — 기존 테스트 247개와 계산 규칙 대조. 계산식 결함은 발견되지 않아 수정하지 않음 |
| 데이터 | `src/lib/account.ts`, `storage.test.ts`, `account.test.ts` — localStorage 저장·정규화·백업/복원·용량 초과·손상 복구·프리셋/파티/마이디스크 구조 |
| OCR·카메라 | `src/lib/paddleOcr.ts`, `ocrLayout.ts`, `ocrCorrections.ts`, `ocrAutoDetect.ts`, `recognition.ts`, `camera.ts`, `DiskOcrDialog.tsx`, `public/models/*`, `public/ort/*`, `public/ocr/*` |
| UI | `App.tsx`, 13개 탭 화면, `components/*`, `styles.css`, `TutorialModal` — 탭 전환, 모바일 레이아웃, 저장 실패 안내, 튜토리얼 경로 |
| 저장/다운로드 | `download.ts`, Android `DiskiFilesPlugin.java`, `file_paths.xml`, `AndroidManifest.xml` |
| Windows | `electron/main.cjs`, `preload.cjs`, `installer.nsi`, `package.json` 빌드 스크립트, `scripts/build-win-installer.mjs`, `scripts/check-versions.mjs` |
| Android | `android/app/build.gradle`, `MainActivity.java`, Capacitor 7 설정, 서명 키, APK 패키징 자산 |
| Web/PWA | `index.html` CSP, `public/sw.js`, `manifest.webmanifest`, `vite.config.ts`, 프로덕션 `dist` |
| CI·버전 | `.github/workflows/release.yml`, `package.json`, `package-lock.json`, `CHECKLIST.md` |
| 게임 분리 | `src` 전체에서 원신 관련 문자열 0건 확인(ZZZ 전용 데이터만 존재). 계산·프리셋·마이디스크 데이터에 게임 혼합 없음 |

---

## 2. 기존 예비 발견 사항 재검증 결과

| 항목 | 재검증 결과 | 조치 |
| --- | --- | --- |
| 1-1 플랫폼 버전 불일치 | **사실**. `package.json` 0.9.98, `android/app/build.gradle` versionName 0.9.92 / versionCode 39, `package-lock.json` 0.9.94, `installer.nsi` 기본값 0.9.92, `release.yml` workflow_dispatch 기본 태그 v0.9.94, `CHECKLIST.md` v0.9.94 | 전부 0.9.98로 통일, Android versionCode 40. `npm run check:versions`로 재발 방지 |
| Android 업데이트 데이터 유지 | **이전 구성에서는 불가능**. CI가 매번 새 debug keystore를 만들어 서명했으므로 기존 설치본 위에 덮어쓸 수 없음(서명 불일치). 같은 `applicationId` + 같은 고정 키 + versionCode 증가이면 Android가 데이터를 유지한 채 업데이트함. 키를 고정 release keystore로 변경하고 versionCode를 40으로 올림 | 실기기 업데이트 설치는 검증 불가(4장·8장 참고) |
| 1-2 Windows EXE | Electron 45 + electron-builder + NSIS x64 구조 확인. `electron:build:win`이 커스텀 `installer.nsi`가 아니라 electron-builder 기본 NSIS 스크립트로 빌드해 배포본과 설치 방식이 달라지는 문제, 실행 중 앱 확인 부재, 확장자 있는 누락 파일의 200 HTML 폴백, 권한 핸들러 부재 확인 → 수정 | 3장 P-08~P-12 |
| 1-3 Android APK | Capacitor 7, compileSdk/targetSdk 35, minSdk 23. CAMERA·INTERNET·VIBRATE 권한, `net.diski.app`, `singleTask` 확인. release 빌드·서명 검증 완료 | 3장 P-01~P-03 |
| 1-4 OCR·카메라 | 모델(`det.onnx`, `rec.onnx`, `dict.txt`)·ORT WASM·Tesseract 자산 모두 존재하고 배포 빌드에서 HTTP 200 확인. 프로덕션 빌드에서 PaddleOCR 초기화·합성 이미지 인식 성공. OCR 메인 스레드 `mainThreadYieldMs: 0`(UI 멈춤 원인), 카메라 대체 해상도 부재, Freebuff CSP의 WASM 차단 위험 확인 → 수정 | 3장 P-04, P-05, P-13 |
| 1-5 데이터 저장 | localStorage 읽기는 손상 시 `diski.account.corrupt` 보관 후 기본값 복구, 쓰기는 실패를 조용히 삼키는 문제 확인(용량 초과·저장소 차단 시 저장된 줄 오인). 폐기 프리셋 보관본 무제한 누적 확인 → 수정 | 3장 P-14, P-15. 백업 내보내기·다른 탭 전환 후 유지·새로고침 후 유지 브라우저에서 확인 |

---

## 3. 새롭게 발견한 문제와 수정 내역

> 심각도 기준: **치명적** 데이터 손실·업데이트 불가 / **높음** 주요 기능 실패 / **보통** 특정 환경 실패·오류 가능 / **낮음** 혼동·경미한 결함

### P-01. Android 버전 불일치 (0.9.92 / versionCode 39)
- **파일 경로**: `android/app/build.gradle`
- **코드 위치**: `defaultConfig` 10~11행
- **재현 방법**: `package.json`의 version과 `android/app/build.gradle`의 versionName을 비교
- **사용자에게 나타나는 증상**: 앱 정보·설치 파일 버전이 0.9.92로 표시되고, 다른 플랫폼과 버전이 다름. versionCode가 39라 이전 배포와 구분이 부정확
- **근본 원인**: 버전 올릴 때 Gradle 값을 갱신하지 않음
- **심각도**: 높음
- **수정 내용**: `versionName "0.9.98"`, `versionCode 40`으로 변경. `scripts/check-versions.mjs`로 package/lock/Gradle/NSIS/워크플로 버전 일치 검사 추가
- **수정 후 테스트**: `npm run check:versions` 통과, `aapt dump badging`에서 `versionCode='40' versionName='0.9.98'` 확인
- **회귀 검사**: `npx vitest run` 259개 통과, `npx tsc --noEmit` 통과
- **해결 여부**: 해결

### P-02. Android CI가 매 빌드마다 새 debug keystore로 서명
- **파일 경로**: `.github/workflows/release.yml`, `android/app/build.gradle`, `android/app/diski-release.keystore`(신규)
- **코드 위치**: workflow `build-android` 잡, `signingConfigs.release` 19~28행, `buildTypes.release` 29~34행
- **재현 방법**: 이전 CI에서 APK를 두 번 빌드해 서명 인증서를 비교(`apksigner verify --print-certs`)
- **사용자에게 나타나는 증상**: 새 버전 APK를 설치하면 "앱이 설치되지 않았습니다"(서명 충돌)가 나고, 기존 앱을 삭제해야 해서 로컬 데이터가 사라짐
- **근본 원인**: 빌드 스크립트가 `assembleDebug`를 사용하고 CI가 임시 debug keystore를 새로 생성
- **심각도**: 치명적
- **수정 내용**: 저장소에 고정 release keystore(`android/app/diski-release.keystore`, alias `diski`, 10,000일 유효)를 두고 `signingConfigs.release`로 서명. 환경 변수 `DISKI_KEYSTORE_PATH`, `DISKI_KEYSTORE_PASSWORD`, `DISKI_KEY_ALIAS`, `DISKI_KEY_PASSWORD`로 덮어쓸 수 있음. CI를 `./gradlew assembleRelease`로 변경하고 업로드 전 `apksigner verify --print-certs`·`aapt dump badging`으로 검증. `applicationId`·keystore 고정 여부를 `check:versions`에서 검사
- **수정 후 테스트**: `./gradlew assembleRelease` BUILD SUCCESSFUL(4분 44초), `apksigner verify` v1·v2 서명 확인, 서명자 `CN=Diski, OU=Diski, O=Diski, C=KR`, SHA-256 `1df2e02bd70bfeaf243bed658095f84a6dbd838bb4c9d2f68c23f3bbb29a748f`
- **회귀 검사**: APK 내 `assets/public`에 웹 빌드·모델·ORT·OCR 자산 포함 확인, `check:versions` 통과
- **해결 여부**: 해결. **단, 이전 공개 v0.9.98 APK(임시 debug 키 서명)를 설치한 사용자는 서명 키가 달라 한 번은 백업 → 삭제 → 재설치 필요**(사용자 공지 필요). GitHub Actions 실제 실행과 실기기 업데이트 설치는 검증 불가

### P-03. Android APK에서 백업 내보내기 무동작
- **파일 경로**: `src/lib/download.ts`, `android/app/src/main/java/net/diski/app/DiskiFilesPlugin.java`(신규), `MainActivity.java`
- **코드 위치**: `download.ts` 16~30행, `DiskiFilesPlugin.java` 24~75행, `MainActivity.java` 12행
- **재현 방법**: APK에서 설정 → 데이터 → "백업 파일로 내보내기" 클릭
- **사용자에게 나타나는 증상**: 아무 파일도 저장되지 않는데 앱은 내보내기에 성공한 것처럼 표시
- **근본 원인**: Android WebView에 `navigator.share`와 `<a download>`가 없는데 웹 방식만 사용했고, `a.click()` 예외가 나지 않아 'downloaded'로 반환
- **심각도**: 높음
- **수정 내용**: Capacitor 커스텀 플러그인 `DiskiFiles.saveBackup` 추가 — 앱 캐시 `backups/`에 UTF-8 JSON을 쓰고 FileProvider URI로 시스템 공유 시트(`ACTION_SEND`)를 엶. 네이티브에서는 플러그인 호출 실패/미등록 시 `'failed'`를 반환해 거짓 성공을 막음. 웹 동작(Web Share → 앵커 다운로드)은 유지
- **수정 후 테스트**: `cap sync`·release APK 빌드 성공, APK에 `DiskiFilesPlugin` 포함 확인. 웹 프로덕션 빌드에서 내보내기 동작 확인(가로채기 방식, 파일명 `diski-backup-2026-12-21.json`, 4,072자, `schemaVersion 2`)
- **회귀 검사**: `tsc --noEmit` 통과, 259개 테스트 통과
- **해결 여부**: 코드 수정 완료. **APK 실기기에서 공유 시트·파일 저장은 검증 불가**

### P-04. OCR 처리 중 UI 멈춤
- **파일 경로**: `src/lib/paddleOcr.ts`
- **코드 위치**: `PaddleOcr.create` 옵션 65행 `mainThreadYieldMs`
- **재현 방법**: 카메라·이미지로 디스크 OCR 실행 후 처리 중 화면 스크롤·버튼 입력 시도
- **사용자에게 나타나는 증상**: OCR 추론 동안 앱이 멈춘 것처럼 보이고 BETA 모든 탭이 반응하지 않음
- **근본 원인**: `mainThreadYieldMs: 0` — 메인 스레드에서 WASM 추론을 양보 없이 실행(라이브러리 문서가 0을 "페이지 정지"로 경고)
- **심각도**: 보통
- **수정 내용**: `mainThreadYieldMs: 16`으로 변경(약 1프레임 단위 양보)
- **수정 후 테스트**: 프로덕션 빌드에서 `paddleOcr` 청크를 로드해 실제 초기화·인식 실행 — 초기화 2,087ms, 합성 이미지(900×200) 인식 1,134ms에 `CRIT RATE 2.4% ATK 316\nHP 2200 DEF 184`(신뢰도 0.982, 2줄) 정확히 반환, `paddleOcrReadItems` 828ms / 2개 박스, 콘솔 오류 없음
- **회귀 검사**: 259개 테스트 통과, 빌드 청크 정상 생성
- **해결 여부**: 해결(데스크톱 Chromium 프로덕션 빌드 기준). Android·Electron 실기기에서의 체감 반응성과 실제 ZZZ 이미지 인식률은 검증 불가

### P-05. Freebuff 배포에서 ORT WASM 로딩 실패 위험
- **파일 경로**: `index.html`, `electron/main.cjs`, `src/lib/paddleOcr.ts`
- **코드 위치**: `index.html` 8행 CSP, `main.cjs` 40~44행, `paddleOcr.ts` 51~55행
- **재현 방법**: Freebuff 호스팅 도메인에서 OCR 실행. 해당 호스트는 `/ort/*.wasm`을 200 `text/html`(SPA 폴백)로 응답해 WASM 로딩 실패
- **사용자에게 나타나는 증상**: Freebuff 배포본에서 OCR이 초기화되지 않음(카메라·이미지 읽기 실패)
- **근본 원인**: Freebuff 25MB 제한으로 WASM을 GitHub Pages(`https://weps-nascar-10s.github.io`)에서 받도록 했으나 CSP `script-src`/`connect-src`/`worker-src`에 해당 출처가 없었음. Electron 로컬 프로토콜도 누락 파일에 index.html을 200으로 반환해 원인 파악이 어려움
- **심각도**: 높음(Freebuff 배포 시)
- **수정 내용**: CSP의 `script-src`·`connect-src`·`worker-src`에 `https://weps-nascar-10s.github.io` 추가. Electron `app://` 프로토콜은 확장자가 있는 누락 파일에 404 반환
- **수정 후 테스트**: 프로덕션 빌드에서 `/models/*`, `/ort/ort-wasm-simd-threaded.jsep.wasm`(29,520,971B), `.mjs` 모두 200으로 받아 PaddleOCR 초기화·인식 성공. GitHub Pages WASM URL은 이전 확인에서 200 `application/wasm`, `Access-Control-Allow-Origin: *`
- **회귀 검사**: 빌드된 `dist/assets/paddleOcr-*.js`에 `freebuff.site` 분기와 GitHub Pages 주소 포함 확인, asar 내 `index.html` 동일 확인
- **해결 여부**: 해결. 2026-12-21 `Diski.net` Freebuff preview·production에 새 빌드를 재배포하고 실도메인에서 CSP의 GitHub Pages 허용, ORT `.mjs`/`.wasm` 로딩, 합성 이미지 OCR 인식(신뢰도 0.964)을 확인

### P-06. `package-lock.json` 버전 불일치 (0.9.94)
- **파일 경로**: `package-lock.json`
- **코드 위치**: 3행 `version`, 9행 `packages[""].version`
- **재현 방법**: `package-lock.json`과 `package.json` 버전 비교
- **사용자에게 나타나는 증상**: 직접 증상 없음. 버전 혼동·자동화 오류 가능
- **근본 원인**: 버전 올릴 때 lock 최상위 버전 미갱신
- **심각도**: 낮음
- **수정 내용**: 두 값을 0.9.98로 변경(의존성 항목은 변경 없음)
- **수정 후 테스트**: `npm run check:versions` 통과
- **회귀 검사**: `npx vitest run` 259개 통과
- **해결 여부**: 해결

### P-07. 릴리스 워크플로 기본 태그 구버전·버전 검사/테스트 부재
- **파일 경로**: `.github/workflows/release.yml`
- **코드 위치**: 9~14행(`workflow_dispatch` 기본값), Windows 잡 28~29행, Android 잡 86~87행
- **재현 방법**: Actions에서 수동 실행 시 기본 태그가 v0.9.94, 각 잡에 버전 일치 검사와 테스트 단계가 없음
- **사용자에게 나타나는 증상**: 잘못된 태그로 릴리스될 수 있고, 버전 불일치·테스트 실패 빌드가 배포될 수 있음
- **근본 원인**: 워크플로 기본값·검증 단계 미갱신
- **심각도**: 보통
- **수정 내용**: 기본 태그를 `v0.9.98`로 변경. 두 빌드 잡 모두 `npm ci` 후 `npm run check:versions`, `npm test` 실행
- **수정 후 테스트**: `check:versions`·`npm test` 로컬 통과 확인. YAML 편집 후 GitHub Actions 실제 실행은 미검증
- **회귀 검사**: 기존 빌드·업로드·릴리스 단계 유지 확인
- **해결 여부**: 해결(로컬 검증 기준). Actions 실행 미검증

### P-08. Windows 빌드 스크립트와 `installer.nsi` 불일치·기본 버전 0.9.92
- **파일 경로**: `package.json`, `scripts/build-win-installer.mjs`(신규), `electron/installer.nsi`
- **코드 위치**: `package.json` 16행, `installer.nsi` 12~15행·30~36행, `build-win-installer.mjs`
- **재현 방법**: `npm run electron:build:win` 실행 결과와 `electron/installer.nsi`를 비교
- **사용자에게 나타나는 증상**: 로컬 빌드 산출물이 배포본과 다른 설치 프로그램(electron-builder 기본 NSIS, Program Files 외 설치 방식 등)으로 만들어지고, `installer.nsi`를 직접 쓰면 기본 버전이 0.9.92로 기록됨. 커스텀 NSIS 설치 프로그램은 PE 버전 리소스가 없어 Windows 파일 속성(자세히)의 제품 버전이 비어 보임
- **근본 원인**: `electron:build:win`이 `electron-builder --win nsis`를 사용, `installer.nsi`는 CI에서만 별도 호출. `installer.nsi`에 `VIProductVersion`·`VIAddVersionKey`가 없음
- **심각도**: 보통
- **수정 내용**: `electron:build:win`을 `npm run build && electron-builder --win --dir --x64 && node scripts/build-win-installer.mjs`로 변경. 새 스크립트가 `MAKENSIS` 환경 변수·PATH·Windows 기본 경로·electron-builder 캐시 NSIS 번들에서 `makensis`를 찾아 `-DAPP_VERSION=<package version>`으로 `installer.nsi`를 컴파일. `installer.nsi` 기본 `APP_VERSION`을 0.9.98로 변경하고 `APP_VERSION4`("${APP_VERSION}.0")로 `VIProductVersion`·`VIAddVersionKey`(ProductName·ProductVersion·FileVersion·FileDescription·CompanyName·LegalCopyright)를 기록. `check:versions`에 버전 X.Y.Z 형식과 `installer.nsi` 버전 리소스 검사를 추가. `android:release` 스크립트 추가
- **수정 후 테스트**: Linux에서 `electron-builder --win --dir --x64` 성공(EXIT 0) 후 `node scripts/build-win-installer.mjs`로 `release/Diski-0.9.98-setup.exe`(253,431,003B) 생성. `file` 결과 PE32 GUI Nullsoft Installer self-extracting archive. PE `VS_VERSION_INFO` 파싱 결과 `FileVersion/ProductVersion 0.9.98.0`, `ProductVersion=0.9.98`. `check:versions` 통과. Windows 탐색기 속성 창 UI는 Windows 환경이 없어 직접 보지 못함
- **회귀 검사**: win-unpacked의 `app.asar`(251,256,685B, 1,670개 항목)에 `electron/main.cjs`·`preload.cjs`·`installer.nsi`·`dist`·모델·ORT 포함, asar 내 `index.html`이 `dist/index.html`과 동일, asar `package.json` 0.9.98, `release/win-unpacked/Diski.exe` PE 버전 리소스 0.9.98.0, `main.cjs`에 이번 수정 3건 포함 확인
- **해결 여부**: 해결. Windows에서의 설치·실행은 검증 불가

### P-09. Windows 설치 프로그램: 실행 중 앱 확인 부재·바로 가기 컨텍스트 불일치
- **파일 경로**: `electron/installer.nsi`
- **코드 위치**: 43~49행 `CheckDiskiNotRunning`, 설치 54~56행, 제거 77~78행
- **재현 방법**: Diski 실행 중 설치 프로그램 실행 또는 설치 후 시작 메뉴 바로 가기 확인
- **사용자에게 나타나는 증상**: 실행 중 덮어쓰기 실패 또는 강제 종료로 저장 직전 데이터 유실, 시작 메뉴 바로 가기가 현재 사용자에게만 생성될 수 있음
- **근본 원인**: 설치 전 실행 여부 검사 없음, `SetShellVarContext all` 미설정
- **심각도**: 보통
- **수정 내용**: `LogicLib.nsh` 포함, `tasklist`로 `Diski.exe` 실행 여부를 확인해 실행 중이면 안내 후 중단(설치·제거 동일). 설치·제거에 `SetShellVarContext all` 추가. 제거 시 `%APPDATA%\diski`(Electron 사용자 데이터)는 업데이트·재설치를 위해 보존함을 명시. OutFile·아이콘 경로를 `/` 구분자로 통일해 Windows/Linux 양쪽에서 컴파일 가능하게 함
- **수정 후 테스트**: makensis 컴파일 성공(설치 4페이지·1섹션, 제거 2페이지·1섹션)
- **회귀 검사**: 기존 레지스트리 키 `...\Uninstall\DiskiNet`, `$PROGRAMFILES64\Diski`, `Diski.exe` 바로 가기, `DisplayVersion` 기록 유지
- **해결 여부**: 코드 수정 완료. **Windows에서 실행 중 감지·바로 가기·제거 동작은 검증 불가**

### P-10. Electron: 없는 정적 파일에 `index.html`을 200으로 반환
- **파일 경로**: `electron/main.cjs`
- **코드 위치**: `registerAppProtocol`, 40~44행
- **재현 방법**: `app://diski/ort/ort-wasm-simd-threaded.jsep.wasm`처럼 없는 파일 요청
- **사용자에게 나타나는 증상**: WASM·모델·청크 로딩 실패 시 HTML이 대신 와서 오류 메시지 없이 OCR·화면이 동작하지 않고 원인 파악이 어려움
- **근본 원인**: SPA 폴백이 확장자 유무와 관계없이 모든 누락 경로에 `index.html` 반환
- **심각도**: 보통
- **수정 내용**: 요청 경로에 확장자가 있으면 404 `Not found` 반환, 확장자 없는 경로만 `index.html` 폴백
- **수정 후 테스트**: 패키징된 `app.asar` 내 `electron/main.cjs`에 수정 코드 포함 확인
- **회귀 검사**: 확장자 없는 라우팅 경로의 SPA 폴백 유지, `tsc`·테스트 영향 없음
- **해결 여부**: 코드 수정 완료. **Electron 실행 환경에서의 실제 라우팅 요청은 검증 불가**

### P-11. Electron 권한 요청 핸들러 부재
- **파일 경로**: `electron/main.cjs`
- **코드 위치**: 74~87행 `isTrustedOrigin`·`TRUSTED_PERMISSIONS`, 158~164행 `setPermissionRequestHandler`·`setPermissionCheckHandler`
- **재현 방법**: Electron 앱에서 카메라 등 권한 요청 발생 시 기본 정책에 의존
- **사용자에게 나타나는 증상**: 환경에 따라 카메라 권한 요청이 거부되거나 불필요한 권한이 허용될 수 있음
- **근본 원인**: 세션 권한 핸들러 미설정
- **심각도**: 보통
- **수정 내용**: 패키지 앱(`app://diski`)과 개발 서버(`DISKI_DEV_SERVER`) 출처만 신뢰하고 `media`, `fullscreen`, `clipboard-sanitized-write`만 허용, 나머지는 거부
- **수정 후 테스트**: asar 내 코드 포함 확인. 프로덕션 웹 빌드에서 카메라를 사용하지 않는 범위의 회귀 검사 통과
- **회귀 검사**: 기존 `setDisplayMediaRequestHandler`(화면 공유 소스 선택) 코드 유지 확인
- **해결 여부**: 코드 수정 완료. **Electron에서 카메라·전체 화면 권한 실제 동작은 검증 불가**

### P-12. Electron 로딩 실패 시 빈 화면
- **파일 경로**: `electron/main.cjs`
- **코드 위치**: 115~127행 `did-fail-load`
- **재현 방법**: 초기 `loadURL` 실패 상황
- **사용자에게 나타나는 증상**: 아무 안내 없이 빈 창만 표시
- **근본 원인**: 로딩 실패 처리 없음
- **심각도**: 낮음
- **수정 내용**: 메인 프레임 로딩 실패 시 오류 로그를 남기고 일시적 실패로 판단되면 500ms 뒤 한 번만 재시도(무한 새로고침 방지)
- **수정 후 테스트**: asar 내 코드 포함 확인
- **회귀 검사**: 정상 로딩 경로 변경 없음(로딩 성공 시 이벤트 미발생)
- **해결 여부**: 코드 수정 완료. **런타임 검증 불가**

### P-13. 카메라 4K 단일 제약·대체 해상도 부재·오류 안내 미흡
- **파일 경로**: `src/lib/camera.ts`(신규), `src/lib/camera.test.ts`(신규), `src/components/DiskOcrDialog.tsx`
- **코드 위치**: `camera.ts` 11~16행 `CAMERA_RESOLUTION_STEPS`, 28~47행 `cameraConstraintLevels`·`displayMediaLevels`, 68~84행 `openCameraStream`, 86~100행 `openDisplayStream`, 115~150행 오류 안내. `DiskOcrDialog.tsx` 899~922행(카메라), 1737~1774행(화면 공유), 2584행(튜토리얼 경로)
- **재현 방법**: 4K를 지원하지 않는 카메라·모바일 기기에서 카메라/화면 공유 시작, 또는 권한 거부·카메라 없음·사용 중 오류 발생
- **사용자에게 나타나는 증상**: 카메라가 열리지 않거나 원인을 알 수 없는 영문 오류만 표시, 오류 후에도 불필요한 재시도 가능
- **근본 원인**: 4K 제약 한 번만 요청하고 실패 시 대체 해상도로 내려가는 로직 부재, 오류별 안내 부재
- **심각도**: 보통
- **수정 내용**: 모든 해상도를 `ideal`로만 요청하고 4K → 1080p → 720p → 해상도 미지정(`facingMode` ideal) → `video: true` 순서로 대체. 화면 공유도 4K(5fps) → 프레임만 지정 → `video: true`로 대체. 권한 거부(`NotAllowedError`/`PermissionDeniedError`/`SecurityError`)와 사용자 취소(`AbortError`)는 재시도하지 않음. 기본 해상도로 열리면 실제 해상도와 함께 대체 안내 표시. 오류를 한국어 안내로 변환. 튜토리얼 이미지 경로를 `./tutorial/camera-1.jpg` 상대 경로로 변경
- **수정 후 테스트**: `camera.test.ts` 8개 통과(4K→1080p 대체, 기본 카메라까지 대체, 권한 거부 재시도 없음, 화면 공유 대체·취소, 오류 안내 구분, 스트림 해상도 읽기)
- **회귀 검사**: `npx vitest run` 22파일 259개 통과, `npx tsc --noEmit` 통과, 프로덕션 빌드 성공
- **해결 여부**: 해결(단위 테스트 기준). **실제 카메라·모바일 브라우저·Electron 카메라 동작은 검증 불가**

### P-14. localStorage 저장 실패 무음 처리
- **파일 경로**: `src/lib/account.ts`, `src/App.tsx`, `src/styles.css`, `src/lib/storage.test.ts`(신규)
- **코드 위치**: `account.ts` 417~443행 `saveAccount`·`saveSettings`, `App.tsx` 164~165·437·676행, `styles.css` 6164행 `.save-error-bar`
- **재현 방법**: 저장 공간 부족·시크릿 모드 등 localStorage 쓰기가 예외를 던지는 환경에서 프리셋·설정 변경
- **사용자에게 나타나는 증상**: 저장된 것처럼 보이지만 새로고침·재실행 후 데이터가 사라짐. 아무 안내 없음
- **근본 원인**: 저장 함수가 예외를 삼키고 호출한 쪽에 성공 여부를 전달하지 않음
- **심각도**: 높음
- **수정 내용**: `saveAccount`·`saveSettings`가 성공 시 `true`, 실패 시 `false` 반환. `App.tsx`에서 실패를 감지해 상단 빨간 `save-error-bar` 배너로 안내(화면 계산은 계속). 자동 저장이 꺼져도 설정 저장은 유지하는 기존 동작 보존
- **수정 후 테스트**: `storage.test.ts` 4개 통과(저장 성공, 용량 초과 시 예외 대신 false, 설정 실패 시 false, 설정 저장 시 기존 프리셋 유지). `account.test.ts` 포함 전체 259개 통과
- **회귀 검사**: 브라우저에서 설정 변경(소수점 1→2자리) 즉시 `diski.account.v2` 반영, 탭 이동 후·새로고침 후에도 2 유지 확인. 배너 자체의 시각적 확인은 미실행
- **해결 여부**: 해결(단위 테스트 기준). 배너 표시 UI는 실제 저장 실패 상황을 만들어 시각 확인하지 못함

### P-15. 폐기 프리셋 보관본 무제한 누적
- **파일 경로**: `src/lib/account.ts`
- **코드 위치**: `normalizeAccount` 352~361행
- **재현 방법**: 손상된 프리셋을 포함한 계정으로 반복 로드·복원
- **사용자에게 나타나는 증상**: `diski.presets.discarded` 키가 계속 커져 저장 공간을 차지하고, 용량 초과 시 다른 데이터 저장 실패 유발
- **근본 원인**: 폐기 프리셋 보관 배열에 상한 없음
- **심각도**: 보통
- **수정 내용**: 최근 50개만 보관(`slice(-50)`)
- **수정 후 테스트**: `account.test.ts`·전체 259개 테스트 통과. 50개 상한 전용 단위 테스트는 추가하지 않음
- **회귀 검사**: 손상 프리셋 폐기·복구 흐름 유지 확인
- **해결 여부**: 해결

### P-16. 튜토리얼 이미지 절대 경로
- **파일 경로**: `src/screens/DiskEnhanceTab.tsx`(315행), `src/screens/SettingsTab.tsx`(691행), `src/components/DiskOcrDialog.tsx`(2584행)
- **코드 위치**: 각 `image="/tutorial/..."` → `image="./tutorial/..."`
- **재현 방법**: GitHub Pages·Freebuff 등 하위 경로(`/Diski/`) 배포에서 도움말 튜토리얼 열기
- **사용자에게 나타나는 증상**: 튜토리얼 이미지가 404로 표시되지 않음
- **근본 원인**: 루트 절대 경로 사용
- **심각도**: 낮음
- **수정 내용**: 상대 경로로 변경. 이미지 로드 실패 시 기존 "사진 준비 중" 대체 표시 유지
- **수정 후 테스트**: 빌드·테스트 통과. **`public/tutorial/`에 README.md 외 실제 이미지 3장이 없어 현재는 "사진 준비 중"이 표시됨(원본 이미지 추가 필요)**
- **회귀 검사**: 전체 테스트·빌드 통과
- **해결 여부**: 경로 문제 해결. 튜토리얼 이미지 자체는 미보유로 남은 과제

### P-17. 출시 체크리스트 구버전
- **파일 경로**: `CHECKLIST.md`
- **코드 위치**: 1행, 58~63행
- **재현 방법**: 체크리스트 문서의 버전·테스트 수·APK 링크 확인
- **사용자에게 나타나는 증상**: 직접 증상 없음. 검증 기준 혼동
- **근본 원인**: v0.9.94 기준 문서 미갱신
- **심각도**: 낮음
- **수정 내용**: v0.9.98, 테스트 259개, `check:versions`, `electron:build:win`, release 서명 검증, 기존 debug 서명 사용자 재설치 안내, v0.9.98 APK 링크로 갱신
- **수정 후 테스트**: 문서 검토, `check:versions` 통과
- **회귀 검사**: 해당 없음
- **해결 여부**: 해결

### 검사에서 문제 없음으로 확인된 항목
- 계산식(`damage`, `totalStats`, `prob`, `efficiency`, `diskSim`, `hits`, `statRules`): 기존 단위 테스트 247개 기준과 일치, 수정 없음
- 이미지 참조: `images.ts`·`engineImages.ts` 180개 참조 중 누락 0건(`public/img` 204개)
- 빌드된 프로덕션 앱: 13개 탭 전환 시 빈 화면·오류 경계·가로 넘침 없음(뷰포트 500×740), 콘솔 오류 0건
- OCR 모델·ORT 자산: 모두 빌드 `dist`·APK `assets/public`·Electron `app.asar`에 포함
- 무결성: 기존 기능·UI 제거 없음. 미출시 항목 `BETA` 표기 유지

---

## 4. 수정한 파일과 코드

### 신규 파일
| 파일 | 내용 |
| --- | --- |
| `src/lib/camera.ts` | 카메라·화면 공유 대체 해상도 헬퍼, 오류 한국어 안내 |
| `src/lib/camera.test.ts` | 카메라 헬퍼 단위 테스트 8개 |
| `src/lib/storage.test.ts` | 저장 성공·실패 단위 테스트 4개 |
| `android/app/src/main/java/net/diski/app/DiskiFilesPlugin.java` | APK 백업 파일 저장·공유 시트 플러그인 |
| `android/app/diski-release.keystore` | 고정 Android release 서명 키(alias `diski`) |
| `scripts/check-versions.mjs` | 버전·서명·release 빌드 일관성 검사 |
| `scripts/build-win-installer.mjs` | `win-unpacked`로 `installer.nsi`를 컴파일하는 스크립트 |

### 수정 파일
| 파일 | 수정 요약 |
| --- | --- |
| `src/components/DiskOcrDialog.tsx` | `openCameraStream`/`openDisplayStream` 적용, 대체 해상도 안내, 오류 안내, 튜토리얼 상대 경로 |
| `src/lib/paddleOcr.ts` | `mainThreadYieldMs` 0 → 16 |
| `src/lib/download.ts` | 네이티브 `DiskiFiles.saveBackup` 연동, 실패 시 `'failed'` 반환 |
| `src/lib/account.ts` | `saveAccount`/`saveSettings` boolean 반환, 폐기 프리셋 50개 상한 |
| `src/App.tsx` | 저장 실패 상태·`save-error-bar` 배너 |
| `src/styles.css` | `.save-error-bar` 스타일 |
| `index.html` | CSP에 `https://weps-nascar-10s.github.io` 허용 |
| `src/screens/DiskEnhanceTab.tsx`, `SettingsTab.tsx` | 튜토리얼 이미지 상대 경로 |
| `android/app/build.gradle` | versionCode 40, versionName 0.9.98, `signingConfigs.release` |
| `MainActivity.java` | `registerPlugin(DiskiFilesPlugin.class)` |
| `.github/workflows/release.yml` | 기본 태그 v0.9.98, 버전 검사·테스트 추가, `assembleRelease`·서명/버전 검증·경로 변경 |
| `package.json` | `check:versions`·`android:release` 추가, `electron:build:win` 통일 |
| `package-lock.json` | 최상위 버전 0.9.98 |
| `electron/installer.nsi` | 기본 0.9.98, 실행 중 앱 확인, `SetShellVarContext all`, 데이터 보존 주석, 경로 구분자 |
| `electron/main.cjs` | 누락 파일 404, 권한 핸들러, 로딩 1회 재시도 |
| `CHECKLIST.md` | v0.9.98 기준 갱신 |

> 참고: 작업 트리에는 이번 감사 이전부터 있던 다른 화면·계산 관련 변경(`PerformanceCompareTab.tsx`, `BuildOptimizerCard.tsx`, `buildOptimizer.ts`, `MyDisksTab.tsx`, `PresetTab.tsx`, `SimulationTab.tsx`, `styles.css` 일부 등)이 함께 있으며, 이번 작업에서 제거하거나 되돌리지 않았다. 전체 259개 테스트·프로덕션 빌드·패키징은 이 변경을 포함한 상태로 수행했다.

---

## 5. 수정 전후 비교

| 항목 | 수정 전 | 수정 후 |
| --- | --- | --- |
| 버전 | package 0.9.98 / Android 0.9.92(39) / lock 0.9.94 / NSIS 기본 0.9.92 / 워크플로 기본 v0.9.94 | 전부 0.9.98, Android versionCode 40, 검사 스크립트로 강제 |
| Android 서명 | CI가 매번 새 debug 키 생성(`assembleDebug`) | 고정 release keystore(`assembleRelease`), v1+v2 서명, `apksigner` 검증 |
| APK 백업 | WebView 미지원 API만 사용, 성공으로 오인 | `DiskiFiles.saveBackup` 네이티브 공유 시트, 실패 시 `'failed'` |
| OCR 반응 | 메인 스레드 양보 0(멈춤) | 16ms 양보, 프로덕션 빌드에서 초기화·인식 성공 |
| 카메라 | 4K 단일 요청, 대체·오류 안내 없음 | 4K→1080p→720p→미지정→기본 카메라 대체, 한국어 안내, 테스트 8개 |
| 저장 실패 | 조용히 무시 | `false` 반환 + 상단 오류 배너, 테스트 4개 |
| Freebuff WASM | CSP에 GitHub Pages 미허용 | CSP 허용 + Electron 404 처리 |
| Windows 설치 | `electron:build:win`이 다른 NSIS 사용, 실행 중 확인 없음, 설치 파일 버전 리소스 없음 | `installer.nsi`로 통일, 실행 중 확인·공통 바로 가기·데이터 보존, 설치 파일 버전 리소스 0.9.98 |
| Electron | 누락 파일 200 HTML, 권한 핸들러 없음, 실패 시 빈 화면 | 404, 신뢰 출처 권한 화이트리스트, 1회 재시도 |

---

## 6. 실행한 테스트 요약

| 테스트 | 결과 |
| --- | --- |
| `npx tsc --noEmit` | 통과(오류 0) |
| `npx vitest run` | **22파일 259개 통과** (기준선 20파일 247개 + 카메라 8 + 저장 4) |
| `npm run check:versions` | 통과 (`0.9.98`, Android versionCode 40) |
| `npm run build` | 통과(3.96초, `dist` 71MB). `vendor-ocr` 518.91kB 청크 크기 경고는 비치명적 |
| `npx cap sync android` | 통과(0.47초) |
| `./gradlew assembleRelease --no-daemon` | BUILD SUCCESSFUL(4분 44초, 153 tasks) → `app-release.apk` 43,377,156B |
| `apksigner verify --verbose --print-certs` | 통과(v1 true, v2 true, v3 false), CN=Diski, SHA-256 `1df2e02b…a748f` |
| `aapt dump badging` | `net.diski.app`, versionCode 40, versionName 0.9.98, minSdk 23, targetSdk 35, 권한 INTERNET·CAMERA·VIBRATE |
| `npx electron-builder --win --dir --x64` | 통과(EXIT 0), Electron 45.6.1, 코드 서명 없음(SmartScreen 경고 가능) |
| `node scripts/build-win-installer.mjs` | 통과 → `Diski-0.9.98-setup.exe` 253,431,003B, PE32 Nullsoft Installer, 버전 리소스 0.9.98.0 |
| `app.asar` 검사 | 1,670개 항목, `dist`·모델·ORT·`sw.js`·`main.cjs`·`preload.cjs` 포함, 수정 코드·`index.html` 일치 확인 |
| Web/PWA 프로덕션 프리뷰(Chromium, 500×740) | 첫 로드·13개 탭 전환·가로 넘침 없음·콘솔 오류 0 |
| PWA Service Worker | 활성·제어 중, 캐시 `diski-0.9.98-mxwo1baq` 생성 |
| 데이터 저장·유지 | 설정 1→2자리 변경 즉시 저장, 탭 복귀·새로고침 후 유지 |
| 백업 내보내기(웹) | `diski-backup-2026-12-21.json` 4,072자, `schemaVersion 2`, 필수 키 포함 |
| 오프라인 | 네트워크 차단 시 외부 요청 실패, 새로고침 후에도 앱 렌더(캐시) |
| OCR 자산 로딩 | `/models/det.onnx` 4,748,769B, `rec.onnx` 13,443,278B, `dict.txt` 47,452B, ORT WASM 29,520,971B·mjs 47,250B 모두 200 |
| OCR 실제 초기화·인식 | 초기화 2,087ms, 합성 이미지 인식 1,134ms, `CRIT RATE 2.4% ATK 316 / HP 2200 DEF 184`(신뢰도 0.982) 정확, 아이템 2개, 오류 0 |

상세 로그·명령은 `TEST_REPORT.md` 참고.

---

## 7. 실제 테스트하지 못한 항목

- **Windows 실행 환경 없음**: 개발 모드 실행, 깨끗한 환경 설치, 설치 직후 실행, 주요 기능·카메라·OCR, 저장·종료·재실행 후 유지, 업데이트 설치, Windows Defender/SmartScreen, DPI 배율, 제거 과정. Linux 컨테이너에서 크로스 빌드·패키징·정적 검사만 수행
- **Android 실기기·에뮬레이터 없음**: APK 설치·실행, 런타임 권한 요청, 카메라 연동, 기기 내 OCR, 백그라운드 복귀, 화면 크기별 UI, 종료·재실행 후 데이터 유지, 업데이트 설치 후 데이터 유지
- **실제 ZZZ 화면 캡처 없음**: 실제 게임 이미지 OCR 정확도, 좌표 기반 읽기, Tesseract 한국어 OCR 경로, OCR 결과의 `확인 필요` 표시
- **카메라·화면 공유 실기**: 실제 카메라 해상도 대체 동작, 화면 공유 선택 창
- **Electron 런타임**: `app://` 404, 권한 핸들러, 로딩 재시도, 카메라·화면 공유
- **저장 실패 배너 UI**: 실제 용량 초과 상황을 만들어 시각적 표시 확인(로직만 단위 테스트)
- **GitHub Actions**: `release.yml` 실제 실행·태그 릴리스
- **기존 debug 서명 v0.9.98 APK 위 덮어쓰기**: 서명 키가 달라 원천적으로 불가능(백업 후 삭제·재설치 필요)

---

## 8. 남아 있는 위험

| 위험 | 심각도 | 내용·대응 |
| --- | --- | --- |
| Windows 실행 파일 코드 서명 없음 | 높음 | SmartScreen "알 수 없는 게시자" 경고·다운로드 차단 가능. 코드 서명 인증서 도입 필요 |
| Windows·Android 실기기 미검증 | 높음 | 빌드·서명·패키징은 확인했으나 설치·실행·업데이트·OCR 실기 검증 없음. 출시 전 각 1회 실기 검증 권장 |
| 기존 Android 사용자 1회 재설치 | 높음 | 이전 v0.9.98 APK(임시 debug 서명) 사용자는 백업 후 삭제·재설치해야 함. 공지·가이드 필요 |
| release keystore 비밀번호가 저장소에 포함 | 보통 | 사이드로드용 공개 키이며 환경 변수로 교체 가능. 키를 잃으면 향후 업데이트 불가하므로 별도 안전 보관 필요 |
| 튜토리얼 이미지 3장 부재 | 낮음 | `public/tutorial/`에 README만 있어 "사진 준비 중" 표시 |
| 모바일 실기기 OCR 응답성 | 낮음 | `mainThreadYieldMs: 16`은 데스크톱에서만 측정. 저사양 기기에서 긴 이미지는 여전히 느릴 수 있음 |
| `vendor-ocr` 청크 519kB | 낮음 | 빌드 경고만 있으며 동작 영향 없음(지연 로딩 청크) |
| `@capacitor/core`가 devDependencies에 선언 | 낮음 | 번들에는 포함되어 동작하나 패키지 선언 정리는 후속 과제 |

---

## 9. 플랫폼별 출시 가능 여부

| 플랫폼 | 판정 | 근거 |
| --- | --- | --- |
| Web/PWA | **출시 가능** | 프로덕션 빌드에서 로드·13탭·저장/복원(내보내기)·오프라인·SW·OCR 모델/ORT 초기화·인식 모두 통과. Freebuff `Diski.net` preview·production 재배포 후 실도메인에서도 새 index·SW 캐시·CSP·설정 앱 버전 `v0.9.98`·합성 이미지 OCR 확인 |
| Android | **조건부 출시 가능** | release APK 빌드·서명(v1+v2)·버전(0.9.98/40)·자산 포함 확인. 실기기 설치·카메라·OCR·업데이트 미검증, 기존 debug 서명 사용자 1회 재설치 필요 |
| Windows | **조건부 출시 가능** | Electron 45.6.1 패키징·asar 내용·NSIS 설치 프로그램 생성 확인. Windows 실설치·실행·업데이트·제거 미검증, 코드 서명 없음 |

---

## 10. 최종 출시 판정

# **조건부 출시 가능**

**근거**
1. 치명적 결함으로 확인된 Android 서명·버전 불일치(P-01, P-02)를 수정했고, release APK가 고정 키로 서명(v1+v2)되어 `versionName 0.9.98 / versionCode 40`으로 빌드됨을 `apksigner`·`aapt`로 확인했다.
2. 백업 내보내기, OCR 멈춤, 카메라 대체 해상도, 저장 실패 안내, Freebuff CSP, Electron 프로토콜·권한, Windows 설치 프로그램, 릴리스 워크플로의 결함을 모두 코드로 수정하고 타입 검사·259개 단위 테스트·프로덕션 빌드·웹 브라우저 스모크·OCR 실제 인식·APK/EXE 패키징·Freebuff 실도메인 재배포 검증으로 재검증했다.
3. 다만 Windows·Android 실기기에서의 설치·실행·카메라·OCR·업데이트·데이터 유지 테스트를 수행할 환경이 없어 검증하지 못했고, Windows 코드 서명 부재, 기존 Android 사용자 1회 재설치가 남아 있다. 이는 "주요 기능은 정상이나 일부 테스트가 제한되거나 낮은·중간 위험의 문제가 남은 경우"에 해당한다.

**출시 조건(권장)**
- Windows 실기기 1대에서 설치 → 실행 → OCR/저장 → 종료·재실행 → 덮어쓰기 업데이트를 1회 확인
- Android 실기기 1대에서 APK 설치(기존 설치본은 백업 후 삭제) → 카메라·OCR → 저장 → 종료·재실행 → 업데이트 설치 확인
- 기존 사용자에게 "이번 버전은 서명 키 변경으로 백업 후 재설치 필요" 공지
- 장기적으로 Windows 코드 서명 인증서 도입
