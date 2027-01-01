import * as THREE from 'three';
import type { EnemyKind } from '../config';
import { mat } from './scene';
import { makeGoblin, type GoblinModel } from './models';
import { mergeByMaterial } from './merge';
import { makeDragon, makeOgre, makeSkeletonShape, makeTroll } from './rpgMonsters';

/**
 * 스테이지마다 다른 몬스터 모델. 맞는 CC0 에셋이 없어 도형을 조합해 만든다.
 * 모두 GoblinModel 모양을 따른다: club은 공격할 때 휘두르는 부분, stars는 빈사 별, mats는 맞으면 번쩍일 재질.
 */

/** 처치 때 튀는 조각 색 */
export const MONSTER_COLOR: Record<EnemyKind, string> = {
  goblin: '#6aa83e',
  boss: '#d63b2b',
  brawler: '#3f8f78',
  monkey: '#9a5f33',
  buffalo: '#5a5e74',
  dog: '#e09a3e',
  frog: '#8fd62f',
  king: '#f2c84b',
  golden: '#ffd84a',
  wolf: '#7d8796',
  alphaWolf: '#3b3f4a',
  skelWarrior: '#e9e4d4',
  skelArcher: '#e9e4d4',
  troll: '#6f8f6a',
  ogre: '#d9a273',
  goat: '#e8e2d2',
  bat: '#6a4a8a',
  crab: '#e0603a',
  dragon: '#b8322a',
};

/** 덩치 고블린: 위에서 보면 옆으로 넓은 청록색 몸 + 어깨에 걸친 통나무 (보통 고블린은 작은 연두 공) */
function makeBrawler(): GoblinModel {
  const m = makeGoblin(false, { skin: '#3f8f78', cloth: '#6b4a7a' });
  const [skin, cloth] = m.mats;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), cloth);
  belly.position.set(0, 0.4, 0.02);
  belly.scale.set(1.25, 0.9, 1);
  m.group.add(belly);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skin);
    arm.position.set(s * 0.46, 0.52, 0.06);
    m.group.add(arm);
  }
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 6), mat('#2b2233'));
  tuft.position.set(0, 1.1, -0.04);
  m.group.add(tuft);
  // 몽둥이를 굵은 통나무로
  m.club.position.set(0.46, 0.5, 0.1);
  m.club.scale.set(2.3, 1.35, 2.3);
  m.stars.position.y = 1.35;
  m.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return m;
}

const flashMat = (color: string) => new THREE.MeshLambertMaterial({ color, emissive: '#000000' });

function addStars(g: THREE.Group, y: number): THREE.Group {
  const stars = new THREE.Group();
  stars.position.y = y;
  stars.visible = false;
  g.add(stars);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: '#ffd84a' }));
    const a = (i / 3) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
    stars.add(s);
  }
  return stars;
}

function eyes(g: THREE.Group, y: number, z: number, gap: number, size = 0.05, white = '#ffffff'): void {
  for (const x of [-gap, gap]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), mat(white));
    e.position.set(x, y, z);
    g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(size * 0.55, 6, 5), mat('#1a1a1a'));
    p.position.set(x, y, z + size * 0.7);
    g.add(p);
  }
}

function finish(g: THREE.Group, club: THREE.Group, starsY: number, mats: THREE.MeshLambertMaterial[]): GoblinModel {
  const stars = addStars(g, starsY);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { group: g, club, stars, mats };
}

/** 모양 조각 하나를 만들어 붙인다 */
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

const ball = (r: number) => new THREE.SphereGeometry(r, 12, 9);
const cyl = (top: number, bottom: number, h: number, seg = 6) => new THREE.CylinderGeometry(top, bottom, h, seg);
const cone = (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg);
const tube = (points: [number, number, number][], r: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 18, r, 6);

/*
 * 카메라가 위에서 내려다보므로 "위에서 본 윤곽"이 종류마다 달라야 한다.
 * 원숭이 = 옆으로 크게 휘어 올라간 긴 꼬리와 큰 귀 / 물소 = 몸보다 넓은 흰 뿔 / 들개 = 흰 끝의 말린 꼬리와 흰 주둥이
 * 개구리 = 납작하고 옆으로 벌린 뒷다리 + 머리 위 큰 눈 / 고블린 왕 = 넓은 금관과 펼친 보라 망토
 */

