import type { Cell } from '../world/Grid';

/**
 * 트롤·오우거(M6)의 판단. three와 분리된 순수 함수.
 * - 트롤: 잠깐 안 맞으면 HP가 서서히 차오른다 → 몰아쳐서 잡게 만든다
 * - 오우거: 3×3 내려찍기 뒤 몽둥이가 박혀 잠깐 멈춤(때릴 기회), 가끔 일직선 돌진
 */

export interface RegenState {
  sinceHit: number; // 마지막으로 맞은 뒤 지난 시간
  acc: number; // 아직 정수가 안 된 회복량
}

/**
 * 재생 한 번 계산. delay초 동안 안 맞으면 초당 최대 HP × rate만큼 찬다 (최대 HP를 넘지 않음).
 * 돌려주는 healed는 이번에 늘어난 정수 HP (초록 숫자로 보여 줄 양)
 */
export function regenTick(
  hp: number,
  maxHp: number,
  st: RegenState,
  dt: number,
  delay: number,
  rate: number,
): { hp: number; healed: number; state: RegenState } {
  const sinceHit = st.sinceHit + dt;
  if (hp <= 0 || hp >= maxHp || sinceHit < delay) return { hp, healed: 0, state: { sinceHit, acc: hp >= maxHp ? 0 : st.acc } };
  const acc = st.acc + maxHp * rate * dt;
  const whole = Math.min(Math.floor(acc), maxHp - hp);
  return { hp: hp + whole, healed: whole, state: { sinceHit, acc: acc - Math.floor(acc) } };
}

/** 맞으면 재생 타이머가 처음부터 */
export const regenHit = (st: RegenState): RegenState => ({ sinceHit: 0, acc: st.acc });

/**
 * 오우거가 할 공격.
 * - 옆칸에 있으면 내려찍기 (앞칸을 가운데로 3×3)
 * - 같은 줄, 3~range칸, 사이가 비어 있고 돌진 준비가 됐으면 돌진
 * - 그 밖에는 걸어서 다가감
 */
export function ogreChoice(me: Cell, player: Cell, chargeReady: boolean, range: number, isFree: (c: number, r: number) => boolean): 'smash' | 'charge' | 'walk' {
  const dc = player.c - me.c;
  const dr = player.r - me.r;
  const dist = Math.abs(dc) + Math.abs(dr);
  if (dist === 1) return 'smash';
  if (chargeReady && (dc === 0 || dr === 0) && dist >= 3 && dist <= range) {
    const sc = Math.sign(dc);
    const sr = Math.sign(dr);
    for (let i = 1; i < dist; i++) if (!isFree(me.c + sc * i, me.r + sr * i)) return 'walk';
    return 'charge';
  }
  return 'walk';
}

/**
 * 돌진이 끝나는 칸: 줄을 따라 range칸까지 가다가 막히거나 플레이어(target) 바로 앞에서 멈춘다.
 * (플레이어가 피했으면 원래 플레이어 칸을 지나 끝까지 감)
 */
export function chargeEnd(me: Cell, dir: { dc: number; dr: number }, range: number, isFree: (c: number, r: number) => boolean): Cell {
  let at = { ...me };
  for (let i = 1; i <= range; i++) {
    const n = { c: me.c + dir.dc * i, r: me.r + dir.dr * i };
    if (!isFree(n.c, n.r)) break;
    at = n;
  }
  return at;
}
