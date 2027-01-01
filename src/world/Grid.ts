import { type Rng } from '../core/random';
import { WALK_TILES, type LaneDef, type RiverDef, type ZoneDef } from './devices';

export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Cell {
  c: number; // 열 (가로 위치)
  r: number; // 행 (세로 위치)
}
export interface Step {
  dc: number;
  dr: number;
}

export const DIRS: Record<Dir, Step> = {
  up: { dc: 0, dr: -1 },
  down: { dc: 0, dr: 1 },
  left: { dc: -1, dr: 0 },
  right: { dc: 1, dr: 0 },
};

export interface SpawnArea {
  minC: number;
  maxC: number;
  minR: number;
  maxR: number;
}

export interface MapData {
  name: string;
  theme?: string; // 색·소품 분위기 (render/themes.ts)
  rows: string[];
  start: Cell;
  spawnArea: SpawnArea;
  /** 구역 (0번이 시작 구역 = 맵 아래쪽). 없으면 맵 전체가 구역 하나 */
  zones?: ZoneDef[];
  lanes?: LaneDef[];
  rivers?: RiverDef[];
}

export const FLOOR = '.';

/** 타일 격자. 글자 한 개 = 한 칸. '.'과 걸을 수 있는 장치(가시·모래톱, devices.ts)만 걸을 수 있다. 부서지거나 열리면 글자가 바뀐다 */
export class Grid {
  readonly width: number;
  readonly height: number;

  /** 밀물이 들어와 모래톱(t)이 잠겼나 */
  flooded = false;
  private readonly tiles: string[];

  constructor(rows: readonly string[]) {
    if (rows.length === 0) throw new Error('맵이 비어 있음');
    this.width = rows[0].length;
    this.height = rows.length;
    this.tiles = rows.slice();
    rows.forEach((row, i) => {
      if (row.length !== this.width) throw new Error(`맵 ${i}번째 줄 길이가 다름`);
    });
  }

  get rows(): readonly string[] {
    return this.tiles;
  }

  /** 칸의 글자를 바꾼다 (문이 열림, 항아리가 깨짐) */
  setTile(c: number, r: number, ch: string): void {
    if (!this.inBounds(c, r)) return;
    this.tiles[r] = this.tiles[r].slice(0, c) + ch + this.tiles[r].slice(c + 1);
  }

  inBounds(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.width && r < this.height;
  }

  tileAt(c: number, r: number): string | null {
    return this.inBounds(c, r) ? this.tiles[r][c] : null;
  }

  /** 맵 밖이거나 나무·바위·덤불이면 막힘 */
  isBlocked(c: number, r: number): boolean {
    const ch = this.tileAt(c, r);
    return ch === null || !WALK_TILES.includes(ch) || (ch === 't' && this.flooded);
  }

  /** 칸 번호 → 3D 좌표 (맵 가운데가 0) */
  worldX(c: number): number {
    return c - (this.width - 1) / 2;
  }
  worldZ(r: number): number {
    return r - (this.height - 1) / 2;
  }
}

export const manhattan = (a: Cell, b: Cell): number => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);

/** 막히지 않았고, 누가(플레이어·다른 고블린) 서 있지도 않은 칸인가 */
export function isCellFree(grid: Grid, c: number, r: number, occupied: readonly Cell[]): boolean {
  return !grid.isBlocked(c, r) && !occupied.some((o) => o.c === c && o.r === r);
}

/**
 * 고블린 등장 칸 고르기 (프로토타입과 같은 방식).
 * 등장 구역 안에서 무작위로 뽑되, 빈 칸이고 플레이어와 minDist 이상 떨어져야 한다.
 * maxTries번 안에 못 찾으면 등장 구역의 빈 칸 중 플레이어에게서 가장 먼 칸 (막힌 칸에는 절대 나오지 않게).
 */
export function findSpawnCell(
  grid: Grid,
  area: SpawnArea,
  occupied: readonly Cell[],
  player: Cell,
  minDist: number,
  rng: Rng,
  maxTries: number,
): Cell {
  const cols = area.maxC - area.minC + 1;
  const rowsN = area.maxR - area.minR + 1;
  let cell: Cell = { c: area.minC, r: area.minR };
  for (let i = 0; i < maxTries; i++) {
    cell = { c: area.minC + Math.floor(rng() * cols), r: area.minR + Math.floor(rng() * rowsN) };
    if (isCellFree(grid, cell.c, cell.r, occupied) && manhattan(cell, player) >= minDist) return cell;
  }
  let best = cell;
  let far = -1;
  for (let r = area.minR; r <= area.maxR; r++)
    for (let c = area.minC; c <= area.maxC; c++) {
      const d = manhattan({ c, r }, player);
      if (d > far && isCellFree(grid, c, r, occupied)) {
        far = d;
        best = { c, r };
      }
    }
  return best;
}