/** 원숭이: 갈색 털, 연한 얼굴, 크고 둥근 귀, 옆으로 말려 올라가는 긴 꼬리. 긴 팔(club)로 할퀸다 */
function makeMonkey(): GoblinModel {
  const g = new THREE.Group();
  const fur = flashMat('#9a5f33');
  const face = flashMat('#f0cfa4');
  part(g, new THREE.CapsuleGeometry(0.16, 0.14, 4, 8), fur, [0, 0.32, 0]);
  part(g, ball(0.22), fur, [0, 0.68, 0.02]);
  part(g, ball(0.15), face, [0, 0.65, 0.15], [1.1, 0.9, 0.7]);
  for (const x of [-1, 1]) {
    part(g, ball(0.13), fur, [x * 0.29, 0.74, 0], [1, 1, 0.45]);
    part(g, ball(0.085), face, [x * 0.29, 0.74, 0.045], [1, 1, 0.4]);
    part(g, cyl(0.05, 0.045, 0.2), fur, [x * 0.1, 0.1, 0.02]);
  }
  eyes(g, 0.74, 0.22, 0.075, 0.042);
  part(g, tube([[0, 0.22, -0.14], [0.14, 0.18, -0.4], [0.44, 0.35, -0.36], [0.46, 0.68, -0.18], [0.3, 0.76, -0.24], [0.34, 0.62, -0.3]], 0.045), fur, [0, 0, 0]);
  const club = new THREE.Group();
  club.position.set(0.2, 0.42, 0.05);
  g.add(club);
  part(club, cyl(0.05, 0.04, 0.4), fur, [0.02, 0.18, 0]);
  part(club, ball(0.07), face, [0.02, 0.4, 0]);
  part(g, cyl(0.05, 0.04, 0.34), fur, [-0.24, 0.3, 0.06], [1, 1, 1], [0.2, 0, -0.5]);
  return finish(g, club, 1.1, [fur, face]);
}

/** 물소: 둥글고 큰 검푸른 몸, 어깨 혹, 몸보다 넓게 휘어진 흰 뿔. 머리(club)로 들이받는다 */
function makeBuffalo(): GoblinModel {
  const g = new THREE.Group();
  const hide = flashMat('#474a5c');
  const horn = flashMat('#f4ecd2');
  const snout = flashMat('#8b8794');
  part(g, ball(0.34), hide, [0, 0.44, -0.08], [1, 0.8, 1.25]);
  part(g, ball(0.24), hide, [0, 0.6, 0.12], [1.15, 0.85, 0.9]); // 어깨 혹
  for (const [x, z] of [[-0.2, -0.32], [0.2, -0.32], [-0.2, 0.18], [0.2, 0.18]] as const) part(g, cyl(0.08, 0.065, 0.28), hide, [x, 0.14, z]);
  part(g, tube([[0, 0.55, -0.46], [0, 0.46, -0.58], [0.06, 0.24, -0.6]], 0.025), hide, [0, 0, 0]);
  part(g, ball(0.06), mat('#1d1d24'), [0.07, 0.2, -0.6]);
  const club = new THREE.Group(); // 머리
  club.position.set(0, 0.52, 0.4);
  g.add(club);
  part(club, ball(0.2), hide, [0, 0, 0.06], [1, 0.9, 0.95]);
  part(club, ball(0.13), snout, [0, -0.08, 0.2], [1.25, 0.75, 0.8]);
  for (const x of [-1, 1]) {
    // 뿌리는 굵고 끝은 위로 휘어 올라가는 뿔
    part(club, tube([[x * 0.12, 0.12, 0.04], [x * 0.34, 0.12, 0.02], [x * 0.5, 0.2, 0.08], [x * 0.52, 0.34, 0.16]], 0.055), horn, [0, 0, 0]);
    part(club, cone(0.055, 0.14), horn, [x * 0.52, 0.4, 0.18], [1, 1, 1], [0.4, 0, 0]);
    part(club, ball(0.035), mat('#1a1a1a'), [x * 0.1, 0.05, 0.23]);
    part(club, ball(0.025), mat('#2a2a30'), [x * 0.055, -0.07, 0.31]);
  }
  return finish(g, club, 1.15, [hide, horn, snout]);
}

