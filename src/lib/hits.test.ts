import { describe, expect, it } from 'vitest';
import { inferInitialLines, maxRolls } from './hits';
import { substatCountIssue } from './recognition';

describe('inferInitialLines: 3옵/4옵 경계', () => {
  it('0레벨은 부옵션 줄 수로 가른다', () => {
    expect(inferInitialLines(0, 3, 0)).toBe(3);
    expect(inferInitialLines(0, 4, 0)).toBe(4);
  });

  it('3옵은 +3 해금에 1회를 써서 4옵보다 강화가 1회 적다', () => {
    expect(inferInitialLines(3, 4, 0)).toBe(3);
    expect(inferInitialLines(6, 4, 1)).toBe(3);
    expect(inferInitialLines(9, 4, 2)).toBe(3);
    expect(inferInitialLines(12, 4, 3)).toBe(3);
    expect(inferInitialLines(15, 4, 4)).toBe(3);
  });

  it('4옵은 레벨/3만큼 강화된다', () => {
    expect(inferInitialLines(3, 4, 1)).toBe(4);
    expect(inferInitialLines(6, 4, 2)).toBe(4);
    expect(inferInitialLines(9, 4, 3)).toBe(4);
    expect(inferInitialLines(12, 4, 4)).toBe(4);
    expect(inferInitialLines(15, 4, 5)).toBe(4);
  });

  it('강화 횟수가 어긋나면 3옵/4옵을 단정하지 않는다', () => {
    expect(inferInitialLines(6, 4, 0)).toBeNull();
    expect(inferInitialLines(9, 4, 0)).toBeNull();
    expect(inferInitialLines(9, 4, 4)).toBeNull();
    expect(inferInitialLines(12, 4, 1)).toBeNull();
    expect(inferInitialLines(15, 4, 3)).toBeNull();
  });

  it('4옵 +15에서 1회가 빠지면 3옵으로 보인다(사용자 확인 필요)', () => {
    // 이 경우가 4옵을 3옵으로 잘못 저장할 수 있는 경계다.
    expect(inferInitialLines(15, 4, 4)).toBe(3);
  });
});

describe('maxRolls: 3옵/4옵 경계', () => {
  it('+15에서 3옵은 4회, 4옵은 5회', () => {
    expect(maxRolls(15, 3)).toBe(4);
    expect(maxRolls(15, 4)).toBe(5);
  });

  it('+3에서 3옵은 0회(해금), 4옵은 1회', () => {
    expect(maxRolls(3, 3)).toBe(0);
    expect(maxRolls(3, 4)).toBe(1);
  });

  it('+6/+9/+12도 3옵이 1회 적다', () => {
    expect(maxRolls(6, 3)).toBe(1);
    expect(maxRolls(6, 4)).toBe(2);
    expect(maxRolls(9, 3)).toBe(2);
    expect(maxRolls(9, 4)).toBe(3);
    expect(maxRolls(12, 3)).toBe(3);
    expect(maxRolls(12, 4)).toBe(4);
  });
});

describe('substatCountIssue: 3옵/4옵 줄 수', () => {
  it('3옵 +0은 3줄, +3부터 4줄', () => {
    expect(substatCountIssue(0, 3)).toBeNull();
    expect(substatCountIssue(3, 4)).toBeNull();
  });

  it('+3 이상에서 3줄이면 다시 읽기를 요청한다', () => {
    expect(substatCountIssue(3, 3)).toContain('4개');
    expect(substatCountIssue(15, 3)).toContain('4개');
  });
});
