# 스프레드시트 계산기 → 앱 활용 지도 (2026-12-29)

목적: 시트의 계산기 10개가 앱의 어디에서, 어떤 함수로, 어떤 값으로 계산되는지 정리한다.
원본 시트: `135f_Nq_LW8QUEg1e6pE1JFWPEICoqaf0GOgZPBuanKw` (10시트). 입력 칸 정리: `SHEET_INPUT_MAP.md`.

## 1. 한눈에 보기

| 시트 | 앱 계산 함수 | 쓰이는 화면/기능 | 직접 입력 UI |
|---|---|---|---|
| 강공 계산기 | `calcAssault` (`src/lib/damage.ts`) | 피해 비교·최적 조합·파티 시너지의 **피해 지수** | 없음 |
| 명파 계산기 | `calcMyeongpa` | 같은 곳 (명파 캐릭만) | 없음 |
| 단조 계산기 | `calcDanjo` | 같은 곳 (단조 캐릭만) | 없음 |
| 이상 계산기 | `calcAnomaly` | 같은 곳 (이상 캐릭만) | 없음 |
| 이상계수/추가배율/레미엘(같은 시트 안) | `calcAnomalyHelper` (일부만) | **어디에도 연결 안 됨** | 없음 |
| 노말/절망 계산기 | `assaultBands`·`assaultDamageScore`·`calcAssaultScore` | **어디에도 연결 안 됨** | 없음 |
| 시즌별강습HP | `ASSAULT_SEASONS`(1~12), `NANOKA_ASSAULT_BOSSES`, `ETHEREAL_INFO` | 정보 탭 표시만. 계산엔 미사용 | 없음 |
| 딜러/서포터 자버프시너지 | `characterPassives`·`characterEffects`·`partyBuffs`·`potential` | 스탯·피해 지수·파티 시너지 점수 | 없음 |
| (숨김) 이상계수 도출용 시트 | 일부 상수만 `damage.ts`에 복사 | `calcAnomalyHelper`에서만(미연결) | 없음 |

**요약:** 앱에 있는 것은 "디스크/프리셋 비교를 위한 상대 피해 지수" 계산기 4종이다. 시트의 6개 계산기를 사용자가 직접 쓰는 화면, 보스 선택, 스킬 계수 자동 연결, 이상계수 도우미, 노말/절망 점수는 아직 없다.

## 2. 공통 계산 구조 (앱)

```
프리셋(캐릭·디스크 6개·세트·돌파·코어·잠재력·엔진·재련)
  → totalStats.statsForBuild()
      ├─ 캐릭 기초 스탯 characterBaseStats.ts (Lv60)
      ├─ 엔진 engineBaseStats.ts
      ├─ 디스크 주옵/부옵 + 세트 discSetEffects.ts
      ├─ 캐릭 패시브/돌파/추가능력 characterEffects.ts
      ├─ 엔진 패시브/재련 engineEffects()
      └─ 잠재력 potential.ts
  → diskCompare.dealerDamage()
      ├─ sharedDamageInput() : stats·raw·offense → 계산기 공통 입력
      ├─ mergeMods(파티 버프, 잠재력 자버프, 캐릭/엔진 자버프) → PartyBuffMods
      └─ 역할에 따라 calcAssault / calcMyeongpa / calcDanjo / calcAnomaly 호출
  → DealerDamage { damage(올림), raw, result(DamageResult: breakdown·notes) }
```

- 기준 두 가지:
  - `townDamageForBuild` = 6개 디스크를 낀 **마을 스펙**을 계산식에 넣음. 조건부 효과·파티 버프 없음. **피해 비교/최적 조합**에서 사용.
  - `damageForBuild` = **전투 스탯**(조건부 효과·자버프·파티 버프 포함). **최적 조합(세트/주옵)** 과 **파티 시너지**에서 사용.
- 공통 고정값: 스킬 계수 `skillPct=100` (강공/명파/단조), 이상 계수 `anomalyCoefPct=635`·`additionalMultiplier=1`·`level=60`·`lumenEnabled=false`·`groggy=false` (이상). 적 방어력 기본 `952.8` (선택: 952.8 / 476.4 / 1588).
- 표기: 앱은 실제 표기 데미지가 아니라 **비교용 피해 지수**로 부른다. (강공/명파/단조는 스킬계수 100%, 이상은 635% 고정이라 절대 수치가 아님.)

