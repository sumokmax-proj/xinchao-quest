import { describe, expect, it } from 'vitest';
import fort from '../src/data/maps/fort-06.json';
import { Hazards } from '../src/combat/Hazards';
// @ts-expect-error 자동 플레이 봇은 타입이 없는 스크립트
import { makeBot, seeded } from '../scripts/bot.mjs';

/** 가시 세 줄 아래(5,24)에서 시작해 위쪽까지 걸린 시간(초). limit을 넘기면 limit */
function cross(seed: number, dodge: number, react: number, limit = 60): number {
  const rng = seeded(seed) as () => number;
  const h = new Hazards(fort.zones as never, [], rng);
  const p = { c: 5, r: 24 };
  const map = fort.rows.map((r) => [...r].map((ch) => ('.123='.includes(ch) ? '.' : '#')).join(''));
  const walk = (c: number, r: number) => map[r]?.[c] === '.';
  h.setZone(1, fort.rows);
  for (let w = 3 + rng() * 6; w > 0; w -= 1 / 60) h.update(1 / 60, p, walk, 0.15);
  const bot = makeBot({ dodge, react, rng });
  // 1구역에 남겨 둔 항아리: 가시가 빨갈 때 이걸 부수러 돌아가면 안 된다
  const objects = [
    { kind: 'jar', c: 5, r: 35, zone: 0 },
    { kind: 'chest', c: 9, r: 15, zone: 1 },
    { kind: 'switch', c: 1, r: 18, zone: 1 },
  ];
  const steps: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  let busy = 0;
  let next = 0;
  for (let t = 0; t < limit; t += 1 / 60) {
    if (p.r <= 19) return t;
    h.update(1 / 60, p, walk, 0.15);
    busy -= 1 / 60;
    if (t < next) continue;
    next = t + 0.09;
    const d = steps[bot({ player: { ...p, hp: 100, maxHp: 100, ready: busy <= 0 }, goblins: [], hazards: h.danger, map, stats: { hurt: 0, quiz: 0 }, zone: 1, goal: { row: 18 }, objects, bag: [] }, t) as string];
    if (d && walk(p.c + d[0], p.r + d[1])) {
      p.c += d[0];
      p.r += d[1];
      busy = 0.15;
    }
  }
  return limit;
}

describe('자동 플레이 봇', () => {
  it('박자 가시 앞에서 오르내리기만 하지 않고 건넌다 (사이클 89의 멈춤)', () => {
    for (const react of [0, 0.2]) {
      const t = Array.from({ length: 60 }, (_, i) => cross(i * 77 + 5, 1, react));
      expect(Math.max(...t)).toBeLessThan(20);
    }
  });
});
