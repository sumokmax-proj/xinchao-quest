import * as THREE from 'three';
import { disposeObject } from './models';

/**
 * 판 보너스 물건: 둥실 떠 있는 물건(보너스마다 모양이 다름, 말 조각은 보석) + 바닥의 빛나는 고리.
 * 빨간 예고 칸과 헷갈리지 않게 물건 색의 고리를 쓴다 (예고는 바닥 전체가 빨갛게 차오름).
 */
export interface PickupModel {
  group: THREE.Group;
  gem: THREE.Object3D;
  flat: boolean; // 앞면이 있는 모양: 빙글 돌지 않고 좌우로 살랑인다
  ring: THREE.Mesh;
}

type Vec = [number, number, number];
type Put = (geo: THREE.BufferGeometry, color: string, at: Vec, rot?: Vec, scale?: Vec) => void;
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ball = (r: number) => new THREE.SphereGeometry(r, 10, 8);
const rod = (top: number, bottom: number, h: number) => new THREE.CylinderGeometry(top, bottom, h, 12);
const HALF = Math.PI / 2;

/** 보너스 id → 모양. 가운데가 원점, 앞면은 +z, 크기는 0.5칸쯤 */
const SHAPES: Record<string, (put: Put, c: string) => void> = {
  // 날쌘 발: 날개 달린 장화
  swift: (put, c) => {
    put(box(0.17, 0.3, 0.16), c, [-0.05, 0.08, 0]);
    put(box(0.34, 0.14, 0.18), c, [0.03, -0.13, 0]);
    put(box(0.38, 0.05, 0.2), '#5a3a24', [0.03, -0.22, 0]);
    for (const i of [0, 1, 2]) put(box(0.24 - i * 0.05, 0.06, 0.05), '#ffffff', [-0.24, 0.17 - i * 0.085, 0.06], [0, 0, -0.35]);
  },
  // 기세: 불꽃
  momentum: (put, c) => {
    put(ball(0.19), c, [0, -0.08, 0]);
    put(new THREE.ConeGeometry(0.17, 0.36, 10), c, [0, 0.16, 0]);
    put(new THREE.ConeGeometry(0.09, 0.24, 8), c, [0.15, 0.04, 0], [0, 0, -0.35]);
    put(new THREE.ConeGeometry(0.09, 0.22, 8), c, [-0.15, 0.02, 0], [0, 0, 0.35]);
    put(ball(0.12), '#ffe07a', [0, -0.07, 0.12], [0, 0, 0], [0.9, 1.3, 0.7]);
  },
  // 매의 깃털
  feather: (put, c) => {
    put(ball(0.15), c, [0.03, 0.06, 0], [0, 0, -0.5], [0.75, 1.9, 0.3]);
    put(box(0.03, 0.62, 0.05), '#8a6a4a', [-0.01, -0.02, 0.03], [0, 0, -0.5]);
    put(ball(0.08), '#6a4a34', [0.14, 0.24, 0.02], [0, 0, -0.5], [0.9, 1.3, 0.5]);
  },
  // 금화 주머니
  purse: (put, c) => {
    put(ball(0.22), '#a8703a', [0, -0.07, 0], [0, 0, 0], [1.05, 0.95, 0.9]);
    put(rod(0.14, 0.07, 0.13), '#a8703a', [0, 0.17, 0]);
    put(rod(0.095, 0.095, 0.05), '#5a3a24', [0, 0.11, 0]);
    put(rod(0.11, 0.11, 0.04), c, [0, -0.06, 0.2], [HALF, 0, 0]);
  },
  // 고요의 종
  bell: (put, c) => {
    put(rod(0.09, 0.2, 0.26), c, [0, 0.02, 0]);
    put(ball(0.1), c, [0, 0.14, 0]);
    put(rod(0.25, 0.25, 0.05), c, [0, -0.13, 0]);
    put(ball(0.07), '#f5c542', [0, -0.19, 0]);
    put(new THREE.TorusGeometry(0.06, 0.02, 6, 12), '#f5c542', [0, 0.27, 0]);
  },
  // 복습 두루마리
  scroll: (put, c) => {
    put(box(0.34, 0.34, 0.04), '#f6ecd0', [0, 0, 0]);
    for (const y of [-0.19, 0.19]) {
      put(rod(0.055, 0.055, 0.42), c, [0, y, 0], [0, 0, HALF]);
      for (const x of [-0.23, 0.23]) put(ball(0.05), '#5a3a24', [x, y, 0]);
    }
    for (const y of [-0.06, 0.02, 0.1]) put(box(0.22, 0.025, 0.02), '#7a6a5a', [0, y, 0.03]);
  },
  // 반격: 되돌아오는 화살표
  counter: (put, c) => {
    put(new THREE.TorusGeometry(0.18, 0.06, 8, 20, Math.PI * 1.25), c, [0, 0, 0], [0, 0, -0.1]);
    put(new THREE.ConeGeometry(0.17, 0.26, 4), '#ffe3ef', [0.17, -0.13, 0.04], [0, 0, Math.PI - 0.1], [1, 1, 0.5]);
  },
  // 기습: 단검
  opener: (put, c) => {
    put(box(0.1, 0.3, 0.04), '#e8eef4', [0.07, 0.07, 0], [0, 0, -0.5]);
    put(new THREE.ConeGeometry(0.07, 0.14, 4), '#e8eef4', [0.17, 0.26, 0], [0, 0, -0.5], [1, 1, 0.4]);
    put(box(0.25, 0.06, 0.08), c, [-0.02, -0.09, 0], [0, 0, -0.5]);
    put(box(0.065, 0.19, 0.065), '#5a3a24', [-0.08, -0.2, 0], [0, 0, -0.5]);
  },
  // 북소리: 북과 채
  drum: (put, c) => {
    put(rod(0.22, 0.22, 0.2), '#c23b2e', [0, -0.07, 0]);
    for (const y of [-0.17, 0.03]) put(rod(0.235, 0.235, 0.04), c, [0, y, 0]);
    put(rod(0.2, 0.2, 0.02), '#f6ecd0', [0, 0.06, 0]);
    for (const s of [-1, 1]) {
      put(rod(0.02, 0.02, 0.34), '#d9a866', [s * 0.1, 0.17, 0.02], [0, 0, s * 0.9]);
      put(ball(0.045), '#d9a866', [s * -0.03, 0.07, 0.02]);
    }
  },
};
export const PICKUP_SHAPES = Object.keys(SHAPES);

