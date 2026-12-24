import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTER_CATALOG } from './catalog';
import {
  getGuideCatalog,
  parseGuideMains,
  parseGuideTargets,
  parseRawGuide,
  refreshGuideCatalog,
  resetGuideCatalogForTests,
} from './guideCatalog';

afterEach(() => {
  vi.unstubAllGlobals();
  resetGuideCatalogForTests();
});

describe('guide targets', () => {
  it('미야비 목표에서 공격력과 치확/치피를 뽑는다', () => {
    const targets = parseGuideTargets(
      '공 2900\n(456 치관공)\n공 3400\n(456 공관공)',
      '87 / 120\n(명전, 치관공)\n68 / 120\n(2돌, 공관공)',
    );
    expect(targets.map((t) => [t.stat, t.value])).toEqual([
      ['atk', 3400],
      ['critRate', 68],
      ['critDmg', 120],
    ]);
  });

  it('범위 목표는 아래쪽 숫자를 쓰고, 체력·방어력·이상 수치도 읽는다', () => {
    expect(parseGuideTargets('공 3950~4000\n이상마 420', '')).toEqual([
      { stat: 'atk', value: 3950, label: '공격력', unit: '' },
      { stat: 'anomalyProficiency', value: 420, label: '이상 마스터리', unit: '' },
    ]);
    expect(parseGuideTargets('방어력 2500\n(전용 엔진)', '128(전엔)\n148(패스)')).toEqual([
      { stat: 'def', value: 2500, label: '방어력', unit: '' },
      { stat: 'critRate', value: 128, label: '치명타 확률', unit: '%' },
    ]);
    expect(parseGuideTargets('체력 18000', '68 / 130')).toEqual([
      { stat: 'hp', value: 18000, label: 'HP', unit: '' },
      { stat: 'critRate', value: 68, label: '치명타 확률', unit: '%' },
      { stat: 'critDmg', value: 130, label: '치명타 피해', unit: '%' },
    ]);
  });

  it('치명타 수치가 하나뿐이거나 치피가 없어도 읽는다', () => {
    expect(parseGuideTargets('', '치확 76\n(전엔 기준)')).toEqual([
      { stat: 'critRate', value: 76, label: '치명타 확률', unit: '%' },
    ]);
    expect(parseGuideTargets('방 2350', '128 / -')).toEqual([
      { stat: 'def', value: 2350, label: '방어력', unit: '' },
      { stat: 'critRate', value: 128, label: '치명타 확률', unit: '%' },
    ]);
  });
});

describe('guide parse', () => {
  it('주옵션 문장을 슬롯에 맞는 주옵션 id로 바꾼다', () => {
    const mains = parseGuideMains([
      '치명타 확률\n공격력',
      '얼음 피해(비전엔)\n관통률\n공격력',
      '이상 장악력\n공격력\n(w/미야비)',
    ]);
    expect(mains[4]).toEqual(['critRate', 'atkPct']);
    expect(mains[5]).toEqual(['dmgIce', 'penRate', 'atkPct']);
    expect(mains[6]).toEqual(['anomalyProficiencyPct', 'atkPct']);
  });

  it('내장 스냅샷에 이잘키 추천 세트와 목표가 들어 있다', () => {
    const catalog = getGuideCatalog();
    expect(catalog.source).toBe('embedded');
    const sunbringer = catalog.guides.sunbringer;
    expect(sunbringer.four).toContain('별의 비석');
    expect(sunbringer.two).toContain('가시 돋친 장미');
    expect(sunbringer.targets.map((t) => [t.stat, t.value])).toEqual([
      ['def', 2500],
      ['critRate', 128],
    ]);
    const miyabi = catalog.guides.miyabi;
    expect(miyabi.four).toEqual(['나뭇가지 검의 노래']);
    expect(miyabi.two).toContain('딱따구리 일렉트로');
    expect(miyabi.targets.map((t) => [t.stat, t.value])).toEqual([
      ['atk', 3400],
      ['critRate', 68],
      ['critDmg', 120],
    ]);
    expect(miyabi.validSubstats).toContain('critRate');
    expect(miyabi.validSubstats).toContain('critDmg');
  });

  it('알 수 없는 세트 이름은 버린다', () => {
    const guide = parseRawGuide({
      id: 'x',
      name: '테스트',
      className: '강공',
      four: ['별의 비석', '없는 세트'],
      two: ['딱따구리 일렉트로'],
      main: ['', '', ''],
      primary: '',
      crit: '',
    });
    expect(guide.four).toEqual(['별의 비석']);
  });
});

describe('online refresh', () => {
  it('공개 목록을 받아 캐릭터 id로 맞추고 캐시에 저장한다', async () => {
    const rows = CHARACTER_CATALOG.slice(0, 25).map((c) => ({
      character_name_ko: c.name,
      character_slug: c.id,
      character_aliases: c.aliases ?? [],
      character_class_name: c.role,
      build_main_stats: { slot4: '치명타 확률\n공격력', slot5: '얼음 피해', slot6: '공격력' },
      build_metadata: { disc4Raw: ['별의 비석'], disc2Raw: ['딱따구리 일렉트로', '가시 돋친 장미'] },
      targets: [{ stats: { primary: '공 3000', crit: '80 / 120' }, notes: '메모' }],
      build_sub_stats: { values: ['치확', '치피', '공격력%'] },
      build_notes: '',
    }));
    // S. 빌리처럼 별칭이 없는 슬러그도 같은 id로 남는다.
    rows.push({
      ...rows[0],
      character_name_ko: 'S. 빌리',
      character_slug: 's-billy',
      character_aliases: [],
    });
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, String(value)); },
      removeItem: (key: string) => { store.delete(key); },
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => rows,
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await refreshGuideCatalog();
    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const catalog = getGuideCatalog();
    expect(catalog.source).toBe('online');
    const miyabi = catalog.guides.miyabi;
    expect(miyabi.targets.map((t) => [t.stat, t.value])).toEqual([
      ['atk', 3000],
      ['critRate', 80],
      ['critDmg', 120],
    ]);
    expect(miyabi.two).toEqual(['딱따구리 일렉트로', '가시 돋친 장미']);
    expect(catalog.guides['starlight-billy']).toBeTruthy();
    expect(store.get('diski.guideCatalog.v1')).toContain('"version":1');
  });

  it('인터넷이 없으면 실패를 돌려주고 내장 스냅샷을 유지한다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await refreshGuideCatalog();
    expect(result.ok).toBe(false);
    expect(getGuideCatalog().source).toBe('embedded');
    expect(getGuideCatalog().guides.miyabi.four.length).toBeGreaterThan(0);
  });
});
