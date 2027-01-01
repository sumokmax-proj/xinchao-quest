import { describe, expect, it } from 'vitest';
import stagesJson from '../src/data/stages.json';
import { CONFIG } from '../src/config';
import { Hazards, HAZARD } from '../src/combat/Hazards';
import { escapeSteps, hasEscape } from '../src/combat/Telegraph';
import type { StageData } from '../src/core/Stages';
import { Grid, type Cell, type MapData } from '../src/world/Grid';
import { cellsIn, laneCells, River, WALK_TILES, zoneAt, zonesOf } from '../src/world/devices';
import { MAPS } from '../src/world/maps';
import { mirrorMap } from '../src/world/mirror';

const key = (c: Cell) => c.c + ',' + c.r;
function reach(rows: readonly string[], from: Cell, letters: string): Set<string> {
  const seen = new Set([key(from)]);
  const queue = [from];
  while (queue.length) {
    const p = queue.shift()!;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { c: p.c + dc, r: p.r + dr };
      const ch = rows[n.r]?.[n.c];
      if (ch === undefined || seen.has(key(n)) || !letters.includes(ch)) continue;
      seen.add(key(n));
      queue.push(n);
    }
  }
  return seen;
}
const rngOf = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('장치가 있는 격자', () => {
  it('문·항아리는 막혀 있다가 글자가 바뀌면 지나갈 수 있다', () => {
    const g = new Grid(['.o.', '.=.']);
    expect(g.isBlocked(1, 0)).toBe(true);
    g.setTile(1, 0, '.');
    expect(g.isBlocked(1, 0)).toBe(false);
    expect(g.rows[0]).toBe('...');
  });
  it('가시는 걸을 수 있고, 모래톱은 밀물 때만 막힌다', () => {
    const g = new Grid(['1t']);
    expect(g.isBlocked(0, 0)).toBe(false);
    expect(g.isBlocked(1, 0)).toBe(false);
    g.flooded = true;
    expect(g.isBlocked(1, 0)).toBe(true);
  });
  it('원본 맵 글자는 바뀌지 않는다 (다음 판에 다시 쓴다)', () => {
    const rows = ['o'];
    new Grid(rows).setTile(0, 0, '.');
    expect(rows[0]).toBe('o');
  });
});

describe('통나무 강', () => {
  it('정해진 시간마다 한 칸씩 흐르고 무늬가 함께 움직인다', () => {
    const v = new River({ r: 0, pattern: 'L...', dir: 1 }, 'TrrrrT');
    expect([1, 2, 3, 4].map((c) => v.hasLog(c))).toEqual([true, false, false, false]);
    expect(v.update(0.5, 1)).toBe(false);
    expect(v.update(0.6, 1)).toBe(true);
    expect([1, 2, 3, 4].map((c) => v.hasLog(c))).toEqual([false, true, false, false]);
    expect(v.hasLog(0)).toBe(false);
  });
});

describe('함정의 약속', () => {
  const zones = [{ minR: 0, maxR: 2, spawn: { minC: 0, maxC: 4, minR: 0, maxR: 2 } }];
  it('가시: 예고가 먼저, 끝나는 순간 한 번 찌른다', () => {
    const hz = new Hazards(zones, [], rngOf(1));
    hz.setZone(0, ['.....', '11111', '.....']);
    const types: string[] = [];
    for (let t = 0; t < HAZARD.spike.period; t += 0.02) for (const e of hz.update(0.02, { c: 0, r: 0 }, () => true, 0.15)) types.push(e.type);
    expect(types).toEqual(['warn', 'strike']);
  });
  it('줄 공격: 줄 전체 예고 뒤 한 칸씩 지나간다', () => {
    const hz = new Hazards(zones, [{ from: { c: 0, r: 1 }, to: { c: 4, r: 1 }, every: 5, offset: 0.1, kind: 'cart' }], rngOf(1));
    hz.setZone(0, ['.....', '.....', '.....']);
    const hits: number[] = [];
    for (let t = 0; t < 3; t += 0.02) for (const e of hz.update(0.02, { c: 0, r: 0 }, () => true, 0.15)) if (e.type === 'strike') hits.push(e.cells[0].c);
    expect(hits).toEqual([0, 1, 2, 3, 4]);
  });
  it('피할 칸이 없으면 이번 박자는 건너뛴다', () => {
    const hz = new Hazards(zones, [], rngOf(1));
    hz.setZone(0, ['.....', '11111', '.....']);
    let n = 0;
    for (let t = 0; t < 6; t += 0.02) n += hz.update(0.02, { c: 0, r: 0 }, () => true, 0.15, () => false).length;
    expect(n).toBe(0);
  });
  it('다른 구역의 함정은 움직이지 않는다', () => {
    const two = [{ ...zones[0], maxR: 0 }, { ...zones[0], minR: 1 }];
    const hz = new Hazards(two, [], rngOf(1));
    hz.setZone(0, ['.....', '11111', '.....']);
    for (let t = 0; t < 6; t += 0.02) expect(hz.update(0.02, { c: 0, r: 0 }, () => true, 0.15)).toEqual([]);
  });
});

