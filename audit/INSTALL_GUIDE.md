# Diski v0.9.98 설치 및 사용 가이드

- 대상 산출물: `Diski-0.9.98-setup.exe`(Windows), `Diski-0.9.98.apk`(Android), `Diski-0.9.98-web-pwa.zip`(Web/PWA), `Diski-0.9.98-source.zip`(소스)
- 브라우저에서 쓰는 경우: PWA 빌드 ZIP을 정적 호스팅의 루트(또는 하위 경로)에 풀고 HTTPS로 접속한다. 최초 1회 로드 후 Service Worker가 캐시해 오프라인에서도 열린다.

---

## 1. Windows (설치 프로그램 EXE)

### 설치
1. `Diski-0.9.98-setup.exe`를 실행한다. 관리자 권한(Program Files 설치)을 요청한다. 파일을 마우스 오른쪽 버튼으로 눌러 속성 → 자세히에서 제품 버전이 0.9.98인지 확인할 수 있다.
2. Diski가 실행 중이면 "Diski가 실행 중입니다" 안내 후 설치가 멈춘다. 앱을 완전히 종료하고 다시 실행한다.
3. 설치 위치 기본값은 `C:\Program Files\Diski`이며, 바탕 화면과 시작 메뉴(모든 사용자)에 바로 가기가 생성된다.
4. 설치 후 바탕 화면 또는 시작 메뉴의 **Diski**를 실행한다.

### 주의: 코드 서명 없음
이 설치 프로그램과 `Diski.exe`는 코드 서명 인증서가 없어 Windows Defender SmartScreen이 "알 수 없는 게시자" 경고를 띄울 수 있다. 파일의 SHA-256을 `SHA256SUMS.txt`와 대조한 뒤 "추가 정보 → 실행"을 선택한다.

### 사용
- 홈에서 디스크 읽기(화면 공유·카메라·이미지 파일), 프리셋 저장, 명중·피해 확인을 한다.
- Windows에서는 화면 공유 방식이 추천되며, 처음 사용 시 캡처할 창/화면을 선택한다.
- OCR은 앱에 포함된 로컬 모델(`det.onnx`, `rec.onnx`, ORT WASM)을 사용하므로 오프라인에서도 동작한다.
- 자동 저장이 켜져 있으면 변경 사항이 `%APPDATA%\diski`(Electron 사용자 데이터)에 즉시 저장된다. 저장 공간 부족 등으로 저장에 실패하면 화면 상단에 빨간 안내 배너가 표시된다.
- 설정 → 저장된 데이터의 **앱 버전**이 `v0.9.98`인지 확인한다.

### 백업과 복원
- **내보내기**: 설정 → 데이터 → "백업 파일로 내보내기" → `diski-backup-YYYY-MM-DD.json` 다운로드
- **복원**: 설정 → 데이터 → 백업 파일 가져오기

### 업데이트
1. Diski를 완전히 종료한다.
2. 새 버전의 `Diski-<버전>-setup.exe`를 실행해 같은 폴더에 덮어쓴다. 실행 중이면 설치가 중단되며 강제 종료하지 않는다.
3. 사용자 데이터는 `%APPDATA%\diski`에 있으므로 설치·덮어쓰기·제거 후에도 유지된다.
4. 업데이트 후 앱을 실행해 프리셋·마이 디스크가 그대로인지 확인한다.

### 제거
- 설정 → 앱 → Diski 제거(또는 `C:\Program Files\Diski\Uninstall.exe`).
- 제거 시 Diski가 실행 중이면 중단된다. 설치 폴더와 바로 가기는 삭제되지만 사용자 데이터(`%APPDATA%\diski`)는 재설치·업데이트를 위해 남는다. 데이터까지 지우려면 `%APPDATA%\diski` 폴더를 직접 삭제한다.

---

## 2. Android (APK)

