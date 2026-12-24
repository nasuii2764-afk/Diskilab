import { describe, expect, it } from 'vitest';
import { defaultBuild } from './build';
import { buildSignature, createBuildVariant, optimizeBuild, searchTargetBuild } from './buildOptimizer';
import { damageForBuild } from './diskCompare';

const ROLE = '강공';

function dealerBuild() {
  return {
    ...defaultBuild('nekomata'),
    engineId: '14102',
  };
}

describe('build optimizer', () => {
  it('returns positive single-change suggestions sorted by gain', () => {
    const build = dealerBuild();
    const base = damageForBuild(build, ROLE)!.raw;
    const result = optimizeBuild(build, ROLE, 952.8, { limit: 12 });
    expect(result.baseRaw).toBeCloseTo(base);
    expect(result.suggestions.length).toBeGreaterThan(0);
    for (let i = 1; i < result.suggestions.length; i++) {
      expect(result.suggestions[i - 1].gainRaw).toBeGreaterThanOrEqual(result.suggestions[i].gainRaw);
    }
    for (const suggestion of result.suggestions) {
      expect(suggestion.gainRaw).toBeGreaterThan(0);
      expect(suggestion.gainPct).toBeGreaterThan(0);
      expect(buildSignature(suggestion.build)).not.toBe(buildSignature(build));
      expect(damageForBuild(suggestion.build, ROLE)!.raw).toBeCloseTo(suggestion.damageRaw);
    }
    expect(result.suggestions.some((s) => s.kind === 'mindscape' || s.kind === 'set4')).toBe(true);
  });

  it('offers substat upgrades and swaps for existing lines', () => {
    const build = dealerBuild();
    build.disks = (build.disks ?? []).map((disk, i) =>
      i === 0
        ? { ...disk, substats: [{ id: 'defFlat', rolls: 2 }, { id: 'atkFlat', rolls: 1 }] }
        : disk,
    );
    const result = optimizeBuild(build, ROLE, 952.8, {
      limit: 80,
      validSubstats: ['critRate', 'critDmg', 'atkPct'],
    });
    expect(result.suggestions.some((s) => s.kind === 'substatSwap')).toBe(true);
    expect(result.suggestions.some((s) => s.kind === 'substatUpgrade')).toBe(true);
  });

  it('returns no suggestions for support roles', () => {
    const build = dealerBuild();
    const result = optimizeBuild(build, '지원');
    expect(result.suggestions).toHaveLength(0);
    expect(result.baseRaw).toBe(0);
  });

  it('finds a multi-step path toward a target damage index', () => {
    const build = dealerBuild();
    const base = damageForBuild(build, ROLE)!.raw;
    const result = searchTargetBuild(build, ROLE, 952.8, base * 1.05, { maxSteps: 3 });
    expect(result.baseRaw).toBeCloseTo(base);
    expect(result.steps.length).toBeGreaterThan(0);
    expect(result.steps.length).toBeLessThanOrEqual(3);
    expect(result.finalRaw).toBeGreaterThan(base);
    expect(result.reached).toBe(result.finalRaw >= base * 1.05);
    expect(result.finalBuild.characterId).toBe(build.characterId);
  });

  it('marks an already reached target without extra steps', () => {
    const build = dealerBuild();
    const base = damageForBuild(build, ROLE)!.raw;
    const result = searchTargetBuild(build, ROLE, 952.8, base * 0.9);
    expect(result.reached).toBe(true);
    expect(result.steps).toHaveLength(0);
    expect(result.finalRaw).toBeCloseTo(base);
  });

  it('builds variants with changed engine, mindscape, or 4-set', () => {
    const build = dealerBuild();
    const variant = createBuildVariant(build, {
      engineRank: 5,
      mindscape: 2,
      set4Id: '31000',
    });
    expect(variant.engineRank).toBe(5);
    expect(variant.mindscape).toBe(2);
    expect(buildSignature(variant)).not.toBe(buildSignature(build));
    expect(damageForBuild(variant, ROLE)!.raw).toBeGreaterThan(damageForBuild(build, ROLE)!.raw);

    const noSetChange = createBuildVariant(build, { engineRank: 2 });
    expect(buildSignature(noSetChange)).not.toBe(buildSignature(build));
  });
});
