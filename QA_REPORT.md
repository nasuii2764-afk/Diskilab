# Diskilab (Diski + ZZZ-Scanner.Next 매크로) 3시간 품질 검증 최종 보고

- 일시: 2026-12-25
- 대상: 저장소 `/workspace/chats/bea0abaf09028cb842d0de65` (브랜치 `freebuff/bea0abaf09028cb842d0de65`, 커밋 안 함)
- 환경: Linux 클라우드 VM(gVisor) 2 vCPU / 4 GB, Node v24.22.1, npm 11.19.1, Python 3.12.3
- 없음: Java, Android SDK, Wine, Xvfb, 시스템 Chrome, 디스플레이
- 브라우저 검증: Freebuff 클라우드 Chromium(Playwright) → Vite 개발 서버(3000)
- 증거 폴더: `qa-evidence/` (로그·스크린샷 64개)

## 1. 최종 결과 표

| 구분 | 항목 | 기대 | 실제 | 결과 | 증거 |
| --- | --- | --- | --- | --- | --- |
| 0 기준선 | `npm ci` (lockfile) | 설치 성공 | 314 packages, exit 0 | 통과 | 명령 출력 |
| 0 기준선 | `npm run check:versions` | 실제 저장소 기준 통과 | 초기 크래시 → 스크립트 수정 후 exit 0, Android 경고 후 건너뜀 | 통과 | [check-versions.log](qa-evidence/check-versions.log) |
| 0 기준선 | `npm test` | 전체 통과 | 30개 파일, 383개 통과, 16.31s | 통과 | [test.log](qa-evidence/test.log) |
| 0 기준선 | `npm run build` | 오류·경고 없음 | exit 0, 3.75s, `dist` 70MB, 최대 `vendor-ort` 414.75kB, 경고 없음 | 통과 | [build.log](qa-evidence/build.log) |
| 0 기준선 | `npm run dev` | 3000에서 기동 | 기동, 브라우저 검증에 사용 | 통과 | [dev-server.log](qa-evidence/dev-server.log) |
| 0 기준선 | `npm run preview` | 정적 빌드 제공 | 개발 서버가 3000을 쓰는 동안 기본 포트 충돌, `--port 4173`에서 HTTP 200·title `Diski` | 통과 | [script-preview.log](qa-evidence/script-preview.log) |
| 0 기준선 | `npm run electron:dev` | Electron 창 실행 | `libglib-2.0.so.0` 없음, exit 127 (디스플레이 없음) | 확인 불가 | [script-electron-dev.log](qa-evidence/script-electron-dev.log) |
| 0 기준선 | `npm run electron:build:dir` | win-unpacked 생성 | exit 0, `Diski.exe` 250MB (PE32+ x86-64) | 통과 | [electron-build-dir.log](qa-evidence/electron-build-dir.log) |
| 0 기준선 | `npm run electron:build:portable` | portable exe 생성 | exit 0, `release/Diski 0.9.99.exe` 661MB (실행은 못 함) | 통과 | [script-electron-build-portable.log](qa-evidence/script-electron-build-portable.log) |
| 0 기준선 | `npm run electron:build:win` | `setup.exe` 생성 | win-unpacked까지 만든 뒤 `makensis ENOENT`로 exit 1 | 실패 | [script-electron-build-win.log](qa-evidence/script-electron-build-win.log) |
| 0 기준선 | `npm run cap:sync` | 동기화 | exit 0 (웹 자산만 동기화, Android 플랫폼 없음) | 통과 | [script-cap-sync.log](qa-evidence/script-cap-sync.log) |
| 0 기준선 | `npm run android:debug` / `android:release` | APK 빌드 | "android platform has not been added yet", exit 1 | 실패 | [debug](qa-evidence/script-android-debug.log), [release](qa-evidence/script-android-release.log) |
| 0 기준선 | 워크플로(`pages.yml`/`release.yml`/`windows.yml`) | 문서와 일치 | release.yml은 `v*` 태그에서 Windows zip만 생성(APK·설치형 없음) 확인, 문서를 실제에 맞게 수정 | 통과 | 워크플로 3개, README |
| 0 기준선 | README·docs·체크리스트 일치 | 실제 코드와 일치 | 1.0.0/APK/없는 탭/죽은 링크/없는 `OcrScreen.tsx`/낡은 크기·테스트 수 등 다수 불일치 → 수정 | 통과 | [README](README.md), [docs/PLATFORM.md](docs/PLATFORM.md), [CHECKLIST](CHECKLIST.md) |
| 2 계산 | 피해 공식(강공·명파·단조·이상, 치명타·관통·이상·방어 감소) | 손계산·시트값 일치 | 227/227 통과(예: 강공 4,194,127 / 명파 6,686,518 / 단조 3,966,180 / 이상 A 1,483,578·B 3,250,577) | 통과 | [calc-audit.log](qa-evidence/calc-audit.log) |
| 2 계산 | 총스탯·패시브·잠재력·파티 시너지·스킬 분석 | 손계산·유한값 | 227/227 통과, 67명 전원 유한값, 기본 엔비 HP 10,375/ATK 1,365/CR 41% 등 UI와 일치 | 통과 | [calc-audit.log](qa-evidence/calc-audit.log) |
| 2 계산 | 효율·확률 DP·명중·시뮬·최적화·자동 채우기·디스크 검색·임포트 | 손계산·전수 비교 일치 | 227/227 통과(효율 100.52/100.71/100.00%, DP=이항분포, 전수 최적해 일치) | 통과 | [calc-audit.log](qa-evidence/calc-audit.log) |
| 2 계산 | 경계값(NaN·하한 없는 감소율·소수·최대) | NaN/음수/왜곡 없음 | `calcAssault(NaN…)`=NaN, `resistanceMultiplier(resDown 150%)`=2.5 (라이브러리 가드 없음, UI 입력 범위 밖 재현은 확인 못 함) | 실패 | [calc-audit.log](qa-evidence/calc-audit.log) |
| 2 계산 | UI 표시 = 내부 계산·반올림 | 일치 | 비교 -17.86% 일치, 시뮬 HP% 7.5%→+3 12%, 부옵 4.8%→9.6%, 시너지 항목 합 41=표시 41 | 통과 | [ui-09b](qa-evidence/ui-09b-compare-disk.png), [ui-14](qa-evidence/ui-14-simulation.png) |
| 3 데이터 | 계정 초기값·정규화·손상 데이터·알 수 없는 필드 | 복구·유지 | 227/227 통과. 손상 JSON은 기본값 복구 + `diski.account.corrupt` 보관, 앱 정상 기동 | 통과 | [calc-audit.log](qa-evidence/calc-audit.log), [ui-24](qa-evidence/ui-24-corrupt-storage.png) |
| 3 데이터 | 마이 디스크 추가·중복 추가 거부 | 중복 거부 | 토스트 "이미 등록된 디스크입니다.", 개수 유지 | 통과 | [ui-03-mydisk-saved.png](qa-evidence/ui-03-mydisk-saved.png) |
| 3 데이터 | 마이 디스크 수정 중복 | 기존 디스크와 같아지면 거부 | 초기: 그대로 저장(중복 2건 생성) → 수정 후 거부, 저장 안 됨, 다른 값으로 바꾸면 저장 | 통과(수정) | [ui-04-dup-edit.png](qa-evidence/ui-04-dup-edit.png), [myDisks.test.ts](src/lib/myDisks.test.ts) |
| 3 데이터 | 마이 디스크 삭제·되돌리기·필터·검색·정렬 | 동작 | 확인창 → 삭제 → 배너 되돌리기 복원, 빈 결과 안내·필터 지우기, 명중순 정렬 | 통과 | [ui-05-mydisks-final.png](qa-evidence/ui-05-mydisks-final.png) |
| 3 데이터 | `diskImport.ts`·스캐너 JSON 배열·이전 중국어 키·슬롯 추정·추정 메시지 | 구현 | 해당 파일·기능 없음(직접 설정·백업 가져오기만 존재) | 실패 | `src/lib` 목록 |
| 3 데이터 | `inferred` 필드·"추정" 배지·"추정만" 필터 | 구현 | 해당 필드·UI 없음 | 실패 | [types.ts](src/lib/types.ts) |
| 3 데이터 | 백업 내보내기→가져오기 왕복 | 손실 없음 | 36,427자(version 2, 프리셋 7·디스크 3·파티 1), 미리보기 후 전체 교체, 저장 JSON 완전 일치 | 통과 | Playwright 측정, [ui-22](qa-evidence/ui-22-settings-reset.png) |
| 3 데이터 | 잘못된 JSON·배열·다른 앱·버전 없음·타입 불일치 | 거부 또는 안전 처리 | 각각 명시적 오류 문구, 타입 불일치는 0/0/0 미리보기로 안전 처리 | 통과 | Playwright 측정 |
| 3 데이터 | 범위별 초기화·확인 문구·되돌리기 | 동작 | '초기화' 입력 전 버튼 비활성, 마이 디스크만 삭제→되돌리기로 3개 복원 | 통과 | [ui-22-settings-reset.png](qa-evidence/ui-22-settings-reset.png) |
| 3 데이터 | localStorage 용량 초과 | 안내 | setItem 예외 시 role=alert "기기에 저장하지 못했습니다…" 표시, 해제 후 정상 저장 | 통과 | Playwright 측정(시뮬레이션) |
| 3 데이터 | 다른 탭 동기화 | 동작 | `storage` 이벤트 처리 코드 없음 | 실패 | `src` 검색 |
| 3 데이터 | 자동 저장 끄기 | 저장 수단 존재 | 초기: 저장 버튼 없음·안내 줄이 상단바에 가려짐, 등록 토스트 후 새로고침 시 소실 → [지금 저장] 추가·CSS 수정 → 저장·유지 확인 | 통과(수정) | [ui-20](qa-evidence/ui-20-autosave-off.png), [ui-21](qa-evidence/ui-21-manual-save.png) |
| 4 OCR | 입력 방식 선택 UI | 사진·화면 공유·카메라 | 3개 선택지와 안내 표시, Esc 닫힘 | 통과 | [ui-26-ocr-dialog.png](qa-evidence/ui-26-ocr-dialog.png) |
| 4 OCR | 엔진 로드·비(非)디스크 이미지 처리 | 원인 안내 | 영역 읽기 실패 → 전체 분석 제안 → "부옵션을 2개 이하로 읽었습니다" 등 수정 안내, 콘솔 오류 없음 | 통과 | [ui-29](qa-evidence/ui-29-ocr-run.png), [ui-30](qa-evidence/ui-30-ocr-full.png) |
| 4 OCR | 실제 게임 이미지 정확도·슬롯 폴백·연속 스캔·레벨 변경·권한 거부·화면 공유·카메라 | 정확·동작 | 실제 이미지·권한·화면 공유·카메라 환경 없음 | 확인 불가 | — |
| 4 OCR | OCR 보정 UI 저장 | 수정값 저장 | 비디스크 이미지에서 자동 채움·초기화 안내 확인, 실제 보정 저장은 미확인 | 확인 불가 | [ui-30](qa-evidence/ui-30-ocr-full.png) |
| 4 OCR | 도움말의 입력 방식 안내 | 실제와 일치 | 마이 디스크 "디스크 읽기→직접 입력"은 실제와 달라 `[디스크 설정하기]`로 수정 | 통과(수정) | [HelpTab.tsx](src/screens/HelpTab.tsx) |
| 4 OCR | Electron `app://`에서 OCR 로더 | 로드 | 실행 불가. asar에 Paddle 모델 3개·Tesseract 자산 9개·ORT wasm 14개 포함은 확인 | 확인 불가 | [asar-list.txt](qa-evidence/asar-list.txt) |
| 5 매크로 | 매크로 안내·웹 차단 | 안내 | 설명·시작 전 확인 항목 표시, 웹에서 시작 시 "Windows Diski 앱(Electron)에서만 동작합니다." | 통과 | [ui-27](qa-evidence/ui-27-macro-dialog.png), [ui-28](qa-evidence/ui-28-macro-start.png) |
| 5 매크로 | preflight·vision 단위 로직 | 테스트 통과 | `diskMacroPreflight.test.ts`·`diskMacroVision.test.ts` 포함 383개 통과 | 통과 | [test.log](qa-evidence/test.log) |
| 5 매크로 | 로컬/클라우드 선택·`Zenless Zone Zero Cloud` | 지원 | 프로세스명 `ZenlessZoneZero` 고정, 클라우드 선택 없음 | 실패 | [diskMacroProfile.ts](src/lib/diskMacroProfile.ts) |
| 5 매크로 | `scan_item`/`scan_progress`/`scan_complete`/`scan_error` 스트리밍 | 처리 | 해당 이벤트 없음(대기·등록·중복·건너뜀·실패·읽음 카운터만) | 실패 | [DiskMacroDialog.tsx](src/components/DiskMacroDialog.tsx) |
| 5 매크로 | 실제 Windows 게임 스캔·입력 잠금·Esc/중지·재시도·부분 결과 | 동작 | Windows·게임·디스플레이 없음 | 확인 불가 | — |
| 5 매크로 | IPC·`macro.ps1` 임의 경로/안전 중지 | 차단 | 실행 검증 불가(파일 포함만 확인) | 확인 불가 | [asar-list.txt](qa-evidence/asar-list.txt) |
| 6 UI | 12개 탭 렌더링·콘솔 오류 | 오류 0 | 12개 모두 렌더, 앱 콘솔 오류 없음 | 통과 | `ui-tab-01..12.png` |
| 6 UI | 홈·빈 상태·다음 행동 | 표시 | 소개·탭 안내·빈 상태 표시 | 통과 | [ui-01-home.png](qa-evidence/ui-01-home.png), [ui-02-state.png](qa-evidence/ui-02-state.png) |
| 6 UI | 프리셋 저장·공유·복제·삭제·가져오기 | 동작 | 저장(경고 포함), 코드 2,169자 복사, 복제 "엔비•2", 삭제 확인, 가져오기, 잘못된 코드 거부 | 통과 | [ui-06](qa-evidence/ui-06-preset-saved.png), [ui-07](qa-evidence/ui-07-preset-list.png), [ui-08](qa-evidence/ui-08-preset-imported.png) |
| 6 UI | 피해 비교·적 방어력·결과 복사 | 동작 | A 2,254 vs B 1,852(-17.86%), 방어력 476.4에서 3,100 vs 2,546, 복사 582자 | 통과 | [ui-09](qa-evidence/ui-09-compare.png), [ui-09b](qa-evidence/ui-09b-compare-disk.png) |
| 6 UI | 나의 파티·시너지 | 동작 | 저장·인라인 이름 변경·공유 6,398자·가져오기·삭제, 시너지 보기 41점 | 통과 | [ui-11](qa-evidence/ui-11-party.png), [ui-12](qa-evidence/ui-12-party-saved.png), [ui-13](qa-evidence/ui-13-synergy.png) |
| 6 UI | 디스크 시뮬레이션 | 동작 | 4번 HP% +0(7.5%) → 강화 1회 → 12%, 명중 3, 기록 표시 | 통과 | [ui-14-simulation.png](qa-evidence/ui-14-simulation.png) |
| 6 UI | 테마 5종·글자 크기·간단 모드 | 동작 | data-theme과 실제 배경색 변경 확인, 16→17.6px, 탭 12→4+더보기 | 통과 | [ui-15](qa-evidence/ui-15-settings.png), [ui-16-green](qa-evidence/ui-16-theme-green.png), [ui-16-black](qa-evidence/ui-16-theme-black.png), [ui-16-indigo](qa-evidence/ui-16-theme-indigo.png), [ui-18](qa-evidence/ui-18-simple-mode.png) |
| 6 UI | '소수점 자리' 설정 | 표시 자릿수 변경 | 어디에도 반영되지 않는 죽은 조작부 → 조작부·README 문구 제거 | 통과(수정: 제거) | [SettingsTab.tsx](src/screens/SettingsTab.tsx) |
| 6 UI | 반응형 320/360/500/768/1280/1920 | 가로 넘침 없음 | 5개 화면×6폭 가로 넘침 없음, 360px 모바일 레이아웃 확인 | 통과 | Playwright 측정, [ui-31](qa-evidence/ui-31-mobile-360-mydisks.png), [ui-32](qa-evidence/ui-32-mobile-360-preset.png) |
| 6 UI | 키보드 전체 경로·포커스 표시 | 사용 가능 | Esc 닫힘은 확인, 전체 Tab 순서·포커스 표시·Enter/Space 경로는 미검증 | 확인 불가 | Playwright Esc 측정 |
| 6 UI | 스크린리더·색 대비 | 접근 가능 | 실사용 검증 안 함 | 확인 불가 | — |
| 6 UI | 문구·확인창 일관성 | 일관 | 프리셋 삭제 확인창은 "엔비"(표시명 "엔비•1"과 불일치), 파티 삭제만 네이티브 `confirm` 사용, 저장 시 토스트 없음 | 실패 | [PresetTab.tsx](src/screens/PresetTab.tsx), [MyPartyTab.tsx](src/screens/MyPartyTab.tsx) |
| 7 UX | 첫 실행·빈 상태·수동 등록·실수/되돌리기 | 막힘 없음 | 홈 안내, 빈 상태, 직접 등록, 삭제·초기화 되돌리기 확인 | 통과 | `ui-01`, `ui-03`, `ui-05`, `ui-22` |
| 7 UX | 스캐너 사용자 흐름 | 끝까지 동작 | Windows 게임 환경 없음 | 확인 불가 | — |
| 7 UX | 강화 담당자(강화 전후·효율·추천 적용) UI 흐름 | 동작 | 계산 로직은 대조 통과, 화면 조작 흐름은 미검증 | 확인 불가 | [calc-audit.log](qa-evidence/calc-audit.log) |
| 7 UX | 파티/빌드 담당자(최적화 적용) UI 흐름 | 동작 | 최적화 라이브러리 대조 통과, UI 적용 버튼 흐름은 미검증 | 확인 불가 | [calc-audit.log](qa-evidence/calc-audit.log) |
| 7 UX | 공유 사용자(프리셋·파티 코드) | 왕복 | 코드 복사→가져오기 확인 | 통과 | `ui-07`, `ui-12` |
| 7 UX | 초보자·숙련자·3초 이해도 | 이해 가능 | 도움말 렌더만 확인, 실사용자 평가 없음 | 확인 불가 | — |
| 8 경계 | XSS(이름) | 실행 안 됨 | 파티 이름 `<b>x</b>`가 텍스트로만 표시·값 그대로 저장 | 통과 | Playwright 측정 |
| 8 경계 | 500개 디스크 목록 | 부드러운 스크롤·검색 | 20개씩 렌더, 전체 500개 표시, 화면 약 1.5s, 검색 약 0.5s | 통과 | [ui-25-500disks.png](qa-evidence/ui-25-500disks.png) |
| 8 경계 | 콘솔 오류·미처리 Promise | 없음 | 검증 중 앱 오류 없음(미리보기 호스트의 manifest 403·beacon CSP는 앱 외부) | 통과 | Playwright 관찰 |
| 8 경계 | 메모리 누수·네트워크 차단·느린 OCR·PWA 캐시 업데이트 | 없음/동작 | 측정·검증하지 못함 | 확인 불가 | — |
| 8 경계 | Electron IPC 임의 경로·파일 선택 취소 | 안전 | 실행하지 못해 미검증 | 확인 불가 | — |
| 9 EXE | `win-unpacked/Diski.exe` | 존재 | PE32+ x86-64 GUI 250MB | 통과 | [electron-build-dir.log](qa-evidence/electron-build-dir.log) |
| 9 EXE | asar에 스캐너 Helper·모델·데이터 | 포함 | 1,674개 항목: `macro.ps1`, `macroBridge.cjs`, `preload.cjs`, `main.cjs`, `dist/index.html`, `sw.js`, 모델 3개, Tesseract 자산 9개, ORT wasm 14개, package version 0.9.99 | 통과 | [asar-list.txt](qa-evidence/asar-list.txt) |
| 9 EXE | portable exe | 생성 | `release/Diski 0.9.99.exe` 661MB, 코드 서명 생략 | 통과 | [script-electron-build-portable.log](qa-evidence/script-electron-build-portable.log) |
| 9 EXE | 설치형 `Diski-0.9.99-setup.exe` | 생성 | `makensis` 없음, 워크플로에도 설치형 단계 없음 | 실패 | [script-electron-build-win.log](qa-evidence/script-electron-build-win.log) |
| 9 EXE | exe 실행·복사 실행·실제 스캔·새 계정 설치/제거·SmartScreen·속성/아이콘/바로가기 | 동작 | Linux·디스플레이·Wine 없음. 서명 없음만 로그로 확인 | 확인 불가 | [electron-build-dir.log](qa-evidence/electron-build-dir.log) |

