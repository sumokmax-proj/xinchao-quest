import * as THREE from 'three';
import type { Course } from '../core/Lang';

/** 주인공의 모자 (결정 #54): 베트남어를 배우는 한국인은 갓, 한국어를 배우는 베트남인은 논라. 머리뼈에 붙인다. 단위는 KayKit 모델 크기 */
export function makeHat(course: Course): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, color: string, y: number, side: THREE.Side = THREE.FrontSide) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side }));
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  if (course === 'vi') {
    // 갓: 넓고 평평한 챙 + 위가 살짝 좁은 높은 대우. 위에서 봐도 챙과 대우가 나뉘어 보이게 밝기를 다르게
    add(new THREE.CylinderGeometry(0.98, 1.02, 0.05, 28), '#2b2b36', 0);
    add(new THREE.TorusGeometry(1, 0.035, 6, 28), '#565669', 0).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.4, 0.5, 0.66, 20), '#1b1b24', 0.34);
    add(new THREE.CylinderGeometry(0.515, 0.525, 0.12, 20), '#c0392b', 0.08); // 대우를 두른 끈
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 20), '#4a4a5c', 0.68);
  } else {
    // 논라: 뾰족한 원뿔. 대나무 테를 몇 줄 둘러 위에서도 둥근 결이 보인다
    add(new THREE.ConeGeometry(1, 0.72, 28, 1, true), '#ecd596', 0.3, THREE.DoubleSide);
    for (const t of [0.02, 0.35, 0.65]) add(new THREE.TorusGeometry(1 - t, 0.025, 6, 28), '#b98d45', -0.05 + t * 0.72).rotation.x = Math.PI / 2;
  }
  return g;
}