## 3. 시트별 상세

### 3-1. 강공 계산기 → `calcAssault`
- 구현: 시트 `강공 계산기` 공식 그대로 (`damage.ts`). 시트 예시 4,194,127과 일치(테스트).
- 입력 채움 (`diskCompare.ts` `sharedDamageInput`):
  - 캐릭기초공·엔진기본공·디스크 공%/깡공·치피·관통: `totalStats`가 최종값으로 계산 → `manualTownAtk/manualCombatAtk = raw.atk`, `critRatePct=min(100, raw.critRate)`, `selfCritDmgPct=raw.critDmg`, `penRatePct=raw.penRate`, `penFlat=raw.penFlat`.
  - 피해 증가: `offense.dmgPct + offense.elementDmg + offense.normalDmgPct + mods.dmgPct`.
  - 방어력 감소: 파티 `mods.defShredPct` + 프리셋 `build.defShred`.
  - 속저깎/속저무: `mods.resShredPct`/`mods.resIgnorePct`.
  - 그로기: 기본 150 + `mods.stunDmgPct`. 받피증: `mods.receivedIncreasePct`. 받피감 0.
  - 적 방어력: `enemyDef` 인자(기본 952.8).
- 쓰이는 곳:
  - `src/screens/PerformanceCompareTab.tsx` ("피해 비교 및 추천" 탭): 디스크 1개 교체 비교, 여러 칸 교체 비교, 프리셋 비교 → `townDamageForBuild`. 적 방어력 드롭다운(3개 값). `DamageSteps`로 계산 과정 펼쳐 보기.
  - `src/components/BuildOptimizerCard.tsx` + `src/lib/buildOptimizer.ts`: 세트/주옵션 조합 추천 (`damageForBuild`).
  - `src/lib/diskSearch.ts`, `src/lib/fillOptimizer.ts`, `src/components/FillDraftModal.tsx`: 6디스크 조합 최적화·부옵션 채우기 (`townDamageForBuild`, 일부 `damageForBuild`).
  - `src/lib/partySynergy.ts` (`computeSynergy`) → `src/screens/PartySynergyTab.tsx`: 파티 버프 전/후 팀 피해 지수, 파티 점수 (`damageForBuild` + `PartyBuffMods`).
- 없는 것: 직접 입력 화면, 스킬 선택/스킬계수 자동, 보스/시즌 선택, 치확 100 초과 처리(앱은 100 상한, 시트는 상한 없음), 받피감 출처.

### 3-2. 명파 계산기 → `calcMyeongpa`
- 구현: `calcMyeongpa` (시트 예시 6,686,518 일치).
- 입력 채움: 공통 + `manualTownHp=raw.hp`, `manualCombatHp=raw.hp`, `manualPenetration=floor(raw.atk*0.3 + raw.hp*0.1)` (시트의 `E7 + (A7×B7%+C7)×0.3 + (E5×F5%)×0.1 + F7`을 최종 스탯으로 단순화), `penDmgIncreasePct=offense.sheerDmgPct`, `skillPct=100`.
- 쓰이는 곳: 강공과 같은 화면들. `roleOfPreset`이 `명파`일 때 자동 선택.
- 없는 것: 관입력 버프(고정 관입력 `penBuff`) 자동 수집, 직접 입력 화면.

### 3-3. 단조 계산기 → `calcDanjo`
- 구현: `calcDanjo` (시트 예시 3,966,180 일치).
- 입력 채움: 공통 + `manualTownDef=raw.def`, `manualCombatDef=raw.def`, `townCritPct=raw.critRate`, `townCritDmgPct=0`(35% 환산은 `totalStats`에서 이미 `raw.critRate`에 반영, sunbringer/claret 예외 메모만 표시), `baseBreakPct=(raw.sheerDmg ?? 0)+offense.lacerationPct`, `sharpPct=offense.sharpDmgPct`, `skillPct=100`. 별의 비석 4세트 불속성 예리 피해는 방어력 20% 무시로 반영(`starFireIgnore`).
- 쓰이는 곳: 강공과 같은 화면들. `roleOfPreset`이 `단조`일 때.
- 없는 것: 직접 입력 화면, 절단피해 기본값/파티 버프의 자동 분리(현재는 합산값).

