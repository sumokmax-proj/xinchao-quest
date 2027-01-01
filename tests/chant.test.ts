import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { chantHp, chantReaches, nextChant, PRAISE } from '../src/core/Chant';

describe('말의 파동', () => {
  it('맞히면 한 칸씩 차고, 틀리면 비고, 다 차면 넘치지 않는다', () => {
    let n = 0;
    for (let i = 0; i < CONFIG.chant.need; i++) n = nextChant(n, true);
    expect(n).toBe(CONFIG.chant.need);
    expect(nextChant(n, true)).toBe(CONFIG.chant.need);
    expect(nextChant(n, false)).toBe(0);
  });
  it('몬스터를 쓰러뜨리지는 않는다 (마무리는 늘 말로)', () => {
    expect(chantHp(5, 100, false)).toBe(1);
    expect(chantHp(1, 100, false)).toBe(1);
    expect(chantHp(100, 100, false)).toBe(100 - Math.round(100 * CONFIG.chant.hurt));
    expect(chantHp(100, 100, true)).toBeGreaterThan(chantHp(100, 100, false));
  });
  it('둘레 몇 칸에만 닿는다', () => {
    const me = { c: 5, r: 5 };
    expect(chantReaches(me, { c: 5 + CONFIG.chant.radius, r: 5 - CONFIG.chant.radius })).toBe(true);
    expect(chantReaches(me, { c: 6 + CONFIG.chant.radius, r: 5 })).toBe(false);
  });
  it('칭찬마다 뜻이 있다', () => PRAISE.forEach((p) => expect(p.ko && p.vi).toBeTruthy()));
});
