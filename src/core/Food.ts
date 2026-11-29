import type { ShopItem } from './Shop';

/**
 * 음식 효과 (순수 로직, 결정 #30). 음식마다 쓰임새가 다르다.
 * - 반미: 즉시 조금 회복 → 비상식
 * - 쌀국수: 몇 초에 걸쳐 크게 회복, 맞으면 남은 회복이 줄어듦 → 웨이브 사이에 미리 먹는 음식
 * - 분짜: 조금 회복 + 이번 웨이브 끝까지 공격력 → 공격용
 * - 에그커피: 다음 퀴즈 몇 개의 제한시간 + → 학습용
 */

/** 먹었을 때 생기는 일 (HP는 정수로 계산) */
export interface FoodUse {
  heal: number; // 즉시 회복량
  regen: Regen | null; // 천천히 회복
  waveAtk: number; // 이번 웨이브 공격력 +비율
  quizBoost: { seconds: number; count: number } | null;
}

/** 천천히 회복: 남은 양과 초당 회복량 */
export interface Regen {
  left: number;
  rate: number;
}

export function foodUse(item: ShopItem, maxHp: number): FoodUse {
  const regenTotal = Math.round(maxHp * (item.regen ?? 0));
  const time = item.regenTime ?? 0;
  return {
    heal: Math.round(maxHp * (item.heal ?? 0)),
    regen: regenTotal > 0 && time > 0 ? { left: regenTotal, rate: regenTotal / time } : null,
    waveAtk: item.waveAtk ?? 0,
    quizBoost: item.quizBoost && item.quizBoostCount ? { seconds: item.quizBoost, count: item.quizBoostCount } : null,
  };
}

/** 지금 먹어도 되나: 회복만 하는 음식은 HP가 가득이면 아낀다 (분짜·에그커피는 언제든) */
export function canEat(item: ShopItem, hp: number, maxHp: number): boolean {
  const onlyHeal = !item.waveAtk && !item.quizBoost;
  return !(onlyHeal && hp >= maxHp);
}

/** 천천히 회복을 dt초 진행. healed는 소수일 수 있다 (Game이 모아서 정수로 더함) */
export function tickRegen(r: Regen | null, dt: number): { regen: Regen | null; healed: number } {
  if (!r || dt <= 0) return { regen: r, healed: 0 };
  const healed = Math.min(r.left, r.rate * dt);
  const left = r.left - healed;
  return { regen: left > 1e-6 ? { ...r, left } : null, healed };
}

/** 맞으면 남은 회복이 keep 비율로 줄어든다 (쌀국수는 안전할 때 먹어야 제값) */
export function hurtRegen(r: Regen | null, keep: number): Regen | null {
  if (!r) return null;
  const left = r.left * keep;
  return left > 1e-6 ? { ...r, left } : null;
}

/** 정답으로 처치했을 때 회복량 (최대 HP 비율, 최소 1) */
export const answerHeal = (maxHp: number, ratio: number): number => Math.max(1, Math.round(maxHp * ratio));
