import { CONFIG } from '../src/config';
import { describe, expect, it } from 'vitest';
import words from '../src/data/words.json';
import stagesJson from '../src/data/stages.json';
import { stageWords, type StageData } from '../src/core/Stages';
import { isCorrect, makeQuestion, makeToneQuestion, resolveQuiz, tonePair, toneBase, toneSiblings, updateWrongNote, type Word } from '../src/combat/QuizSystem';
import { seq } from './helpers';

const W: Word[] = [
  { vi: 'xin chào', ko: '안녕하세요' },
  { vi: 'cảm ơn', ko: '감사합니다' },
  { vi: 'tôi', ko: '나, 저' },
];

describe('문제 만들기', () => {
  it('정답이 보기 두 개 중 하나에 꼭 있고, 두 보기는 다름', () => {
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(words, {}, Math.random);
      expect(q.options).toContain(q.answer);
      expect(q.options[0]).not.toBe(q.options[1]);
    }
  });
  it('베트남어 → 뜻 문제', () => {
    // 단어 0번, 다른 단어 1번, 방향 0.3(<0.5 → 베트남어 보고 뜻), 섞기 0.9(그대로)
    const q = makeQuestion(W, {}, seq(0, 0.4, 0.3, 0.9));
    expect(q.prompt).toBe('xin chào');
    expect(q.kindLabel).toBe('무슨 뜻?');
    expect(q.answer).toBe('안녕하세요');
  });
  it('한국어 → 베트남어 문제', () => {
    const q = makeQuestion(W, {}, seq(0, 0.4, 0.7, 0.9));
    expect(q.prompt).toBe('안녕하세요');
    expect(q.kindLabel).toBe('베트남어로?');
    expect(q.answer).toBe('xin chào');
  });
  it('오답노트 단어는 40% 확률로 먼저 나옴', () => {
    const q = makeQuestion(W, { tôi: 1 }, seq(0.1, 0, 0, 0.3, 0.9));
    expect(q.word.vi).toBe('tôi');
  });
  it('단어가 2개 미만이면 에러', () => {
    expect(() => makeQuestion([W[0]], {}, Math.random)).toThrow();
  });
  it('빈칸 문제: 비울 말이 문장에 꼭 한 번 나오고, 틀린 말은 다르며 문장에 없음', () => {
    const blanks = (words as Word[]).filter((w) => w.blank);
    expect(blanks.length).toBeGreaterThanOrEqual(44);
    for (const w of blanks) {
      const [right, wrong] = w.blank!;
      expect(w.blank).toHaveLength(2);
      expect(w.vi.split(right), w.vi).toHaveLength(2);
      expect(w.vi).not.toContain(wrong);
      expect(w.vi).not.toBe(right);
      // 빈칸을 틀린 말로 채운 문장이 도감의 다른 문장이면, 뜻이 달라야 한다
      const other = words.find((x) => x.vi === w.vi.replace(right, wrong));
      if (other) expect(other.ko).not.toBe(w.ko);
    }
  });
  it('빈칸 문제: 앞 + 답 + 뒤를 이으면 원래 문장이고, 빈칸이 없는 단어는 나오지 않음', () => {
    for (const w of words as Word[]) {
      let n = 7;
      const rng = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
      let q = makeQuestion(words as Word[], {}, rng, 0, 0, w);
      for (let i = 0; i < 40 && q.kind !== 'blank'; i++) q = makeQuestion(words as Word[], {}, rng, 0, 0, w);
      if (!w.blank) {
        expect(q.kind, w.vi).not.toBe('blank');
        continue;
      }
      expect(q.kind, w.vi).toBe('blank');
      expect([q.around![0], q.answer, q.around![1]].join('').replace(/ /g, '')).toBe(w.vi.replace(/ /g, ''));
      expect(q.options).toContain(q.answer);
      expect(q.options[0]).not.toBe(q.options[1]);
    }
  });
  it('성조 문제의 두 보기를 뜻과 함께 돌려주고, 다른 문제는 null', () => {
    const om = (words as Word[]).find((w) => w.vi === 'ốm')!;
    const day = (words as Word[]).filter((w) => w.topic === '일상');
    const q = makeQuestion(day, {}, seq(0), 0, 1, om);
    expect(q.kind).toBe('tone');
    expect(tonePair(q, words as Word[])!.map((w) => w.ko)).toEqual(['아프다', '껴안다']);
    expect(tonePair({ ...q, kind: 'normal' }, words as Word[])).toBeNull();
  });
  it('2스테이지까지의 말만으로도 성조 짝이 네 쌍 이상', () => {
    const early = (words as Word[]).filter((w) => ['인사', '자기소개', '가족', '일상'].includes(w.topic!));
    expect(early.filter((w) => toneSiblings(early, w).length > 0).length).toBeGreaterThanOrEqual(8);
  });
  it('words.json: 모든 단어에 vi, ko가 있고 베트남어가 겹치지 않음', () => {
    expect(words.length).toBeGreaterThanOrEqual(2);
    words.forEach((w) => {
      expect(w.vi.trim()).not.toBe('');
      expect(w.ko.trim()).not.toBe('');
    });
    expect(new Set(words.map((w) => w.vi)).size).toBe(words.length);
  });
  it('words.json: 뜻(한국어)도 겹치지 않음 (겹치면 2지선다 보기가 같아질 수 있음)', () => {
    expect(new Set(words.map((w) => w.ko)).size).toBe(words.length);
  });
  it('words.json: 단어 50개 이상', () => {
    expect(words.length).toBeGreaterThanOrEqual(50);
  });
});

