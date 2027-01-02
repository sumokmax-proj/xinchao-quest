import { describe, expect, it } from 'vitest';
import words from '../src/data/words.json';
import stagesJson from '../src/data/stages.json';
import { CONFIG } from '../src/config';
import { pickPhrase, pieceCells, stepOnPiece, syllables } from '../src/core/PhrasePieces';
import { stageWords, type StageData } from '../src/core/Stages';
import type { Word } from '../src/combat/QuizSystem';

const S = stagesJson as StageData[];
const open = (c: number, r: number) => c >= 1 && c <= 9 && r >= 0 && r <= 20;

it('한국어 조각: 여러 낱말이면 낱말로, 한 낱말이면 글자로', () => {
  expect(syllables('한국 사람')).toEqual(['한국', '사람']);
  expect(syllables('얼마예요?')).toEqual(['얼', '마', '예', '요']);
});

describe('말 조각', () => {
  it('음절로 나누고 문장 부호는 뺀다', () => {
    expect(syllables('Bạn khỏe không?')).toEqual(['Bạn', 'khỏe', 'không']);
  });
  it('한 음절·너무 긴 말·같은 음절이 겹치는 말·이미 낸 말은 고르지 않는다', () => {
    const list = ['hai', 'từ từ', 'a b c d e', 'cảm ơn', 'xin chào'].map((vi) => ({ vi, ko: vi }));
    for (let i = 0; i < 30; i++) expect(pickPhrase(list, ['cảm ơn'], 4, Math.random)?.vi).toBe('xin chào');
    expect(pickPhrase(list, ['cảm ơn', 'xin chào'], 4, Math.random)).toBeNull();
  });
  it('조각이 켜진 스테이지에는 구역마다 다르게 낼 말이 있다', () => {
    const on = S.filter((s) => s.pieces);
    expect(on.length).toBeGreaterThan(0);
    for (const s of on) {
      const { main } = stageWords(words as Word[], S, S.indexOf(s));
      const used: string[] = [];
      for (let z = 0; z < 2; z++) {
        const w = pickPhrase(main, used, CONFIG.pieces.maxSyllables, Math.random);
        expect(w, s.id).not.toBeNull();
        used.push(w!.vi);
      }
    }
  });
  it('놓는 칸은 걸어갈 수 있고, 플레이어 바로 옆이 아니고, 서로 떨어져 있다', () => {
    for (let n = 0; n < 200; n++) {
      const cells = pieceCells({ c: 5, r: 10 }, open, 3, 5, 3, Math.random)!;
      expect(cells).toHaveLength(3);
      cells.forEach((a, i) => {
        const d = Math.abs(a.c - 5) + Math.abs(a.r - 10);
        expect(open(a.c, a.r) && d >= 2 && d <= 5).toBe(true);
        expect(Math.abs(a.c - 5) <= 3 && a.r - 10 <= 1, '화면 밖·방향 버튼 밑').toBe(true);
        cells.slice(i + 1).forEach((b) => expect(Math.abs(a.c - b.c) + Math.abs(a.r - b.r)).toBeGreaterThanOrEqual(2));
      });
    }
  });
  it('벽 너머에는 놓지 않고, 자리가 없으면 내지 않는다', () => {
    const walled = (c: number, r: number) => open(c, r) && r !== 9;
    for (let n = 0; n < 50; n++) for (const x of pieceCells({ c: 5, r: 10 }, walled, 2, 6, 3, Math.random)!) expect(x.r).toBeGreaterThan(9);
    expect(pieceCells({ c: 5, r: 10 }, () => false, 2, 6, 3, Math.random)).toBeNull();
  });
  it('순서대로 밟아야 넘어간다', () => {
    expect([stepOnPiece(1, 0, 2), stepOnPiece(0, 0, 2), stepOnPiece(1, 1, 2)]).toEqual(['wrong', 'next', 'done']);
  });
});
