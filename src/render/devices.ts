import * as THREE from 'three';
import type { Hazards, Roller } from '../combat/Hazards';
import { easeOut } from '../core/math';
import { DEVICE_TILES, SPIKE_TILES, type River } from '../world/devices';
import type { Cell, Grid } from '../world/Grid';
import { makeTelegraphMesh } from './Effects';
import { mergeByMaterial } from './merge';
import type { Theme } from './themes';

/**
 * 맵 장치의 모양 (문·항아리·대나무·상자·스위치·가시·모래톱·통나무·수레·떨어지는 돌·안개).
 * 규칙은 world/devices.ts와 combat/Hazards.ts가 정하고, 여기서는 보이는 것만 맡는다.
 */
const lam = (color: string) => new THREE.MeshLambertMaterial({ color });
const glowM = (color: string) => new THREE.MeshBasicMaterial({ color });

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 6),
  ball: new THREE.IcosahedronGeometry(0.5, 1),
  ring: new THREE.RingGeometry(0.4, 0.5, 24),
};
const SHARED = new Set<THREE.BufferGeometry>(Object.values(G));

type Part = [keyof typeof G, string, number, number, number, number, number, number]; // 도형, 색, 크기 xyz, 위치 xyz

/** 색칠한 도형 몇 개를 합친 모양 하나 */
function shape(parts: Part[]): THREE.Group {
  const g = new THREE.Group();
  const mats = new Map<string, THREE.Material>();
  for (const [geo, color, sx, sy, sz, x, y, z] of parts) {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = lam(color)));
    const mesh = new THREE.Mesh(G[geo], m);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
  }
  mergeByMaterial(g);
  return g;
}

/** 누를 수 있는 것 아래의 금색 고리 ("여기에 부딪혀 보라") */
function hintRing(color = '#ffd45e'): THREE.Mesh {
  const ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.name = 'hint';
  return ring;
}

function makeDevice(ch: string, stone: boolean): THREE.Group {
  switch (ch) {
    case '=':
      return stone
        ? shape([0, 1, 2, 3].map((i): Part => ['box', '#4a4550', 0.1, 1.15, 0.1, -0.36 + i * 0.24, 0.58, 0]).concat([['box', '#6a6472', 1, 0.12, 0.16, 0, 0.3, 0], ['box', '#6a6472', 1, 0.12, 0.16, 0, 0.9, 0]]))
        : shape([0, 1, 2].map((i): Part => ['box', '#9a6a3a', 0.24, 0.85, 0.12, -0.33 + i * 0.33, 0.43, 0]).concat([['box', '#6f4826', 1, 0.12, 0.16, 0, 0.28, 0.02], ['box', '#6f4826', 1, 0.12, 0.16, 0, 0.66, 0.02]]));
    case 'o':
      return shape([['cyl', '#b5643a', 0.56, 0.42, 0.56, 0, 0.24, 0], ['cyl', '#c9794a', 0.66, 0.16, 0.66, 0, 0.32, 0], ['cyl', '#8a4526', 0.36, 0.14, 0.36, 0, 0.5, 0], ['cyl', '#3a2216', 0.28, 0.02, 0.28, 0, 0.58, 0]]);
    case 'b':
      return shape(
        [-0.34, -0.11, 0.12, 0.35].flatMap((x, i): Part[] => [
          ['cyl', '#c8d65a', 0.17, 1.15, 0.17, x, 0.57, (i % 2) * 0.16 - 0.08],
          ['cyl', '#8fa03a', 0.2, 0.05, 0.2, x, 0.45, (i % 2) * 0.16 - 0.08],
          ['cyl', '#8fa03a', 0.2, 0.05, 0.2, x, 0.85, (i % 2) * 0.16 - 0.08],
        ]),
      );
    case 'C':
      return shape([['box', '#8a5426', 0.72, 0.36, 0.5, 0, 0.2, 0], ['box', '#a8682e', 0.76, 0.2, 0.54, 0, 0.47, 0], ['box', '#f2c14b', 0.1, 0.6, 0.57, -0.24, 0.3, 0], ['box', '#f2c14b', 0.1, 0.6, 0.57, 0.24, 0.3, 0], ['box', '#ffe79a', 0.16, 0.18, 0.06, 0, 0.38, 0.29]]);
    case 'L': {
      const g = shape([['box', '#6d6a74', 0.6, 0.24, 0.5, 0, 0.12, 0]]);
      const stick = shape([['cyl', '#c9a25a', 0.1, 0.7, 0.1, 0, 0.35, 0], ['ball', '#e0553f', 0.24, 0.24, 0.24, 0, 0.72, 0]]);
      stick.name = 'stick';
      stick.position.y = 0.2;
      stick.rotation.z = 0.7;
      g.add(stick);
      return g;
    }
    case 'i': {
      const g = shape([['cyl', '#5a4030', 0.12, 0.8, 0.12, 0, 0.4, 0], ['box', '#5a4030', 0.46, 0.06, 0.46, 0, 1.22, 0], ['box', '#5a4030', 0.4, 0.06, 0.4, 0, 0.8, 0]]);
      const lamp = new THREE.Mesh(G.cyl, glowM('#4a4a52'));
      lamp.name = 'lamp';
      lamp.scale.set(0.34, 0.36, 0.34);
      lamp.position.y = 1.01;
      g.add(lamp);
      return g;
    }
    case 'g':
      return shape([0, 1, 2, 3, 4].map((i): Part => ['cyl', '#3f3c46', 0.09, 1.3, 0.09, -0.4 + i * 0.2, 0.65, 0]).concat([['box', '#56535c', 1, 0.1, 0.12, 0, 1.1, 0]]));
    default:
      return new THREE.Group();
  }
}