### ⚠️ 기존 v0.9.98(이전 배포본)을 설치한 사용자
이전 공개 v0.9.98 APK는 빌드마다 새 임시 debug 키로 서명되어, 이번 release 서명 APK로 **덮어쓰기 업데이트가 되지 않는다.** 서명이 다르면 Android가 설치를 거부한다.

1. 기존 앱에서 설정 → 데이터 → **백업 파일로 내보내기**로 백업 파일을 저장한다(공유 시트에서 파일 관리자·드라이브 등에 저장).
2. 기존 Diski 앱을 삭제한다(이때 기존 앱 내부 데이터가 삭제됨).
3. 새 `Diski-0.9.98.apk`를 설치한다.
4. 앱을 열고 설정 → 데이터 → 백업 파일 가져오기로 백업을 복원한다.

이번 버전 이후의 업데이트는 같은 release 키로 서명되고 `versionCode`가 증가하므로 **백업·삭제 없이 덮어쓰기 설치**하면 데이터가 유지된다.

### 설치
1. `Diski-0.9.98.apk`를 Android 기기로 옮긴다.
2. 파일 관리자에서 APK를 열고, 필요하면 "출처를 알 수 없는 앱 설치"를 허용한다.
3. 요구 사양: Android 6.0(Marshmallow, API 23) 이상. targetSdk 35.
4. 설치 후 앱 목록의 **Diski**를 실행한다. Android 설정 → 앱 → Diski에서 버전이 0.9.98로 표시되는지 확인한다. 앱 안에서는 설정 → 저장된 데이터의 **앱 버전**이 `v0.9.98`로 표시된다.

### 권한
- **카메라**: 디스크 촬영을 처음 사용할 때 요청된다. 거부해도 이미지 파일 읽기는 사용할 수 있다.
- 인터넷: OCR 모델·업데이트 등에 사용(모델은 앱에 내장되어 오프라인에서도 OCR 가능).
- 진동: 버튼 피드백용.
- 카메라 권한을 거부한 경우: Android 설정 → 앱 → Diski → 권한에서 카메라를 허용하거나, 앱에서 이미지 파일로 읽는다.

### 사용
- 하단 탭 5개(홈, 프리셋, 목표 명중, 마이 디스크, 강화 확률) + **더보기** 시트로 나머지 메뉴를 연다.
- **디스크 읽기**: 카메라 촬영 또는 이미지 파일 선택. 화면 공유는 APK에서 제공되지 않는다.
  - 기기가 4K를 지원하지 않으면 앱이 1080p → 720p → 기본 카메라 순서로 자동 대체하고, 열린 해상도를 안내한다.
  - 카메라가 열리지 않으면 권한 거부·카메라 없음·다른 앱 사용 중 등 원인을 한국어로 안내한다.
- OCR 결과는 미리보기에서 수정한 뒤 프리셋 또는 마이 디스크에 담는다. 확실하지 않은 값은 `확인 필요`로 표시된다.
- 앱을 백그라운드로 보내거나 종료했다가 다시 열어도 저장된 데이터(localStorage, 앱 내부 저장소)는 유지된다.
- 저장 실패(저장 공간 부족 등) 시 화면 상단에 빨간 안내 배너가 표시된다.

### 백업과 복원
- **내보내기**: 설정 → 데이터 → "백업 파일로 내보내기" → Android 공유 시트가 열리면 저장할 위치(파일 관리자, 드라이브, 퀵쉐어 등)를 선택한다. 공유를 취소하면 내보내기가 취소된다.
- **복원**: 설정 → 데이터 → 백업 파일 가져오기 → 파일 선택

### 업데이트(이번 버전 이후)
1. 새 버전 APK를 설치한다. 같은 서명 키·같은 `applicationId(net.diski.app)`·높은 `versionCode`이면 기존 데이터가 유지된다.
2. 업데이트 후 프리셋·마이 디스크·기록이 유지되는지 확인한다. 불안하면 업데이트 전에 백업을 내보낸다.

