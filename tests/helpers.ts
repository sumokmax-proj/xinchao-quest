import type { Rng } from '../src/core/random';

/** 정해 둔 숫자를 차례대로 돌려주는 가짜 난수 (다 쓰면 처음부터 반복) */
export function seq(...values: number[]): Rng {
  let i = 0;
  return () => values[i++ % values.length];
}

/** 정해진 씨앗에서 늘 같은 순서의 무작위 수 (0~1) */
export const seeded = (a: number): Rng => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