/** 들개: 주황빛 털, 검은 등, 흰 주둥이, 뾰족한 큰 귀, 끝이 흰 말린 꼬리. 머리(club)로 문다 */
function makeDog(): GoblinModel {
  const g = new THREE.Group();
  const fur = flashMat('#e09a3e');
  const dark = flashMat('#4a3020');
  const white = flashMat('#fff3da');
  part(g, new THREE.CapsuleGeometry(0.21, 0.34, 4, 10), fur, [0, 0.38, -0.04], [1, 1, 1], [Math.PI / 2, 0, 0]);
  part(g, ball(0.19), dark, [0, 0.52, -0.1], [0.9, 0.45, 1.5]); // 검은 등
  for (const [x, z] of [[-0.15, -0.26], [0.15, -0.26], [-0.15, 0.2], [0.15, 0.2]] as const) {
    part(g, cyl(0.06, 0.05, 0.24), fur, [x, 0.13, z]);
    part(g, ball(0.062), white, [x, 0.04, z + 0.02], [1, 0.6, 1.2]);
  }
  part(g, tube([[0, 0.46, -0.38], [0, 0.66, -0.54], [0, 0.86, -0.44], [0, 0.84, -0.3]], 0.07), fur, [0, 0, 0]);
  part(g, ball(0.09), white, [0, 0.84, -0.28]);
  const club = new THREE.Group(); // 머리
  club.position.set(0, 0.6, 0.32);
  g.add(club);
  part(club, ball(0.2), fur, [0, 0, 0]);
  part(club, new THREE.BoxGeometry(0.17, 0.12, 0.22), white, [0, -0.06, 0.2]);
  part(club, ball(0.05), mat('#1a1a1a'), [0, -0.01, 0.32]);
  for (const x of [-1, 1]) {
    part(club, cone(0.12, 0.3, 4), dark, [x * 0.2, 0.2, -0.02], [1, 1, 0.7], [0, 0, -x * 0.55]);
    part(club, cone(0.022, 0.08, 4), white, [x * 0.05, -0.14, 0.27], [1, 1, 1], [Math.PI, 0, 0]); // 송곳니
  }
  const eg = new THREE.Group();
  eyes(eg, 0.06, 0.16, 0.08, 0.04, '#ffe06b');
  club.add(eg);
  return finish(g, club, 1.15, [fur, dark, white]);
}

/** 개구리: 연두색의 납작한 몸, 머리 위로 튀어나온 큰 눈, 옆으로 벌린 뒷다리와 물갈퀴. 입(club)으로 물총 */
function makeFrog(): GoblinModel {
  const g = new THREE.Group();
  const skin = flashMat('#8fd62f');
  const belly = flashMat('#f3f0a8');
  const spot = flashMat('#3f7a1f');
  part(g, ball(0.3), skin, [0, 0.26, 0], [1.15, 0.7, 1.05]);
  part(g, ball(0.22), belly, [0, 0.2, 0.15], [1.1, 0.65, 0.8]);
  for (const [x, y, z] of [[-0.12, 0.45, -0.1], [0.13, 0.43, -0.16], [0.02, 0.4, -0.24]] as const) part(g, ball(0.06), spot, [x, y, z], [1, 0.4, 1]);
  for (const x of [-1, 1]) {
    // 접힌 뒷다리: 옆으로 크게 벌림 (마름모 윤곽)
    part(g, new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), skin, [x * 0.38, 0.16, -0.12], [1, 1, 1], [Math.PI / 2, 0, x * 0.2]);
    part(g, new THREE.CapsuleGeometry(0.055, 0.2, 4, 8), skin, [x * 0.46, 0.08, 0.02], [1, 1, 1], [Math.PI / 2, x * 0.7, 0]);
    part(g, ball(0.09), spot, [x * 0.54, 0.04, 0.14], [1.2, 0.3, 1]);
    part(g, ball(0.07), spot, [x * 0.22, 0.04, 0.3], [1.2, 0.3, 1]);
    // 큰 눈
    part(g, ball(0.13), skin, [x * 0.17, 0.5, 0.08]);
    part(g, ball(0.095), mat('#fff8c8'), [x * 0.17, 0.56, 0.13]);
    part(g, ball(0.045), mat('#1a1a1a'), [x * 0.17, 0.59, 0.21]);
  }
  const club = new THREE.Group(); // 입 (물총)
  club.position.set(0, 0.3, 0.3);
  g.add(club);
  part(club, new THREE.TorusGeometry(0.07, 0.03, 6, 12), mat('#c0483a'), [0, 0, 0]);
  return finish(g, club, 0.95, [skin, belly, spot]);
}

