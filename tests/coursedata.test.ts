import { describe, expect, it } from 'vitest';
import dict from '../src/data/ui-vi.json';
import fixes from '../src/data/korean-fixes.json';
import shop from '../src/data/shop.json';
import stages from '../src/data/stages.json';
import village from '../src/data/village.json';
import wordsJson from '../src/data/words.json';
import talk from '../src/data/korean-talk.json';
import { makeQuestion, particlePair, toneSiblings } from '../src/combat/QuizSystem';
import { seeded } from './helpers';
import { koreanWords, toKorean } from '../src/core/CourseData';

const VI = dict as Record<string, string>;
const tr = (k: string) => VI[k] ?? k;
const HANGUL = /[가-힣]/;
const v = toKorean(village, tr);
const words = koreanWords(tr);

/** 데이터 속 (배우는 말, 뜻) 짝을 모두 모은다 */
function pairs(x: unknown, out: [string, string][] = []): [string, string][] {
  if (!x || typeof x !== 'object') return out;
  const o = x as Record<string, unknown>;
  for (const [a, b] of [['vi', 'ko'], ['q', 'ko'], ['right', 'rightKo'], ['wrong', 'wrongKo']]) if (typeof o[a] === 'string' && typeof o[b] === 'string') out.push([o[a] as string, o[b] as string]);
  for (const y of Object.values(o)) pairs(y, out);
  return out;
}

describe('한국어 배우기 데이터', () => {
  it('배우는 말은 한국어, 뜻은 베트남어', () => {
    for (const [learn, known] of [...pairs(v), ...pairs(toKorean(shop, tr))]) {
      expect(learn, known).toMatch(HANGUL);
      expect(known).not.toMatch(HANGUL);
    }
  });
  it('원본은 바뀌지 않는다', () => expect(village.questions[0].q).toBe('Ăn cơm chưa?'));
  it('마을에서 가르치는 말은 해요체 (하오체·반말 없음)', () => {
    const odd = pairs(v).map(([a]) => a).filter((s) => /(시오|[했났겠]소|이오|하오|겠다|했다)[.?!]?$|시오[. ]/.test(s));
    expect(odd).toEqual([]);
  });
  it('고쳐 쓴 말은 모두 실제 데이터에 있는 것 (원문을 바꾸면 여기서 드러난다)', () => {
    const raw = JSON.stringify(village) + JSON.stringify(shop) + JSON.stringify(wordsJson);
    for (const k of [...Object.keys(fixes.say), ...Object.keys(fixes.mean)]) expect(raw, k).toContain(JSON.stringify(k).slice(1, -1));
  });
  it('마을 질문마다 맞는 답과 틀린 답이 다르다', () => {
    for (const q of v.questions) expect(q.right).not.toBe(q.wrong);
    for (const e of v.errands) expect(e.back.right).not.toBe(e.back.wrong);
  });
  it('스테이지의 주제는 단어의 주제와 이어진다', () => {
    const topics = new Set(words.map((w) => w.topic));
    for (const s of toKorean(stages, tr)) for (const t of s.topics) expect(topics, t).toContain(t);
  });
  it('단어도 배우는 말은 한국어, 뜻은 베트남어이고 서로 겹치지 않는다', () => {
    for (const w of words) {
      for (const s of [w.vi, w.reply?.[0], w.reply?.[2]]) if (s) expect(s).toMatch(/^[가-힣 ,.?!]+$/);
      for (const s of [w.ko, w.reply?.[1]]) if (s) expect(s).not.toMatch(HANGUL);
    }
    expect(new Set(words.map((w) => w.vi)).size).toBe(words.length);
    expect(new Set(words.map((w) => w.ko)).size).toBe(words.length);
  });
  it('해요체로 가르친다: "먹다" 같은 사전 꼴과 괄호 설명이 없다', () => {
    expect(words.map((w) => w.vi).filter((s) => /[가-힣]다$/.test(s) && !s.endsWith('니다'))).toEqual([]);
  });
  it('두 과정의 주제와 분량이 비슷하다 (마을이 되살아나는 속도가 같게)', () => {
    expect(new Set(words.map((w) => w.topic))).toEqual(new Set(wordsJson.map((w) => tr(w.topic))));
    expect(Math.abs(words.length - wordsJson.length)).toBeLessThan(25);
  });
  it('빈칸: 비울 말이 그 자리에 있고, 조사의 오답은 받침에 맞지 않는 짝이다', () => {
    const blanks = words.filter((w) => w.blank);
    expect(blanks.length).toBeGreaterThan(35);
    const SOLID = ['이', '은', '을', '으로']; // 받침 뒤에 오는 조사
    for (const w of blanks) {
      const [right, wrong, before] = w.blank!;
      const at = before?.length ?? w.vi.indexOf(right);
      expect(w.vi.slice(at, at + right.length), w.vi).toBe(right);
      expect(wrong).not.toBe(right);
      const pair = [['이', '가'], ['은', '는'], ['을', '를'], ['으로', '로']].find((p) => p.includes(right) && p.includes(wrong));
      if (pair) expect((w.vi.charCodeAt(at - 1) - 0xac00) % 28 > 0, w.vi).toBe(SOLID.includes(right));
    }
  });
  it('조사 문제를 틀리면 규칙을 알려 준다. 다른 빈칸은 아니다', () => {
    const ask = (vi: string) => {
      const w = words.find((x) => x.vi === vi)!;
      const rng = seeded(3);
      for (let i = 0; i < 99; i++) {
        const q = makeQuestion(words, {}, rng, 0, 0, w);
        if (q.kind === 'blank') return particlePair(q);
      }
      throw new Error('빈칸 문제가 나오지 않음');
    };
    expect(ask('길을 잃었어요')).toEqual(['을', '를']);
    expect(ask('고추는 넣지 마세요')).toEqual(['은', '는']);
    expect(ask('몇 시에 열어요?')).toBeNull();
  });
  it('비슷한 소리 짝이 넉넉하고, 뜻하지 않은 짝이 없다', () => {
    const found = new Set(words.flatMap((w) => toneSiblings(words, w).map((x) => [w.vi, x.vi].sort().join('·'))));
    expect([...found].sort()).toEqual(['공·콩', '꺼요·커요', '네·넷', '달·딸', '문·물', '밤·밥', '밤·방', '밥·방', '방·빵', '사요·싸요', '자요·짜요']);
  });
  it('고블린 왕의 대화에 쓸 말에는 대답이 있다', () => {
    for (const t of talk.king) expect(words.find((w) => w.vi === t)?.reply, t).toBeTruthy();
  });
  it('용의 마지막 대화에 쓸 말에는 대답이 있다', () => {
    for (const t of talk.dragon) expect(words.find((w) => w.vi === t)?.reply, t).toBeTruthy();
  });
  it('짝 문장은 단어 목록 안의 한국어 문장', () => {
    const all = new Set(words.map((w) => w.vi));
    expect(words.filter((w) => w.pair).length).toBeGreaterThan(40);
    for (const w of words) if (w.pair) expect(all).toContain(w.pair);
  });
});
