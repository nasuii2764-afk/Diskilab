/**
 * 독립 검증용 앱 계산 내보내기.
 * 사용: npx vite-node scripts/nanoka/verify_export_app.ts /tmp/verify_app_export.json
 *
 * 캐릭터 스펙은 앱의 마을 스펙(statsForBuild)과 기본 빌드를 쓰고,
 * 스테이지 방어력·약점/저항·스킬 계수는 verify_independent.py가 Nanoka 원본에서 직접 읽어 대조한다.
 */
import fs from 'node:fs';
import { statsForBuild } from '../../src/lib/account';
import { defaultBuild } from '../../src/lib/build';
import {
  autoFillCalculator,
  defaultAnomalyHelperOptions,
  resolveAnomalyHelper,
  runDraft,
  type AnomalyHelperOptions,
  type CalculatorMode,
} from '../../src/lib/calculator';

interface Scenario {
  id: string;
  label: string;
  characterId: string;
  mode: CalculatorMode;
  stageId: string;
  mindscape?: number;
  potential?: number;
  helper?: (base: AnomalyHelperOptions) => AnomalyHelperOptions;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'assault-soldier11',
    label: '강공 · 11호 (불 약점)',
    characterId: 'soldier-11',
    mode: 'assault',
    stageId: '69057101',
  },
  {
    id: 'assault-nekomata',
    label: '강공 · 네코마타 (물리 저항)',
    characterId: 'nekomata',
    mode: 'assault',
    stageId: '6901001',
  },
  {
    id: 'myeongpa-yixuan',
    label: '명파 · 의현 (에테르 약점)',
    characterId: 'yixuan',
    mode: 'myeongpa',
    stageId: '6901002',
  },
  {
    id: 'danjo-sunbringer',
    label: '단조 · 선브링어 (불 약점)',
    characterId: 'sunbringer',
    mode: 'danjo',
    stageId: '69057101',
  },
  {
    id: 'anomaly-grace',
    label: '이상 · 그레이스 난개(감전 357%)',
    characterId: 'grace',
    mode: 'anomaly',
    stageId: '69057102',
    helper: (base) => ({
      ...base,
      mode: '난개',
      attribute: '감전',
      nanGaeCharacter: '그레이스',
      nanGaeItem: '감전',
      nanGaeStat: 0,
      additionalCharacter: null,
      additionalKey: null,
    }),
  },
  {
    id: 'anomaly-aria-c1',
    label: '이상 · 아리아 1돌 난개(침식, 동적 기대값)',
    characterId: 'aria',
    mindscape: 1,
    mode: 'anomaly',
    stageId: '6901001',
    helper: (base) => ({
      ...base,
      mode: '난개',
      attribute: '침식',
      nanGaeCharacter: '아리아',
      nanGaeItem: '침식',
      nanGaeStat: base.additionalMastery ?? 0,
      additionalCharacter: '아리아',
      additionalKey: 'c1-groggy',
      additionalMastery: base.additionalMastery ?? 0,
    }),
  },
  {
    id: 'anomaly-jane-c2as',
    label: '이상 · 제인 2돌 (as) 속성이상(강타)',
    characterId: 'jane',
    mindscape: 2,
    potential: 6,
    mode: 'anomaly',
    stageId: '69057102',
  },
];

const outPath = process.argv[2] ?? '/tmp/verify_app_export.json';
const cases = SCENARIOS.map((scenario) => {
  const build = {
    ...defaultBuild(scenario.characterId),
    mindscape: scenario.mindscape ?? 0,
    potential: scenario.potential ?? 0,
  };
  const baseHelper = defaultAnomalyHelperOptions(build);
  const helper = scenario.helper ? scenario.helper(baseHelper) : baseHelper;
  const { draft, meta } = autoFillCalculator(build, {
    mode: scenario.mode,
    stageId: scenario.stageId,
    helper,
  });
  const result = runDraft(draft);
  const stats = statsForBuild(build);
  const resolved = resolveAnomalyHelper(helper);
  return {
    id: scenario.id,
    label: scenario.label,
    characterId: scenario.characterId,
    characterName: meta.characterName,
    mode: scenario.mode,
    stageId: scenario.stageId,
    draft,
    result: {
      damage: result.damage,
      raw: result.raw,
      mainLabel: result.mainLabel,
      mainValue: result.mainValue,
    },
    meta: {
      skillId: meta.skill?.id ?? null,
      skillLabel: meta.skillLabel,
      skillLevel: meta.skillLevel,
      skillPct: meta.skillPct,
      enemyDef: meta.enemyDef,
      baseResPct: meta.baseResPct,
      baseResNote: meta.baseResNote,
      stageName: meta.stage?.name ?? '',
      anomalyType: meta.anomalyType ?? null,
      helper: meta.helper
        ? {
            coefficientPct: meta.helper.coefficientPct,
            additionalMultiplier: meta.helper.additionalMultiplier,
            additionalLabel: meta.helper.additionalLabel,
            additionalNote: meta.helper.additionalNote,
            coefficientNote: meta.helper.coefficientNote,
          }
        : null,
      notes: meta.notes,
    },
    helper: resolved,
    helperOptions: helper,
    town: stats.townBase,
    rawStats: stats.raw,
    build: {
      engineId: build.engineId,
      mindscape: build.mindscape,
      coreLevel: build.coreLevel,
      potential: build.potential,
      disks: build.disks?.length ?? 0,
    },
  };
});

fs.writeFileSync(outPath, JSON.stringify({ app: 'Diski', exportedAt: new Date().toISOString(), cases }, null, 2));
console.log(`wrote ${cases.length} cases to ${outPath}`);
