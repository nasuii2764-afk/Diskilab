# 캐릭터·세트·엔진 데이터 갱신 절차 (Patch update)

Diski의 캐릭터·엔진·세트 데이터는 Zenless Zone Zero **3.4~3.5** 기준으로
`src/lib/data/`에 들어 있습니다. 게임 패치마다 아래 절차로 갱신하세요.

## 1. 갱신 대상 파일

- `src/lib/data/characterBaseStats.ts` — 캐릭터 id별 기본 스탯(체력·공격력·방어력·충격력·치명타·이상·에너지 회복). Nanoka 데이터로 자동 생성한 파일입니다.
- `src/lib/data/characterPassives.ts`, `characterEffects.ts`, `characterScaling.ts` — 캐릭터 패시브·핵심기·추가 능력·돌파/잠재력 보정.
- `src/lib/data/engineBaseStats.ts`, `enginePassives.ts` — W-엔진 기본 스탯과 재련 1~5 패시브(자동 생성).
- `src/lib/data/engineImages.ts` — 엔진 id별 아이콘 파일 이름과 등급. 아이콘 파일은 `public/img/engine/`에 있습니다.
- `src/lib/data/discSetEffects.ts` — 디스크 세트 2세트/4세트 효과와 기본 스탯(자동 생성). 세트 id는 `catalog.ts`의 `SET_CATALOG`·`images.ts`의 `DISC_SET_IMAGE_BY_NAME`과 맞춰야 합니다.
- `src/lib/data/partyBuffs.ts`, `potential.ts`, `assaultBosses.ts`, `etherealInfo.ts` — 파티 버프·잠재력·강습전 보스·에테리얼 정보.
- `src/lib/catalog.ts` — 화면에 보이는 캐릭터·세트 한국어 이름, 분류, 검색 별칭(`CHARACTER_CATALOG`, `SET_CATALOG`). OCR은 이 목록으로 세트·캐릭터 이름을 보정하므로 **새 세트·캐릭터는 여기에도 추가해야 합니다.**
- `src/lib/build.ts` — 캐릭터별 전용 엔진 표(`SIGNATURE_ENGINE_BY_CHARACTER`, 엔진 id는 `engineBaseStats.ts`의 값).
- `src/lib/images.ts` — 캐릭터·세트 이미지 연결(`CHARACTER_IMAGE_BY_ID`, `CHARACTER_IMAGE_BY_NAME`, `DISC_SET_IMAGE_BY_NAME`). 이미지 파일은 `public/img/zzz/`에 있습니다.

## 2. 갱신 절차

1. 게임 패치 노트와 Nanoka(zzz.nanoka.cc) 데이터를 확인합니다.
2. 자동 생성 파일(`characterBaseStats.ts`, `characterPassives.ts`, `engineBaseStats.ts`, `enginePassives.ts`, `engineImages.ts`, `discSetEffects.ts`)을 새 데이터로 다시 만듭니다.
3. 새 캐릭터·세트의 한국어 이름·분류·별칭을 `src/lib/catalog.ts`에 추가합니다. OCR 이름 보정이 이 목록을 쓰므로 빠뜨리면 읽은 이름이 보정되지 않습니다.
4. 새 캐릭터의 전용 엔진은 `src/lib/build.ts`에 추가하고, 아이콘 파일은 `public/img/zzz/`·`public/img/engine/`에 넣은 뒤 `src/lib/images.ts`·`src/lib/data/engineImages.ts`에 연결합니다.
5. `npm test`와 `npm run build`를 실행해 타입·계산·OCR 이름 보정 테스트를 확인합니다.
6. 버전을 올립니다. `scripts/check-versions.mjs`가 아래 항목을 검사합니다.
   - `package.json`, `package-lock.json`(루트와 `packages[""]`)
   - `android/app/build.gradle` — 파일이 있을 때만 `versionName`·`versionCode`·applicationId·서명 설정을 검사(없으면 경고 후 건너뜀)
   - `electron/installer.nsi` — `APP_VERSION`과 Windows 버전 리소스
   - `.github/workflows/release.yml` — `v*` 태그 트리거, Windows 빌드, `Diski-$version-win-x64.zip`, GitHub Release 게시
   - `.github/workflows/windows.yml` — Windows 폴더 실행 빌드
   - `.github/workflows/pages.yml` — `dist` 업로드
   - 서비스 워커 캐시 이름(`diski-<버전>-<빌드 해시>`)은 `vite.config.ts`가 빌드할 때 자동으로 바꿉니다.
7. `npm run check:versions`로 버전을 확인하고 커밋·`v<버전>` 태그를 푸시하면 `release.yml`이 Windows zip을 만들어 GitHub Releases에 올립니다.

## 3. 주의

- 캐릭터·세트 데이터와 이미지는 게임사 자산이므로 `NOTICE.md`의 라이선스 안내를 따릅니다.
- OCR은 디스크 화면의 8개 영역을 잘라 읽습니다. 기준 좌표는 1920×1080이고, 화질 선택은 1280×720·1366×768·1600×900·1920×1080·2560×1440·3840×2160 6가지입니다(`src/lib/ocrLayout.ts`). 화질마다 직접 맞춘 좌표를 저장할 수 있고, 화면 사진으로 자동 찾기(`src/lib/ocrAutoDetect.ts`)도 있습니다. 게임 UI 배치가 바뀌면 설정 → 읽기 영역에서 좌표를 다시 맞추세요.
- 아이콘이 없으면 `?`로 표시될 수 있습니다 (README 참고).
