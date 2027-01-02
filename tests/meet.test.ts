import { describe, expect, it } from 'vitest';
import wordsJson from '../src/data/words.json';
import { makeQuestion, secondChance, type Word } from '../src/combat/QuizSystem';
import { seeded } from './helpers';

const words = wordsJson as Word[];

describe('처음 만난 말을 틀리면 바로 다시 (결정 #57)', () => {
  it('같은 말을 거꾸로 묻고, 답은 보기 안에 하나만 있다', () => {
    const rng = seeded(11);
    const kinds = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      const q = makeQuestion(words, {}, rng, 0, 0.5, words[i % words.length], i % 2 === 0);
      const r = secondChance(q, words, rng);
      kinds.add(q.kind);
      expect(r.word).toBe(q.word);
      expect(r.options.filter((o) => o === r.answer)).toHaveLength(1);
      if (q.kind === 'normal') {
        expect(r.viToKo).toBe(!q.viToKo);
        expect([r.prompt, r.answer].sort()).toEqual([q.word.vi, q.word.ko].sort());
      } else expect([...r.options].sort()).toEqual([...q.options].sort());
    }
    expect([...kinds].sort()).toEqual(['blank', 'normal', 'tone']);
  });
});
