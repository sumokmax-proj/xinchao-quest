import * as THREE from 'three';
import { mat } from './scene';
import type { GoblinModel } from './models';

/**
 * M6 RPG 몬스터의 도형 모델 (트롤·오우거·용, 그리고 스켈레톤 glb가 오기 전 임시 모양).
 * 생김새가 행동을 알려 준다 (Show, don't tell):
 *   트롤 = 땅에 끌리는 긴 팔(옆으로 넓게 휘두름), 등의 이끼(재생)
 *   오우거 = 몸만 한 가시 몽둥이(크게 내려찍음)
 *   용 = 크게 펼친 날개·긴 목(불 숨결)·긴 꼬리(뒤쪽 휘두르기)
 */

const flashMat = (color: string) => new THREE.MeshLambertMaterial({ color, emissive: '#000000' });
const ball = (r: number) => new THREE.SphereGeometry(r, 12, 9);
const cyl = (top: number, bottom: number, h: number, seg = 7) => new THREE.CylinderGeometry(top, bottom, h, seg);
const cone = (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg);

function part(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  m: THREE.Material,
  pos: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
  rot: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(...pos);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rot);
  parent.add(mesh);
  return mesh;
}

function stars(g: THREE.Group, y: number): THREE.Group {
  const s = new THREE.Group();
  s.position.y = y;
  s.visible = false;
  g.add(s);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: '#ffd84a' }));
    const a = (i / 3) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
    s.add(m);
  }
  return s;
}

function done(g: THREE.Group, club: THREE.Group, starsY: number, mats: THREE.MeshLambertMaterial[]): GoblinModel {
  const st = stars(g, starsY);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { group: g, club, stars: st, mats };
}

function glowEyes(parent: THREE.Object3D, y: number, z: number, gap: number, color: string, size = 0.04): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color });
  for (const x of [-gap, gap]) part(parent, ball(size), m, [x, y, z]);
  return m;
}

