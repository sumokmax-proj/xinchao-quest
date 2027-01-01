import { describe, expect, it } from 'vitest';
import { CONFIG, type EnemyKind } from '../src/config';
import { huntBudget, huntGrow, huntLeg, huntMaterial, huntOrder, huntStage, huntTrail, huntWave, openCell } from '../src/core/Endless';
import { sanitizeProfile } from '../src/core/Progress';
import type { Material } from '../src/core/Forge';
import { THEMES } from '../src/render/themes';
import { WALK_TILES } from '../src/world/devices';
import { MAPS } from '../src/world/maps';

/** 씨앗이 같으면 늘 같은 무작위 수 */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const c = CONFIG.hunt;
const score = (l: readonly EnemyKind[]) => l.reduce((a, k) => a + (c.cost[k] ?? 0), 0);

const plain = c.legs.map((_, i) => i);

describe('끝없는 사냥터', () => {
  it('맵·배경·몬스터 이름이 모두 실제로 있고, 나오는 몬스터마다 점수가 있음', () => {
    for (const l of c.legs) {
      expect(MAPS[l.map], l.map).toBeDefined();
      expect(THEMES[MAPS[l.map].theme!], l.map).toBeDefined();
      expect(CONFIG.enemies).toHaveProperty(l.boss);
      l.enemies.forEach((k) => expect(c.cost[k], k).toBeGreaterThan(0));
    }
  });
  it('마당은 크기·시작 칸이 모두 같고(판 도중에 바꿔 끼움), 막힌 칸을 부수지 않아도 모든 바닥이 이어져 있음', () => {
    const first = MAPS[c.legs[0].map];
    for (const l of c.legs) {
      const m = MAPS[l.map];
      expect([m.rows.length, m.rows[0].length, m.start]).toEqual([first.rows.length, first.rows[0].length, first.start]);
      expect(m.zones).toHaveLength(1);
      const walk = (r: number, q: number) => WALK_TILES.includes(m.rows[r]?.[q] ?? 'T');
      const seen = new Set([m.start.r + ',' + m.start.c]);
      const todo = [m.start];
      while (todo.length) {
        const p = todo.pop()!;
        for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const k = p.r + dr + ',' + (p.c + dc);
          if (!seen.has(k) && walk(p.r + dr, p.c + dc)) seen.add(k), todo.push({ r: p.r + dr, c: p.c + dc });
        }
      }
      const all = m.rows.reduce((n, row, r) => n + [...row].filter((_, q) => walk(r, q)).length, 0);
      expect(seen.size, l.map).toBe(all);
    }
  });
  it('새 마당에서 플레이어가 선 칸이 막혀 있으면 그 칸만 비운다', () => {
    expect(openCell(['TTT', 'ToT'], { c: 1, r: 1 })).toEqual(['TTT', 'T.T']);
    const rows = ['T1T'];
    expect(openCell(rows, { c: 1, r: 0 })).toBe(rows);
  });
  it('어느 웨이브든 몬스터가 1마리 이상, 정한 수 이하이고 점수를 넘지 않음', () => {
    for (let seed = 1; seed <= 20; seed++)
      for (let i = 0; i < c.maxWaves; i++) {
        const w = huntWave(i, seeded(seed), huntOrder(seeded(seed)));
        expect(w.enemies.length).toBeGreaterThan(0);
        expect(w.enemies.length).toBeLessThanOrEqual(c.maxEnemies);
        if (i % c.every !== c.every - 1) expect(score(w.enemies)).toBeLessThanOrEqual(huntBudget(i) + 1e-9);
      }
  });
  it('정한 웨이브마다 대장이 나오고 다음 웨이브에서 배경이 바뀜', () => {
    const map = (i: number) => huntWave(i, seeded(1), plain).map;
    expect(huntWave(c.every - 1, seeded(1), plain).enemies.at(-1)).toBe(c.legs[0].boss);
    expect(map(c.every - 1)).toBe(c.legs[0].map);
    expect(map(c.every)).toBe(c.legs[1].map);
    expect(map(c.every * c.legs.length)).toBe(c.legs[0].map); // 한 바퀴 돌면 처음부터
    expect(huntLeg(0)).toBe(0);
  });
  it('마당 순서는 판마다 섞이고, 빠지는 곳이 없고, 용의 둥지는 늘 마지막', () => {
    const first = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const o = huntOrder(seeded(seed * 7919));
      expect([...o].sort((a, b) => a - b)).toEqual(plain);
      expect(o.at(-1)).toBe(c.legs.length - 1);
      first.add(o[0]);
      const st = huntStage(seeded(seed * 7919));
      expect(st.map).toBe(st.waves[0].map);
    }
    expect(first.size).toBe(c.legs.length - 1);
  });
  it('대장 바로 앞 웨이브는 한 종류만 몰려오는 떼이거나 정예가 하나 섞인다', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++)
      huntStage(seeded(seed * 104729)).waves.forEach((w, i) => {
        if (i % c.every !== c.every - 2) return expect(w.elite).toBeUndefined();
        seen.add(w.elite ? '정예' : '떼');
        if (!w.elite) {
          expect(new Set(w.enemies).size).toBe(1);
          expect(w.enemies.length).toBeGreaterThanOrEqual(3);
        }
        expect(CONFIG.enemies[w.enemies[0]].quizCount).toBe(1); // 정예는 문제 하나짜리 몬스터만
      });
    expect(seen.size).toBe(2);
  });
  it('지나온 길: 들른 마당과 용의 둥지까지 남은 수', () => {
    const st = huntStage(seeded(5));
    expect(huntTrail(st.waves, 0)).toEqual({ been: [c.legs.find((l) => l.map === st.map)!.name], left: c.legs.length - 1 });
    expect(huntTrail(st.waves, c.every).been).toHaveLength(2);
    const nest = huntTrail(st.waves, c.every * (c.legs.length - 1));
    expect([nest.been.at(-1), nest.left]).toEqual(['용의 둥지', 0]);
    expect(huntTrail(st.waves, 40).been).toHaveLength(c.legs.length); // 한 바퀴를 넘으면 마지막 일곱 곳만
    expect(huntTrail(st.waves, 40).left).toBe(0);
  });
  it('웨이브가 지날수록 세지고, 시작은 늘 같음', () => {
    expect(huntGrow(0)).toEqual({ hp: 1, damage: 1 });
    expect(huntGrow(10).hp).toBeGreaterThan(huntGrow(9).hp);
    expect(huntGrow(10).damage).toBeGreaterThan(huntGrow(9).damage);
    expect(huntStage(seeded(3)).waves).toHaveLength(c.maxWaves);
  });
  it('재료는 지금 가장 적게 가진 것', () => {
    const m = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as Material[];
    expect(huntMaterial(m, { a: 3, b: 1, c: 2 })?.id).toBe('b');
    expect(huntMaterial(m, { a: 3, b: 1 })?.id).toBe('c');
    expect(huntMaterial([], {})).toBeUndefined();
  });
  it('기록이 저장되고, 예전 저장에는 0', () => {
    expect(sanitizeProfile({ hunt: 12 }).hunt).toBe(12);
    expect(sanitizeProfile({ level: 3 }).hunt).toBe(0);
  });
});
