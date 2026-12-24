import { describe, expect, it } from 'vitest';
import { emptyDisk } from './build';
import { DEFAULT_CHARACTER, characterById, createAccount, deriveSets, draftBuild, normalizeMyDisk } from './account';
import { CHARACTER_CATALOG } from './catalog';
import { CHARACTER_BASE_STATS } from './data/characterBaseStats';

function disksWith(sets: (string | null)[]): ReturnType<typeof emptyDisk>[] {
  return sets.map((s, i) => {
    const d = emptyDisk(i + 1);
    d.setId = s;
    return d;
  });
}

describe('deriveSets', () => {
  it('4개 동일 세트는 4세트, 나머지 2개는 2세트로 잡는다', () => {
    const disks = disksWith(['A', 'A', 'A', 'A', 'B', 'B']);
    const r = deriveSets(disks);
    expect(r.set4Id).toBe('A');
    expect(r.set2Ids).toEqual(['B']);
  });

  it('2+2+2 조합에서 2세트를 모두 잡는다', () => {
    const disks = disksWith(['A', 'A', 'B', 'B', 'C', 'C']);
    const r = deriveSets(disks);
    expect(r.set4Id).toBeNull();
    expect(r.set2Ids).toEqual(['A', 'B', 'C']);
  });

  it('4세트와 2세트가 겹치지 않도록 4세트를 우선한다', () => {
    const disks = disksWith(['A', 'A', 'A', 'A', 'A', 'A']);
    const r = deriveSets(disks);
    expect(r.set4Id).toBe('A');
    expect(r.set2Ids).toEqual([]);
  });
});

describe('default account', () => {
  it('starts with a released character and no fake disk substats', () => {
    expect(DEFAULT_CHARACTER).not.toBe('secillia');
    expect(characterById(DEFAULT_CHARACTER)?.beta).toBeFalsy();
    const account = createAccount();
    expect(account.draft.characterId).toBe(DEFAULT_CHARACTER);
    expect(account.draft.disks?.every((d) => d.substats.length === 4)).toBe(true);
    expect(emptyDisk(4).substats).toEqual([]);
  });

  it('ships base stats for every catalog agent', () => {
    for (const c of CHARACTER_CATALOG) {
      expect(CHARACTER_BASE_STATS[c.id]?.hp, c.id).toBeGreaterThan(0);
      expect(CHARACTER_BASE_STATS[c.id]?.atk, c.id).toBeGreaterThan(0);
    }
  });

  it('keeps per-disk valid substats and drops unknown values', () => {
    const disk = normalizeMyDisk({
      id: 'd1',
      name: '별의 비석',
      slot: 4,
      setId: '34300',
      mainStat: 'critRate',
      level: 15,
      initialLines: 4,
      substats: [
        { id: 'critDmg', rolls: 2 },
        { id: 'atkPct', rolls: 1 },
        { id: 'hpPct', rolls: 0 },
        { id: 'defPct', rolls: 0 },
      ],
      valid: ['critDmg', 'atkPct', 'unknown'],
      source: 'manual',
      createdAt: 1,
    });
    expect(disk?.valid).toEqual(['critDmg', 'atkPct']);
  });

  it('gives a new preset element- and role-appropriate disk main stats', () => {
    const yanagi = draftBuild('yanagi');
    expect(yanagi.disks?.map((d) => d.mainStat)).toEqual([
      'hpFlat', 'atkFlat', 'defFlat', 'anomalyMastery', 'dmgElectric', 'atkPct',
    ]);
    const sunbringer = draftBuild('sunbringer');
    expect(sunbringer.disks?.[4].mainStat).toBe('dmgFire');
    const soukaku = draftBuild('soukaku');
    expect(soukaku.disks?.[5].mainStat).toBe('energyRegenPct');
    const anby = draftBuild('anby');
    expect(anby.disks?.[5].mainStat).toBe('impactPct');
  });
});