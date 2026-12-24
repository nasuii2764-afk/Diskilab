import { describe, expect, it } from 'vitest';
import { createAccount, defaultGoals } from './account';
import { defaultBuild } from './build';
import { computeSynergy } from './partySynergy';
import type { AccountPreset } from './account';

function preset(id: string, characterId: string, mindscape = 0, coreLevel = 6): AccountPreset {
  return {
    id,
    name: characterId,
    characterId,
    build: { ...defaultBuild(characterId), mindscape, coreLevel },
    valid: [],
    goals: defaultGoals(),
    createdAt: 0,
    updatedAt: 0,
  };
}

function team(...ids: string[]) {
  return computeSynergy(createAccount(), ids.map((id, i) => preset(String(i), id)));
}

const ALL_IDS = [
  'nekomata', 'soldier-11', 'caesar', 'miyabi', 'koleda', 'lycaon', 'lighter', 'burnice',
  'grace', 'ellen', 'harumasa', 'rina', 'yanagi', 'zhu-yuan', 'qingyi', 'jane', 'hugo',
  'astra', 'evelyn', 'vivian', 'trigger', 'yixuan', 'zero-anby', 'jufufu', 'alice',
  'yuzuha', 'anby', 'nicole', 'corin', 'billy', 'anton', 'ben', 'soukaku', 'lucy',
  'seth', 'piper', 'pulchra', 'pan-yinhu', 'ye-shining', 'seed', 'sicia', 'secillia',
  'pyrois', 'aria', 'nangong-wu', 'suna', 'ban-yak', 'zhao', 'manato', 'dialyn',
  'idhari', 'lucia', 'orphie', 'promia', 'starlight-billy', 'sigrid', 'norma', 'belina',
  'remiel', 'roxy', 'phoenix', 'claret', 'severian', 'sunbringer', 'kafka', 'robin',
  'hugie',
];

