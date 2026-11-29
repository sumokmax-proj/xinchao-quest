import { DIRS, manhattan, type Cell, type Step } from '../world/Grid';

/**
 * 스켈레톤(M6)의 판단. three와 분리된 순수 함수.
 * - 전사: 앞을 방패로 막는다. 옆·뒤로 돌아가 때려야 한다. 돌아서는 데 시간이 걸린다
 * - 궁수: 일직선으로 쏘고, 가까이 오면 물러난다 (플레이어보다 느려서 구석으로 몰면 잡힘)
 */

type Open = (c: number, r: number) => boolean;

/** 바라보는 방향의 바로 앞 칸에서 때리면 방패에 막힌다 */
export function shieldBlocks(me: Cell, facing: Step, attacker: Cell): boolean {
  return attacker.c === me.c + facing.dc && attacker.r === me.r + facing.dr;
}

/** 옆칸에 있는 플레이어 쪽 방향 (옆칸이 아니면 null) */
export function stepToward(me: Cell, target: Cell): Step | null {
  if (manhattan(me, target) !== 1) return null;
  return { dc: target.c - me.c, dr: target.r - me.r };
}

export const sameStep = (a: Step, b: Step): boolean => a.dc === b.dc && a.dr === b.dr;

/**
 * 전사가 옆칸의 플레이어를 보고 할 일.
 * - 이미 플레이어를 보고 있으면 공격 (방패는 앞에 그대로)
 * - 아니면 돌아서기 시작. 다 돌 때까지(turnTime) 공격하지 못한다 → 그 사이가 때릴 기회
 */
export function warriorDecision(facing: Step, me: Cell, player: Cell): 'attack' | 'turn' | 'none' {
  const want = stepToward(me, player);
  if (!want) return 'none';
  return sameStep(facing, want) ? 'attack' : 'turn';
}

/**
 * 플레이어가 방패를 피해 때릴 수 있는 칸: 전사의 옆칸 중 앞칸이 아닌 빈 칸.
 * (자동 플레이 봇과 테스트용)
 */
export function flankCells(me: Cell, facing: Step, isOpen: Open): Cell[] {
  return Object.values(DIRS)
    .filter((d) => !sameStep(d, facing))
    .map((d) => ({ c: me.c + d.dc, r: me.r + d.dr }))
    .filter((c) => isOpen(c.c, c.r));
}

/**
 * 궁수가 물러날 걸음: 플레이어가 keep칸보다 가까우면, 멀어지는 칸 중 사방이 더 트인 칸.
 * 물러날 곳이 없으면(구석) null → 그 자리에서 쏜다.
 */
export function retreatStep(me: Cell, player: Cell, keep: number, isFree: Open): Step | null {
  const d = manhattan(me, player);
  if (d >= keep) return null;
  let best: Step | null = null;
  let bestScore = -Infinity;
  for (const s of Object.values(DIRS)) {
    const to = { c: me.c + s.dc, r: me.r + s.dr };
    if (!isFree(to.c, to.r)) continue;
    const nd = manhattan(to, player);
    if (nd <= d) continue;
    const open = Object.values(DIRS).filter((n) => isFree(to.c + n.dc, to.r + n.dr)).length;
    const score = nd * 10 + open;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

/**
 * 궁수가 쏘기 좋은 자리로 가는 걸음: 플레이어와 같은 줄(가로·세로)이 되도록 옆으로 비킨다.
 * 이미 같은 줄이면 null.
 */
export function lineUpStep(me: Cell, player: Cell, isFree: Open): Step | null {
  if (me.c === player.c || me.r === player.r) return null;
  // 가까운 축을 맞춘다
  const opts: Step[] =
    Math.abs(player.c - me.c) <= Math.abs(player.r - me.r)
      ? [{ dc: Math.sign(player.c - me.c), dr: 0 }, { dc: 0, dr: -Math.sign(player.r - me.r) }]
      : [{ dc: 0, dr: Math.sign(player.r - me.r) }, { dc: -Math.sign(player.c - me.c), dr: 0 }];
  return opts.find((s) => (s.dc || s.dr) && isFree(me.c + s.dc, me.r + s.dr)) ?? null;
}