describe('성조 구별 문제', () => {
  const T: Word[] = [
    { vi: 'bạn', ko: '친구' },
    { vi: 'bán', ko: '팔다' },
    { vi: 'bàn', ko: '테이블' },
    { vi: 'nhà', ko: '집' },
  ];
  it('성조·모음 부호를 떼면 같은 글자', () => {
    expect(toneBase('bạn')).toBe('ban');
    expect(toneBase('mưa')).toBe('mua');
    expect(toneBase('chợ')).toBe(toneBase('chờ'));
    expect(toneBase('đi')).toBe('di');
    expect(toneBase('Bánh Mì')).toBe('banh mi');
  });
  it('짝 찾기: 자기 자신은 빼고, 부호만 다른 단어만', () => {
    expect(toneSiblings(T, T[0]).map((w) => w.vi)).toEqual(['bán', 'bàn']);
    expect(toneSiblings(T, T[3])).toEqual([]);
  });
  it('짝이 있고 확률에 걸리면 성조 문제: 한국어 뜻을 보고 성조만 다른 두 단어 중 고르기', () => {
    // 단어 0번(bạn), 성조 확률 0.1(<0.4 → 성조 문제), 짝 0번(bán), 섞기 0.9(그대로)
    const q = makeQuestion(T, {}, seq(0, 0.1, 0, 0.9));
    expect(q.kind).toBe('tone');
    expect(q.prompt).toBe('친구');
    expect(q.answer).toBe('bạn');
    expect(q.options).toContain('bán');
    expect(q.options).toContain('bạn');
  });
  it('확률에 안 걸리면 보통 문제', () => {
    const q = makeQuestion(T, {}, seq(0, 0.9, 0.5, 0.3, 0.9));
    expect(q.kind).toBe('normal');
  });
  it('짝이 없는 단어는 언제나 보통 문제', () => {
    for (let i = 0; i < 50; i++) expect(makeQuestion(W, {}, Math.random).kind).toBe('normal');
  });
  it('words.json에 성조 짝이 5쌍 이상', () => {
    const bases = new Map<string, number>();
    words.forEach((w) => bases.set(toneBase(w.vi), (bases.get(toneBase(w.vi)) ?? 0) + 1));
    expect([...bases.values()].filter((n) => n >= 2).length).toBeGreaterThanOrEqual(5);
  });
  it('실제 단어로 많이 만들어도 정답은 보기에 있고 두 보기는 다름', () => {
    for (let i = 0; i < 500; i++) {
      const q = makeQuestion(words, {}, Math.random);
      expect(q.options).toContain(q.answer);
      expect(q.options[0]).not.toBe(q.options[1]);
    }
  });
});

describe('헷갈리는 오답 보기 (뒤 스테이지)', () => {
  const phrases = (words as Word[]).filter((w) => w.pair);
  it('회화 표현의 짝은 서로를 가리키고, 뜻이 다르다', () => {
    expect(phrases.length).toBeGreaterThanOrEqual(24);
    for (const w of phrases) {
      const p = phrases.find((x) => x.vi === w.pair)!;
      expect(p, w.vi).toBeDefined();
      expect(p.pair).toBe(w.vi);
      expect(p.topic).toBe(w.topic);
      expect(p.ko).not.toBe(w.ko);
    }
  });
  it('회화 표현은 5초 안에 읽게 짧다 (22자 이하)', () => phrases.forEach((w) => expect(w.vi.length, w.vi).toBeLessThanOrEqual(22)));
  it('related면 오답 보기는 늘 같은 주제, 대부분은 짝 문장', () => {
    let pair = 0;
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const q = makeQuestion(phrases, {}, Math.random, 0, 0, undefined, true);
      if (q.kind === 'blank') continue; // 빈칸 문제의 오답은 데이터에 정해 둔 말
      n++;
      const other = q.options.find((o) => o !== q.answer)!;
      const w = phrases.find((x) => x.vi === other || x.ko === other)!;
      expect(w.topic).toBe(q.word.topic);
      if (q.word.pair === w.vi) pair++;
    }
    expect(pair / n).toBeGreaterThan(0.6);
  });
});

describe('정답 판정', () => {
  const q = makeQuestion(W, {}, seq(0, 0.4, 0.3, 0.9));
  const right = q.options.indexOf(q.answer) as 0 | 1;
  it('정답 쪽을 고르면 정답', () => expect(isCorrect(q, right)).toBe(true));
  it('반대쪽은 오답', () => expect(isCorrect(q, (1 - right) as 0 | 1)).toBe(false));
  it('시간 초과는 오답', () => expect(isCorrect(q, null)).toBe(false));
});

