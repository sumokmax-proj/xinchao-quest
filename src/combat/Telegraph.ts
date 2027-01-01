import type { Cell } from '../world/Grid';
import { CONFIG } from '../config';

/**
 * 공격 모양 (몬스터마다 다름. 빨간 예고 칸의 모양이 곧 "어디로 피해야 하는지"를 알려준다)
 * - single: 바로 앞 1칸
 * - line2:  앞으로 2칸 일직선 (물소 들이받기) → 옆으로 피한다
 * - wide:   앞 칸과 그 좌우 (들개 물어뜯기) → 뒤로 물러난다
 * - ranged: 떨어져서 일직선으로 최대 range칸 (개구리 물총) → 줄에서 벗어난다
 * - slam:   자기 주변 8칸 (고블린 왕 내려찍기) → 두 칸 떨어진다
 * - pounce: 한 칸 떨어진 곳에서 2칸 뛰어들기 (늑대). 사이 칸 + 노리는 칸 → 옆으로 피한다
 * - smash3: 앞칸을 가운데로 3×3 내려찍기 (오우거) → 두 칸 떨어진다
 * - charge: 일직선 돌진 (오우거). 줄 전체 → 줄에서 벗어난다
 * - cross:  노린 칸을 가운데로 십자 (박쥐 급강하) → 대각선으로 피한다
 * - sides:  자기 양옆 두 칸씩 (게 집게) → 위아래로 비키고, 위아래에서 때린다
 * - breath·tail·gust·meteor: 용의 공격 (칸은 entities/dragonBrain.ts가 계산)
 */
export type AttackPattern = 'single' | 'line2' | 'wide' | 'ranged' | 'slam' | 'pounce' | 'smash3' | 'charge' | 'cross' | 'sides' | 'breath' | 'tail' | 'gust' | 'meteor';

/** 빨간 예고. 시간이 다 되면 그 칸들 중 하나에 플레이어가 아직 있을 때만 맞는다. */
export interface TelegraphState {
  cells: Cell[];
  elapsed: number;
  duration: number;
}

/** 0(막 시작) ~ 1(공격 순간) */
export const telegraphProgress = (t: TelegraphState): number => t.elapsed / t.duration;

export const telegraphDone = (t: TelegraphState): boolean => t.elapsed >= t.duration;

/** 예고가 끝난 순간, 플레이어가 예고 칸에 남아 있고 살아 있으면 맞는다 */
export const telegraphHits = (t: TelegraphState, player: Cell, playerHp: number): boolean =>
  playerHp > 0 && t.cells.some((c) => c.c === player.c && c.r === player.r);

type Blocked = (c: number, r: number) => boolean;

/**
 * 공격 모양대로 예고할 칸들. me: 몬스터 칸, target: 노리는 칸(플레이어).
 * 나무·벽 같은 막힌 칸은 빠진다. ranged는 막힌 칸에서 끊긴다.
 */
export function attackCells(pattern: AttackPattern, me: Cell, target: Cell, isBlocked: Blocked, range = 4): Cell[] {
  const dc = Math.sign(target.c - me.c);
  const dr = Math.sign(target.r - me.r);
  const open = (c: Cell) => !isBlocked(c.c, c.r);
  switch (pattern) {
    case 'single':
      return [{ ...target }];
    case 'line2':
      return [{ ...target }, { c: target.c + dc, r: target.r + dr }].filter(open);
    case 'wide': {
      // 앞 칸 + 공격 방향과 수직인 양옆
      const side = dc !== 0 ? { c: 0, r: 1 } : { c: 1, r: 0 };
      return [
        { c: target.c - side.c, r: target.r - side.r },
        { ...target },
        { c: target.c + side.c, r: target.r + side.r },
      ].filter(open);
    }
    case 'ranged': {
      const out: Cell[] = [];
      for (let i = 1; i <= range; i++) {
        const c = { c: me.c + dc * i, r: me.r + dr * i };
        if (!open(c)) break;
        out.push(c);
      }
      return out;
    }
    case 'slam': {
      const out: Cell[] = [];
      for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) if (c || r) out.push({ c: me.c + c, r: me.r + r });
      return out.filter(open);
    }
    case 'smash3': {
      const out: Cell[] = [];
      for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) out.push({ c: target.c + c, r: target.r + r });
      return out.filter((c) => open(c) && !(c.c === me.c && c.r === me.r));
    }
    case 'charge': {
      const out: Cell[] = [];
      for (let i = 1; i <= range; i++) {
        const c = { c: me.c + dc * i, r: me.r + dr * i };
        if (!open(c)) break;
        out.push(c);
      }
      return out;
    }
    case 'cross':
      return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([c, r]) => ({ c: target.c + c, r: target.r + r })).filter((c) => open(c) && !(c.c === me.c && c.r === me.r));
    case 'sides': {
      const out: Cell[] = [];
      for (const s of [-1, 1])
        for (let i = 1; i <= range; i++) {
          const c = { c: me.c + s * i, r: me.r };
          if (!open(c)) break;
          out.push(c);
        }
      return out;
    }
    case 'breath':
    case 'tail':
    case 'gust':
    case 'meteor':
      return []; // 용: Goblin이 dragonBrain으로 계산해 넘긴다
    case 'pounce':
      // 몬스터와 노리는 칸 사이 + 노리는 칸 (일직선 2칸 떨어져 있을 때만 쓴다: canPounce)
      return [{ c: me.c + dc, r: me.r + dr }, { ...target }].filter(open);
  }
}

