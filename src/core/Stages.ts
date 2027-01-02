import { L } from './Lang';
import { josa } from './korean';
import type { Rng } from './random';
import type { TwistId } from './Twist';
import type { WaveData } from './Waves';

/** 스테이지 하나 (src/data/stages.json) */
export interface StageData {
  id: string;
  name: string;
  map: string; // src/data/maps/<map>.json
  /** 이 스테이지에서 주로 나오는 단어 주제. 비어 있으면 모든 주제 */
  topics: string[];
  /** 적 HP·보상 배율 (1 = 기본) */
  power: number;
  /** HP만 더 곱하는 배율 (없으면 1). 전투를 길게 하되 EXP·골드는 그대로 두려고 따로 둔다 */
  hp?: number;
  /** 적 공격 피해 배율 (1 = 기본) */
  damage: number;
  /** 심화·이번 주의 대장이 기준으로 삼는 피해 (없으면 damage). 본편 난이도만 따로 맞추려고 둔다 (결정 #58) */
  refDamage?: number;
  waves: WaveData[];
  /** 맵을 좌우로 뒤집어 쓴다 */
  mirror?: boolean;
  /** 보스 스테이지 (배경음) */
  boss?: boolean;
  /** 오답노트 단어가 나올 확률 (없으면 quiz.reviewChance) */
  review?: number;
  /** 회화 스테이지 (7~10): 복습으로 섞는 것도 회화 주제만. 오답 보기는 짝 문장 */
  phrases?: boolean;
  /** 오답 보기를 같은 주제에서 (4스테이지부터) */
  related?: boolean;
  /** 이 확률로 성조 구별 문제를 따로 낸다 (4~6스테이지) */
  tone?: number;
  /** 구역을 비우면 말 조각이 흩어진다 (core/PhrasePieces.ts) */
  pieces?: boolean;
  /** 오늘의 변형으로 하는 중 (데이터에는 없고 Twist.twistStage가 붙임) */
  twist?: TwistId;
  /** 심화 버전으로 하는 중 (데이터에는 없고 Replay.hardStage가 붙임) */
  hard?: boolean;
}

/** 스테이지별 기록 (저장됨) */
export interface StageRecord {
  clears: number;
  best: number; // 가장 빠른 클리어 시간(초). 0이면 기록 없음
  stars: number; // 가장 좋았던 별 (0~3). 별은 퀴즈 정답률로 받는다
  badges?: string[]; // 도전 배지 (core/Replay.ts)
  hard?: number; // 심화 버전을 깬 횟수
}

/** 이번 판의 별: 졌으면 0, 클리어 1, 정답률 two 이상 2, three 이상 3 */
export function starsFor(win: boolean, correct: number, total: number, rule: { two: number; three: number }): number {
  if (!win) return 0;
  const acc = total > 0 ? correct / total : 0;
  return acc >= rule.three ? 3 : acc >= rule.two ? 2 : 1;
}
export type StageRecords = Record<string, StageRecord>;

/** 첫 스테이지는 처음부터, 나머지는 바로 앞 스테이지를 한 번이라도 깨면 열린다 */
export function isUnlocked(stages: readonly StageData[], records: StageRecords, index: number): boolean {
  if (index <= 0) return true;
  if (index >= stages.length) return false;
  // 예전에 깬 스테이지는 사이에 새 스테이지가 생겨도 계속 열려 있다
  if ((records[stages[index].id]?.clears ?? 0) > 0) return true;
  return (records[stages[index - 1].id]?.clears ?? 0) > 0;
}

/** 한 스테이지라도 깼나 (마을·판 보너스가 열리는 때). 나중에 앞에 스테이지가 생겨도(한글 표를 켠 사람) 그대로 */
export const hasBegun = (records: StageRecords): boolean => Object.values(records).some((r) => r.clears > 0);

/** 열린 스테이지 중 가장 뒤 (시작 화면에서 바로 이어 하기용) */
export function lastUnlocked(stages: readonly StageData[], records: StageRecords): number {
  let i = 0;
  while (i + 1 < stages.length && isUnlocked(stages, records, i + 1)) i++;
  return i;
}

/** 클리어 기록 갱신 (원본은 그대로) */
export function recordClear(records: StageRecords, id: string, seconds: number, stars = 1): StageRecords {
  const prev = records[id] ?? { clears: 0, best: 0, stars: 0 };
  const best = prev.best === 0 ? seconds : Math.min(prev.best, seconds);
  return { ...records, [id]: { ...prev, clears: prev.clears + 1, best, stars: Math.max(prev.stars, stars) } };
}

