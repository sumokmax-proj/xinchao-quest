import { L } from './Lang';
import { CONFIG } from '../config';
import type { StageData, StageRecord, StageRecords } from './Stages';

/**
 * 반복 플레이 (순수 로직, stage-design.md 7절): 도전 배지, 심화 버전, 약점 단어 유령.
 */
export type BadgeId = 'nohit' | 'streak' | 'treasure' | 'swift';

/** learn: 학습 행동(퀴즈)으로 얻는 배지 → 처음 얻을 때 재료를 준다. 나머지는 배지만 (결정 #15) */
export const BADGES: { id: BadgeId; name: string; learn: boolean }[] = [
  { id: 'streak', name: L`연속 정답 ${CONFIG.replay.streakGoal}`, learn: true },
  { id: 'treasure', name: L('보물 퀴즈'), learn: true },
  { id: 'swift', name: L`${CONFIG.replay.swiftSeconds / 60}분 안에`, learn: false },
  { id: 'nohit', name: L('안 맞고'), learn: false },
];

/** 이번 판에서 이룬 배지 (이겼을 때만) */
export function badgesFor(run: { win: boolean; hurt: number; maxStreak: number; chests: number; chestTotal: number; seconds: number }, c = CONFIG.replay): BadgeId[] {
  if (!run.win) return [];
  const ok: Record<BadgeId, boolean> = {
    streak: run.maxStreak >= c.streakGoal,
    treasure: run.chestTotal > 0 && run.chests >= run.chestTotal,
    swift: run.seconds <= c.swiftSeconds,
    nohit: run.hurt === 0,
  };
  return BADGES.map((b) => b.id).filter((id) => ok[id]);
}

/** 기록에 배지를 더한다. fresh: 이번에 처음 얻은 것 */
export function recordBadges(records: StageRecords, id: string, got: readonly BadgeId[], hard: boolean): { records: StageRecords; fresh: BadgeId[] } {
  const prev: StageRecord = records[id] ?? { clears: 0, best: 0, stars: 0 };
  const have = prev.badges ?? [];
  const fresh = got.filter((b) => !have.includes(b));
  const next: StageRecord = { ...prev };
  if (fresh.length) next.badges = [...have, ...fresh];
  if (hard) next.hard = (prev.hard ?? 0) + 1;
  return { records: { ...records, [id]: next }, fresh };
}

/** 지금 레벨에 맞는 스테이지 (보통 도착 레벨 기준, index부터). 자음·모음 스테이지는 세기의 기준이 아니다 */
export function refStage(stages: readonly StageData[], level: number, from = 0, c = CONFIG.replay): StageData {
  const core = stages.filter((s) => s.id !== 'hangul');
  let at = Math.max(0, core.indexOf(stages[from]));
  while (at + 1 < core.length && level >= c.arrival[at + 1]) at++;
  return core[at];
}

/**
 * 심화 버전의 스테이지 데이터. 몬스터 세기는 지금 레벨에 맞는 스테이지의 배율 + hardBoost
 * → 1스테이지의 심화도 나중에 하면 나중만큼 세다 (언제 다시 해도 할 만하게).
 * 퀴즈는 한 단계 어렵게: 오답 보기가 늘 관련 있는 말
 */
export function hardStage(stages: readonly StageData[], index: number, level: number, c = CONFIG.replay): StageData {
  const st = stages[index];
  const ref = refStage(stages, level, index, c);
  const over = Math.max(0, level - c.arrival[c.arrival.length - 1]);
  const grow = 1 + over * c.perLevelOver;
  return { ...st, power: ref.power, hp: (ref.hp ?? 1) * c.hardHp * grow, damage: Math.max((ref.refDamage ?? ref.damage) * c.hardDamage, st.damage * c.hardOver) * grow, related: true, hard: true };
}

/** 이 스테이지에서 유령이 될 단어: 오답노트에 있는 이 스테이지 주제의 단어 (최대 max개) */
export const ghostWords = <W extends { vi: string }>(main: readonly W[], wrong: Record<string, number>, max = CONFIG.replay.ghosts): W[] => main.filter((w) => w.vi in wrong).slice(0, max);