### 3-4. 이상 계산기 → `calcAnomaly`
- 구현: `calcAnomaly` (시트 예시 A 1,483,578 / B 3,250,577 일치). 시트의 딜러 A/B는 함수 하나로 일반화. **시트의 A↔B 피증표 스왑 구조는 사용하지 않음**(각각 독립 계산).
- 입력 채움: 공통 + `baseMastery=raw.anomalyProficiency`, `anomalyDmgMult=1+(mods.anomalyDmgMultPct + offense.anomalyDmgPct)/100`, `selfDmgPct=base.selfDmgPct-offense.normalDmgPct`, `anomalyCoefPct=635`, `additionalMultiplier=1`, `level=60`, `lumenEnabled=false`, `groggy=false`, `baseAnomalyMastery=raw.anomalyMastery`(참고 표시용), 이상 유형별 추가 피해/강습 보정 없음.
- 캐릭 예외: 미야비는 이상 대신 직격(강공식) 지수. 이상 치명타는 아리아/피닉스/제인만 `dealerDamage`에서 별도 배율을 곱함(각 캐릭 고유 공식).
- 쓰이는 곳: 강공과 같은 화면들 + `partySynergy` (`anomalyDmgMultPct`/`disorderDmgMultPct` 전달).
- 없는 것: 스킬계수 자동(635 고정), 이상계수 도우미 연결, 추가배율표(아리아/남궁우/제인/벨리나/앨리스), 유형(난개/난류/혼돈/속성) 선택, 그로기/루멘 변이, 레미엘 광휘 전용 계산.

### 3-5. 이상계수 계산기·추가배율 계산기·레미엘 전용 (이상 시트 안 + 숨김 시트)
- 구현된 것: `calcAnomalyHelper` — 모드 `속성이상`/`혼돈`/`서리`/`난류`/`난개`/`광휘`. 상수 `ANOMALY_ATTRIBUTE_BASE`, `CHAOS_TIME_COEFF`, `TURBULENCE_BASE/TIME_COEFF`, `NANGAE_CHARACTER_RATE`, `NANGAE_PRESETS`.
- 연결 상태: **어떤 화면·비교 계산에도 호출되지 않음** (`damage.ts` 안에만 존재).
- 부족/차이:
  - 추가배율표(아리아/남궁우/제인/벨리나 6돌, 숨김 표의 앨리스 18%/초·최대 180%)가 없음.
  - 시트 이상 계산기 G33(속성) / G35(혼돈·서리) / G37(난류) / G39:G45(난개) / G46(광휘) / G52:G55(추가배율)을 직접 연결하는 UI 없음. 시트의 J44/J45(이상계수%/추가배율 수동기입)에 해당하는 자동 연결도 없음.
  - 혼돈 `풍화`: 앱은 기본 450으로 계산, 시트는 100(시간계수 0). 시트 기준으로 수정 필요.
  - 레미엘 전용 계산기(저항계수 1돌 +50%, 변이 3이상 편성, 전엔 재련 0/20/23/26/29/32, 광휘계수)는 미구현. (전엔 재련 값은 Nanoka 엔진 14158에서 20/23/26/29/32로 확인됨.)
  - `NANGAE_PRESETS`는 시트 난개 표의 일부만 요약(벨리나 광역 255만 있고 국소 145/궁극기 680 없음, 프로미아 4종 중 1종, 남궁우/아리아/그레이스/버니스/비비안 표 전체 없음).

### 3-6. 노말/절망 계산기 → 점수 함수
- 구현: `assaultBands(mode)`, `assaultDamageScore(damagePct, mode)`, `calcAssaultScore({bossHp, currentDamage, operationScore, mode})` (damage.ts).
  - 노말: 누적표 29구간(분모 874), 절망: 24구간(분모 1580), 피해 점수 60,000 상한, `totalScore = round(피해점수)+round(조작점수)`, `normalizedScore = round(totalScore/6)` (1~10000).
- 연결 상태: **아무 데서도 호출되지 않음.** 시트의 Condition/여분 점수 표(C~E열)와 피해 점수표 예시(F16:G21, I16:I21)는 미구현.
- UI: 없음(사용자와 "나중에" 합의됨).

