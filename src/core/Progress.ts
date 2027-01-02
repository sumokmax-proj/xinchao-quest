import { L } from './Lang';
import { CONFIG } from '../config';
import type { HeroStats } from '../combat/rules';

/**
 * 판이 끝나도 남는 진행 기록. 전부 순수 함수로 다룬다 (three·DOM 없음 → 단위 테스트 가능).
 * 원본 객체는 바꾸지 않고 새 객체를 돌려준다.
 */

/** 검사의 누적 성장과 기록 */
export interface Profile {
  level: number;
  exp: number;
  gold: number;
  kills: number; // 지금까지 처치한 적
  correct: number; // 지금까지 맞힌 문제
  answered: number; // 지금까지 푼 문제 (시간 초과 포함)
  runs: number; // 시작한 판 수
  clears: number; // 클리어한 판 수
  seconds: number; // 총 플레이 시간(초)
  ended: number; // 엔딩을 본 횟수
  hpLost: number; // 잃은 HP (0 = 가득). 스테이지가 끝나도 이어지고 마을에 가면 0 (결정 #30)
  failStage: number; // 마지막으로 진 스테이지 번호(0부터)
  hunt: number; // 끝없는 사냥터 최고 기록 (도달한 웨이브)
  week: string; // 이번 주의 대장을 마지막으로 잡은 주 (월요일 날짜, '' = 아직)
  weeks: number; // 지금까지 잡은 주의 수
  fails: number; // 거기서 연속으로 진 횟수 (이기거나 다른 스테이지에서 지면 다시 셈)
}

/** 단어 하나의 학습 기록 (단어 도감). 처음 맞힌 순간 도감에 들어간다 */
export interface DexEntry {
  right: number;
  wrong: number;
  first: number; // 처음 맞힌 시각 (Date.now() 값). 0이면 아직 못 맞힘
}

export type Dex = Record<string, DexEntry>;

export const freshProfile = (): Profile => ({ level: 1, exp: 0, gold: 0, kills: 0, correct: 0, answered: 0, runs: 0, clears: 0, seconds: 0, ended: 0, hpLost: 0, failStage: 0, fails: 0, hunt: 0, week: '', weeks: 0 });

/** 판을 시작할 때 HP: 잃은 만큼 빼되 최소 1 (마을에서 가득 채운 뒤면 hpLost = 0) */
export const startHp = (maxHp: number, hpLost: number): number => Math.max(1, Math.min(maxHp, maxHp - hpLost));

/** 이긴 뒤 마을에서 쉬고 가는 게 나은가 (남은 HP가 적음) */
export const shouldRest = (hp: { now: number; max: number } | null, below = CONFIG.player.restBelow): boolean => !!hp && hp.now < hp.max * below;

/** 레벨에서 공격력·최대 HP를 계산한다. hp는 가득 (이어지는 HP는 startHp로 덮어씀) */
export function heroStatsFor(level: number, exp: number, p = CONFIG.player, l = CONFIG.level): HeroStats {
  const maxHp = p.maxHp + (level - 1) * l.maxHpPerLevel;
  return { level, exp, attack: p.attack + (level - 1) * l.attackPerLevel, hp: maxHp, maxHp };
}

/** 판이 끝났을 때 연속 패배 수. 다른 스테이지를 이긴 것은 막힌 곳의 기록을 지우지 않는다 (가서 재료를 모아 오는 중일 수 있음) */
export function countFail(p: Profile, stage: number, win: boolean): Profile {
  if (win) return p.failStage === stage ? { ...p, fails: 0 } : p;
  return { ...p, failStage: stage, fails: p.failStage === stage ? p.fails + 1 : 1 };
}

/** 거듭 진 스테이지에서 받는 피해를 줄이는 비율 */
export function mercyGuard(p: Profile, stage: number, m = CONFIG.mercy): number {
  return p.failStage === stage && p.fails >= m.after ? Math.min(m.max, (p.fails - m.after + 1) * m.perLoss) : 0;
}

/** 도감에 들어 있나 (한 번이라도 맞혔나) */
export const isCollected = (dex: Dex, vi: string): boolean => (dex[vi]?.first ?? 0) > 0;

