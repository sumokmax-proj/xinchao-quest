import type { Cell } from '../world/Grid';
import { cellsIn, laneCells, SPIKE_TILES, type LaneDef, type ZoneDef } from '../world/devices';
import { meteorCells } from '../entities/dragonBrain';
import { escapeSteps } from './Telegraph';
import type { Rng } from '../core/random';

/**
 * 맵 함정 (순수 로직). 약속은 몬스터의 공격과 같다: 빨간 예고 → 끝나는 순간 그 칸에 있으면 맞는다.
 * - spike: 가시·불씨 바닥. 세 묶음이 번갈아 (박자를 읽고 건넌다)
 * - lane:  굴러오는 통나무·수레. 줄 전체 예고 → 한 칸씩 지나가며 부딪힘
 * - rock:  떨어지는 돌. 플레이어 둘레에 흩어지고 피할 칸은 늘 남는다
 * - tide:  밀물. 모래톱 전체 예고 → 잠깐 물에 잠김(못 지나감)
 * 플레이어가 있는 구역의 함정만 움직인다.
 */
export type HazardKind = 'spike' | 'lane' | 'rock' | 'tide';

export const HAZARD = {
  spike: { period: 3.3, warn: 0.85, damage: 6 },
  lane: { warn: 1.15, step: 0.09, damage: 8 },
  rock: { warn: 1.3, radius: 3, damage: 7 },
  tide: { period: 9.5, warn: 1.7, flood: 2.2 },
} as const;

export interface HazardWarn {
  id: number;
  kind: HazardKind;
  cells: Cell[];
  elapsed: number;
  duration: number;
}

export interface Roller {
  id: number;
  lane: LaneDef;
  cells: Cell[];
  /** 지금 지나가는 칸 번호 (소수점은 칸 사이) */
  pos: number;
  hit: boolean; // 이번에 플레이어를 이미 쳤나
}

/** strike: 이 칸들에 있으면 맞음 / flood·ebb: 물이 찼다·빠졌다 */
export type HazardEvent = { kind: HazardKind; type: 'strike' | 'warn'; cells: Cell[]; roller?: Roller } | { kind: 'tide'; type: 'flood' | 'ebb'; cells: Cell[] };

export class Hazards {
  warns: HazardWarn[] = [];
  rollers: Roller[] = [];
  flooded = false;
  private nextId = 1;
  private zone = -1;
  private t = 0;
  private spikes: Cell[][] = [];
  private tide: Cell[] = [];
  private lanes: { def: LaneDef; cells: Cell[]; left: number }[] = [];
  private rockLeft = 0;
  private spikeDone = new Set<string>();

  constructor(
    private readonly zones: readonly ZoneDef[],
    private readonly laneDefs: readonly LaneDef[],
    private readonly rng: Rng,
    /** 함정이 나오는 간격 배율 (심화는 1보다 작게). 예고 시간은 바뀌지 않는다 */
    private readonly pace = 1,
  ) {}

  /** 지금 빨갛거나 부딪힐 칸 (몬스터가 공격을 시작할 때 "피할 칸" 검사, 봇의 피하기) */
  get danger(): Cell[] {
    return [...this.warns.flatMap((w) => w.cells), ...this.rollers.flatMap((r) => r.cells.slice(Math.max(0, Math.floor(r.pos))))];
  }

  isFlooded(c: number, r: number): boolean {
    return this.flooded && this.tide.some((x) => x.c === c && x.r === r);
  }

  /** 구역이 바뀌면 그 구역의 함정으로 새로 시작 */
  setZone(zone: number, rows: readonly string[]): void {
    if (zone === this.zone) return;
    this.zone = zone;
    const z = this.zones[zone];
    this.t = 0;
    this.warns = [];
    this.rollers = [];
    this.flooded = false;
    this.spikeDone.clear();
    this.spikes = [...SPIKE_TILES].map((ch) => cellsIn(rows, z, ch));
    this.tide = cellsIn(rows, z, 't');
    this.lanes = this.laneDefs
      .filter((l) => l.from.r >= z.minR && l.from.r <= z.maxR)
      .map((def) => ({ def, cells: laneCells(def), left: (def.offset ?? def.every / 2) * this.pace }));
    this.rockLeft = z.rocks ? z.rocks.every * 0.6 * this.pace : 0;
  }

