import { L } from './Lang';
import type { Cell } from '../world/Grid';
import { shuffle, type Rng } from './random';
import type { VillageQuestion } from './Village';

/**
 * 카페 일손 돕기 (순수 로직, stage-design.md 7절). 하루에 한 번.
 * 사장님이 베트남어로 주문을 불러 주면, 놓여 있는 음료에 부딪혀 개수만큼 담고 사장님에게 건넨다.
 * 숫자와 음료 이름을 알아들어야 한다. 틀려도 잃는 것은 없고 뜻을 보여 준 뒤 같은 주문을 다시 듣는다.
 */
export interface Drink {
  vi: string;
  ko: string;
  color: string;
}
export interface CafeData {
  host: string; // NPC id
  stands: Cell[]; // 음료가 놓이는 칸 (drinks와 같은 순서)
  drinks: Drink[];
  ask: VillageQuestion; // right = 돕기, wrong = 다음에
}
/** 음료마다 몇 잔 (drinks와 같은 순서) */
export type Order = number[];

export const MAX_CUPS = 3;
const COUNT_VI = ['', 'một', 'hai', 'ba'];
const COUNT_KO = ['', L('한'), L('두'), L('세')];

/** 주문 세 번: 한 가지 → 두 가지 → 두 가지. 앞뒤 주문이 같지 않고, 두 가지면 잔 수가 서로 다르다 (무엇이 몇 잔인지 들어야 하게) */
export function makeOrders(kinds: number, rounds: number, rng: Rng): Order[] {
  const out: Order[] = [];
  while (out.length < rounds) {
    const order = Array.from({ length: kinds }, () => 0);
    const picks = shuffle(rng, order.map((_, i) => i)).slice(0, out.length ? 2 : 1);
    const cups = shuffle(rng, Array.from({ length: MAX_CUPS }, (_, i) => i + 1));
    picks.forEach((i, n) => (order[i] = cups[n]));
    if (out.length && sameOrder(order, out[out.length - 1])) continue;
    out.push(order);
  }
  return out;
}

const parts = (o: Order, drinks: readonly Drink[], say: (n: number, d: Drink) => string): string[] => o.flatMap((n, i) => (n ? [say(n, drinks[i])] : []));
export const orderVi = (o: Order, drinks: readonly Drink[]): string => `Cho tôi ${parts(o, drinks, (n, d) => `${COUNT_VI[n]} cốc ${d.vi}`).join(' và ')} nhé.`;
export const orderKo = (o: Order, drinks: readonly Drink[]): string => L`${parts(o, drinks, (n, d) => L`${d.ko} ${COUNT_KO[n]} 잔`).join(', ')} 주세요.`;

/** 음료에 한 번 부딪힘: 한 잔씩 늘고, 다 차면 다시 0 (잘못 담아도 되돌릴 수 있게) */
export const addCup = (tray: Order, i: number): Order => tray.map((n, k) => (k === i ? (n + 1) % (MAX_CUPS + 1) : n));
export const sameOrder = (a: Order, b: Order): boolean => a.length === b.length && a.every((n, i) => n === b[i]);
