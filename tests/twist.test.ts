import { describe, expect, it } from 'vitest';
import stagesJson from '../src/data/stages.json';
import { dayKey } from '../src/core/Daily';
import type { StageData } from '../src/core/Stages';
import { twistOf, twistStage, twistsFor, type TwistId } from '../src/core/Twist';

const S = stagesJson as StageData[];
const rec = (n: number) => Object.fromEntries(S.slice(0, n).map((s) => [s.id, { clears: 1, best: 0, stars: 1 }]));
const words = ['a b', 'c d', 'e f', 'g h'].map((vi) => ({ vi }));
const all: TwistId[] = ['fog', 'mirror', 'golden', 'tone', 'pieces'];
const days = Array.from({ length: 365 }, (_, i) => dayKey(new Date(2027, 0, 1 + i, 12)));

describe('오늘의 변형', () => {
  it('깬 스테이지가 없으면 없고, 아직 못 깬 스테이지는 절대 고르지 않는다', () => {
    expect(twistOf(days[0], S, {}, () => all)).toBeNull();
    for (const d of days) expect(twistOf(d, S, rec(3), () => all)!.index).toBeLessThan(3);
  });
  it('같은 날은 늘 같고, 한 해 동안 모든 스테이지와 변형이 고루 나온다', () => {
    const at = new Map<number, number>();
    const ids = new Map<string, number>();
    for (const d of days) {
      const t = twistOf(d, S, rec(10), () => all)!;
      expect(twistOf(d, S, rec(10), () => all)).toEqual(t);
      at.set(t.index, (at.get(t.index) ?? 0) + 1);
      ids.set(t.id, (ids.get(t.id) ?? 0) + 1);
    }
    expect(at.size).toBe(10);
    expect(Math.min(...at.values())).toBeGreaterThan(15); // 고르면 36
    expect(ids.size).toBe(5);
    expect(Math.min(...ids.values())).toBeGreaterThan(40); // 고르면 73
  });
  it('이미 가진 규칙이나 단어가 모자란 변형은 빠진다', () => {
    const o = { foggy: true, tonePairs: 0, words: [] };
    expect(twistsFor(S[0], o)).toEqual(['mirror', 'golden']);
    expect(twistsFor({ ...S[6], boss: false }, { foggy: false, tonePairs: 9, words })).toEqual(['mirror', 'golden', 'fog', 'tone', 'pieces']);
    expect(twistsFor({ ...S[6], boss: true }, { foggy: false, tonePairs: 9, words })).not.toContain('fog');
  });
  it('원본 스테이지는 바뀌지 않는다', () => {
    const before = JSON.stringify(S[6]);
    expect(twistStage(S[6], 'tone', 0.6)).toMatchObject({ twist: 'tone', tone: 0.6 });
    expect(twistStage(S[6], 'pieces', 0.6).pieces).toBe(true);
    expect(JSON.stringify(S[6])).toBe(before);
  });
});