/** 고블린 왕: 대장 고블린 위에 넓은 금관, 펼친 보라 망토, 금 어깨 장식 (대장의 빨간 띠·뿔은 관에 가려짐) */
function makeKing(): GoblinModel {
  const m = makeGoblin(true);
  const gold = new THREE.MeshLambertMaterial({ color: '#ffd23f', emissive: '#6a4a00' });
  const purple = mat('#6a2c8f');
  const fur = mat('#f4ecd8');
  part(m.group, cyl(0.31, 0.27, 0.13, 10), gold, [0, 1.05, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    part(m.group, cone(0.07, 0.22, 4), gold, [Math.cos(a) * 0.27, 1.21, Math.sin(a) * 0.27]);
    part(m.group, ball(0.04), mat('#e8324a'), [Math.cos(a) * 0.3, 1.06, Math.sin(a) * 0.3]);
  }
  part(m.group, ball(0.15), purple, [0, 1.12, 0], [1.4, 0.8, 1.4]);
  // 등 뒤로 넓게 펼쳐지는 망토 (위에서도 보라색 부채 모양)
  part(m.group, cone(0.5, 0.68, 10), purple, [0, 0.36, -0.2], [1.15, 1, 0.75], [0.28, 0, 0]);
  part(m.group, new THREE.TorusGeometry(0.25, 0.07, 6, 16), fur, [0, 0.58, -0.02], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (const x of [-1, 1]) part(m.group, ball(0.13), gold, [x * 0.33, 0.54, 0], [1, 0.7, 1]);
  m.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  m.stars.position.y = 1.52;
  return m;
}

/** 로그라이트 3단계: 가끔 나타나 도망 다니는 황금 고블린. 금색 몸에 등에는 돈 자루 */
function makeGolden(): GoblinModel {
  const m = makeGoblin(false, { skin: '#f2c84b', cloth: '#fff1b8' });
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat('#b5773a'));
  bag.position.set(0, 0.5, -0.24);
  bag.scale.set(1, 1.1, 0.8);
  bag.castShadow = true;
  m.group.add(bag);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), mat('#8a5226'));
  knot.position.set(0, 0.7, -0.24);
  m.group.add(knot);
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), mat('#ffe680'));
  coin.position.set(0.09, 0.56, -0.38);
  coin.rotation.x = Math.PI / 2;
  m.group.add(coin);
  return m;
}

/**
 * 늑대: 회청색 털, 위로 선 뾰족한 귀, 긴 주둥이, 목 둘레 털갈기, **뒤로 곧게 뻗은 굵은 꼬리** (들개의 말린 꼬리와 다름).
 * 빛나는 노란 눈은 우두머리가 울부짖으면 빨갛게 → "지금 빨라졌다"가 보인다.
 * 우두머리: 더 크고 검은 몸, 흰 갈기, 등의 뾰족한 털, 얼굴의 흉터
 */
