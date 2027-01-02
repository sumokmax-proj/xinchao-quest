import { describe, expect, it } from 'vitest';
import words from '../src/data/words.json';
import { recallChoices, type Word } from '../src/combat/QuizSystem';
import { seeded } from './helpers';

const WORDS = words as Word[];

describe('결과 화면의 되찾기', () => {
  it('모든 단어: 보기 두 개 중 정답은 하나, 둘은 서로 다르다', () => {
    const rng = seeded(5);
    for (const w of WORDS) {
      const c = recallChoices(WORDS, w, undefined, rng);
      expect(c.filter((x) => x === w.ko), w.vi).toHaveLength(1);
    }
  });
  it('성조를 헷갈렸으면 그 짝의 뜻이 오답 보기', () => {
    expect(recallChoices(WORDS, WORDS[0], { ko: '헷갈린 뜻' }, seeded(1)).sort()).toEqual([WORDS[0].ko, '헷갈린 뜻'].sort());
  });
  it('정답 자리는 왼쪽·오른쪽 모두 나온다', () => {
    const rng = seeded(9);
    expect(new Set(Array.from({ length: 30 }, () => recallChoices(WORDS, WORDS[3], undefined, rng).indexOf(WORDS[3].ko))).size).toBe(2);
  });
});