interface TopicWord {
  topic?: string;
}

/**
 * 스테이지에서 낼 단어 묶음.
 * main: 이 스테이지 주제 단어 / older: 앞 스테이지들 주제 단어 (복습용)
 * 주제가 비어 있는 스테이지(고블린 요새)는 앞 스테이지들의 단어 전부가 main.
 * 회화 스테이지(phrases)의 older는 회화 주제만 (7스테이지부터는 회화 표현만, stage-design.md 5절)
 */
export function stageWords<W extends TopicWord>(words: readonly W[], stages: readonly StageData[], index: number): { main: W[]; older: W[] } {
  const st = stages[index];
  const main = words.filter((w) => w.topic !== undefined && st.topics.includes(w.topic));
  const olderTopics = new Set(stages.slice(0, index).filter((s) => !st.phrases || s.phrases).flatMap((s) => s.topics));
  const older = words.filter((w) => w.topic !== undefined && olderTopics.has(w.topic) && !st.topics.includes(w.topic));
  return st.topics.length ? { main, older } : { main: older, older: [] };
}

/** 웨이브에 주제가 정해져 있으면 그 주제만 (자음·모음 스테이지: 모음 → 자음 → 글자 순서로) */
export const waveWords = <W extends TopicWord>(pools: { main: W[]; older: W[] }, topics: readonly string[] | undefined): { main: W[]; older: W[] } =>
  topics ? { main: pools.main.filter((w) => w.topic !== undefined && topics.includes(w.topic)), older: [] } : pools;

/** 이번 문제를 어느 묶음에서 낼지: olderChance 확률로 앞 스테이지 단어까지 섞은 묶음 */
export function pickPool<W>(pools: { main: W[]; older: W[] }, rng: Rng, olderChance: number): W[] {
  if (pools.older.length && rng() < olderChance) return [...pools.main, ...pools.older];
  return pools.main;
}

/**
 * 적 능력치에 스테이지 배율 적용 (반올림).
 * EXP는 배율의 제곱근만큼만 늘린다 (그대로 곱하면 레벨이 배율보다 빨리 올라 뒤 스테이지가 오히려 쉬워짐)
 */
export function scaleEnemy<T extends { hp: number; damage: number; exp: number; gold: number }>(stats: T, power: number, damage: number = power, hp = 1): T {
  return {
    ...stats,
    hp: Math.round(stats.hp * power * hp),
    damage: Math.round(stats.damage * damage),
    exp: Math.round(stats.exp * Math.sqrt(power)),
    gold: Math.round((stats.gold * power) / 500) * 500, // 동(đồng)은 500 단위로
  } as T;
}

/** 웨이브 번호(0부터)에 따른 HP 배율. 첫 웨이브는 스테이지 값 그대로 */
export const waveHp = (stageHp: number | undefined, wave: number, ramp: number): number => (stageHp ?? 1) * (1 + Math.max(0, wave) * ramp);

/** 저장소 값 검사 */
export function sanitizeStageRecords(raw: unknown): StageRecords {
  const out: StageRecords = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const r = v as Record<string, unknown>;
    const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
    // 별이 생기기 전에 깬 저장은 별 하나로
    out[id] = { clears: n(r.clears), best: n(r.best), stars: Math.min(3, Math.max(n(r.stars), n(r.clears) > 0 ? 1 : 0)) };
    if (Array.isArray(r.badges)) out[id].badges = r.badges.filter((x): x is string => typeof x === 'string');
    if (n(r.hard)) out[id].hard = n(r.hard);
  }
  return out;
}

/**
 * 엔딩 화면 제목: 마지막 스테이지의 마지막 웨이브 첫 몬스터(최종 보스) 이름과 장소로 만든다.
 * 스테이지를 더해도 글이 낡지 않게 (예전에는 "고블린 왕을 물리쳤어요!"가 박혀 있었음)
 */
export function finaleText(stages: readonly StageData[], nameOf: (kind: string) => string): { title: string; sub: string } {
  const last = stages[stages.length - 1];
  const boss = nameOf(last.waves[last.waves.length - 1].enemies[0]);
  const place = last.name.split(' · ')[0];
  return { title: L`${josa(boss, '을', '를')} 물리쳤어요!`, sub: L`마을 앞부터 ${place}까지, 베트남어로 길을 열었어요` };
}
