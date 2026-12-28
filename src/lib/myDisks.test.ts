import { describe, expect, it } from 'vitest';
import { diskKey, myDiskIssue, removeMyDisk, saveMyDisk, setMyDiskValid, updateMyDisk } from './myDisks';
import type { DiskState } from './types';

const makeDisk = (over: Partial<DiskState> = {}): DiskState => ({
  slot: 2,
  setId: 'woodpecker',
  mainStat: 'atkPct',
  level: 15,
  initialLines: 4,
  substats: [
    { id: 'critRate', rolls: 2 },
    { id: 'critDmg', rolls: 1 },
    { id: 'atkPct', rolls: 1 },
    { id: 'atkFlat', rolls: 1 },
  ],
  ...over,
});

describe('myDiskIssue', () => {
  it('+15, 세트, 부옵션 4개면 통과한다', () => {
    expect(myDiskIssue(makeDisk())).toBeNull();
  });

  it('레벨이 15가 아니면 거절한다', () => {
    expect(myDiskIssue(makeDisk({ level: 12 }))).toContain('15');
  });

  it('세트가 없으면 거절한다', () => {
    expect(myDiskIssue(makeDisk({ setId: null }))).toContain('세트');
  });
});

describe('saveMyDisk', () => {
  it('새 디스크를 목록에 넣는다', () => {
    const list: any[] = [];
    const result = saveMyDisk(list, makeDisk());
    expect(result.ok).toBe(true);
    expect(list).toHaveLength(1);
    if (result.ok) expect(result.duplicate).toBe(false);
  });

  it('같은 디스크는 중복으로 알려 주고 늘리지 않는다', () => {
    const list: any[] = [];
    const first = saveMyDisk(list, makeDisk());
    const second = saveMyDisk(list, makeDisk());
    expect(list).toHaveLength(1);
    expect(second.ok && second.duplicate).toBe(true);
    if (first.ok && second.ok) expect(second.id).toBe(first.id);
  });

  it('규칙을 못 지키면 저장하지 않는다', () => {
    const list: any[] = [];
    const result = saveMyDisk(list, makeDisk({ setId: null }));
    expect(result.ok).toBe(false);
    expect(list).toHaveLength(0);
  });

  it('디스크별 유효 옵션을 저장하고 비울 수 있다', () => {
    const list: any[] = [];
    const result = saveMyDisk(list, makeDisk(), { valid: ['critRate', 'critDmg', 'critRate' as never] });
    expect(result.ok).toBe(true);
    expect(list[0].valid).toEqual(['critRate', 'critDmg']);
    const cleared = setMyDiskValid(list, list[0].id, []);
    expect(cleared[0].valid).toBeUndefined();
  });
});

describe('updateMyDisk / removeMyDisk', () => {
  const base = saveMyDisk([], makeDisk());

  it('id와 생성 시각을 유지한 채 값을 바꾼다', () => {
    const list: any[] =
      base.ok
        ? [
            {
              id: base.id,
              name: null,
              ...makeDisk(),
              source: 'manual',
              createdAt: 123,
            },
          ]
        : [];
    const next = updateMyDisk(list, list[0].id, makeDisk({ substats: [{ id: 'critRate', rolls: 5 }] }));
    expect(next[0].id).toBe(list[0].id);
    expect(next[0].createdAt).toBe(123);
    expect(next[0].substats).toEqual([{ id: 'critRate', rolls: 5 }]);
  });

  it('다른 디스크와 같은 값으로는 수정하지 않는다', () => {
    const list: any[] = [];
    const first = saveMyDisk(list, makeDisk());
    const second = saveMyDisk(list, makeDisk({ substats: [{ id: 'critRate', rolls: 0 }, ...makeDisk().substats.slice(1)] }));
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    const before = JSON.stringify(list);
    const next = updateMyDisk(list, second.id, makeDisk());
    expect(JSON.stringify(next)).toBe(before);
    const changed = updateMyDisk(list, second.id, makeDisk({ substats: [{ id: 'critRate', rolls: 3 }, ...makeDisk().substats.slice(1)] }));
    expect(changed[1].substats[0].rolls).toBe(3);
  });

  it('지우면 목록에서 빠진다', () => {
    const list = [{ id: 'a' }, { id: 'b' }] as any[];
    expect(removeMyDisk(list, 'a').map((d) => d.id)).toEqual(['b']);
  });
});

describe('diskKey', () => {
  it('부옵션 순서가 달라도 같은 키다', () => {
    const a = makeDisk();
    const b = makeDisk({ substats: [...a.substats].reverse() });
    expect(diskKey(a as any)).toBe(diskKey(b as any));
  });

  it('강화 횟수가 다르면 다른 키다', () => {
    const a = makeDisk();
    const b = makeDisk({
      substats: [{ id: 'critRate', rolls: 3 }, ...a.substats.slice(1)],
    });
    expect(diskKey(a as any)).not.toBe(diskKey(b as any));
  });
});
