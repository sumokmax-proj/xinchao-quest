import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { makeQuestion, toHearing, type Word } from '../src/combat/QuizSystem';
import wordsJson from '../src/data/words.json';

const seeded = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const words = wordsJson as Word[];

describe('듣기 문제', () => {
  it('배운 말의 "무슨 뜻?" 문제만 바뀌고, 답과 보기는 그대로다', () => {
    const rng = seeded(7);
    let heard = 0;
    for (let i = 0; i < 400; i++) {
      const q = makeQuestion(words, {}, rng);
      const h = toHearing(q, true, rng, 1);
      if (q.kind === 'normal' && q.viToKo) {
        heard++;
        expect(h.kind).toBe('hear');
        expect([h.options, h.answer, h.prompt, h.word]).toEqual([q.options, q.answer, q.prompt, q.word]);
      } else expect(h).toBe(q);
    }
    expect(heard).toBeGreaterThan(50);
  });
  it('아직 못 맞혀 본 말은 늘 글자로 묻는다', () => {
    const rng = seeded(8);
    for (let i = 0; i < 200; i++) expect(toHearing(makeQuestion(words, {}, rng), false, rng, 1).kind).not.toBe('hear');
  });
  it('늘 듣기만 나오지는 않는다', () => {
    expect(CONFIG.quiz.hearChance).toBeLessThan(0.6);
  });
});
