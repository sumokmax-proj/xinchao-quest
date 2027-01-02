import koreanTalk from '../data/korean-talk.json';
import { L } from '../core/Lang';
import { CONFIG } from '../config';
import { pick, shuffle, type Rng } from '../core/random';
import { recoverHp } from './rules';

export interface Word {
  vi: string;
  ko: string;
  topic?: string;
  /** 비슷한 상황의 짝 문장 (회화 표현의 헷갈리는 오답 보기) */
  pair?: string;
  /** 빈칸 문제: [문장에서 비울 말, 틀린 말, (같은 글자가 앞에 또 있으면) 그 앞까지의 글]. 틀린 말은 넣으면 뜻이 달라지는 것으로 사람이 정한다 */
  blank?: string[];
  /** 대답 고르기 문제: [알맞은 대답, 그 뜻, 엉뚱한 대답]. 이 말을 들었을 때 할 말 */
  reply?: string[];
  /** 한글 읽기: 뜻이 아니라 소리(알파벳)를 묻는다 */
  read?: boolean;
  status?: string; // "check": Claude 1차 검수에서 자신이 없어 사람 확인이 필요한 것 (note에 이유)
}

/** normal: 뜻 ↔ 베트남어 / tone: 성조만 다른 단어 중에서 뜻에 맞는 것 고르기 / blank: 문장의 빈칸에 들어갈 말 / hear: 소리로 먼저 / reply: 들은 말에 베트남어로 대답 */
export type QuestionKind = 'normal' | 'tone' | 'blank' | 'hear' | 'reply';

export interface Question {
  word: Word;
  kind: QuestionKind;
  /** true: 베트남어를 보고 뜻 고르기 / false: 한국어를 보고 베트남어 고르기 */
  viToKo: boolean;
  prompt: string;
  /** 빈칸 문제: 빈칸 앞과 뒤의 글 (띄어쓰기까지 그대로. 한국어 조사는 앞말에 붙는다) */
  around?: [string, string];
  kindLabel: string;
  /** [왼쪽 답, 오른쪽 답] */
  options: [string, string];
  answer: string;
}

/** 오답노트: 베트남어 단어 → 점수. 틀리면 1, 맞힐 때마다 +1, 3이 되면 빠진다 */
export type WrongNote = Record<string, number>;

/** 한글 자모에서 헷갈리는 소리를 하나로: ㄱㅋㄲ, ㄷㅌㄸ, ㅂㅍㅃ, ㅅㅆ, ㅈㅊㅉ. 받침은 뺀다(밥·밤·방) */
const LIKE: Record<string, string> = { ᄏ: 'ᄀ', ᄁ: 'ᄀ', ᄐ: 'ᄃ', ᄄ: 'ᄃ', ᄑ: 'ᄇ', ᄈ: 'ᄇ', ᄊ: 'ᄉ', ᄎ: 'ᄌ', ᄍ: 'ᄌ' };

/**
 * 성조·모음 부호를 뗀 기본 글자. bạn·bán·bàn → "ban", mua·mưa → "mua", chợ·chờ → "cho".
 * 한국어는 방·빵·밥, 공·콩, 자요·짜요처럼 첫소리와 받침만 다른 것이 같은 값이 된다.
 * 이 값이 같은 단어끼리는 "소리가 비슷해서 헷갈리는 짝"이다.
 */
export function toneBase(vi: string): string {
  let base = baseCache.get(vi);
  if (base === undefined) {
    base = vi
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u11a8-\u11ff]/g, '')
      .replace(/[\u1101-\u1111]/g, (x) => LIKE[x] ?? x)
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
    baseCache.set(vi, base);
  }
  return base;
}
/** 단어마다 한 번만 계산 (짝을 찾을 때 모든 단어끼리 비교하므로 매번 하면 퀴즈가 뜰 때 멈칫한다) */
const baseCache = new Map<string, string>();

const noEnd = (s: string) => s.normalize('NFD').replace(/[\u11a8-\u11ff]/g, '');
const endOnly = (s: string) => s.normalize('NFD').replace(/[\u1101-\u1111]/g, (x) => LIKE[x] ?? x);
/** 한국어는 첫소리만 다르거나(방·빵) 받침만 다른(밥·밤) 것만 짝. 둘 다 다르면(저·천) 헷갈리지 않는다 */
const oneApart = (a: string, b: string): boolean => !/[가-힣]/.test(a) || noEnd(a) === noEnd(b) || endOnly(a) === endOnly(b);