/** 문제 하나를 풀었을 때 도감 기록. newlyLearned: 이번에 처음 맞혀서 도감에 들어갔나 */
export function recordAnswer(dex: Dex, vi: string, correct: boolean, now: number): { dex: Dex; newlyLearned: boolean } {
  const prev = dex[vi] ?? { right: 0, wrong: 0, first: 0 };
  const newlyLearned = correct && prev.first === 0;
  const entry: DexEntry = {
    right: prev.right + (correct ? 1 : 0),
    wrong: prev.wrong + (correct ? 0 : 1),
    first: newlyLearned ? now : prev.first,
  };
  return { dex: { ...dex, [vi]: entry }, newlyLearned };
}

/** 도감 진행률: 전체 단어 중 몇 개를 모았나 */
export function dexProgress(dex: Dex, allWords: readonly { vi: string }[]): { collected: number; total: number } {
  const collected = allWords.filter((w) => isCollected(dex, w.vi)).length;
  return { collected, total: allWords.length };
}

const num = (v: unknown, min: number, def: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : def);

/** 저장소에서 읽은 값이 깨져 있어도 안전한 Profile로 고친다 */
export function sanitizeProfile(raw: unknown): Profile {
  const d = freshProfile();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  return {
    level: num(r.level, 1, d.level),
    exp: num(r.exp, 0, d.exp),
    gold: num(r.gold, 0, d.gold),
    kills: num(r.kills, 0, d.kills),
    correct: num(r.correct, 0, d.correct),
    answered: num(r.answered, 0, d.answered),
    runs: num(r.runs, 0, d.runs),
    clears: num(r.clears, 0, d.clears),
    seconds: num(r.seconds, 0, d.seconds),
    ended: num(r.ended, 0, d.ended),
    hpLost: num(r.hpLost, 0, d.hpLost),
    failStage: num(r.failStage, 0, 0),
    fails: num(r.fails, 0, 0),
    hunt: num(r.hunt, 0, 0),
    week: typeof r.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.week) ? r.week : '',
    weeks: num(r.weeks, 0, 0),
  };
}

export function sanitizeDex(raw: unknown): Dex {
  const out: Dex = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [vi, e] of Object.entries(raw as Record<string, unknown>)) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    out[vi] = { right: num(r.right, 0, 0), wrong: num(r.wrong, 0, 0), first: num(r.first, 0, 0) };
  }
  return out;
}

/* ---------- 단어 도감 화면용 정리 ---------- */

export interface BookEntry {
  vi: string;
  ko: string;
  collected: boolean;
  right: number;
  wrong: number;
}

export interface BookTopic {
  topic: string;
  collected: number;
  total: number;
  entries: BookEntry[];
}

export interface WrongEntry {
  vi: string;
  ko: string;
  score: number; // 1 = 방금 틀림. clearAt이 되면 오답노트에서 빠진다
}

/** 단어 도감: 주제별로 묶고 (단어 파일 순서 유지), 주제마다 모은 수 */
export function buildDex(words: readonly { vi: string; ko: string; topic?: string }[], dex: Dex): BookTopic[] {
  const topics = new Map<string, BookTopic>();
  for (const w of words) {
    const name = w.topic ?? L('기타');
    let t = topics.get(name);
    if (!t) topics.set(name, (t = { topic: name, collected: 0, total: 0, entries: [] }));
    const e = dex[w.vi];
    const collected = isCollected(dex, w.vi);
    t.entries.push({ vi: w.vi, ko: w.ko, collected, right: e?.right ?? 0, wrong: e?.wrong ?? 0 });
    t.total++;
    if (collected) t.collected++;
  }
  return [...topics.values()];
}

/** 오답노트 목록: 점수가 낮은(최근에 틀린) 단어부터. 단어 파일에 없는 단어는 뺀다 */
export function buildWrongList(words: readonly { vi: string; ko: string }[], note: Record<string, number>): WrongEntry[] {
  const out: WrongEntry[] = [];
  for (const [vi, score] of Object.entries(note)) {
    const w = words.find((x) => x.vi === vi);
    if (w) out.push({ vi, ko: w.ko, score });
  }
  return out.sort((a, b) => a.score - b.score);
}