describe('퀴즈 결과', () => {
  it('일반 고블린: 정답 1번이면 처치', () => {
    expect(resolveQuiz(1, true, 30, 1)).toEqual({ kind: 'kill' });
  });
  it('대장: 첫 정답이면 한 문제 더, 두 번째 정답이면 처치', () => {
    expect(resolveQuiz(2, true, 70, 2)).toEqual({ kind: 'next', remaining: 1 });
    expect(resolveQuiz(1, true, 70, 2)).toEqual({ kind: 'kill' });
  });
  it('오답: HP 15% 회복, 대장은 다시 2문제', () => {
    expect(resolveQuiz(1, false, 30, 1)).toEqual({ kind: 'recover', hp: 5, remaining: 1 });
    expect(resolveQuiz(1, false, 70, 2)).toEqual({ kind: 'recover', hp: 11, remaining: 2 });
  });
});

describe('오답노트', () => {
  it('틀리면 1점으로 들어감', () => {
    expect(updateWrongNote({}, 'tôi', false)).toEqual({ tôi: 1 });
  });
  it('두 번 맞히면 빠짐 (1 → 2 → 3에서 삭제)', () => {
    const a = updateWrongNote({ tôi: 1 }, 'tôi', true);
    expect(a).toEqual({ tôi: 2 });
    expect(updateWrongNote(a, 'tôi', true)).toEqual({});
  });
  it('오답노트에 없던 단어를 맞히면 그대로', () => {
    expect(updateWrongNote({ tôi: 1 }, 'cảm ơn', true)).toEqual({ tôi: 1 });
  });
  it('원본은 바뀌지 않음', () => {
    const note = { tôi: 1 };
    updateWrongNote(note, 'tôi', true);
    expect(note).toEqual({ tôi: 1 });
  });
});

describe('4~6스테이지의 성조 문제', () => {
  const S = stagesJson as StageData[];
  const learnedAt = (i: number) => {
    const p = stageWords(words as Word[], S, i);
    return [...p.main, ...p.older];
  };
  it('지금까지 나온 단어에서 짝을 찾아, 늘 성조 문제를 만든다', () => {
    S.forEach((st, i) => {
      if (!st.tone) return;
      const learned = learnedAt(i);
      const seen = new Set<string>();
      for (let n = 0; n < 200; n++) {
        const q = makeToneQuestion(learned, {}, Math.random)!;
        expect(q.kind, st.id).toBe('tone');
        expect(toneBase(q.options[0])).toBe(toneBase(q.options[1]));
        expect(q.options[0]).not.toBe(q.options[1]);
        for (const o of q.options) expect(learned.some((w) => w.vi === o)).toBe(true);
        seen.add(q.answer);
      }
      expect(seen.size, st.id + ' 성조 문제 종류').toBeGreaterThanOrEqual(6);
    });
  });
  it('짝이 없으면 null', () => expect(makeToneQuestion([{ vi: 'hai', ko: '둘' }, { vi: 'mẹ', ko: '엄마' }], {}, Math.random)).toBeNull());
  it('4~6에는 짧은 표현이 섞여 있다 (7스테이지 회화로 가는 다리)', () => {
    for (const i of [3, 4]) expect(stageWords(words as Word[], S, i).main.filter((w) => w.pair).length, S[i].id).toBeGreaterThanOrEqual(4);
  });
});

describe('방금 나온 단어는 쉬기', () => {
  const S = stagesJson as StageData[];
  it('모든 스테이지: 최근 단어가 다시 정답으로 나오지 않는다 (오답노트에 단어가 있어도)', () => {
    S.forEach((st, i) => {
      const { main } = stageWords(words as Word[], S, i);
      let recent: string[] = [];
      for (let n = 0; n < 300; n++) {
        const q = makeQuestion(main, { [main[0].vi]: 1 }, Math.random, 0.4, 0.4, undefined, !!st.phrases, recent);
        expect(recent, st.id).not.toContain(q.word.vi);
        recent = [...recent, q.word.vi].slice(-CONFIG.quiz.recentSkip);
      }
    });
  });
  it('쉬는 단어를 빼고 남는 것이 없으면 그냥 낸다 (멈추지 않게)', () => {
    const two = [{ vi: 'hai', ko: '둘' }, { vi: 'mẹ', ko: '엄마' }];
    expect(['hai', 'mẹ']).toContain(makeQuestion(two, {}, Math.random, 0, 0, undefined, false, ['hai', 'mẹ']).word.vi);
  });
  it('강제로 내는 단어(유령·부활)는 최근이어도 낸다', () => {
    const w = words[0] as Word;
    expect(makeQuestion(words as Word[], {}, Math.random, 0, 0, w, false, [w.vi]).word).toBe(w);
  });
});
