import { describe, expect, it } from 'vitest';
import { assignPackSlots, firstStepTo, holdDistanceStep } from '../src/entities/monsterBrain';
import { manhattan, type Cell } from '../src/world/Grid';

const open9 = (c: number, r: number) => c >= 0 && r >= 0 && c < 9 && r < 9;
const player = { c: 4, r: 4 };

describe('늑대 무리: 포위 자리 나누기', () => {
  it('세 마리가 서로 다른 옆칸을 맡는다', () => {
    const slots = assignPackSlots([{ c: 4, r: 0 }, { c: 0, r: 4 }, { c: 8, r: 4 }], player, open9);
    const keys = slots.map((s) => s && `${s.c},${s.r}`);
    expect(new Set(keys).size).toBe(3);
    for (const s of slots) expect(s && manhattan(s, player)).toBe(1);
  });
  it('가까운 쪽 자리를 맡는다 (위에 있는 늑대는 위 칸)', () => {
    const slots = assignPackSlots([{ c: 4, r: 0 }, { c: 0, r: 4 }, { c: 8, r: 4 }], player, open9);
    expect(slots[0]).toEqual({ c: 4, r: 3 });
    expect(slots[1]).toEqual({ c: 3, r: 4 });
    expect(slots[2]).toEqual({ c: 5, r: 4 });
  });
  it('네 마리여도 한 칸은 늘 비워 둔다 (피할 곳)', () => {
    const slots = assignPackSlots([{ c: 4, r: 0 }, { c: 0, r: 4 }, { c: 8, r: 4 }, { c: 4, r: 8 }], player, open9);
    expect(slots.filter(Boolean).length).toBe(3);
    expect(slots.filter((s) => s === null).length).toBe(1);
  });
  it('벽에 붙어 옆칸이 셋뿐이면 두 자리만', () => {
    const wallTop = (c: number, r: number) => open9(c, r) && !(r === 3);
    const slots = assignPackSlots([{ c: 0, r: 4 }, { c: 8, r: 4 }, { c: 4, r: 8 }], player, wallTop);
    expect(slots.filter(Boolean).length).toBe(2);
  });
  it('구석(옆칸 둘)이면 한 자리만, 막다른 곳(옆칸 하나)이면 자리 없음', () => {
    const corner = { c: 0, r: 0 };
    expect(assignPackSlots([{ c: 3, r: 0 }, { c: 0, r: 3 }], corner, open9).filter(Boolean).length).toBe(1);
    const deadEnd = (c: number, r: number) => open9(c, r) && !(c === 1 && r === 0);
    expect(assignPackSlots([{ c: 3, r: 3 }], corner, deadEnd).filter(Boolean).length).toBe(0);
  });
  it('어떤 배치에서도 늑대가 맡은 자리 + 막힌 칸이 네 옆칸을 다 채우지 않는다', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const walls = new Set<string>();
      for (let i = 0; i < 12; i++) walls.add(`${Math.floor(rnd() * 9)},${Math.floor(rnd() * 9)}`);
      walls.delete('4,4');
      const open = (c: number, r: number) => open9(c, r) && !walls.has(`${c},${r}`);
      const wolves: Cell[] = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => ({ c: Math.floor(rnd() * 9), r: Math.floor(rnd() * 9) }));
      const slots = assignPackSlots(wolves, player, open);
      const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dc, dr]) => ({ c: 4 + dc, r: 4 + dr }));
      const free = sides.filter((s) => open(s.c, s.r) && !slots.some((x) => x && x.c === s.c && x.r === s.r));
      if (sides.some((s) => open(s.c, s.r))) expect(free.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('늑대 걸음', () => {
  it('목표 칸까지 벽을 돌아서 간다', () => {
    const wall = (c: number, r: number) => open9(c, r) && !(c === 1 && r <= 3);
    const step = firstStepTo({ c: 0, r: 0 }, { c: 2, r: 0 }, 14, wall);
    expect(step).toEqual({ dc: 0, dr: 1 });
  });
  it('이미 목표 칸이면 걷지 않음', () => {
    expect(firstStepTo({ c: 2, r: 2 }, { c: 2, r: 2 }, 14, open9)).toBeNull();
  });
  it('자리가 없으면 두 칸 거리를 지킨다: 붙어 있으면 물러나고, 멀면 다가감, 딱 두 칸이면 그대로', () => {
    const back = holdDistanceStep({ c: 4, r: 3 }, player, 2, open9);
    expect(back && manhattan({ c: 4 + back.dc, r: 3 + back.dr }, player)).toBe(2);
    const closer = holdDistanceStep({ c: 4, r: 0 }, player, 2, open9);
    expect(closer).toEqual({ dc: 0, dr: 1 });
    expect(holdDistanceStep({ c: 4, r: 2 }, player, 2, open9)).toBeNull();
  });
});

describe('빈사 늑대의 칸 (리뷰에서 찾은 버그)', () => {
  it('빈사 늑대가 서 있는 칸을 막힌 칸으로 넘기면 그 칸은 자리로 주지 않는다', () => {
    const dazed = { c: 4, r: 3 }; // 플레이어 위 칸에 빈사 늑대
    const open = (c: number, r: number) => open9(c, r) && !(c === dazed.c && r === dazed.r);
    const slots = assignPackSlots([{ c: 4, r: 0 }, { c: 0, r: 4 }], player, open);
    expect(slots.some((s) => s && s.c === dazed.c && s.r === dazed.r)).toBe(false);
  });
});
