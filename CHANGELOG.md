# CHANGELOG

## 1.0.0 (2026-12-22)

정식 출시(Stable) 버전. 0.9.99 베타에서 이어받은 기능을 안정화했습니다.

### 변경 사항
- 버전 번호 0.9.99 → 1.0.0 (package.json, package-lock.json, Android versionName/versionCode 40→41, Windows installer, GitHub Actions 기본 태그)
- `npm run check:versions` 통과 확인
- TypeScript 타입 검사(tsc -b) 통과
- 단위 테스트 24개 파일, 278개 케이스 통과
- 프로덕션 빌드(vite build) 성공
- README·도움말의 다운로드 링크를 v1.0.0으로 갱신

### 기존 기능 유지 (변경 없음)
- 강화 확률 계산, 프리셋, 마이 디스크, OCR, 카메라, 화면 공유
- 캐릭터별 세팅, 디스크 교체 전후 비교, 강화 기록/통계
- 파티 시너지, JSON 백업/복원, 설정/테마, 오프라인 PWA

### 검증 미완료 항목
실제 기기 OCR 정확도, 게임 내 강화 확률 가중치, 오프라인 동작, 플랫폼별 실행은
`KNOWN_ISSUES.md`와 `TEST_REPORT.md`를 참고하세요.