/** 트롤: 굽은 등, 넓은 어깨, 땅에 끌리는 긴 팔, 등에 이끼·버섯. 회녹색 */
export function makeTroll(): GoblinModel {
  const g = new THREE.Group();
  const skin = flashMat('#6f8f6a');
  const moss = flashMat('#3f6b2a');
  const belly = flashMat('#a7b48c');
  part(g, ball(0.34), skin, [0, 0.5, -0.04], [1.25, 1, 1]); // 몸
  part(g, ball(0.24), belly, [0, 0.42, 0.18], [1.1, 0.9, 0.6]);
  part(g, ball(0.3), moss, [0, 0.72, -0.14], [1.3, 0.55, 1]); // 등의 이끼
  for (const [x, z] of [[-0.18, -0.24], [0.2, -0.3], [0.02, -0.1]] as const) {
    part(g, cyl(0.02, 0.03, 0.08), mat('#efe3c8'), [x, 0.86, z]);
    part(g, ball(0.06), mat('#d0482f'), [x, 0.91, z], [1, 0.5, 1]);
  }
  part(g, ball(0.17), skin, [0, 0.82, 0.24]); // 작은 머리 (앞으로 숙임)
  part(g, cone(0.06, 0.16, 5), skin, [0, 0.8, 0.42], [1, 1, 1], [Math.PI / 2, 0, 0]); // 큰 코
  for (const x of [-1, 1]) {
    part(g, cone(0.03, 0.08, 4), mat('#f4ecd2'), [x * 0.07, 0.72, 0.36]); // 아랫니
    part(g, cyl(0.09, 0.08, 0.3), skin, [x * 0.13, 0.15, 0]); // 짧은 다리
  }
  const eyes = glowEyes(g, 0.86, 0.38, 0.07, '#ffef7a', 0.03);
  // 긴 팔 두 개: 휘두를 때 같이 움직이도록 club 안에
  const club = new THREE.Group();
  club.position.set(0, 0.62, 0.05);
  g.add(club);
  for (const x of [-1, 1]) {
    part(club, cyl(0.08, 0.06, 0.62), skin, [x * 0.5, -0.24, 0.08], [1, 1, 1], [0.15, 0, x * 0.35]);
    part(club, ball(0.12), skin, [x * 0.62, -0.54, 0.14], [1.2, 0.8, 1.3]); // 땅에 닿는 큰 손
    for (const k of [-1, 0, 1]) part(club, cone(0.025, 0.09, 4), mat('#2b2b22'), [x * 0.62 + k * 0.06, -0.6, 0.28], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }
  const m = done(g, club, 1.2, [skin, moss, belly]);
  m.eyes = eyes;
  m.eyeColor = '#ffef7a';
  return m;
}

/** 오우거: 둥근 배, 작은 머리에 외뿔·큰 아랫니, 어깨에 멘 몸만 한 가시 몽둥이. 살구색 */
export function makeOgre(): GoblinModel {
  const g = new THREE.Group();
  const skin = flashMat('#d9a273');
  const cloth = flashMat('#5a3a24');
  const wood = flashMat('#7a4e2d');
  part(g, ball(0.38), skin, [0, 0.5, 0], [1.15, 1, 1.05]); // 큰 배
  part(g, cyl(0.36, 0.4, 0.18, 10), cloth, [0, 0.26, 0]); // 허리 천
  part(g, ball(0.17), skin, [0, 0.98, 0.04]); // 작은 머리
  part(g, cone(0.05, 0.16, 5), mat('#efe3c8'), [0, 1.17, 0.02]); // 외뿔
  for (const x of [-1, 1]) {
    part(g, cone(0.035, 0.1, 4), mat('#f4ecd2'), [x * 0.07, 0.94, 0.17], [1, 1, 1], [0, 0, 0]); // 아랫니
    part(g, cyl(0.11, 0.1, 0.3), skin, [x * 0.18, 0.12, 0]);
    part(g, ball(0.13), skin, [x * 0.42, 0.64, 0]); // 어깨
  }
  const eyes = glowEyes(g, 1.0, 0.16, 0.06, '#ffffff', 0.03);
  part(g, cyl(0.05, 0.05, 0.12), cloth, [-0.46, 0.4, 0.06]); // 왼팔
  // 몽둥이: 오른손에서 위로 길게, 끝이 굵고 가시 (위에서 봐도 크게 보이게)
  const club = new THREE.Group();
  club.position.set(0.44, 0.55, 0.08);
  g.add(club);
  part(club, cyl(0.06, 0.05, 0.5), wood, [0, 0.25, 0]);
  part(club, cyl(0.2, 0.12, 0.55, 8), wood, [0, 0.72, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    part(club, cone(0.05, 0.14, 4), mat('#d8d8d8'), [Math.cos(a) * 0.19, 0.78 + (i % 2) * 0.12, Math.sin(a) * 0.19], [1, 1, 1], [Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4]);
  }
  const m = done(g, club, 1.4, [skin, cloth, wood]);
  m.eyes = eyes;
  m.eyeColor = '#ffffff';
  return m;
}

/** 용: 붉은 몸, 크게 펼친 날개(위에서 봐도 가장 넓음), 긴 목과 뿔 달린 머리(club), 뒤로 긴 꼬리, 등의 가시 */
export function makeDragon(): GoblinModel {
  const g = new THREE.Group();
  const scale = flashMat('#b8322a');
  const belly = flashMat('#f0c27a');
  const wing = flashMat('#7a1f22');
  const horn = mat('#f4ecd2');
  part(g, ball(0.36), scale, [0, 0.5, -0.06], [1, 0.85, 1.35]); // 몸
  part(g, ball(0.28), belly, [0, 0.42, 0.12], [0.9, 0.7, 1]);
  for (const [x, z] of [[-0.22, -0.3], [0.22, -0.3], [-0.22, 0.22], [0.22, 0.22]] as const) {
    part(g, cyl(0.08, 0.07, 0.3), scale, [x, 0.15, z]);
    for (const k of [-1, 0, 1]) part(g, cone(0.02, 0.07, 4), horn, [x + k * 0.04, 0.02, z + 0.08], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }
  // 꼬리: 뒤로 길게, 끝에 화살촉
  const tail = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.45, -0.5), new THREE.Vector3(0.1, 0.3, -0.85), new THREE.Vector3(-0.08, 0.2, -1.15), new THREE.Vector3(0, 0.18, -1.4)]),
    16,
    0.07,
    6,
  );
  part(g, tail, scale, [0, 0, 0]);
  part(g, cone(0.12, 0.22, 4), wing, [0, 0.18, -1.48], [1, 1, 0.4], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) part(g, cone(0.05, 0.16, 4), wing, [0, 0.78 - i * 0.05, 0.1 - i * 0.18]); // 등 가시
  // 날개 두 장 (펄럭이는 것은 Goblin이 wings로 움직임). 막은 번쩍임·반투명에 함께 쓰이도록 mats에 넣음
  const membrane = new THREE.MeshLambertMaterial({ color: '#7a1f22', side: THREE.DoubleSide, emissive: '#000000' });
  const wings = new THREE.Group();
  wings.position.set(0, 0.72, -0.08);
  g.add(wings);
  for (const x of [-1, 1]) {
    const side = new THREE.Group();
    side.name = x < 0 ? 'wingL' : 'wingR';
    wings.add(side);
    part(side, cyl(0.035, 0.03, 0.78), scale, [x * 0.39, 0.08, 0], [1, 1, 1], [0, 0, x * 1.35]); // 날개 뼈
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(x * 0.8, 0.22);
    shape.lineTo(x * 0.72, -0.1);
    shape.lineTo(x * 0.52, -0.32);
    shape.lineTo(x * 0.35, -0.42);
    shape.lineTo(x * 0.12, -0.3);
    shape.lineTo(0, 0);
    const mem = new THREE.Mesh(new THREE.ShapeGeometry(shape), membrane);
    mem.rotation.x = -Math.PI / 2 + 0.25;
    mem.position.y = 0.05;
    side.add(mem);
  }
  // 목과 머리 (불 숨결을 뿜는 쪽 = club)
  const club = new THREE.Group();
  club.position.set(0, 0.7, 0.36);
  g.add(club);
  part(club, cyl(0.1, 0.14, 0.42), scale, [0, 0.12, 0.08], [1, 1, 1], [0.7, 0, 0]);
  part(club, ball(0.17), scale, [0, 0.3, 0.3], [1, 0.85, 1.25]);
  part(club, new THREE.BoxGeometry(0.18, 0.12, 0.24), scale, [0, 0.25, 0.48]); // 주둥이
  part(club, new THREE.BoxGeometry(0.16, 0.05, 0.22), belly, [0, 0.18, 0.48]);
  for (const x of [-1, 1]) {
    part(club, cone(0.04, 0.26, 5), horn, [x * 0.1, 0.46, 0.18], [1, 1, 1], [-0.9, 0, x * 0.25]); // 뿔
    part(club, ball(0.02), mat('#1a1a1a'), [x * 0.05, 0.3, 0.6]); // 콧구멍
  }
  const eyes = glowEyes(club, 0.36, 0.38, 0.09, '#ffd23f', 0.035);
  // 입 불빛: 평소엔 안 보이고, 불 숨결 예고 동안 커진다
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0.9 }));
  glow.position.set(0, 0.22, 0.64);
  glow.visible = false;
  club.add(glow);
  const m = done(g, club, 1.6, [scale, belly, wing, membrane]);
  m.eyes = eyes;
  m.eyeColor = '#ffd23f';
  m.wings = wings;
  m.glow = glow;
  return m;
}