  /**
   * canWarn: 이 칸들을 빨갛게 해도 피할 칸이 남는가 (몬스터의 예고·다른 함정과 합쳐서). 아니면 이번 박자는 건너뛴다
   */
  update(dt: number, player: Cell, walkable: (c: number, r: number) => boolean, moveDuration: number, canWarn: (cells: readonly Cell[], seconds: number) => boolean = () => true): HazardEvent[] {
    const out: HazardEvent[] = [];
    if (this.zone < 0) return out;
    this.t += dt;
    const warn = (kind: HazardKind, cells: Cell[], duration: number, elapsed = 0) => {
      this.warns.push({ id: this.nextId++, kind, cells, elapsed, duration });
      out.push({ kind, type: 'warn', cells });
    };

    // 가시: 묶음 k는 (k+1)/3 박자에 올라온다
    const sp = { ...HAZARD.spike, period: HAZARD.spike.period * this.pace };
    this.spikes.forEach((cells, k) => {
      if (!cells.length) return;
      const beat = this.t + sp.warn - ((k + 1) / SPIKE_TILES.length) * sp.period;
      if (beat < 0) return;
      const key = k + ':' + Math.floor(beat / sp.period);
      if (this.spikeDone.has(key)) return;
      this.spikeDone.add(key);
      if (canWarn(cells, sp.warn)) warn('spike', cells, sp.warn);
    });

    // 밀물
    const td = { ...HAZARD.tide, period: HAZARD.tide.period * this.pace };
    if (this.tide.length) {
      const phase = this.t % td.period;
      const floodAt = td.period - td.flood;
      if (this.flooded && phase < floodAt) {
        this.flooded = false;
        out.push({ kind: 'tide', type: 'ebb', cells: this.tide });
      } else if (!this.flooded && phase >= floodAt - td.warn && phase < floodAt && !this.warns.some((w) => w.kind === 'tide')) warn('tide', this.tide, floodAt - phase);
    }

    for (const l of this.lanes) {
      l.left -= dt;
      if (l.left > 0) continue;
      if (!canWarn(l.cells, HAZARD.lane.warn)) {
        l.left = 0.4;
        continue;
      }
      l.left += l.def.every * this.pace;
      warn('lane', l.cells, HAZARD.lane.warn);
    }

    const z = this.zones[this.zone];
    if (z.rocks) {
      this.rockLeft -= dt;
      if (this.rockLeft <= 0) {
        this.rockLeft += z.rocks.every * this.pace;
        const rk = HAZARD.rock;
        const open = (c: number, r: number) => r >= z.minR && r <= z.maxR && ((c === player.c && r === player.r) || walkable(c, r));
        const cells = meteorCells(player, rk.radius, z.rocks.density, escapeSteps(rk.warn, moveDuration), open, this.rng);
        if (cells.length && canWarn(cells, rk.warn)) warn('rock', cells, rk.warn);
      }
    }

    const live: HazardWarn[] = [];
    for (const w of this.warns) {
      w.elapsed += dt;
      if (w.elapsed < w.duration) {
        live.push(w);
        continue;
      }
      if (w.kind === 'lane') {
        const l = this.lanes.find((x) => x.cells === w.cells);
        if (l) this.rollers.push({ id: this.nextId++, lane: l.def, cells: w.cells, pos: -0.5, hit: false });
      } else {
        out.push({ kind: w.kind, type: 'strike', cells: w.cells });
        if (w.kind === 'tide') {
          this.flooded = true;
          out.push({ kind: 'tide', type: 'flood', cells: w.cells });
        }
      }
    }
    this.warns = live;

    // 굴러가는 것: 새로 들어선 칸마다 부딪힘
    this.rollers = this.rollers.filter((r) => {
      const before = Math.floor(r.pos);
      r.pos += dt / HAZARD.lane.step;
      for (let i = before + 1; i <= Math.floor(r.pos) && i < r.cells.length; i++) out.push({ kind: 'lane', type: 'strike', cells: [r.cells[i]], roller: r });
      return r.pos < r.cells.length;
    });
    return out;
  }

  /** 판이 끝나면 남은 예고를 지운다 */
  clear(): void {
    this.warns = [];
    this.rollers = [];
    this.flooded = false;
    this.zone = -1;
  }
}
