import { describe, expect, it } from 'vitest';
import { defaultBuild, emptyDisk } from './build';
import { createAccount, defaultGoals, type AccountPreset } from './account';
import { characterEffects } from './data/characterEffects';
import { potentialPartyBuffs } from './data/potential';
import { computeSynergy } from './partySynergy';
import { computeTotalStats } from './totalStats';
import { makePreset } from './defs';

function fx(characterId: string, potential: number, extra: Record<string, unknown> = {}) {
  return characterEffects({
    characterId,
    mindscape: 0,
    coreLevel: 6,
    potential,
    additionalAbility: true,
    critRate: 50,
    ...extra,
  });
}

function preset(id: string, characterId: string, potential: number): AccountPreset {
  return {
    id,
    name: characterId,
    characterId,
    build: { ...defaultBuild(characterId), potential },
    valid: [],
    goals: defaultGoals(),
    createdAt: 0,
    updatedAt: 0,
  };
}

describe('potential vision', () => {
  it('uses only the highest unlocked tier, not a sum of tiers', () => {
    const p1 = fx('soldier-11', 1);
    const p2 = fx('soldier-11', 2);
    const p6 = fx('soldier-11', 6);
    expect(p1.stats.critDmg ?? 0).toBe(0);
    expect(p2.stats.critDmg).toBe(16);
    expect(p6.stats.critDmg).toBe(48);
    expect(p6.stats.critDmg).not.toBe(16 + 24 + 32 + 40 + 48);
  });

  it('applies potential 1 kit changes without numeric tier bonus', () => {
    expect(fx('grace', 1).stats.elementDmg ?? 0).toBe(0);
    expect(fx('grace', 2).stats.elementDmg).toBe(10);
    expect(fx('grace', 6).stats.elementDmg).toBe(30);
  });

  it('scales Burnice by energy regen and caps at 25 mastery / 20% dmg', () => {
    const p6 = fx('burnice', 6, { energyRegen: 2.0 });
    expect(p6.stats.anomalyMastery).toBe(5);
    expect(p6.stats.dmgPct).toBe(4);
    const capped = fx('burnice', 6, { energyRegen: 3.2 });
    expect(capped.stats.anomalyMastery).toBe(25);
    expect(capped.stats.dmgPct).toBe(20);
  });

  it('applies Vivian mastery at max stacks and party buffs from level 2', () => {
    expect(fx('vivian', 2).stats.anomalyMastery).toBe(6);
    expect(fx('vivian', 6).stats.anomalyMastery).toBe(18);
    expect(potentialPartyBuffs('vivian', 1)).toHaveLength(0);
    const buffs = potentialPartyBuffs('vivian', 6);
    expect(buffs.find((b) => b.name.includes('전체 피해'))?.effects?.dmgPct).toBe(21);
    const disorder = buffs.find((b) => b.name.includes('혼돈'));
    expect(disorder?.mods?.disorderDmgMultPct).toBe(15);
    expect(disorder?.mods?.anomalyDmgMultPct).toBeUndefined();
  });

  it('calculates Rina party ATK/DEF from current PEN ratio', () => {
    const buffs = potentialPartyBuffs('rina', 6, { penRate: 30 });
    const party = buffs.find((b) => b.effects?.atkFlat != null);
    expect(party?.effects?.atkFlat).toBe(240); // 30% × 8, 상한 576
    expect(party?.effects?.defFlat).toBe(195); // 30% × 6.5, 상한 468
    const p2 = potentialPartyBuffs('rina', 2, { penRate: 30 }).find((b) => b.effects?.atkFlat != null);
    expect(p2?.effects?.atkFlat).toBe(90); // 30% × 3
  });

  it('adds Ju Fufu stun multiplier at level 1 and chain/ultimate buff at level 2+', () => {
    const p1 = potentialPartyBuffs('jufufu', 1);
    expect(p1.find((b) => b.name.includes('그로기'))?.mods?.stunDmgPct).toBe(20);
    expect(p1.find((b) => b.name.includes('연계'))).toBeUndefined();
    const p6 = potentialPartyBuffs('jufufu', 6);
    const chain = p6.find((b) => b.name.includes('연계'));
    expect(chain?.name).toContain('+10%');
    expect(chain?.name).toContain('+25%');
  });

  it('applies Nekomata potential crit damage through total stats', () => {
    const make = (potential: number) => {
      const p = makePreset('p', '네코미야 마나');
      p.element = '물리';
      p.role = '강공';
      p.build = {
        ...defaultBuild('nekomata'),
        engineId: null,
        potential,
        set4Id: null,
        set2Id: null,
        disks: [1, 2, 3, 4, 5, 6].map(emptyDisk),
      };
      return computeTotalStats(p);
    };
    const base = make(0).base.critDmg;
    expect(make(2).base.critDmg).toBe(base + 20);
    expect(make(6).base.critDmg).toBe(base + 60);
  });

  it('counts potential party buffs in synergy only from the unlocked level', () => {
    const party = (vivianPotential: number) =>
      computeSynergy(createAccount(), [
        preset('a', 'vivian', vivianPotential),
        preset('b', 'yanagi', 0),
        preset('c', 'yuzuha', 0),
      ]);
    const p0 = party(0);
    const p1 = party(1);
    const p2 = party(2);
    expect(p0.potentialBuffScore).toBe(0);
    expect(p1.potentialBuffScore).toBe(0);
    expect(p2.potentialBuffScore).toBeGreaterThan(0);
    expect(p2.potentialNotes.join(' ')).toContain('잠재력 2단계');
    expect(p2.score).toBeGreaterThanOrEqual(p1.score);
  });
});
