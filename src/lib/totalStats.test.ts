import { describe, expect, it } from 'vitest';
import { defaultBuild, emptyDisk, findSetEffect } from './build';
import { makePreset } from './defs';
import { ENGINE_BASE_STATS } from './data/engineBaseStats';
import { applyEngineToBase } from './nanoka';
import { compareTotalStats, computeTotalStats } from './totalStats';
import type { BaseStats, DiskState, Preset } from './types';

function secilliaPreset(): Preset {
  const p = makePreset('p1', '세실리아');
  p.element = '바람';
  p.role = '지원';
  p.build = {
    ...defaultBuild('secillia'),
    engineId: null,
    engineRank: 5,
    mindscape: 0,
    coreLevel: 0,
    additionalAbility: false,
    set4Id: null,
    set2Id: null,
    disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
  };
  return p;
}

function disk(slot: number, mainStat: DiskState['mainStat'], level = 15): DiskState {
  return { ...emptyDisk(slot), mainStat, level };
}

function presetFor(characterId: string, element: string, role: string, patch: Partial<Preset['build']> = {}): Preset {
  const p = makePreset('p', characterId);
  p.element = element;
  p.role = role;
  p.build = {
    ...defaultBuild(characterId),
    engineId: null,
    coreLevel: 0,
    additionalAbility: false,
    set4Id: null,
    set2Id: null,
    set2Ids: null,
    disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    ...patch,
  };
  return p;
}

