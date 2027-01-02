import { LEARN } from '../core/Lang';
import * as THREE from 'three';
import { mat } from './scene';
import { disposeObject } from './models';
import type { Drink } from '../core/Cafe';
import type { Cell, Grid } from '../world/Grid';

/** 카페 일손 돕기: 음료가 놓인 작은 탁자들과 이름표(베트남어 이름, 담은 만큼 컵이 늘어난다) */
export interface Stand {
  at: Cell;
  group: THREE.Group;
  cups: THREE.Group[]; // 담은 만큼 보임
  label: HTMLDivElement;
}

const mesh = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number): THREE.Mesh => {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

function cup(color: string, x: number, y: number, z: number, k = 1): THREE.Group {
  const g = new THREE.Group();
  // 위에서 내려다보므로 음료 색은 윗면에 보이게
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.22, 14), '#ffffff', 0, 0.11, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.02, 14), color, 0, 0.222, 0));
  g.add(mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 10), '#ffffff', 0.14, 0.12, 0));
  g.position.set(x, y, z);
  g.scale.setScalar(k);
  return g;
}

export function makeStands(scene: THREE.Object3D, grid: Grid, at: readonly Cell[], drinks: readonly Drink[], labels: HTMLElement): Stand[] {
  return drinks.map((d, i) => {
    const group = new THREE.Group();
    group.add(mesh(new THREE.BoxGeometry(0.8, 0.07, 0.62), '#b98a56', 0, 0.38, 0));
    for (const x of [-0.32, 0.32]) for (const z of [-0.22, 0.22]) group.add(mesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), '#8a6238', x, 0.19, z));
    group.add(cup(d.color, 0, 0.41, -0.1, 1.5)); // 무슨 음료인지 보여 주는 큰 컵
    const cups = [-0.26, 0, 0.26].map((x) => cup(d.color, x, 0.41, 0.2, 0.8));
    cups.forEach((c) => {
      c.visible = false;
      group.add(c);
    });
    group.position.set(grid.worldX(at[i].c), 0, grid.worldZ(at[i].r));
    scene.add(group);
    const label = document.createElement('div');
    label.className = 'npcname drink';
    label.lang = LEARN;
    label.textContent = d.vi;
    labels.appendChild(label);
    return { at: at[i], group, cups, label };
  });
}

export function showCups(s: Stand, n: number, name: string): void {
  s.cups.forEach((c, i) => (c.visible = i < n));
  s.label.textContent = n ? `${name} × ${n}` : name;
  s.label.classList.toggle('on', n > 0);
}

export function removeStands(list: readonly Stand[]): void {
  for (const s of list) {
    s.label.remove();
    s.group.removeFromParent();
    disposeObject(s.group);
  }
}