### 3-7. 시즌별강습HP
- 구현:
  - `ASSAULT_SEASONS` (damage.ts): 시즌 1~12의 3보스 이름+HP. **미사용**.
  - `NANOKA_ASSAULT_BOSSES` (data/assaultBosses.ts): 보스 6개 HP·방어력. **미사용**.
  - `ASSAULT_DEFENSES`: 952.8/476.4/1588. 비교 화면 방어력 드롭다운에 사용.
  - `ETHEREAL_INFO` (data/etherealInfo.ts): 고정 보스 목록 → `InfoTab` "에테리얼 정보" 표. **계산엔 미사용**.
- 연결 상태: 시즌/스테이지 선택, 보스 HP·방어력·약점·저항 자동 입력, 기믹/선택 버프는 없음.
- 1단계에서 시즌 1~57·스테이지 186개 데이터로 교체 예정.

### 3-8. 딜러/서포터 자버프시너지
- 대체 데이터: `characterPassives.ts`(3.5.2, 66명, `hugie` 누락), `characterEffects.ts`, `partyBuffs.ts`(PARTY_BUFFS + `PartyBuffMods` 8필드), `potential.ts`, `diskTeamBuffs.ts`, `engineTeamBuffs.ts`, `positionalSynergy.ts`.
- 쓰이는 곳:
  - `totalStats.ts`: 자체 버프·패시브·돌파·잠재력·세트/엔진 효과를 최종 스탯에 반영.
  - `partySynergy.ts`: 팀 버프 목록(`PartyBuff[]`), 버프 받은 캐릭의 피해 지수 재계산(`damageForBuild` + `PartyBuffMods` + `build.buffs`), 파티 점수(추가능력 20 + 팀 버프 최대 32 + 돌파/잠재력 버프 + 속성/진영 15 + 역할 15 + 피해 지수).
  - `PartySynergyTab`: "팀 버프 전/후 피해 지수 합".
- 시트의 60명 표는 앱이 직접 읽지 않음. 1단계에서 Nanoka 3.5.3 67명 기준으로 `characterPassives`/`characterEffects`/`partyBuffs`를 재생성하고 `PartyBuffMods`에 치확·치피·공%·깡공·방감·방무 등을 보강할 예정.

### 3-9. 숨김 `이상계수 도출용 시트`
- 반영된 상수: 속성 1틱(연소 50/침식 62.5/감전 125/쇄빙 500/강타 713/풍화 1250), 혼돈(450+시간계수), 서리(600+75×초, 최대 20초), 난류, 난개 캐릭별(D열 값). → `calcAnomalyHelper` 전용(미연결).
- 미반영: 추가배율표(아리아/남궁우/제인/벨리나/앨리스), 전엔 재련 표, 변이 계수 표(3이상 편성/1돌/2돌), 광휘 스킬레벨 표(레미엘).
- 1단계 검증 결과는 `STEP0_DATA_MAP.md` 10절 참조.

## 4. 화면별 사용 현황

| 탭/화면 | 파일 | 피해 계산기 사용 | 비고 |
|---|---|---|---|
| 홈 | `HomeTab.tsx` | 없음 | 바로가기만 |
| 프리셋 | `PresetTab.tsx` | 스탯 표시(계산기 아님) | 디스크 6칸 입력 |
| 마이 파티 | `MyPartyTab.tsx` | 없음 | 파티 구성 |
| 파티 시너지 | `PartySynergyTab.tsx` | `partySynergy.computeSynergy` → `damageForBuild` | 팀 버프 전/후 피해 지수, 파티 점수 |
| 피해 비교 및 추천 | `PerformanceCompareTab.tsx` | `townDamageForBuild`(비교), `damageForBuild`(최적 조합 카드) | 디스크/프리셋 비교, `DamageSteps`, `SkillContributionCard`(가정 비중), `BuildOptimizerCard` |
| 최적 조합(모달·내부) | `FillDraftModal.tsx`, `diskSearch.ts`, `fillOptimizer.ts`, `buildOptimizer.ts` | `townDamageForBuild`/`damageForBuild` | 6디스크 조합 최대 피해 지수 |
| 마이 디스크 | `MyDisksTab.tsx` | 없음 | 스캔·보관 |
| 강화 확률 | `DiskEnhanceTab.tsx` | 없음 | 확률 계산 |
| 시뮬레이션 | `SimulationTab.tsx` | 없음 | `diskSim` |
| 기록 | `HistoryTab.tsx` | 없음 | |
| 정보 | `InfoTab.tsx` | 없음(고정 보스 표만) | `ETHEREAL_INFO` |
| 도움말 | `HelpTab.tsx` | 없음 | 피해 지수 설명 문구 있음 |
| 설정 | `SettingsTab.tsx` | 없음 | `simpleMode`(간단 모드: 홈/프리셋/마이 파티/마이 디스크만 표시) |