describe('total stats engine', () => {
  it('adds +0 disk main stats to the level 60 base panel for character 1671', () => {
    const stats = computeTotalStats(secilliaPreset());
    expect(stats.base.hp).toBe(9159);
    expect(stats.base.atk).toBe(837);
    expect(stats.base.def).toBe(640);
    expect(stats.base.impact).toBe(83);
    expect(stats.base.critRate).toBe(25.4);
    expect(stats.base.critDmg).toBe(50);
    expect(stats.base.anomalyMastery).toBe(93);
    expect(stats.base.anomalyProficiency).toBe(62);
    expect(stats.base.energyRegen).toBe(1.0);
    // 반올림 전 값과 표시값을 구분한다.
    expect(stats.preDiskBase.hp).toBe(8609);
    expect(stats.raw.impact).toBeGreaterThanOrEqual(stats.base.impact);
  });

  it('scales main stats from 25% at +0 to 100% at +15', () => {
    const p = secilliaPreset();
    // 2번 고정 주옵션 공격력: +0은 316의 25%인 79, +9는 70%인 221.2.
    expect(computeTotalStats(p).base.atk).toBe(758 + 79);
    p.build = {
      ...p.build!,
      disks: p.build!.disks!.map((d) => (d.slot === 2 ? { ...d, level: 9 } : d)),
    };
    expect(computeTotalStats(p).base.atk).toBe(Math.floor(758 + 316 * (9 + 5) / 20));
  });

  it('adds the signature engine base ATK and enhanced CRIT Rate', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, engineId: '14167', engineRank: 5 };
    const stats = computeTotalStats(p);
    // 엔진 기본 공격력 713, 보조 치명타 확률 24%는 재련과 무관하다.
    // R5 엔진 패시브 공격력 16%도 포함한다.
    expect(stats.base.atk).toBe(1785);
    expect(stats.base.critRate).toBe(49.4);
    expect(stats.engineName).toBe('바다 심장의 잃어버린 진주');
  });

  it('keeps the signature engine secondary at R1 while scaling its passive', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, engineId: '14167', engineRank: 1 };
    const stats = computeTotalStats(p);
    // R1 패시브 공격력 10%, 보조 스탯 치확 24%는 재련과 무관하다.
    expect(stats.base.atk).toBe(1697);
    expect(stats.base.critRate).toBe(49.4);
  });

  it('adds six discs, set effects, and a conditional four-piece effect', () => {
    const p = secilliaPreset();
    p.build = {
      ...p.build!,
      engineId: '14167',
      engineRank: 1,
      set4Id: '32900', // 그림자처럼 함께
      set2Id: '31000', // 딱따구리 일렉트로
      conditional: true,
      disks: [
        disk(1, 'hpFlat'),
        disk(2, 'atkFlat'),
        disk(3, 'defFlat'),
        disk(4, 'critRate'),
        disk(5, 'dmgWind'),
        disk(6, 'energyRegenPct'),
      ],
    };
    const stats = computeTotalStats(p);
    expect(stats.base.hp).toBe(10809);
    expect(stats.base.atk).toBe(2110);
    expect(stats.base.def).toBe(778);
    expect(stats.base.critRate).toBe(87.4);
    expect(stats.base.critDmg).toBe(50);
    expect(stats.base.energyRegen).toBe(1.6);
    expect(stats.offense.elementDmg).toBe(30);
    expect(stats.offense.dmgPct).toBe(16);
  });

  it('keeps Cecilia team ATK core passive out of self stats and applies additional ability', () => {
    const p = secilliaPreset();
    p.build = {
      ...p.build!,
      engineId: '14167',
      engineRank: 1,
      set4Id: '32900',
      set2Id: '31000',
      coreLevel: 6,
      additionalAbility: true,
      disks: [
        disk(1, 'hpFlat'),
        disk(2, 'atkFlat'),
        disk(3, 'defFlat'),
        disk(4, 'critRate'),
        disk(5, 'dmgWind'),
        disk(6, 'energyRegenPct'),
      ],
    };
    const stats = computeTotalStats(p);
    // 코어 패시브 팀 공격력 +400~1600은 자신의 총스탯에 더하지 않는다.
    expect(stats.base.atk).toBe(2110);
    // 추가 능력: 치확 87.4% → 50% 초과 37.4 × 2 = 74.8.
    expect(stats.base.anomalyMastery).toBe(167);
    expect(stats.notes.join(' ')).toContain('파티 시너지');
  });

  it('does not add team-wide core ATK to self stats at core level 1', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, coreLevel: 1 };
    expect(computeTotalStats(p).base.atk).toBe(837);
  });

  it('counts a set damage bonus once and keeps set energy regen separate', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, set4Id: '32800', set2Id: '33400', conditional: true };
    const stats = computeTotalStats(p);
    expect(stats.offense.dmgPct).toBe(24);
    expect(stats.offense.energyPct).toBe(20);
  });

  it('adds a 2-piece Anomaly Proficiency bonus to Anomaly Proficiency, not Mastery', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, set2Id: '31800' };
    const stats = computeTotalStats(p);
    expect(stats.base.anomalyProficiency).toBe(92);
    expect(stats.base.anomalyMastery).toBe(93);
  });

  it('counts only the elemental damage bonus that matches the character element', () => {
    const p = secilliaPreset();
    const disks = [1, 2, 3, 4, 5, 6].map(emptyDisk);
    disks[4] = { ...disks[4], mainStat: 'dmgPhysical', level: 15 };
    p.build = { ...p.build!, disks };
    expect(computeTotalStats(p).offense.elementDmg).toBe(0);

    disks[4] = { ...disks[4], mainStat: 'dmgWind' };
    expect(computeTotalStats(p).offense.elementDmg).toBe(30);
  });

  it('maps 서리 to ice and 현묵 to ether for elemental main stats', () => {
    const miyabi = presetFor('miyabi', '서리', '이상', {
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk).map((d, i) =>
        i === 4 ? { ...d, mainStat: 'dmgIce' as const, level: 15 } : d,
      ),
    });
    expect(computeTotalStats(miyabi).offense.elementDmg).toBe(30);

    const yixuan = presetFor('yixuan', '현묵', '명파', {
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk).map((d, i) =>
        i === 4 ? { ...d, mainStat: 'dmgEther' as const, level: 15 } : d,
      ),
    });
    expect(computeTotalStats(yixuan).offense.elementDmg).toBe(30);
  });

  it('applies role-gated four-piece bonuses only to the matching role', () => {
    const p = secilliaPreset();
    p.role = '지원';
    p.build = { ...p.build!, set4Id: '33200', conditional: true };
    expect(computeTotalStats(p).base.critDmg).toBe(50);

    p.role = '격파';
    // 치명타 확률 50% 미만은 파티 치피 +15%만 받는다.
    expect(computeTotalStats(p).base.critDmg).toBe(65);

    p.build = {
      ...p.build!,
      buffs: [{ id: 'crit', label: '치명타 확률', stat: 'critRate', value: 30 }],
    };
    expect(computeTotalStats(p).base.critDmg).toBe(80);
  });

  it('applies 34400 crit damage but not team Sheer damage as self damage', () => {
    const p = presetFor('koleda', '불', '격파', { set4Id: '34400', conditional: true });
    const stats = computeTotalStats(p);
    expect(stats.base.critDmg).toBe(80);
    expect(stats.offense.dmgPct).toBe(0);
  });

  it('scales 34200 crit rate by initial DEF thresholds', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, set4Id: '34200', conditional: true };
    // 기본 방어력 594 + 2세트 16% + 3번 주옵션 25% → 1000 미만.
    const low = computeTotalStats(p);
    expect(low.base.def).toBeLessThan(1000);
    expect(low.base.critRate).toBe(25.4);
    expect(low.offense.dmgPct).toBe(15);

    p.build = {
      ...p.build!,
      buffs: [{ id: 'def', label: '방어력%', stat: 'defPct', value: 50 }],
    };
    expect(computeTotalStats(p).base.def).toBeGreaterThanOrEqual(1000);
    expect(computeTotalStats(p).base.critRate).toBe(25.4 + 8);

    p.build = {
      ...p.build!,
      buffs: [{ id: 'def', label: '방어력%', stat: 'defPct', value: 180 }],
    };
    expect(computeTotalStats(p).base.def).toBeGreaterThanOrEqual(1800);
    expect(computeTotalStats(p).base.critRate).toBe(25.4 + 16);
  });

  it('gates 32700 crit damage behind 115 Anomaly Mastery', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, set4Id: '32700', conditional: true };
    const low = computeTotalStats(p);
    expect(low.base.anomalyMastery).toBe(93);
    expect(low.base.critDmg).toBe(50 + 16);
    expect(low.base.critRate).toBe(25.4 + 12);

    p.build = {
      ...p.build!,
      buffs: [{ id: 'mastery', label: '이상 장악력', stat: 'anomalyMastery', value: 30 }],
    };
    expect(computeTotalStats(p).base.anomalyMastery).toBe(123);
    expect(computeTotalStats(p).base.critDmg).toBe(50 + 16 + 30);
  });

  it('applies 33900 damage bonus only to Wind characters that can trigger Windflame', () => {
    // 미야비(서리)는 풍화를 발동할 수 없어 이상 마스터리 +50만 받는다.
    const miyabi = presetFor('miyabi', '서리', '이상', { set4Id: '33900', conditional: true });
    const m = computeTotalStats(miyabi);
    expect(m.offense.dmgPct).toBe(0);
    expect(m.base.anomalyProficiency).toBe(238 + 50);

    // 벨리나(바람)는 풍화를 발동할 수 있어 피해 +18%도 받는다.
    const belina = presetFor('belina', '바람', '이상', { set4Id: '33900', conditional: true });
    const b = computeTotalStats(belina);
    expect(b.offense.dmgPct).toBe(18);
  });

  it('applies 34100 anomaly damage only to Lumen and never adds all-damage 15%', () => {
    const miyabi = presetFor('miyabi', '서리', '이상', { set4Id: '34100', conditional: true });
    const m = computeTotalStats(miyabi);
    expect(m.offense.dmgPct).toBe(0);
    expect(m.offense.anomalyDmgPct).toBe(0);
    expect(m.base.anomalyProficiency).toBe(238 + 80);

    const remiel = presetFor('remiel', '루멘', '이상', { set4Id: '34100', conditional: true });
    const r = computeTotalStats(remiel);
    expect(r.offense.dmgPct).toBe(0);
    expect(r.offense.anomalyDmgPct).toBe(15);
  });

  it('does not count ultimate or off-field skill damage as general damage', () => {
    const puffer = presetFor('nekomata', '물리', '강공', { set4Id: '31100', conditional: true });
    const p = computeTotalStats(puffer);
    // 궁극기 피해 20%는 일반 피해 증가에 넣지 않는다. 공격력 +15%만 반영한다.
    expect(p.offense.dmgPct).toBe(0);

    const chaos = presetFor('soldier-11', '불', '강공', { set4Id: '31800', conditional: true });
    const c = computeTotalStats(chaos);
    // 대기 중 강화 특수·지원 공격 피해 20%는 일반 피해 증가에서 제외한다.
    expect(c.offense.dmgPct).toBe(0);
    // 불 속성 피해 15%는 착용자 속성과 같을 때만 반영한다.
    expect(c.offense.elementDmg).toBe(15);
  });

  it('applies 33800 only to characters that can trigger 난개 or Freeze', () => {
    // 미야비는 얼음을 발동하지만 난개를 직접 발동하지 못한다.
    const miyabi = presetFor('miyabi', '서리', '이상', { set4Id: '33800', conditional: true });
    const m = computeTotalStats(miyabi);
    expect(m.offense.dmgPct).toBe(0);
    expect(m.offense.anomalyDmgPct).toBe(16);
    expect(m.offense.elementDmg).toBe(10);
    expect(m.base.anomalyProficiency).toBe(238);

    // 프로미아는 얼음 캐릭터이면서 난개를 발동한다.
    const promia = presetFor('promia', '얼음', '이상', { set4Id: '33800', conditional: true });
    const p = computeTotalStats(promia);
    expect(p.offense.dmgPct).toBe(0);
    expect(p.offense.anomalyDmgPct).toBe(16);
    expect(p.offense.elementDmg).toBe(10);
    expect(p.base.anomalyProficiency).toBe(114 + 48);

    // 아리아는 에테르라 빙결 16%는 없지만 난개로 이상 마스터리 +48은 받는다.
    const aria = presetFor('aria', '에테르', '이상', { set4Id: '33800', conditional: true });
    const a = computeTotalStats(aria);
    expect(a.offense.anomalyDmgPct).toBe(0);
    expect(a.base.anomalyProficiency).toBe(116 + 48);

    // 전기 캐릭터는 빙결도 난개도 발동하지 못하므로 4세트 효과가 없다.
    const yanagi = presetFor('yanagi', '전기', '이상', { set4Id: '33800', conditional: true });
    const y = computeTotalStats(yanagi);
    expect(y.offense.dmgPct).toBe(0);
    expect(y.offense.anomalyDmgPct).toBe(0);
    expect(y.base.anomalyProficiency).toBe(114);
  });

  it('maps 요원 to fire and 서슬 to physical', () => {
    const sunbringer = presetFor('sunbringer', '요원', '단조', {
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk).map((d, i) =>
        i === 4 ? { ...d, mainStat: 'dmgFire' as const, level: 15 } : d,
      ),
    });
    expect(computeTotalStats(sunbringer).offense.elementDmg).toBe(30);

    const yeShining = presetFor('ye-shining', '서슬', '강공', {
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk).map((d, i) =>
        i === 4 ? { ...d, mainStat: 'dmgPhysical' as const, level: 15 } : d,
      ),
    });
    expect(computeTotalStats(yeShining).offense.elementDmg).toBe(30);
  });

  it('adds Armorer engine base DEF instead of base ATK and filters elemental passives', () => {
    const bare = computeTotalStats(presetFor('sunbringer', '요원', '단조'));
    const withEngine = computeTotalStats(
      presetFor('sunbringer', '요원', '단조', { engineId: '14160', engineRank: 1 }),
    );
    expect(withEngine.base.atk).toBe(bare.base.atk);
    expect(withEngine.base.def).toBeGreaterThan(bare.base.def + 600);
    expect(ENGINE_BASE_STATS.find((e) => e.id === '14160')?.baseAtk).toBe(446);
    expect(ENGINE_BASE_STATS.find((e) => e.id === '14161')?.baseAtk).toBe(431);
    expect(withEngine.offense.elementDmg).toBe(20);
    expect(withEngine.offense.sharpDmgPct).toBe(10);
    // 엔진의 항상 적용 치명타 확률 +20%는 마을 스탯에도 들어간다.
    expect(withEngine.townBase.critRate).toBeCloseTo(bare.townBase.critRate + 20, 1);

    // 클라렛 전용 엔진은 선브링어에게 치명타 확률만 주고 전기·전기 예리 피해는 주지 않는다.
    const claretEngineOnSun = computeTotalStats(
      presetFor('sunbringer', '요원', '단조', { engineId: '14161', engineRank: 1 }),
    );
    expect(claretEngineOnSun.base.critRate).toBeCloseTo(bare.base.critRate + 25, 1);
    expect(claretEngineOnSun.offense.elementDmg).toBe(0);
    expect(claretEngineOnSun.offense.sharpDmgPct).toBe(0);

    const claret = computeTotalStats(
      presetFor('claret', '전기', '단조', { engineId: '14161', engineRank: 1 }),
    );
    expect(claret.offense.elementDmg).toBe(15);
    expect(claret.offense.sharpDmgPct).toBe(10);
  });

  it('shows Laceration and global Laceration bonus for Armorers', () => {
    const p = presetFor('sunbringer', '요원', '단조', {
      coreLevel: 6,
      additionalAbility: true,
    });
    const s = computeTotalStats(p);
    expect(s.base.sheerDmg).toBe(150);
    expect(s.offense.lacerationPct).toBe(25);
    expect(s.lines.find((l) => l.label === '절상 피해')?.value).toBe(175);

    const noAdditional = computeTotalStats(presetFor('sunbringer', '요원', '단조', { additionalAbility: false }));
    expect(noAdditional.offense.lacerationPct).toBe(0);
  });

  it('computes Yixuan impulse power and 33100 Sheer damage bonus', () => {
    const build = (set4Id: string | null) =>
      presetFor('yixuan', '현묵', '명파', { set4Id, conditional: true });
    const base = computeTotalStats(build(null));
    const set = computeTotalStats(build('33100'));
    expect(base.offense.sheerDmgPct).toBe(0);
    expect(set.offense.sheerDmgPct).toBe(10);
    expect(set.base.critRate).toBeCloseTo(base.base.critRate + 12, 1);
    expect(set.base.impulsePower).toBe(Math.floor(set.raw.atk * 0.3 + set.raw.hp * 0.1));
    expect(set.base.impulsePower).toBeGreaterThan(base.base.impulsePower);
    expect(set.lines.find((l) => l.label === '관입 피해 증가')?.value).toBe(10);
  });

  it('keeps skill-specific set bonuses out of the shared set damage field', () => {
    // 31100 궁극기 피해, 31800 대기 중 강화 특수·지원 공격 피해, 33800 이상 피해.
    for (const id of ['31100', '31800', '33800']) {
      expect(findSetEffect(id)?.fourPieceStats.dmgPct).toBeUndefined();
    }
    // 32900 2세트는 여진·대시 공격 전용이라 일반 피해 증가에 넣지 않는다.
    expect(findSetEffect('32900')?.twoPieceStats).toEqual({});
  });

  it('excludes the four-piece stats when the conditional toggle is off', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, set4Id: '32900', conditional: false, disks: [1, 2, 3, 4, 5, 6].map(emptyDisk) };
    const stats = computeTotalStats(p);
    expect(stats.base.critRate).toBe(25.4);
    expect(stats.base.atk).toBe(837);
  });

  it('compares two presets with real calculated values', () => {
    const a = computeTotalStats(secilliaPreset());
    const p = secilliaPreset();
    p.build = { ...p.build!, engineId: '14167', engineRank: 5 };
    const b = computeTotalStats(p);
    const rows = compareTotalStats(a, b);
    expect(rows.find((r) => r.label === '공격력')?.diff).toBe(948);
    expect(rows.find((r) => r.label === '치명타 확률')?.diff).toBe(24);
    expect(rows.find((r) => r.label === '피해 증가')?.diff).toBe(25.6);
  });

  it('adds manual buffs and extra elemental damage', () => {
    const p = secilliaPreset();
    p.build = {
      ...p.build!,
      buffs: [{ id: 'b1', label: '공격력', stat: 'atkFlat', value: 100 }],
      elementDmgBonus: 10,
    };
    const stats = computeTotalStats(p);
    expect(stats.base.atk).toBe(937);
    expect(stats.offense.elementDmg).toBe(10);
  });

  it('keeps raw stats unrounded while display stats are floored', () => {
    const p = secilliaPreset();
    p.build = {
      ...p.build!,
      buffs: [{ id: 'b1', label: '공격력%', stat: 'atkPct', value: 1.5 }],
    };
    const stats = computeTotalStats(p);
    expect(stats.raw.atk).toBeGreaterThan(stats.base.atk);
    expect(stats.base.atk).toBe(Math.floor(stats.raw.atk));
    expect(stats.raw.atk).toBeCloseTo(758 * 1.015 + 79, 5);
  });

  it('uses the 684 base ATK engine value without subtracting 1', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, engineId: '14102' };
    expect(ENGINE_BASE_STATS.find((e) => e.id === '14102')?.baseAtk).toBe(684);
    expect(computeTotalStats(p).base.atk).toBe(758 + 684 + 79);
    expect(ENGINE_BASE_STATS.find((e) => e.id === '14109')?.baseAtk).toBe(743);
  });

  it('treats an Anomaly Mastery engine secondary as a percentage', () => {
    const p = secilliaPreset();
    p.build = { ...p.build!, engineId: '14164' };
    expect(computeTotalStats(p).base.anomalyMastery).toBe(120);
  });

  it('multiplies energy regen instead of adding a flat value', () => {
    const base = { ...computeTotalStats(secilliaPreset()).base, energyRegen: 1.56 } as BaseStats;
    const out = applyEngineToBase(base, {
      id: '14130',
      name: '소란한 총성과 화염',
      baseAtk: 713,
      secondary: { name: 'Energy Regen', format: '{0:0.#%}', value: 2400 },
      randRate: 15000,
    });
    expect(out.energyRegen).toBeCloseTo(2.496, 3);
  });

  it('converts only initial CRIT DMG to CRIT Rate for Armorer and keeps it in town stats', () => {
    const p = makePreset('p-claret', '클라렛');
    p.element = '전기';
    p.role = '단조';
    p.build = {
      ...defaultBuild('claret'),
      engineId: null,
      coreLevel: 6,
      conditional: true,
      set4Id: '32300',
      set2Id: null,
      disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
    };
    const stats = computeTotalStats(p);
    // 초기 치피 = 기본 50 + 32300 항상 적용 20 = 70 → 치확 +24.5.
    // 조건부 치피 33은 전투 치피에는 들어가지만 치확 환산에는 들어가지 않는다.
    // 빈 4번 디스크(레벨 0 치확 주옵션 6%)가 포함되어 마을 치확 = 33.8 + 6 + 24.5.
    expect(stats.townBase.critRate).toBe(64.3);
    expect(stats.base.critRate).toBe(94.3);
    expect(stats.base.critDmg).toBe(103);
  });
});
