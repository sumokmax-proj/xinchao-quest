import { expect, it } from 'vitest';
import { finisher, makeQuestion } from '../src/combat/QuizSystem';
import hangul from '../src/data/hangul.json';
import ko from '../src/data/words-ko.json';
import vi from '../src/data/words.json';
import { burstSize } from '../src/ui/Labels';
import { seeded } from './helpers';

it('막타 글자: 짧은 말은 크고, 가장 긴 문장도 320px에서 읽힌다', () => {
  expect(burstSize('mẹ', 320)).toBe(46);
  for (const w of [...vi, ...ko]) for (const t of [w.vi, (w as { reply?: string[] }).reply?.[0]]) if (t) expect(burstSize(t, 320), t).toBeGreaterThanOrEqual(20);
});

it('한글 자모는 읽는 법을 같이 띄운다', () => {
  const words = hangul.words.map((w) => ({ ...w, read: true }));
  const q = makeQuestion(words, {}, seeded(3));
  expect(finisher(q)).toBe(`${q.word.vi} = ${q.word.ko}`);
});