/** word와 기본 글자가 같은 다른 단어들 (성조 구별 문제의 오답 보기 후보) */
export function toneSiblings(words: readonly Word[], word: Word): Word[] {
  const base = toneBase(word.vi);
  return words.filter((w) => w !== word && w.vi !== word.vi && toneBase(w.vi) === base && oneApart(w.vi, word.vi));
}

/** 성조만 다른 짝이 있는 단어 */
export const paired = (words: readonly Word[]): Word[] => words.filter((w) => toneSiblings(words, w).length > 0);

/**
 * 성조 구별 문제를 하나 만든다. 짝은 지금까지 나온 단어(learned) 전체에서 찾는다
 * (스테이지 주제 안에는 짝이 거의 없다: tôi는 자기소개, tối는 시간). 짝이 하나도 없으면 null.
 * 오답노트에 있는 단어에 짝이 있으면 그것부터
 */
export function makeToneQuestion(learned: readonly Word[], note: WrongNote, rng: Rng, recent: readonly string[] = []): Question | null {
  const pairs = paired(learned);
  if (!pairs.length) return null;
  const all = rested(pairs, recent);
  const weak = all.filter((w) => w.vi in note);
  const word = pick(rng, weak.length && rng() < CONFIG.quiz.reviewChance ? weak : all);
  return makeQuestion(learned, {}, rng, 0, 1, word);
}

/** 성조 문제의 두 보기를 뜻과 함께 [정답, 다른 말]. 성조 문제가 아니면 null (틀린 뒤 나란히 보여 주기) */
export function tonePair(q: Question, words: readonly Word[]): [Word, Word] | null {
  if (q.kind !== 'tone') return null;
  const other = words.find((w) => w.vi !== q.answer && q.options.includes(w.vi));
  return other ? [q.word, other] : null;
}

/** 받침 뒤 / 받침 없는 말 뒤에 오는 한국어 조사 */
const PARTICLES = koreanTalk.particles as [string, string][];
/** 조사를 고르는 빈칸 문제면 그 두 조사 [받침 뒤, 받침 없을 때]. 틀렸을 때 규칙을 알려 주려고 */
export const particlePair = (q: Question): [string, string] | null =>
  (q.kind === 'blank' && PARTICLES.find((p) => p.every((x) => q.options.includes(x)))) || null;

/**
 * 처음 만난 말을 틀린 뒤 바로 다시 묻는 문제 (결정 #57): 같은 말을 거꾸로 묻는다
 * (뜻을 골랐으면 이번엔 말을 고르기). 거꾸로 만들 수 없는 문제는 보기 순서만 섞는다.
 */
export function secondChance(q: Question, words: readonly Word[], rng: Rng): Question {
  const wrong = q.options.find((o) => o !== q.answer)!;
  const other = q.kind === 'normal' ? words.find((w) => (q.viToKo ? w.ko : w.vi) === wrong) : undefined;
  if (!other) return { ...q, options: shuffle(rng, [...q.options]) as [string, string] };
  const viToKo = !q.viToKo;
  const [a, b] = shuffle(rng, viToKo ? [q.word.ko, other.ko] : [q.word.vi, other.vi]);
  return {
    ...q,
    viToKo,
    prompt: viToKo ? q.word.vi : q.word.ko,
    kindLabel: q.word.read ? (viToKo ? L('어떻게 읽을까?') : L('어느 글자일까?')) : viToKo ? L('무슨 뜻?') : L('베트남어로?'),
    options: [a, b],
    answer: viToKo ? q.word.ko : q.word.vi,
  };
}

/** 최근에 나온 단어를 뺀 목록. 다 빠지면 원래대로 */
export function rested<W extends { vi: string }>(words: readonly W[], recent: readonly string[]): readonly W[] {
  const left = recent.length ? words.filter((w) => !recent.includes(w.vi)) : words;
  return left.length ? left : words;
}

