import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_KEY, createAccount, saveAccount, saveSettings } from './account';

function makeStorage(options: { failWrites?: boolean; initial?: Record<string, string> } = {}) {
  const data = new Map<string, string>(Object.entries(options.initial ?? {}));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (options.failWrites) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    clear: () => data.clear(),
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    get length() {
      return data.size;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('저장 실패 처리', () => {
  it('저장에 성공하면 true를 돌려주고 값을 보관한다', () => {
    const storage = makeStorage();
    vi.stubGlobal('localStorage', storage);
    const account = createAccount();
    expect(saveAccount(account)).toBe(true);
    expect(JSON.parse(storage.getItem(ACCOUNT_KEY) ?? '{}').draft.characterId).toBe(account.draft.characterId);
  });

  it('저장 공간이 가득 차면 예외 대신 false를 돌려준다', () => {
    vi.stubGlobal('localStorage', makeStorage({ failWrites: true }));
    expect(() => saveAccount(createAccount())).not.toThrow();
    expect(saveAccount(createAccount())).toBe(false);
  });

  it('설정 저장이 실패해도 예외를 던지지 않고 false를 돌려준다', () => {
    vi.stubGlobal('localStorage', makeStorage({ failWrites: true }));
    expect(saveSettings(createAccount().settings)).toBe(false);
  });

  it('설정 저장 시 기존 계정의 프리셋은 유지한다', () => {
    const storage = makeStorage();
    vi.stubGlobal('localStorage', storage);
    const account = createAccount();
    account.presets = [
      {
        id: 'p1',
        name: '테스트',
        characterId: 'anby',
        build: account.draft,
        valid: account.valid,
        goals: account.goals,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    expect(saveAccount(account)).toBe(true);
    expect(saveSettings({ ...account.settings, decimals: 2 })).toBe(true);
    const saved = JSON.parse(storage.getItem(ACCOUNT_KEY) ?? '{}');
    expect(saved.presets).toHaveLength(1);
    expect(saved.settings.decimals).toBe(2);
  });
});
