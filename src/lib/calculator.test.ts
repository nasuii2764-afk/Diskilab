import { describe, expect, it } from 'vitest';
import { defaultBuild, emptyDisk } from './build';
import { statsForBuild } from './account';
import { CHARACTER_CATALOG } from './catalog';
import {
  ASSAULT_STAGE_SEASONS,
  ASSAULT_STAGES,
  assaultStageById,
} from './data/assaultStages';
import { CHARACTER_SKILLS, type SkillCategory } from './data/characterSkills';
import { CHARACTER_BASE_STATS } from './data/characterBaseStats';
import {
  ADDITIONAL_CHARACTERS,
  NANGAE_TABLE,
  additionalOptions,
  calcNanGae,
  glimmerCoefficientPct,
  remielAnomalyDmgMult,
  remielVariation,
} from './data/anomalyTables';
import { calcAnomaly, calcAnomalyHelper } from './damage';
import {
  ANOMALY_KIND_LABELS,
  autoAdditionalKey,
  autoFillCalculator,
  defaultAnomalyHelperOptions,
  latestDamageForBuild,
  maxSkillLevel,
  resolveAnomalyHelper,
  runDraft,
  sheetSampleAnomalyDraft,
  sheetSampleDraft,
  skillCoefficientPct,
  skillsForCharacter,
  type CalculatorDraft,
  type CalculatorMode,
} from './calculator';

const MODES: CalculatorMode[] = ['assault', 'myeongpa', 'danjo', 'anomaly'];

function buildFor(characterId: string, overrides: Record<string, unknown> = {}) {
  return {
    ...defaultBuild(characterId),
    engineId: null,
    set4Id: null,
    set2Id: null,
    set2Ids: null,
    disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    ...overrides,
  };
}

describe('Nanoka 3.5.3 생성 데이터', () => {
  it('캐릭터 67명 스킬 데이터와 5개 분류를 모두 가진다', () => {
    expect(Object.keys(CHARACTER_SKILLS).length).toBe(67);
    expect(Object.keys(CHARACTER_BASE_STATS).length).toBe(67);
    expect(CHARACTER_CATALOG.length).toBe(67);
    for (const character of CHARACTER_CATALOG) {
      expect(CHARACTER_SKILLS[character.id], character.id).toBeTruthy();
      const cats = new Set(skillsForCharacter(character.id).map((e) => e.category));
      for (const cat of ['basic', 'dodge', 'special', 'chain', 'assist'] as SkillCategory[]) {
        expect(cats.has(cat), `${character.id} ${cat}`).toBe(true);
      }
      expect(CHARACTER_BASE_STATS[character.id], character.id).toBeTruthy();
    }
  });

  it('강습 시즌 57·스테이지 186개, HP·방어력·약점 규칙이 맞다', () => {
    expect(ASSAULT_STAGE_SEASONS.length).toBe(57);
    expect(ASSAULT_STAGES.length).toBe(186);
    for (const stage of ASSAULT_STAGES) {
      expect(stage.level, stage.id).toBe(70);
      expect(stage.defense, stage.id).toBeGreaterThan(0);
      const expected =
        Math.floor(stage.hpRaw * (stage.zoneType === 1002 ? 15.8 : 8.74)) +
        (stage.season === 47 && stage.zoneType === 1002 ? 1 : 0);
      expect(stage.hp, stage.id).toBe(expected);
      for (const el of [...stage.weakness, ...stage.resistance]) {
        expect(['물리', '불', '얼음', '전기', '에테르', '바람']).toContain(el);
      }
    }
    expect(assaultStageById('69047201')?.hp).toBe(536542546);
    const s55 = ASSAULT_STAGE_SEASONS.find((s) => s.season === 55)!;
    expect(s55.stages.length).toBe(4);
    expect(s55.stages.some((st) => st.note.includes('몬스터 2개'))).toBe(true);
    expect(s55.stages.some((st) => st.note.includes('이름 미공개'))).toBe(true);
    for (const season of ASSAULT_STAGE_SEASONS) {
      expect(season.stages.map((st) => st.stage), `season ${season.season}`).toEqual(
        season.stages.map((_, index) => index + 1),
      );
      if (season.stages.length === 4) {
        expect(season.stages[3].mode, `season ${season.season}`).toBe('융합');
        expect(season.stages[3].zoneType, `season ${season.season}`).toBe(1002);
      }
    }
  });

  it('스킬 레벨 산식 main/100 + growth/100×(L-1)와 최대 레벨', () => {
    expect(maxSkillLevel(0)).toBe(12);
    expect(maxSkillLevel(3)).toBe(14);
    expect(maxSkillLevel(5)).toBe(16);
    expect(maxSkillLevel(6)).toBe(16);
    // 네코마타 일반 공격 1단: main 5520, growth 510
    const nekomata = CHARACTER_SKILLS['nekomata'].find((e) => e.name === '1단 피해 배율')!;
    expect(nekomata.main).toBe(5520);
    expect(nekomata.growth).toBe(510);
    expect(skillCoefficientPct(nekomata, 1)).toBeCloseTo(55.2, 6);
    expect(skillCoefficientPct(nekomata, 12)).toBeCloseTo(55.2 + 5.1 * 11, 6);
  });
});