## 5. "UI를 그대로 둬도 문제 없나" 점검

확인한 것:
- `npm run build` 성공(타입체크+번들).
- 계산기·패시브·파티 시너지 관련 테스트 4파일 62개 통과 (`damage.verify`, `passives`, `partySynergy`, `partySynergy.extended`).
- 현재 UI의 기존 기능(프리셋, 마이 디스크, 피해 비교, 최적 조합, 파티 시너지, 정보, 간단 모드)은 코드상 정상 연결되어 있음.

그대로 두면 생기는 문제(정확도/목표 관점):
1. **직접 쓰는 계산기 화면이 없음**: 시트의 강공/명파/단조/이상/노말/절망 계산기를 사용자가 열어서 쓸 수 없음. 현재는 "프리셋 비교"의 상대 지수만 있음.
2. **절대 데미지 아님**: 스킬계수 100/635 고정 → 같은 캐릭·프리셋끼리 비교에는 유효하지만 실제 표기 데미지와 다름. UI에 "피해 지수"라고 적혀 있으나 사용자가 데미지로 오해할 수 있음.
3. **이상 지수의 한계**: 유형별 배율·추가배율·그로기·루멘 변이·레미엘 전용 계산이 빠져 이상 캐릭 간/프리셋 간 비교가 실제와 달라질 수 있음.
4. **보스 미연동**: 보스는 방어력 3개 선택뿐. 시즌 HP·약점·저항·기믹 버프가 계산에 반영되지 않음.
5. **데이터 구버전**: `characterPassives`에 `hugie`(1691) 누락, 캐릭 기초/세트/엔진 3.4·3.5.2 → 신규 캐릭·변경 수치가 지수에 반영되지 않음(1단계에서 해결).
6. **미사용 코드**: `calcAnomalyHelper`, `calcAssaultScore`, `assaultBands`, `assaultDamageScore`, `ASSAULT_SEASONS`, `NANOKA_ASSAULT_BOSSES`, `comparePercent`는 호출처가 없음. 또한 `calcAnomalyHelper` 혼돈 풍화 450(시트 100), 추가배율표 없음 등 시트와 차이 있음.
7. **시트 A/B 피증표 스왑**: 시트는 A 결과에 B 피증표, B 결과에 A 피증표를 쓰는 구조지만 앱은 독립 계산. 시트 예시값 재현(테스트)에는 문제 없음.

결론: **기존 UI는 그대로 둬도 현재 기능은 작동한다.** 다만 이번 목표(초보자도 쓰는 피해 계산기, 빈칸 0 자동 채움, 시즌/보스 연동)를 이루려면 **기존 화면은 유지하고 새 화면(탭)과 데이터 연결을 추가**해야 한다.

## 6. 필요한 기능 (최소 제안)

1. **"피해 계산기" 새 탭** — 기존 탭/기능 변경 없이 추가.
   - 캐릭터·프리셋·파티·보스(시즌/스테이지) 선택 → 강공/명파/단조/이상 탭 자동 전환.
   - 초보자 모드: 상세 입력 숨김, 자동 채움(스킬 최대 레벨, 캐릭/프리셋/보스/파티 기준), 결과 + `DamageSteps` 재사용(계산 과정).
   - 상세 모드: 스킬 선택·스킬 레벨, 돌파/코어/잠재력/엔진 재련, 적 방어력/약점/저항, 버프 체크(강습 기믹·선택 버프), 파티 버프 수정.
   - 모든 입력은 "값 또는 미공개/미적용 사유"로 표시해 빈칸 0개 유지.
