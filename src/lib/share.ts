// 프리셋·파티를 텍스트 공유 코드로 주고받는다.
// 코드는 'DISKI-SHARE-1.' 접두사 + UTF-8 JSON의 base64url 인코딩이다.

import { characterById, newId, normalizeAccount, type Account, type AccountPreset } from './account';
import type { Party } from './types';

const PREFIX = 'DISKI-SHARE-1.';

export interface SharedPreset {
  name: string;
  characterId: string;
  build: AccountPreset['build'];
  valid: AccountPreset['valid'];
  goals: AccountPreset['goals'];
}

export interface PresetSharePayload {
  app: 'diski-share';
  version: 1;
  type: 'preset';
  preset: SharedPreset;
}

export interface PartySharePayload {
  app: 'diski-share';
  version: 1;
  type: 'party';
  party: {
    name: string;
    /** 1~3번 자리. 빈 자리는 null. */
    members: (SharedPreset | null)[];
  };
}

export type SharePayload = PresetSharePayload | PartySharePayload;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(text: string): Uint8Array {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodePayload(payload: SharePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return `${PREFIX}${bytesToBase64Url(bytes)}`;
}

function toSharedPreset(preset: AccountPreset): SharedPreset {
  return {
    name: preset.name,
    characterId: preset.characterId,
    build: preset.build,
    valid: preset.valid,
    goals: preset.goals,
  };
}

function validSharedPreset(raw: unknown): raw is SharedPreset {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Partial<SharedPreset>;
  return typeof r.characterId === 'string' && !!r.characterId && !!r.build && typeof r.build === 'object';
}

export function decodeShareToken(raw: string): SharePayload {
  const compact = (raw ?? '').replace(/\s+/g, '');
  if (!compact) throw new Error('공유 코드를 붙여 넣으세요.');
  if (!compact.startsWith(PREFIX)) throw new Error('Diski 공유 코드가 아닙니다.');
  let parsed: unknown;
  try {
    const bytes = base64UrlToBytes(compact.slice(PREFIX.length));
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('공유 코드를 읽지 못했습니다. 코드가 잘렸는지 확인하세요.');
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('공유 코드를 읽지 못했습니다.');
  const obj = parsed as Partial<SharePayload>;
  if (obj.app !== 'diski-share' || obj.version !== 1) {
    throw new Error('지원하지 않는 공유 코드 버전입니다.');
  }
  if (obj.type === 'preset') {
    const preset = (obj as Partial<PresetSharePayload>).preset;
    if (!validSharedPreset(preset)) throw new Error('프리셋 공유 코드가 올바르지 않습니다.');
    return { app: 'diski-share', version: 1, type: 'preset', preset };
  }
  if (obj.type === 'party') {
    const party = (obj as Partial<PartySharePayload>).party;
    if (!party || typeof party !== 'object' || !Array.isArray(party.members)) {
      throw new Error('파티 공유 코드가 올바르지 않습니다.');
    }
    const members = [0, 1, 2].map((i) => {
      const member = party.members[i];
      return member && validSharedPreset(member) ? member : null;
    });
    if (members.every((m) => !m)) throw new Error('파티 공유 코드에 가져올 멤버가 없습니다.');
    return {
      app: 'diski-share',
      version: 1,
      type: 'party',
      party: { name: typeof party.name === 'string' ? party.name : '공유 파티', members },
    };
  }
  throw new Error('알 수 없는 공유 코드 형식입니다.');
}

export function createPresetShareToken(preset: AccountPreset): string {
  return encodePayload({
    app: 'diski-share',
    version: 1,
    type: 'preset',
    preset: toSharedPreset(preset),
  });
}

export function createPartyShareToken(account: Account, party: Party): string {
  const members = [0, 1, 2].map((i) => {
    const id = party.presetIds[i];
    const preset = id ? account.presets.find((p) => p.id === id) : undefined;
    return preset ? toSharedPreset(preset) : null;
  });
  if (members.every((m) => !m)) throw new Error('공유할 멤버가 없는 파티입니다.');
  return encodePayload({
    app: 'diski-share',
    version: 1,
    type: 'party',
    party: { name: party.name, members },
  });
}

function limitName(name: string, max = 40): string {
  const text = name.trim().slice(0, max);
  return text || '이름 없음';
}

function uniqueName(base: string, used: Set<string>): string {
  const clean = limitName(base);
  if (!used.has(clean)) return clean;
  let index = 2;
  for (;;) {
    const suffix = ` ${index}`;
    const candidate = `${clean.slice(0, 40 - suffix.length)}${suffix}`;
    if (!used.has(candidate)) return candidate;
    index += 1;
  }
}

/** 공유 코드에서 프리셋 하나를 새 id·새 이름으로 추가한다. 기존 데이터는 유지한다. */
export function importPresetShareToken(
  account: Account,
  token: string,
): { account: Account; preset: AccountPreset } {
  const payload = decodeShareToken(token);
  if (payload.type !== 'preset') throw new Error('파티 공유 코드입니다. 파티 화면에서 가져오세요.');
  const now = Date.now();
  const used = new Set(account.presets.map((p) => p.name));
  const name = uniqueName(payload.preset.name || characterById(payload.preset.characterId)?.name || '공유 프리셋', used);
  const raw = {
    id: newId('preset'),
    name,
    characterId: payload.preset.characterId,
    build: payload.preset.build,
    valid: payload.preset.valid,
    goals: payload.preset.goals,
    createdAt: now,
    updatedAt: now,
  };
  const normalized = normalizeAccount({ presets: [raw] }).presets[0];
  if (!normalized) throw new Error('프리셋 데이터를 읽지 못했습니다. 다른 코드인지 확인하세요.');
  return {
    account: { ...account, presets: [...account.presets, normalized] },
    preset: normalized,
  };
}

/** 공유 코드에서 파티와 멤버 프리셋을 새 id로 함께 추가한다. */
export function importPartyShareToken(
  account: Account,
  token: string,
): { account: Account; party: Party; presets: AccountPreset[] } {
  const payload = decodeShareToken(token);
  if (payload.type !== 'party') throw new Error('프리셋 공유 코드입니다. 프리셋 화면에서 가져오세요.');
  const now = Date.now();
  const usedPresetNames = new Set(account.presets.map((p) => p.name));
  const rawMembers: { slot: number; id: string; raw: Record<string, unknown> }[] = [];
  payload.party.members.forEach((member, slot) => {
    if (!member) return;
    const id = newId('preset');
    const name = uniqueName(
      member.name || characterById(member.characterId)?.name || '공유 프리셋',
      usedPresetNames,
    );
    usedPresetNames.add(name);
    rawMembers.push({
      slot,
      id,
      raw: {
        id,
        name,
        characterId: member.characterId,
        build: member.build,
        valid: member.valid,
        goals: member.goals,
        createdAt: now,
        updatedAt: now,
      },
    });
  });
  if (rawMembers.length === 0) throw new Error('파티 공유 코드에 가져올 멤버가 없습니다.');
  const normalizedPresets = normalizeAccount({ presets: rawMembers.map((m) => m.raw) }).presets;
  const byId = new Map(normalizedPresets.map((p) => [p.id, p]));
  const presetIds: (string | null)[] = [0, 1, 2].map((slot) => {
    const raw = rawMembers.find((m) => m.slot === slot);
    return raw ? byId.get(raw.id)?.id ?? null : null;
  });
  if (!presetIds.some(Boolean)) throw new Error('파티의 프리셋 데이터를 읽지 못했습니다.');
  const usedPartyNames = new Set(account.parties.map((p) => p.name));
  const partyRaw = {
    id: newId('party'),
    name: uniqueName(payload.party.name || '공유 파티', usedPartyNames),
    presetIds,
    createdAt: now,
    updatedAt: now,
  };
  const party = normalizeAccount({ parties: [partyRaw] }).parties[0];
  if (!party) throw new Error('파티 데이터를 읽지 못했습니다.');
  return {
    account: {
      ...account,
      presets: [...account.presets, ...normalizedPresets],
      parties: [...account.parties, party],
    },
    party,
    presets: normalizedPresets,
  };
}