### 데이터 저장 위치와 삭제
- 데이터는 WebView의 앱 전용 저장소(`/data/data/net.diski.app/...`, localStorage 키 `diski.account.v2`)에 저장되며 일반 파일로 접근할 수 없다.
- 앱 삭제 또는 Android 설정 → 앱 → Diski → 저장공간 → 데이터 삭제 시 사라진다. 필요하면 미리 백업한다.

### 개발자용: 서명 키와 CI
- 고정 release 키: `android/app/diski-release.keystore`(alias `diski`, 비밀번호 `diski-release-2026` — 사이드로드용 공개 키)
- 다른 키로 빌드하려면 환경 변수 `DISKI_KEYSTORE_PATH`, `DISKI_KEYSTORE_PASSWORD`, `DISKI_KEY_ALIAS`, `DISKI_KEY_PASSWORD`를 지정한다.
- **이 키를 잃으면 새 버전을 덮어쓰기 설치할 수 없다.** 저장소 외 안전한 곳에 별도 보관한다.
- GitHub Actions는 `npm run check:versions`·`npm test` 후 `./gradlew assembleRelease`로 빌드하고 `apksigner verify --print-certs`, `aapt dump badging`으로 서명·버전을 확인한 뒤 업로드한다.
- 로컬 빌드: `npm ci` → `npm run android:release` (JDK 21, Android SDK 35 필요; 서명된 APK는 `android/app/build/outputs/apk/release/app-release.apk`)

---

## 3. Web/PWA

- **로컬 확인**: `npm ci` → `npm run build` → `npm run preview` (기본 포트 3000). 설정 → 저장된 데이터의 **앱 버전**이 `v0.9.98`인지 확인한다.
- **정적 호스팅**: `Diski-0.9.98-web-pwa.zip`을 사이트 루트 또는 하위 경로에 업로드한다. 상대 경로(`./assets/...`, `./sw.js`, `./tutorial/...`)라 하위 경로 배포를 지원한다.
- HTTPS에서 접속하면 Service Worker가 등록되고, 한 번 연 뒤에는 오프라인에서도 앱이 열린다. 새 빌드를 배포하면 캐시 이름(`diski-0.9.98-...`)이 바뀌어 다음 접속 시 갱신된다.
- 카메라는 HTTPS(또는 localhost)에서만 열린다. 브라우저가 권한을 거부하면 앱이 안내를 표시한다.
- 백업은 "백업 파일로 내보내기"로 JSON을 내려받고, 같은 메뉴의 가져오기로 복원한다.
- Freebuff처럼 호스트가 WASM을 잘못 응답하는 환경에서는 앱이 ORT WASM을 GitHub Pages(`https://weps-nascar-10s.github.io/Diski/ort/`)에서 불러온다. 2026-12-21 Freebuff `Diski.net` 사이트(preview·production)에 새 빌드를 재배포했다.

---

## 4. 소스에서 직접 빌드

```bash
npm ci
npm run check:versions      # 0.9.98 / Android versionCode 40 일치 확인
npx tsc --noEmit
npx vitest run              # 22파일 259개
npm run build               # dist/

# Windows: release/Diski-0.9.98-setup.exe 생성 (NSIS 필요, 없으면 electron-builder 캐시 번들 사용)
npm run electron:build:win

# Android: JDK 21 + Android SDK 35
npm run android:release     # android/app/build/outputs/apk/release/app-release.apk
```

- Windows 빌드 스크립트는 `MAKENSIS` 환경 변수 → PATH → Windows 기본 NSIS 경로 → electron-builder 캐시 순서로 `makensis`를 찾는다.
- 버전을 올릴 때는 `package.json`, `package-lock.json`, `android/app/build.gradle`(versionName·versionCode), `electron/installer.nsi` 기본값, `.github/workflows/release.yml` 기본 태그를 함께 바꾸고 `npm run check:versions`로 확인한다.