2. **이상 탭 보조 계산기 연결**: 유형(속성/혼돈/서리/난류/난개/광휘) + 속성 + 잔여시간 + 캐릭/스택/이상마 → 이상계수·추가배율 자동 → 메인 계산의 이상계수%/추가배율에 자동 반영. 레미엘 전용(전엔 재련·4돌·변이·1돌·2돌) 포함.
3. **보스 데이터 연결**: 시즌 1~57/스테이지 186개(HP·방어력·약점·저항·기믹/선택 버프)를 선택하게 하고 계산에 자동 입력. 시트 표기 기준 HP(8.74/15.8, 시즌 47 +1 예외) 사용.
4. **캐릭터 설정에 스킬 레벨 추가**: 초보자 기본 = 최대(12 + 돌파3·5 보너스 → 최대 16), 상세에서 변경. `skillData`의 `main+growth×(L−1)`로 계수 자동.
5. **파티 버프 구조 보강**: `PartyBuffMods`에 치확·치피·공%·깡공·방감·방무·속저깎 등 추가(0단계 계획) → 파티 프리셋과 계산기 공유.
6. **노말/절망 점수**는 후순위(이미 점수 함수 있음). UI + 시트 Condition/여분 점수표 확인 후 추가.

권장 순서: 1단계(데이터 3.5.3 갱신·검증, 진행 중) → 2단계 계산기 화면(4직군) → 3단계 이상계수 도우미·레미엘 → 4단계 보스/기믹 연동 → 5단계 노말/절망(선택).

## 7. 1단계 구현 반영 (2026-12-29)

### 7-1. 새 화면: 피해 계산기 (`calc` 탭)
- 파일: `src/screens/DamageCalcTab.tsx`. `App.tsx`의 `TABS`/`TabId`/`TAB_ACCENT`/`PAGE_META`/`SIMPLE_TABS`에 `calc` 추가, 홈 빠른 시작에 `피해 계산기` 추가(`HomeTab.tsx`).
- 엔진: `src/lib/calculator.ts`
  - `autoFillCalculator(build, options)`: 빌드 스탯 분해 + 디스크/엔진/세트/캐릭·엔진 패시브/잠재력 + 보스 방어력·약점/저항 + 파티 자버프 반영 → `AssaultDraft | MyeongpaDraft | DanjoDraft | AnomalyDraft` + `meta`.
  - `runDraft(draft)`: 초안을 기존 `calcAssault`/`calcMyeongpa`/`calcDanjo`/`calcAnomaly`에 넣어 `DamageResult`(표기 데미지·계산 과정) 반환.
  - `resolveAnomalyHelper(options)`: 속성/혼돈/서리/난류/난개/광휘 계수와 추가배율 해석.
  - `sheetSampleDraft`, `sheetSampleAnomalyDraft`: 시트 예시 입력 재현.
- UI 선택:
  - 캐릭터/프리셋: **현재 편집 중**, 저장된 프리셋 전체, 캐릭터 기본 빌드 **전체 67명**.
  - 계산기: 강공/명파/단조/이상. 캐릭터 역할에 맞는 계산기를 기본 선택.
  - 스킬: 캐릭터의 Nanoka 스킬 항목 전체. 계수는 `main/100 + growth/100 × (L−1)`.
  - 보스: 시즌 57개 → 스테이지 전체 186개(방어력·약점/저항 자동, HP·기믹/선택 버프 표시).
  - 이상계수 도우미: 유형·발동 속성·시간·추가시간·추가배율·난개 캐릭/항목/스탯·광휘 스킬/레벨/이상마/전엔 재련/보정·추가배율 캐릭/항목·3이상 편성·그로기.
  - 결과 카드: 표기 데미지 + `DamageSteps`(계산 과정) + 자동 채움 메모.
  - 시트 예시로 검증: 강공/명파/단조/이상 A/B 예시 입력을 불러와 시트 기대값과 일치 여부 표시.
