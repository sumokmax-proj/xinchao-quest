import { describe, expect, it } from 'vitest';
import hangul from '../src/data/hangul.json';
import { makeQuestion } from '../src/combat/QuizSystem';
import { jamoWords, koreanWords } from '../src/core/CourseData';
import { waveWords } from '../src/core/Stages';
import { seeded } from './helpers';

const words = jamoWords((k) => k);
const table = new Map(hangul.table.flat().map(([a, b]) => [a, b]));
/** 글자를 표대로 읽는다 (받침은 표의 자음 소리 그대로인 ㄴㅁㅇ만) */
const INITIAL = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWEL = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const read = (text: string) =>
  [...text].map((ch) => {
    const n = ch.charCodeAt(0) - 0xac00;
    const end = ({ 0: '', 4: 'n', 16: 'm', 21: 'ng' } as Record<number, string>)[n % 28];
    expect(end, ch + '의 받침은 아직 가르치지 않는다').toBeDefined();
    const c = INITIAL[Math.floor(n / 588)];
    return (c === 'ㅇ' ? '' : table.get(c)) + table.get(VOWEL[Math.floor((n % 588) / 28)])! + end;
  }).join(' ');

describe('한글 읽기 스테이지', () => {
  it('모든 문제를 화면의 표만 보고 풀 수 있다', () => {
    for (const w of words) expect(w.ko, w.vi).toBe(/[가-힣]/.test(w.vi) ? read(w.vi) : table.get(w.vi));
  });
  it('읽는 법이 서로 겹치지 않는다 (보기 둘이 모두 정답인 일이 없다)', () => {
    expect(new Set(words.map((w) => w.ko)).size).toBe(words.length);
    expect(new Set(hangul.table.flat().map(([, abc]) => abc)).size).toBe(26);
  });
  it('뒤에 배우는 단어와 글자가 겹치지 않는다 (도감이 섞이지 않게)', () => {
    const later = new Set(koreanWords((k) => k).map((w) => w.vi));
    expect(words.filter((w) => later.has(w.vi))).toEqual([]);
  });
  it('모음 → 자음 → 글자 순서로 나오고, 웨이브마다 낼 문제가 넉넉하다', () => {
    const order = hangul.stage.waves.map((w) => waveWords({ main: words, older: words }, w.topics));
    expect(order.map((p) => [...new Set(p.main.map((w) => w.topic))].join())).toEqual(['모음', '모음', '자음', '자음', '모음,자음', '글자 읽기']);
    for (const p of order) expect(p.main.length).toBeGreaterThanOrEqual(8);
    expect(waveWords({ main: words, older: [] }, undefined).main).toBe(words);
  });
  it('뜻이 아니라 읽는 법을 묻는다', () => {
    const rng = seeded(1);
    for (let i = 0; i < 40; i++) expect(['어떻게 읽을까?', '어느 글자일까?']).toContain(makeQuestion(words, {}, rng).kindLabel);
  });
});
