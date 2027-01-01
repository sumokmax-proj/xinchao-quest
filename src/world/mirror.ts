import type { Cell, MapData, SpawnArea } from './Grid';

/**
 * 맵 좌우 뒤집기 (순수 로직). 심화 버전에서 쓴다: 몸이 외운 길이 그대로 통하지 않게.
 * 줄 번호는 그대로라 구역·매복 줄은 바뀌지 않는다
 */
export function mirrorMap(m: MapData): MapData {
  const last = m.rows[0].length - 1;
  const flip = (s: string) => [...s].reverse().join('');
  const cell = (x: Cell): Cell => ({ c: last - x.c, r: x.r });
  const area = (a: SpawnArea): SpawnArea => ({ ...a, minC: last - a.maxC, maxC: last - a.minC });
  return {
    ...m,
    rows: m.rows.map(flip),
    start: cell(m.start),
    spawnArea: area(m.spawnArea),
    zones: m.zones?.map((z) => ({ ...z, spawn: area(z.spawn) })),
    lanes: m.lanes?.map((l) => ({ ...l, from: cell(l.from), to: cell(l.to) })),
    rivers: m.rivers?.map((d) => {
      // 통나무 무늬는 강의 왼쪽 끝부터 센다. 뒤집으면 오른쪽 끝부터 세던 것이 되므로, 강 너비만큼 밀어서 뒤집는다
      const row = m.rows[d.r];
      const span = row.lastIndexOf('r') - row.indexOf('r');
      const n = d.pattern.length;
      const pattern = Array.from({ length: n }, (_, i) => d.pattern[(((span - i) % n) + n) % n]).join('');
      return { ...d, pattern, dir: d.dir === 1 ? -1 : 1 };
    }),
  };
}
