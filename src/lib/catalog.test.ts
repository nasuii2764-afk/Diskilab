import { describe, expect, it } from 'vitest';
import { SET_TAGS } from './defs';
import {
  CHARACTER_CATALOG,
  SET_CATALOG,
  filterCharacters,
  filterSets,
  findCharacterByName,
  findSetByName,
  normalizeSearch,
} from './catalog';

describe('한국어 캐릭터·세트 카탈로그', () => {
  it('id와 표시 이름이 중복되지 않고 목록이 비어 있지 않다', () => {
    expect(CHARACTER_CATALOG.length).toBeGreaterThanOrEqual(30);
    expect(SET_CATALOG.length).toBeGreaterThanOrEqual(25);
    expect(new Set(CHARACTER_CATALOG.map((c) => c.id)).size).toBe(CHARACTER_CATALOG.length);
    expect(new Set(SET_CATALOG.map((s) => s.id)).size).toBe(SET_CATALOG.length);
    expect(new Set(CHARACTER_CATALOG.map((c) => normalizeSearch(c.name))).size).toBe(CHARACTER_CATALOG.length);
    expect(new Set(SET_CATALOG.map((s) => normalizeSearch(s.name))).size).toBe(SET_CATALOG.length);
  });

  it('캐릭터 이름·영문 별칭·괄호 표기를 검색할 수 있다', () => {
    expect(filterCharacters({ query: '미야비' }).map((c) => c.name)).toContain('호시미 미야비');
    expect(filterCharacters({ query: 'Miyabi' }).map((c) => c.name)).toContain('호시미 미야비');
    expect(filterCharacters({ query: '11호' }).map((c) => c.name)).toContain('「11호」');
    expect(filterCharacters({ query: '앤비' }).map((c) => c.name)).toContain('엔비');
    expect(filterCharacters({ query: 'Cecilia Lorei' }).map((c) => c.id)).toContain('secillia');
    expect(filterCharacters({ query: 'Velina Airgid' }).map((c) => c.id)).toContain('belina');
    expect(filterCharacters({ query: 'Remielle Dan' }).map((c) => c.id)).toContain('remiel');
    expect(filterCharacters({ query: 'Ye Shunguang' }).map((c) => c.id)).toContain('ye-shining');
    expect(filterCharacters({ query: 'Nangong Yu' }).map((c) => c.id)).toContain('nangong-wu');
    expect(filterCharacters({ query: 'Phoenix Reffaella' }).map((c) => c.id)).toContain('phoenix');
    expect(filterCharacters({ query: 'Promeia' }).map((c) => c.id)).toContain('promia');
    expect(CHARACTER_CATALOG.find((c) => c.id === 'secillia')?.beta).toBe(true);
  });

  it('속성·특기·진영 필터가 함께 적용된다', () => {
    const electricSupport = filterCharacters({ element: '전기', role: '지원' });
    expect(electricSupport.map((c) => c.name)).toEqual(['알렉산드리나 세바스티안']);
    const section6 = filterCharacters({ faction: '대공동 6과' });
    expect(section6.map((c) => c.name)).toEqual(['호시미 미야비', '아사바 하루마사', '츠키시로 야나기', '소우카쿠']);
    expect(filterCharacters({ query: '없는캐릭터' })).toHaveLength(0);
  });

  it('세트 이름·영문 별칭·태그 필터가 동작하고 태그는 기존 세트 태그 체계를 쓴다', () => {
    expect(filterSets({ query: '딱따구리' }).map((s) => s.name)).toEqual(['딱따구리 일렉트로']);
    expect(filterSets({ query: 'Woodpecker' }).map((s) => s.name)).toEqual(['딱따구리 일렉트로']);
    expect(filterSets({ tag: '치명' }).map((s) => s.name)).toContain('나뭇가지 검의 노래');
    expect(filterSets({ tag: '없는태그' })).toHaveLength(0);
    for (const s of SET_CATALOG) {
      expect(s.tags.length).toBeGreaterThan(0);
      expect(s.tags.every((t) => SET_TAGS.includes(t))).toBe(true);
    }
  });

  it('정확한 이름/별칭 조회는 카탈로그 항목을 찾고, 목록 밖 이름은 찾지 않는다', () => {
    expect(findCharacterByName('호시미 미야비')?.name).toBe('호시미 미야비');
    expect(findCharacterByName('펄크라')?.faction).toBe('칼리돈의 자손');
    expect(findCharacterByName('0호·엔비')?.faction).toBe('방위군·실버 소대');
    expect(findCharacterByName('커스텀 캐릭터')).toBeUndefined();
    expect(findSetByName('Puffer Electro')?.name).toBe('복어 일렉트로');
    expect(findSetByName('커스텀 세트')).toBeUndefined();
  });
});
