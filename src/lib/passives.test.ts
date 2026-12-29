import { describe, expect, it } from 'vitest';
import { defaultBuild, emptyDisk } from './build';
import { makePreset } from './defs';
import { characterEffects, engineEffects } from './data/characterEffects';
import { potentialPartyBuffs } from './data/potential';
import { MINDSCAPE_PARTY_BUFFS, PARTY_BUFFS } from './data/partyBuffs';
import { damageForBuild } from './diskCompare';
import { computeTotalStats } from './totalStats';

function presetFor(characterId: string, element: string, role: string, overrides: Record<string, unknown> = {}) {
  const preset = makePreset('p', characterId);
  preset.element = element;
  preset.role = role;
  preset.build = {
    ...defaultBuild(characterId),
    engineId: null,
    set4Id: null,
    set2Id: null,
    set2Ids: null,
    disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    ...overrides,
  };
  return preset;
}

describe('character and engine passives', () => {
  it('uses only the selected core passive level', () => {
    const lv1 = characterEffects({
      characterId: 'idhari',
      mindscape: 0,
      coreLevel: 1,
      additionalAbility: false,
      critRate: 5,
    });
    const lv6 = characterEffects({
      characterId: 'idhari',
      mindscape: 0,
      coreLevel: 6,
      additionalAbility: false,
      critRate: 5,
    });
    expect(lv1.stats.dmgPct).toBe(58);
    expect(lv6.stats.dmgPct).toBe(100);
  });

  it('applies cumulative mindscape self stats and mods', () => {
    const fx = characterEffects({
      characterId: 'jane',
      mindscape: 6,
      coreLevel: 6,
      additionalAbility: true,
      critRate: 5,
      element: '물리',
    });
    expect(fx.stats.dmgPct).toBe(30);
    expect(fx.stats.critRate).toBe(20);
    expect(fx.stats.critDmg).toBe(40);
    expect(fx.mods.defShredPct).toBe(15);
    expect(fx.mods.anomalyDmgMultPct).toBe(18);
  });

  it('does not double count Ellen additional ability with potential 1', () => {
    const base = characterEffects({
      characterId: 'ellen',
      mindscape: 0,
      coreLevel: 6,
      potential: 0,
      additionalAbility: true,
      critRate: 19,
      element: '얼음',
    });
    const p1 = characterEffects({
      characterId: 'ellen',
      mindscape: 0,
      coreLevel: 6,
      potential: 1,
      additionalAbility: true,
      critRate: 19,
      element: '얼음',
    });
    expect(base.stats.elementDmg).toBe(30);
    expect(p1.stats.elementDmg).toBe(30);
  });

  it('converts Sunbringer initial CRIT DMG into CRIT Rate', () => {
    const fx = characterEffects({
      characterId: 'sunbringer',
      mindscape: 0,
      coreLevel: 6,
      additionalAbility: true,
      critRate: 5,
      critDmg: 100,
    });
    expect(fx.stats.critRate).toBe(75);
    expect(fx.stats.dmgPct ?? 0).toBe(0);
    expect(fx.mods.defShredPct).toBe(20);

    const core1 = characterEffects({
      characterId: 'sunbringer',
      mindscape: 0,
      coreLevel: 1,
      additionalAbility: true,
      critRate: 5,
      critDmg: 100,
    });
    expect(core1.mods.defShredPct).toBe(12.5);

    const m4 = characterEffects({
      characterId: 'sunbringer',
      mindscape: 4,
      coreLevel: 0,
      additionalAbility: false,
      critRate: 5,
    });
    expect(m4.stats.dmgPct).toBe(10);
  });

  it('uses Orphie core passive CRIT Rate values for each core level', () => {
    const at = (coreLevel: number) =>
      characterEffects({
        characterId: 'orphie',
        mindscape: 0,
        coreLevel,
        additionalAbility: false,
        critRate: 5,
      }).stats.critRate;
    expect(at(0)).toBeUndefined();
    expect(at(1)).toBe(14.6);
    expect(at(2)).toBe(16.7);
    expect(at(3)).toBe(18.8);
    expect(at(4)).toBe(20.8);
    expect(at(5)).toBe(22.9);
    expect(at(6)).toBe(25);
  });

  it('converts Zhao initial Max HP into CRIT Rate, including mindscape 6', () => {
    // 1번 HP +2,200, 4번 치명타 피해: 마을 HP 13,117(Nanoka 3.5.3 기준), 추가 치명타 확률 없음.
    const disks = [1, 2, 3, 4, 5, 6].map(emptyDisk);
    disks[0].level = 15;
    disks[3] = { ...disks[3], mainStat: 'critDmg', level: 0 };
    disks[4] = { ...disks[4], mainStat: 'dmgIce', level: 0 };
    disks[5] = { ...disks[5], mainStat: 'impactPct', level: 0 };
    const zhao = (overrides: Record<string, unknown>) =>
      computeTotalStats(presetFor('zhao', '얼음', '방어', { disks, ...overrides }));
    const core6 = zhao({ coreLevel: 6, mindscape: 0 });
    // 초기 최대 HP 13,117(전투 HP +5% 제외, Nanoka 3.5.3 코어 HP +1,800 포함) × 1.4% = +18.4%, 기본 5%와 합산
    expect(core6.townBase.hp).toBe(13117);
    expect(core6.townBase.critRate).toBeCloseTo(23.4, 1);
    expect(core6.base.critRate).toBeCloseTo(23.4, 1);
    expect(zhao({ coreLevel: 6, mindscape: 6 }).base.critRate).toBeCloseTo(28.0, 1);
    expect(zhao({ coreLevel: 1, mindscape: 0 }).base.critRate).toBeCloseTo(16.8, 1);
    expect(zhao({ coreLevel: 0, mindscape: 0 }).base.critRate).toBe(5);
    expect(zhao({ coreLevel: 6, mindscape: 0 }).offense.dmgPct).toBe(10);
    expect(zhao({ coreLevel: 6, mindscape: 0, additionalAbility: false }).offense.dmgPct).toBe(0);
  });

  it('scales Zhao additional ability DMG bonus with initial Max HP', () => {
    const disks = [1, 2, 3, 4, 5, 6].map(emptyDisk);
    disks[0].level = 15;
    disks[3] = { ...disks[3], mainStat: 'hpPct', level: 15 };
    disks[4] = { ...disks[4], mainStat: 'hpPct', level: 15 };
    const zhao = computeTotalStats(
      presetFor('zhao', '얼음', '방어', { disks, coreLevel: 6, mindscape: 0 }),
    );
    // 10,917 × 1.6 + 2,200 = 19,667 → 15,000 초과 4,667 = 11×400 → 10% + 11% = 21%
    expect(zhao.townBase.hp).toBe(19667);
    expect(zhao.offense.dmgPct).toBe(21);
    expect(zhao.notes.join(' ')).toContain('피해 증가 +21%');
  });

  it('uses a direct critical-damage index for Miyabi instead of generic anomaly damage', () => {
    const disks = [1, 2, 3, 4, 5, 6].map(emptyDisk);
    const build = (slot4: 'critRate' | 'anomalyMastery') => ({
      ...defaultBuild('miyabi'),
      engineId: null,
      set4Id: null,
      set2Id: null,
      set2Ids: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: disks.map((d, i) => (i === 3 ? { ...d, mainStat: slot4, level: 15 } : d)),
    });
    const crit = damageForBuild(build('critRate'), '이상')!;
    const ap = damageForBuild(build('anomalyMastery'), '이상')!;
    expect(crit.label).toContain('직격');
    expect(crit.raw).toBeGreaterThan(ap.raw);
  });

  it('counts always-on engine CRIT Rate for Norma core conversion', () => {
    const preset = presetFor('norma', '불', '격파', {
      engineId: '14162',
      engineRank: 1,
      coreLevel: 6,
      additionalAbility: true,
      disks: [1, 2, 3, 4, 5, 6].map((slot) => ({ ...emptyDisk(slot), level: 15 })),
    });
    const total = computeTotalStats(preset);
    // 기본 19.4 + 4번 치확 24 + 엔진 항상 치확 24 = 67.4 → 초과 17.4 × 1.7 = 치피 +29.6
    expect(total.base.critRate).toBeCloseTo(67.4, 1);
    expect(total.base.critDmg).toBeCloseTo(79.6, 1);
  });

  it('parses hotfix engine passives and filters element-specific stats', () => {
    const fire = engineEffects('14116', 1, 'soldier-11', true, '불');
    expect(fire.stats.impactPct).toBe(25);
    expect(fire.stats.critDmg).toBe(30);
    const physical = engineEffects('14116', 1, 'nekomata', true, '물리');
    expect(physical.stats.impactPct).toBe(25);
    expect(physical.stats.critDmg ?? 0).toBe(0);

    const chief = engineEffects('14157', 1, 'soldier-11', true, '불');
    expect(chief.stats.impactFlat).toBe(30);
    expect(chief.stats.energyFlat).toBe(0.4);
    expect(chief.stats.dmgPct).toBe(25);
    expect(chief.mods.resIgnorePct).toBe(15);
  });

  it('keeps legacy engine 14130 values and adds its DEF ignore mod', () => {
    const fx = engineEffects('14130', 1, 'soldier-11', true, '불');
    expect(fx.stats.critRate).toBe(20);
    expect(fx.mods.defShredPct).toBe(30);
  });

  it('calculates Bloodmarrow Coffer overcap CRIT Rate dynamically', () => {
    expect(engineEffects('13021', 3, 'zhu-yuan', true, '에테르', 110).stats.dmgPct).toBeCloseTo(6.4, 5);
    expect(engineEffects('13021', 3, 'zhu-yuan', true, '에테르', 200).stats.dmgPct).toBe(32);
  });

  it('adds flat energy regen and impact in total stats', () => {
    const rina0 = computeTotalStats(presetFor('rina', '전기', '지원', { mindscape: 0, coreLevel: 0 }));
    const rina4 = computeTotalStats(presetFor('rina', '전기', '지원', { mindscape: 4, coreLevel: 0 }));
    expect(rina4.base.energyRegen - rina0.base.energyRegen).toBeCloseTo(0.5, 5);

    const fufu0 = computeTotalStats(presetFor('jufufu', '불', '격파', { mindscape: 0, coreLevel: 0 }));
    const fufu6 = computeTotalStats(presetFor('jufufu', '불', '격파', { mindscape: 0, coreLevel: 6 }));
    expect(fufu6.base.impact - fufu0.base.impact).toBe(50);
  });

  it('feeds character self mods into damage comparison', () => {
    const build = (mindscape: number) => ({
      ...defaultBuild('jane'),
      engineId: null,
      set4Id: null,
      set2Id: null,
      set2Ids: null,
      mindscape,
      coreLevel: 6,
      additionalAbility: true,
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    });
    const base = damageForBuild(build(0), '이상');
    const m2 = damageForBuild(build(2), '이상');
    expect(base).not.toBeNull();
    expect(m2).not.toBeNull();
    expect(m2!.raw).toBeGreaterThan(base!.raw);
  });

  it('counts normalDmgPct and build.defShred in damage comparison', () => {
    const make = (patch: Record<string, unknown> = {}) => ({
      ...defaultBuild('nekomata'),
      engineId: null,
      set4Id: null,
      set2Id: null,
      set2Ids: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
      ...patch,
    });
    const base = damageForBuild(make(), '강공')!;
    const normal = damageForBuild(
      make({ buffs: [{ id: 'n', label: '일반 공격 피해', stat: 'normalDmgPct', value: 20 }] }),
      '강공',
    )!;
    const shred = damageForBuild(make({ defShred: 20 }), '강공')!;
    expect(normal.raw).toBeGreaterThan(base.raw);
    expect(shred.raw).toBeGreaterThan(base.raw);
  });

  it('does not apply disorder-only buffs to generic anomaly damage', () => {
    const build = {
      ...defaultBuild('grace'),
      engineId: null,
      set4Id: null,
      set2Id: null,
      set2Ids: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    };
    const base = damageForBuild(build, '이상')!;
    const disorder = damageForBuild(build, '이상', 952.8, { disorderDmgMultPct: 250 })!;
    const anomaly = damageForBuild(build, '이상', 952.8, { anomalyDmgMultPct: 250 })!;
    expect(disorder.raw).toBeCloseTo(base.raw, 6);
    expect(anomaly.raw).toBeGreaterThan(base.raw);
  });

  it('does not apply normalDmgPct to anomaly damage', () => {
    const build = {
      ...defaultBuild('grace'),
      engineId: null,
      set4Id: null,
      set2Id: null,
      set2Ids: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    };
    const base = damageForBuild(build, '이상')!;
    const normal = damageForBuild(
      { ...build, buffs: [{ id: 'n', label: '일반 공격 피해', stat: 'normalDmgPct', value: 20 }] },
      '이상',
    )!;
    expect(normal.raw).toBeCloseTo(base.raw, 6);
  });

  it('keeps 33800 anomaly damage bonus out of direct damage and gates it by 난개', () => {
    const make = (characterId: string, set4Id: string | null) => ({
      ...defaultBuild(characterId),
      engineId: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: [1, 2, 3, 4, 5, 6].map((slot) => ({
        ...emptyDisk(slot),
        setId: set4Id && slot <= 4 ? set4Id : null,
      })),
    });
    // 물리 캐릭터는 2세트 얼음 피해도, 4세트 이상 효과도 받지 않는다.
    const baseAssault = damageForBuild(make('nekomata', null), '강공')!;
    const setAssault = damageForBuild(make('nekomata', '33800'), '강공')!;
    expect(setAssault.raw).toBeCloseTo(baseAssault.raw, 6);
    const baseAnomaly = damageForBuild(make('nekomata', null), '이상')!;
    const setAnomaly = damageForBuild(make('nekomata', '33800'), '이상')!;
    expect(setAnomaly.raw).toBeCloseTo(baseAnomaly.raw, 6);

    // 난개를 발동하는 아리아(에테르)는 이상 마스터리 +48만 받는다.
    const manualAp = damageForBuild(
      {
        ...make('aria', null),
        buffs: [{ id: 'ap', label: '이상 마스터리', stat: 'anomalyProficiency', value: 48 }],
      },
      '이상',
    )!;
    const setAria = damageForBuild(make('aria', '33800'), '이상')!;
    expect(setAria.raw).toBeCloseTo(manualAp.raw, 6);

    // 프로미아는 난개와 빙결을 모두 발동하므로 얼음 피해 +10%, 이상 피해 +16%, 마스터리 +48을 받는다.
    const promiaControl = damageForBuild(
      {
        ...make('promia', null),
        buffs: [
          { id: 'ap', label: '이상 마스터리', stat: 'anomalyProficiency', value: 48 },
          { id: 'ice', label: '얼음 속성 피해', stat: 'elementDmg', value: 10 },
        ],
      },
      '이상',
    )!;
    const promiaSet = damageForBuild(make('promia', '33800'), '이상')!;
    expect(promiaSet.raw).toBeGreaterThan(promiaControl.raw);
  });

  it('applies Sunbringer conversion, Laceration +25, and overcap CRIT twice without double counting', () => {
    const disks = [1, 2, 3, 4, 5, 6].map((slot) => ({ ...emptyDisk(slot), level: 15 }));
    const preset = presetFor('sunbringer', '요원', '단조', {
      coreLevel: 6,
      additionalAbility: true,
      disks,
    });
    const total = computeTotalStats(preset);
    expect(total.offense.lacerationPct).toBe(25);
    const damage = damageForBuild(preset.build!, '단조')!;
    const line = (label: string) => damage.result.breakdown.find((b) => b.label === label);
    // 환산 +17.5%는 total.raw.critRate에 한 번만 들어가야 한다.
    expect(line('전투 치명타 확률(컴뱃)')?.value).toBeCloseTo(total.raw.critRate, 5);
    expect(total.raw.critRate).toBeCloseTo(33.8 + 24 + 40 + 17.5, 5);
    expect(line('전투 절상 피해(컴뱃)')?.value).toBe(175);
    expect(line('1차 절상')?.value).toBeCloseTo(2.75, 5);
    expect(line('2차 절상')?.value).toBeGreaterThan(1);
    // 기본 예리 피해 보너스는 0이다.
    expect(line('예리 피해 증가')?.value).toBe(1);

    const withEngine = damageForBuild(
      {
        ...preset.build!,
        engineId: '14160',
        engineRank: 1,
        disks: disks.map((d) => ({ ...d, substats: [] })),
      },
      '단조',
    )!;
    const engineSharp = withEngine.result.breakdown.find((b) => b.label === '예리 피해 증가')?.value;
    expect(engineSharp).toBeCloseTo(1.1, 5);
  });

  it('applies 34300 Fire Sharp DEF ignore to Sunbringer only, not to Claret', () => {
    const make = (characterId: string, element: string, setId: string | null) => {
      const disks = [1, 2, 3, 4, 5, 6].map((slot) => ({
        ...emptyDisk(slot),
        level: 15,
        setId: setId && slot <= 4 ? setId : null,
      }));
      return {
        ...defaultBuild(characterId),
        engineId: null,
        coreLevel: 6,
        additionalAbility: true,
        disks,
      };
    };
    const sunBefore = damageForBuild(make('sunbringer', '요원', null), '단조')!;
    const sunSet = damageForBuild(make('sunbringer', '요원', '34300'), '단조')!;
    const defNote = (r: typeof sunBefore.result) =>
      r.breakdown.find((b) => b.label === '방어 계수')?.note ?? '';
    expect(defNote(sunBefore.result)).toContain('762.2');
    expect(defNote(sunSet.result)).toContain('571.7');
    expect(sunSet.raw).toBeGreaterThan(sunBefore.raw);
    const claret = damageForBuild(make('claret', '전기', '34300'), '단조')!;
    expect(defNote(claret.result)).toContain('952.8');
  });

  it('applies 33100 Sheer damage increase to Myeongpa damage index', () => {
    const make = (setId: string | null) => ({
      ...defaultBuild('yixuan'),
      engineId: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: [1, 2, 3, 4, 5, 6].map((slot) => ({
        ...emptyDisk(slot),
        level: 15,
        setId: setId && slot <= 4 ? setId : null,
      })),
    });
    const base = damageForBuild(make(null), '명파')!;
    const set = damageForBuild(make('33100'), '명파')!;
    expect(set.raw).toBeGreaterThan(base.raw);
    expect(set.result.breakdown.find((b) => b.label === '관입 피해 증가')?.value).toBeCloseTo(1.1, 5);
  });

  it('maps Koleda potential Armorer Sharp DMG buff to Sharp DMG, not all DMG', () => {
    const buff = potentialPartyBuffs('koleda', 2).find((b) => b.name.includes('예리 피해'));
    expect(buff?.effects?.sharpDmgPct).toBeGreaterThan(0);
    expect(buff?.effects?.dmgPct).toBeUndefined();
  });

  it('maps Lucia and Robin mindscape Sharp/Sheer buffs to role-specific stats', () => {
    const lucia = MINDSCAPE_PARTY_BUFFS.lucia.find((b) => b.name.includes('관입 피해'));
    expect(lucia?.effects?.sheerDmgPct).toBe(15);
    expect(lucia?.effects?.dmgPct).toBeUndefined();
    expect(lucia?.roles).toEqual(['명파']);

    const robin = MINDSCAPE_PARTY_BUFFS.robin.find((b) => b.name.includes('예리 피해'));
    expect(robin?.effects?.sharpDmgPct).toBe(15);
    expect(robin?.effects?.dmgPct).toBeUndefined();
    expect(robin?.roles).toEqual(['단조']);
  });

  it('keeps element, anomaly, and disorder buffs out of general DMG', () => {
    const find = (id: string, part: string) => PARTY_BUFFS[id]?.find((b) => b.name.includes(part));
    const elementCases: [string, string, number, string][] = [
      ['rina', '전기 피해', 10, '전기'],
      ['nicole', '에테르 피해', 25, '에테르'],
      ['soukaku', '얼음 피해', 20, '얼음'],
    ];
    for (const [id, part, value, element] of elementCases) {
      const buff = find(id, part);
      expect(buff?.effects?.elementDmg).toBe(value);
      expect(buff?.effects?.dmgPct).toBeUndefined();
      expect(buff?.elements).toEqual([element]);
    }
    expect(find('koleda', '연계 공격')?.effects).toBeUndefined();

    const vivian = find('vivian', '침식');
    expect(vivian?.mods?.anomalyDmgMultPct).toBe(12);
    expect(vivian?.effects).toBeUndefined();
    expect(vivian?.elements).toEqual(['에테르']);

    const alice = MINDSCAPE_PARTY_BUFFS.alice.find((b) => b.name.includes('강타'));
    expect(alice?.mods?.anomalyDmgMultPct).toBe(15);
    expect(alice?.effects).toBeUndefined();
    expect(alice?.elements).toEqual(['물리']);

    const anomalyCases: [string, string, number][] = [
      ['jane', '이상 피해', 18],
      ['remiel', '이상 피해', 10],
      ['vivian', '이상/혼돈', 16],
      ['yuzuha', '이상/혼돈', 6],
    ];
    for (const [id, part, value] of anomalyCases) {
      const buff = MINDSCAPE_PARTY_BUFFS[id].find((b) => b.name.includes(part));
      expect(buff?.mods?.anomalyDmgMultPct).toBe(value);
      expect(buff?.effects).toBeUndefined();
    }

    const build = {
      ...defaultBuild('grace'),
      engineId: null,
      set4Id: null,
      set2Id: null,
      set2Ids: null,
      coreLevel: 0,
      additionalAbility: false,
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    };
    expect(damageForBuild(build, '강공', 952.8, { anomalyDmgMultPct: 250 })!.raw).toBeCloseTo(
      damageForBuild(build, '강공')!.raw,
      6,
    );
  });

  it('maps self element, anomaly, and disorder passives to their own stats', () => {
    const fx = (
      characterId: string,
      element: string,
      patch: Partial<Parameters<typeof characterEffects>[0]> = {},
    ) =>
      characterEffects({
        characterId,
        mindscape: 0,
        coreLevel: 0,
        additionalAbility: false,
        critRate: 5,
        element,
        ...patch,
      });

    const nicole = fx('nicole', '에테르', { additionalAbility: true });
    expect(nicole.stats.elementDmg).toBe(25);
    expect(nicole.stats.dmgPct ?? 0).toBe(0);

    const vivian = fx('vivian', '에테르', { mindscape: 1 });
    expect(vivian.mods.anomalyDmgMultPct).toBe(16);
    expect(vivian.stats.dmgPct ?? 0).toBe(0);

    const alice = fx('alice', '물리', { coreLevel: 1 });
    expect(alice.mods.disorderDmgMultPct).toBe(180);
    expect(alice.mods.anomalyDmgMultPct).toBeUndefined();

    const kafka = fx('kafka', '전기', { mindscape: 1 });
    expect(kafka.mods.disorderDmgMultPct).toBe(25);
    expect(kafka.mods.anomalyDmgMultPct).toBeUndefined();

    const yuzuha = fx('yuzuha', '물리', { mindscape: 6 });
    expect(yuzuha.mods.disorderDmgMultPct).toBe(315);
    expect(yuzuha.mods.anomalyDmgMultPct).toBeUndefined();

    const engine = engineEffects('14165', 1, 'kafka', true, '전기');
    expect(engine.mods.disorderDmgMultPct).toBe(15);
    expect(engine.mods.anomalyDmgMultPct).toBeUndefined();
  });
});
