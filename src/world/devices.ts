import type { Cell, MapData, SpawnArea } from './Grid';

/**
 * 맵 장치 (순수 로직, 결정 #35·#36). 맵 글자 하나가 장치 하나다.
 *   =  구역 문: 그 구역의 웨이브를 다 잡으면 열림
 *   o  항아리·바구니: 부딪히면 깨짐        b  대나무: 두 번 베면 길이 열림
 *   C  보물상자: 퀴즈를 맞히면 열림
 *   L  레버·물꼬   i  등불: 부딪히면 켜짐 → 같은 구역의 스위치를 모두 켜면 w·g가 열리고 안개가 걷힘
 *   w  물 댄 논(물꼬로 빠짐)   g  쇠창살
 *   1 2 3  가시·불씨 바닥 (박자가 다른 세 묶음, 걸을 수 있음)
 *   t  모래톱: 밀물 때 잠김 (평소 걸을 수 있음)
 *   r  강: 떠내려오는 통나무 위만 걸을 수 있음 (플레이어만)
 */
export type DeviceKind = 'gate' | 'jar' | 'bamboo' | 'chest' | 'switch' | 'lantern';

export const DEVICE_TILES: Record<string, DeviceKind> = { '=': 'gate', o: 'jar', b: 'bamboo', C: 'chest', L: 'switch', i: 'lantern' };
/** 스위치를 모두 켜면 바닥이 되는 글자 */
export const SWITCHED_TILES = 'wg';
export const SPIKE_TILES = '123';
/** 그냥 걸을 수 있는 글자 */
export const WALK_TILES = '.123t';

/** 한 방향으로 줄을 지나가는 것 (굴러오는 통나무, 수레) */
export interface LaneDef {
  from: Cell;
  to: Cell;
  every: number; // 이 간격(초)으로
  offset?: number; // 첫 번째까지 (없으면 every의 절반)
  kind: 'log' | 'cart';
}

/** 통나무가 흐르는 강 한 줄. pattern의 글자가 '.'이 아니면 통나무 */
export interface RiverDef {
  r: number;
  pattern: string;
  dir: 1 | -1;
  step?: number; // 한 칸 흐르는 시간(초). 없으면 config
  kind?: 'log' | 'boat';
}

/** 구역 하나. 0번이 시작 구역(맵 아래쪽) */
export interface ZoneDef {
  minR: number;
  maxR: number;
  spawn: SpawnArea;
  /** 안개: 이 거리(칸)까지만 잘 보인다. 구역의 등불을 모두 켜면 걷힘 */
  fog?: number;
  /** 천장에서 떨어지는 돌: 간격(초)과 빽빽함(0~1) */
  rocks?: { every: number; density: number };
}

/** 구역이 없는 맵(마을·예전 맵)은 통째로 구역 하나 */
export const zonesOf = (m: Pick<MapData, 'rows' | 'spawnArea' | 'zones'>): ZoneDef[] =>
  m.zones?.length ? m.zones : [{ minR: 0, maxR: m.rows.length - 1, spawn: m.spawnArea }];

export function zoneAt(zones: readonly ZoneDef[], r: number): number {
  const i = zones.findIndex((z) => r >= z.minR && r <= z.maxR);
  return i >= 0 ? i : 0;
}

/** 구역 안에서 조건에 맞는 칸들 */
export function cellsIn(rows: readonly string[], zone: Pick<ZoneDef, 'minR' | 'maxR'>, letters: string): Cell[] {
  const out: Cell[] = [];
  for (let r = zone.minR; r <= zone.maxR; r++) for (let c = 0; c < rows[r].length; c++) if (letters.includes(rows[r][c])) out.push({ c, r });
  return out;
}

/** 줄 공격이 지나가는 칸들 (from에서 to까지 순서대로) */
export function laneCells(l: Pick<LaneDef, 'from' | 'to'>): Cell[] {
  const dc = Math.sign(l.to.c - l.from.c);
  const dr = Math.sign(l.to.r - l.from.r);
  const n = Math.max(Math.abs(l.to.c - l.from.c), Math.abs(l.to.r - l.from.r));
  return Array.from({ length: n + 1 }, (_, i) => ({ c: l.from.c + dc * i, r: l.from.r + dr * i }));
}

/** 강 한 줄의 상태. shift가 흐른 칸 수 */
export class River {
  readonly minC: number;
  readonly maxC: number;
  shift = 0;
  private t = 0;
  constructor(
    readonly def: RiverDef,
    row: string,
  ) {
    this.minC = row.indexOf('r');
    this.maxC = row.lastIndexOf('r');
  }

  hasLog(c: number): boolean {
    if (c < this.minC || c > this.maxC) return false;
    const n = this.def.pattern.length;
    return this.def.pattern[(((c - this.minC - this.shift) % n) + n) % n] !== '.';
  }

  /** 시간이 흐른다. 한 칸 흘렀으면 true */
  update(dt: number, defaultStep: number): boolean {
    this.t += dt;
    const step = this.def.step ?? defaultStep;
    if (this.t < step) return false;
    this.t -= step;
    this.shift += this.def.dir;
    return true;
  }
}
