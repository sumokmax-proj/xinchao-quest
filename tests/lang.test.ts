import { describe, expect, it } from 'vitest';
import dict from '../src/data/ui-vi.json';
import { fill, keyOf, L } from '../src/core/Lang';
import { bareCss, codeKeys, dataKeys, pageKeys } from './uiKeys';

const VI = dict as Record<string, string>;
const code = codeKeys();
const all = new Set([...code.keys, ...pageKeys(), ...dataKeys()]);
const slots = (s: string) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();

describe('화면 글자의 언어', () => {
  it('코드의 한국어는 모두 L로 감싸져 있다', () => expect(code.bare).toEqual([]));
  it('CSS에 적힌 한국어에는 베트남어 규칙이 있다', () => expect(bareCss()).toEqual([]));
  it('모든 문구에 베트남어가 있다', () => expect([...all].filter((k) => !(k in VI))).toEqual([]));
  it('쓰지 않는 번역이 남아 있지 않다', () => expect(Object.keys(VI).filter((k) => !all.has(k))).toEqual([]));
  it('값이 들어갈 자리가 원문과 같다 (재료 이름처럼 배우는 말을 또 적지 않는 것만 예외)', () => {
    const bad = Object.entries(VI).filter(([k, v]) => k !== '{0} ({1}) {2}개' && slots(k).join() !== slots(v).join());
    expect(bad).toEqual([]);
  });
  it('베트남어 글자에 한글이 섞이지 않는다 (상점 인사와 용의 인사처럼 배우는 말을 일부러 보여 주는 것만 예외)', () => {
    expect(Object.values(VI).filter((v) => /[가-힣]/.test(v) && !v.includes(' · ') && !v.startsWith('Rồng:'))).toEqual([]);
  });
  it('한국인 캐릭터의 화면은 원문 그대로', () => {
    for (const k of all) if (!k.includes('{')) expect(L(k)).toBe(k);
    expect(L`모은 단어 ${3}개`).toBe('모은 단어 3개');
  });
  it('값 끼우기: 순서가 바뀌어도, 값 안에 중괄호가 있어도', () => {
    expect(keyOf(['a ', ' b ', ''])).toBe('a {0} b {1}');
    expect(fill('{1} cốc {0}', ['{1}', 2])).toBe('2 cốc {1}');
  });
});