function makeWolf(alpha: boolean): GoblinModel {
  const g = new THREE.Group();
  const fur = flashMat(alpha ? '#3b3f4a' : '#7d8796');
  const pale = flashMat(alpha ? '#f2f2ee' : '#c9cfd8');
  const dark = flashMat(alpha ? '#1f2128' : '#4b5260');
  const eyeColor = '#ffd23f';
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  // 낮고 긴 몸
  part(g, new THREE.CapsuleGeometry(0.19, 0.42, 4, 10), fur, [0, 0.36, -0.06], [1.15, 0.95, 1], [Math.PI / 2, 0, 0]);
  part(g, ball(0.17), dark, [0, 0.5, -0.12], [0.85, 0.4, 1.6]); // 등줄기
  for (const [x, z] of [[-0.13, -0.3], [0.13, -0.3], [-0.13, 0.18], [0.13, 0.18]] as const) {
    part(g, cyl(0.05, 0.04, 0.28), fur, [x, 0.14, z]);
    part(g, ball(0.05), dark, [x, 0.03, z + 0.02], [1, 0.6, 1.3]);
  }
  // 목 둘레 털갈기 (위에서 보면 머리 뒤로 톱니 원)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    part(g, cone(0.085, 0.24, 4), pale, [Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.12, 0.18], [1, 1, 1], [Math.PI / 2 + Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.9]);
  }
  // 꼬리: 뒤로 곧게, 끝이 굵어지는 솔
  part(g, tube([[0, 0.42, -0.36], [0, 0.4, -0.58], [0, 0.34, -0.8]], 0.055), fur, [0, 0, 0]);
  part(g, ball(0.11), pale, [0, 0.33, -0.86], [0.85, 0.8, 1.5]);
  if (alpha) for (const z of [-0.32, -0.16, 0, 0.12]) part(g, cone(0.05, 0.18, 4), pale, [0, 0.6, z], [1, 1, 1], [-0.4, 0, 0]); // 등의 뾰족한 털
  const club = new THREE.Group(); // 머리 (물기·울부짖기)
  club.position.set(0, 0.56, 0.32);
  g.add(club);
  part(club, ball(0.16), fur, [0, 0, 0], [1, 0.95, 1.05]);
  part(club, new THREE.BoxGeometry(0.12, 0.1, 0.26), fur, [0, -0.04, 0.2]); // 긴 주둥이
  part(club, new THREE.BoxGeometry(0.1, 0.05, 0.2), pale, [0, -0.08, 0.22]);
  part(club, ball(0.035), mat('#111111'), [0, -0.01, 0.34]);
  for (const x of [-1, 1]) {
    part(club, cone(0.065, 0.2, 4), dark, [x * 0.1, 0.17, -0.02], [1, 1, 0.7], [0, 0, -x * 0.2]); // 선 귀
    part(club, ball(0.035), eyeMat, [x * 0.075, 0.05, 0.13]);
    part(club, cone(0.018, 0.07, 4), mat('#ffffff'), [x * 0.04, -0.12, 0.29], [1, 1, 1], [Math.PI, 0, 0]); // 송곳니
  }
  if (alpha) part(club, new THREE.BoxGeometry(0.02, 0.14, 0.02), mat('#e8b0a0'), [0.075, 0.07, 0.15], [1, 1, 1], [0, 0, 0.5]); // 흉터
  const m = finish(g, club, alpha ? 1.0 : 0.95, [fur, pale, dark]);
  m.eyes = eyeMat;
  m.eyeColor = eyeColor;
  return m;
}

/** 몬스터 한 마리의 조각을 재질별로 합친다. 휘두르는 팔(club)과 빈사 별은 따로 움직이므로 그대로 */
export function makeMonster(kind: EnemyKind): GoblinModel {
  const model = buildMonster(kind);
  const keep = new Set<THREE.Material>(model.eyes ? [...model.mats, model.eyes] : model.mats);
  mergeByMaterial(model.group, { skip: new Set(model.wings ? [model.club, model.stars, model.wings] : [model.club, model.stars]), keep });
  mergeByMaterial(model.club, { keep, skip: model.glow ? new Set([model.glow]) : undefined });
  mergeByMaterial(model.stars);
  return model;
}

/** 산염소: 크림색 털뭉치, 뒤로 크게 말린 갈색 뿔 두 개, 턱수염. 머리(club)로 들이받는다 */
function makeGoat(): GoblinModel {
  const g = new THREE.Group();
  const wool = flashMat('#e8e2d2');
  const face = flashMat('#5a4a40');
  const horn = flashMat('#9a7444');
  part(g, ball(0.27), wool, [0, 0.46, -0.08], [1, 0.9, 1.3]);
  for (const [x, z] of [[-0.14, -0.28], [0.14, -0.28], [-0.14, 0.14], [0.14, 0.14]] as const) part(g, cyl(0.05, 0.04, 0.3), face, [x, 0.15, z]);
  part(g, cone(0.07, 0.18), wool, [0, 0.58, -0.44], [1, 1, 1], [-0.9, 0, 0]);
  const club = new THREE.Group();
  club.position.set(0, 0.62, 0.26);
  g.add(club);
  part(club, ball(0.15), face, [0, 0, 0.08], [0.85, 0.9, 1.25]);
  part(club, ball(0.13), wool, [0, 0.1, 0]);
  part(club, cone(0.05, 0.18), wool, [0, -0.17, 0.16], [1, 1, 1], [Math.PI, 0, 0]);
  for (const x of [-1, 1]) {
    part(club, tube([[x * 0.07, 0.14, 0.02], [x * 0.16, 0.32, -0.08], [x * 0.3, 0.3, -0.26], [x * 0.34, 0.12, -0.3]], 0.05), horn, [0, 0, 0]);
    part(club, ball(0.03), mat('#ffe06b'), [x * 0.1, 0.05, 0.2]);
  }
  return finish(g, club, 1.15, [wool, face, horn]);
}

