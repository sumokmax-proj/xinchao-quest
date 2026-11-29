import { describe, expect, it } from 'vitest';
import { flankCells, lineUpStep, retreatStep, shieldBlocks, warriorDecision } from '../src/entities/skeletonBrain';
import { manhattan } from '../src/world/Grid';

const open9 = (c: number, r: number) => c >= 0 && r >= 0 && c < 9 && r < 9;
const me = { c: 4, r: 4 };
const down = { dc: 0, dr: 1 };

describe('스켈레톤 전사: 방패', () => {
  it('앞칸에서 때리면 막히고, 옆·뒤에서 때리면 안 막힘', () => {
    expect(shieldBlocks(me, down, { c: 4, r: 5 })).toBe(true);
    expect(shieldBlocks(me, down, { c: 3, r: 4 })).toBe(false);
    expect(shieldBlocks(me, down, { c: 5, r: 4 })).toBe(false);
    expect(shieldBlocks(me, down, { c: 4, r: 3 })).toBe(false);
  });
  it('플레이어를 보고 있으면 공격, 옆에 있으면 돌아서기, 멀면 아무것도', () => {
    expect(warriorDecision(down, me, { c: 4, r: 5 })).toBe('attack');
    expect(warriorDecision(down, me, { c: 5, r: 4 })).toBe('turn');
    expect(warriorDecision(down, me, { c: 4, r: 3 })).toBe('turn');
    expect(warriorDecision(down, me, { c: 6, r: 4 })).toBe('none');
  });
  it('방패를 피해 때릴 칸은 앞칸을 뺀 세 옆칸 (벽은 빠짐)', () => {
    expect(flankCells(me, down, open9)).toHaveLength(3);
    expect(flankCells(me, down, open9).some((c) => c.c === 4 && c.r === 5)).toBe(false);
    const wallLeft = (c: number, r: number) => open9(c, r) && !(c === 3 && r === 4);
    expect(flankCells(me, down, wallLeft)).toHaveLength(2);
  });
  it('벽에 등을 대고 있어도 옆으로 돌아갈 칸이 하나는 있다 (넓은 맵의 한쪽 벽)', () => {
    const edge = { c: 4, r: 0 };
    expect(flankCells(edge, down, open9).length).toBeGreaterThanOrEqual(2);
  });
});

describe('스켈레톤 궁수: 거리 유지', () => {
  it('가까우면 멀어지는 쪽으로 물러남', () => {
    const s = retreatStep(me, { c: 4, r: 5 }, 3, open9);
    expect(s).not.toBeNull();
    expect(manhattan({ c: 4 + s!.dc, r: 4 + s!.dr }, { c: 4, r: 5 })).toBe(2);
  });
  it('충분히 멀면 물러나지 않음', () => {
    expect(retreatStep(me, { c: 4, r: 8 }, 3, open9)).toBeNull();
  });
  it('구석에 몰리면 물러날 곳이 없음 → 그 자리에서 쏨', () => {
    expect(retreatStep({ c: 0, r: 0 }, { c: 1, r: 0 }, 3, (c, r) => open9(c, r) && !(c === 0 && r === 1))).toBeNull();
  });
  it('물러날 때 트인 쪽을 고름 (구석으로 스스로 들어가지 않으려고)', () => {
    const s = retreatStep({ c: 1, r: 4 }, { c: 2, r: 4 }, 3, open9);
    // 왼쪽(맵 끝 옆)보다 위·아래가 더 트였다 → 위나 아래로
    expect(s).not.toBeNull();
    expect(s!.dc).toBe(0);
    expect(Math.abs(s!.dr)).toBe(1);
  });
  it('같은 줄이 되도록 옆으로 비킨다', () => {
    const s = lineUpStep({ c: 2, r: 2 }, { c: 3, r: 6 }, open9);
    expect(s).toEqual({ dc: 1, dr: 0 });
    expect(lineUpStep({ c: 2, r: 2 }, { c: 2, r: 6 }, open9)).toBeNull();
  });
});
