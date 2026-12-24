import { describe, expect, it } from 'vitest';
import { createAccount, defaultGoals, newId, type AccountPreset } from './account';
import { defaultBuild } from './build';
import {
  createPartyShareToken,
  createPresetShareToken,
  decodeShareToken,
  importPartyShareToken,
  importPresetShareToken,
} from './share';
import type { Party } from './types';

function preset(id: string, name: string, characterId: string): AccountPreset {
  return {
    id,
    name,
    characterId,
    build: { ...defaultBuild(characterId), mindscape: 2 },
    valid: ['critRate', 'critDmg', 'atkPct'],
    goals: defaultGoals(),
    createdAt: 1,
    updatedAt: 1,
  };
}

describe('share codes', () => {
  it('round-trips a preset and gives it a fresh id and unique name', () => {
    const account = createAccount();
    const original = preset('preset-a', '메인 딜러', 'nekomata');
    account.presets.push(original);
    const token = createPresetShareToken(original);
    expect(token.startsWith('DISKI-SHARE-1.')).toBe(true);
    const decoded = decodeShareToken(token);
    expect(decoded.type).toBe('preset');

    const fresh = importPresetShareToken(createAccount(), token);
    expect(fresh.preset.id).not.toBe(original.id);
    expect(fresh.preset.name).toBe('메인 딜러');
    expect(fresh.account.presets).toHaveLength(1);
    expect(fresh.preset.build.mindscape).toBe(2);

    const imported = importPresetShareToken(account, token);
    expect(imported.preset.id).not.toBe(original.id);
    expect(imported.preset.name).toBe('메인 딜러 2');
    expect(imported.account.presets).toHaveLength(2);

    const again = importPresetShareToken(imported.account, token);
    expect(again.preset.name).toBe('메인 딜러 3');
    expect(again.account.presets).toHaveLength(3);
  });

  it('round-trips a party with its member presets and keeps slots', () => {
    const account = createAccount();
    const a = preset('p-a', '딜러', 'nekomata');
    const b = preset('p-b', '서포터', 'astra');
    account.presets.push(a, b);
    const party: Party = {
      id: 'party-a',
      name: '메인 파티',
      presetIds: [a.id, null, b.id],
      createdAt: 1,
      updatedAt: 1,
    };
    account.parties.push(party);
    const token = createPartyShareToken(account, party);
    const decoded = decodeShareToken(token);
    expect(decoded.type).toBe('party');

    const target = createAccount();
    const imported = importPartyShareToken(target, token);
    expect(imported.presets).toHaveLength(2);
    expect(imported.party.name).toBe('메인 파티');
    expect(imported.party.presetIds[0]).toBeTruthy();
    expect(imported.party.presetIds[1]).toBeNull();
    expect(imported.party.presetIds[2]).toBeTruthy();
    expect(imported.party.presetIds[0]).not.toBe(a.id);
    expect(imported.account.parties).toHaveLength(1);
    expect(imported.account.presets).toHaveLength(2);
  });

  it('rejects broken or wrong-type codes with Korean messages', () => {
    expect(() => decodeShareToken('')).toThrow('공유 코드를 붙여 넣으세요.');
    expect(() => decodeShareToken('not-a-code')).toThrow('Diski 공유 코드가 아닙니다.');
    expect(() => decodeShareToken('DISKI-SHARE-1.@@@')).toThrow('공유 코드를 읽지 못했습니다');
    const account = createAccount();
    const p = preset('p', '프리셋', 'nekomata');
    const presetToken = createPresetShareToken(p);
    expect(() => importPartyShareToken(account, presetToken)).toThrow('프리셋 공유 코드입니다');
    expect(() => decodeShareToken(`${presetToken.slice(0, -4)}`)).toThrow();
  });

  it('keeps account data untouched when importing', () => {
    const account = createAccount();
    const originalId = newId('existing');
    account.parties.push({
      id: originalId,
      name: '기존 파티',
      presetIds: [null, null, null],
      createdAt: 1,
      updatedAt: 1,
    });
    const p = preset('p', '새 프리셋', 'astra');
    const imported = importPresetShareToken(account, createPresetShareToken(p));
    expect(imported.account.parties[0].id).toBe(originalId);
    expect(account.presets).toHaveLength(0);
  });
});