/** shape: 보너스 id. 없으면 보석 */
export function makePickup(color: string, shape = ''): PickupModel {
  const group = new THREE.Group();
  const gem = new THREE.Group();
  const put: Put = (geo, c, at, rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 }));
    m.position.set(...at);
    m.rotation.set(...rot);
    m.scale.set(...scale);
    m.castShadow = true;
    gem.add(m);
  };
  const draw = SHAPES[shape];
  if (draw) {
    draw(put, color);
    gem.rotation.x = -0.75; // 위에서 내려다보는 카메라 쪽으로 앞면을 눕힌다
    gem.scale.setScalar(1.15);
  } else put(new THREE.OctahedronGeometry(0.2, 0), color, [0, 0, 0], [0, 0, 0], [1, 1.35, 1]);
  gem.position.y = 0.5;
  group.add(gem);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.38, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);
  return { group, gem, ring, flat: !!draw };
}

/** 매 프레임: 둥실둥실, 빙글빙글, 고리가 숨쉬듯 (t는 ms, appear는 0→1 등장) */
export function animatePickup(m: PickupModel, nowMs: number, appear: number, phase: number): void {
  const s = Math.min(1, appear);
  m.group.scale.setScalar(0.001 + s * (1 + (1 - s) * 0.4));
  m.gem.position.y = 0.5 + Math.sin(nowMs / 300 + phase) * 0.07;
  m.gem.rotation.y = m.flat ? Math.sin(nowMs / 600 + phase) * 0.35 : nowMs / 500 + phase;
  const pulse = 1 + Math.sin(nowMs / 250 + phase) * 0.08;
  m.ring.scale.set(pulse, pulse, pulse);
}

export function disposePickup(scene: THREE.Scene, m: PickupModel): void {
  scene.remove(m.group);
  disposeObject(m.group);
}

/** 바닥에 그린 화살표: 길 듣고 찾기의 출발점. 화면 위쪽을 가리킨다 */
export type GroundArrow = THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
export function makeGroundArrow(scene: THREE.Scene, x: number, z: number): GroundArrow {
  const s = new THREE.Shape();
  for (const [i, [px, py]] of [[0, 0.42], [0.36, 0.04], [0.14, 0.04], [0.14, -0.4], [-0.14, -0.4], [-0.14, 0.04], [-0.36, 0.04]].entries()) i ? s.lineTo(px, py) : s.moveTo(px, py);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.95, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.04, z);
  scene.add(mesh);
  return mesh;
}
export function disposeGroundArrow(scene: THREE.Scene, a: GroundArrow): void {
  scene.remove(a);
  a.geometry.dispose();
  a.material.dispose();
}
