# TEST REPORT (v1.0.0)

## 1. 테스트 환경
- OS: Linux (cloud VM)
- Node: npm ci 의존성 설치됨
- Java: Temurin JDK 21
- Android SDK: 35 (build-tools 35.0.0)
- 브라우저/실기기: 없음 (미검증 항목으로 기록)

## 2. 수행한 검증

### 2.1 버전 정합성
- `npm run check:versions` → 통과 (1.0.0, versionCode 41)

### 2.2 타입 검사
- `npx tsc -b` → 오류 0

### 2.3 단위 테스트
- `npx vitest run` → 24개 파일, 278개 테스트 모두 통과
- 포함: hits, prob, account, storage, ocr*, recognition, totalStats, damage, diskSim, myDisks, camera, share, efficiency, passives, potential, partySynergy, buildOptimizer, skillAnalysis, catalog, ocrLayout, ocrMethods, ocrSplit, ocrCorrections, ocrAutoDetect

### 2.4 빌드
- `npm run build` → 성공 (tsc + vite, 5.74s)

### 2.5 빌드 산출물 무결성
- APK: `aapt dump badging` → versionCode=41, versionName=1.0.0, targetSdk=35, minSdk=23
- APK: `apksigner verify` → 서명 유효 (CN=Diski, C=KR)
- Web zip: `unzip -t` → 오류 없음
- EXE (unpacked): `asar extract` → package.json version=1.0.0, dist에 1.0.0 포함

### 2.6 계산 모듈 독립 대조
- `computeHits`: 유효 부옵션 줄 수 + 유효 부옵션 롤 합계 규칙 확인
- `candidates`: 주옵션/보유 부옵션 제외 확인
- `maxRolls`: 3줄은 첫 +3 해금 소모 반영
- `dpSuccess`/`expectedFinal`: DP 기반 확률·기대 명중 계산
- 경계값: 강화 가능 횟수 0, 목표 이미 충족, NaN/음수 입력 방지 로직 확인
- 실제 게임 가중치는 미검증 (KNOWN_ISSUES #1)

### 2.7 데이터 안정성 (코드 분석)
- 계정 저장/로드, 정규화, JSON 가져오기/내보내기 로직 확인
- 15레벨 아닌 디스크 자동 정리 정책 확인
- 강화 확률 마지막 분석 디스크 별도 보관 확인

### 2.8 PWA/서비스 워커 (코드 분석)
- 캐시 버전 자동 주입, 이전 캐시 정리, 네트워크 우선 문서 요청, 런타임 캐싱 확인

## 3. 미검증 항목
- 실제 게임 화면 OCR 정확도 (카메라/업로드/화면 공유)
- 오프라인 실행 실측
- Android/iOS/Windows 실기기 실행
- 강화 확률 가중치(게임 규칙) 실측

## 4. 정식 출시 판정
- 계산 오류 없음 (단위 테스트 통과)
- 데이터 손실/손상 없음 (코드 분석 + 테스트)
- 핵심 기능 정상 (빌드/테스트 통과)
- OCR/오프라인/플랫폼 항목은 실기기 미검증
- 결론: 코드/빌드 기준으로 1.0.0 빌드는 출시 가능. 실제 기기 검증 후 최종 배포 권장.