/**
 * 뛰어들기: 같은 줄로 딱 2칸 떨어져 있고, 사이 칸이 비어 있으면 뛰어들 수 있다.
 * isFree는 벽·다른 몬스터를 모두 막힌 것으로 본다.
 */
export function canPounce(me: Cell, player: Cell, isFree: Blocked): boolean {
  const dc = player.c - me.c;
  const dr = player.r - me.r;
  if (!((Math.abs(dc) === 2 && dr === 0) || (Math.abs(dr) === 2 && dc === 0))) return false;
  return isFree(me.c + Math.sign(dc), me.r + Math.sign(dr));
}

/**
 * "피할 칸이 있다" 확인 (단위 테스트·자동 점검용).
 * 예고가 끝나기 전에 플레이어가 걸어갈 수 있는 칸(steps걸음 안, 빈 칸만 밟음) 중에
 * 예고 칸이 아닌 곳이 하나라도 있으면 true. 지금 서 있는 칸이 안전해도 true.
 */
export function hasEscape(cells: readonly Cell[], player: Cell, isOpen: (c: number, r: number) => boolean, steps: number): boolean {
  const danger = new Set(cells.map((c) => c.c + ',' + c.r));
  const seen = new Set([player.c + ',' + player.r]);
  let layer = [player];
  for (let s = 0; s <= steps; s++) {
    for (const p of layer) if (!danger.has(p.c + ',' + p.r)) return true;
    if (s === steps) break;
    const next: Cell[] = [];
    for (const p of layer)
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = { c: p.c + dc, r: p.r + dr };
        const key = n.c + ',' + n.r;
        if (seen.has(key) || !isOpen(n.c, n.r)) continue;
        seen.add(key);
        next.push(n);
      }
    layer = next;
  }
  return false;
}

/**
 * 이 공격을 지금 시작해도 되나: 내 빨간 칸에 이미 깔린 빨간 칸(다른 몬스터·함정)까지 합쳐도 피할 칸이 남을 때만.
 * 하나씩은 피할 수 있어도 둘이 겹쳐 갇히는 일을 막는다
 */
export const fairAttack = (cells: readonly Cell[], otherRed: readonly Cell[], player: Cell, isOpen: (c: number, r: number) => boolean, steps: number): boolean =>
  cells.length > 0 && hasEscape(otherRed.length ? [...cells, ...otherRed] : cells, player, isOpen, steps);

/**
 * 몬스터가 to로 걸어가면 빨간 칸 안의 플레이어가 갇히나. 그러면 걷지 않는다 (예고가 뜬 뒤에 퇴로를 막는 일이 없게).
 * 플레이어가 안전하거나 이미 길이 없으면 상관없음
 */
export function sealsPlayer(to: Cell, red: readonly Cell[], player: Cell, isOpen: (c: number, r: number) => boolean, steps = 3): boolean {
  if (!red.some((x) => x.c === player.c && x.r === player.r)) return false;
  return hasEscape(red, player, isOpen, steps) && !hasEscape(red, player, (c, r) => !(c === to.c && r === to.r) && isOpen(c, r), steps);
}

/** 예고의 다음 시각. hold(퀴즈 중)면 끝나기 grace초 전에서 기다린다: 움직일 수 없는 동안 맞지 않고, 퀴즈가 끝난 뒤 피할 틈이 남게 */
export const advanceTelegraph = (elapsed: number, dt: number, duration: number, hold: boolean, grace: number): number =>
  hold ? Math.min(elapsed + dt, Math.max(0, duration - grace)) : elapsed + dt;

/** 예고 시간 안에 플레이어가 걸을 수 있는 걸음 수 (한 칸 0.15초). 반응 시간 0.25초를 빼고 센다 */
export const escapeSteps = (telegraph: number, moveDuration: number, reaction = 0.25): number =>
  Math.max(0, Math.floor((telegraph - reaction) / moveDuration));

/** 원거리: 같은 줄(가로나 세로)에 있고, range칸 안이고, 사이에 막힌 칸이 없으면 쏠 수 있다 */
export function canShoot(me: Cell, player: Cell, range: number, isBlocked: Blocked): boolean {
  if (me.c !== player.c && me.r !== player.r) return false;
  const dist = Math.abs(me.c - player.c) + Math.abs(me.r - player.r);
  if (dist < 1 || dist > range) return false;
  const dc = Math.sign(player.c - me.c);
  const dr = Math.sign(player.r - me.r);
  for (let i = 1; i < dist; i++) if (isBlocked(me.c + dc * i, me.r + dr * i)) return false;
  return true;
}

/** 공격 모양별 예고 시간. 넓은 공격일수록 보고 피할 시간을 더 준다 */
export function telegraphTime(pattern: AttackPattern, base: number): number {
  if (pattern === 'slam') return base * 1.25; // 8칸을 보고 두 칸 물러날 시간
  if (pattern === 'pounce') return base * CONFIG.pack.pounceTelegraph;
  return base;
}

/** 돌진처럼 몸이 지나가는 공격: 다른 몬스터·물건(막힌 칸) 앞에서 예고 줄을 끊는다. 플레이어 칸은 지나갈 수 있는 칸으로 본다 */
export function trimAtOccupied(cells: readonly Cell[], player: Cell, isFree: (c: number, r: number) => boolean): Cell[] {
  const stop = cells.findIndex((c) => !(c.c === player.c && c.r === player.r) && !isFree(c.c, c.r));
  return stop >= 0 ? cells.slice(0, stop) : cells.slice();
}
