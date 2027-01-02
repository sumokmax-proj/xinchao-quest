import { L } from './Lang';
import { CONFIG } from '../config';
import type { Cell } from '../world/Grid';

/**
 * 말의 파동 (순수 로직): 연속으로 need문제를 맞히고 처치하면, 둘레의 몬스터가 크게 다친다.
 * 마무리는 늘 말로 → HP 1까지만 깎는다.
 */

/** 칭찬 한마디 (하노이에서 실제로 쓰는 말) */
export const PRAISE: readonly { vi: string; ko: string }[] = [
  { vi: 'Giỏi lắm!', ko: L('아주 잘했어!') },
  { vi: 'Hay quá!', ko: L('멋지다!') },
  { vi: 'Tuyệt vời!', ko: L('훌륭해!') },
];

/** 답 하나 뒤의 칸 수. 틀리면 0, 다 차면 그대로 (처치할 때 터짐) */
export const nextChant = (n: number, ok: boolean, need: number = CONFIG.chant.need): number => (ok ? Math.min(need, n + 1) : 0);

/** 파동이 닿는 칸인가: 정사각형으로 radius칸 */
export const chantReaches = (from: Cell, to: Cell, radius = CONFIG.chant.radius): boolean => Math.max(Math.abs(from.c - to.c), Math.abs(from.r - to.r)) <= radius;

/** 파동을 맞은 뒤의 HP */
export const chantHp = (hp: number, maxHp: number, boss: boolean, c = CONFIG.chant): number => Math.min(hp, Math.max(1, hp - Math.round(maxHp * (boss ? c.bossHurt : c.hurt))));
