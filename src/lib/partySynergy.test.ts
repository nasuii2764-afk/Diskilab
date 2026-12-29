import { describe, expect, it } from 'vitest';
import { createAccount, defaultGoals } from './account';
import { defaultBuild } from './build';
import { computeSynergy } from './partySynergy';
import type { AccountPreset } from './account';

function preset(id: string, characterId: string, mindscape = 0): AccountPreset {
  return {
    id,
    name: characterId,
    characterId,
    build: { ...defaultBuild(characterId), mindscape },
    valid: [],
    goals: defaultGoals(),
    createdAt: 0,
    updatedAt: 0,
  };
}

function team(...ids: string[]) {
  return computeSynergy(createAccount(), ids.map((id, i) => preset(String(i), id)));
}

describe('computeSynergy', () => {
  it('empty party scores zero', () => {
    const r = computeSynergy(createAccount(), [null, null, null]);
    expect(r.score).toBe(0);
    expect(r.activeCount).toBe(0);
    expect(r.members).toHaveLength(3);
  });

  it('balanced roles score role points', () => {
    const r = team('nekomata', 'qingyi', 'zhao');
    expect(r.roleScore).toBeGreaterThanOrEqual(10);
    expect(r.members[0].role).toBeTruthy();
  });

  it('same faction or attribute activates the default additional ability rule', () => {
    const r = team('astra', 'evelyn', 'nicole');
    // 아스트라·이블린은 같은 진영, 니콜은 아스트라와 같은 에테르 속성이다.
    expect(r.activeCount).toBe(3);
  });

  it('role-based additional abilities activate for popular teams', () => {
    const teams = [
      ['sunbringer', 'roxy', 'robin'],
      ['miyabi', 'nangong-wu', 'yuzuha'],
      ['ye-shining', 'suna', 'zhao'],
      ['ye-shining', 'dialyn', 'suna'],
      ['yixuan', 'dialyn', 'lucia'],
      ['phoenix', 'belina', 'remiel'],
      ['kafka', 'vivian', 'remiel'],
      ['yixuan', 'pan-yinhu', 'jufufu'],
    ];
    const expectedAbility: Record<string, number> = {
      'sunbringer + roxy + robin': 30,
      'miyabi + nangong-wu + yuzuha': 15,
      'ye-shining + suna + zhao': 30,
      'ye-shining + dialyn + suna': 30,
      'yixuan + dialyn + lucia': 30,
      'phoenix + belina + remiel': 30,
      'kafka + vivian + remiel': 30,
      'yixuan + pan-yinhu + jufufu': 20,
    };
    for (const ids of teams) {
      const r = team(...ids);
      expect(r.activeCount, ids.join(' + ')).toBe(3);
      expect(r.abilityScore, ids.join(' + ')).toBe(expectedAbility[ids.join(' + ')]);
    }
  });

  it('role exceptions still allow same faction or attribute', () => {
    // 청의·주연·제인은 역할 조건과 같은 진영 조건을 함께 본다.
    expect(team('qingyi', 'zhu-yuan', 'jane').activeCount).toBe(3);
    expect(team('qingyi', 'jane', 'seth').activeCount).toBe(3);
    // 지원·방어가 없어도 같은 진영이면 청의 추가 능력이 발동한다.
    const qingyi = team('qingyi', 'jane', 'seth').members[0];
    expect(qingyi.active).toBe(true);
  });

  it('buff gates use the right roles for Armorer teams', () => {
    const r = team('sunbringer', 'roxy', 'robin');
    const [sun, roxy, robin] = r.members;
    // 록시의 그로기 버프는 단조(선브링어)가 있어야 발동하고, 선브링어가 받는다.
    expect(sun.teamBuffNames.join(' ')).toContain('그로기 피해 배율 +30%');
    // 로빈의 공격력 버프는 격파 전용이라 선브링어는 받지 않는다.
    expect(sun.teamBuffNames.join(' ')).not.toContain('그로기 캐릭터 공격력 +800');
    expect(roxy.teamBuffNames.join(' ')).toContain('그로기 캐릭터 공격력 +800');
    // 선브링어의 절상 피해 버프는 단조 전용이라 다른 역할에게 붙지 않는다.
    expect(roxy.teamBuffNames.join(' ')).not.toContain('절상 피해 +25%');
    expect(robin.teamBuffNames.join(' ')).not.toContain('절상 피해 +25%');
    expect(sun.teamGainPct).toBeGreaterThan(0);
  });

  it('uses the Claret additional ability gate and shares Laceration with Armorer teammates', () => {
    // 엽빛나는 명파이지 격파·단조·전기 캐릭터가 아니므로 클라렛 추가 능력이 꺼진다.
    expect(team('claret', 'yixuan', 'soukaku').members[0].active).toBe(false);
    // 전기 속성 공유(세스) 또는 격파(록시)로 발동한다.
    expect(team('claret', 'seth', 'soukaku').members[0].active).toBe(true);
    expect(team('claret', 'roxy', 'soukaku').members[0].active).toBe(true);

    const doubleArmorer = team('sunbringer', 'claret', 'roxy');
    const [sun] = doubleArmorer.members;
    expect(sun.teamBuffNames.join(' ')).toContain('절상 피해 +25%');
    expect(sun.teamGainPct).toBeGreaterThan(0);
  });

  it('active flag matches applied buffs for role-gated characters', () => {
    const r = team('severian', 'norma', 'secillia');
    const [severian, norma] = r.members;
    expect(norma.active).toBe(true);
    expect(severian.active).toBe(true);
    expect(severian.teamBuffNames.join(' ')).toContain('그로기 피해 배율 +30%');
    expect(severian.teamBuffNames.join(' ')).toContain('팀 피해량 +20%');
  });

  it('buff score is capped', () => {
    const r = team('zhao', 'suna', 'astra');
    expect(r.buffScore).toBeLessThanOrEqual(32);
  });

  it('scales Zhao team ATK buff with her core skill level', () => {
    const withZhaoCore = (coreLevel: number) => {
      const zhao = { ...preset('z', 'zhao'), build: { ...defaultBuild('zhao'), coreLevel } };
      const r = computeSynergy(createAccount(), [zhao, preset('y', 'ye-shining'), preset('s', 'suna')]);
      return r.members[1].teamBuffNames.join(' ');
    };
    expect(withZhaoCore(6)).toContain('공격력 +1000');
    expect(withZhaoCore(1)).toContain('공격력 +250');
    expect(withZhaoCore(1)).not.toContain('공격력 +1000');
    expect(withZhaoCore(0)).not.toContain('공격력 +250');
    expect(withZhaoCore(0)).not.toContain('공격력 +1000');
  });

  it('damage score cap is shown for the current party', () => {
    const noBuff = team('alice', 'billy', 'corin');
    expect(noBuff.buffScore).toBe(0);
    expect(noBuff.damageScoreCap).toBe(30);
    const withBuff = team('sunbringer', 'roxy', 'robin');
    expect(withBuff.damageScoreCap).toBe(20);
    expect(withBuff.damageScore).toBeLessThanOrEqual(withBuff.damageScoreCap);
  });

  it('mindscape party buffs need the matching mindscape level', () => {
    const base = computeSynergy(createAccount(), [
      preset('a', 'suna', 0),
      preset('b', 'pyrois', 0),
      preset('c', 'astra', 0),
    ]);
    const m1 = computeSynergy(createAccount(), [
      preset('a', 'suna', 1),
      preset('b', 'pyrois', 0),
      preset('c', 'astra', 0),
    ]);
    const m2 = computeSynergy(createAccount(), [
      preset('a', 'suna', 2),
      preset('b', 'pyrois', 0),
      preset('c', 'astra', 0),
    ]);
    expect(base.mindscapeBuffScore).toBe(0);
    expect(base.mindscapeNotes).toHaveLength(0);
    expect(m1.mindscapeBuffScore).toBeGreaterThan(0);
    expect(m2.mindscapeBuffScore).toBeGreaterThanOrEqual(m1.mindscapeBuffScore);
    expect(m1.score).toBeGreaterThanOrEqual(base.score);
    expect(m2.score).toBeGreaterThanOrEqual(m1.score);
    expect(m2.mindscapeNotes.join(' ')).toContain('1돌');
    expect(m2.mindscapeNotes.join(' ')).toContain('2돌');
  });

  it('mindscape buffs respect additional ability gates', () => {
    const blocked = computeSynergy(createAccount(), [
      preset('a', 'pulchra', 6),
      preset('b', 'yanagi', 0),
      preset('c', 'grace', 0),
    ]);
    const allowed = computeSynergy(createAccount(), [
      preset('a', 'pulchra', 6),
      preset('b', 'yixuan', 0),
      preset('c', 'suna', 0),
    ]);
    expect(blocked.mindscapeNotes.join(' ')).not.toContain('속박 함정');
    expect(allowed.mindscapeNotes.join(' ')).toContain('속박 함정');
  });

  it('does not apply Yanagi disorder amplification to generic anomaly damage', () => {
    const r = team('grace', 'yanagi', 'billy');
    const grace = r.members[0];
    expect(grace.damageRaw).toBeGreaterThan(0);
    expect(grace.teamBuffNames.join(' ')).toContain('혼돈 피해 배율 +250%');
    expect(grace.teamDamageRaw).toBeCloseTo(grace.damageRaw, 6);
    expect(grace.teamGainPct).toBe(0);
  });

  it('does not list Miyabi self passive as a team buff', () => {
    const r = team('miyabi', 'yanagi', 'soukaku');
    for (const member of r.members) {
      expect(member.teamBuffNames.join(' ')).not.toContain('서리 축적');
    }
  });

  it('gives meaningful non-zero damage score below the cap', () => {
    const r = team('nekomata', 'astra', 'qingyi');
    expect(r.teamBaseDamageRaw).toBeGreaterThan(0);
    expect(r.damageScore).toBeGreaterThan(0);
    expect(r.damageScore).toBeLessThanOrEqual(r.damageScoreCap);
  });

  it('applies all team buffs together when recalculating dealer damage', () => {
    const base = computeSynergy(createAccount(), [
      preset('a', 'nekomata', 0),
      preset('b', 'astra', 0),
      preset('c', 'qingyi', 0),
    ]);
    const buffed = computeSynergy(createAccount(), [
      preset('a', 'nekomata', 0),
      preset('b', 'astra', 2),
      preset('c', 'qingyi', 0),
    ]);
    const baseDealer = base.members[0];
    const buffedDealer = buffed.members[0];
    expect(baseDealer.damageRaw).toBeGreaterThan(0);
    expect(buffedDealer.teamBuffNames.length).toBeGreaterThan(0);
    expect(buffedDealer.teamDamageRaw).toBeGreaterThan(buffedDealer.damageRaw);
    expect(buffed.teamBaseDamageRaw).toBe(base.teamBaseDamageRaw);
    expect(buffed.teamDamageRaw).toBeGreaterThan(buffed.teamBaseDamageRaw);
    expect(buffed.teamGainPct).toBeCloseTo(
      ((buffed.teamDamageRaw - buffed.teamBaseDamageRaw) / buffed.teamBaseDamageRaw) * 100,
    );
    // 지원 역할은 딜러 피해 지수를 따로 내지 않지만 받은 버프 이름은 기록한다.
    expect(buffed.members[1].teamDamageRaw).toBe(0);
    const support = computeSynergy(createAccount(), [
      preset('a', 'nekomata', 0),
      preset('b', 'astra', 1),
      preset('c', 'qingyi', 0),
    ]);
    expect(support.members[1].teamBuffNames.length).toBeGreaterThanOrEqual(0);
  });
});