/** 박쥐: 공중에 뜬 작은 보라 몸통, 몸보다 세 배 넓은 펼친 날개(파닥임), 큰 귀 */
function makeBat(): GoblinModel {
  const g = new THREE.Group();
  const fur = flashMat('#6a4a8a');
  const skin = flashMat('#c48ad0');
  part(g, ball(0.17), fur, [0, 0.62, 0], [1, 1.05, 0.95]);
  for (const x of [-1, 1]) {
    part(g, cone(0.07, 0.2), fur, [x * 0.1, 0.84, 0]);
    part(g, ball(0.035), mat('#ffe06b'), [x * 0.07, 0.67, 0.15]);
    part(g, cone(0.02, 0.07), mat('#ffffff'), [x * 0.04, 0.53, 0.14], [1, 1, 1], [Math.PI, 0, 0]);
  }
  const wings = new THREE.Group();
  wings.position.y = 0.66;
  for (const x of [-1, 1]) {
    const w = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.1);
    shape.lineTo(x * 0.3, 0.26);
    shape.lineTo(x * 0.62, 0.08);
    shape.lineTo(x * 0.48, -0.1);
    shape.lineTo(x * 0.34, -0.02);
    shape.lineTo(x * 0.2, -0.16);
    shape.lineTo(0, -0.08);
    const m = skin.clone();
    m.side = THREE.DoubleSide;
    part(w, new THREE.ShapeGeometry(shape), m, [x * 0.1, 0, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    wings.add(w);
  }
  g.add(wings);
  const club = new THREE.Group();
  g.add(club);
  const model = finish(g, club, 1.15, [fur, skin]);
  model.wings = wings;
  return model;
}

/** 게: 납작하고 옆으로 넓은 주황 등딱지, 몸 양옆의 큰 집게, 위로 솟은 눈 */
function makeCrab(): GoblinModel {
  const g = new THREE.Group();
  const shell = flashMat('#e0603a');
  const pale = flashMat('#ffd9b0');
  part(g, ball(0.3), shell, [0, 0.28, 0], [1.25, 0.6, 0.9]);
  part(g, ball(0.28), pale, [0, 0.2, 0.03], [1.1, 0.5, 0.85]);
  for (const x of [-1, 1]) {
    for (const z of [-0.18, 0, 0.18]) part(g, cyl(0.03, 0.02, 0.34), shell, [x * 0.42, 0.14, z - 0.05], [1, 1, 1], [0, 0, x * 1.0]);
    part(g, cyl(0.02, 0.02, 0.2), shell, [x * 0.1, 0.5, 0.14]);
    part(g, ball(0.055), mat('#1a1a1a'), [x * 0.1, 0.61, 0.14]);
  }
  const club = new THREE.Group();
  club.position.set(0, 0.3, 0.1);
  g.add(club);
  for (const x of [-1, 1]) {
    part(club, cyl(0.06, 0.06, 0.24), shell, [x * 0.42, 0, 0.08], [1, 1, 1], [0, 0, x * 1.3]);
    part(club, ball(0.16), shell, [x * 0.58, 0.06, 0.16], [0.9, 0.7, 1.2]);
    part(club, cone(0.07, 0.24), pale, [x * 0.52, 0.08, 0.36], [1, 1, 1], [1.5, 0, 0]);
    part(club, cone(0.06, 0.2), pale, [x * 0.66, 0.08, 0.34], [1, 1, 1], [1.5, 0, 0]);
  }
  return finish(g, club, 0.95, [shell, pale]);
}

function buildMonster(kind: EnemyKind): GoblinModel {
  switch (kind) {
    case 'goat':
      return makeGoat();
    case 'bat':
      return makeBat();
    case 'crab':
      return makeCrab();
    case 'monkey':
      return makeMonkey();
    case 'buffalo':
      return makeBuffalo();
    case 'dog':
      return makeDog();
    case 'frog':
      return makeFrog();
    case 'king':
      return makeKing();
    case 'golden':
      return makeGolden();
    case 'wolf':
      return makeWolf(false);
    case 'alphaWolf':
      return makeWolf(true);
    case 'skelWarrior':
      return makeSkeletonShape(false);
    case 'skelArcher':
      return makeSkeletonShape(true);
    case 'troll':
      return makeTroll();
    case 'ogre':
      return makeOgre();
    case 'dragon':
      return makeDragon();
    case 'brawler':
      return makeBrawler();
    default:
      return makeGoblin(kind === 'boss');
  }
}
