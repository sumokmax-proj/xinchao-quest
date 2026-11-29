import { describe, expect, it } from 'vitest';
import { breathCells, chooseDragonAttack, dragonMoves, dragonOrder, gustCells, meteorCells, newestMove, pushedTo, tailCells } from '../src/entities/dragonBrain';
import { escapeSteps, hasEscape } from '../src/combat/Telegraph';
import { CONFIG } from '../src/config';

const W = 13;
const blocked = (c: number, r: number) => c < 0 || r < 0 || c >= W || r >= W;
const me = { c: 6, r: 6 };
const down = { dc: 0, dr: 1 };
const has = (cells: { c: number; r: number }[], c: number, r: number) => cells.some((x) => x.c === c && x.r === r);

function seeded(seed: number) {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

describe('용: 단계별 공격', () => {
  it('단계가 오를수록 공격이 늘어남', () => {
    expect(dragonMoves(0)).toEqual(['breath']);
    expect(dragonMoves(1)).toContain('gust');
    expect(dragonMoves(2)).toContain('meteor');
  });
  it('등 뒤에 있으면 꼬리 (단계 1부터), 단계 0은 꼬리 없음', () => {
    expect(chooseDragonAttack(1, down, me, { c: 6, r: 4 }, 0)).toBe('tail');
    expect(chooseDragonAttack(0, down, me, { c: 6, r: 4 }, 0)).toBe('breath');
  });
  it('앞에 있으면 단계의 공격을 돌아가며', () => {
    const seen = new Set([0, 1, 2, 3, 4, 5].map((t) => chooseDragonAttack(2, down, me, { c: 6, r: 8 }, t)));
    expect([...seen].sort()).toEqual(['breath', 'gust', 'meteor']);
  });
});

describe('용: 공격 순서', () => {
  it('단계가 막 오르면 새 공격부터 (단계 1 = 날개 바람, 단계 2 = 불덩이 비)', () => {
    expect(dragonOrder(1, 0, 'breath')[0]).toBe('gust');
    expect(dragonOrder(2, 1, 'breath')[0]).toBe('meteor');
    expect(dragonOrder(2, 1, 'tail')[0]).toBe('meteor'); // 새 공격이 꼬리보다 먼저
  });
  it('이미 보여 준 단계면 이번 차례부터 돌아가며, 꼬리 차례면 꼬리만', () => {
    expect(dragonOrder(2, 2, 'gust')).toEqual(['gust', 'meteor', 'breath']);
    expect(dragonOrder(1, 1, 'tail')).toEqual(['tail']);
    expect(dragonOrder(0, 0, 'breath')).toEqual(['breath']);
  });
  it('단계마다 새 공격', () => {
    expect([0, 1, 2].map(newestMove)).toEqual(['breath', 'gust', 'meteor']);
  });
});

describe('용: 공격 모양', () => {
  it('불 숨결은 앞으로 퍼지는 부채꼴 (1·3·3·5칸)', () => {
    const b = breathCells(me, down, blocked);
    expect(b).toHaveLength(12);
    expect(has(b, 6, 7)).toBe(true);
    expect(has(b, 4, 10)).toBe(true);
    expect(has(b, 6, 5)).toBe(false); // 뒤는 안전
  });
  it('불 숨결은 옆을 볼 때도 같은 모양 (돌림)', () => {
    const b = breathCells(me, { dc: 1, dr: 0 }, blocked);
    expect(has(b, 7, 6)).toBe(true);
    expect(has(b, 10, 4)).toBe(true);
  });
  it('꼬리는 등 뒤 2줄, 날개 바람은 앞 3줄', () => {
    expect(tailCells(me, down, blocked).every((c) => c.r < 6)).toBe(true);
    expect(gustCells(me, down, blocked).every((c) => c.r > 6 && c.r <= 9)).toBe(true);
  });
  it('바람에 밀려나면 막힌 칸 앞에서 멈춤', () => {
    expect(pushedTo({ c: 6, r: 8 }, down, 2, (c, r) => !blocked(c, r))).toEqual({ c: 6, r: 10 });
    expect(pushedTo({ c: 6, r: 11 }, down, 2, (c, r) => !blocked(c, r))).toEqual({ c: 6, r: 12 });
  });
  it('각 공격은 바로 앞 플레이어가 피할 수 있다 (옆·뒤로 돌아감, 4걸음)', () => {
    const open = (c: number, r: number) => !blocked(c, r) && !(c === me.c && r === me.r);
    expect(hasEscape(breathCells(me, down, blocked), { c: 6, r: 7 }, open, 4)).toBe(true);
    expect(hasEscape(gustCells(me, down, blocked), { c: 6, r: 7 }, open, 4)).toBe(true);
    expect(hasEscape(tailCells(me, down, blocked), { c: 6, r: 5 }, open, 4)).toBe(true);
  });
});

describe('용: 예고 시간', () => {
  it('어떤 공격이든 4걸음 이상 걸을 시간 (위 모양 검사의 전제)', () => {
    for (const t of [CONFIG.enemies.dragon.telegraph, CONFIG.dragon.tail, CONFIG.dragon.gust, CONFIG.dragon.meteor])
      expect(escapeSteps(t, CONFIG.player.moveDuration)).toBeGreaterThanOrEqual(4);
  });
});

describe('용: 불덩이 비', () => {
  it('플레이어 칸은 늘 노리고, 여러 번 뽑아도 늘 피할 칸이 있다 (넓은 곳·구석·좁은 길)', () => {
    const maps = [
      (c: number, r: number) => !blocked(c, r),
      (c: number, r: number) => !blocked(c, r) && !((c === 2 && r <= 1) || (c === 0 && r === 2)), // 출구가 하나인 구석
      (c: number, r: number) => !blocked(c, r) && (c === 6 || r === 6), // 십자 길
    ];
    const players = [{ c: 6, r: 6 }, { c: 0, r: 0 }, { c: 6, r: 2 }];
    for (let seed = 1; seed <= 400; seed++) {
      const i = seed % 3;
      const open = maps[i];
      const p = players[i];
      const cells = meteorCells(p, 3, 0.55, 3, open, seeded(seed));
      expect(has(cells, p.c, p.r)).toBe(true);
      expect(hasEscape(cells, p, open, 3)).toBe(true);
    }
  });
});
