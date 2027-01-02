import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { bossLine, lesson, makeQuestion, toReply, type Word } from '../src/combat/QuizSystem';
import wordsJson from '../src/data/words.json';
import stages from '../src/data/stages.json';
import type { StageData } from '../src/core/Stages';
import { seeded } from './helpers';

const words = wordsJson as Word[];
const talk = words.filter((w) => w.reply);

describe('대답 고르기', () => {
  it('데이터: 알맞은 대답·뜻·엉뚱한 대답이 있고, 5초 안에 읽게 짧다', () => {
    expect(talk.length).toBeGreaterThanOrEqual(20);
    for (const w of talk) {
      const [right, ko, wrong] = w.reply!;
      expect(w.reply, w.vi).toHaveLength(3);
      expect(ko, w.vi).toMatch(/[가-힣]/);
      expect(wrong, w.vi).not.toBe(right);
      for (const x of [right, wrong]) expect(x.length, x).toBeLessThanOrEqual(21);
    }
  });
  it('회화 주제마다 여섯 개 이상', () => {
    for (const t of ['안부', '길 묻기', '주문']) expect(talk.filter((w) => w.topic === t).length, t).toBeGreaterThanOrEqual(6);
  });
  it('맞혀 본 말만 바뀌고, 문제와 보기에 한국어가 없다', () => {
    const rng = seeded(3);
    let n = 0;
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(words, {}, rng, 0, 0, talk[i % talk.length]);
      expect(toReply(q, false, rng, 1)).toBe(q);
      const r = toReply(q, true, rng, 1);
      expect(r.kind).toBe('reply');
      expect(r.options).toContain(r.answer);
      expect([r.prompt, ...r.options].join()).not.toMatch(/[가-힣]/);
      expect(lesson(r)).toEqual({ vi: r.word.reply![0], ko: r.word.reply![1] });
      n++;
    }
    expect(n).toBe(300);
  });
  it('고블린 왕의 대화: 6스테이지까지 배운 말만, 대답이 있다', () => {
    const talk = CONFIG.quiz.kingTalk;
    expect(talk).toHaveLength(CONFIG.enemies.king.quizCount);
    const before = (stages as StageData[]).slice(0, 5).flatMap((s) => s.topics);
    for (const t of talk) {
      const w = words.find((x) => x.vi === t)!;
      expect(w.reply, t).toBeTruthy();
      expect(before).toContain(w.topic);
    }
  });
  it('용의 마지막 대화: 남은 문제 수 순서대로, 못 맞혀 본 말이면 보통 문제로', () => {
    const talk = CONFIG.dragon.talk;
    expect(talk).toHaveLength(CONFIG.enemies.dragon.quizCount);
    expect([3, 2, 1].map((n) => bossLine(talk, n, words, () => true)?.vi)).toEqual(talk);
    expect(bossLine(talk, 3, words, () => false)).toBeNull();
    expect(bossLine(talk, 4, words, () => true)).toBeNull();
  });
  it('대답이 없는 말과 성조 문제는 그대로', () => {
    const rng = seeded(4);
    const plain = makeQuestion(words, {}, rng, 0, 0, words.find((w) => !w.reply));
    expect(toReply(plain, true, rng, 1)).toBe(plain);
    expect(lesson(plain)).toEqual({ vi: plain.word.vi, ko: plain.word.ko });
  });
});
