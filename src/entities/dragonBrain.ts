import { hasEscape } from '../combat/Telegraph';
import type { Rng } from '../core/random';
import type { Cell, Step } from '../world/Grid';

/**
 * 용(7스테이지 최종 보스, M6)의 공격 모양. three와 분리된 순수 함수.
 * HP 단계마다 쓸 수 있는 공격이 늘어난다:
 *   단계 0: 불 숨결(앞 부채꼴)
 *   단계 1: + 꼬리 휘두르기(뒤쪽) + 날개 바람(앞으로 넓게, 맞으면 밀려남)
 *   단계 2: + 날아올라 불덩이 비(플레이어 주변 여기저기, 안전한 칸이 꼭 남음)
 */
export type DragonAttack = 'breath' | 'tail' | 'gust' | 'meteor';

type Blocked = (c: number, r: number) => boolean;

/** 단계별로 쓸 수 있는 공격 */
export function dragonMoves(phase: number): DragonAttack[] {
  if (phase <= 0) return ['breath'];
  if (phase === 1) return ['breath', 'tail', 'gust'];
  return ['breath', 'tail', 'gust', 'meteor'];
}

/**
 * 이번에 쓸 공격. 플레이어가 등 뒤(바라보는 쪽 반대)에 있으면 꼬리, 아니면 단계의 공격을 돌아가며.
 * turn: 몇 번째 공격인지 (돌아가며 고르는 데 씀)
 */
export function chooseDragonAttack(phase: number, facing: Step, me: Cell, player: Cell, turn: number): DragonAttack {
  const moves = dragonMoves(phase);
  const behind = (player.c - me.c) * facing.dc + (player.r - me.r) * facing.dr < 0;
  if (behind && moves.includes('tail')) return 'tail';
  const front = moves.filter((m) => m !== 'tail');
  return front[turn % front.length];
}

/**
 * 이번에 시도할 공격 순서. first = chooseDragonAttack의 결과, shown = 새 공격을 이미 보여 준 단계.
 * - 단계가 막 올랐으면(phase > shown) 그 단계의 새 공격부터 (단계 퀴즈 뒤 바로 "공격이 늘었다"가 보임)
 * - 꼬리 차례면 꼬리만
 * - 아니면 이번 차례 공격부터 돌아가며 (닿지 않는 공격은 건너뛰고 다음 것)
 */
export function dragonOrder(phase: number, shown: number, first: DragonAttack): DragonAttack[] {
  const front: DragonAttack[] = dragonMoves(phase).filter((m) => m !== 'tail');
  const fresh = phase > shown;
  if (first === 'tail' && !fresh) return ['tail'];
  const lead = fresh ? front[front.length - 1] : first;
  const i0 = Math.max(0, front.indexOf(lead));
  return front.map((_, i) => front[(i0 + i) % front.length]);
}

/** 그 단계의 새 공격 (단계 0은 불 숨결) */
export const newestMove = (phase: number): DragonAttack => {
  const front = dragonMoves(phase).filter((m) => m !== 'tail');
  return front[front.length - 1];
};

const rot = (f: Step, fwd: number, side: number, me: Cell): Cell => ({
  // 앞(fwd)·옆(side) 좌표를 맵 좌표로: 옆 방향은 앞 방향을 90도 돌린 것
  c: me.c + f.dc * fwd - f.dr * side,
  r: me.r + f.dr * fwd + f.dc * side,
});

/** 불 숨결: 앞 1칸 → 2칸째 3칸 폭 → 3칸째 3칸 폭 → 4칸째 5칸 폭 (막힌 칸은 빠짐) */
export function breathCells(me: Cell, facing: Step, isBlocked: Blocked): Cell[] {
  const rows: [number, number][] = [
    [1, 0],
    [2, 1],
    [3, 1],
    [4, 2],
  ];
  const out: Cell[] = [];
  for (const [fwd, half] of rows) for (let s = -half; s <= half; s++) out.push(rot(facing, fwd, s, me));
  return out.filter((c) => !isBlocked(c.c, c.r));
}

/** 꼬리 휘두르기: 등 뒤 1~2칸, 폭 3칸 */
export function tailCells(me: Cell, facing: Step, isBlocked: Blocked): Cell[] {
  const out: Cell[] = [];
  for (const fwd of [-1, -2]) for (let s = -1; s <= 1; s++) out.push(rot(facing, fwd, s, me));
  return out.filter((c) => !isBlocked(c.c, c.r));
}

/** 날개 바람: 앞 1~3칸, 폭 3칸. 맞으면 바람 방향으로 밀려난다 */
export function gustCells(me: Cell, facing: Step, isBlocked: Blocked): Cell[] {
  const out: Cell[] = [];
  for (let fwd = 1; fwd <= 3; fwd++) for (let s = -1; s <= 1; s++) out.push(rot(facing, fwd, s, me));
  return out.filter((c) => !isBlocked(c.c, c.r));
}

/** 바람에 밀려난 뒤의 칸: 바람 방향으로 최대 n칸, 막힌 칸 앞에서 멈춤 */
export function pushedTo(player: Cell, dir: Step, n: number, isFree: (c: number, r: number) => boolean): Cell {
  let at = { ...player };
  for (let i = 1; i <= n; i++) {
    const next = { c: player.c + dir.dc * i, r: player.r + dir.dr * i };
    if (!isFree(next.c, next.r)) break;
    at = next;
  }
  return at;
}

/**
 * 불덩이 비: 플레이어 주변(거리 radius 안)의 칸 중 약 density만큼에 불덩이.
 * **늘 피할 수 있게**: 플레이어가 steps걸음 안에 갈 수 있는 안전 칸이 꼭 남도록, 안 되면 다시 뽑고,
 * 그래도 안 되면 플레이어 바로 옆 한 칸을 비운다.
 * isOpen: 걸을 수 있는 칸 (벽·다른 몬스터 제외)
 */
export function meteorCells(player: Cell, radius: number, density: number, steps: number, isOpen: (c: number, r: number) => boolean, rng: Rng): Cell[] {
  const area: Cell[] = [];
  for (let dr = -radius; dr <= radius; dr++)
    for (let dc = -radius; dc <= radius; dc++) {
      if (Math.abs(dc) + Math.abs(dr) > radius) continue;
      const c = { c: player.c + dc, r: player.r + dr };
      if (isOpen(c.c, c.r) || (dc === 0 && dr === 0)) area.push(c);
    }
  let cells: Cell[] = [];
  for (let tryNo = 0; tryNo < 8; tryNo++) {
    // 플레이어 칸은 늘 노린다 (가만히 있으면 맞음)
    cells = area.filter((c) => (c.c === player.c && c.r === player.r) || rng() < density);
    if (hasEscape(cells, player, isOpen, steps)) return cells;
  }
  // 마지막 수단: 플레이어 옆칸 하나를 비운다
  const side = [
    { c: player.c + 1, r: player.r },
    { c: player.c - 1, r: player.r },
    { c: player.c, r: player.r + 1 },
    { c: player.c, r: player.r - 1 },
  ].find((c) => isOpen(c.c, c.r));
  return side ? cells.filter((c) => !(c.c === side.c && c.r === side.r)) : cells;
}