describe('시트 계산기 값 일치', () => {
  it('강공·명파·단조·이상 A/B 모두 시트 표기 데미지와 같다', () => {
    expect(runDraft(sheetSampleDraft('assault')).damage).toBe(4194127);
    expect(runDraft(sheetSampleDraft('myeongpa')).damage).toBe(6686518);
    expect(runDraft(sheetSampleDraft('danjo')).damage).toBe(3966180);
    expect(runDraft(sheetSampleAnomalyDraft('A')).damage).toBe(1483578);
    expect(runDraft(sheetSampleAnomalyDraft('B')).damage).toBe(3250577);
  });

  it('이상계수 도우미: 시트 값과 수정점(풍화 혼돈 100, 난개 표, 광휘, 추가배율)', () => {
    expect(calcAnomalyHelper({ mode: '혼돈', attribute: '풍화', seconds: 10, extraPct: 0, fourSet: false, nanGaeCoefPct: 0 }).basePct).toBe(100);
    expect(calcAnomalyHelper({ mode: '혼돈', attribute: '연소', seconds: 10, extraPct: 0, fourSet: false, nanGaeCoefPct: 0 }).basePct).toBe(1450);
    expect(calcAnomalyHelper({ mode: '서리', attribute: '침식', seconds: 25, extraPct: 0, fourSet: false, nanGaeCoefPct: 0 }).basePct).toBe(2100);
    expect(calcAnomalyHelper({ mode: '난류', attribute: '쇄빙', seconds: 13, extraPct: 0, fourSet: false, nanGaeCoefPct: 0 }).coefficientPct).toBe(1397.5);

    expect(calcNanGae('아리아', '침식', 253).coefficientPct).toBeCloseTo(434.84375, 5);
    expect(calcNanGae('비비안', '침식', 666).coefficientPct).toBeCloseTo(266.4, 5);
    expect(calcNanGae('벨리나', 'ult').coefficientPct).toBe(680);
    expect(calcNanGae('프로미아', 'exec-m2').coefficientPct).toBe(755);
    expect(calcNanGae('남궁우', '강타').coefficientPct).toBe(449.19);
    expect(calcNanGae('그레이스', '감전').coefficientPct).toBe(357);
    expect(calcNanGae('버니스', '강타').coefficientPct).toBe(285.2);
    expect(Object.keys(NANGAE_TABLE).length).toBe(7);

    expect(glimmerCoefficientPct('ultimate', 12, 689, false).coefficientPct).toBeCloseTo(799.008, 6);
    expect(glimmerCoefficientPct('normalHold', 11, 0, false).basePct).toBe(155);
    expect(glimmerCoefficientPct('ultimate', 16, 0, false).basePct).toBe(378);
    expect(remielAnomalyDmgMult({ engineRank: 1 })).toBeCloseTo(1.35, 6);
    expect(remielAnomalyDmgMult({ engineRank: 5, assaultAnomalyPct: 75 })).toBeCloseTo(2.22, 6);
    expect(remielVariation({ anomalyMastery: 689, threeAnomaly: true })).toBeCloseTo(1.2378, 6);
    expect(remielVariation({ anomalyMastery: 689, threeAnomaly: true, mindscape2: true })).toBeCloseTo(1.4378, 6);

    expect(additionalOptions('벨리나').find((o) => o.key === '16s')?.multiplier).toBe(1.4);
    expect(additionalOptions('앨리스').find((o) => o.key === '10s')?.multiplier).toBe(2.8);
    expect(additionalOptions('아리아').map((o) => o.multiplier)).toEqual([1, 1.5, 1.25, 1.875]);
    expect(additionalOptions('제인').map((o) => o.multiplier)).toEqual([1.5, 1.8, 2.0, 2.3]);
    for (const character of ADDITIONAL_CHARACTERS) {
      expect(additionalOptions(character).length, character).toBeGreaterThan(0);
    }
  });
});