/**
 * 2지선다 문제 만들기. 40% 확률로 오답노트 단어를 먼저 낸다.
 * 고른 단어에 성조만 다른 짝이 있으면 toneChance 확률로 성조 구별 문제를 낸다.
 * force: 이 단어를 낸다 (부활한 복습 단어). 오답 보기는 words에서 고른다.
 * recent: 최근에 나온 단어. 이번에는 고르지 않는다 (오답노트 단어도. 오답 보기로는 나올 수 있음)
 * related: 오답 보기를 정답과 관련 있는 것으로 (회화는 짝 문장, 단어는 같은 주제). 뒤 스테이지의 난이도 (stage-design.md 5절)
 */
export function makeQuestion(
  words: readonly Word[],
  note: WrongNote,
  rng: Rng,
  reviewChance: number = CONFIG.quiz.reviewChance,
  toneChance: number = CONFIG.quiz.toneChance,
  force?: Word,
  related = false,
  recent: readonly string[] = [],
): Question {
  if (words.length < 2) throw new Error('퀴즈에는 단어가 2개 이상 필요');
  const wrongKeys = Object.keys(note).filter((vi) => !recent.includes(vi));
  let word: Word | undefined = force;
  if (!word && wrongKeys.length && rng() < reviewChance) {
    const key = pick(rng, wrongKeys);
    word = words.find((w) => w.vi === key);
  }
  if (!word) word = pick(rng, rested(words, recent));
  const siblings = toneSiblings(words, word);
  if (siblings.length && rng() < toneChance) {
    const sib = pick(rng, siblings);
    const [a, b] = shuffle(rng, [word.vi, sib.vi]);
    return { word, kind: 'tone', viToKo: false, prompt: word.ko, kindLabel: word.read ? L('어느 글자일까?') : L('성조 주의 · 베트남어로?'), options: [a, b], answer: word.vi };
  }
  if (word.blank && rng() < CONFIG.quiz.blankChance) {
    const [right, wrong, before] = word.blank;
    const at = before?.length ?? word.vi.indexOf(right);
    const [a, b] = shuffle(rng, [right, wrong]);
    return { word, kind: 'blank', viToKo: false, prompt: word.ko, around: [word.vi.slice(0, at), word.vi.slice(at + right.length)], kindLabel: L('빈칸에 들어갈 말은?'), options: [a, b], answer: right };
  }
  // 같은 단어나 뜻·글자가 같은 단어는 오답 보기로 쓰지 않는다
  let other = related ? relatedFoil(words, word, rng) : undefined;
  if (!other) do other = pick(rng, words);
  while (other.vi === word.vi || other.ko === word.ko);
  const viToKo = rng() < 0.5;
  const [a, b] = shuffle(rng, viToKo ? [word.ko, other.ko] : [word.vi, other.vi]);
  return {
    word,
    kind: 'normal',
    viToKo,
    prompt: viToKo ? word.vi : word.ko,
    kindLabel: word.read ? (viToKo ? L('어떻게 읽을까?') : L('어느 글자일까?')) : viToKo ? L('무슨 뜻?') : L('베트남어로?'),
    options: [a, b],
    answer: viToKo ? word.ko : word.vi,
  };
}

/**
 * 듣기 문제로 바꾸기: 뜻 고르기(베트남어 → 한국어)만. 소리가 먼저 나오고 글자는 조금 뒤에 나타난다.
 * 몰라서 손해 보지 않게 이미 맞혀 본 말(known)에만 쓴다.
 */
export function toHearing(q: Question, known: boolean, rng: Rng, chance: number = CONFIG.quiz.hearChance): Question {
  if (!known || q.kind !== 'normal' || !q.viToKo || rng() >= chance) return q;
  return { ...q, kind: 'hear', kindLabel: L('잘 들어 보세요') };
}

/**
 * 대답 고르기로 바꾸기: 몬스터가 베트남어로 말을 걸고, 알맞은 베트남어 대답을 고른다.
 * 한국어가 하나도 없으므로 이미 맞혀 본 말(known)에만 쓴다.
 */
export function toReply(q: Question, known: boolean, rng: Rng, chance: number = CONFIG.quiz.replyChance): Question {
  const reply = q.word.reply;
  if (!known || !reply || (q.kind !== 'normal' && q.kind !== 'blank') || rng() >= chance) return q;
  const [a, b] = shuffle(rng, [reply[0], reply[2]]);
  return { word: q.word, kind: 'reply', viToKo: false, prompt: q.word.vi, kindLabel: L('뭐라고 대답할까?'), options: [a, b], answer: reply[0] };
}

