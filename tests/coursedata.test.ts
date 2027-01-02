import { describe, expect, it } from 'vitest';
import dict from '../src/data/ui-vi.json';
import fixes from '../src/data/korean-fixes.json';
import shop from '../src/data/shop.json';
import stages from '../src/data/stages.json';
import village from '../src/data/village.json';
import wordsJson from '../src/data/words.json';
import type { Word } from '../src/combat/QuizSystem';
import { toKorean, toKoreanWords } from '../src/core/CourseData';

const VI = dict as Record<string, string>;
const tr = (k: string) => VI[k] ?? k;
const HANGUL = /[가-힣]/;
const v = toKorean(village, tr);
const words = toKoreanWords(wordsJson as Word[], tr);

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
  it('짝 문장은 단어 목록 안의 한국어 문장', () => {
    const all = new Set(words.map((w) => w.vi));
    expect(words.filter((w) => w.pair).length).toBeGreaterThan(40);
    for (const w of words) if (w.pair) expect(all).toContain(w.pair);
  });
});
