import * as THREE from 'three';
import type { WeaponStyle } from '../combat/Weapon';

/** 손에 드는 창·망치 (도형 조합). 손잡이가 원점, +Y 쪽이 날. 단위는 KayKit 모델 크기 */
export function makeWeapon(style: WeaponStyle): THREE.Group | null {
  if (style === 'sword') return null;
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, color: string, y: number, z = 0) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    m.position.set(0, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  if (style === 'spear') {
    add(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8), '#8a5a34', 0.45);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), '#d9482f', 1.55); // 날 아래 붉은 술
    add(new THREE.ConeGeometry(0.17, 0.6, 4), '#e6eef4', 1.92);
  } else {
    add(new THREE.CylinderGeometry(0.075, 0.075, 1.35, 8), '#8a5a34', 0.45);
    add(new THREE.BoxGeometry(0.5, 0.5, 0.95), '#8d99a6', 1.25);
    for (const z of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.58, 0.58, 0.14), '#f5b942', 1.25, z);
  }
  return g;
}
