import { describe, expect, it } from 'vitest';
import { CONFIG, type EnemyKind } from '../src/config';
import { huntBudget, huntGrow, huntLeg, huntMaterial, huntStage, huntTheme, huntWave } from '../src/core/Endless';
import { sanitizeProfile } from '../src/core/Progress';
import type { Material } from '../src/core/Forge';
import { THEMES } from '../src/render/themes';
import { MAPS } from '../src/world/maps';

/** 씨앗이 같으면 늘 같은 무작위 수 */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const c = CONFIG.hunt;
const score = (l: readonly EnemyKind[]) => l.reduce((a, k) => a + (c.cost[k] ?? 0), 0);

describe('끝없는 사냥터', () => {
  it('맵·배경·몬스터 이름이 모두 실제로 있고, 나오는 몬스터마다 점수가 있음', () => {
    expect(MAPS[c.map]).toBeDefined();
    for (const l of c.legs) {
      expect(THEMES[l.theme], l.theme).toBeDefined();
      expect(CONFIG.enemies).toHaveProperty(l.boss);
      l.enemies.forEach((k) => expect(c.cost[k], k).toBeGreaterThan(0));
    }
  });
  it('어느 웨이브든 몬스터가 1마리 이상, 정한 수 이하이고 점수를 넘지 않음', () => {
    for (let seed = 1; seed <= 20; seed++)
      for (let i = 0; i < c.maxWaves; i++) {
        const w = huntWave(i, seeded(seed));
        expect(w.enemies.length).toBeGreaterThan(0);
        expect(w.enemies.length).toBeLessThanOrEqual(c.maxEnemies);
        if (i % c.every !== c.every - 1) expect(score(w.enemies)).toBeLessThanOrEqual(huntBudget(i) + 1e-9);
      }
  });
  it('정한 웨이브마다 대장이 나오고 다음 웨이브에서 배경이 바뀜', () => {
    expect(huntWave(c.every - 1, seeded(1)).enemies.at(-1)).toBe(c.legs[0].boss);
    expect(huntTheme(c.every - 1)).toBe(c.legs[0].theme);
    expect(huntTheme(c.every)).toBe(c.legs[1].theme);
    expect(huntTheme(c.every * c.legs.length)).toBe(c.legs[0].theme); // 한 바퀴 돌면 처음부터
    expect(huntLeg(0)).toBe(0);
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