interface Warn3D {
  meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  rocks: THREE.Group[];
}

const at = new THREE.Matrix4();

export class DeviceView {
  private readonly root = new THREE.Group();
  private readonly items = new Map<string, THREE.Group>();
  private readonly fading: { o: THREE.Object3D; t: number; how: 'sink' | 'fall' | 'drain' }[] = [];
  private readonly spikes: { mesh: THREE.InstancedMesh; up: number }[] = [];
  private tide: THREE.InstancedMesh | null = null;
  private tideY = -0.3;
  private readonly logs: { river: River; mesh: THREE.InstancedMesh; since: number; shift: number }[] = [];
  private readonly warns = new Map<number, Warn3D>();
  private readonly rollers = new Map<number, THREE.Group>();
  private fog: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private fogWant = 0;
  private readonly rockColor: string;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly grid: Grid,
    theme: Theme,
    rivers: readonly River[],
  ) {
    this.root.name = 'devices';
    scene.add(this.root);
    const stone = !!theme.stone;
    this.rockColor = theme.rock;
    const spikeCells: Cell[][] = [...SPIKE_TILES].map(() => []);
    const tideCells: Cell[] = [];
    const waterM = lam(theme.water);
    for (let r = 0; r < grid.height; r++)
      for (let c = 0; c < grid.width; c++) {
        const ch = grid.tileAt(c, r)!;
        if (ch === 't') tideCells.push({ c, r });
        else if (SPIKE_TILES.includes(ch)) spikeCells[SPIKE_TILES.indexOf(ch)].push({ c, r });
        else if (ch === 'w') {
          const g = new THREE.Group();
          const m = new THREE.Mesh(G.box, waterM);
          m.scale.set(1, 0.14, 1);
          m.position.y = 0.02;
          m.receiveShadow = true;
          g.add(m);
          this.place(g, c, r);
        } else if (DEVICE_TILES[ch] || ch === 'g') {
          const g = makeDevice(ch, stone);
          if ('CLi'.includes(ch)) g.add(hintRing());
          this.place(g, c, r);
        }
      }
    // 가시(돌바닥) 또는 불씨(용의 성채)
    for (const cells of spikeCells) {
      const per = 4;
      const mesh = new THREE.InstancedMesh(G.cone, theme.ember ? glowM('#ff8a2a') : lam('#d8dce6'), cells.length * per);
      cells.forEach((cell, i) => {
        for (let k = 0; k < per; k++) {
          at.makeScale(theme.ember ? 0.34 : 0.2, 0.55, theme.ember ? 0.34 : 0.2);
          at.setPosition(grid.worldX(cell.c) + (k % 2 ? 0.22 : -0.22), 0.26, grid.worldZ(cell.r) + (k > 1 ? 0.22 : -0.22));
          mesh.setMatrixAt(i * per + k, at);
        }
      });
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.spikes.push({ mesh, up: 0 });
    }
    const plates = spikeCells.flat();
    if (plates.length) {
      const holes = new THREE.InstancedMesh(G.cyl, theme.ember ? glowM('#b8471a') : lam('#2e2b34'), plates.length * 4);
      plates.forEach((cell, i) => {
        for (let k = 0; k < 4; k++) {
          at.makeScale(0.22, 0.02, 0.22);
          at.setPosition(grid.worldX(cell.c) + (k % 2 ? 0.22 : -0.22), 0.008, grid.worldZ(cell.r) + (k > 1 ? 0.22 : -0.22));
          holes.setMatrixAt(i * 4 + k, at);
        }
      });
      holes.frustumCulled = false;
      this.root.add(holes);
    }
    if (tideCells.length) {
      const m = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial({ color: theme.water, transparent: true, opacity: 0.85 }), tideCells.length);
      tideCells.forEach((cell, i) => {
        at.makeScale(1, 0.3, 1);
        at.setPosition(grid.worldX(cell.c), 0, grid.worldZ(cell.r));
        m.setMatrixAt(i, at);
      });
      m.frustumCulled = false;
      m.position.y = this.tideY;
      this.tide = m;
      this.root.add(m);
    }
    for (const river of rivers) {
      const n = river.maxC - river.minC + 1;
      const boat = river.def.kind === 'boat';
      const geo = boat ? new THREE.BoxGeometry(0.9, 0.16, 0.66) : new THREE.CylinderGeometry(0.34, 0.34, 1, 9).rotateZ(Math.PI / 2);
      const mesh = new THREE.InstancedMesh(geo, lam(boat ? '#a5713c' : '#8a5a30'), n);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.logs.push({ river, mesh, since: 1, shift: river.shift });
    }
  }

  private place(g: THREE.Group, c: number, r: number): void {
    g.position.set(this.grid.worldX(c), 0, this.grid.worldZ(r));
    this.items.set(c + ',' + r, g);
    this.root.add(g);
  }

  /** 장치가 사라진다 (문이 내려감, 대나무가 쓰러짐, 물이 빠짐) */
  remove(c: number, r: number, how: 'sink' | 'fall' | 'drain' | 'now'): void {
    const g = this.items.get(c + ',' + r);
    if (!g) return;
    this.items.delete(c + ',' + r);
    if (how === 'now') this.root.remove(g);
    else this.fading.push({ o: g, t: 0, how });
  }

  /** 대나무를 한 번 베었을 때처럼 흔들림 */
  nudge(c: number, r: number): void {
    const g = this.items.get(c + ',' + r);
    if (g) g.rotation.z = 0.16;
  }

  /** 스위치를 켠 모양 */
  turnOn(c: number, r: number): void {
    const g = this.items.get(c + ',' + r);
    if (!g) return;
    const ring = g.getObjectByName('hint');
    if (ring) ring.visible = false;
    const stick = g.getObjectByName('stick');
    if (stick) stick.rotation.z = -0.7;
    const lamp = g.getObjectByName('lamp') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined;
    lamp?.material.color.set('#ffc24a');
  }

  /** 안개: radius칸까지만 보인다. null이면 걷힘 */
  setFog(radius: number | null, color = '#c9d6dc'): void {
    this.fogWant = radius === null ? 0 : 1;
    if (radius === null) return;
    if (!this.fog) {
      const size = 256;
      const span = 44; // 안개 판 한 변(칸)
      const cv = document.createElement('canvas');
      cv.width = cv.height = size;
      const g2 = cv.getContext('2d')!;
      const px = size / span;
      const grad = g2.createRadialGradient(size / 2, size / 2, radius * px * 0.7, size / 2, size / 2, radius * px * 1.6);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(255,255,255,0.97)');
      g2.fillStyle = grad;
      g2.fillRect(0, 0, size, size);
      // 모든 것 위에 그리되(depthTest 끔) 빨간 예고(renderOrder 10)보다는 먼저 → 안개 속에서도 빨간 칸은 보인다
      this.fog = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshBasicMaterial({ color, map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      this.fog.rotation.x = -Math.PI / 2;
      this.fog.renderOrder = 5;
      this.root.add(this.fog);
    }
  }

  get foggy(): boolean {
    return this.fogWant > 0;
  }

  /** 가시가 올라온 순간 */
  strikeSpikes(cells: readonly Cell[]): void {
    const ch = cells[0] && this.grid.tileAt(cells[0].c, cells[0].r);
    const i = ch ? SPIKE_TILES.indexOf(ch) : -1;
    if (i >= 0) this.spikes[i].up = 0.28;
  }

  /** dt는 연출 시간, player는 안개의 가운데 */
  update(dt: number, nowMs: number, hz: Hazards, player: { x: number; z: number }): void {
    const pulse = 1 + Math.sin(nowMs / 260) * 0.12;
    for (const g of this.items.values()) {
      const ring = g.children.length ? g.getObjectByName('hint') : null;
      if (ring?.visible) ring.scale.setScalar(pulse * 1.15);
      if (g.rotation.z) g.rotation.z = Math.abs(g.rotation.z) < 0.01 ? 0 : g.rotation.z * Math.pow(0.001, dt);
    }
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const f = this.fading[i];
      f.t += dt * (f.how === 'drain' ? 1.1 : 2.4);
      const k = Math.min(1, f.t);
      if (f.how === 'fall') {
        f.o.rotation.x = -easeOut(k) * 1.5;
        f.o.scale.setScalar(k < 0.7 ? 1 : Math.max(0.001, (1 - k) / 0.3));
      } else f.o.position.y = -(f.how === 'sink' ? 1.4 : 0.25) * easeOut(k);
      if (k >= 1) {
        this.root.remove(f.o);
        this.fading.splice(i, 1);
      }
    }
    for (const s of this.spikes) {
      if (s.up > 0) s.up -= dt;
      s.mesh.visible = s.up > 0;
      s.mesh.position.y = Math.min(0, -0.4 + Math.min(1, s.up * 12) * 0.4);
    }
    if (this.tide) {
      const warn = hz.warns.find((w) => w.kind === 'tide');
      const want = hz.flooded ? -0.07 : warn ? -0.3 + 0.17 * (warn.elapsed / warn.duration) : -0.3;
      this.tideY += (want - this.tideY) * Math.min(1, dt * 8);
      this.tide.position.y = this.tideY;
      this.tide.visible = this.tideY > -0.28;
    }
    for (const l of this.logs) {
      if (l.shift !== l.river.shift) {
        l.shift = l.river.shift;
        l.since = 0;
      }
      l.since = Math.min(1, l.since + dt / 0.15);
      const boat = l.river.def.kind === 'boat';
      const back = (1 - l.since) * l.river.def.dir;
      const z = this.grid.worldZ(l.river.def.r);
      for (let c = l.river.minC; c <= l.river.maxC; c++) {
        const has = l.river.hasLog(c);
        at.makeScale(has ? 1 : 0.0001, has ? 1 : 0.0001, has ? 1 : 0.0001);
        at.setPosition(this.grid.worldX(c) - back, (boat ? -0.1 : -0.3) + Math.sin(nowMs / 420 + c) * 0.015, z);
        l.mesh.setMatrixAt(c - l.river.minC, at);
      }
      l.mesh.instanceMatrix.needsUpdate = true;
    }
    this.syncWarns(hz);
    this.syncRollers(hz.rollers, dt);
    if (this.fog) {
      const m = this.fog.material;
      m.opacity += (this.fogWant - m.opacity) * Math.min(1, dt * 2.5);
      this.fog.visible = m.opacity > 0.01;
      this.fog.position.set(player.x, 0.05, player.z);
    }
  }

  private syncWarns(hz: Hazards): void {
    const live = new Set<number>();
    for (const w of hz.warns) {
      live.add(w.id);
      let v = this.warns.get(w.id);
      if (!v) {
        v = { meshes: w.cells.map((c) => makeTelegraphMesh(this.grid.worldX(c.c), this.grid.worldZ(c.r))), rocks: [] };
        v.meshes.forEach((m) => this.root.add(m));
        if (w.kind === 'rock')
          v.rocks = w.cells.map((c) => {
            const g = shape([['cone', this.rockColor, 0.55, 1.1, 0.55, 0, 0, 0]]);
            g.rotation.x = Math.PI;
            g.position.set(this.grid.worldX(c.c), 7, this.grid.worldZ(c.r));
            this.root.add(g);
            return g;
          });
        this.warns.set(w.id, v);
      }
      const k = w.elapsed / w.duration;
      // 몬스터의 빨간 예고와 같은 진하기·깜빡임
      for (const m of v.meshes) m.material.opacity = 0.18 + 0.5 * k + Math.sin(w.elapsed * 30) * 0.08;
      for (const g of v.rocks) {
        g.visible = k > 0.7;
        g.position.y = 0.6 + 6.5 * (1 - Math.max(0, (k - 0.7) / 0.3));
      }
    }
    for (const [id, v] of this.warns) {
      if (live.has(id)) continue;
      for (const m of v.meshes) {
        this.root.remove(m);
        m.material.dispose();
      }
      v.rocks.forEach((g) => this.drop(g));
      this.warns.delete(id);
    }
  }

  private syncRollers(list: readonly Roller[], dt: number): void {
    const live = new Set<number>();
    for (const r of list) {
      live.add(r.id);
      let g = this.rollers.get(r.id);
      const a = r.cells[0];
      const b = r.cells[r.cells.length - 1];
      const dx = Math.sign(b.c - a.c);
      const dz = Math.sign(b.r - a.r);
      if (!g) {
        g = new THREE.Group();
        const body =
          r.lane.kind === 'cart'
            ? shape([['box', '#8a5a30', 0.8, 0.3, 0.7, 0, 0.42, 0], ['ball', '#e8732a', 0.34, 0.34, 0.34, -0.2, 0.68, 0.1], ['ball', '#f2d03a', 0.34, 0.34, 0.34, 0.12, 0.68, -0.14], ['ball', '#7cc04a', 0.34, 0.34, 0.34, 0.2, 0.66, 0.16], ['cyl', '#3a2a1c', 0.5, 0.1, 0.5, 0, 0.25, 0]])
            : shape([['cyl', '#8a5a30', 0.74, 0.98, 0.74, 0, 0, 0], ['cyl', '#d8b070', 0.6, 1.0, 0.6, 0, 0, 0]]);
        body.name = 'body';
        if (r.lane.kind === 'log') {
          // 굴러가는 방향과 수직으로 눕힌다
          if (dz) body.rotation.z = Math.PI / 2;
          else body.rotation.x = Math.PI / 2;
          g.position.y = 0.37;
        }
        g.add(body);
        this.root.add(g);
        this.rollers.set(r.id, g);
      }
      g.position.x = this.grid.worldX(a.c) + dx * r.pos;
      g.position.z = this.grid.worldZ(a.r) + dz * r.pos;
      if (r.lane.kind === 'log') {
        g.rotation.x += dz * dt * 14;
        g.rotation.z -= dx * dt * 14;
      }
    }
    for (const [id, g] of this.rollers)
      if (!live.has(id)) {
        this.drop(g);
        this.rollers.delete(id);
      }
  }

  private drop(o: THREE.Object3D): void {
    this.root.remove(o);
    disposeTree(o);
  }

  dispose(): void {
    this.scene.remove(this.root);
    disposeTree(this.root);
    this.items.clear();
    this.warns.clear();
    this.rollers.clear();
  }
}

/** 같이 쓰는 기본 도형(G)은 남기고 지운다 */
function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (!SHARED.has(m.geometry) && m.geometry.type !== 'PlaneGeometry') m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const x of mats) {
      (x as THREE.MeshBasicMaterial).map?.dispose();
      x.dispose();
    }
    if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
  });
}