- 초보자/상세 모드:
  - `settings.simpleMode = true`: **상세 입력 카드 숨김**, 스킬 레벨은 돌파 기준 최대(`12 + 돌파≥3?2 + 돌파≥5?2`) 자동·비활성. 이상계수 도우미는 사용 가능.
  - 상세 모드: 스킬 레벨 1~16 수정·복원, 시트 입력과 같은 숫자 필드 전체 수정(강공/명파/단조 각 그룹, 이상 40필드+토글). 캐릭터·스킬·보스·보조 옵션을 바꾸면 자동 채움으로 복귀.
  - 스킬 레벨은 프리셋이 아니라 `account.settings.skillLevels[characterId]`에 저장. 초보자 모드에서는 저장값 대신 최대 레벨 사용. 레미엘 광휘 레벨은 같은 캐릭터 설정과 동기화.
- 계정 타입: `Settings.skillLevels?: Record<string, number>` 추가, `normalizeSettings`에서 알려진 캐릭터·1~16 정수만 유지.

### 7-2. 데이터·검증
- Nanoka 3.5.3 생성 데이터 3종(`characterBaseStats.ts`, `characterSkills.ts`, `assaultStages.ts`)과 `anomalyTables.ts` 연결 완료.
- 전수 재검증 스크립트: `python3 scripts/nanoka/verify_353.py /tmp/n353` → 캐릭 67(804필드)·스킬 1,319개·시즌 57/스테이지 186(4,650필드) **불일치 0**.
- 시트 예시 5개 앱 UI 일치, `calculator.test.ts`·`passives.test.ts` 포함 전체 테스트 31파일 413개 통과, `tsc -b`·`npm run build` 통과.
- `diskSearch.test.ts` 마을 공격력 기대값 1건을 3.5.3 네코마타 기초 공격력 910 기준 3200으로 갱신(기존 3202).

### 7-3. 아직 안 한 것
- 노말/절망 점수 UI(후순위 합의).
- 보스 기믹/선택 버프 수치의 계산 자동 반영(현재 펼쳐 보기만).
- 파티 프리셋 버프 전체 자동 연동(계산기 내부 자버프·잠재력·엔진 재련은 반영, 파티 슬롯 선택 UI는 없음).

## 8. 2차 개선 후 최신 계산기 사용 현황 (2026-12-29)

| 화면/모듈 | 계산 경로 | 최신 계산기 여부 |
|---|---|---|
| 피해 계산기(`DamageCalcTab`) | `autoFillCalculator` → `runDraft` (강공/명파/단조/이상) | 예(전부) |
| 피해 계산기 시트 예시 | `sheetSampleDraft`/`sheetSampleAnomalyDraft` → `runDraft` | 예(5개 일치) |
| 피해 비교(`PerformanceCompareTab`) | 기본 `latestDamageForBuild`(autoFill → runDraft), 옵션으로 `townDamageForBuild`/`damageForBuild` 피해 지수 | 기본 예, 지수 옵션 선택 가능 |
| 프리셋 비교(`PerformanceCompareTab`) | 기본 `latestDamageForBuild`, 옵션으로 `townDamageForBuild` | 기본 예 |
| 비교 화면의 스킬 기여·최적 조합 카드 | `damageForBuild`(index) | 아니오(기존 지수) |
| 파티 시너지(`partySynergy.ts`) | `damageForBuild`(index) | 아니오(기존 지수) |
| 디스크 탐색·자동 채움 최적화(`diskSearch`, `fillOptimizer`, `buildOptimizer`) | `townDamageForBuild`/`damageForBuild`(index) | 아니오(기존 지수) |
| 강화 확률·시뮬레이션 | `diskSim`/`diskEnhance` (피해 계산 아님) | 해당 없음 |

- 최신 계산기 경로는 동적 아리아 1돌·제인 (as) 기대값, 받피감 0 자동 채움(그로기 +15%는 받피증 안내), Nanoka 3.5.3 스테이지·스킬·이상계수 표, 시트 계산식을 모두 포함한다.
- 기존 지수 경로를 남긴 이유: 최적 조합 탐색은 후보 수가 많아 호출 비용이 크고, 기존 테스트·점수 체계가 index 기준으로 고정되어 있다. 화면에는 '피해 지수'로 구분 표기한다.
- 독립 검증(시트 실제 수식 vs 앱 최신 계산기, 7케이스)은 `VERIFICATION_353.md`에 정리했다.