## 2. 실패 항목 상세 (재현·원인·수정·재테스트)

### F1. 마이 디스크 수정으로 중복 디스크 생성 (수정 완료)
- 재현: 4번 HP%(치명타 확률 2·치명타 피해 1·공격력% 0·공격력 2)와 4번 HP%(롤 0) 두 디스크를 만든 뒤 둘째를 첫째와 같게 수정 → 저장.
- 기대: "이미 등록된 디스크입니다." 거부. 실제(수정 전): "디스크를 수정했습니다." 후 같은 키 2건 저장.
- 원인: `updateMyDisk`와 `MyDisksTab` 수정 경로에 중복 검사 없음.
- 수정: `findDuplicateDisk(list, disk, excludeId)` 추가, `updateMyDisk`는 중복이면 목록 유지, `MyDisksTab`은 등록 전 확인 후 토스트. 회귀 테스트 1개 추가.
- 재테스트: 같은 조작에서 토스트·저장 안 됨·개수 2 유지, 다른 롤로 바꾸면 저장. 단위 테스트 12/12, 전체 383/383 통과.

### F2. 설정 '소수점 자리'가 아무 곳에도 반영되지 않음 (수정: 조작부 제거)
- 재현: 설정에서 2자리 선택 → 피해 비교 등 수치 변화 없음. 코드 검색에서 `settings.decimals`를 읽는 곳이 설정 화면 외에 없음.
- 수정: 죽은 조작부를 설정 화면에서 제거(저장 필드는 이전 데이터 호환을 위해 유지), README 문구 수정.
- 재테스트: 설정 화면에서 소수점 조작부 없음(Playwright), 테스트·빌드 통과.