// 본편 맵과, 심화에서 쓰는 뒤집은 맵(함정 간격도 짧게)을 똑같은 약속으로 검사한다
const ALL_MAPS = Object.entries(MAPS).flatMap(([n, m]) => [[n, m, 1], [n + ' 심화', mirrorMap(m), CONFIG.replay.hardTrapPace]] as [string, MapData, number][]);
describe.each(ALL_MAPS)('맵 %s', (_name, map, pace) => {
  const zones = zonesOf(map);
  it('구역이 아래에서 위로 빈틈없이 이어지고, 시작 칸은 0번 구역', () => {
    expect(zoneAt(zones, map.start.r)).toBe(0);
    for (let i = 1; i < zones.length; i++) expect(zones[i].maxR).toBe(zones[i - 1].minR - 1);
    expect(zones[zones.length - 1].minR).toBe(0);
    expect(zones[0].maxR).toBe(map.rows.length - 1);
  });
  it('구역마다 스위치·상자에 손이 닿고, 켠 뒤에는 다음 구역으로 갈 수 있다 (갇히는 곳 없음)', () => {
    let rows = map.rows.slice();
    const soft = WALK_TILES + 'obr';
    zones.forEach((z, i) => {
      const before = reach(rows, map.start, soft);
      const near = (c: Cell, set: Set<string>) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => set.has(c.c + dc + ',' + (c.r + dr)));
      for (const s of cellsIn(rows, z, 'Li')) expect(near(s, before), `${i}구역 스위치 ${key(s)}`).toBe(true);
      rows = rows.map((row, r) => (r >= z.minR && r <= z.maxR ? row.replace(/[wg]/g, '.') : row));
      const after = reach(rows, map.start, soft);
      for (const s of cellsIn(rows, z, 'C')) expect(near(s, after), `${i}구역 상자 ${key(s)}`).toBe(true);
      rows = rows.map((row, r) => (r >= z.minR && r <= z.maxR ? row.replace(/=/g, '.') : row));
      if (i + 1 < zones.length) expect([...reach(rows, map.start, soft)].some((k) => Number(k.split(',')[1]) <= zones[i + 1].maxR)).toBe(true);
    });
  });
  it('모든 함정: 어느 칸에 서 있어도 예고 시간 안에 피할 칸이 있다', () => {
    const g = new Grid(map.rows);
    const open = (c: number, r: number) => !g.isBlocked(c, r);
    zones.forEach((z, i) => {
      const cells = cellsIn(map.rows, z, WALK_TILES);
      for (const p of cells) {
        const hz = new Hazards(zones, map.lanes ?? [], rngOf(7 + p.c + p.r * 13), pace);
        hz.setZone(i, map.rows);
        for (let t = 0; t < 24; t += 0.05)
          for (const e of hz.update(0.05, p, open, CONFIG.player.moveDuration)) {
            if (e.type !== 'warn') continue;
            expect(hasEscape(hz.danger, p, open, escapeSteps(HAZARD[e.kind].warn, CONFIG.player.moveDuration)), `${i}구역 ${e.kind} ${key(p)}`).toBe(true);
          }
      }
    });
  });
  it('줄 공격은 걸을 수 있는 칸만 지나간다', () => {
    for (const l of map.lanes ?? []) for (const c of laneCells(l)) expect(WALK_TILES, key(c)).toContain(map.rows[c.r][c.c]);
  });
});

describe('맵 뒤집기 (심화)', () => {
  it.each(Object.entries(MAPS))('%s: 두 번 뒤집으면 원래대로, 통나무도 거울처럼 흐른다', (_n, m) => {
    const x = mirrorMap(m);
    const back = mirrorMap(x);
    expect(back.rows).toEqual(m.rows);
    expect(back.start).toEqual(m.start);
    expect(back.lanes).toEqual(m.lanes);
    expect(back.zones).toEqual(m.zones);
    (m.rivers ?? []).forEach((d, i) => {
      const a = new River(d, m.rows[d.r]);
      const b = new River(x.rivers![i], x.rows[d.r]);
      for (let t = 0; t < 30; t++) {
        for (let c = 0; c < m.rows[0].length; c++) expect(b.hasLog(m.rows[0].length - 1 - c)).toBe(a.hasLog(c));
        a.update(1, 1);
        b.update(1, 1);
      }
    });
  });
  it('함정 간격이 짧아져도 예고 시간은 그대로', () => {
    const z = [{ minR: 0, maxR: 2, spawn: { minC: 0, maxC: 4, minR: 0, maxR: 2 } }];
    const run = (pace: number) => {
      const hz = new Hazards(z, [], rngOf(1), pace);
      hz.setZone(0, ['.....', '11111', '.....']);
      const at: number[] = [];
      for (let t = 0; t < 12; t += 0.01) for (const e of hz.update(0.01, { c: 0, r: 0 }, () => true, 0.15)) at.push(e.type === 'warn' ? -t : t);
      return at;
    };
    const fast = run(0.75);
    expect(fast.length).toBeGreaterThan(run(1).length);
    expect(fast[1] + fast[0]).toBeCloseTo(HAZARD.spike.warn, 1);
  });
});

describe('스테이지 웨이브와 구역', () => {
  it('구역 번호와 매복 줄이 맵 안에 있고, 순서대로', () => {
    for (const st of stagesJson as StageData[]) {
      const zones = zonesOf(MAPS[st.map]);
      let last = 0;
      for (const w of st.waves) {
        const z = w.zone ?? 0;
        expect(z, st.id).toBeGreaterThanOrEqual(last);
        last = z;
        expect(zones[z], st.id).toBeDefined();
        if (w.at !== undefined) {
          expect(w.at).toBeGreaterThanOrEqual(zones[z].minR);
          expect(w.at).toBeLessThanOrEqual(zones[z].maxR);
        }
      }
      expect(last, st.id + ' 마지막 구역').toBe(zones.length - 1);
    }
  });
});
