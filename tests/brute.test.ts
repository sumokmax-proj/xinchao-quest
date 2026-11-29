import { describe, expect, it } from 'vitest';
import { chargeEnd, ogreChoice, regenHit, regenTick } from '../src/entities/bruteBrain';

describe('트롤 재생', () => {
  const st0 = { sinceHit: 0, acc: 0 };
  it('맞은 직후(delay 전)에는 안 참', () => {
    const r = regenTick(50, 100, st0, 1, 2.5, 0.05);
    expect(r.hp).toBe(50);
    expect(r.state.sinceHit).toBe(1);
  });
  it('delay가 지나면 초당 최대 HP × rate', () => {
    let st = { sinceHit: 3, acc: 0 };
    let hp = 50;
    for (let i = 0; i < 10; i++) {
      const r = regenTick(hp, 100, st, 0.1, 2.5, 0.05);
      hp = r.hp;
      st = r.state;
    }
    expect(hp).toBe(55); // 1초에 5
  });
  it('최대 HP를 넘지 않음, 빈사(HP 0)면 안 참', () => {
    expect(regenTick(99, 100, { sinceHit: 9, acc: 0.9 }, 1, 2.5, 0.5).hp).toBe(100);
    expect(regenTick(0, 100, { sinceHit: 9, acc: 0 }, 1, 2.5, 0.5).hp).toBe(0);
  });
  it('맞으면 타이머가 처음부터', () => {
    expect(regenHit({ sinceHit: 7, acc: 0.3 }).sinceHit).toBe(0);
  });
  it('몰아치면(2초마다 때리면) 전혀 안 참', () => {
    let st = { sinceHit: 0, acc: 0 };
    let hp = 50;
    for (let t = 0; t < 100; t++) {
      const r = regenTick(hp, 100, st, 0.1, 2.5, 0.05);
      hp = r.hp;
      st = t % 20 === 19 ? regenHit(r.state) : r.state;
    }
    expect(hp).toBe(50);
  });
});

describe('오우거', () => {
  const open = (c: number, r: number) => c >= 0 && r >= 0 && c < 12 && r < 12;
  it('옆칸이면 내려찍기', () => {
    expect(ogreChoice({ c: 5, r: 5 }, { c: 6, r: 5 }, true, 5, open)).toBe('smash');
  });
  it('같은 줄 3~5칸, 사이가 비면 돌진. 준비 안 됐거나 2칸·대각선이면 걷기', () => {
    expect(ogreChoice({ c: 5, r: 5 }, { c: 5, r: 9 }, true, 5, open)).toBe('charge');
    expect(ogreChoice({ c: 5, r: 5 }, { c: 5, r: 9 }, false, 5, open)).toBe('walk');
    expect(ogreChoice({ c: 5, r: 5 }, { c: 5, r: 7 }, true, 5, open)).toBe('walk');
    expect(ogreChoice({ c: 5, r: 5 }, { c: 7, r: 7 }, true, 5, open)).toBe('walk');
    expect(ogreChoice({ c: 5, r: 5 }, { c: 5, r: 11 }, true, 5, open)).toBe('walk');
  });
  it('사이에 바위가 있으면 돌진 안 함', () => {
    expect(ogreChoice({ c: 5, r: 5 }, { c: 5, r: 9 }, true, 5, (c, r) => open(c, r) && !(c === 5 && r === 7))).toBe('walk');
  });
  it('돌진은 막힌 칸 앞에서 멈춤', () => {
    expect(chargeEnd({ c: 5, r: 5 }, { dc: 0, dr: 1 }, 5, open)).toEqual({ c: 5, r: 10 });
    expect(chargeEnd({ c: 5, r: 5 }, { dc: 0, dr: 1 }, 5, (c, r) => open(c, r) && r < 8)).toEqual({ c: 5, r: 7 });
  });
});