/** 최종 보스의 마지막 대화: 남은 문제 수(need)에 맞는 대사. 틀리면 처음부터 다시 말을 건다. 아직 못 맞혀 본 말이면 null (보통 문제로) */
export function bossLine(talk: readonly string[], need: number, words: readonly Word[], known: (vi: string) => boolean): Word | null {
  const vi = talk[talk.length - need];
  return (vi !== undefined && known(vi) && words.find((w) => w.vi === vi && w.reply)) || null;
}

/** 답한 뒤 보여 주고 들려줄 말과 뜻: 대답 고르기는 그 대답, 나머지는 문제의 단어 */
export const lesson = (q: Question): { vi: string; ko: string } => (q.kind === 'reply' && q.word.reply ? { vi: q.word.reply[0], ko: q.word.reply[1] } : { vi: q.word.vi, ko: q.word.ko });

/** 막타에 터져 나올 글자: 배우는 말. 한글 자모는 낱자만 크게 띄우면 막대기처럼 보여서 읽는 법을 같이 */
export const finisher = (q: Question): string => (q.word.read ? `${q.word.vi} = ${q.word.ko}` : lesson(q).vi);

/** 듣기 문제의 글자가 나타날 때까지(초): 말이 길수록 늦게, 소리가 끝난 뒤에 */
export const hearWait = (vi: string, c: { hearReveal: number; hearPerSyllable: number } = CONFIG.quiz): number => c.hearReveal + c.hearPerSyllable * (vi.match(/[가-힣]/g)?.length ?? vi.trim().split(/\s+/).length);

/** 정답과 관련 있는 오답 보기: 짝 문장(similarChance) → 같은 주제의 다른 말. 없으면 undefined */
function relatedFoil(words: readonly Word[], word: Word, rng: Rng): Word | undefined {
  const pair = word.pair ? words.find((w) => w.vi === word.pair) : undefined;
  if (pair && rng() < CONFIG.quiz.similarChance) return pair;
  const same = words.filter((w) => w.topic === word.topic && w.vi !== word.vi && w.ko !== word.ko);
  return same.length ? pick(rng, same) : undefined;
}

/** 결과 화면의 "되찾기": 틀린 말의 뜻 보기 두 개. 성조를 헷갈렸으면 그 짝의 뜻을 오답으로 (같은 실수를 다시 짚어 보게) */
export function recallChoices(words: readonly Word[], word: Word, mixed: { ko: string } | undefined, rng: Rng): [string, string] {
  let foil = mixed?.ko ?? relatedFoil(words, word, rng)?.ko;
  while (!foil || foil === word.ko) foil = pick(rng, words).ko;
  const [a, b] = shuffle(rng, [word.ko, foil]);
  return [a, b];
}

/** side: 0 왼쪽, 1 오른쪽, null 시간 초과 */
export const isCorrect = (q: Question, side: 0 | 1 | null): boolean => side !== null && q.options[side] === q.answer;

/** 오답노트 갱신. 원본은 건드리지 않고 새 객체를 돌려준다 */
export function updateWrongNote(note: WrongNote, vi: string, correct: boolean, clearAt: number = CONFIG.quiz.reviewClearAt): WrongNote {
  const next = { ...note };
  if (!correct) next[vi] = 1;
  else if (next[vi]) {
    next[vi]++;
    if (next[vi] >= clearAt) delete next[vi];
  }
  return next;
}

/** 퀴즈 한 문제의 결과로 고블린에게 일어나는 일 */
export type QuizOutcome =
  | { kind: 'next'; remaining: number } // 대장: 한 문제 더
  | { kind: 'kill' } // 처치
  | { kind: 'recover'; hp: number; remaining: number }; // 오답: HP 회복 후 전투 재개, 필요 문제 수 초기화

/**
 * remaining: 이번 문제를 풀기 전 남은 문제 수 (일반 1, 대장 처음엔 2)
 * quizCount: 이 적의 원래 필요 문제 수 (오답이면 처음부터 다시)
 */
export function resolveQuiz(remaining: number, correct: boolean, maxHp: number, quizCount: number): QuizOutcome {
  if (!correct) return { kind: 'recover', hp: recoverHp(maxHp), remaining: quizCount };
  const left = remaining - 1;
  return left > 0 ? { kind: 'next', remaining: left } : { kind: 'kill' };
}
