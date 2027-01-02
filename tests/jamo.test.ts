import { expect, it } from 'vitest';
import { jamoOf } from '../src/core/korean';
import hangul from '../src/data/hangul.json';
import ko from '../src/data/words-ko.json';

it('글자를 표에 있는 낱자로 푼다', () => {
  expect(jamoOf('나무')).toEqual(['ㄴ', 'ㅏ', 'ㅁ', 'ㅜ']);
  expect(jamoOf('아이')).toEqual(['ㅏ', 'ㅣ']); // 첫소리 ㅇ은 소리가 없다
  expect(jamoOf('강')).toEqual(['ㄱ', 'ㅏ', 'ㅇ']);
  expect(jamoOf('괜찮아요!')).toEqual(['ㄱ', 'ㅗ', 'ㅐ', 'ㄴ', 'ㅊ', 'ㅏ', 'ㅎ', 'ㅛ']);
  expect(jamoOf('ㅣ')).toEqual(['ㅣ']);
  expect(jamoOf('phở 1')).toEqual([]);
});

it('한국어 과정의 모든 말이 표에 있는 글자로 풀린다', () => {
  const table = new Set(hangul.table.flat().map(([j]) => j));
  for (const w of [...hangul.words, ...ko]) for (const j of jamoOf(w.vi)) expect(table.has(j), w.vi + ' ' + j).toBe(true);
});