/**
 * 스켈레톤 임시 모양 (glb를 받기 전·못 받았을 때). 흰 뼈 몸, 해골, 빛나는 눈.
 * 전사는 앞에 큰 둥근 방패, 궁수는 석궁 — glb와 같은 정보를 준다
 */
export function makeSkeletonShape(archer: boolean): GoblinModel {
  const g = new THREE.Group();
  const bone = flashMat('#e9e4d4');
  const cloth = flashMat(archer ? '#3d4a35' : '#4a3d5c');
  part(g, cyl(0.12, 0.09, 0.34), cloth, [0, 0.4, 0]);
  for (let i = 0; i < 3; i++) part(g, new THREE.TorusGeometry(0.11, 0.02, 4, 10), bone, [0, 0.46 - i * 0.07, 0], [1, 1, 0.8], [Math.PI / 2, 0, 0]); // 갈비뼈
  part(g, ball(0.2), bone, [0, 0.82, 0], [1, 1.05, 1]);
  part(g, new THREE.BoxGeometry(0.2, 0.08, 0.14), bone, [0, 0.68, 0.06]); // 턱
  for (const x of [-1, 1]) part(g, cyl(0.035, 0.03, 0.32), bone, [x * 0.07, 0.14, 0]);
  const eyes = glowEyes(g, 0.84, 0.17, 0.07, archer ? '#7affc8' : '#7ac8ff', 0.04);
  const club = new THREE.Group();
  club.position.set(0.2, 0.45, 0.08);
  g.add(club);
  if (archer) {
    part(club, new THREE.BoxGeometry(0.05, 0.05, 0.4), mat('#6b4a2e'), [0, 0, 0.12]);
    part(club, new THREE.TorusGeometry(0.2, 0.015, 4, 12, Math.PI), mat('#6b4a2e'), [0, 0, 0.28], [1, 1, 1], [Math.PI / 2, 0, 0]);
  } else {
    part(club, new THREE.BoxGeometry(0.04, 0.4, 0.04), mat('#c8ccd2'), [0, 0.2, 0]);
    // 방패는 몸 앞에 크게 (위에서 보면 앞을 막는 판)
    part(g, cyl(0.26, 0.26, 0.05, 12), mat('#8a8f99'), [-0.1, 0.45, 0.26], [1, 1, 1], [Math.PI / 2, 0, 0]);
    part(g, cyl(0.08, 0.08, 0.06, 8), mat('#c9a43a'), [-0.1, 0.45, 0.29], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }
  const m = done(g, club, 1.15, [bone, cloth]);
  m.eyes = eyes;
  m.eyeColor = archer ? '#7affc8' : '#7ac8ff';
  return m;
}