### F3. 자동 저장 끄기 시 저장 수단 없음 + 안내 줄 가림 (수정 완료)
- 재현: 상단 자동 저장 끄기 → 마이 디스크 수동 등록(토스트 "등록했습니다.") → localStorage 개수 그대로(2) → 새로고침 시 디스크 소실.
- 원인: 자동 저장이 꺼지면 `saveAccount`를 부르지 않는데 화면에 저장 버튼이 없고, 안내 문구는 "저장 버튼"을 언급. 또한 넓은 화면에서 `.save-off-bar`/`.save-error-bar`가 `position: fixed` 상단바(57px) 뒤에 가려짐.
- 수정: 상단 안내 줄에 [지금 저장] 버튼 추가와 정확한 문구, 넓은 화면용 여백 CSS 추가, 도움말·README 문구 수정.
- 재테스트: 끄기 → 디스크 등록(UI 3·저장 2) → [지금 저장] 클릭 → 저장 3·"지금 기기에 저장했습니다." → 새로고침 후 UI 3 유지. 안내 줄 y=57로 상단바 아래 표시.

### F4. `check:versions` 크래시·실제와 다른 검사 (수정 완료)
- 재현: `npm run check:versions` → `ENOENT android/app/build.gradle`. 스크립트는 `release.yml`의 `default: 'v...'`와 `assembleRelease`도 요구했으나 실제와 다름.
- 수정: Android는 파일이 있을 때만 검사하고 없으면 경고 후 계속. 실제 워크플로(release.yml 태그·zip·Release 게시, windows.yml, pages.yml) 검사로 교체.
- 재테스트: exit 0, "Version check passed: 0.9.99 (Android skipped (android/ not present))".