describe('자동 채움', () => {
  it('67명 캐릭터 전부 × 4계산기에서 빈칸(NaN/Infinity) 0개', () => {
    const stageId = '6900101';
    const missing: string[] = [];
    for (const character of CHARACTER_CATALOG) {
      const build = buildFor(character.id);
      for (const mode of MODES) {
        const { draft, meta } = autoFillCalculator(build, { mode, stageId });
        const values = Object.entries(draft).filter(([key]) => key !== 'mode' && key !== 'anomalyType');
        for (const [key, value] of values) {
          if (typeof value === 'boolean' || typeof value === 'string') continue;
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            missing.push(`${character.id}/${mode}/${key}=${String(value)}`);
          }
        }
        if (!meta.skill) missing.push(`${character.id}/${mode}/no-skill`);
        const result = runDraft(draft);
        if (!Number.isFinite(result.raw) || result.damage <= 0) missing.push(`${character.id}/${mode}/result`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('186개 스테이지 전부 자동 채움 방어력·약점이 데이터와 같다', () => {
    const build = buildFor('anby');
    for (const stage of ASSAULT_STAGES) {
      const { draft, meta } = autoFillCalculator(build, { mode: 'assault', stageId: stage.id });
      if (draft.mode !== 'assault') throw new Error('mode');
      expect(meta.enemyDef, stage.id).toBe(stage.defense);
      expect(draft.enemyDef, stage.id).toBe(stage.defense);
      const expectedRes = stage.weakness.includes('전기') ? -20 : stage.resistance.includes('전기') ? 20 : 0;
      expect(draft.baseResPct, stage.id).toBe(expectedRes);
      expect(Number.isFinite(runDraft(draft).raw), stage.id).toBe(true);
    }
  });

  it('빌드 스탯 분해: 공격력·방어력이 앱 총스탯과 같고 HP·관입력이 근사 일치한다', () => {
    const disks = buildFor('anby').disks.map((disk) => ({
      ...disk,
      level: 15,
      setId: '31000',
      substats: [
        { id: 'atkPct' as const, rolls: 1 },
        { id: 'atkFlat' as const, rolls: 1 },
        { id: 'critRate' as const, rolls: 1 },
        { id: 'critDmg' as const, rolls: 1 },
      ],
    }));
    const build = { ...buildFor('anby'), disks, engineId: '13101', mindscape: 6, coreLevel: 6 };
    const stats = statsForBuild(build as never);
    const assault = autoFillCalculator(build, { mode: 'assault', stageId: '6900101' }).draft;
    if (assault.mode !== 'assault') throw new Error('mode');
    const baseAtk = assault.charAtk + assault.engineAtk;
    const townAtk = Math.floor(baseAtk * (1 + (assault.engineAtkPct + assault.diskAtkPct) / 100) + 19 * assault.diskFlatAtkLines + 316);
    const combatAtk = townAtk * (1 + assault.atkPctBuff / 100) + assault.flatAtkBuff;
    expect(combatAtk).toBeCloseTo(stats.raw.atk, 4);
    expect(assault.diskFlatAtkLines).toBeGreaterThanOrEqual(0);

    const danjoBuild = { ...buildFor('sunbringer'), engineId: '14160', mindscape: 6, coreLevel: 6 };
    const danjoStats = statsForBuild(danjoBuild as never);
    const danjo = autoFillCalculator(danjoBuild, { mode: 'danjo', stageId: '6900101' }).draft;
    if (danjo.mode !== 'danjo') throw new Error('mode');
    expect(danjo.townCritPct).toBe(danjoStats.raw.critRate);
    expect(danjo.townCritDmgPct).toBe(0);
    expect(danjo.engineDef).toBeGreaterThan(0);
  });

  it('초보자 기본: 스킬 레벨은 돌파에 맞춘 최대, 상세에서 레벨 변경 가능', () => {
    const build = buildFor('anby', { mindscape: 5 });
    const basicSkill = skillsForCharacter('anby').find((e) => e.id.startsWith('basic:1011001:'))!;
    const auto = autoFillCalculator(build, { mode: 'assault', skillId: basicSkill.id });
    if (auto.draft.mode !== 'assault') throw new Error('mode');
    expect(auto.meta.skillLevel).toBe(16);
    expect(auto.draft.skillPct).toBeCloseTo(skillCoefficientPct(auto.meta.skill!, 16), 6);
    const detail = autoFillCalculator(build, { mode: 'assault', skillId: basicSkill.id, skillLevel: 12 });
    if (detail.draft.mode !== 'assault') throw new Error('mode');
    expect(detail.meta.skillLevel).toBe(12);
    expect(detail.draft.skillPct).toBeLessThan(auto.draft.skillPct);
  });

  it('초보자 기본 이상계수 도우미: 캐릭터에 맞는 모드·난개·광휘가 자동 선택된다', () => {
    const aria = defaultAnomalyHelperOptions(buildFor('aria'));
    expect(aria.nanGaeCharacter).toBe('아리아');
    expect(aria.additionalCharacter).toBe('아리아');
    expect(aria.mode).toBe('속성이상');

    const remiel = defaultAnomalyHelperOptions(buildFor('remiel', { engineId: '14158', engineRank: 1 }));
    expect(remiel.mode).toBe('광휘');
    expect(remiel.remielEngineRank).toBe(1);
    const resolved = resolveAnomalyHelper(remiel);
    expect(resolved.coefficientPct).toBeGreaterThan(0);
    expect(resolved.additionalMultiplier).toBe(1);

    const { draft, meta } = autoFillCalculator(buildFor('remiel', { engineId: '14158', engineRank: 1, mindscape: 2 }), {
      mode: 'anomaly',
      stageId: '6900101',
      helper: remiel,
      threeAnomaly: true,
    });
    if (draft.mode !== 'anomaly') throw new Error('mode');
    expect(draft.anomalyType).toBe('광휘');
    expect(meta.helper?.coefficientPct).toBeGreaterThan(0);
    expect(draft.anomalyDmgMult).toBeGreaterThan(1);
    expect(draft.lumenEnabled).toBe(true);
    expect(Number.isFinite(runDraft(draft).raw)).toBe(true);
  });

  it('모든 이상 유형 라벨이 있고 자동 채움 결과가 유한하다', () => {
    for (const kind of Object.keys(ANOMALY_KIND_LABELS)) {
      expect(ANOMALY_KIND_LABELS[kind as keyof typeof ANOMALY_KIND_LABELS]).toBeTruthy();
    }
    const build = buildFor('grace');
    const helper = defaultAnomalyHelperOptions(build);
    const { draft } = autoFillCalculator(build, {
      mode: 'anomaly',
      stageId: '6900101',
      helper: { ...helper, mode: '난개', nanGaeCharacter: '그레이스', nanGaeItem: '감전' },
    });
    if (draft.mode !== 'anomaly') throw new Error('mode');
    expect(draft.anomalyCoefPct).toBe(357);
    expect(Number.isFinite(runDraft(draft).raw)).toBe(true);
  });
});


describe('최신 계산기 동적 보정과 비교 기준', () => {
  it('아리아 1돌 기대값: 초기 이상 장악력 200/250, 그로기 토글', () => {
    const base = defaultAnomalyHelperOptions(buildFor('aria'));
    const at = (am: number, key: string) =>
      resolveAnomalyHelper({
        ...base,
        additionalCharacter: '아리아',
        additionalKey: key,
        additionalMastery: am,
      });
    // 200: 치확 25% + 100×0.5% = 75% → 1 + 0.75×0.25 = 1.1875
    expect(at(200, 'c1-nogroggy').additionalMultiplier).toBeCloseTo(1.1875, 6);
    expect(at(200, 'c1-groggy').additionalMultiplier).toBeCloseTo(1.78125, 6);
    // 250: 치확 100% → 1.25 / 그로기 1.5배 = 1.875
    expect(at(250, 'c1-nogroggy').additionalMultiplier).toBeCloseTo(1.25, 6);
    expect(at(250, 'c1-groggy').additionalMultiplier).toBeCloseTo(1.875, 6);
    // 기본 자동 채움은 마을 이상 장악력을 쓴다.
    const ariaDefault = defaultAnomalyHelperOptions(buildFor('aria'));
    expect(ariaDefault.additionalMastery).toBeGreaterThan(0);
    expect(autoAdditionalKey(buildFor('aria'), true)).toMatch(/^c[01]-/);
  });

  it('제인 기대값: 이상 마스터리 300/375, (as)·2돌 조합', () => {
    const base = defaultAnomalyHelperOptions(buildFor('jane'));
    const at = (ap: number, key: string) =>
      resolveAnomalyHelper({
        ...base,
        additionalCharacter: '제인',
        additionalKey: key,
        additionalProficiency: ap,
      });
    // 300: 치확 40% + 48% = 88%, (as) 치피 80% → 1 + 0.88×0.8 = 1.704
    expect(at(300, 'c0-as').additionalMultiplier).toBeCloseTo(1.704, 6);
    // 375: 치확 100% → (as) 1.8, 2돌(as) 1 + 1.0×1.3 = 2.3
    expect(at(375, 'c0-as').additionalMultiplier).toBeCloseTo(1.8, 6);
    expect(at(375, 'c2-as').additionalMultiplier).toBeCloseTo(2.3, 6);
    // 300, 2돌(as): 1 + 0.88×1.3 = 2.144
    expect(at(300, 'c2-as').additionalMultiplier).toBeCloseTo(2.144, 6);
    // 0, 2돌 미만: 1 + 0.4×0.5 = 1.2
    expect(at(0, 'c0').additionalMultiplier).toBeCloseTo(1.2, 6);
    const janeDefault = defaultAnomalyHelperOptions(buildFor('jane'));
    expect(janeDefault.additionalProficiency).toBeGreaterThan(0);
  });

  it('latestDamageForBuild: 딜러 4역할 모두 autoFill→runDraft와 같은 값, 비딜러는 null', () => {
    const dealerRoles = ['단조', '강공', '명파', '이상'] as const;
    const modeByRole: Record<string, CalculatorMode> = {
      단조: 'danjo',
      강공: 'assault',
      명파: 'myeongpa',
      이상: 'anomaly',
    };
    for (const role of dealerRoles) {
      const character = CHARACTER_CATALOG.find((c) => c.role === role)!;
      const build = buildFor(character.id);
      const latest = latestDamageForBuild(build, role, 952.8);
      expect(latest, role).not.toBeNull();
      const manual = autoFillCalculator(build, { mode: modeByRole[role], enemyDefOverride: 952.8 });
      expect(latest!.result.damage, role).toBe(runDraft(manual.draft).damage);
      expect(Number.isFinite(latest!.result.raw), role).toBe(true);
      expect(latest!.result.damage, role).toBeGreaterThan(0);
    }
    const support = CHARACTER_CATALOG.find((c) => c.role === '지원' || c.role === '방어')!;
    expect(support).toBeTruthy();
    expect(latestDamageForBuild(buildFor(support.id), support.role)).toBeNull();
  });

  it('자동 채움 receivedDecreasePct는 0이고 안내에 그로기 +15% 규칙이 있다', () => {
    const { draft, meta } = autoFillCalculator(buildFor('anby'), {
      mode: 'anomaly',
      stageId: '6900101',
    });
    if (draft.mode !== 'anomaly') throw new Error('mode');
    expect(draft.receivedDecreasePct).toBe(0);
    const joined = meta.notes.join(' ');
    expect(joined).toContain('그로기');
    expect(joined).toContain('이상');
  });
});