describe('computeSynergy — extended sanity (test 22 style)', () => {
  it('every single character alone does not crash and stays in bounds', () => {
    for (const id of ALL_IDS) {
      const r = computeSynergy(createAccount(), [preset('0', id), null, null]);
      expect(Number.isFinite(r.score), id).toBe(true);
      expect(r.score, id).toBeGreaterThanOrEqual(0);
      expect(r.score, id).toBeLessThanOrEqual(100);
      expect(r.members, id).toHaveLength(3);
    }
  });

  it('random 3-character parties never produce NaN/Infinity and respect caps', () => {
    // Deterministic pseudo-random combos for reproducibility.
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed;
    };
    const failures: string[] = [];
    for (let t = 0; t < 300; t++) {
      const a = ALL_IDS[rand() % ALL_IDS.length];
      const b = ALL_IDS[rand() % ALL_IDS.length];
      const c = ALL_IDS[rand() % ALL_IDS.length];
      const r = team(a, b, c);
      const finite =
        Number.isFinite(r.score) &&
        Number.isFinite(r.abilityScore) &&
        Number.isFinite(r.buffScore) &&
        Number.isFinite(r.mindscapeBuffScore) &&
        Number.isFinite(r.potentialBuffScore) &&
        Number.isFinite(r.overlapScore) &&
        Number.isFinite(r.orderScore) &&
        Number.isFinite(r.roleScore) &&
        Number.isFinite(r.damageScore) &&
        Number.isFinite(r.teamBaseDamageRaw) &&
        Number.isFinite(r.teamDamageRaw) &&
        Number.isFinite(r.teamGainPct);
      if (!finite) failures.push(`NaN/Inf: ${a}+${b}+${c}`);
      if (r.score < 0 || r.score > 100) failures.push(`score out of range: ${a}+${b}+${c} = ${r.score}`);
      if (r.damageScore > r.damageScoreCap + 0.001) failures.push(`damageScore>cap: ${a}+${b}+${c}`);
      if (r.roleScore < 0 || r.roleScore > 15) failures.push(`roleScore range: ${a}+${b}+${c}`);
      if (r.orderScore < 0 || r.orderScore > 30) failures.push(`orderScore range: ${a}+${b}+${c}`);
      if (r.overlapScore < 0 || r.overlapScore > 15) failures.push(`overlapScore range: ${a}+${b}+${c}`);
      if (r.buffScore < 0) failures.push(`buffScore negative: ${a}+${b}+${c}`);
      if (r.teamDamageRaw + 1e-6 < r.teamBaseDamageRaw && r.teamBaseDamageRaw > 0) failures.push(`teamDamage decreased: ${a}+${b}+${c}`);
    }
    expect(failures, failures.slice(0, 10).join('\n')).toHaveLength(0);
  });

  it('empty and partial parties behave sensibly', () => {
    const empty = computeSynergy(createAccount(), [null, null, null]);
    expect(empty.score).toBe(0);
    expect(empty.activeCount).toBe(0);
    const one = computeSynergy(createAccount(), [preset('0', 'miyabi'), null, null]);
    expect(one.score).toBeGreaterThanOrEqual(0);
    expect(one.activeCount).toBe(0);
    const two = computeSynergy(createAccount(), [preset('0', 'miyabi'), preset('1', 'yanagi'), null]);
    expect(two.score).toBeGreaterThanOrEqual(0);
    expect(two.members).toHaveLength(3);
  });

  it('a clearly strong meta team scores higher than a clearly weak team', () => {
    const strong = team('sunbringer', 'roxy', 'robin');
    const weak = team('corin', 'billy', 'anton');
    expect(strong.score).toBeGreaterThan(weak.score);
    // And a few more pairwise sanity checks.
    expect(team('yixuan', 'dialyn', 'lucia').score).toBeGreaterThan(team('ben', 'soukaku', 'lucy').score);
    expect(team('miyabi', 'nangong-wu', 'yuzuha').score).toBeGreaterThan(team('corin', 'billy', 'anton').score);
  });

  it('adding a mindscape never decreases total score', () => {
    const pairs: [string, string, string][] = [
      ['suna', 'pyrois', 'astra'],
      ['miyabi', 'yanagi', 'soukaku'],
      ['nekomata', 'astra', 'qingyi'],
    ];
    for (const [a, b, c] of pairs) {
      const base = team(a, b, c);
      const m2 = computeSynergy(createAccount(), [preset('0', a, 2), preset('1', b, 2), preset('2', c, 2)]);
      expect(m2.score, `${a}+${b}+${c}`).toBeGreaterThanOrEqual(base.score);
    }
  });

  it('role score respects the new meta rules (anomaly x2 + support)', () => {
    const anomaly2 = team('miyabi', 'burnice', 'astra');
    expect(anomaly2.roleScore).toBe(15);
    const noSupportNoStun = team('nekomata', 'ellen', 'harumasa');
    expect(noSupportNoStun.roleScore).toBeLessThanOrEqual(15);
  });

  it('team buff gain is non-negative for a buffed dealer team', () => {
    const r = team('nekomata', 'astra', 'qingyi');
    expect(r.teamGainPct).toBeGreaterThanOrEqual(0);
    const dealer = r.members.find((m) => m.damageRaw > 0);
    expect(dealer).toBeTruthy();
    expect(dealer!.teamDamageRaw).toBeGreaterThanOrEqual(dealer!.damageRaw - 1);
  });

  it('providedBuffNames and teamBuffNames are arrays (never undefined)', () => {
    for (let t = 0; t < 50; t++) {
      const r = team(ALL_IDS[t % ALL_IDS.length], ALL_IDS[(t * 7) % ALL_IDS.length], ALL_IDS[(t * 13) % ALL_IDS.length]);
      for (const m of r.members) {
        expect(Array.isArray(m.teamBuffNames)).toBe(true);
        expect(Array.isArray(m.providedBuffNames)).toBe(true);
        expect(Array.isArray(m.teamBaseBuffNames)).toBe(true);
      }
    }
  });

  it('order score reflects positional rules (circulation)', () => {
    const r = team('sunbringer', 'roxy', 'robin');
    expect(r.orderScore).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(r.orderScore)).toBe(true);
  });

  it('mindscape monotonicity holds for every character in a fixed support team', () => {
    const failures: string[] = [];
    for (const id of ALL_IDS) {
      let prev = -Infinity;
      for (let m = 0; m <= 6; m++) {
        const r = computeSynergy(createAccount(), [
          preset('0', id, m),
          preset('1', 'astra', 0),
          preset('2', 'nicole', 0),
        ]);
        if (r.score < prev - 1e-9) failures.push(`${id}: mindscape ${m} score ${r.score} < prev ${prev}`);
        prev = Math.max(prev, r.score);
      }
    }
    expect(failures, failures.slice(0, 10).join('\n')).toHaveLength(0);
  });

  it('engine rank monotonicity: higher refinement never decreases team gain for a buffed dealer', () => {
    const failures: string[] = [];
    // characters with a team-buff engine in catalog of engineTeamBuffs? Use a few known ones.
    const cases: [string, string][] = [
      ['secillia', 'nekomata'],
      ['secillia', 'astra'],
    ];
    for (const [provider, dealer] of cases) {
      let prevGain = -Infinity;
      for (let r = 1; r <= 5; r++) {
        const p = preset('0', provider, 0);
        p.build.engineRank = r;
        const d = preset('1', dealer, 0);
        const third = preset('2', 'nicole', 0);
        const res = computeSynergy(createAccount(), [p, d, third]);
        const gain = res.teamGainPct;
        if (gain < prevGain - 1e-9) failures.push(`${provider} rank ${r}: gain ${gain} < prev ${prevGain}`);
        prevGain = Math.max(prevGain, gain);
      }
    }
    expect(failures, failures.slice(0, 10).join('\n')).toHaveLength(0);
  });

  it('all 2-member parties (with one empty slot) do not crash', () => {
    const failures: string[] = [];
    for (const a of ALL_IDS) {
      for (const b of ALL_IDS) {
        try {
          const r = computeSynergy(createAccount(), [preset('0', a), preset('1', b), null]);
          if (!Number.isFinite(r.score)) failures.push(`NaN: ${a}+${b}`);
          if (r.score < 0 || r.score > 100) failures.push(`range: ${a}+${b}=${r.score}`);
        } catch (e) {
          failures.push(`throw: ${a}+${b}: ${(e as Error).message}`);
        }
      }
    }
    expect(failures, failures.slice(0, 10).join('\n')).toHaveLength(0);
  });

  it('score equals clamped sum of components (within rounding)', () => {
    const r = team('sunbringer', 'roxy', 'robin');
    const sum =
      r.abilityScore + r.buffScore + r.mindscapeBuffScore + r.potentialBuffScore +
      r.overlapScore + r.orderScore + r.roleScore + r.damageScore;
    const clamped = Math.max(0, Math.min(100, sum));
    expect(r.score).toBe(clamped);
  });

  it('team buff gain is non-negative for many buffed teams', () => {
    const failures: string[] = [];
    const combos = [
      ['nekomata','astra','qingyi'],
      ['miyabi','yanagi','soukaku'],
      ['sunbringer','roxy','robin'],
      ['yixuan','dialyn','lucia'],
      ['grace','yanagi','billy'],
      ['ellen','astra','nicole'],
      ['miyabi','burnice','astra'],
    ];
    for (const c of combos) {
      const r = team(...c);
      if (r.teamGainPct < -1e-9) failures.push(`${c.join('+')}: gain ${r.teamGainPct}`);
      for (const m of r.members) {
        if (m.damageRaw > 0 && m.teamDamageRaw + 1e-6 < m.damageRaw) {
          failures.push(`${c.join('+')} ${m.characterName}: teamDamage ${m.teamDamageRaw} < raw ${m.damageRaw}`);
        }
      }
    }
    expect(failures, failures.slice(0, 10).join('\n')).toHaveLength(0);
  });

  it('positional circulation: 3-slot wraparound produces finite order score for all positional characters', () => {
    const failures: string[] = [];
    for (const id of ALL_IDS) {
      // place character in each slot with two generic teammates
      for (let slot = 0; slot < 3; slot++) {
        const arr: (AccountPreset | null)[] = [preset('a','nekomata'), preset('b','astra'), preset('c','nicole')];
        arr[slot] = preset(String(slot), id);
        const r = computeSynergy(createAccount(), arr);
        if (!Number.isFinite(r.orderScore)) failures.push(`${id} slot ${slot}: orderScore NaN`);
      }
    }
    expect(failures, failures.slice(0, 10).join('\n')).toHaveLength(0);
  });

  it('damage score increases with better dealer stats (mindscape up)', () => {
    const base = team('nekomata', 'astra', 'qingyi');
    const up = computeSynergy(createAccount(), [preset('0', 'nekomata', 6), preset('1', 'astra', 6), preset('2', 'qingyi', 6)]);
    expect(up.damageScore).toBeGreaterThanOrEqual(base.damageScore);
  });
});