### F5. 문서·도움말이 실제 코드와 불일치 (수정 완료)
- 내용: v1.0.0/278 테스트/Android versionCode 41 주장, 없는 APK·setup.exe 링크, 없는 '목표 명중' 탭과 5개 간단 모드 탭, 프리셋 "이름 변경", `OcrScreen.tsx`, 낡은 청크 크기·산출물 크기, 직접 입력 경로.
- 수정: README·HelpTab·CHECKLIST·TEST_REPORT·CHANGELOG·KNOWN_ISSUES·docs/PLATFORM.md·docs/PATCH_UPDATE.md를 실제 상태(0.9.99, 30파일 383테스트, release.yml은 Windows zip만, `android/` 없음)로 정리. `check:versions` 재통과.

### F6. 설치형 exe(`electron:build:win`) 실패 (미해결)
- 재현: `npm run electron:build:win` → exit 1, `Could not run makensis: spawnSync makensis ENOENT`.
- 원인: 이 VM에 NSIS(makensis)가 없고, 저장소 배포 워크플로에도 설치형 exe 단계가 없음. 코드 서명 인증서도 없음.

### F7. Android 스크립트 실패 (미해결, 저장소 상태)
- 재현: `npm run android:debug`/`android:release` → "android platform has not been added yet." `android/` 디렉터리가 저장소에 없고 Java·SDK도 없음.

