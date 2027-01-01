import * as THREE from 'three';
import { mat } from './scene';

/** 마을 꾸미기 물건 (단순 도형). 모두 한 칸 안에 들어가고, 원점이 칸 바닥 가운데 */
type Vec = [number, number, number];
const put = (g: THREE.Group, geo: THREE.BufferGeometry, color: string, at: Vec, scale: Vec = [1, 1, 1], rot: Vec = [0, 0, 0]): THREE.Mesh => {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(...at);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  m.castShadow = true;
  g.add(m);
  return m;
};
const ball = (r: number) => new THREE.SphereGeometry(r, 10, 8);
const cube = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const rod = (r: number, h: number, r2 = r) => new THREE.CylinderGeometry(r, r2, h, 10);

/** 앉아 있는 네발 동물: 몸통·머리·귀·꼬리 */
function pet(g: THREE.Group, fur: string, belly: string, dog: boolean): void {
  put(g, ball(0.22), fur, [0, 0.22, -0.04], [0.95, 1.1, 1.15]);
  put(g, ball(0.13), belly, [0, 0.22, 0.12], [0.9, 1.1, 0.8]);
  put(g, ball(0.2), fur, [0, 0.56, 0.1], [1.05, 0.95, 0.95]);
  put(g, ball(0.08), belly, [0, 0.51, 0.27], [1.1, 0.8, dog ? 1.5 : 0.9]);
  put(g, ball(0.03), '#1a1a1a', [0, 0.545, dog ? 0.385 : 0.335]);
  for (const s of [-1, 1]) {
    put(g, ball(0.03), '#1a1a1a', [s * 0.085, 0.61, 0.265]);
    put(g, ball(0.06), belly, [s * 0.1, 0.05, 0.2], [1, 0.7, 1.3]);
    if (dog) put(g, ball(0.08), '#8a5a30', [s * 0.19, 0.57, 0.08], [0.5, 1.4, 0.9]);
    else put(g, new THREE.ConeGeometry(0.075, 0.15, 4), fur, [s * 0.12, 0.76, 0.08], [1, 1, 0.6], [0, 0, -s * 0.2]);
  }
  put(g, rod(0.035, 0.34), fur, [0.16, 0.3, -0.24], [1, 1, 1], [-0.5, 0, -0.5]);
}

const MAKE: Record<string, (g: THREE.Group) => void> = {
  flowerpot: (g) => {
    put(g, rod(0.27, 0.32, 0.19), '#b5562f', [0, 0.16, 0]);
    put(g, rod(0.3, 0.07), '#c9693c', [0, 0.33, 0]);
    put(g, ball(0.25), '#3f8a45', [0, 0.45, 0], [1, 0.75, 1]);
    const spots: Vec[] = [[0, 0.68, 0], [0.18, 0.6, 0.08], [-0.17, 0.6, 0.1], [0.03, 0.57, 0.21], [-0.08, 0.63, -0.16], [0.14, 0.62, -0.13]];
    spots.forEach((p, i) => put(g, ball(0.085), ['#e8486a', '#ffd45e', '#f58fb0'][i % 3], p));
  },
  bench: (g) => {
    put(g, cube(0.86, 0.1, 0.34), '#c9c5ba', [0, 0.32, 0.04]);
    put(g, cube(0.86, 0.34, 0.08), '#b8b4a8', [0, 0.54, -0.15], [1, 1, 1], [-0.12, 0, 0]);
    for (const s of [-1, 1]) put(g, cube(0.12, 0.28, 0.3), '#9d998e', [s * 0.3, 0.14, 0.03]);
  },
  cat: (g) => pet(g, '#f0953a', '#fff3df', false),
  dog: (g) => pet(g, '#d9a866', '#fff3df', true),
  scooter: (g) => {
    for (const x of [-0.3, 0.3]) {
      put(g, rod(0.16, 0.09), '#22252a', [x, 0.16, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      put(g, rod(0.07, 0.1), '#c8d0d8', [x, 0.16, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    }
    put(g, cube(0.34, 0.08, 0.2), '#d93a3a', [0.03, 0.2, 0]);
    put(g, cube(0.34, 0.24, 0.22), '#d93a3a', [-0.22, 0.36, 0]);
    put(g, cube(0.4, 0.08, 0.22), '#2a2a2a', [-0.2, 0.52, 0]);
    put(g, cube(0.08, 0.46, 0.24), '#e85050', [0.25, 0.42, 0], [1, 1, 1], [0, 0, 0.25]);
    put(g, rod(0.025, 0.42), '#2a2a2a', [0.18, 0.69, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    put(g, ball(0.07), '#fff3b0', [0.27, 0.62, 0]);
  },
  peach: (g) => {
    put(g, rod(0.07, 0.8, 0.11), '#6a4630', [0, 0.4, 0]);
    put(g, rod(0.04, 0.5), '#6a4630', [0.17, 0.85, 0], [1, 1, 1], [0, 0, -0.7]);
    put(g, rod(0.04, 0.5), '#6a4630', [-0.17, 0.9, 0.03], [1, 1, 1], [0, 0, 0.65]);
    const puffs: [Vec, number][] = [[[0, 1.3, 0], 0.32], [[0.34, 1.08, 0.05], 0.25], [[-0.34, 1.12, 0.05], 0.26], [[0.1, 1.05, 0.26], 0.22], [[-0.12, 1.1, -0.22], 0.24]];
    puffs.forEach(([p, r], i) => put(g, new THREE.IcosahedronGeometry(r, 1), i % 2 ? '#f9a8c4' : '#f07fa8', p));
    for (const [x, z] of [[0.3, 0.3], [-0.28, 0.24], [0.1, 0.38]]) put(g, rod(0.04, 0.02), '#f9a8c4', [x, 0.02, z]);
  },
};
export const DECOR_IDS = Object.keys(MAKE);

export function makeDecor(id: string): THREE.Group {
  const g = new THREE.Group();
  MAKE[id]?.(g);
  return g;
}
