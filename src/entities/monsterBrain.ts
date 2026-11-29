import { DIRS, manhattan, type Cell, type Step } from '../world/Grid';

/**
 * RPG 몬스터(M6)의 판단. three와 분리된 순수 함수라 단위 테스트로 확인한다.
 * 고블린·동물의 기본 판단은 goblinBrain.ts.
 */

type Open = (c: number, r: number) => boolean;

const SIDES: Step[] = [DIRS.up, DIRS.right, DIRS.down, DIRS.left];

/**
 * 늑대 무리의 포위 자리 나누기.
 * 플레이어의 네 옆칸 중 서로 다른 칸을 한 마리씩 맡는다 → 옆·뒤로 돌아 들어온다.
 * 단, **한 칸은 늘 비워 둔다** (네 옆칸이 다 막히면 빨간 예고를 피할 곳이 없으므로).
 * - isOpen: 벽·나무가 아니고, 무리가 아닌 다른 몬스터도 없는 칸
 * - 가까운 늑대부터 가까운 자리를 맡는다 (모든 짝 중 거리가 짧은 것부터)
 * 돌려주는 배열의 i번째 = wolves[i]가 갈 자리. 자리가 없으면 null (두 칸 떨어져서 기다림)
 */
export function assignPackSlots(wolves: readonly Cell[], player: Cell, isOpen: Open): (Cell | null)[] {
  const sides = SIDES.map((d) => ({ c: player.c + d.dc, r: player.r + d.dr })).filter((s) => isOpen(s.c, s.r));
  const limit = Math.max(0, sides.length - 1);
  const pairs: { w: number; s: number; d: number }[] = [];
  wolves.forEach((w, wi) => sides.forEach((s, si) => pairs.push({ w: wi, s: si, d: manhattan(w, s) })));
  pairs.sort((a, b) => a.d - b.d || a.w - b.w || a.s - b.s);
  const out: (Cell | null)[] = wolves.map(() => null);
  const used = new Set<number>();
  let n = 0;
  for (const p of pairs) {
    if (n >= limit) break;
    if (out[p.w] || used.has(p.s)) continue;
    out[p.w] = sides[p.s];
    used.add(p.s);
    n++;
  }
  return out;
}

/**
 * goal 칸까지 가는 가장 짧은 길의 첫 걸음 (너비 우선 탐색). 이미 goal이면 null, 길이 없어도 null.
 * isFree는 벽과 다른 몬스터·플레이어를 막힌 칸으로 본다.
 */
export function firstStepTo(me: Cell, goal: Cell, maxDepth: number, isFree: Open): Step | null {
  if (me.c === goal.c && me.r === goal.r) return null;
  const key = (c: number, r: number) => c * 1000 + r;
  const seen = new Set([key(me.c, me.r)]);
  let layer: { c: number; r: number; first: Step }[] = [];
  for (const d of SIDES) {
    const c = me.c + d.dc;
    const r = me.r + d.dr;
    if (!isFree(c, r)) continue;
    if (c === goal.c && r === goal.r) return d;
    seen.add(key(c, r));
    layer.push({ c, r, first: d });
  }
  for (let depth = 2; depth <= maxDepth && layer.length; depth++) {
    const next: typeof layer = [];
    for (const cur of layer)
      for (const d of SIDES) {
        const c = cur.c + d.dc;
        const r = cur.r + d.dr;
        if (seen.has(key(c, r)) || !isFree(c, r)) continue;
        if (c === goal.c && r === goal.r) return cur.first;
        seen.add(key(c, r));
        next.push({ c, r, first: cur.first });
      }
    layer = next;
  }
  return null;
}

/**
 * 자리를 못 받은 늑대: 플레이어와 두 칸 거리를 지키며 기다린다 (빈 옆칸이 생기면 들어옴).
 * 지금 거리 2면 그대로, 더 가까우면 한 칸 물러나고, 멀면 다가간다.
 */
export function holdDistanceStep(me: Cell, player: Cell, want: number, isFree: Open): Step | null {
  const d = manhattan(me, player);
  if (d === want) return null;
  let best: Step | null = null;
  let bestScore = Infinity;
  for (const s of SIDES) {
    const to = { c: me.c + s.dc, r: me.r + s.dr };
    if (!isFree(to.c, to.r)) continue;
    const score = Math.abs(manhattan(to, player) - want);
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best && bestScore < Math.abs(d - want) ? best : null;
}