### F8. 체크리스트에 있으나 저장소에 없는 기능 (미해결)
- `diskImport.ts`(스캐너 JSON 배열·중국어 키·슬롯 추정·"x개 추정" 안내), `inferred` 필드·"추정" 배지·"추정만" 필터, 매크로 `scan_item/scan_progress/scan_complete/scan_error` 스트리밍, `Zenless Zone Zero Cloud` 프로세스 선택, 다른 탭 localStorage 동기화.

### F9. 계산 라이브러리 경계값 방어 부족 (미해결, 경미)
- `calcAssault`에 NaN을 넣으면 NaN 반환, `resistanceMultiplier`에 resDown 150를 넣으면 2.5(하한 없음). UI 숫자 입력은 범위를 제한하므로 UI 재현은 확인하지 못함.

### F10. 확인창·문구 일관성 (미해결, 경미)
- 프리셋 삭제 확인창이 표시명("엔비•1")이 아닌 원래 이름("엔비")을 씀. 파티 삭제만 브라우저 기본 `confirm`을 사용. 프리셋·파티 저장 후 토스트가 없음.

## 3. 3시간 진행표 대비 결과

| 구간 | 계획 | 실제 결과 | 발견 버그 |
| --- | --- | --- | --- |
| 0:00~0:15 | 저장소/빌드/테스트 기준선 | 완료. 스크립트 전부 실행(일부 환경 실패 기록). 실제 소요 시간은 세션 중단·재시작으로 정확히 측정 못 함 | check:versions 크래시, 문서 불일치, electron:build:win·android 스크립트 실패 |
| 0:15~0:55 | 계산 로직 전체 | 완료(독립 대조 227/227 + UI 표시 대조) | 라이브러리 경계값 2건 |
| 0:55~1:15 | 데이터/import/export | 완료(백업 왕복·손상·quota·초기화·500개 성능) | 수정 중복, 자동 저장 끄기 데이터 소실, 죽은 소수점 설정 |
| 1:15~1:40 | OCR | 입력 선택·엔진 로드·비디스크 이미지 오류 안내 확인. 실제 게임 이미지 정확도는 확인 불가 | 도움말 직접 입력 경로 불일치 |
| 1:40~2:10 | 스캐너/매크로 | UI 안내·웹 차단·단위 테스트 확인. 실제 스캔은 확인 불가 | 클라우드 프로필·스트리밍 이벤트 없음 |
| 2:10~2:45 | 화면/UI/접근성 | 12탭·주요 흐름·테마 5종·반응형 6폭 완료. 스크린리더·전체 키보드 경로는 확인 불가 | 문구·확인창 일관성 |
| 2:45~3:00 | 시나리오/오류/성능/exe/보고 | 백업·초기화·손상·quota·500개·exe 생성 완료. 실제 exe 실행은 확인 불가. 보고서 작성 | setup.exe 실패 |

## 4. 출시 가능 여부

- **웹 앱: 조건부 출시 가능.** 검증 범위에서 치명 결함은 없었고, 찾은 결함 5건은 수정 후 같은 방법으로 재테스트해 통과했습니다(자동 테스트 383/383, 빌드·버전 검사 통과).
- **Windows exe·Android: 출시 판단 보류.** 설치형 exe 생성 실패(NSIS 없음), exe 실제 실행·게임 스캔·매크로·실제 OCR 정확도·Android는 이 환경에서 확인하지 못했습니다.

## 5. 남은 위험 (5줄 이내)

1. Windows 실제 게임에서 매크로 스캔·안전 중지·설치형 exe 설치/제거/SmartScreen을 검증하지 못했습니다.
2. 실제 게임 스크린샷 OCR 정확도, 화면 공유·카메라 권한 흐름, 연속 읽기 결과를 검증하지 못했습니다.
3. 체크리스트의 `diskImport`·"추정" 배지/필터·`scan_*` 스트리밍·클라우드 프로필·다중 탭 동기화가 저장소에 없습니다.
4. 자동 저장을 끄면 [지금 저장]을 누르거나 자동 저장을 다시 켜기 전까지 새로고침 시 변경이 사라집니다.
5. 오프라인 PWA·서비스 워커 업데이트, Android, 스크린리더 접근성, 계산 라이브러리 경계값(NaN 등)은 미검증·미수정 상태입니다.
